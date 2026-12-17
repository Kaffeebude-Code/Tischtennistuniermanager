package main

import (
	"archive/zip"
	"bytes"
	_ "embed"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

//go:embed bundle.zip
var bundle []byte

func main() {
	if err := start(); err != nil {
		caption, _ := syscall.UTF16PtrFromString("Neujahrsturnier")
		msg, _ := syscall.UTF16PtrFromString("Die App konnte nicht gestartet werden. Bitte Speicherplatz und Schreibrechte prüfen.\n\n" + err.Error())
		syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(msg)), uintptr(unsafe.Pointer(caption)), 0x10)
		os.Exit(1)
	}
}
func unpack(f *zip.File, root string) error {
	p, e := filepath.Localize(f.Name)
	if e != nil || !filepath.IsLocal(p) || !f.Mode().IsRegular() {
		return fmt.Errorf("Ungültige Programmdatei")
	}
	dest := filepath.Join(root, p)
	if e = os.MkdirAll(filepath.Dir(dest), 0700); e != nil {
		return e
	}
	in, e := f.Open()
	if e != nil {
		return e
	}
	defer in.Close()
	out, e := os.OpenFile(dest, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return e
	}
	_, e = io.Copy(out, in)
	ce := out.Close()
	if e != nil {
		return e
	}
	return ce
}
func start() error {
	self, e := os.Executable()
	if e != nil {
		return e
	}
	z, e := zip.NewReader(bytes.NewReader(bundle), int64(len(bundle)))
	if e != nil {
		return e
	}
	temp, e := os.MkdirTemp("", "Neujahrsturnier-")
	if e != nil {
		return e
	}
	defer os.RemoveAll(temp)
	for _, f := range z.File {
		if e = unpack(f, temp); e != nil {
			return e
		}
	}
	cmd := exec.Command(filepath.Join(temp, "Neujahrsturnier.exe"))
	cmd.Dir = temp
	cmd.Env = append(os.Environ(), "NT_PORTABLE_EXE="+self)
	return cmd.Run()
}
