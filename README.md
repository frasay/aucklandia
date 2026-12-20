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
| `app.js` | Daily `Pacific/Auckland` calendar rolling (`This week` / `Next week`), 8-pillar category & tabbed Always Good horizontal rail filtering (`Coffee`, `Drinking`, `Eats`, `Out & about`, `Books`), native `<dialog>` quick-view, automatic After-Hours evening mode (6pm–6am NZT) + manual toggle, FormGate submission (`fg_aucklandia_com_934b101d`), newsletter signup (`aucklandia-newsletter` Worker), and privacy-safe GA4 events. |
| `content.js` | Structured data (`window.AUCKLANDIA`): 21-day curated event horizon (14 visible days + 7 hidden runway days) across 8 pillars, `bookAhead` (with `isoDate`), 32-item `anytimePool` (`coffee`, `drinking`, `eats`, `out`, `books`) + active 12-card fortnightly `anytime` slice, and the single weekly roundup article (`emailIntro`, `factOfTheWeek`). |
| `scripts/curate.mjs` | Zero-dependency Node 22 curator that fetches live HTML/RSS from verified sources + core venues, applies `CURATION_SPEC.md` hard exclusions, content blocklist (preserving `R18` liquor-license gigs), 10-point rubric + Synth/Projection boosts, calls Gemini in compact delta mode with automatic fallback and self-correction retry, deduplicates cross-listed shows, auto-promotes `bookAhead` items entering the 21-day horizon, fills light runway days deterministically, fact-checks the Weekly Roundup and venue closed days, archives previous roundups into `roundup-archive.json`, audits Week 1 mix & geographic spread, rotates Always Good fortnightly to 12 cards, updates `content.js`, and runs `scripts/build-seo.mjs`. |
| `scripts/build-seo.mjs` | Zero-dependency SEO & AEO generator that injects Schema.org JSON-LD (`@graph`), refreshes meta descriptions and pre-rendered HTML in `index.html`, builds the static canonical `roundup/index.html`, `roundup/archive/index.html`, and archived edition pages, and updates `robots.txt`, `sitemap.xml`, `llms.txt`, and `llms-full.txt`. |
| `scripts/build-newsletter.mjs`, `scripts/send-newsletter.mjs` | Twice-weekly Resend newsletter HTML/plain-text builder and broadcast sender (`--dry-run`, `--test`, `--broadcast`) featuring a 1–2 line plain-English intro, *Next 7 days*, *Book ahead*, *Fact / Number of the week*, *Send a tip-off*, and 80/20 sign-off rotation from `sloganbank.json`. |
| `roundup/index.html`, `roundup/archive/`, `roundup-archive.json` | Pre-rendered canonical Weekly Roundup page (`/roundup/`) with `Article` + `BreadcrumbList` JSON-LD, newsletter signup, and full 7-day listings, plus the auto-archived past editions under `/roundup/archive/`. |
| `robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt` | Search engine crawl directives, XML sitemap, and structured AI/LLM Markdown digests kept automatically in sync with `content.js`. |
| `.github/workflows/curate-aucklandia.yml` | Twice-weekly GitHub Actions curation & newsletter workflow (triggered reliably by `aucklandia-cron-trigger` via `workflow_dispatch`, with backup GitHub crons and manual `direct`, `pr`, `skip_newsletter`, and `newsletter_only` options). |
| `workers/cron-trigger/`, `workers/newsletter-subscribe/` | Free-tier Cloudflare Workers: `aucklandia-cron-trigger` dispatches `curate-aucklandia.yml` on Mon & Thu NZT; `aucklandia-newsletter` verifies honeypot + Turnstile and subscribes contacts to Resend Segments. |
| `CURATION_SPEC.md` | Master Editorial & Curation Guide: verified sources, Hard Exclusions & Strict Genre/Content Blocklist (`R18` liquor-license exception), 10-Point Rubric + Signature Boosts, Weekly Balance Mandate + Festival Cap, and Pre-Publish QA Checklist. |
| `DESIGN_SYSTEM.md` | Locked brand, colour, typography, iconography, and tone spec (synced with Google Drive `/Style guides/aucklandia`). |
| `TONE_OF_VOICE.md` | Editorial voice guide for Weekly Roundup updates, `/roundup/`, and newsletters (brief, friendly, searchable GOV.UK plain English, zero metaphors, 1 deadpan buzzword per issue, `Fact / Number of the week`, 80/20 sign-offs). |
| `buzzbank.json` | Live state for the Weekly Roundup deadpan buzzword bank — auto-removes every buzzword once used, replenishes fresh terms weekly (keeping ~8 active), retires terms unused > 90 days, and syncs Section 8 of `TONE_OF_VOICE.md`. |
| `sloganbank.json` | Permanent tagline (*Good things happen when you go outside.*) plus 8 event-matched sign-offs used under the 80/20 rule in `scripts/build-newsletter.mjs`. |
| `UPDATE_PLAYBOOK.md` | Editorial voice rules, 8 pillars, Always Good pool, and twice-weekly update workflow. |
| `CNAME` & `.nojekyll` | Custom domain (`aucklandia.com`) and static GitHub Pages configuration. |
| `assets/` | Official **Curtain Slide Disc** trademark mark (`logo-curtain-slide.svg`, full-bleed `favicon.svg`, `logo-512.png`), `og-card.png` (`1200×630` social/schema card), Weekly Roundup `harbour.svg`, and the official 8-piece Auckland fine-line illustration suite (`assets/illustrations/`). |

