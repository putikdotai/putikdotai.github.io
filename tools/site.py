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


# ---------------------------------------------------------------- games
# The games registry (games/games.json) is the single source of truth for /games/.
# `build` renders the landing page cards, one page per game (from tools/templates/game.html),
# the "More games" block and the structured data. Drafts get a noindex page for previewing
# at their URL but are never listed. See README.md > Games.
GAMES_JSON = os.path.join(ROOT, "games", "games.json")
GAME_TEMPLATE = os.path.join(ROOT, "tools", "templates", "game.html")
GAME_REQUIRED = ["id", "slug", "status", "title", "tagline", "description", "category",
                 "playtime", "published", "cover", "ogImage", "entry"]
ICON_CLOCK = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
              'aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>')
ICON_ARROW = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
              'stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>')


def esc(value):
    return html.escape(str(value), quote=True)


def load_games():
    import json
    with open(GAMES_JSON, encoding="utf-8") as fh:
        data = json.load(fh)
    games, seen = [], set()
    for g in data.get("games", []):
        missing = [k for k in GAME_REQUIRED if not g.get(k)]
        if missing:
            raise SystemExit(f"games.json: '{g.get('id', '?')}' is missing {', '.join(missing)}")
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", g["slug"]):
            raise SystemExit(f"games.json: slug '{g['slug']}' must be lowercase words joined by hyphens")
        if g["status"] not in ("published", "draft"):
            raise SystemExit(f"games.json: '{g['id']}' status must be 'published' or 'draft'")
        if g["slug"] in seen:
            raise SystemExit(f"games.json: slug '{g['slug']}' is used twice")
        seen.add(g["slug"])
        games.append(g)
    # Featured first, then newest first, then by title
    games.sort(key=lambda g: g["title"])
    games.sort(key=lambda g: g["published"], reverse=True)
    games.sort(key=lambda g: not g.get("featured", False))
    return games


def game_card(g, heading="h2", wide=False):
    theme = g.get("theme", {})
    style = f'--card-bg: {esc(theme.get("background", "#10141c"))}; --card-accent: {esc(theme.get("accent", "#93acf2"))}'
    pb = g.get("personalBest")
    best = ""
    if pb and pb.get("storageKey"):
        best = (f'<span class="game-card-best" hidden data-best-key="{esc(pb["storageKey"])}" '
                f'data-best-path="{esc(pb.get("path", "best"))}" data-best-format="{esc(pb.get("format", "number"))}" '
                f'data-best-label="{esc(pb.get("label", "Your best"))}"></span>')
    loading = 'loading="eager" fetchpriority="high"' if wide else 'loading="lazy"'
    return f"""<a class="game-card{' game-card--wide' if wide else ''}" href="/games/{esc(g['slug'])}/" style="{style}" data-published="{esc(g['published'])}">
      <div class="game-card-cover">
        <img src="{esc(g['cover'])}" alt="" width="1600" height="1000" {loading} decoding="async">
        <span class="game-card-new" hidden>New</span>
      </div>
      <div class="game-card-body">
        <ul class="game-tags"><li>{esc(g['category'])}</li><li>{ICON_CLOCK}{esc(g['playtime'])}</li></ul>
        <{heading} class="game-card-title">{esc(g['title'])}</{heading}>
        <p class="game-card-tagline">{esc(g['tagline'])}</p>
        <p class="game-card-desc">{esc(g['description'])}</p>
        <div class="game-card-foot">
          <span class="btn btn--primary game-card-cta">Play now{ICON_ARROW}</span>
          {best}
        </div>
      </div>
    </a>"""


def games_jsonld_list(published):
    import json
    items = [{"@type": "ListItem", "position": i + 1, "url": f"{SITE_URL}/games/{g['slug']}/", "name": g["title"]}
             for i, g in enumerate(published)]
    data = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Games",
            "url": f"{SITE_URL}/games/", "description": "Little browser games and creative experiments by Putik Dhiraramanti.",
            "author": {"@id": f"{SITE_URL}/#person"},
            "mainEntity": {"@type": "ItemList", "itemListElement": items}}
    return '<script type="application/ld+json">\n' + json.dumps(data, indent=2, ensure_ascii=False).replace("<", "\\u003c") + "\n</script>"


def game_jsonld(g):
    import json
    data = {"@context": "https://schema.org", "@type": "VideoGame", "name": g["title"],
            "description": g["description"], "url": f"{SITE_URL}/games/{g['slug']}/",
            "image": SITE_URL + g["ogImage"], "genre": g["category"], "gamePlatform": "Web browser",
            "applicationCategory": "Game", "operatingSystem": "Any", "playMode": "SinglePlayer",
            "datePublished": g["published"], "isAccessibleForFree": True,
            "author": {"@type": "Person", "@id": f"{SITE_URL}/#person", "name": "Putik Dhiraramanti", "url": f"{SITE_URL}/"}}
    if g.get("playtimeISO"):
        data["timeRequired"] = g["playtimeISO"]
    return json.dumps(data, indent=2, ensure_ascii=False).replace("<", "\\u003c")


