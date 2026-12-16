package main

import (
	"archive/zip"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"
)

func TestStatus(t *testing.T) {
	for _, tc := range []struct{ body, want string }{
		{`{"status":"identical"}`, "current"},
		{`{"status":"ahead","files":[{"filename":"README.md"}]}`, "current"},
		{`{"status":"ahead","files":[{"filename":"README.md"},{"filename":"main.js"}]}`, "newer"},
		{`{"status":"diverged"}`, "unavailable"},
		{`{"message":"rate limited"}`, "unavailable"},
		{"junk", "unavailable"},
	} {
		s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, tc.body) }))
		got := check(s.Client(), s.URL)
		s.Close()
		if got != tc.want {
			t.Errorf("%s: got %s want %s", tc.body, got, tc.want)
		}
	}
	client := &http.Client{Timeout: time.Second}
	if got := check(client, "http://127.0.0.1:1/"); got != "unavailable" {
		t.Fatal(got)
	}
}
func TestBundle(t *testing.T) {
	zipfile, err := zip.OpenReader("studio.zip")
	if err != nil {
		t.Fatal(err)
	}
	defer zipfile.Close()
	s := &studio{files: &zipfile.Reader, query: func() string { return "current" }}
	for _, tc := range []struct {
		host, route string
		code        int
	}{
		{address, "/", 200}, {address, "/assets/catalog.json", 200}, {address, "/desktop.js", 200},
		{address, "/forma.ico", 200}, {address, "/thumbs/int-noir.webp", 200}, {address, "/missing", 404},
		{address, "/../go.mod", 404}, {address, "/_forma/check", 403}, {"bad.example", "/", 403},
	} {
		req := httptest.NewRequest("GET", "http://"+tc.host+tc.route, nil)
		rec := httptest.NewRecorder()
		s.ServeHTTP(rec, req)
		if rec.Code != tc.code {
			t.Errorf("%s gave %d expected %d", tc.route, rec.Code, tc.code)
		}
	}
}
func TestServe(t *testing.T) {
	if os.Getenv("TEST_LAUNCH") != "yes" {
		t.Skip()
	}
	zipfile, err := zip.OpenReader("studio.zip")
	if err != nil {
		t.Fatal(err)
	}
	defer zipfile.Close()
	if err = run(&zipfile.Reader, func(url string) error { fmt.Println(url); return nil }); err != nil {
		t.Fatal(err)
	}
}
