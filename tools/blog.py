"""The putik.ai blog: Markdown articles in content/blog/ become pages under /blog/.

Standard library only. `site.py build` calls build_blog(); nothing here needs to be run by hand.

  content/blog/<slug>.md   one article: front matter between --- lines, then Markdown
  /blog/                   landing page (featured, latest, filters, search)
  /blog/<slug>/            one page per published article
  /blog/category/<name>/   one page per category
  /blog/feed.xml           RSS feed of published articles
  /blog/search.json        the search index the landing page loads on demand

Only `status: published` articles get a page on the public site. An article that isn't
published yet but has `link_to_medium: true` still gets a card on /blog/, which links straight
to its Medium original (the "phase 1" setup: the blog lists everything, Medium hosts it). `site.py preview` builds a private
copy that also includes `draft` and `review` articles (with their review notes) for checking.
See README.md > Blog for the full workflow.
"""
import datetime
import hashlib
import html
import json
import math
import os
import random
import re

CATEGORIES = [
    ("Money", "money", "Payments, fintech and economics."),
    ("Product", "product", "Product management, design and building things."),
    ("People", "people", "Leadership, career and personal reflections."),
    ("Curiosity", "curiosity", "Observations, cultures and interesting ideas."),
    ("Experiments", "experiments", "AI, games, technology and personal projects."),
]
CAT_BY_NAME = {c[0]: c for c in CATEGORIES}
STATUSES = ("draft", "review", "published")
REQUIRED = ["title", "subtitle", "slug", "published", "category", "status"]
WORDS_PER_MINUTE = 220
AUTHOR = "Putik Dhiraramanti"
SITE_URL = "https://putik.ai"


def esc(v):
    return html.escape(str(v), quote=True)


# ------------------------------------------------------------------ front matter
def parse_front_matter(text, name):
    m = re.match(r"^---\n(.*?)\n---\n?(.*)$", text, re.S)
    if not m:
        raise SystemExit(f"blog: {name} must start with front matter between --- lines")
    meta, key = {}, None
    for raw in m.group(1).split("\n"):
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        item = re.match(r"^\s+-\s+(.*)$", raw)
        if item and key:
            if not isinstance(meta.get(key), list):
                meta[key] = []
            meta[key].append(_scalar(item.group(1)))
            continue
        kv = re.match(r"^([A-Za-z_][\w-]*):\s*(.*)$", raw)
        if not kv:
            raise SystemExit(f"blog: {name}: can't read front matter line '{raw}'")
        key, value = kv.group(1), kv.group(2).strip()
        if value.startswith("[") and value.endswith("]"):
            meta[key] = [_scalar(x) for x in _split_list(value[1:-1])]
        elif value == "":
            meta[key] = []
        else:
            meta[key] = _scalar(value)
    return meta, m.group(2)


def _split_list(s):
    out, cur, q = [], "", None
    for ch in s:
        if q:
            cur += ch
            if ch == q:
                q = None
        elif ch in "\"'":
            q = ch
            cur += ch
        elif ch == ",":
            out.append(cur.strip())
            cur = ""
        else:
            cur += ch
    if cur.strip():
        out.append(cur.strip())
    return out


def _scalar(v):
    v = v.strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
        return v[1:-1]
    if v in ("true", "false"):
        return v == "true"
    return v


# ------------------------------------------------------------------ markdown
INLINE_CODE = re.compile(r"`([^`]+)`")


def inline(text, links):
    """Inline Markdown: code, images, links, bold, italic. `links` rewrites internal /blog/ URLs."""
    codes = []

    def keep_code(m):
        codes.append(m.group(1))
        return f"\x00{len(codes) - 1}\x00"
    text = INLINE_CODE.sub(keep_code, text)
    text = esc(text).replace("&#x27;", "'")
    text = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)\)", lambda m: f'<img src="{m.group(2)}" alt="{m.group(1)}" loading="lazy">', text)
    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", lambda m: _link(m.group(1), html.unescape(m.group(2)), links), text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", text)
    text = re.sub(r"\x00(\d+)\x00", lambda m: f"<code>{esc(codes[int(m.group(1))])}</code>", text)
    return text


def _link(label, url, links):
    url = links(url) if links else url
    ext = url.startswith("http") and not url.startswith(SITE_URL)
    rel = ' rel="noopener"' if ext else ""
    return f'<a href="{esc(url)}"{rel}>{label}</a>'


