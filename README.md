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
404.html                Not-found page (GitHub Pages serves it automatically)

assets/css/site.css     All styling. Colours and type are tokens at the top of the file.
assets/js/site.js       Theme toggle, mobile menu, timeline details, hero animation.
assets/fonts/           Inter (self-hosted, SIL Open Font License).
assets/img/             Favicon, social sharing image, illustrations.
partials/               Shared head, header and footer. Edit here, then run the build.
templates/article.html  Starting point for new articles (not published).
tools/site.py           Optional helper: sync partials, rebuild sitemap, check links, preview.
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

## Images

- Put images in `assets/img/` (articles: `assets/img/writing/`). Prefer WebP or optimized JPEG, under 300 KB, at most 2000 px wide.
- Always include `alt` text describing what the image shows, plus `width`, `height` and `loading="lazy"` (except images at the very top of a page).
- A portrait, if you add one: `assets/img/portrait.jpg`, and only one you hold the rights to.
- To change the social sharing image, replace `assets/img/og-default.png` (1200 × 630).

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
