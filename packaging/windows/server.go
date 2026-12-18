package main

import (
	"archive/zip"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync/atomic"
	"time"
)

// Keep the origin stable so the browser can reopen local drafts across launches.
const address = "127.0.0.1:36173"
const studioURL = "http://" + address + "/"

// Set by the Windows release workflow.
var revision string

type studio struct {
	updates *updates
	last    atomic.Int64
}

var types = map[string]string{
	".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript; charset=utf-8",
	".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon",
	".wasm": "application/wasm", ".task": "application/octet-stream", ".json": "application/json", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
}

func (s *studio) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Host == address && r.URL.Path == "/_forma/backup" {
		w.Header().Set("Cache-Control", "no-store")
		serveBackup(w, r)
		return
	}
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
	u := s.updates
	switch name {
	case "", "index.html":
		// Switch only at a page boundary. The running editor keeps its
		// existing assets while the replacement is being downloaded.
		if r.Method == "GET" {
			if next := u.pending.Swap(nil); next != nil {
				u.active.Store(next)
			}
		}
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
		status := u.check()
		json.NewEncoder(w).Encode(map[string]string{"status": status, "build": fmt.Sprint(u.active.Load().build)})
		return
	}
	if !fs.ValidPath(name) {
		http.NotFound(w, r)
		return
	}
	current := u.active.Load()
	file, err := current.files.Open(name)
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
		tag := "\"" + current.revision + "\""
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
	base, err := readBundle(files)
	if err != nil || base.revision != revision {
		return fmt.Errorf("Invalid FORMA installation. Please reinstall.")
	}
	dir := ""
	if root, err := os.UserCacheDir(); err == nil {
		dir = filepath.Join(root, "FORMA", "Studio-v1")
	}
	s := &studio{updates: newUpdates(base, dir)}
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
