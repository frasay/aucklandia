# aucklandia.com

**Good things happen when you go outside.**

An independent, twice-weekly cultural guide to what's on in Tāmaki Makaurau / Auckland — hosted on GitHub Pages at **[https://aucklandia.com](https://aucklandia.com)**. Zero build step, zero framework, plain vanilla HTML/CSS/JS, automated via GitHub Actions.

---

## Architecture & Key Files

| File | Purpose |
| --- | --- |
| `index.html` | Semantic page structure, GA4 (`G-JGYSSJ4Y5M`), hero with solo Rangitoto & Clouds SVG, Swiss 7-day calendar mount, Book Ahead, Always Good, Weekly Roundup, FormGate Tip-Off form, and quick-view `<dialog>`. |
| `tokens.css` | Locked v4 design tokens (`--ak-*`) for **Daylight** (Faint Kōwhai Cream `#F8F4DF`) and **After-Hours** (Deep Waitematā Navy `#0D1B2E`), View Transitions, and reduced-motion rules. |
| `styles.css` | Responsive 12-column Swiss layout, compressing frosted masthead, sticky frosted filter dock, oversized Swiss calendar columns, and accessible keyboard focus rings. |
| `app.js` | Daily `Pacific/Auckland` calendar rolling (`This week` / `Next week`), 8-pillar category & Always Good filtering, native `<dialog>` quick-view, theme switcher, FormGate submission (`fg_aucklandia_com_934b101d`), and privacy-safe GA4 events. |
| `content.js` | Structured data (`window.AUCKLANDIA`): 21-day curated event horizon (14 visible days + 7 hidden runway days) across 8 pillars, `bookAhead` (with `isoDate`), 14-item `anytimePool` + active 9-card `anytime` slice, and the single weekly roundup article. |
| `scripts/curate.mjs` | Zero-dependency Node 22 curator that fetches live HTML from 9 locked-in Auckland venues/guides, calls Gemini in compact delta mode with automatic fallback and self-correction retry, auto-promotes `bookAhead` items entering the 21-day horizon, fills any light runway days deterministically, fact-checks the Weekly Roundup (NZ weekdays, dates, NZ English) and venue closed days, rotates Always Good fortnightly to 9 cards, updates `content.js`, and runs `scripts/build-seo.mjs`. |
| `scripts/build-seo.mjs` | Zero-dependency SEO & AEO generator that injects Schema.org JSON-LD (`@graph`), refreshes meta descriptions and pre-rendered HTML in `index.html`, builds the static canonical `roundup/index.html`, and updates `robots.txt`, `sitemap.xml`, `llms.txt`, and `llms-full.txt`. |
| `roundup/index.html` | Pre-rendered canonical Weekly Roundup page (`/roundup/`) with `Article` + `BreadcrumbList` JSON-LD and full semantic listings. |
| `robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt` | Search engine crawl directives, XML sitemap, and structured AI/LLM Markdown digests kept automatically in sync with `content.js`. |
| `.github/workflows/curate-aucklandia.yml` | Twice-weekly GitHub Actions automation with off-peak crons + 1-hour idempotent backup runs + manual `workflow_dispatch` (`direct` or `pr` mode). |
| `DESIGN_SYSTEM.md` | Locked brand, colour, typography, iconography, and tone spec (synced with Google Drive `/Style guides/aucklandia`). |
| `UPDATE_PLAYBOOK.md` | Editorial voice rules, locked-in Auckland sources across all 8 pillars, and update checklist. |
| `CNAME` & `.nojekyll` | Custom domain (`aucklandia.com`) and static GitHub Pages configuration. |
| `assets/` | Tab-only `favicon.svg` (`a.` + rust dot), `og-card.png` (`1200×630` social/schema card), `logo-512.png`, Weekly Roundup `harbour.svg`, and the official 8-piece Auckland fine-line illustration suite (`assets/illustrations/`). |

---

## Automated Twice-Weekly Curation

The workflow in `.github/workflows/curate-aucklandia.yml` runs on off-peak minutes with an automatic +1h backup run (which skips in ~2s if `content.js` already matches today's NZ date):
- **Mondays:** primary ~4:17pm NZDT (`17 3 * * 1` UTC) + backup ~5:29pm NZDT (`29 4 * * 1` UTC) — midweek openings, cinema schedules, and early ticket drops.
- **Thursdays:** primary ~7:23am NZDT (`23 18 * * 3` UTC) + backup ~8:37am NZDT (`37 19 * * 3` UTC) — weekend radar (Fri–Sun gigs, markets, matchdays, walks).

On scheduled runs, the workflow:
1. Checks whether `calendarStart` in `content.js` already equals today's NZ date (`Pacific/Auckland`) and skips duplicate backup runs.
2. Runs `node scripts/curate.mjs` to fetch live schedules, merge new verified events across the **21-day horizon** (14 visible days + 7 hidden runway days revealed daily at NZ midnight), auto-promote `bookAhead` items entering the horizon, guarantee zero empty days, fact-check Weekly Roundup weekdays/dates/NZ English + venue closed days, and rotate `anytime` to **exactly 9 cards** every 14 days from `anytimePool`.
3. Validates syntax, schema, and SEO/AEO artifacts (`node --check` + `node scripts/curate.mjs --validate-only`).
4. Commits directly to `main` and triggers a GitHub Pages rebuild.

### Repository Secrets & Optional Variables
- **Required Secret:** `GEMINI_API_KEY` (Google AI Studio key). Runs on the Free Tier using `gemini-4-hydrogen` with automatic retry/fallback across `gemini-3.8-flash`, `gemini-3.5-flash-lite`, and `gemini-2.5-flash`.
- **Optional Variable (`GEMINI_MODEL`):** Override the primary Gemini model ID without editing code.
- **Optional Variable (`ENABLE_SEARCH_GROUNDING`):** Set to `true` (requires Paid Tier / billing credits attached in Google AI Studio) to enable live Google Search grounding alongside the 9 direct venue fetches.

### Manual Test Runs & Local Validation
- **Manual GitHub run:** Open **Actions → Twice-Weekly Aucklandia Curation → Run workflow** and choose `publish_mode: pr` (opens a preview PR) or `direct` (commits straight to `main`).
- **Local validation:**
  ```bash
  node --check content.js && node --check app.js && node --check scripts/curate.mjs && node --check scripts/build-seo.mjs
  node scripts/curate.mjs --validate-only
  ```
