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
| `content.js` | Structured data (`window.AUCKLANDIA`): 14-day events across 8 pillars, `bookAhead`, 14-item `anytimePool` + active 9-card `anytime` slice, and the single weekly roundup article. |
| `scripts/curate.mjs` | Zero-dependency Node 22 curator that fetches live HTML from 9 locked-in Auckland venues/guides, calls Gemini, enforces strict schema/date/tone guardrails, rotates Always Good fortnightly to 9 cards, updates `content.js`, and runs `scripts/build-seo.mjs`. |
| `scripts/build-seo.mjs` | Zero-dependency SEO & AEO generator that injects Schema.org JSON-LD (`@graph`), refreshes meta descriptions and pre-rendered HTML in `index.html`, builds the static canonical `roundup/index.html`, and updates `robots.txt`, `sitemap.xml`, `llms.txt`, and `llms-full.txt`. |
| `roundup/index.html` | Pre-rendered canonical Weekly Roundup page (`/roundup/`) with `Article` + `BreadcrumbList` JSON-LD and full semantic listings. |
| `robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt` | Search engine crawl directives, XML sitemap, and structured AI/LLM Markdown digests kept automatically in sync with `content.js`. |
| `.github/workflows/curate-aucklandia.yml` | Twice-weekly GitHub Actions automation (Mon 4:00pm NZDT & Thu 7:30am NZDT) + manual `workflow_dispatch` (`direct` or `pr` mode). |
| `DESIGN_SYSTEM.md` | Locked brand, colour, typography, iconography, and tone spec (synced with Google Drive `/Style guides/aucklandia`). |
| `UPDATE_PLAYBOOK.md` | Editorial voice rules, locked-in Auckland sources across all 8 pillars, and update checklist. |
| `CNAME` & `.nojekyll` | Custom domain (`aucklandia.com`) and static GitHub Pages configuration. |
| `assets/` | Tab-only `favicon.svg` (`a.` + rust dot), `og-card.png` (`1200×630` social/schema card), `logo-512.png`, Weekly Roundup `harbour.svg`, and the official 8-piece Auckland fine-line illustration suite (`assets/illustrations/`). |

---

## Automated Twice-Weekly Curation

The workflow in `.github/workflows/curate-aucklandia.yml` runs automatically on:
- **Mondays at 4:00pm NZDT** (`0 3 * * 1` UTC) — midweek openings, cinema schedules, and early ticket drops.
- **Thursdays at 7:30am NZDT** (`30 18 * * 3` UTC) — weekend radar (Fri–Sun gigs, markets, matchdays, walks).

On scheduled runs, the workflow:
1. Runs `node scripts/curate.mjs` to fetch live schedules, curate 14 days of verified events across all 8 pillars, refresh Book Ahead and the Weekly Roundup, and deterministically rotate `anytime` to **exactly 9 cards** every 14 days from `anytimePool`.
2. Validates syntax and schema (`node --check` + `node scripts/curate.mjs --validate-only`).
3. Commits directly to `main` and triggers a GitHub Pages rebuild.

### Repository Secrets & Optional Variables
- **Required Secret:** `GEMINI_API_KEY` (Google AI Studio key). Runs on the Free Tier using `gemini-4-hydrogen` with automatic fallback to `gemini-3.8-flash` and `gemini-3.5-flash-lite`.
- **Optional Variable (`GEMINI_MODEL`):** Override the primary Gemini model ID without editing code.
- **Optional Variable (`ENABLE_SEARCH_GROUNDING`):** Set to `true` (requires Paid Tier / billing credits attached in Google AI Studio) to enable live Google Search grounding alongside the 9 direct venue fetches.

### Manual Test Runs & Local Validation
- **Manual GitHub run:** Open **Actions → Twice-Weekly Aucklandia Curation → Run workflow** and choose `publish_mode: pr` (opens a preview PR) or `direct` (commits straight to `main`).
- **Local validation:**
  ```bash
  node --check content.js && node --check app.js && node --check scripts/curate.mjs
  node scripts/curate.mjs --validate-only
  ```
