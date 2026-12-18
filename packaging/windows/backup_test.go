package main

import (
	"encoding/json"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPrivateBackup(t *testing.T) {
	for _, tc := range []struct {
		login                string
		private, fork, write bool
	}{
		{"owner", true, false, true}, {"other", true, false, false}, {"owner", false, false, false}, {"owner", true, true, false},
	} {
		wrote := false
		call := func(method, path string, data any, out any) error {
			var response any
			switch path {
			case "user":
				response = map[string]string{"login": "owner"}
			case "repos/owner/forma-saves":
				response = map[string]any{"private": tc.private, "fork": tc.fork, "owner": map[string]string{"login": "owner"}, "name": "forma-saves"}
			case "repos/owner/forma-saves/contents/latest.forma.json":
				if method != "PUT" || data.(map[string]string)["sha"] != "previous" {
					t.Fatal("unchecked write")
				}
				wrote = true
				response = map[string]any{"content": map[string]string{"sha": "next"}}
			default:
				return errors.New("unexpected endpoint")
			}
			b, _ := json.Marshal(response)
			return json.Unmarshal(b, out)
		}
		result, err := backup(call, backupRequest{"save", tc.login, "previous", json.RawMessage(`{"version":2,"format":"forma","data":{}}`)})
		if wrote != tc.write || (wrote && (result.SHA != "next" || err != nil)) || (!wrote && err == nil) {
			t.Fatal(tc, result, err)
		}
	}
}
func TestBackupOrigin(t *testing.T) {
	req := httptest.NewRequest("POST", studioURL+"_forma/backup", strings.NewReader("{}"))
	req.Header.Set("Origin", "https://example.org")
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Forma-Backup", "1")
	w := httptest.NewRecorder()
	new(studio).ServeHTTP(w, req)
	if w.Code != 403 {
		t.Fatal(w.Code)
	}
}
