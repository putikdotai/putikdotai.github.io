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
/blog/                  Blog landing page (generated from content/blog/)
/blog/<slug>/           One page per published article (generated)
/blog/category/<name>/  Money, Product, People, Curiosity, Experiments (generated)
/blog/feed.xml          RSS feed (generated)
/writing/               Redirects to /blog/ (the old address)
/contact/               Contact
/games/                 Games landing page (cards generated from games/games.json)
/games/<slug>/          One page per game (generated; see Games below)
404.html                Not-found page (GitHub Pages serves it automatically)

assets/css/site.css     All styling. Colours and type are tokens at the top of the file.
assets/js/site.js       Theme toggle, mobile menu, timeline details, hero animation.
assets/fonts/           Inter (self-hosted, SIL Open Font License).
assets/img/             Favicon, social sharing image, illustrations.
partials/               Shared head, header and footer. Edit here, then run the build.
content/blog/           Blog articles as Markdown, one file per article. See Blog below.
tools/site.py           Helper: sync partials, build the Games section and the blog, rebuild sitemap, check links, preview.
tools/blog.py           The blog engine (Markdown, covers, feed, search index). Called by site.py.
tools/templates/blog-page.html  Layout every blog page is generated from.
assets/css/blog.css, assets/js/blog.js  Blog styles and enhancements (filters, search, reading progress).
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

## Blog

Every article is one Markdown file in `content/blog/`. `python3 tools/site.py build` turns the published ones into pages, puts them on `/blog/`, its category pages, the home page's "From the blog" list, the RSS feed, the sitemap and the search index. No CMS, database or paid service.

