package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"os/exec"
	"regexp"
	"time"
)

// Only the desktop process talks to GitHub. Credentials stay in GitHub
// CLI. The editor cannot choose a host, repository, path or command.
type githubCall func(method, endpoint string, payload any, result any) error

func githubCLI(ctx context.Context) githubCall {
	return func(method, endpoint string, payload any, result any) error {
		args := []string{"api", "--hostname", "github.com", "--method", method, endpoint}
		var body bytes.Buffer
		if payload != nil {
			args = append(args, "--input", "-")
			if err := json.NewEncoder(&body).Encode(payload); err != nil {
				return err
			}
		}
		cmd := exec.CommandContext(ctx, "gh", args...)
		cmd.Stdin = &body
		cmd.Env = append(os.Environ(), "GH_PROMPT_DISABLED=1")
		hideWindow(cmd)
		out, err := cmd.Output()
		if err != nil {
			return err
		}
		return json.Unmarshal(out, result)
	}
}

type backupRequest struct {
	Action, Login, SHA string
	File               json.RawMessage
}
type backupResult struct {
	Login string `json:"login"`
	SHA   string `json:"sha"`
}

func backup(call githubCall, req backupRequest) (backupResult, error) {
	var result backupResult
	if call("GET", "user", nil, &result) != nil || !regexp.MustCompile("^[a-zA-Z0-9-]+$").MatchString(result.Login) {
		return result, errors.New("Install GitHub CLI and run gh auth login for github.com, then try again.")
	}
	if req.Action == "account" {
		return result, nil
	}
	if req.Login != result.Login {
		return result, errors.New("GitHub account changed. Reconnect in Gallery.")
	}
	base := "repos/" + result.Login + "/forma-saves"
	var repo struct {
		Private, Fork bool
		Name          string
		Owner         struct{ Login string }
	}
	if call("GET", base, nil, &repo) != nil {
		if req.Action != "connect" || call("POST", "user/repos", map[string]any{"name": "forma-saves", "private": true, "auto_init": true}, &repo) != nil {
			return result, errors.New("Cannot access your private forma-saves repository. Check your connection and GitHub permissions.")
		}
	}
	if !repo.Private || repo.Fork || repo.Owner.Login != result.Login || repo.Name != "forma-saves" {
		return result, errors.New("Backup requires a private, non-fork forma-saves repository owned by your account.")
	}
	path := base + "/contents/latest.forma.json"
	if req.Action == "connect" {
		var file struct{ SHA string }
		// A missing file is created without a SHA. GitHub rejects a blind
		// overwrite if a failed lookup masked an existing file.
		if call("GET", path, nil, &file) == nil {
			result.SHA = file.SHA
		}
		return result, nil
	}
	var file struct {
		Format  string
		Version int
		Data    map[string]any
	}
	if req.Action != "save" || json.Unmarshal(req.File, &file) != nil || file.Format != "forma" || file.Version != 2 || file.Data == nil {
		return result, errors.New("Invalid FORMA save.")
	}
	payload := map[string]string{"message": "Update FORMA character", "content": base64.StdEncoding.EncodeToString(req.File)}
	if req.SHA != "" {
		payload["sha"] = req.SHA
	}
	var response struct{ Content struct{ SHA string } }
	if call("PUT", path, payload, &response) != nil || response.Content.SHA == "" {
		return result, errors.New("Private backup failed. Check for newer changes on GitHub before reconnecting.")
	}
	result.SHA = response.Content.SHA
	return result, nil
}
func serveBackup(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" || r.Header.Get("Origin") != "http://"+address || r.Header.Get("X-Forma-Backup") != "1" || r.Header.Get("Content-Type") != "application/json" {
		http.Error(w, "Local FORMA requests only", 403)
		return
	}
	var req backupRequest
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 256<<10)).Decode(&req) != nil {
		http.Error(w, "Invalid backup request", 400)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	result, err := backup(githubCLI(ctx), req)
	w.Header().Set("Content-Type", "application/json")
	if err != nil {
		w.WriteHeader(409)
		json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}
	json.NewEncoder(w).Encode(result)
}