def build_games():
    import json
    if not os.path.isfile(GAMES_JSON):
        return
    games = load_games()
    published = [g for g in games if g["status"] == "published"]

    # 1. Landing page cards and structured data
    landing = os.path.join(ROOT, "games", "index.html")
    src = read(landing)
    # One game: a wide card. Two games: two equal cards side by side. Three or more: the
    # featured game goes wide above the grid.
    n = len(published)
    wide = [n == 1 or (n >= 3 and g.get("featured", False)) for g in published]
    cards = "\n    ".join(game_card(g, "h2", wide=w) for g, w in zip(published, wide))
    # when exactly two regular cards remain, they share one row evenly instead of leaving a gap
    grid_class = "game-grid game-grid--two" if wide.count(False) == 2 else "game-grid"
    grid = f'<div class="{grid_class}">\n    {cards}\n    </div>' if published else ""
    out = re.sub(r"(<!-- @games:list -->)(.*?)(<!-- /@games:list -->)", lambda m: f"{m.group(1)}\n    {grid}\n{m.group(3)}", src, flags=re.S)
    out = re.sub(r"(<!-- @games:jsonld -->)(.*?)(<!-- /@games:jsonld -->)", lambda m: f"{m.group(1)}\n{games_jsonld_list(published)}\n{m.group(3)}", out, flags=re.S)
    if out != src:
        write(landing, out)

    # 2. One page per game
    template = read(GAME_TEMPLATE)
    for g in games:
        others = [o for o in published if o["slug"] != g["slug"]][:3]
        more = ""
        if others:
            more = ('  <section class="section--tight section--rule more-games" aria-labelledby="more-games-title">\n'
                    '    <div class="wrap">\n      <h2 id="more-games-title">More games</h2>\n      <div class="game-grid">\n      '
                    + "\n      ".join(game_card(o, "h3") for o in others) + "\n      </div>\n    </div>\n  </section>")
        entry = dict(g["entry"])
        seo = g.get("seo", {})
        values = {
            "seo_title": seo.get("title") or f"{g['title']}: {g['tagline']} | Putik Dhiraramanti",
            "seo_description": seo.get("description") or g["description"],
            "canonical": f"{SITE_URL}/games/{g['slug']}/",
            "og_image": SITE_URL + g["ogImage"],
            "og_image_alt": g.get("coverAlt") or g["title"],
            "title": g["title"], "tagline": g["tagline"], "description": g["description"],
            "category": g["category"], "playtime": g["playtime"],
            "share_text": f"{g['title']}: {g['tagline']} Play it at putik.ai.",
            "theme_bg": g.get("theme", {}).get("background", "#10141c"),
            "min_height": entry.get("minHeight", "560px"),
        }
        page = template
        for k, v in values.items():
            page = page.replace("{{" + k + "}}", esc(v))
        page = page.replace("{{entry_json}}", esc(json.dumps(entry, separators=(",", ":"))))
        page = page.replace("{{jsonld}}", game_jsonld(g))
        page = page.replace("{{robots}}", '<meta name="robots" content="noindex">\n' if g["status"] == "draft" else "")
        page = page.replace("{{more_games}}", more)
        left = re.findall(r"\{\{\w+\}\}", page)
        if left:
            raise SystemExit(f"game template: unfilled {', '.join(sorted(set(left)))}")
        target = os.path.join(ROOT, "games", g["slug"], "index.html")
        os.makedirs(os.path.dirname(target), exist_ok=True)
        if not os.path.isfile(target) or strip_includes(read(target)) != strip_includes(page):
            write(target, page)
    print(f"Games: {len(published)} published, {len(games) - len(published)} draft.")


def strip_includes(text):
    return INCLUDE_RE.sub(lambda m: m.group(1) + m.group(4), text)


# ---------------------------------------------------------------- build
def build():
    build_games()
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
            # A page that sets its own og:image (e.g. a game) keeps it: drop the default from the head partial.
            if name == "head" and re.search(r'<meta property="og:image"', strip_includes(src)):
                body = "\n".join(l for l in body.split("\n") if "og:image" not in l)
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
        # A game's own internal pages (e.g. an iframe game's play.html) are not site pages.
        if r.startswith("games/") and not r.endswith("index.html"):
            continue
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