### Publish a new article
1. Create `content/blog/<slug>.md`. The file name must equal the slug (lowercase words joined by hyphens; it becomes the address `/blog/<slug>/`, so don't change it once published).
2. Start it with front matter, then write the article in Markdown:
   ```
   ---
   title: Why every country pays differently
   subtitle: One or two sentences that sell the article. Used on cards and in search results.
   slug: why-every-country-pays-differently
   published: 2027-01-15
   updated: 2027-01-15
   category: Money            # Money, Product, People, Curiosity or Experiments
   tags: [Payments, Fintech]
   featured: false            # true puts it in the big slot on /blog/ (one article at a time)
   status: draft              # draft, review or published
   seo_title: Optional, if the title is too long for search results
   seo_description: Optional, 50 to 165 characters; the subtitle is used if empty
   medium_url: Only for articles first published on Medium
   medium_minutes: 3         # Medium's read time, shown while the card links to Medium
   link_to_medium: true      # until it's published here, list it on /blog/ with its card linking to Medium
   context: Optional one-line note shown above the article, e.g. for older pieces
   review_notes:
     - Notes for yourself or a reviewer. Shown only in the preview, never published.
   ---

   Your first paragraph...
   ```
   Reading time, the cover illustration and the share image are made for you.
3. Preview it: `python3 tools/site.py preview`, then open http://localhost:8000/blog/. The preview is a temporary copy that also shows `draft` and `review` articles, with their review notes. Nothing in your folder changes.
4. When it reads right, set `status: published`, run `python3 tools/site.py og` once (draws the share image; needs Playwright on your machine), then `python3 tools/site.py build` and `python3 tools/site.py check`, and commit.

### Phase 1: list everything, link to Medium
Until an article's putik.ai version is approved, `link_to_medium: true` gives it a card on /blog/, its category page and the home page list that opens the original on Medium (marked "On Medium", with the Medium title). It gets no page here, no feed entry and no sitemap entry, and none of its revised text is published (the search index holds only its title, subtitle and tags). When you publish the article (`status: published`), the card switches to the putik.ai page by itself. An article without `link_to_medium` is not listed until it is published.

### Update an article
Edit its Markdown, set `updated:` to today's date, build and commit. The page, feed and structured data pick up the new date.

### Unpublish an article
Set `status: draft` (or `review`), build and commit. The build removes the article's page, card, feed entry and sitemap entry. Links to it from other articles automatically point to its Medium original instead, or to /blog/. To bring it back, set `status: published` again. To delete it for good, delete the Markdown file and its share image in `assets/img/blog/`.

### Writing in Markdown
- `## Heading` and `### Subheading` (the title is the H1; don't use `#`). Articles with 3 or more `##` sections and 3+ minutes get a table of contents.
- Paragraphs, `**bold**`, `*italic*`, `` `code` ``, `[links](/blog/other-slug/)`, `- bullets`, `1. numbered`, `> quotes`, pipe tables, and fenced code blocks with a language (```` ```r ````), which get a Copy button.
- Images: put them in `assets/img/blog/<slug>/` (WebP or JPEG, under 300 KB, at most 2000 px wide), then `![What the image shows](/assets/img/blog/<slug>/chart.webp "Optional caption")` on its own line.
- An image still to come: `![Alt text](pending: "What is missing")`. It shows as a dashed placeholder in the preview, and the build refuses to publish an article that still has one. `:::pending` … `:::` does the same for missing text or code.
- A highlighted box: `:::update Looking back from 2027` … `:::` (or `:::note Title`). Use it to keep new thoughts visibly separate from an older original.
- `---` on its own line draws a dotted divider.

### Rules the build enforces
- Front matter must be complete and valid (category, status, dates as YYYY-MM-DD).
- Published articles can't contain pending images or code.
- The West Asia rule applies to articles too: `check` fails if any page names the countries listed under Content rules.
- Each article gets a self-referencing canonical, Open Graph and article tags, BlogPosting structured data with breadcrumbs (Home > Blog > Category > Article) and a sitemap entry. Categories with no published article are marked noindex.

### Medium originals
Migrated articles keep `medium_url`, and the page ends with "Originally published on Medium on <date>. This article has been revised for putik.ai." linking to the original. Leave the Medium stories online. To point search engines at putik.ai, open each story on Medium → ⋯ menu → More settings → Advanced settings → "This story was originally published elsewhere", paste the putik.ai address, save and publish.

## Games

The Games section at `/games/` is generated from one file, `games/games.json`. You never edit the landing page cards or the game pages by hand: `python3 tools/site.py build` renders them from the registry and `tools/templates/game.html`.

### Company colour families

Each game takes its colours from the company that inspired it: qlub (Payment Rush, Waiter Rush, Payment Passport), Lazada (Mega Sale Madness) and Snapp! (Ride Rush, Traffic Escape). This is inspiration only: no logos, company names in the games, or claims of affiliation.

- `games/themes/themes.json` is the single source: verified brand colours with where they were read, then the `--brand-*` tokens (primary, secondary, accent, background, surface, text, border, button, gradient, semantic gameplay colours, illustration and share-card colours, leaderboard highlight).
- `python3 tools/site.py build` writes `games/themes/<family>.css`, and each game in `games.json` names its `family`. The build loads that file into the game's shadow root before the game's own styles.
- Each game extends the family in the token block at the top of its `styles.css`: brand moments (titles, main buttons, frames) read `--brand-*`, the rest is the game's own palette. Canvas drawing reads the same tokens at mount.
- Gameplay colours never follow the brand: success green, error red, warning amber, gold rewards and Mega Sale's lane colours stay the same in every family.
- New company: add a family to `themes.json`, set `family` on its games, build.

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

**Context Switch Champion** is an original game (no company family; its own midnight, lavender, cyan, mint and amber palette). The site serves the built `games/context-switch-champion/game/game.js` and `game.css`; the React source, simulated-player balance tool and cover tool are in `tools/context-switch-champion/` (see its README). Leaderboards: `rush`, `daily` (first run of the day) and `overload`; paused runs are never submitted.

**Payment Passport** lives in `games/payment-passport/game/` (a trivia game: `questions.js` holds the question bank with a source for every published fact; `registry.js` holds the markets). Its working copy, tests and cover tool live outside this repo. Change facts only after checking a source.

**Payment Rush** lives in `games/payment-rush/game/`. Those five files are the finished prototype. Don't edit them as part of site changes.

## Images

- Put images in `assets/img/` (blog articles: `assets/img/blog/<slug>/`). Prefer WebP or optimized JPEG, under 300 KB, at most 2000 px wide.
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
- "Add a blog article to `content/blog/` as a draft. Title …, category …, tags …, body: … Then run `python3 tools/site.py preview`."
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
- the Person's current employer (`worksFor`) and past employers and universities (`alumniOf`) as `Organization` nodes from the `organizations` list in `tools/seo.json`, each with its official website and Wikipedia/LinkedIn page, so search engines connect the name with qlub, Snapp!, Lazada and the rest. A case study's `about` points at the same node. **Changing jobs:** move the old employer from `worksFor` into `alumniOf`, add the new one to `organizations` (only with checked addresses) and set `worksFor`, `jobTitle` and `description`;
- the page itself (`WebPage`, or the type set in `tools/seo.json`: ProfilePage, AboutPage, ContactPage, CollectionPage) with its last-modified date from git;
- a `BreadcrumbList` (Home › parent › page). The parent is the folder above, unless `tools/seo.json` sets one (case studies sit under Work);
- `VideoGame` for every game (from `games/games.json`), the game list on /games/, and `Article` for any page with `og:type` article and `article:published_time`.

It also rebuilds `sitemap.xml` from every page that has a canonical URL and no `noindex`, with git dates and share images. Pages marked `noindex` (drafts, templates, 404) are left out automatically.

**`python3 tools/site.py check`** fails if a page is missing any of the above, if its canonical or `og:url` doesn't match its folder, if its title runs over 70 characters, if its structured data is invalid or missing a breadcrumb, or if it names a country or city the site refers to as West Asia.

**Adding a page:** create the folder and `index.html`, fill in the head tags above, add a link to it from its parent page (and the footer if it's a main section), optionally add a line to `tools/seo.json` for a custom type, breadcrumb name or parent, then run `build` and `check`.

**Adding a game:** add its entry to `games/games.json` with `seo.title`, `seo.description`, `coverAlt`, `howToPlay` (a list of short steps), `about` (one or two paragraphs) and `keywords`; add `cover.webp`, `cover-800.webp` (800 × 500) and `og.jpg`. The build makes the page, card, structured data and sitemap entry.

Never hide text, stuff keywords or write content only for search engines. Google reads what visitors read.
