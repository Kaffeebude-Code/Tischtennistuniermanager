package main

import (
	"archive/zip"
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func TestUnpack(t *testing.T) {
	dir := t.TempDir()
	z, e := zip.NewReader(bytes.NewReader(bundle), int64(len(bundle)))
	if e != nil {
		t.Fatal(e)
	}
	for _, f := range z.File {
		if err := unpack(f, dir); err != nil {
			t.Fatal(err)
		}
	}
	for _, f := range []string{"Neujahrsturnier.exe", "resources/app/main.cjs", "resources/app/web/index.html", "resources/app/web/awards.js", "resources/app/fonts/DejaVuSans.ttf", "resources/app/report.cjs"} {
		if _, e := os.Stat(filepath.Join(dir, f)); e != nil {
			t.Fatal(e)
		}
	}
	t.Log("Unpacked and checked", len(z.File), "files")
}
