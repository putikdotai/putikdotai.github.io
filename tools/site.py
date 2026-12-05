#!/usr/bin/env python3
"""Maintenance helper for putik.ai. Python 3.8+, standard library only.

Nothing here is required to publish: the site is plain HTML and GitHub Pages serves it as-is.
These commands just save repetitive editing.

  python3 tools/site.py build   Copy partials/head|header|footer.html into every page,
                                mark the current nav item, write each page's SEO block
                                (structured data + robots, from tools/seo.json) and
                                regenerate sitemap.xml.
  python3 tools/site.py check   Check internal links, assets, titles, descriptions,
                                canonicals, social tags, structured data and headings;
                                list unresolved placeholders.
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
import json
import socketserver
import subprocess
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


def grid_modifier(n):
    """Pick a column count that leaves no card alone on its last row."""
    if n == 2 or n == 4:
        return " game-grid--two"
    if n % 3 == 0:
        return " game-grid--three"
    if n == 5:
        return " game-grid--five"
    return ""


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
    # a smaller cover (same name with -800) lets phones and normal cards skip the full-size image
    small = g["cover"].replace(".webp", "-800.webp")
    srcset = ""
    if small != g["cover"] and os.path.isfile(os.path.join(ROOT, small.lstrip("/"))):
        sizes = "(min-width: 56rem) 720px, 100vw" if wide else "(min-width: 46rem) 50vw, 100vw"
        srcset = f' srcset="{esc(small)} 800w, {esc(g["cover"])} 1600w" sizes="{sizes}"'
    return f"""<a class="game-card{' game-card--wide' if wide else ''}" href="/games/{esc(g['slug'])}/" style="{style}" data-published="{esc(g['published'])}">
      <div class="game-card-cover">
        <img src="{esc(g['cover'])}"{srcset} alt="{esc(g.get('coverAlt', ''))}" width="1600" height="1000" {loading} decoding="async">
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


