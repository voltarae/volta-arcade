#!/usr/bin/env python3
"""Put Raeomatic on the arcade: copy the game from the voltarae/starmatic repo into arcade/starmatic/.

Raeomatic is built and tested in its own repo, and publishes from there. The arcade plays the same game at
arcade.voltarae.com/starmatic/, with skies saved to arcade accounts (wp/mu-plugins/arcade-accounts/starmatic.php).
The deploy runs this before it uploads, so the arcade always has Raeomatic's latest main. Nothing here changes
Raeomatic's own repo.

What the arcade's copy adds to the page, and nothing else:
  - a few lines at the top of <head> that point the game's account saving at this site
    (window.STARMATIC_SERVER, with the API at /index.php?rest_route=/starmatic/v1/, which works whatever
    WordPress's permalink setting is; older copies of the game read window.STARMATIC_ACCOUNT instead, so that
    stays too)
  - under the game's introduction and in its footer: back to Volta's Arcade, Support Raeomatic and Hire Volta
  - the account wording names the arcade account instead of voltarae.com
  - a link to this copy's code, for the AGPL (the game keeps its own link to Raeomatic's code)

Usage:
  python3 tools/build_starmatic.py                 # downloads Raeomatic's main from GitHub
  python3 tools/build_starmatic.py --src ../starmatic
  python3 tools/build_starmatic.py --src DIR --out DIR
"""
import argparse, os, re, shutil, subprocess, sys, tempfile

# The game's repo is being renamed from starmatic to raeomatic, and a small "starmatic" repo may then only forward
# visitors to the new address. So try raeomatic first, and use a copy only if it is the game (it keeps skies under
# goal-galaxy-v1), never the forwarding page.
REPOS = ["https://github.com/voltarae/raeomatic.git", "https://github.com/voltarae/starmatic.git"]
REPO = REPOS[0]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "arcade", "starmatic")
FILES = ["index.html", "sw.js", "manifest.webmanifest", "LICENSE", "NOTICE.md"]
FOLDERS = ["fonts", "icons"]

SUPPORT = "https://voltarae.com/starmatic/support/"
HIRE = "https://voltarae.com/contact/"
THIS_CODE = "https://github.com/voltarae/volta-arcade"

SHIM = """<script>
/* Volta's Arcade (tools/build_starmatic.py in voltarae/volta-arcade): Raeomatic accounts are arcade accounts here.
   The game saves to this site's /index.php?rest_route=/starmatic/v1/ (works whatever WordPress's permalink
   setting is) and connects at /index.php?arcade=skylink. */
window.STARMATIC_SERVER = {
  kind: "account", name: "your Volta\u2019s Arcade account",
  api: location.origin + "/index.php?rest_route=/starmatic/v1/",
  connect: location.origin + "/index.php?arcade=skylink",
  page: location.origin + "/index.php?arcade=account#starmatic"
};
/* Older copies of the game read STARMATIC_ACCOUNT and ask for <account>/wp-json/starmatic/v1/…: this sends that
   to /index.php?rest_route=/starmatic/v1/…, and connecting goes to /starmatic-link/starmatic/connect/. */
window.STARMATIC_ACCOUNT = location.origin + "/starmatic-link";
(function () {
  var base = location.origin + "/starmatic-link/wp-json/", f = window.fetch;
  if (!f) return;
  window.fetch = function (u, o) {
    if (typeof u === "string" && u.indexOf(base) === 0) {
      var rest = u.slice(base.length), q = rest.indexOf("?");
      u = location.origin + "/index.php?rest_route=/" + (q < 0 ? rest : rest.slice(0, q) + "&" + rest.slice(q + 1));
    }
    return f.call(this, u, o);
  };
})();
</script>
"""

LINKS = ('<a href="/">Volta&rsquo;s Arcade</a> · <a href="%s">Support Raeomatic</a> · <a href="%s">Hire Volta</a>'
         % (SUPPORT, HIRE))
