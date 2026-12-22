"""Package already-built, verified distributions. No download, tag, or publication."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import sys
from zipfile import ZipFile, ZIP_DEFLATED


def checksum(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def package(root, tag, sha, ci):
    version = json.loads((root / "app.config.json").read_text(encoding="utf-8"))["version"]
    if (not re.fullmatch(r"v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)", tag)
            or tag != "v" + version or not re.fullmatch(r"[a-f0-9]{40}", sha)):
        raise ValueError("Tag, version or merge SHA does not match the expected format")
    dist = root / "dist"
    out = dist / "release"
    out.mkdir(exist_ok=False)
    stem = "htmlapps-optical-file-camera-" + tag
    readable = out / (stem + ".html")
    compressed = out / (stem + ".self-extract.html")
    bundle = out / (stem + ".zip")
    shutil.copyfile(dist / "index.html", readable)
    shutil.copyfile(dist / "index.self-extract.html", compressed)
    metadata = {"repository": "ttomohisa/htmlapps-optical-file-camera", "tag": tag, "version": version,
                "commit": sha, "ci": ci, "htmlSha256": checksum(readable)}
    with ZipFile(bundle, "x", ZIP_DEFLATED) as archive:
        for name in ("index.html", "index.self-extract.html", "dependency-manifest.json", "self-extract-manifest.json"):
            archive.write(dist / name, name)
        for name in ("README.md", "README.ja.md", "README-FIRST.txt", "LICENSE", "THIRD_PARTY_NOTICES.md", "CHANGELOG.md", "dependencies.json"):
            archive.write(root / name, name)
        archive.writestr("RELEASE.json", json.dumps(metadata, indent=2) + "\n")
    with ZipFile(bundle) as archive:
        if archive.testzip() or archive.read("index.html") != readable.read_bytes() or archive.read("index.self-extract.html") != compressed.read_bytes():
            raise ValueError("Zip integrity or distribution contents mismatch")
    (out / "SHA256SUMS.txt").write_bytes("".join(f"{checksum(p)}  {p.name}\n" for p in (readable, compressed, bundle)).encode("ascii"))


if __name__ == "__main__":
    package(Path(__file__).resolve().parents[2], *sys.argv[1:])
