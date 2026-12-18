package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	_ "embed"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

//go:embed studio.zip
var web []byte

func native(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(s)
	return p
}
func openBrowser(url string) error {
	verb, target := native("open"), native(url)
	code, _, _ := syscall.NewLazyDLL("shell32.dll").NewProc("ShellExecuteW").Call(0, uintptr(unsafe.Pointer(verb)), uintptr(unsafe.Pointer(target)), 0, 0, 1)
	if code <= 32 {
		return fmt.Errorf("Could not open the default browser. Choose a default web browser in Windows Settings and try again.")
	}
	return nil
}

// Use the Windows known folder so OneDrive-redirected desktops also work.
// Paths are data passed via the environment, not part of the command string.
//
//go:embed shortcut.txt
var shortcut string

func digest(name string) ([]byte, error) {
	f, err := os.Open(name)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return nil, err
	}
	return h.Sum(nil), nil
}
func install(source, target string) error {
	dir := filepath.Dir(target)
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	if _, err := os.Stat(target); os.IsNotExist(err) {
		src, err := os.Open(source)
		if err != nil {
			return err
		}
		defer src.Close()
		out, err := os.CreateTemp(dir, "install-*.tmp")
		if err != nil {
			return err
		}
		defer os.Remove(out.Name())
		_, err = io.Copy(out, src)
		closeErr := out.Close()
		if err != nil {
			return err
		}
		if closeErr != nil {
			return closeErr
		}
		if err = os.Rename(out.Name(), target); err != nil {
			return err
		}
	} else if err != nil {
		return err
	}
	expected, err := digest(source)
	if err != nil {
		return err
	}
	actual, err := digest(target)
	if err != nil {
		return err
	}
	if !bytes.Equal(expected, actual) {
		return fmt.Errorf("Another file already occupies %s. Your shortcuts have not changed.", target)
	}
	ps := filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
	cmd := exec.Command(ps, "-NoLogo", "-NoProfile", "-NonInteractive", "-Command", shortcut)
	cmd.Env = append(os.Environ(), "FORMA_TARGET="+target)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	if msg, err := cmd.CombinedOutput(); err != nil {
		return fmt.Errorf("Unable to make the desktop shortcut. %v\n%s", err, msg)
	}
	return nil
}
func launch() error {
	if len(revision) != 40 {
		return fmt.Errorf("Missing FORMA version. Please download a complete installer.")
	}
	if len(os.Args) == 2 && os.Args[1] == "--install" {
		self, err := os.Executable()
		if err != nil {
			return err
		}
		root, err := os.UserCacheDir()
		if err != nil {
			return err
		}
		return install(self, filepath.Join(root, "FORMA", revision[:12]+"-win1", "FORMA.exe"))
	}
	files, err := zip.NewReader(bytes.NewReader(web), int64(len(web)))
	if err != nil {
		return err
	}
	return run(files, openBrowser)
}
func main() {
	if err := launch(); err != nil {
		message, title := native(err.Error()), native("FORMA")
		syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(message)), uintptr(unsafe.Pointer(title)), 0x10)
		os.Exit(1)
	}
}

func hideWindow(cmd *exec.Cmd) { cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true} }
