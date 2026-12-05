# putik.ai

Personal website of Putik Dhiraramanti. Plain HTML, CSS and a little JavaScript, hosted free on GitHub Pages. No build step, database, CMS or paid service is required.

## Project structure

```
/                       Homepage (index.html)
/about/                 About
/work/                  Portfolio overview
/experience/            Career timeline, capabilities, education
/qlub-experience/       Case study   (legacy URL kept from the Wix site)
/snapp-experience/      Case study   (legacy URL)
/bamilo-experience/     Case study   (legacy URL)
/lazada-experience/     Case study   (legacy URL)
/ifs-experience/        Early career (legacy URL)
/bi-samples/            BI portfolio (legacy URL)
/writing/               Articles
/contact/               Contact
/games/                 Games landing page (cards generated from games/games.json)
/games/<slug>/          One page per game (generated; see Games below)
404.html                Not-found page (GitHub Pages serves it automatically)

assets/css/site.css     All styling. Colours and type are tokens at the top of the file.
assets/js/site.js       Theme toggle, mobile menu, timeline details, hero animation.
assets/fonts/           Inter (self-hosted, SIL Open Font License).
assets/img/             Favicon, social sharing image, illustrations.
partials/               Shared head, header and footer. Edit here, then run the build.
templates/article.html  Starting point for new articles (not published).
tools/site.py           Helper: sync partials, build the Games section, rebuild sitemap, check links, preview.
tools/templates/game.html  Layout every game page is generated from.
games/games.json        The games registry: the single list of all games.
assets/css/games.css, assets/js/games.js  Games section styles and loader.
CNAME                   Custom domain (putik.ai). Not in the zip: GitHub creates it when you set the custom domain in Settings → Pages.
robots.txt, sitemap.xml Search engine files.
.nojekyll               Tells GitHub Pages to serve files exactly as they are.
```

Each page is a folder containing `index.html`, so `/qlub-experience` and `/qlub-experience/` both work. GitHub Pages redirects the version without a slash automatically.

## Editing content

All text lives directly in the HTML files, so search engines can read it and you can edit it anywhere, including on github.com (open a file, click the pencil icon, edit, commit).

- **Career entries:** `experience/index.html`, inside `<ol class="timeline">`. Each role is one `<li class="tl-item">`. The current role has `is-current`.
- **Homepage outcomes ("Selected outcomes"):** `index.html`, each figure is one `<div class="ledger-row">`.
- **Case studies:** each `*-experience/index.html`. Sections are numbered automatically.
- **Header, footer and shared `<head>`:** edit `partials/*.html`, then run `python3 tools/site.py build`. Do not edit the text between `<!-- @include ... -->` markers inside pages; it is overwritten by the build.
- **Colours and fonts:** tokens at the top of `assets/css/site.css` (light and dark sets).

### Placeholders
Anything awaiting your confirmation is marked with `class="ph"` and appears on the page with a yellow striped "To confirm" or "Draft for your review" label. Before launch, search the project for `class="ph"` (or run the check command below) and replace or delete every one.

## Add a page

1. Copy an existing page folder, for example `work/`, to a new folder name, which becomes the URL.
2. In the new `index.html` update `<title>`, `<meta name="description">`, `<link rel="canonical">`, the `og:` tags and `data-page` on `<body>`.
3. Link to it from at least one other page (and from `partials/header.html` if it belongs in the menu).
4. Run `python3 tools/site.py build` to sync the header/footer and add it to `sitemap.xml`.

## Publish an article

1. Copy `templates/article.html` to `writing/your-article-slug/index.html`.
2. Replace every ALL-CAPS value (title, description, slug, date, body) and delete the `noindex` line.
3. In `writing/index.html`, replace the empty state with a list (or add to it):
   ```html
   <ul class="post-list">
     <li class="post"><a href="/writing/your-article-slug/"><time datetime="2027-01-15">Jan 2027</time><span class="post-title">Article title<span class="post-topic">Payments and fintech</span></span><span class="post-src">Article</span></a></li>
   </ul>
   ```
4. Run `python3 tools/site.py build`, then commit.

## Games

The Games section at `/games/` is generated from one file, `games/games.json`. You never edit the landing page cards or the game pages by hand: `python3 tools/site.py build` renders them from the registry and `tools/templates/game.html`.

