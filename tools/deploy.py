#!/usr/bin/env python3
"""Upload the Rescue Arcade (arcade.voltarae.com/) to arcade.voltarae.com on DreamHost over SFTP.

Works like the other DreamHost uploads:
  * A file is uploaded only if it differs from the copy on the server.
  * Before a file is replaced, the server's copy is saved to
    ~/site-backups/arcade.voltarae.com-<timestamp>/.
  * Nothing on the server is ever deleted, so files that only live there
    (a rescue's logo you uploaded by hand, for example) are left alone.
  * The tests folder stays in GitHub and is not uploaded.

Env: DH_HOST, DH_USER, DH_PASSWORD or DH_SSH_KEY, DH_PORT,
     DH_PATH (the site's folder in the DreamHost user's home),
     DRY_RUN (true = preview only, false = upload).

Run with --list to print the files that would be uploaded, without connecting.
"""
import io, os, posixpath, sys, time

SRC = "arcade.voltarae.com"
SITE = "arcade.voltarae.com"
HOST = os.environ.get("DH_HOST") or SITE
USER = os.environ.get("DH_USER") or "dh_x4iudw"
PORT = int(os.environ.get("DH_PORT") or 22)
PATH = (os.environ.get("DH_PATH") or SITE).strip("/")
DRY = (os.environ.get("DRY_RUN") or "true").lower() != "false"

# kept in GitHub only
SKIP_DIRS = {"tests"}
SKIP_FILES = {"README.md", ".DS_Store"}


def local_files(root=SRC):
    """Every file to upload, as paths relative to arcade.voltarae.com/ with / separators."""
    out = []
    for d, dirs, files in os.walk(root):
        rel_dir = os.path.relpath(d, root)
        dirs[:] = sorted(x for x in dirs
                         if not x.startswith(".") and not (rel_dir == "." and x in SKIP_DIRS))
        for f in sorted(files):
            if f.startswith(".") or f in SKIP_FILES:
                continue
            rel = os.path.normpath(os.path.join(rel_dir, f)).replace(os.sep, "/")
            out.append(rel)
    return sorted(out)


def connect():
    import paramiko
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    kw = dict(hostname=HOST, port=PORT, username=USER, timeout=30,
              banner_timeout=30, auth_timeout=30,
              look_for_keys=False, allow_agent=False)
    key = os.environ.get("DH_SSH_KEY")
    if key:
        for cls in (paramiko.Ed25519Key, paramiko.RSAKey, paramiko.ECDSAKey):
            try:
                kw["pkey"] = cls.from_private_key(io.StringIO(key))
                break
            except Exception:
                pass
    elif os.environ.get("DH_PASSWORD"):
        kw["password"] = os.environ["DH_PASSWORD"]
    else:
        sys.exit("::error::Add the DH_PASSWORD secret (the DreamHost SFTP password "
                 "for %s, the user that owns %s)." % (USER, SITE))
    c.connect(**kw)
    return c


def remote_bytes(sftp, path):
    try:
        with sftp.open(path, "rb") as f:
            return f.read()
    except IOError:
        return None


def mkdirs(sftp, path):
    cur = ""
    for p in [x for x in path.strip("/").split("/") if x]:
        cur = cur + "/" + p if cur else p
        try:
            sftp.stat(cur)
        except IOError:
            sftp.mkdir(cur)


def write(summary, head):
    print(summary)
    print("::notice title=%s::%s" % ("Preview" if DRY else "Deployed",
                                     head.replace("### ", "").replace("\n", " ")))
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        open(os.environ["GITHUB_STEP_SUMMARY"], "a").write(summary + "\n")
    open("deploy-result.txt", "w").write(summary + "\n")


def main():
    files = local_files()
    if not files:
        sys.exit("::error::No files to upload: is the %s folder in the repo?" % SRC)
    if "--list" in sys.argv:
        print("\n".join(files))
        return

    sftp = connect().open_sftp()
    try:
        sftp.stat(PATH)
    except IOError:
        folders = sorted(a.filename for a in sftp.listdir_attr(".")
                         if a.st_mode and (a.st_mode & 0o170000) == 0o040000
                         and not a.filename.startswith("."))
        sys.exit("::error::There's no ~/%s folder for the DreamHost user %s, so nothing was "
                 "uploaded. If arcade.voltarae.com belongs to another DreamHost user, set the "
                 "DH_USER secret; if its folder has another name, set the DH_PATH "
                 "variable. Folders in this user's home: %s" % (PATH, USER, ", ".join(folders) or "none"))

    stamp = time.strftime("%Y%m%d-%H%M%S", time.gmtime())
    backup_root = posixpath.join("site-backups", "%s-%s" % (SITE, stamp))
    changed, same, lines = [], 0, []
    for rel in files:
        new = open(os.path.join(SRC, rel), "rb").read()
        dest = posixpath.join(PATH, rel)
        old = remote_bytes(sftp, dest)
        if old == new:
            same += 1
            continue
        what = "new file" if old is None else "changed (%d → %d bytes)" % (len(old), len(new))
        changed.append(rel)
        lines.append("- `%s`: %s" % (rel, what))
        print(rel, what)
        if DRY:
            continue
        if old is not None:
            mkdirs(sftp, posixpath.join(backup_root, posixpath.dirname(rel)))
            with sftp.open(posixpath.join(backup_root, rel), "wb") as f:
                f.write(old)
        mkdirs(sftp, posixpath.dirname(dest))
        tmp = dest + ".uploading"
        with sftp.open(tmp, "wb") as f:
            f.write(new)
        sftp.chmod(tmp, 0o644)
        try:
            sftp.posix_rename(tmp, dest)
        except Exception:
            try:
                sftp.remove(dest)
            except IOError:
                pass
            sftp.rename(tmp, dest)
        if remote_bytes(sftp, dest) != new:
            sys.exit("::error::%s did not upload correctly" % rel)

    head = ("### Preview only: nothing was uploaded." if DRY
            else "### Uploaded to %s." % SITE) + \
        " %d file%s %s, %d already up to date." % (
            len(changed), "" if len(changed) == 1 else "s",
            "would change" if DRY else "changed", same)
    if changed and not DRY and any(l.endswith("bytes)") for l in lines):
        head += "\n\nThe previous copies are on the server in `~/%s/`." % backup_root
    write(head + ("\n\n" + "\n".join(lines) if lines else ""), head)


if __name__ == "__main__":
    main()
