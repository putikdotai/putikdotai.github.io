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
  python3 tools/site.py preview Build a private copy that also shows draft and in-review
                                blog articles (with review notes) and serve it on :8000.
  python3 tools/site.py og      Draw a share image for every blog article that lacks one
                                (needs Playwright; run on your own machine).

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

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blog as blogmod  # noqa: E402  (tools/blog.py)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE_URL = "https://putik.ai"
SKIP_DIRS = {"partials", "tools", "content", ".git", ".github", "node_modules"}
INCLUDE_DRAFTS = "--drafts" in sys.argv  # set by `preview`; never use it for the real site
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


GAMES_NOTE_LOCAL = "Scores stay in this browser. No accounts, no global leaderboards: just you against your last run."
GAMES_NOTE_LEADERBOARD = "Play without an account. Add a nickname and your best scores join the public leaderboards; skip it and they stay in this browser."


THEMES_JSON = os.path.join(ROOT, "games", "themes", "themes.json")


def build_game_themes():
    """games/themes/themes.json -> one stylesheet per company family (games/themes/<family>.css).
    Each sets --brand-* custom properties on the game's shadow host; the game's own token block extends them."""
    import json
    if not os.path.isfile(THEMES_JSON):
        return
    with open(THEMES_JSON, encoding="utf-8") as fh:
        data = json.load(fh)
    semantic = {k: v for k, v in data.get("semantic", {}).items() if not k.startswith("$")}
    for fam, spec in data["families"].items():
        lines = [f"/* {spec['name']}-inspired colour family. Generated by tools/site.py from games/themes/themes.json:",
                 "   edit that file, not this one. Inspiration only: no logos or affiliation. */",
                 ":host, :root {"]
        for k, v in spec["tokens"].items():
            lines.append(f"  --brand-{k}: {v};")
        for k, v in semantic.items():
            lines.append(f"  --brand-{k}: {v};")
        lines.append("}")
        out = "\n".join(lines) + "\n"
        path = os.path.join(ROOT, "games", "themes", fam + ".css")
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old != out:
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(out)


def leaderboard_settings():
    import json
    with open(GAMES_JSON, encoding="utf-8") as fh:
        return json.load(fh).get("leaderboards") or {}


def family_tokens(fam):
    import json
    if not fam or not os.path.isfile(THEMES_JSON):
        return {}
    with open(THEMES_JSON, encoding="utf-8") as fh:
        return json.load(fh)["families"].get(fam, {}).get("tokens", {})


def leaderboard_section(g, settings):
    """The global leaderboard under a game. Empty unless leaderboards are enabled in games.json
    and the game lists its boards. assets/js/games.js fills it from the API."""
    import json
    boards = (g.get("leaderboard") or {}).get("boards") or []
    if not settings.get("enabled") or not settings.get("api") or not boards or g["status"] != "published":
        return ""
    cfg = {"api": settings["api"].rstrip("/"), "game": g["id"], "title": g["title"], "boards": boards}
    tok = family_tokens(g.get("family"))
    accent = (' style="--lb-accent: ' + esc(tok["highlight"]) + '; --lb-accent-ink: ' + esc(tok.get("highlight-text", "#fff")) + '"') if tok.get("highlight") else ""
    return ('  <section class="section--tight lb-band" aria-labelledby="lb-title"' + accent + ' data-leaderboard="' + esc(json.dumps(cfg, separators=(",", ":"))) + '">\n'
            '    <div class="wrap">\n'
            '      <div class="lb-head">\n'
            '        <h2 id="lb-title">Leaderboard</h2>\n'
            '        <p class="lb-note">Play without an account. Add a nickname and your best scores join the public leaderboards; skip it and they stay in this browser.</p>\n'
            '      </div>\n'
            '      <div class="lb-body" data-lb-body><p class="lb-empty">Loading the leaderboard…</p></div>\n'
            '      <noscript><p class="lb-empty">The leaderboard needs JavaScript.</p></noscript>\n'
            '    </div>\n'
            '  </section>')