### Add a new game
1. **Add the game's files** under `games/<slug>/`, for example `games/memory-match/game/`. A game can be either:
   - **script**: JavaScript and CSS files plus a mount function the site calls with an empty element (like Payment Rush's `PaymentRush.mount(element)`). With `"isolate": "shadow"` it renders inside a shadow root, so the site's styles and the game's styles never affect each other.
   - **iframe**: a self-contained HTML page (any size, any technology), shown in a frame. Add `<meta name="robots" content="noindex">` to that inner page.
2. **Add artwork**: `cover.webp` (1600 × 1000, the card image) and `og.jpg` (1200 × 630, the social sharing image), both in `games/<slug>/`.
3. **Register it**: add an entry to `games/games.json` (copy Payment Rush's and change the values). Start with `"status": "draft"`.
4. **Build and preview**: run `python3 tools/site.py build`, then `python3 tools/site.py serve` and open `/games/<slug>/`. Drafts get a working page with `noindex`, but appear nowhere in the list or the sitemap.
5. **Publish**: set `"status": "published"`, build again, check, then commit and push.

The landing page adapts by itself: a single game gets a wide card, two games sit side by side as equal cards, and with three or more the featured game gets a wide card above a grid of the rest (two remaining cards share their row evenly). Each game page shows "More games" once there is more than one published game. Games published in the last 30 days get a "New" badge.

### Registry fields
| Field | Required | What it does |
|---|---|---|
| `id`, `slug` | yes | Identifier and URL (`/games/<slug>/`). Lowercase words joined by hyphens. |
| `status` | yes | `published` or `draft`. |
| `featured` | no | `true` puts it first, and in a wide card once there are three or more games. |
| `published` | yes | Publication date, `YYYY-MM-DD`. Newest first after featured games. |
| `title`, `tagline`, `description` | yes | Shown on the card and the game page. |
| `category`, `playtime` | yes | Card tags, e.g. `Arcade / Reflex`, `45 seconds`. `playtimeISO` (e.g. `PT45S`) is optional for search engines. |
| `cover`, `coverAlt`, `ogImage` | yes (alt optional) | Card artwork and the 1200 × 630 social image. |
| `seo.title`, `seo.description` | no | Page title and meta description (50 to 165 characters). Defaults are built from the title and description. |
| `theme.background`, `theme.accent` | no | The game's colours for its card cover and the band it plays in. |
| `entry` | yes | How to load it: `type` (`script` or `iframe`); for script: `styles`, `scripts`, `mount`, `isolate`, `fonts`; for iframe: `src`, `aspectRatio` or `height`. `minHeight` reserves space while it loads. `scrollIntoViewOn` (CSS selector, optional): when one of these elements is clicked inside the game, the page scrolls the game into full view. |
| `personalBest` | no | Shows "Your best" on the card from the game's own localStorage: `storageKey`, `path` (e.g. `best`), `format` (`currency`, `number`, `seconds`, `percent`), `label`. |

Each game keeps its own scores under its own storage key; the site only reads them. Game code is only downloaded on that game's own page, when its stage scrolls into view.

**Payment Passport** lives in `games/payment-passport/game/` (a trivia game: `questions.js` holds the question bank with a source for every published fact; `registry.js` holds the markets). Its working copy, tests and cover tool live outside this repo. Change facts only after checking a source.

**Payment Rush** lives in `games/payment-rush/game/`. Those five files are the finished prototype. Don't edit them as part of site changes.

## Images

- Put images in `assets/img/` (articles: `assets/img/writing/`). Prefer WebP or optimized JPEG, under 300 KB, at most 2000 px wide.
- Always include `alt` text describing what the image shows, plus `width`, `height` and `loading="lazy"` (except images at the very top of a page).
- A portrait, if you add one: `assets/img/portrait.jpg`, and only one you hold the rights to.
- To change the default social sharing image, replace `assets/img/og-default.png` (1200 × 630). The Games page uses `games/og.jpg`; each game has its own `og.jpg`.

## Add your email or résumé

- **Email:** in `partials/footer.html` and `contact/index.html`, replace the placeholder with a `mailto:` link (the exact snippet is in a comment in `contact/index.html`). Then run the build.
- **Résumé:** add the PDF as `assets/resume/putik-dhiraramanti-resume.pdf` and swap the placeholders in `contact/index.html` and `experience/index.html` for a download link (snippet in the comment).

## Test locally

Requires Python 3 (preinstalled on macOS).

```bash
python3 tools/site.py serve      # preview at http://localhost:8000
python3 tools/site.py check      # broken links, missing titles/descriptions, placeholders
python3 tools/site.py build      # sync partials and regenerate sitemap.xml
```

Opening files directly (double-clicking `index.html`) will not load styles correctly, because links start at the site root. Use `serve`.

## Deploy updates

Every commit to the `main` branch is published by GitHub Pages within a minute or two. Either edit on github.com, or with git:

```bash
git add -A
git commit -m "Describe the change"
git push
```

The first-time setup is in `DEPLOYMENT.md`.

## Old URLs and redirects

The old domain, putikdhiraramanti.com, is redirected to putik.ai by a Cloudflare redirect rule that keeps the path (for example `/qlub-experience` → `https://putik.ai/qlub-experience`). Leave that rule in place.

GitHub Pages cannot send server-side 301 redirects. If an old Wix URL that is not listed above turns up as a 404 in Google Search Console, create a folder with that name containing this `index.html`:

```html
<!doctype html><meta charset="utf-8"><title>Moved</title>
<link rel="canonical" href="https://putik.ai/NEW-PATH/">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=/NEW-PATH/">
<a href="/NEW-PATH/">This page has moved.</a>
```

## Using Claude (or another AI tool) for changes

Give the tool this repository (or the relevant files) and a specific request. Useful prompts:

- "In `experience/index.html`, update my current role to … and move qlub's dates to 2021 to 2027. Keep the existing markup pattern."
- "Add a case study at `/payments-orchestration/` using `qlub-experience/index.html` as the pattern. Here is the content: … Add it to `work/index.html` and run `python3 tools/site.py build`."
- "Publish an article from `templates/article.html`. Title …, slug …, body: …"
- "Add this approved outcome to the homepage ledger: …"
- "Replace the email placeholder with name@domain.com everywhere, using the snippet in `contact/index.html`."
- "Change the hero headline to … and check it still fits on mobile."

Ask the tool to run `python3 tools/site.py check` after changes, and to keep content inside the HTML (not loaded by JavaScript) so search engines can read it.

## Credits and licences

Inter typeface by The Inter Project Authors, SIL Open Font License 1.1 (`assets/fonts/LICENSE-Inter.txt`). Body text uses the visitor's system serif (Charter on Apple devices). All illustrations are original SVG.

## SEO

Search and sharing settings are generated, so a new page or game only needs its own text.

**What each page writes by hand** (in its `<head>`): `<title>` (about 60 characters, ending `| Putik Dhiraramanti`), `<meta name="description">` (50–165 characters), `<link rel="canonical">` with the page's own URL, and the `og:` tags (`og:type`, `og:title`, `og:description`, `og:url`). Add `og:image` only if the page has its own share image; otherwise the default from `partials/head.html` is used.

**What `python3 tools/site.py build` adds:** between `<!-- @seo -->` markers before `</head>`, a robots tag and one JSON-LD graph with:
- `WebSite` (name **Putik**, alternate name Putik Dhiraramanti) and `Person` (Putik Dhiraramanti, with verified profiles in `sameAs`), both from `tools/seo.json`;
- the page itself (`WebPage`, or the type set in `tools/seo.json`: ProfilePage, AboutPage, ContactPage, CollectionPage) with its last-modified date from git;
- a `BreadcrumbList` (Home › parent › page). The parent is the folder above, unless `tools/seo.json` sets one (case studies sit under Work);
- `VideoGame` for every game (from `games/games.json`), the game list on /games/, and `Article` for any page with `og:type` article and `article:published_time`.

It also rebuilds `sitemap.xml` from every page that has a canonical URL and no `noindex`, with git dates and share images. Pages marked `noindex` (drafts, templates, 404) are left out automatically.

**`python3 tools/site.py check`** fails if a page is missing any of the above, if its canonical or `og:url` doesn't match its folder, if its title runs over 70 characters, if its structured data is invalid or missing a breadcrumb, or if it names a country or city the site refers to as West Asia.

**Adding a page:** create the folder and `index.html`, fill in the head tags above, add a link to it from its parent page (and the footer if it's a main section), optionally add a line to `tools/seo.json` for a custom type, breadcrumb name or parent, then run `build` and `check`.

**Adding a game:** add its entry to `games/games.json` with `seo.title`, `seo.description`, `coverAlt`, `howToPlay` (a list of short steps), `about` (one or two paragraphs) and `keywords`; add `cover.webp`, `cover-800.webp` (800 × 500) and `og.jpg`. The build makes the page, card, structured data and sitemap entry.

Never hide text, stuff keywords or write content only for search engines. Google reads what visitors read.
