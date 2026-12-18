package main

import (
	"archive/zip"
	"bytes"
	_ "embed"
	"fmt"
	"log"
	"os/exec"
)

//go:embed studio.zip
var web []byte

func main() {
	files, err := zip.NewReader(bytes.NewReader(web), int64(len(web)))
	if err != nil {
		log.Fatal(err)
	}
	if err = run(files, func(url string) error { fmt.Println("Ready", url, revision); return nil }); err != nil {
		log.Fatal(err)
	}
}

func hideWindow(cmd *exec.Cmd) {}