def build_games():
    import json
    if not os.path.isfile(GAMES_JSON):
        return
    games = load_games()
    lb_settings = leaderboard_settings()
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
    # The privacy note under the grid follows the leaderboard switch
    note = (GAMES_NOTE_LEADERBOARD if lb_settings.get("enabled") else GAMES_NOTE_LOCAL)
    out = re.sub(r'<p class="games-note">.*?</p>', lambda m: f'<p class="games-note">{note}</p>', out, count=1, flags=re.S)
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
        if g.get("family"):  # the company theme loads first, so the game's own styles can extend it
            entry["styles"] = ["/games/themes/" + g["family"] + ".css"] + list(entry.get("styles", []))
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
        lb = leaderboard_section(g, lb_settings)
        page = page.replace("{{leaderboard}}\n", lb + "\n" if lb else "")
        left = re.findall(r"\{\{\w+\}\}", page)
        if left:
            raise SystemExit(f"game template: unfilled {', '.join(sorted(set(left)))}")
        target = os.path.join(ROOT, "games", g["slug"], "index.html")
        os.makedirs(os.path.dirname(target), exist_ok=True)
        if not os.path.isfile(target) or strip_includes(strip_seo(read(target))) != strip_includes(page):
            write(target, page)
    print(f"Games: {len(published)} published, {len(games) - len(published)} draft.")



# ---------------------------------------------------------------- blog
# Articles live in content/blog/<slug>.md (see tools/blog.py and README.md > Blog). `build`
# renders /blog/, one page per published article, one page per category, the RSS feed, the
# search index and the "From the blog" list on the home page. Generated pages carry a marker
# comment; a generated page whose article is no longer published is removed.
BLOG_TEMPLATE = os.path.join(ROOT, "tools", "templates", "blog-page.html")
BLOG_MARK = "generated by tools/blog.py"


def blog_posts():
    posts = blogmod.load_posts(ROOT)
    visible, warnings = blogmod.prepare(posts, INCLUDE_DRAFTS)
    return posts, visible, warnings


def blog_og_path(slug):
    return f"/assets/img/blog/{slug}-og.png"


def blog_title(text):
    full = f"{text} | Putik Dhiraramanti"
    return full if len(full) <= 70 else text


