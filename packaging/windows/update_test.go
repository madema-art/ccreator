package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type mock func(*http.Request) (*http.Response, error)

func (f mock) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func reply(status int, data []byte) *http.Response {
	return &http.Response{StatusCode: status, Header: make(http.Header), Body: io.NopCloser(bytes.NewReader(data))}
}

const testRevision = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

func fixture(t *testing.T, id int64) []byte {
	var data bytes.Buffer
	z := zip.NewWriter(&data)
	z.SetComment(fmt.Sprintf("FORMA/1:%d:%s", id, testRevision))
	for _, name := range []string{"index.html", "desktop.js", "assets/catalog.json"} {
		f, err := z.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		fmt.Fprintf(f, "version %d", id)
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}
	return data.Bytes()
}
func base(t *testing.T) *bundle {
	data := fixture(t, 1)
	z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		t.Fatal(err)
	}
	b, err := readBundle(z)
	if err != nil {
		t.Fatal(err)
	}
	return b
}
func metadata(data []byte, id int64) []byte {
	return fmt.Appendf(nil, `{"target_commitish":"%s","tag_name":"windows-aaaaaaa","assets":[{"name":"FORMA-Studio-%d.zip","state":"uploaded","size":%d,"digest":"sha256:%x"}]}`, testRevision, id, len(data), sha256.Sum256(data))
}

func TestRefresh(t *testing.T) {
	dir := t.TempDir()
	u := newUpdates(base(t), dir)
	data := fixture(t, 2)
	downloads := 0
	u.client.Transport = mock(func(r *http.Request) (*http.Response, error) {
		if r.URL.String() == latest {
			return reply(200, metadata(data, 2)), nil
		}
		if r.URL.String() != repo+"/releases/download/windows-aaaaaaa/FORMA-Studio-2.zip" {
			t.Fatal(r.URL)
		}
		downloads++
		if downloads == 1 {
			return reply(200, data[:50]), nil
		}
		if r.Header.Get("Range") != "bytes=50-" {
			t.Fatal("did not resume")
		}
		res := reply(206, data[50:])
		res.Header.Set("Content-Range", fmt.Sprintf("bytes 50-%d/%d", len(data)-1, len(data)))
		return res, nil
	})
	s := &studio{updates: u}
	get := func(path string) string {
		req := httptest.NewRequest("GET", studioURL+path, nil)
		req.Header.Set("X-Forma-Launch", "1")
		rec := httptest.NewRecorder()
		s.ServeHTTP(rec, req)
		return rec.Body.String()
	}
	if !strings.Contains(get("_forma/check"), "failed") || get("") != "version 1" {
		t.Fatal("partial download replaced app")
	}
	if !strings.Contains(get("_forma/check"), "ready") || get("desktop.js") != "version 1" {
		t.Fatal("switched mid-session")
	}
	if u.check() != "ready" || downloads != 2 {
		t.Fatal("duplicate download")
	}
	if get("") != "version 2" || get("desktop.js") != "version 2" || u.check() != "current" {
		t.Fatal("refresh did not switch versions")
	}
	if newUpdates(base(t), dir).active.Load().build != 2 {
		t.Fatal("could not restart offline")
	}
	names, _ := filepath.Glob(filepath.Join(dir, "*.zip"))
	if len(names) != 1 {
		t.Fatal(names)
	}
	if err := os.WriteFile(names[0], []byte("corrupt"), 0600); err != nil {
		t.Fatal(err)
	}
	if newUpdates(base(t), dir).active.Load().build != 1 {
		t.Fatal("no embedded fallback")
	}
}
func TestRejectedUpdates(t *testing.T) {
	data := fixture(t, 2)
	meta := string(metadata(data, 2))
	for _, tc := range []struct{ name, body, status string }{
		{"current", string(metadata(data, 1)), "current"},
		{"draft", strings.Replace(meta, "{", `{"draft":true,`, 1), "unavailable"},
		{"prerelease", strings.Replace(meta, "{", `{"prerelease":true,`, 1), "unavailable"},
		{"invalid", strings.Replace(meta, "sha256", "md5", 1), "unavailable"},
		{"traversal", strings.Replace(meta, "windows-aaaaaaa", "../windows-aaaaaaa", 1), "unavailable"},
		{"corrupt", meta, "failed"},
		{"wrong build", string(metadata(data, 3)), "failed"},
		{"rate limit", "{}", "unavailable"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			u := newUpdates(base(t), t.TempDir())
			u.client.Transport = mock(func(r *http.Request) (*http.Response, error) {
				if r.URL.String() == latest {
					return reply(200, []byte(tc.body)), nil
				}
				if tc.status != "failed" {
					t.Fatal("unexpected asset request")
				}
				if tc.name == "corrupt" {
					return reply(200, make([]byte, len(data))), nil
				}
				return reply(200, data), nil
			})
			if got := u.check(); got != tc.status || u.pending.Load() != nil || u.active.Load().build != 1 {
				t.Fatal(got)
			}
		})
	}
}
