import json
import plistlib
import stat
import struct
import zipfile
from pathlib import Path

# The packaging script combines two unmodified Electron architectures.
# Validate the actual ZIP rather than a local development installation.
archive = Path("dist/Neujahrsturnier-Mac-Universal.zip")
root = "Neujahrsturnier.app/Contents/"
with zipfile.ZipFile(archive) as z:
    if z.testzip() is not None:
        raise ValueError("Defektes Mac-Archiv")
    plist = plistlib.loads(z.read(root + "Info.plist"))
    version = json.loads(Path("package.json").read_text(encoding="utf-8"))["version"]
    if plist["CFBundleShortVersionString"] != version:
        raise ValueError("Versionsnummer im App-Paket stimmt nicht")
    exe = root + "MacOS/" + plist["CFBundleExecutable"]
    if not (z.getinfo(exe).external_attr >> 16) & stat.S_IXUSR:
        raise ValueError("Die Mac-Anwendung ist nicht ausführbar")
    with z.open(exe) as f:
        header = f.read(48)
    if struct.unpack_from(">II", header) != (0xCAFEBABE, 2):
        raise ValueError("Universal-Header fehlt")
    targets = set()
    for pos in (8, 28):
        cpu, _, offset, size, _ = struct.unpack_from(">IIIII", header, pos)
        if not size or offset + size > z.getinfo(exe).file_size:
            raise ValueError("Unvollständige Architektur")
        targets.add(cpu)
    if targets != {0x01000007, 0x0100000C}:
        raise ValueError("Intel oder Apple Silicon fehlt")
    files = json.loads(Path("scripts/app-files.json").read_text(encoding="utf-8"))
    for name in files:
        if z.read(root + "Resources/app/" + name) != (Path("app") / name).read_bytes():
            raise ValueError("Abweichende Datei im Mac-Paket: " + name)
print("PASS Universal Mac", version, "x86_64 + arm64,", len(files), "Dateien")