def game_info(g):
    """Crawlable text under the game: how to play and what it is about (from games.json)."""
    steps = g.get("howToPlay") or []
    about = g.get("about") or []
    if not steps and not about:
        return ""
    if isinstance(about, str):
        about = [about]
    parts = ['  <section class="section--tight game-info" aria-label="About ' + esc(g["title"]) + '">',
             '    <div class="wrap game-info-grid">']
    if steps:
        parts.append('      <div>\n        <h2>How to play</h2>\n        <ol class="game-steps">\n'
                     + "\n".join(f"          <li>{esc(x)}</li>" for x in steps) + "\n        </ol>\n      </div>")
    if about:
        parts.append(f'      <div>\n        <h2>About {esc(g["title"])}</h2>\n'
                     + "\n".join(f"        <p>{esc(x)}</p>" for x in about) + "\n      </div>")
    parts.append("    </div>\n  </section>")
    return "\n".join(parts)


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
    # featured game goes wide above the grid. Two or three regular cards always fill one row.
    n = len(published)
    wide = [n == 1 or (n >= 3 and g.get("featured", False)) for g in published]
    cards = "\n    ".join(game_card(g, "h2", wide=w) for g, w in zip(published, wide))
    # when exactly two regular cards remain, they share one row evenly instead of leaving a gap
    regular = wide.count(False)
    grid_class = "game-grid" + grid_modifier(regular)
    grid = f'<div class="{grid_class}">\n    {cards}\n    </div>' if published else ""
    out = re.sub(r"(<!-- @games:list -->)(.*?)(<!-- /@games:list -->)", lambda m: f"{m.group(1)}\n    {grid}\n{m.group(3)}", src, flags=re.S)
    out = re.sub(r"\n?<!-- @games:jsonld -->.*?<!-- /@games:jsonld -->", "", out, flags=re.S)  # structured data: see build_seo()
    if out != src:
        write(landing, out)

    # 2. One page per game
    template = read(GAME_TEMPLATE)
    for g in games:
        others = [o for o in published if o["slug"] != g["slug"]][:3]
        more = ""
        if others:
            more = ('  <section class="section--tight section--rule more-games" aria-labelledby="more-games-title">\n'
                    '    <div class="wrap">\n      <h2 id="more-games-title">More games</h2>\n      <div class="game-grid' + grid_modifier(len(others)) + '">\n      '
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
        page = page.replace("{{robots}}", '<meta name="robots" content="noindex">\n' if g["status"] == "draft" else "")
        page = page.replace("{{more_games}}", more)
        page = page.replace("{{game_info}}", game_info(g))
        left = re.findall(r"\{\{\w+\}\}", page)
        if left:
            raise SystemExit(f"game template: unfilled {', '.join(sorted(set(left)))}")
        target = os.path.join(ROOT, "games", g["slug"], "index.html")
        os.makedirs(os.path.dirname(target), exist_ok=True)
        if not os.path.isfile(target) or strip_includes(strip_seo(read(target))) != strip_includes(page):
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
    build_seo()
    sitemap()


def page_meta(path):
    src = strip_seo(read(path))
    canon = re.search(r'<link rel="canonical" href="([^"]+)"', src)
    noindex = re.search(r'<meta name="robots" content="[^"]*noindex', src)
    return (canon.group(1) if canon else None), bool(noindex)


DEFAULT_OG = f"{SITE_URL}/assets/img/og-default.png"


def sitemap():
    """Every page with a canonical URL and no noindex, newest-first priority by depth.
    lastmod = the file's last commit date; pages with their own share image list it too."""
    entries = []
    for path in pages():
        r = rel(path)
        if r.startswith(("templates/", "partials/")):
            continue
        canon, noindex = page_meta(path)
        if noindex or not canon:
            continue
        depth = canon.rstrip("/").count("/") - 2
        priority = "1.0" if depth == 0 else ("0.8" if depth == 1 else "0.6")
        img = head_value(read(path), r'<meta property="og:image" content="([^"]*)"')
        entries.append((canon, git_date(path), priority, img if img and img != DEFAULT_OG else None))
    entries.sort(key=lambda e: (e[2] != "1.0", e[0]))
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
    for loc, lastmod, pr, img in entries:
        extra = f"<image:image><image:loc>{esc(img)}</image:loc></image:image>" if img else ""
        lines.append(f"  <url><loc>{esc(loc)}</loc><lastmod>{lastmod}</lastmod><priority>{pr}</priority>{extra}</url>")
    lines.append("</urlset>")
    write(os.path.join(ROOT, "sitemap.xml"), "\n".join(lines) + "\n")
    print(f"sitemap.xml written with {len(entries)} URL(s).")


# ---------------------------------------------------------------- seo
# Every public page gets one generated block in its <head>, between <!-- @seo --> markers:
# a robots tag and a single JSON-LD @graph (WebSite, Person, the page itself, its breadcrumb,
# plus a VideoGame, game list or Article where the page is one). The page's own <title>,
# meta description, canonical and og:image stay the source for its text; tools/seo.json holds
# the site identity and any per-page overrides. Nothing here is visible on the page.
SEO_JSON = os.path.join(ROOT, "tools", "seo.json")
SEO_RE = re.compile(r"\n?<!-- @seo -->.*?<!-- /@seo -->", re.S)
LD_RE = re.compile(r'\n?<script type="application/ld\+json">.*?</script>', re.S)
ROBOTS_INDEX = "index, follow, max-image-preview:large, max-snippet:-1"
# Standing content rule: the site says "West Asia", never these names (see README.md).
BANNED = re.compile(r"\b(iran|iranian|tehran|persia|persian|farsi)\b", re.I)


def git_date(path):
    """Last commit date of a file (YYYY-MM-DD); today if it has uncommitted changes."""
    today = datetime.date.today().isoformat()
    try:
        dirty = subprocess.run(["git", "status", "--porcelain", "--", path], cwd=ROOT,
                               capture_output=True, text=True, timeout=10).stdout.strip()
        if dirty:
            return today
        out = subprocess.run(["git", "log", "-1", "--format=%cs", "--", path], cwd=ROOT,
                             capture_output=True, text=True, timeout=10).stdout.strip()
        return out or today
    except Exception:
        return datetime.date.fromtimestamp(os.path.getmtime(path)).isoformat()


def iso_datetime(day):
    """A date as a full ISO 8601 date-time for structured data (Google rejects date-only values
    as "Invalid datetime value"). Midnight UTC on that day, so the value only changes when the
    date does and rebuilding after a commit never changes the page again."""
    if not day or "T" in day:
        return day
    return f"{day}T00:00:00+00:00"


DATETIME_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$")


def text_of(fragment):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment or ""))).strip()


def head_value(src, pattern):
    m = re.search(pattern, src, re.S)
    return html.unescape(m.group(1)).strip() if m else None


