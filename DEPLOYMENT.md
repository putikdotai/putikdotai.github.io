# Deploying putik.ai

The full click-by-click guide is **"Launching putik.ai: a first-timer's guide"**:
https://claude.ai/artifact/AmuskriQACXn1WyxUseEeH

This file is the short reference version. **USERNAME** means your GitHub username.

## Summary
1. **Domain:** putik.ai is registered at Cloudflare Registrar (2-year minimum term, auto-renew on, two-factor authentication on).
2. **Repository:** `USERNAME.github.io`, Public. The contents of this folder go at the top level, including `.nojekyll`.
3. **Pages:** Settings → Pages → Deploy from a branch → `main` / `(root)`. Preview at `https://USERNAME.github.io`.
4. **Verify the domain:** Account Settings → Pages → Add a domain → `putik.ai`. Add the TXT record `_github-pages-challenge-USERNAME` in Cloudflare DNS. Keep it permanently.
5. **DNS at Cloudflare.** Every record is **DNS only (grey cloud)**:

| Type | Name | Content |
|------|------|---------|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153 |
| AAAA | @ | 2606:50c0:8001::153 |
| AAAA | @ | 2606:50c0:8002::153 |
| AAAA | @ | 2606:50c0:8003::153 |
| CNAME | www | USERNAME.github.io |

6. **Custom domain:** Repository → Settings → Pages → Custom domain → `putik.ai` → Save. GitHub commits a `CNAME` file containing `putik.ai`. Keep that file.
7. **HTTPS:** tick **Enforce HTTPS** once the certificate is issued (up to an hour).

## Tests
These should all end at `https://putik.ai/` with a padlock:
- `http://putik.ai`
- `https://putik.ai`
- `http://www.putik.ai`
- `https://www.putik.ai`

These pages should load:
- https://putik.ai/qlub-experience
- https://putik.ai/snapp-experience
- https://putik.ai/bamilo-experience
- https://putik.ai/lazada-experience
- https://putik.ai/ifs-experience
- https://putik.ai/bi-samples
- https://putik.ai/any-made-up-page → should show the custom 404 page

## Old domain (putikdhiraramanti.com)
- Its DNS is on Cloudflare's free plan (custom nameservers set in Wix). The registration stays at Wix, or can be transferred later.
- Two placeholder records, `A @ 192.0.2.1` and `A www 192.0.2.1`, are both **Proxied (orange cloud)**.
- Redirect rule: All incoming requests → Dynamic → `concat("https://putik.ai", http.request.uri.path)` → 301, with the query string preserved.
- Keep any MX and TXT records that email depends on.
- Keep renewing the domain for at least 2–3 years, and leave the rule in place.

## Google Search Console
1. Add putik.ai as a **Domain** property (verify with a TXT record in Cloudflare), then submit `https://putik.ai/sitemap.xml`.
2. Verify putikdhiraramanti.com as a Domain property too. Then open its Settings → **Change of address** → putik.ai.
3. For the first few months, check **Pages** for "Not found (404)" URLs. Handle any with the redirect snippet in `README.md`.

## Optional: automatic checks
`.github/workflows/check.yml` runs `python3 tools/site.py check` on every push. A red cross means a broken link or missing metadata. The site still deploys.
