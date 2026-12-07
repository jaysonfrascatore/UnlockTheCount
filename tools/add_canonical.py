"""Gives every page on the site a canonical link to its unlockthecount.com address.

Search engines then treat unlockthecount.com as the one real copy of each page,
even though an older copy also lives on GitHub Pages. Safe to run again: pages
that already have a canonical link are left alone. Redirect pages are skipped.
"""
import pathlib, re

PUB = pathlib.Path(__file__).resolve().parent.parent / "public"
SITE = "https://unlockthecount.com/"

def run():
    added = 0
    for f in PUB.rglob("index.html"):
        s = f.read_text(encoding="utf-8")
        if 'rel="canonical"' in s or 'http-equiv="refresh"' in s:
            continue
        rel = f.parent.relative_to(PUB).as_posix()
        url = SITE + (rel + "/" if rel != "." else "")
        tag = f'<link rel="canonical" href="{url}">'
        s2, n = re.subn(r"(</title>)", r"\1\n" + tag, s, count=1)
        if n:
            f.write_text(s2, encoding="utf-8"); added += 1
    return added

if __name__ == "__main__":
    print(f"added a canonical link to {run()} pages")