def page_info(src):
    return {
        "title": head_value(src, r"<title>(.*?)</title>"),
        "description": head_value(src, r'<meta name="description" content="([^"]*)"'),
        "canonical": head_value(src, r'<link rel="canonical" href="([^"]+)"'),
        "og_type": head_value(src, r'<meta property="og:type" content="([^"]*)"'),
        "og_image": head_value(src, r'<meta property="og:image" content="([^"]*)"'),
        "published": head_value(src, r'<meta property="article:published_time" content="([^"]*)"'),
        "h1": text_of(head_value(src, r"<h1[^>]*>(.*?)</h1>")),
        "noindex": bool(re.search(r'<meta name="robots" content="[^"]*noindex', strip_seo(src))),
    }


def strip_seo(text):
    return SEO_RE.sub("", text)


def url_path_of(path):
    r = rel(path)
    return "/" if r == "index.html" else "/" + r[: -len("index.html")]


def build_seo():
    cfg = json.loads(read(SEO_JSON))
    site, person = cfg["site"], cfg["person"]
    pages_cfg = cfg.get("pages", {})
    games = load_games() if os.path.isfile(GAMES_JSON) else []
    published = [g for g in games if g["status"] == "published"]
    games_by_path = {f"/games/{g['slug']}/": g for g in games}

    person_id, site_id = f"{SITE_URL}/#person", f"{SITE_URL}/#website"
    person_node = {
        "@type": "Person", "@id": person_id, "name": person["name"], "alternateName": person.get("alternateName"),
        "url": f"{SITE_URL}/", "jobTitle": person.get("jobTitle"), "description": person.get("description"),
        "worksFor": {"@type": "Organization", "name": person["worksFor"]} if person.get("worksFor") else None,
        "address": dict({"@type": "PostalAddress"}, **person["address"]) if person.get("address") else None,
        "alumniOf": [{"@type": "CollegeOrUniversity", "name": n} for n in person.get("alumniOf", [])] or None,
        "knowsAbout": person.get("knowsAbout"), "sameAs": person.get("sameAs"),
    }
    website_node = {
        "@type": "WebSite", "@id": site_id, "url": f"{SITE_URL}/", "name": site["name"],
        "alternateName": site.get("alternateName"), "description": site.get("description"),
        "inLanguage": site.get("language", "en"), "publisher": {"@id": person_id},
    }

    # page path -> info, for breadcrumb labels and parents
    infos = {}
    for path in pages():
        r = rel(path)
        if r.startswith(("templates/", "partials/")) or not r.endswith("index.html") or "/game/" in r:
            continue
        infos[url_path_of(path)] = (path, page_info(read(path)))

    def label(p):
        if p == "/":
            return "Home"
        if p in pages_cfg and pages_cfg[p].get("name"):
            return pages_cfg[p]["name"]
        if p in games_by_path:
            return games_by_path[p]["title"]
        return (infos.get(p, (None, {}))[1].get("h1") or p.strip("/").split("/")[-1]).strip()

    def parent(p):
        if p == "/":
            return None
        if p in pages_cfg and pages_cfg[p].get("parent"):
            return pages_cfg[p]["parent"]
        up = p.rstrip("/").rsplit("/", 1)[0] + "/"
        return up if up in infos or up == "/" else "/"

    changed = 0
    for p, (path, info) in sorted(infos.items()):
        src = read(path)
        base = strip_seo(src)
        if info["noindex"] or not info["canonical"]:
            out = base
        else:
            url = info["canonical"]
            pc = pages_cfg.get(p, {})
            game = games_by_path.get(p)
            image = info["og_image"] or SITE_URL + site["image"]
            page_node = {
                "@type": pc.get("type", "WebPage"), "@id": url + "#webpage", "url": url,
                "name": info["title"], "description": info["description"],
                "isPartOf": {"@id": site_id}, "inLanguage": site.get("language", "en"),
                "primaryImageOfPage": {"@type": "ImageObject", "url": image},
                "dateModified": iso_datetime(git_date(path)), "author": {"@id": person_id},
            }
            nodes = [website_node, person_node, page_node]
            if pc.get("mainEntity") == "person":
                page_node["mainEntity"] = {"@id": person_id}
                page_node["about"] = {"@id": person_id}
            if pc.get("about"):
                page_node["about"] = {"@type": "Organization", "name": pc["about"]}
            if game:
                game_node = {
                    "@type": "VideoGame", "@id": url + "#game", "name": game["title"], "url": url,
                    "description": game["description"], "image": SITE_URL + game["ogImage"],
                    "genre": game["category"], "gamePlatform": "Web browser", "applicationCategory": "Game",
                    "operatingSystem": "Any", "playMode": "SinglePlayer", "isAccessibleForFree": True,
                    "inLanguage": site.get("language", "en"), "datePublished": iso_datetime(game["published"]),
                    "timeRequired": game.get("playtimeISO"), "keywords": ", ".join(game.get("keywords", [])) or None,
                    "author": {"@id": person_id}, "publisher": {"@id": person_id},
                }
                page_node["mainEntity"] = {"@id": url + "#game"}
                nodes.append(game_node)
            if p == "/games/" and published:
                nodes.append({"@type": "ItemList", "@id": url + "#list", "itemListElement": [
                    {"@type": "ListItem", "position": i + 1, "url": f"{SITE_URL}/games/{g['slug']}/", "name": g["title"]}
                    for i, g in enumerate(published)]})
                page_node["mainEntity"] = {"@id": url + "#list"}
            if info["og_type"] == "article" and info["published"]:
                nodes.append({
                    "@type": "Article", "@id": url + "#article", "headline": info["h1"] or info["title"],
                    "description": info["description"], "image": image, "datePublished": iso_datetime(info["published"]),
                    "dateModified": iso_datetime(git_date(path)), "author": {"@id": person_id}, "publisher": {"@id": person_id},
                    "mainEntityOfPage": {"@id": url + "#webpage"}, "inLanguage": site.get("language", "en"),
                })
            if p != "/":
                trail, q = [], p
                while q:
                    trail.insert(0, q)
                    q = parent(q)
                page_node["breadcrumb"] = {"@id": url + "#breadcrumb"}
                nodes.append({"@type": "BreadcrumbList", "@id": url + "#breadcrumb", "itemListElement": [
                    {"@type": "ListItem", "position": i + 1, "name": label(q), "item": SITE_URL + q}
                    for i, q in enumerate(trail)]})

            def clean(o):
                if isinstance(o, dict):
                    return {k: clean(v) for k, v in o.items() if v not in (None, [], "")}
                if isinstance(o, list):
                    return [clean(v) for v in o]
                return o
            graph = json.dumps({"@context": "https://schema.org", "@graph": clean(nodes)}, ensure_ascii=False, separators=(",", ":"))
            graph = graph.replace("<", "\\u003c")
            block = (f'<!-- @seo -->\n<meta name="robots" content="{ROBOTS_INDEX}">\n'
                     f'<script type="application/ld+json">\n{graph}\n</script>\n<!-- /@seo -->')
            # one structured-data source per page: hand-written JSON-LD outside the block is replaced
            base = LD_RE.sub("", base)
            out = base.replace("</head>", block + "\n</head>", 1)
        if out != src:
            write(path, out)
            changed += 1
    print(f"SEO blocks written: {changed} page(s) updated.")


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


