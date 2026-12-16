package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const repo = "https://github.com/madema-art/ccreator"
const latest = "https://api.github.com/repos/madema-art/ccreator/releases/latest"
const maxSize = 320 << 20

// Only versioned web assets can be updated. The launcher never executes
// downloaded installers or unpacks archive paths onto the filesystem.
type bundle struct {
	files    *zip.Reader
	build    int64
	revision string
}

var versionPattern = regexp.MustCompile(`^FORMA/1:([1-9][0-9]*):([a-f0-9]{40})$`)

func readBundle(z *zip.Reader) (*bundle, error) {
	m := versionPattern.FindStringSubmatch(z.Comment)
	if m == nil {
		return nil, fmt.Errorf("unknown studio format")
	}
	id, err := strconv.ParseInt(m[1], 10, 64)
	if err != nil {
		return nil, err
	}
	return &bundle{z, id, m[2]}, nil
}

type updates struct {
	dir       string
	client    *http.Client
	mu        sync.Mutex
	active    atomic.Pointer[bundle]
	pending   atomic.Pointer[bundle]
	lastCheck time.Time
}

var cachePattern = regexp.MustCompile(`^studio-([1-9][0-9]*)-([a-f0-9]{64})\.zip$`)

func loadBundle(name string, id int64, sum, rev string) (*bundle, error) {
	stat, err := os.Stat(name)
	if err != nil || !stat.Mode().IsRegular() || stat.Size() > maxSize {
		return nil, fmt.Errorf("invalid archive")
	}
	data, err := os.ReadFile(name)
	if err != nil {
		return nil, err
	}
	if fmt.Sprintf("%x", sha256.Sum256(data)) != sum {
		return nil, fmt.Errorf("checksum mismatch")
	}
	z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, err
	}
	b, err := readBundle(z)
	if err != nil || b.build != id || (rev != "" && rev != b.revision) {
		return nil, fmt.Errorf("unexpected studio version")
	}
	for _, path := range []string{"index.html", "desktop.js", "assets/catalog.json"} {
		stat, err := fs.Stat(z, path)
		if err != nil || stat.Size() == 0 {
			return nil, fmt.Errorf("missing %s", path)
		}
	}
	return b, nil
}

// Use the newest complete local copy even when GitHub is unreachable.
func newUpdates(base *bundle, dir string) *updates {
	u := &updates{dir: dir, client: &http.Client{Timeout: 10 * time.Minute}}
	u.active.Store(base)
	if dir == "" {
		return u
	}
	files, _ := os.ReadDir(dir)
	sort.Slice(files, func(i, j int) bool {
		a, b := files[i].Name(), files[j].Name()
		if len(a) != len(b) {
			return len(a) > len(b)
		}
		return a > b
	})
	for _, entry := range files {
		m := cachePattern.FindStringSubmatch(entry.Name())
		if m == nil || !entry.Type().IsRegular() {
			continue
		}
		id, err := strconv.ParseInt(m[1], 10, 64)
		if err != nil || id <= base.build {
			continue
		}
		if b, err := loadBundle(filepath.Join(dir, m[0]), id, m[2], ""); err == nil {
			u.active.Store(b)
			break
		}
	}
	return u
}

type release struct {
	Tag        string `json:"tag_name"`
	Revision   string `json:"target_commitish"`
	Draft      bool
	Prerelease bool
	Assets     []struct {
		Name, Digest, State string
		Size                int64
	}
}

var assetPattern = regexp.MustCompile(`^FORMA-Studio-([1-9][0-9]*)\.zip$`)
var digestPattern = regexp.MustCompile(`^sha256:[0-9a-f]{64}$`)
var shaPattern = regexp.MustCompile(`^[a-f0-9]{40}$`)