def slugify(text):
    s = re.sub(r"[^a-z0-9]+", "-", html.unescape(re.sub(r"<[^>]+>", "", text)).lower()).strip("-")
    return s or "section"


def markdown(body, links=None):
    """A small, predictable Markdown subset (see README.md > Blog > Writing in Markdown).
    Returns (html, headings, pending) where headings is [(level, id, text)] and pending counts
    image or code placeholders still waiting for migration."""
    lines = body.replace("\r\n", "\n").split("\n")
    out, heads, pending, used = [], [], 0, set()
    i = 0
    para = []

    def flush():
        if para:
            out.append("<p>" + inline(" ".join(x.strip() for x in para), links) + "</p>")
            para.clear()

    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if not s:
            flush()
            i += 1
            continue
        fence = re.match(r"^```(\w*)\s*$", s)
        if fence:
            flush()
            lang = fence.group(1)
            code = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code.append(lines[i])
                i += 1
            i += 1
            cls = f' class="language-{esc(lang)}"' if lang else ""
            label = f'<span class="code-lang">{esc(lang.upper() if len(lang) <= 3 else lang)}</span>' if lang else ""
            out.append(f'<div class="code-block">{label}<button class="code-copy" type="button" hidden>Copy</button>'
                       f'<pre><code{cls}>{esc(chr(10).join(code))}</code></pre></div>')
            continue
        box = re.match(r"^:::(\w+)\s*(.*)$", s)
        if box:
            flush()
            kind, title = box.group(1), box.group(2).strip()
            inner = []
            i += 1
            while i < len(lines) and lines[i].strip() != ":::":
                inner.append(lines[i])
                i += 1
            i += 1
            inner_html, inner_heads, inner_pending = markdown("\n".join(inner), links)
            if kind == "pending":
                pending += 1
                out.append(f'<div class="pending-block" role="note"><b>Still to migrate</b>{inner_html}</div>')
            else:
                t = f'<p class="callout-title">{inline(title, links)}</p>' if title else ""
                out.append(f'<aside class="callout callout--{esc(kind)}">{t}{inner_html}</aside>')
            pending += inner_pending
            continue
        h = re.match(r"^(#{2,4})\s+(.*)$", s)
        if h:
            flush()
            level = len(h.group(1))
            text = inline(h.group(2), links)
            hid = slugify(h.group(2))
            n = 2
            base = hid
            while hid in used:
                hid = f"{base}-{n}"
                n += 1
            used.add(hid)
            heads.append((level, hid, re.sub(r"<[^>]+>", "", text)))
            out.append(f'<h{level} id="{hid}">{text}</h{level}>')
            i += 1
            continue
        img = re.match(r'^!\[([^\]]*)\]\((pending:\s*"([^"]*)"|[^)\s]+)(?:\s+"([^"]*)")?\)$', s)
        if img:
            flush()
            alt = img.group(1)
            if img.group(3) is not None or img.group(2).startswith("pending:"):
                pending += 1
                note = img.group(3) or "Image not yet migrated"
                out.append(f'<figure class="figure figure--pending" role="img" aria-label="{esc(alt or note)}">'
                           f'<div class="figure-pending"><span>Image to migrate</span><small>{esc(note)}</small></div>'
                           + (f"<figcaption>{esc(alt)}</figcaption>" if alt else "") + "</figure>")
            else:
                cap = img.group(4) or ""
                out.append(f'<figure class="figure"><img src="{esc(img.group(2))}" alt="{esc(alt)}" loading="lazy" decoding="async">'
                           + (f"<figcaption>{inline(cap, links)}</figcaption>" if cap else "") + "</figure>")
            i += 1
            continue
        if s.startswith(">"):
            flush()
            quote = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                quote.append(re.sub(r"^\s*>\s?", "", lines[i]))
                i += 1
            inner_html, _, _ = markdown("\n".join(quote), links)
            out.append(f"<blockquote>{inner_html}</blockquote>")
            continue
        if re.match(r"^\|.*\|$", s) and i + 1 < len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i + 1].strip()):
            flush()
            rows = []
            while i < len(lines) and re.match(r"^\|.*\|$", lines[i].strip()):
                rows.append([c.strip() for c in lines[i].strip()[1:-1].split("|")])
                i += 1
            head, body_rows = rows[0], rows[2:]
            t = ['<div class="table-wrap"><table><thead><tr>'] + [f"<th scope=\"col\">{inline(c, links)}</th>" for c in head] + ["</tr></thead><tbody>"]
            for r in body_rows:
                t.append("<tr>" + "".join(f"<td>{inline(c, links)}</td>" for c in r) + "</tr>")
            t.append("</tbody></table></div>")
            out.append("".join(t))
            continue
        lst = re.match(r"^(\d+\.|[-*])\s+(.*)$", s)
        if lst:
            flush()
            ordered = lst.group(1)[0].isdigit()
            items = []
            while i < len(lines):
                m = re.match(r"^(\d+\.|[-*])\s+(.*)$", lines[i].strip())
                if m and (m.group(1)[0].isdigit()) == ordered:
                    items.append(m.group(2))
                    i += 1
                elif lines[i].startswith("  ") and lines[i].strip() and items:
                    items[-1] += " " + lines[i].strip()
                    i += 1
                else:
                    break
            tag = "ol" if ordered else "ul"
            out.append(f"<{tag}>" + "".join(f"<li>{inline(x, links)}</li>" for x in items) + f"</{tag}>")
            continue
        if re.match(r"^(-{3,}|\*{3,})$", s):
            flush()
            out.append('<hr class="dots-rule">')
            i += 1
            continue
        para.append(line)
        i += 1
    flush()
    return "\n".join(out), heads, pending


