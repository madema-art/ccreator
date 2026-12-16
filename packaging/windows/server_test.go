package main

import (
	"archive/zip"
	"fmt"
	"net/http/httptest"
	"os"
	"testing"
)

func TestBundle(t *testing.T) {
	zipfile, err := zip.OpenReader("studio.zip")
	if err != nil {
		t.Fatal(err)
	}
	defer zipfile.Close()
	base, err := readBundle(&zipfile.Reader)
	if err != nil {
		t.Fatal(err)
	}
	s := &studio{updates: newUpdates(base, t.TempDir())}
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