def seo_problems(path, src):
    """Search and sharing checks for one page (see README.md > SEO)."""
    out = []
    plain = re.sub(r"<script.*?</script>|<style.*?</style>", " ", src, flags=re.S)
    if BANNED.search(text_of(plain)) or BANNED.search(" ".join(re.findall(r'content="([^"]*)"', src))):
        out.append("names a country or city the site refers to as West Asia")
    canon, noindex = page_meta(path)
    if noindex or not canon:
        return out
    expected = SITE_URL + url_path_of(path)
    if canon != expected:
        out.append(f"canonical {canon} should be {expected}")
    title = head_value(src, r"<title>(.*?)</title>") or ""
    if len(title) > 70:
        out.append(f"title is {len(title)} chars (search results show about 60-70)")
    for prop in ("og:title", "og:description", "og:url", "og:image", "og:type"):
        if not re.search(rf'<meta property="{prop}" content="[^"]+"', src):
            out.append(f"missing {prop}")
    og_url = head_value(src, r'<meta property="og:url" content="([^"]*)"')
    if og_url and og_url != canon:
        out.append(f"og:url {og_url} differs from canonical")
    blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', src, re.S)
    if len(blocks) != 1 or "<!-- @seo -->" not in src:
        out.append(f"expected 1 generated structured-data block, found {len(blocks)} (run build)")
    for b in blocks:
        try:
            data = json.loads(b)
            graph = data.get("@graph", [data])
            types = {n.get("@type") for n in graph}
            if url_path_of(path) != "/" and "BreadcrumbList" not in types:
                out.append("structured data has no BreadcrumbList")
            for n in graph:
                for key in ("dateModified", "datePublished", "dateCreated"):
                    if key in n and not DATETIME_RE.match(str(n[key])):
                        out.append(f"{n.get('@type')} {key} '{n[key]}' must be a full date-time with time zone")
        except ValueError as e:
            out.append(f"invalid JSON-LD: {e}")
    return out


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
        if not is_template:
            problems.extend(f"{r}: {x}" for x in seo_problems(path, src))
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