def plain_text(fragment):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


# ------------------------------------------------------------------ loading
def load_posts(root):
    folder = os.path.join(root, "content", "blog")
    posts, seen = [], set()
    if not os.path.isdir(folder):
        return posts
    for name in sorted(os.listdir(folder)):
        if not name.endswith(".md") or name.startswith("_"):
            continue
        with open(os.path.join(folder, name), encoding="utf-8") as fh:
            meta, body = parse_front_matter(fh.read(), name)
        missing = [k for k in REQUIRED if not meta.get(k)]
        if missing:
            raise SystemExit(f"blog: {name} is missing {', '.join(missing)}")
        slug = meta["slug"]
        if name[:-3] != slug:
            raise SystemExit(f"blog: {name}: the file name must match the slug '{slug}'")
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
            raise SystemExit(f"blog: slug '{slug}' must be lowercase words joined by hyphens")
        if slug in seen or slug in ("category", "feed", "search"):
            raise SystemExit(f"blog: slug '{slug}' is used twice or is reserved")
        seen.add(slug)
        if meta["status"] not in STATUSES:
            raise SystemExit(f"blog: {name}: status must be one of {', '.join(STATUSES)}")
        if meta["category"] not in CAT_BY_NAME:
            raise SystemExit(f"blog: {name}: category must be one of {', '.join(CAT_BY_NAME)}")
        for k in ("published", "updated"):
            if meta.get(k) and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(meta[k])):
                raise SystemExit(f"blog: {name}: {k} must be a date like 2026-12-05")
        meta.setdefault("updated", meta["published"])
        meta["tags"] = meta.get("tags") or []
        meta["review_notes"] = meta.get("review_notes") or []
        meta["link_to_medium"] = meta.get("link_to_medium") is True
        if meta["link_to_medium"] and not meta.get("medium_url"):
            raise SystemExit(f"blog: {name}: link_to_medium needs a medium_url")
        if meta.get("medium_minutes") and not str(meta["medium_minutes"]).isdigit():
            raise SystemExit(f"blog: {name}: medium_minutes must be a whole number")
        meta["body"] = body
        meta["file"] = f"content/blog/{name}"
        posts.append(meta)
    posts.sort(key=lambda p: (p["published"], p["title"]), reverse=True)
    return posts


# ------------------------------------------------------------------ helpers
def fmt_date(day, short=False):
    d = datetime.date.fromisoformat(day)
    return d.strftime("%b %Y") if short else f"{d.day} {d.strftime('%B %Y')}"


def reading_minutes(text):
    return max(1, math.ceil(len(text.split()) / WORDS_PER_MINUTE))


def cat_slug(name):
    return CAT_BY_NAME[name][1]


ICON_CLOCK = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
              'aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>')
ICON_ARROW = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
              'stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>')
ICON_BACK = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
             'stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>')


# ------------------------------------------------------------------ cover art
# Covers extend the site's logo (two dots joined by a curve): a field of dots, some joined
# by a path, with one larger dot in the accent colour. Generated from the slug, so a cover
# never changes unless the slug does, and each category has its own composition.
def _rng(slug):
    return random.Random(int(hashlib.sha1(slug.encode()).hexdigest()[:12], 16))


