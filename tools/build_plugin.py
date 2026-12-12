#!/usr/bin/env python3
"""Build the Rescue Arcade WordPress plugin zip.

    python3 tools/build_plugin.py            -> dist/rescue-arcade.zip
    python3 tools/build_plugin.py --out DIR  -> DIR/rescue-arcade.zip

The zip holds wordpress-plugin/rescue-arcade/ plus the Pet Game's pages in app/
(everything in arcade/pets/ except tests/, setup.html and the sample rescues, because
in WordPress the rescue's settings and animals come from the plugin's settings page).
CSS and JS links get ?v=<plugin version> so browsers load new files after an update.
"""
import argparse
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLUGIN = os.path.join(ROOT, "wordpress-plugin", "rescue-arcade")
APP = os.path.join(ROOT, "arcade", "pets")
SKIP_APP = {"tests", "setup.html", "rescues"}
TOP_FILES = ["LICENSE", "NOTICE.md"]


def version():
    head = open(os.path.join(PLUGIN, "rescue-arcade.php"), encoding="utf-8").read(4000)
    m = re.search(r"^\s*\*\s*Version:\s*([0-9][0-9A-Za-z.\-]*)", head, re.M)
    if not m:
        sys.exit("No Version: line in rescue-arcade.php")
    v = m.group(1)
    if f"'VRA_VERSION', '{v}'" not in open(os.path.join(PLUGIN, "rescue-arcade.php"), encoding="utf-8").read():
        sys.exit(f"VRA_VERSION in rescue-arcade.php doesn't match Version: {v}")
    return v


def walk(base, skip=()):
    for dirpath, dirnames, filenames in os.walk(base):
        rel_dir = os.path.relpath(dirpath, base)
        if rel_dir == ".":
            dirnames[:] = sorted(d for d in dirnames if d not in skip and not d.startswith("."))
            filenames = [f for f in filenames if f not in skip]
        else:
            dirnames[:] = sorted(d for d in dirnames if not d.startswith("."))
        for f in sorted(filenames):
            if f.startswith(".") or f.endswith((".pyc", "~")):
                continue
            full = os.path.join(dirpath, f)
            yield full, os.path.normpath(os.path.join(rel_dir, f)).replace(os.sep, "/")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(ROOT, "dist"))
    args = ap.parse_args()
    v = version()
    os.makedirs(args.out, exist_ok=True)
    dest = os.path.join(args.out, "rescue-arcade.zip")
    count = 0
    with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as z:
        def add(full, arc, data=None):
            nonlocal count
            info = zipfile.ZipInfo("rescue-arcade/" + arc, date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, data if data is not None else open(full, "rb").read())
            count += 1

        for full, rel in walk(PLUGIN):
            if rel.startswith("app/"):
                continue
            add(full, rel)
        for name in TOP_FILES:
            add(os.path.join(ROOT, name), name)
        for full, rel in walk(APP, SKIP_APP):
            data = None
            if rel.endswith(".html"):
                html = open(full, encoding="utf-8").read()
                html = re.sub(r'((?:src|href)="shared/[^"?]+\.(?:js|css))"', r'\1?v=' + v + '"', html)
                # arcade accounts live only on arcade.voltarae.com, never inside a rescue's own site
                html = re.sub(r'<script src="\.\./shared/player\.js"></script>\n?', '', html)
                data = html.encode("utf-8")
            add(full, "app/" + rel, data)
    print(f"Built {os.path.relpath(dest, ROOT)}: Rescue Arcade {v}, {count} files")


if __name__ == "__main__":
    main()