FOOT = ('<span class="arc-links"><a href="/">Back to Volta&rsquo;s Arcade</a> · <a href="%s">Hire Volta</a> · '
        '<a href="%s">this copy&rsquo;s code</a></span>' % (HIRE, THIS_CODE))

# account wording older copies of the game had: (what the game says, what the arcade's copy says).
# Newer copies already name "your Volta's Arcade account" (from STARMATIC_SERVER above), so these are skipped there.
WORDS = [
    ("Keep your skies in a free Starmatic account on voltarae.com and open them on any device.",
     "Keep your skies in your free Volta\u2019s Arcade account and open them on any device."),
]


def patch(html, commit=""):
    """The arcade's copy of the page. Returns (html, notes): a note for each change that couldn't be made."""
    notes = []
    new_game = "window.STARMATIC_SERVER" in html
    if not new_game and "window.STARMATIC_ACCOUNT" not in html:
        notes.append("The game reads neither window.STARMATIC_SERVER nor window.STARMATIC_ACCOUNT, so it can't save to arcade accounts.")
    m = re.search(r"<head[^>]*>", html)
    if not m:
        raise SystemExit("Raeomatic's page has no <head>: not building it.")
    mark = "\n<!-- Volta's Arcade copy of Raeomatic%s, made by tools/build_starmatic.py in voltarae/volta-arcade -->\n" % (
        (" from voltarae/starmatic " + commit) if commit else "")
    html = html[:m.end()] + mark + SHIM + html[m.end():]
    lede = re.search(r'<p class="lede">.*?</p>', html, re.S)
    if lede:
        html = html[:lede.end()] + '\n      <p class="sub arc-links">' + LINKS + "</p>" + html[lede.end():]
    else:
        notes.append("No introduction paragraph found for the arcade links.")
    foot = html.find("</footer>")
    if foot >= 0:
        html = html[:foot] + FOOT + html[foot:]
    else:
        notes.append("No footer found for the arcade links.")
    for old, new in WORDS:
        if old in html:
            html = html.replace(old, new)
        elif not new_game:
            notes.append("Wording not found, left as it is: " + old[:60])
    return html, notes


def build(src, out, commit=""):
    if not os.path.isfile(os.path.join(src, "index.html")):
        raise SystemExit("No Raeomatic index.html in " + src)
    tmp = out + ".new"
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    for f in FILES:
        if os.path.isfile(os.path.join(src, f)):
            shutil.copy2(os.path.join(src, f), os.path.join(tmp, f))
    for d in FOLDERS:
        if os.path.isdir(os.path.join(src, d)):
            shutil.copytree(os.path.join(src, d), os.path.join(tmp, d))
    with open(os.path.join(src, "index.html"), encoding="utf-8") as fh:
        html, notes = patch(fh.read(), commit)
    with open(os.path.join(tmp, "index.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    shutil.rmtree(out, ignore_errors=True)
    os.rename(tmp, out)
    return notes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", help="a Raeomatic folder (otherwise Raeomatic's main is downloaded from GitHub)")
    ap.add_argument("--out", default=OUT)
    a = ap.parse_args()
    src, work, commit = a.src, None, ""
    if not src:
        work = tempfile.mkdtemp()
        src = os.path.join(work, "starmatic")
        for url in REPOS:
            shutil.rmtree(src, ignore_errors=True)
            got = subprocess.run(["git", "clone", "-q", "--depth", "1", url, src], capture_output=True, text=True)
            page = os.path.join(src, "index.html")
            if got.returncode == 0 and os.path.exists(page) and "goal-galaxy-v1" in open(page, encoding="utf-8").read():
                break
        else:
            sys.exit("Raeomatic couldn't be downloaded from " + " or ".join(REPOS))
    try:
        commit = subprocess.run(["git", "-C", src, "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    except OSError:
        pass
    notes = build(src, a.out, commit)
    print("Raeomatic%s copied to %s" % ((" " + commit) if commit else "", os.path.relpath(a.out, ROOT)))
    for n in notes:
        print("::warning title=Raeomatic on the arcade::" + n)
    if work:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