def cover_svg(post, w=1200, h=675, fixed=False, label=None):
    """fixed=True draws with literal colours (for PNG share images); otherwise CSS variables,
    so the cover follows the light/dark theme."""
    slug, cat = post["slug"], cat_slug(post["category"])
    r = _rng(slug)
    if fixed:
        P = FIXED_PALETTE[cat]
        bg, ink, soft, acc, dot = P["bg"], P["ink"], P["soft"], P["accent"], P["dot"]
    else:
        bg, ink, soft, acc, dot = (f"var(--cv-bg)", "var(--cv-ink)", "var(--cv-soft)", "var(--cv-accent)", "var(--cv-dot)")
    parts = [f'<rect width="{w}" height="{h}" fill="{bg}"/>']
    # background grid of small dots
    step = 44
    for gy in range(step // 2, h, step):
        for gx in range(step // 2, w, step):
            parts.append(f'<circle cx="{gx}" cy="{gy}" r="2" fill="{soft}"/>')
    pts = []
    if cat == "money":       # routes: dots flowing left to right along a curve
        n = 7
        for k in range(n):
            x = 120 + k * (w - 240) / (n - 1)
            y = h / 2 + math.sin(k * 0.9 + r.random() * 2) * h * 0.22
            pts.append((x, y))
        for lane in (-1, 1):
            q = [(x, y + lane * r.uniform(60, 110)) for x, y in pts[1:-1:2]]
            for x, y in q:
                parts.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="9" fill="none" stroke="{ink}" stroke-width="3" opacity=".55"/>')
    elif cat == "product":   # building: a path that turns at right angles through a grid
        x, y = 120 + r.randrange(3) * step, h - 120 - r.randrange(3) * step
        pts.append((x, y))
        span = (w - 240 - x) / 4
        for k in range(8):
            if k % 2 == 0:
                x = min(w - 120, x + span * r.uniform(0.7, 1.15))
            else:
                y = max(110, min(h - 110, y + r.choice([-1, -1, 1]) * step * r.choice([2, 3, 4])))
            pts.append((x, y))
    elif cat == "people":    # clusters joined by arcs
        n = r.choice([3, 3, 4])
        centres = [(w * (0.18 + k * 0.64 / (n - 1)), h * r.uniform(0.3, 0.7)) for k in range(n)]
        for cx, cy in centres:
            for _ in range(r.choice([4, 5, 6, 7])):
                a, d = r.uniform(0, 6.28), r.uniform(22, 70)
                parts.append(f'<circle cx="{cx + math.cos(a) * d:.0f}" cy="{cy + math.sin(a) * d:.0f}" r="{r.choice([7, 9, 11])}" fill="{ink}" opacity=".8"/>')
        pts = centres
    elif cat == "curiosity":  # a wandering spiral
        cx, cy = w * 0.5, h * 0.5
        for k in range(9):
            a = k * 0.85 + r.random() * 0.3
            d = 40 + k * 26
            pts.append((cx + math.cos(a) * d * 1.5, cy + math.sin(a) * d * 0.95))
    else:                     # experiments: orbits
        cx, cy = w * 0.5, h * 0.5
        for k, rad in enumerate((110, 190, 270)):
            parts.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rad * 1.35:.0f}" ry="{rad * 0.8:.0f}" fill="none" stroke="{ink}" stroke-width="2.5" opacity=".35"/>')
            a = r.uniform(0, 6.28)
            pts.append((cx + math.cos(a) * rad * 1.35, cy + math.sin(a) * rad * 0.8))
        pts.insert(0, (cx, cy))
    # the path joining the dots
    if len(pts) > 1:
        d = f"M{pts[0][0]:.0f} {pts[0][1]:.0f}"
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            mx = (x0 + x1) / 2
            d += f" C{mx:.0f} {y0:.0f} {mx:.0f} {y1:.0f} {x1:.0f} {y1:.0f}"
        parts.append(f'<path d="{d}" fill="none" stroke="{ink}" stroke-width="5" stroke-linecap="round" opacity=".9"/>')
    curious = r.randrange(len(pts))
    for k, (x, y) in enumerate(pts):
        if k == curious:
            continue
        parts.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="15" fill="{dot}" stroke="{ink}" stroke-width="5"/>')
    x, y = pts[curious]
    parts.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="44" fill="{acc}" opacity=".18"/>')
    parts.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="24" fill="{acc}"/>')
    if label:
        parts.append(label)
    return (f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" '
            f'aria-hidden="true" focusable="false">{"".join(parts)}</svg>')


FIXED_PALETTE = {
    "money":       {"bg": "#e3e9f7", "ink": "#1b2b57", "soft": "#c3cfea", "accent": "#2a4ba0", "dot": "#ffffff"},
    "product":     {"bg": "#dff0ec", "ink": "#0f3b35", "soft": "#bfdcd5", "accent": "#0f7a6c", "dot": "#ffffff"},
    "people":      {"bg": "#f8e6df", "ink": "#4a1d12", "soft": "#ebc9bd", "accent": "#c2553b", "dot": "#ffffff"},
    "curiosity":   {"bg": "#f6ecd9", "ink": "#4a3208", "soft": "#e6d3ae", "accent": "#a86a12", "dot": "#ffffff"},
    "experiments": {"bg": "#ebe5f6", "ink": "#2c1d55", "soft": "#d3c8ea", "accent": "#6b4bb3", "dot": "#ffffff"},
}


def og_html(post):
    """A 1200x630 share image page (rendered to PNG by `site.py og`)."""
    P = FIXED_PALETTE[cat_slug(post["category"])]
    art = cover_svg(post, 1200, 630, fixed=True)
    title = esc(post["title"])
    size = 64 if len(post["title"]) < 42 else 54
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face {{ font-family: D; src: url("FONTDIR/inter-display-600.woff"); font-weight: 600; }}
@font-face {{ font-family: U; src: url("FONTDIR/inter-500.woff"); font-weight: 500; }}
html,body {{ margin:0; width:1200px; height:630px; overflow:hidden; }}
.art {{ position:absolute; inset:0; }} .art svg {{ width:1200px; height:630px; }}
.card {{ position:absolute; left:64px; bottom:64px; width:760px; background:{P['dot']}; border-radius:22px; padding:40px 44px 36px; box-shadow:0 24px 60px -30px rgba(0,0,0,.35); }}
.cat {{ font:500 22px U; color:{P['accent']}; letter-spacing:.02em; margin-bottom:14px; }}
h1 {{ font:600 {size}px/1.04 D; letter-spacing:-.025em; color:#141922; margin:0 0 22px; }}
.by {{ font:500 21px U; color:#4a5262; display:flex; gap:12px; align-items:center; }}
.dot {{ width:14px; height:14px; border-radius:50%; background:{P['accent']}; }}
</style></head><body><div class="art">{art}</div>
<div class="card"><div class="cat">{esc(post['category'])} · {post['minutes']} min read</div><h1>{title}</h1>
<div class="by"><span class="dot"></span>Putik Dhiraramanti · putik.ai/blog</div></div></body></html>"""


# ------------------------------------------------------------------ rendering
def prepare(posts, include_drafts):
    """Render every post's body once. Internal /blog/<slug>/ links to articles that aren't on the
    built site fall back to the article's Medium URL, so no build ever has a broken link."""
    visible = [p for p in posts if include_drafts or p["status"] == "published"]
    live = {p["slug"] for p in visible}
    by_slug = {p["slug"]: p for p in posts}
    warnings = []

    for p in posts:
        def links(url, p=p):
            m = re.match(r"^/blog/([a-z0-9-]+)/?(#.*)?$", url)
            if m and m.group(1) in by_slug and m.group(1) not in live:
                target = by_slug[m.group(1)]
                if p["slug"] in live:
                    warnings.append(f"{p['slug']} links to unpublished '{m.group(1)}': using its Medium URL")
                return target.get("medium_url") or "/blog/"
            return url
        body_html, heads, pending = markdown(p["body"], links)
        p["html"], p["heads"], p["pending"] = body_html, heads, pending
        p["text"] = plain_text(body_html)
        p["minutes"] = reading_minutes(p["text"])
        p["url"] = f"/blog/{p['slug']}/"
        p["excerpt"] = p.get("excerpt") or p["subtitle"]
        p["external"] = False
        if p["status"] == "published" and len(p["text"].split()) < 60:
            raise SystemExit(f"blog: {p['slug']} is published but has almost no text (is its body missing?)")
        if p["status"] == "published" and pending:
            raise SystemExit(f"blog: {p['slug']} is published but still has {pending} image(s) or code block(s) to migrate")
    return visible, warnings


def listing(posts, visible, include_drafts):
    """Everything that gets a card: articles on the site, plus unpublished ones that link out to
    Medium. In a preview every article is on the site, so nothing links out."""
    live = {p["slug"] for p in visible}
    out = list(visible)
    if not include_drafts:
        for p in posts:
            if p["slug"] not in live and p["link_to_medium"]:
                p["external"] = True
                p["url"] = p["medium_url"]
                if p.get("medium_minutes"):
                    p["minutes"] = int(p["medium_minutes"])
                out.append(p)
    out.sort(key=lambda p: (p["published"], p["title"]), reverse=True)
    return out


ICON_EXTERNAL = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
                 'stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>')


def card_title(p):
    """A card that links out shows the title the reader will find on Medium."""
    return (p.get("original_title") or p["title"]) if p["external"] else p["title"]


def cover_html(p, cls="cover"):
    return f'<div class="{cls} cv-{cat_slug(p["category"])}">{cover_svg(p)}</div>'


def meta_line(p, short=True):
    medium = f'<span class="post-medium">{ICON_EXTERNAL}On Medium</span>' if p["external"] else ""
    return (f'<span class="post-meta"><a class="cat-pill cat-pill--{cat_slug(p["category"])}" href="/blog/category/{cat_slug(p["category"])}/">'
            f'{esc(p["category"])}</a><time datetime="{p["published"]}">{fmt_date(p["published"], short)}</time>'
            f'<span class="post-time">{ICON_CLOCK}{p["minutes"]} min read</span>{medium}</span>')


def balance_classes(n):
    """Classes for each of n cards so the last grid row is never part-empty (see blog.css)."""
    out = [[] for _ in range(n)]
    if n % 3 == 1:
        out[-1].append("l3-full")
    if n % 3 == 2:
        out[-1].append("l3-half")
        out[-2].append("l3-half")
    if n % 2 == 1:
        out[-1].append("l2-full")
    return [" ".join(c) for c in out]


def card_grid(posts, heading="h3", preview=False):
    return "\n      ".join(card(p, heading, preview=preview, extra=c) for p, c in zip(posts, balance_classes(len(posts))))


def card(p, heading="h3", featured=False, preview=False, extra=""):
    badge = ""
    if preview and p["status"] != "published":
        label = "In review" if p["status"] == "review" else "Draft"
        if p["link_to_medium"]:
            label += " · links to Medium on the live site"
        badge = f'<span class="status-badge status-badge--{p["status"]}">{label}</span>'
    tags = " ".join(p["tags"]).lower()
    title = card_title(p)
    out = ' rel="noopener"' if p["external"] else ""
    aria = f"{title} (on Medium)" if p["external"] else title
    return f"""<article class="post-card{' post-card--featured' if featured else ''}{' post-card--external' if p['external'] else ''}{' ' + extra if extra else ''}" data-category="{cat_slug(p['category'])}" data-search="{esc((title + ' ' + p['title'] + ' ' + p['subtitle'] + ' ' + tags + ' ' + p['category']).lower())}">
        <a class="post-card-link" href="{esc(p['url'])}"{out} aria-label="{esc(aria)}"></a>
        {cover_html(p, 'post-card-cover')}
        <div class="post-card-body">
          {meta_line(p)}
          <{heading} class="post-card-title">{esc(title)}</{heading}>
          <p class="post-card-excerpt">{esc(p['excerpt'])}</p>
          {badge}
        </div>
      </article>"""


def category_nav(posts, active=None):
    counts = {c[0]: 0 for c in CATEGORIES}
    for p in posts:
        counts[p["category"]] += 1
    items = [f'<li><a class="filter-chip" href="/blog/" data-filter="all"{" aria-current=\"page\"" if active is None else ""}>All<span class="filter-count">{len(posts)}</span></a></li>']
    for name, slug, desc in CATEGORIES:
        cur = ' aria-current="page"' if active == name else ""
        items.append(f'<li><a class="filter-chip filter-chip--{slug}" href="/blog/category/{slug}/" data-filter="{slug}" title="{esc(desc)}"{cur}>'
                     f'<span class="chip-dot" aria-hidden="true"></span>{esc(name)}<span class="filter-count">{counts[name]}</span></a></li>')
    return '<ul class="filter-chips" role="list">' + "".join(items) + "</ul>"


def empty_state(title, text, action=""):
    return (f'<div class="blog-empty"><svg class="blog-empty-art" viewBox="0 0 120 60" aria-hidden="true">'
            f'<path d="M14 44 C40 44 40 16 60 16 S84 40 106 30" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 6" stroke-linecap="round"/>'
            f'<circle cx="14" cy="44" r="6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="60" cy="16" r="6" fill="none" stroke="currentColor" stroke-width="2"/>'
            f'<circle cx="106" cy="30" r="8" class="blog-empty-accent"/></svg><h3>{title}</h3><p>{text}</p>{action}</div>')


def render_landing(posts, preview):
    featured = next((p for p in posts if p.get("featured")), posts[0] if posts else None)
    rest = [p for p in posts if p is not featured]
    feat = ""
    if featured:
        feat = f"""<section class="blog-featured" aria-labelledby="featured-title">
      <h2 id="featured-title" class="blog-label"><span class="chip-dot" aria-hidden="true"></span>Featured</h2>
      {card(featured, 'h3', featured=True, preview=preview)}
    </section>"""
    grid = card_grid(rest, "h3", preview)
    cats_empty = "".join(
        f'<template data-empty-for="{slug}">{empty_state("Nothing in " + esc(name) + " yet", esc(desc) + " The first piece is on its way; in the meantime, try another category.", "<a class=\"btn\" href=\"/blog/\" data-filter=\"all\">Show all articles</a>")}</template>'
        for name, slug, desc in CATEGORIES)
    if not posts:
        body = empty_state("The first articles are on their way", "New writing will appear here first.")
    else:
        body = f"""{feat}
    <section class="blog-latest" aria-labelledby="latest-title">
      <div class="blog-latest-head">
        <h2 id="latest-title" class="blog-label">Latest</h2>
        <p class="blog-results" aria-live="polite" data-results></p>
      </div>
      <div class="post-grid" data-grid>
      {grid}
      </div>
      <div data-empty hidden></div>
      {cats_empty}
      <template data-empty-for="search">{empty_state("No articles match that search", "Try a different word, or clear the search to see everything.", "<button class=\"btn\" type=\"button\" data-clear-search>Clear search</button>")}</template>
    </section>"""
    return body


def render_post(p, all_posts, preview):
    related = [q for q in all_posts if q is not p and q["category"] == p["category"]]
    shared = lambda q: len(set(t.lower() for t in q["tags"]) & set(t.lower() for t in p["tags"]))
    related.sort(key=lambda q: (-shared(q), q["published"]), reverse=False)
    others = [q for q in all_posts if q is not p and q not in related]
    others.sort(key=lambda q: -shared(q))
    related = (related + others)[:3]
    h2s = [h for h in p["heads"] if h[0] == 2]
    toc = ""
    if len(h2s) >= 3 and p["minutes"] >= 3:
        toc = ('<nav class="toc" aria-labelledby="toc-title"><p id="toc-title" class="toc-title">In this article</p><ol>'
               + "".join(f'<li><a href="#{hid}">{esc(t)}</a></li>' for _, hid, t in h2s) + "</ol></nav>")
    context = f'<p class="post-context"><span class="chip-dot" aria-hidden="true"></span>{esc(p["context"])}</p>' if p.get("context") else ""
    attribution = ""
    if p.get("medium_url"):
        attribution = (f'<p class="post-attribution"><em>Originally published on <a href="{esc(p["medium_url"])}" rel="noopener">Medium</a> '
                       f'on {fmt_date(p["published"])}. This article has been revised for putik.ai.</em></p>')
    updated = ""
    if p["updated"] != p["published"]:
        updated = f' · Updated <time datetime="{p["updated"]}">{fmt_date(p["updated"])}</time>'
    tags = "".join(f"<li>{esc(t)}</li>" for t in p["tags"])
    rel_html = ""
    if related:
        rel_html = f"""<section class="section--tight section--rule related" aria-labelledby="related-title">
    <div class="wrap">
      <h2 id="related-title" class="blog-label">Keep reading</h2>
      <div class="post-grid post-grid--three">
      {card_grid(related, 'h3', preview)}
      </div>
    </div>
  </section>"""
    notes = ""
    if preview and (p["status"] != "published" or p["review_notes"]):
        items = "".join(f"<li>{inline(n, None)}</li>" for n in p["review_notes"])
        orig = f'<p>Original on Medium: <a href="{esc(p["medium_url"])}" rel="noopener">{esc(p.get("original_title") or p["title"])}</a></p>' if p.get("medium_url") else ""
        notes = f"""<aside class="review-panel" aria-label="Review notes">
        <p class="review-panel-title">Review notes <span class="status-badge status-badge--{p['status']}">{p['status']}</span></p>
        <p class="review-panel-sub">Only visible in the preview. Never published.</p>
        {orig}<ul>{items}</ul></aside>"""
    share_text = esc(p["title"])
    url = SITE_URL + p["url"]
    return f"""<div class="read-progress" aria-hidden="true"><span></span></div>
  <article class="blog-post" data-post>
    <header class="post-header">
      <div class="wrap post-header-inner">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="/blog/">Blog</a> <span aria-hidden="true">/</span> <a href="/blog/category/{cat_slug(p['category'])}/">{esc(p['category'])}</a></nav>
        <p class="post-kicker"><a class="cat-pill cat-pill--{cat_slug(p['category'])}" href="/blog/category/{cat_slug(p['category'])}/">{esc(p['category'])}</a><span class="post-time">{ICON_CLOCK}{p['minutes']} min read</span></p>
        <h1>{esc(p['title'])}</h1>
        <p class="post-subtitle">{esc(p['subtitle'])}</p>
        <div class="byline">
          <span class="byline-mark" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="M8 19.5 C8 13 20 15 20 8.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="8" cy="19.5" r="3" fill="var(--paper)" stroke="currentColor" stroke-width="1.6"/><circle cx="20" cy="8.5" r="3.4" class="byline-accent"/></svg></span>
          <span><a href="/about/" rel="author">{AUTHOR}</a><span class="byline-dates">Published <time datetime="{p['published']}">{fmt_date(p['published'])}</time>{updated}</span></span>
        </div>
      </div>
      <div class="wrap">{cover_html(p, 'post-cover')}</div>
    </header>
    <div class="wrap post-layout{' post-layout--toc' if toc else ''}">
      <aside class="post-aside">{toc}
        <div class="share" aria-label="Share this article">
          <p class="toc-title">Share</p>
          <button class="share-btn" type="button" data-copy-link="{esc(url)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg><span>Copy link</span></button>
          <a class="share-btn" href="https://www.linkedin.com/sharing/share-offsite/?url={esc(url)}" rel="noopener" target="_blank">LinkedIn</a>
          <a class="share-btn" href="https://x.com/intent/post?url={esc(url)}&amp;text={share_text}" rel="noopener" target="_blank">X</a>
          <a class="share-btn" href="mailto:?subject={share_text}&amp;body={esc(url)}">Email</a>
          <button class="share-btn" type="button" data-native-share data-title="{share_text}" data-url="{esc(url)}" hidden>More…</button>
        </div>
      </aside>
      <div class="post-main">
        {notes}
        {context}
        <div class="prose post-body">
{p['html']}
        </div>
        <footer class="post-footer">
          {attribution}
          <ul class="post-tags" aria-label="Tags">{tags}</ul>
          <a class="btn back-link" href="/blog/">{ICON_BACK}Back to the blog</a>
        </footer>
      </div>
    </div>
  </article>
  {rel_html}"""


def rss(posts):
    items = []
    for p in posts[:30]:
        link = SITE_URL + p["url"]
        body = re.sub(r'(href|src)="/', rf'\1="{SITE_URL}/', p["html"])
        if p.get("medium_url"):
            body += (f'<p><em>Originally published on <a href="{esc(p["medium_url"])}">Medium</a> on '
                     f'{fmt_date(p["published"])}. This article has been revised for putik.ai.</em></p>')
        pub = datetime.datetime.fromisoformat(p["published"]).strftime("%a, %d %b %Y 00:00:00 +0000")
        items.append(f"""    <item>
      <title>{esc(p['title'])}</title>
      <link>{link}</link>
      <guid isPermaLink="true">{link}</guid>
      <pubDate>{pub}</pubDate>
      <category>{esc(p['category'])}</category>
      <description>{esc(p['subtitle'])}</description>
      <content:encoded><![CDATA[{body.replace(']]>', ']]]]><![CDATA[>')}]]></content:encoded>
    </item>""")
    newest = max((p["updated"] for p in posts), default=datetime.date.today().isoformat())
    built = datetime.datetime.fromisoformat(newest).strftime("%a, %d %b %Y 00:00:00 +0000")
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>Putik Dhiraramanti: Blog</title>
    <link>{SITE_URL}/blog/</link>
    <atom:link href="{SITE_URL}/blog/feed.xml" rel="self" type="application/rss+xml"/>
    <description>Thoughts on money, products, people, and everything in between.</description>
    <language>en</language>
    <lastBuildDate>{built}</lastBuildDate>
{chr(10).join(items)}
  </channel>
</rss>
"""


def search_index(posts):
    return json.dumps([{
        "url": p["url"], "title": p["title"], "subtitle": p["subtitle"], "category": p["category"],
        "tags": p["tags"], "text": "" if p["external"] else p["text"][:6000].lower(),
    } for p in posts], ensure_ascii=False, separators=(",", ":"))