func (u *updates) check() string {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.pending.Load() != nil {
		return "ready"
	}
	if time.Since(u.lastCheck) < 15*time.Second {
		return "current"
	}
	if u.dir == "" {
		return "unavailable"
	}
	req, _ := http.NewRequest("GET", latest, nil)
	req.Header.Set("User-Agent", "FORMA-Windows")
	req.Header.Set("Accept", "application/vnd.github+json")
	api := *u.client
	api.Timeout = 8 * time.Second
	resp, err := api.Do(req)
	if err != nil {
		return "unavailable"
	}
	defer resp.Body.Close()
	var r release
	if resp.StatusCode != 200 || json.NewDecoder(io.LimitReader(resp.Body, 2<<20)).Decode(&r) != nil || r.Draft || r.Prerelease || !shaPattern.MatchString(r.Revision) || r.Tag != "windows-"+r.Revision[:7] {
		return "unavailable"
	}
	for _, a := range r.Assets {
		m := assetPattern.FindStringSubmatch(a.Name)
		if m == nil {
			continue
		}
		id, err := strconv.ParseInt(m[1], 10, 64)
		if err != nil || a.State != "uploaded" || a.Size <= 0 || a.Size > maxSize || !digestPattern.MatchString(a.Digest) {
			return "unavailable"
		}
		if id <= u.active.Load().build {
			u.lastCheck = time.Now()
			return "current"
		}
		url := repo + "/releases/download/" + r.Tag + "/" + a.Name
		b, err := u.fetch(url, id, a.Size, a.Digest[7:], r.Revision)
		if err != nil {
			return "failed"
		}
		u.pending.Store(b)
		u.lastCheck = time.Now()
		return "ready"
	}
	return "unavailable"
}

// Resume an interrupted download only when the published digest matches.
// The final rename is the commit point. A partial ZIP is never served.
func (u *updates) fetch(url string, id, size int64, sum, rev string) (*bundle, error) {
	if err := os.MkdirAll(u.dir, 0700); err != nil {
		return nil, err
	}
	name := filepath.Join(u.dir, fmt.Sprintf("studio-%d-%s.zip", id, sum))
	tmp := name + ".part"
	if err := u.download(url, tmp, size); err != nil {
		return nil, err
	}
	b, err := loadBundle(tmp, id, sum, rev)
	if err != nil {
		os.Remove(tmp)
		return nil, err
	}
	if err = os.Rename(tmp, name); err != nil {
		return nil, err
	}
	// Retain the previous working copy for recovery.
	entries, _ := os.ReadDir(u.dir)
	for _, entry := range entries {
		m := cachePattern.FindStringSubmatch(strings.TrimSuffix(entry.Name(), ".part"))
		if m == nil || !entry.Type().IsRegular() {
			continue
		}
		old, err := strconv.ParseInt(m[1], 10, 64)
		if err == nil && old < u.active.Load().build {
			os.Remove(filepath.Join(u.dir, entry.Name()))
		}
	}
	return b, nil
}
func (u *updates) download(url, name string, size int64) error {
	var start int64
	if st, err := os.Stat(name); err == nil && st.Size() <= size {
		start = st.Size()
	}
	if start == size {
		return nil
	}
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "FORMA-Windows")
	if start > 0 {
		req.Header.Set("Range", fmt.Sprintf("bytes=%d-", start))
	}
	res, err := u.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	flags := os.O_WRONLY | os.O_CREATE
	if res.StatusCode == http.StatusOK {
		flags |= os.O_TRUNC
		start = 0
	} else if start > 0 && res.StatusCode == http.StatusPartialContent && res.Header.Get("Content-Range") == fmt.Sprintf("bytes %d-%d/%d", start, size-1, size) {
		flags |= os.O_APPEND
	} else {
		return fmt.Errorf("unexpected download response")
	}
	f, err := os.OpenFile(name, flags, 0600)
	if err != nil {
		return err
	}
	n, err := io.Copy(f, io.LimitReader(res.Body, size-start+1))
	closed := f.Close()
	if err != nil {
		return err
	}
	if closed != nil {
		return closed
	}
	if n != size-start {
		return fmt.Errorf("unexpected download size")
	}
	return nil
}
