#!/usr/bin/env python3
"""Maintenance helper for putik.ai. Python 3.8+, standard library only.

Nothing here is required to publish: the site is plain HTML and GitHub Pages serves it as-is.
These commands just save repetitive editing.

  python3 tools/site.py build   Copy partials/head|header|footer.html into every page,
                                mark the current nav item, and regenerate sitemap.xml.
  python3 tools/site.py check   Check internal links, assets, titles, descriptions,
                                canonicals and headings; list unresolved placeholders.
  python3 tools/site.py serve   Preview locally at http://localhost:8000 (Ctrl+C to stop).

How includes work: a page contains a block like
    <!-- @include header -->  ...anything...  <!-- /@include header -->
and `build` replaces whatever is between the markers with partials/header.html.
"""
import datetime
import html.parser
import http.server
import os
import re
import socketserver
import sys
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE_URL = "https://putik.ai"
SKIP_DIRS = {"partials", "tools", ".git", ".github", "node_modules"}
INCLUDE_RE = re.compile(r"(<!-- @include (\w[\w-]*) -->)(.*?)(<!-- /@include \2 -->)", re.S)


def pages():
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS and not d.startswith("."))
        for f in sorted(filenames):
            if f.endswith(".html"):
                yield os.path.join(dirpath, f)


def rel(path):
    return os.path.relpath(path, ROOT).replace(os.sep, "/")


def read(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def write(path, text):
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


# ---------------------------------------------------------------- build
def build():
    partials = {}
    for name in os.listdir(os.path.join(ROOT, "partials")):
        if name.endswith(".html"):
            partials[name[:-5]] = read(os.path.join(ROOT, "partials", name)).strip("\n")

    changed = 0
    for path in pages():
        src = read(path)
        m = re.search(r'<body[^>]*data-page="([^"]*)"', src)
        page_key = m.group(1) if m else ""

        def sub(match):
            name = match.group(2)
            if name not in partials:
                print(f"  ! {rel(path)}: no partial named '{name}'")
                return match.group(0)
            body = partials[name]
            if name == "header" and page_key:
                body = body.replace(f'data-nav="{page_key}"', f'data-nav="{page_key}" aria-current="page"')
            return f"{match.group(1)}\n{body}\n{match.group(4)}"

        out = INCLUDE_RE.sub(sub, src)
        if out != src:
            write(path, out)
            changed += 1
    print(f"Includes synced: {changed} page(s) updated.")
    sitemap()


def page_meta(path):
    src = read(path)
    canon = re.search(r'<link rel="canonical" href="([^"]+)"', src)
    noindex = re.search(r'<meta name="robots" content="[^"]*noindex', src)
    return (canon.group(1) if canon else None), bool(noindex)


def sitemap():
    entries = []
    for path in pages():
        canon, noindex = page_meta(path)
        if noindex or not canon:
            continue
        mtime = datetime.date.fromtimestamp(os.path.getmtime(path)).isoformat()
        depth = canon.rstrip("/").count("/") - 2
        priority = "1.0" if depth == 0 else ("0.8" if depth == 1 else "0.6")
        entries.append((canon, mtime, priority))
    entries.sort(key=lambda e: (e[2] != "1.0", e[0]))
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, lastmod, pr in entries:
        lines.append(f"  <url><loc>{loc}</loc><lastmod>{lastmod}</lastmod><priority>{pr}</priority></url>")
    lines.append("</urlset>")
    write(os.path.join(ROOT, "sitemap.xml"), "\n".join(lines) + "\n")
    print(f"sitemap.xml written with {len(entries)} URL(s).")


# ---------------------------------------------------------------- check
class Collector(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links, self.ids, self.h1, self.imgs_no_alt, self.ph = [], set(), 0, 0, []
        self._in_ph = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.add(a["id"])
        for key in ("href", "src"):
            if a.get(key):
                self.links.append(a[key])
        if tag == "h1":
            self.h1 += 1
        if tag == "img" and "alt" not in a:
            self.imgs_no_alt += 1
        if "ph" in (a.get("class") or "").split():
            self.ph.append(a.get("data-todo", "(no note)"))


def resolve(url_path):
    p = urllib.parse.unquote(url_path.split("#")[0].split("?")[0])
    target = os.path.join(ROOT, p.lstrip("/"))
    if p.endswith("/"):
        return os.path.isfile(os.path.join(target, "index.html"))
    return os.path.isfile(target) or os.path.isfile(os.path.join(target, "index.html"))


def check():
    problems, placeholders = [], {}
    titles = {}
    for path in pages():
        src = read(path)
        c = Collector()
        c.feed(src)
        r = rel(path)
        is_template = r.startswith("templates/")
        title = re.search(r"<title>(.*?)</title>", src, re.S)
        desc = re.search(r'<meta name="description" content="([^"]*)"', src)
        canon, noindex = page_meta(path)
        if not title:
            problems.append(f"{r}: missing <title>")
        else:
            titles.setdefault(title.group(1).strip(), []).append(r)
        if not desc:
            problems.append(f"{r}: missing meta description")
        elif not (50 <= len(desc.group(1)) <= 165):
            problems.append(f"{r}: meta description is {len(desc.group(1))} chars (aim for 50-165)")
        if not canon and not noindex:
            problems.append(f"{r}: missing canonical")
        if c.h1 != 1:
            problems.append(f"{r}: has {c.h1} <h1> elements (should be 1)")
        if c.imgs_no_alt:
            problems.append(f"{r}: {c.imgs_no_alt} <img> without alt")
        for link in c.links:
            if link.startswith(("http:", "https:", "mailto:", "tel:", "data:", "javascript:")):
                continue
            if link.startswith("#"):
                if link[1:] and link[1:] not in c.ids:
                    problems.append(f"{r}: anchor {link} has no matching id")
                continue
            if not link.startswith("/"):
                problems.append(f"{r}: relative link '{link}' (use root-relative /path/)")
                continue
            if not resolve(link):
                problems.append(f"{r}: broken internal link {link}")
        if c.ph and not is_template:
            placeholders[r] = c.ph
    for t, where in titles.items():
        if len(where) > 1:
            problems.append(f"Duplicate title '{t}' on: {', '.join(where)}")

    print("Problems:" if problems else "No problems found.")
    for p in problems:
        print("  -", p)
    total = sum(len(v) for v in placeholders.values())
    print(f"\nPlaceholders still to resolve: {total}")
    for r, items in placeholders.items():
        print(f"  {r}: " + "; ".join(items))
    return 1 if problems else 0


# ---------------------------------------------------------------- serve
def serve(port=8000):
    os.chdir(ROOT)

    class Handler(http.server.SimpleHTTPRequestHandler):
        def send_error(self, code, message=None, explain=None):
            if code == 404 and os.path.isfile("404.html"):
                body = read("404.html").encode("utf-8")
                self.send_response(404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            super().send_error(code, message, explain)

    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", port), Handler) as httpd:
        print(f"Serving {ROOT} at http://localhost:{port}  (Ctrl+C to stop)")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "build":
        build()
    elif cmd == "check":
        sys.exit(check())
    elif cmd == "serve":
        serve(int(sys.argv[2]) if len(sys.argv) > 2 else 8000)
    else:
        print(__doc__)