---

## Automated Twice-Weekly Curation

Because GitHub Actions' built-in `schedule` trigger can silently drop runs, a free-tier Cloudflare Worker (`aucklandia-cron-trigger`, source in `workers/cron-trigger/`) dispatches `.github/workflows/curate-aucklandia.yml` via GitHub's `workflow_dispatch` API on:
- **Mondays:** `17 3,4 * * MON` UTC (~4:17pm NZDT primary + ~5:17pm NZDT +1h idempotent backup) — midweek openings, cinema schedules, and early ticket drops.
- **Thursdays:** `23 18,19 * * WED` UTC (~7:23am NZDT primary + ~8:23am NZDT +1h idempotent backup) — weekend radar (Fri–Sun gigs, markets, matchdays, walks).

Before dispatching, the Worker checks recent workflow runs and skips automatically if a run is already in progress or succeeded within the last 3 hours.

On each run, the GitHub Action:
1. Runs `node scripts/curate.mjs` to fetch live schedules, merge new verified events across the **21-day horizon** (14 visible days + 7 hidden runway days revealed daily at NZ midnight), auto-promote `bookAhead` items entering the horizon, guarantee zero empty days, fact-check Weekly Roundup weekdays/dates/NZ English + venue closed days + hard exclusions, audit Week 1 mix & geographic spread, and rotate `anytime` to **exactly 12 cards** (3 Coffee, 3 Drinking, 3 Eats, 3 Out & about) every 14 days from `anytimePool`.
2. Validates syntax, schema, and SEO/AEO artifacts (`node --check` + `node scripts/curate.mjs --validate-only`).
3. Commits directly to `main`, triggers a GitHub Pages rebuild, and broadcasts the Monday/Thursday newsletter via Resend.

### Repository Secrets & Optional Variables
- **Required Secret:** `GEMINI_API_KEY` (Google AI Studio key). Runs on the Free Tier using `gemini-4-hydrogen` with automatic retry/fallback across `gemini-3.8-flash`, `gemini-3.5-flash-lite`, and `gemini-2.5-flash`.
- **Newsletter Secrets:** `RESEND_API_KEY` and `RESEND_SEGMENT_ID` (optional `RESEND_FROM` variable).
- **Optional Variable (`GEMINI_MODEL`):** Override the primary Gemini model ID without editing code.
- **Optional Variable (`ENABLE_SEARCH_GROUNDING`):** Set to `true` (requires Paid Tier / billing credits attached in Google AI Studio) to enable live Google Search grounding alongside the 31+ direct source fetches.

### Manual Test Runs & Local Validation
- **Manual GitHub run:** Open **Actions → Twice-Weekly Aucklandia Curation → Run workflow** and choose `publish_mode: pr` (opens a preview PR) or `direct` (commits straight to `main`), with optional `skip_newsletter` or `newsletter_only` toggles.
- **Local validation:**
  ```bash
  node --check content.js && node --check app.js && node --check scripts/curate.mjs && node --check scripts/build-seo.mjs
  node scripts/curate.mjs --validate-only
  ```
