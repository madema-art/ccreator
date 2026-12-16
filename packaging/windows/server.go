package main

import (
	"archive/zip"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"path"
	"strings"
	"sync/atomic"
	"time"
)

// Keep the origin stable so the browser can reopen local drafts across launches.
const address = "127.0.0.1:36173"
const studioURL = "http://" + address + "/"
const upstream = "https://api.github.com/repos/madema-art/ccreator/compare/"

// Set by the private build from the commit used to compile the web app.
var revision string

func check(client *http.Client, url string) string {
	req, err := http.NewRequest(http.MethodGet, url, nil)
	if err != nil {
		return "unavailable"
	}
	req.Header.Set("User-Agent", "FORMA-Windows")
	req.Header.Set("Accept", "application/vnd.github+json")
	res, err := client.Do(req)
	if err != nil {
		return "unavailable"
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return "unavailable"
	}
	var diff struct {
		Status string
		Files  []struct {
			Name     string `json:"filename"`
			Previous string `json:"previous_filename"`
		}
	}
	if err = json.NewDecoder(io.LimitReader(res.Body, 12<<20)).Decode(&diff); err != nil {
		return "unavailable"
	}
	switch diff.Status {
	case "identical":
		return "current"
	case "ahead":
		if len(diff.Files) == 0 || len(diff.Files) >= 300 {
			return "newer"
		}
		for _, f := range diff.Files {
			for _, name := range []string{f.Name, f.Previous} {
				if name != "" && !strings.HasPrefix(name, "docs/") && !strings.HasSuffix(name, ".md") && !strings.HasSuffix(name, ".test.js") && name != "test.mjs" && !strings.HasPrefix(name, "scripts/") {
					return "newer"
				}
			}
		}
		return "current"
	}
	return "unavailable"
}

type studio struct {
	files *zip.Reader
	last  atomic.Int64
	query func() string
}

var types = map[string]string{
	".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
	".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon",
	".wasm": "application/wasm", ".task": "application/octet-stream", ".json": "application/json", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
}

func (s *studio) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Host != address || (r.Method != "GET" && r.Method != "HEAD") {
		http.Error(w, "Local FORMA requests only", 403)
		return
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("Cache-Control", "no-store")
	s.last.Store(time.Now().Unix())
	name := strings.TrimPrefix(r.URL.Path, "/")
	switch name {
	case "":
		name = "index.html"
	case "_forma":
		fmt.Fprint(w, "FORMA "+revision)
		return
	case "_forma/check":
		if r.Header.Get("X-Forma-Launch") != "1" {
			http.Error(w, "Invalid request", 403)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": s.query(), "version": revision})
		return
	}
	if !fs.ValidPath(name) {
		http.NotFound(w, r)
		return
	}
	file, err := s.files.Open(name)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer file.Close()
	stat, err := file.Stat()
	if err != nil || stat.IsDir() {
		http.NotFound(w, r)
		return
	}
	kind := types[path.Ext(name)]
	if kind == "" {
		kind = "application/octet-stream"
	}
	w.Header().Set("Content-Type", kind)
	w.Header().Set("Content-Length", fmt.Sprint(stat.Size()))
	if name != "index.html" && name != "desktop.js" {
		w.Header().Set("Cache-Control", "private, max-age=0, must-revalidate")
		tag := "\"" + revision + "\""
		w.Header().Set("ETag", tag)
		if r.Header.Get("If-None-Match") == tag {
			w.WriteHeader(304)
			return
		}
	}
	if r.Method == "GET" {
		io.Copy(w, file)
	}
}

func run(files *zip.Reader, open func(string) error) error {
	listener, err := net.Listen("tcp4", address)
	if err != nil {
		// Only reuse our own local app, never navigate to an unrelated service.
		probe := &http.Client{Timeout: 2 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
		if res, e := probe.Get(studioURL + "_forma"); e == nil {
			defer res.Body.Close()
			reply, _ := io.ReadAll(io.LimitReader(res.Body, 64))
			if string(reply) == "FORMA "+revision {
				return open(studioURL)
			}
			if strings.HasPrefix(string(reply), "FORMA ") {
				return fmt.Errorf("An earlier FORMA is running. Close its tabs, wait two minutes, then double-click FORMA again.")
			}
		}
		return fmt.Errorf("FORMA couldn't start its local server on %s. Please close the other program using that address and try again.", address)
	}
	defer listener.Close()
	s := &studio{files: files, query: func() string {
		return check(&http.Client{Timeout: 7 * time.Second}, upstream+revision+"...main")
	}}
	s.last.Store(time.Now().Unix())
	server := &http.Server{Handler: s, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 60 * time.Second}
	stopped := make(chan error, 1)
	go func() { stopped <- server.Serve(listener) }()
	if err := open(studioURL); err != nil {
		return err
	}
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case err := <-stopped:
			return err
		case now := <-ticker.C:
			if now.Unix()-s.last.Load() > 110 {
				return server.Close()
			}
		}
	}
}