def build_blog():
    if not os.path.isdir(os.path.join(ROOT, "content", "blog")):
        return
    posts, visible, warnings = blog_posts()
    cards = blogmod.listing(posts, visible, INCLUDE_DRAFTS)  # visible + unpublished ones linking to Medium
    template = read(BLOG_TEMPLATE)
    written, generated = 0, set()
    preview = INCLUDE_DRAFTS

    def page(url_path, values):
        nonlocal written
        out = template
        values.setdefault("og_image", "")
        values.setdefault("extra_head", "")
        values.setdefault("robots", "")
        values.setdefault("body_attrs", "")
        values.setdefault("og_type", "website")
        for k in ("title", "description", "og_title", "og_description", "canonical"):
            out = out.replace("{{" + k + "}}", esc(values[k]))
        for k in ("og_image", "extra_head", "robots", "body_attrs", "og_type", "main"):
            out = out.replace("{{" + k + "}}", values[k])
        left = re.findall(r"\{\{\w+\}\}", out)
        if left:
            raise SystemExit(f"blog template: unfilled {', '.join(sorted(set(left)))}")
        target = os.path.join(ROOT, url_path.strip("/"), "index.html")
        generated.add(os.path.normpath(target))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        if not os.path.isfile(target) or strip_includes(strip_seo(read(target))) != strip_includes(out):
            write(target, out)
            written += 1

    def og_tags(p):
        img = blog_og_path(p["slug"])
        if not os.path.isfile(os.path.join(ROOT, img.lstrip("/"))):
            return ""
        return (f'<meta property="og:image" content="{SITE_URL}{img}">\n<meta property="og:image:width" content="1200">\n'
                f'<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="{esc(p["title"])}: an article by Putik Dhiraramanti">\n')

    tools_bar = lambda active: f"""<div class="wrap blog-tools">
    <nav class="blog-filters" aria-label="Categories">{blogmod.category_nav(cards, active)}</nav>
    <form class="blog-search" role="search" action="/blog/" data-search-form>
      <label class="visually-hidden" for="blog-q">Search articles</label>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>
      <input id="blog-q" name="q" type="search" placeholder="Search articles" autocomplete="off" data-search>
    </form>
  </div>"""
    hero_art = ('<svg class="blog-hero-art" viewBox="0 0 560 260" aria-hidden="true">'
                '<path d="M20 210 C120 210 110 70 210 70 S330 190 400 120 S470 60 500 70" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>'
                '<circle cx="20" cy="210" r="9" class="dot"/><circle cx="210" cy="70" r="9" class="dot"/><circle cx="400" cy="120" r="9" class="dot"/>'
                '<circle cx="500" cy="70" r="34" class="halo"/><circle cx="500" cy="70" r="15" class="accent"/></svg>')
    feed_note = ('<section class="wrap blog-follow" aria-label="Follow">'
                 '<p><span class="chip-dot" aria-hidden="true"></span>New articles appear here first. Follow along with the '
                 '<a href="/blog/feed.xml">RSS feed</a>, or on <a href="https://putik-dhiraramanti.medium.com/" rel="noopener">Medium</a>, '
                 'where some of them are shared too.</p></section>')

    # 1. Landing page
    landing_main = f"""  <header class="blog-hero">
    <div class="wrap blog-hero-inner">
      <p class="blog-kicker"><span class="chip-dot" aria-hidden="true"></span>Blog</p>
      <h1>Connecting the dots.</h1>
      <p class="blog-intro">Thoughts on money, products, people, and everything in between.</p>
      <p class="blog-intro-2">A collection of things I've learned, questions I'm still exploring, and ideas I couldn't leave alone.</p>
      {hero_art}
    </div>
  </header>
  {tools_bar(None)}
  <div class="wrap blog-body" data-blog data-search-url="/blog/search.json">
    {blogmod.render_landing(cards, preview)}
  </div>
  {feed_note}"""
    page("/blog/", {
        "title": "Blog: money, products and people | Putik Dhiraramanti",
        "description": "Putik Dhiraramanti's blog: thoughts on money, products, people and everything in between, from payments and pricing to leadership and data.",
        "og_title": "Connecting the dots: Putik Dhiraramanti's blog",
        "og_description": "Thoughts on money, products, people, and everything in between.",
        "canonical": f"{SITE_URL}/blog/", "main": landing_main,
        "extra_head": '<meta name="robots" content="noindex">\n' if preview else "",
    })

    # 2. Category pages
    for name, slug, desc in blogmod.CATEGORIES:
        in_cat = [p for p in cards if p["category"] == name]
        grid = blogmod.card_grid(in_cat, "h2", preview) if in_cat else ""
        body = (f'<div class="post-grid">\n      {grid}\n      </div>' if in_cat else
                blogmod.empty_state(f"Nothing in {esc(name)} yet", f"{esc(desc)} The first piece is on its way.",
                                    '<a class="btn" href="/blog/">See all articles</a>'))
        cat_main = f"""  <header class="blog-hero blog-hero--category cv-{slug}">
    <div class="wrap blog-hero-inner">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/blog/">Blog</a> <span aria-hidden="true">/</span> {esc(name)}</nav>
      <h1><span class="chip-dot chip-dot--lg" aria-hidden="true"></span>{esc(name)}</h1>
      <p class="blog-intro">{esc(desc)}</p>
      <p class="blog-count">{len(in_cat)} article{'s' if len(in_cat) != 1 else ''}</p>
    </div>
  </header>
  {tools_bar(name)}
  <div class="wrap blog-body cv-{slug}" data-blog data-search-url="/blog/search.json" data-category-page="{slug}">
    {body}
  </div>
  {feed_note}"""
        page(f"/blog/category/{slug}/", {
            "title": blog_title(f"{name}: articles on {desc[:-1].lower()}"),
            "description": f"Articles by Putik Dhiraramanti in {name}: {desc[:-1].lower()}. Part of the putik.ai blog.",
            "og_title": f"{name} | Putik Dhiraramanti's blog", "og_description": desc,
            "canonical": f"{SITE_URL}/blog/category/{slug}/", "main": cat_main,
            # an empty category is a thin page: keep it out of search until it has articles
            "robots": '<meta name="robots" content="noindex">\n' if (not in_cat or preview) else "",
        })

    # 3. Article pages
    for p in visible:
        tags = "".join(f'<meta property="article:tag" content="{esc(t)}">\n' for t in p["tags"])
        extra = (f'<meta property="article:published_time" content="{iso_datetime(p["published"])}">\n'
                 f'<meta property="article:modified_time" content="{iso_datetime(p["updated"])}">\n'
                 f'<meta property="article:section" content="{esc(p["category"])}">\n{tags}')
        robots = '<meta name="robots" content="noindex">\n' if (p["status"] != "published" or preview) else ""
        page(p["url"], {
            "title": blog_title(p.get("seo_title") or p["title"]),
            "description": p.get("seo_description") or p["subtitle"],
            "og_title": p["title"], "og_description": p["subtitle"], "og_type": "article",
            "canonical": SITE_URL + p["url"], "og_image": og_tags(p), "extra_head": extra, "robots": robots,
            "main": blogmod.render_post(p, visible, preview),
        })

    # 4. Remove generated pages whose article is no longer on the site
    removed = 0
    for dirpath, dirnames, filenames in os.walk(os.path.join(ROOT, "blog"), topdown=False):
        f = os.path.normpath(os.path.join(dirpath, "index.html"))
        if "index.html" in filenames and f not in generated and BLOG_MARK in read(f):
            os.remove(f)
            removed += 1
        if os.path.isdir(dirpath) and not os.listdir(dirpath):
            os.rmdir(dirpath)

    # 5. Feed, search index, home page list
    published = [p for p in visible if p["status"] == "published" or preview]
    write(os.path.join(ROOT, "blog", "feed.xml"), blogmod.rss(published))
    write(os.path.join(ROOT, "blog", "search.json"), blogmod.search_index(cards))
    home = os.path.join(ROOT, "index.html")
    src = read(home)
    latest = "".join(
        f'\n        <li class="post"><a href="{esc(p["url"])}"{" rel=\"noopener\"" if p["external"] else ""}><time datetime="{p["published"]}">{blogmod.fmt_date(p["published"], True)}</time>'
        f'<span class="post-title">{esc(blogmod.card_title(p))}<span class="post-topic">{esc(p["category"])} · {p["minutes"]} min read</span></span>'
        f'<span class="post-src">{"Medium" if p["external"] else "Read"}</span></a></li>' for p in cards[:3])
    out = re.sub(r"(<!-- @blog:latest -->)(.*?)(<!-- /@blog:latest -->)",
                 lambda m: f'{m.group(1)}<ul class="post-list">{latest}\n      </ul>{m.group(3)}' if latest else f"{m.group(1)}{m.group(3)}",
                 src, flags=re.S)
    if out != src:
        write(home, out)
    for w in warnings:
        print("  !", w)
    drafts = len([p for p in posts if p["status"] != "published"])
    linked = len([p for p in cards if p["external"]])
    print(f"Blog: {len([p for p in posts if p['status'] == 'published'])} published, {linked} linking to Medium, {drafts} draft or in review"
          f"{' (all shown: preview build)' if preview else ''}; {written} page(s) written, {removed} removed.")


def strip_includes(text):
    return INCLUDE_RE.sub(lambda m: m.group(1) + m.group(4), text)


# ---------------------------------------------------------------- build
def build():
    build_game_themes()
    build_games()
    build_blog()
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
    if os.path.isdir(os.path.join(ROOT, "content", "blog")):
        _, blog_visible, _ = blog_posts()
    else:
        blog_visible = []
    posts_by_path = {p["url"]: p for p in blog_visible}
    blog_published = [p for p in blog_visible if p["status"] == "published"]
    for name, slug, _ in blogmod.CATEGORIES:  # breadcrumbs: Blog > category > article
        pages_cfg.setdefault(f"/blog/category/{slug}/", {"type": "CollectionPage", "name": name, "parent": "/blog/"})
    for p in blog_visible:
        pages_cfg.setdefault(p["url"], {"name": p["title"], "parent": f"/blog/category/{blogmod.cat_slug(p['category'])}/"})

    person_id, site_id = f"{SITE_URL}/#person", f"{SITE_URL}/#website"
    orgs = cfg.get("organizations", {})

    def org_id(name):
        return f"{SITE_URL}/#org-" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")

    def org_node(name, default_type="Organization"):
        # employers and universities: full node with an @id when registered, name only otherwise
        o = orgs.get(name)
        if o is None:
            return {"@type": default_type, "name": name}
        return {"@type": o.get("type", "Organization"), "@id": org_id(name), "name": name,
                "alternateName": o.get("alternateName"), "legalName": o.get("legalName"),
                "url": o.get("url"), "sameAs": o.get("sameAs")}

    person_node = {
        "@type": "Person", "@id": person_id, "name": person["name"], "alternateName": person.get("alternateName"),
        "url": f"{SITE_URL}/", "jobTitle": person.get("jobTitle"), "description": person.get("description"),
        "worksFor": org_node(person["worksFor"]) if person.get("worksFor") else None,
        "address": dict({"@type": "PostalAddress"}, **person["address"]) if person.get("address") else None,
        "alumniOf": [org_node(n, "CollegeOrUniversity") for n in person.get("alumniOf", [])] or None,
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
            post = posts_by_path.get(p)
            image = info["og_image"] or SITE_URL + site["image"]
            page_node = {
                "@type": pc.get("type", "WebPage"), "@id": url + "#webpage", "url": url,
                "name": info["title"], "description": info["description"],
                "isPartOf": {"@id": site_id}, "inLanguage": site.get("language", "en"),
                "primaryImageOfPage": {"@type": "ImageObject", "url": image},
                "dateModified": iso_datetime(git_date(path)), "author": {"@id": person_id},
            }
            nodes = [website_node, person_node, page_node]
            if post:
                page_node["dateModified"] = iso_datetime(post["updated"])
                page_node["mainEntity"] = {"@id": url + "#article"}
                nodes.append({
                    "@type": "BlogPosting", "@id": url + "#article", "headline": post["title"],
                    "alternativeHeadline": post["subtitle"], "description": info["description"], "url": url,
                    "image": image, "datePublished": iso_datetime(post["published"]),
                    "dateModified": iso_datetime(post["updated"]), "author": {"@id": person_id},
                    "publisher": {"@id": person_id}, "mainEntityOfPage": {"@id": url + "#webpage"},
                    "articleSection": post["category"], "keywords": ", ".join(post["tags"]) or None,
                    "wordCount": len(post["text"].split()), "timeRequired": f"PT{post['minutes']}M",
                    "isBasedOn": post.get("medium_url"), "inLanguage": site.get("language", "en"),
                    "isPartOf": {"@id": f"{SITE_URL}/blog/#blog"},
                })
            if p == "/blog/":
                nodes.append({"@type": "Blog", "@id": url + "#blog", "name": "Putik Dhiraramanti's blog", "url": url,
                              "description": info["description"], "author": {"@id": person_id},
                              "publisher": {"@id": person_id}, "inLanguage": site.get("language", "en"),
                              "blogPost": [{"@type": "BlogPosting", "headline": q["title"], "url": SITE_URL + q["url"],
                                            "datePublished": iso_datetime(q["published"])} for q in blog_published] or None})
                page_node["mainEntity"] = {"@id": url + "#blog"}
            if pc.get("mainEntity") == "person":
                page_node["mainEntity"] = {"@id": person_id}
                page_node["about"] = {"@id": person_id}
            if pc.get("about"):
                # points at the Organization node inside the Person when it's a registered employer
                in_person = pc["about"] in orgs and pc["about"] in [person.get("worksFor"), *person.get("alumniOf", [])]
                page_node["about"] = {"@id": org_id(pc["about"])} if in_person else org_node(pc["about"])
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
            if info["og_type"] == "article" and info["published"] and not post:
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


# ---------------------------------------------------------------- preview / og
def preview(port=8000):
    """Copy the site to a temporary folder, build it with drafts and serve that copy. The real
    site files are never touched, so nothing unpublished can be committed by accident."""
    import shutil
    import tempfile
    dst = os.path.join(tempfile.gettempdir(), "putik-preview")
    shutil.rmtree(dst, ignore_errors=True)
    shutil.copytree(ROOT, dst, ignore=shutil.ignore_patterns(".git"))
    subprocess.run([sys.executable, os.path.join(dst, "tools", "site.py"), "build", "--drafts"], check=True)
    subprocess.run([sys.executable, os.path.join(dst, "tools", "site.py"), "serve", str(port)])


def og(force=False):
    """Render assets/img/blog/<slug>-og.png (1200x630) for every article that lacks one."""
    from playwright.sync_api import sync_playwright
    posts = blogmod.load_posts(ROOT)
    blogmod.prepare(posts, True)
    out_dir = os.path.join(ROOT, "assets", "img", "blog")
    os.makedirs(out_dir, exist_ok=True)
    fonts = "file://" + os.path.join(ROOT, "assets", "fonts")
    made = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        pg = browser.new_page(viewport={"width": 1200, "height": 630})
        for p in posts:
            target = os.path.join(out_dir, f"{p['slug']}-og.png")
            if os.path.isfile(target) and not force:
                continue
            tmp = os.path.join(out_dir, f".{p['slug']}.html")
            write(tmp, blogmod.og_html(p).replace("FONTDIR", fonts))
            pg.goto("file://" + tmp)
            pg.wait_for_timeout(150)
            pg.screenshot(path=target)
            os.remove(tmp)
            made += 1
        browser.close()
    print(f"Share images: {made} drawn.")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "build":
        build()
    elif cmd == "check":
        sys.exit(check())
    elif cmd == "preview":
        preview(int(sys.argv[2]) if len(sys.argv) > 2 else 8000)
    elif cmd == "og":
        og("--force" in sys.argv)
    elif cmd == "serve":
        serve(int(sys.argv[2]) if len(sys.argv) > 2 else 8000)
    else:
        print(__doc__)
