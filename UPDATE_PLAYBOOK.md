# Aucklandia — Curation Sources, Tone & Twice-Weekly Update Playbook

## Editorial Voice & Audience Rules

1. **Calendar listings, Book Ahead & Always Good (GOV.UK Content Team clarity):** Write in plain, direct English. Lead with the useful facts (what, where, when, cost). Use active voice and short sentences. Cut hype, exclamation marks, and marketing clichés.
2. **Weekly Roundup section, `/roundup/` page & newsletters (`TONE_OF_VOICE.md`):** Follow **[`TONE_OF_VOICE.md`](TONE_OF_VOICE.md)** — the 60% NYT/New Yorker brisk curation + 25% laid-back Auckland warmth + 15% light *McSweeney’s* wit recipe, 70/30 humour rule, day-by-day bullet format (`**[Day Date] — [vibe hook]:** ...`), zero brochure transitions, and **exactly one** deadpan unformatted buzzword per issue.
3. **Light, natural te reo Māori & New Zealand English:** Use NZ spelling (*harbour, neighbourhood, programme, theatre, centre*) and natural te reo where the English meaning is obvious in context (for example, *Tāmaki Makaurau*, *maunga*, *moana*, *kai*, *kōrero*, *ngā toi*, *pōhutukawa*).
4. **Never mention target demographics, ages, or races:** Do not reference age brackets, generations, or race/ethnicity demographics anywhere on the site. Keep the calendar welcoming to everyone.
5. **Never use italics in headings:** All `h1`, `h2`, `h3`, `h4` headings must be bold or regular weight only — never italic.
6. **Zero tourist clichés & banned words:** No Sky Tower filler, no "hidden gem" phrasing, and never announce that the site or a venue is "friendly".

---

## Twice-Weekly Refresh Schedule (`Pacific/Auckland`)

| Run | Day & Time (NZDT / NZST) | Edition Focus | Why This Timing Works |
| --- | --- | --- | --- |
| **Update #1** | **Monday ~4:17pm NZDT** (3:17pm NZST) + **+1h backup ~5:29pm** | **Midweek, Openings & Ticket Alerts** | Hospitality openings publish early in the week; Academy Cinemas updates its weekly schedule (ahead of \$5 Wednesday); galleries announce midweek openings; Auckland Live and stadiums drop early ticket releases. |
| **Update #2** | **Thursday ~7:23am NZDT** (6:23am NZST) + **+1h backup ~8:37am** | **Weekend Radar (Fri–Sun)** | People lock in Friday–Sunday plans on Thursday. Gig guides, weekend matchdays, pop-ups, and weather-checked walks are confirmed by Thursday morning. |

*(Off-peak cron minutes avoid GitHub Actions `:00`/`:30` queue drops, and the +1h backup run automatically skips in ~2 seconds if `content.js` already matches today's NZ date.)*

---

## Locked-In Curation Sources (8 Pillars)

1. **Music & Gigs (`music`):**
   - **The Hollywood Avondale** (`hollywoodavondale.nz`) — live concerts and special screenings
   - **The Powerstation** (`powerstation.net.nz`) — Mt Eden Rd live shows
   - **Goblin** (134 Ponsonby Rd — `undertheradar.co.nz/venue/6541/Goblin-Akl.utr`, Resident Advisor, Humanitix)
   - UnderTheRadar Auckland (`undertheradar.co.nz/utr/gigRegion/Auckland`), 95bFM Gig Guide, Whammy / Double Whammy, BIG FAN, The Tuning Fork, Spark Arena.
2. **Art & Galleries (`art`):**
   - **Objectspace** (`objectspace.org.nz`) — 13 Rose Rd, Ponsonby (open Tue–Sun; closed Mondays)
   - **Gow Langsford Gallery** (`gowlangsfordgallery.co.nz`) — Lorne St (CBD) & Onehunga (closed Sundays)
   - Auckland Art Gallery Toi o Tāmaki (`aucklandartgallery.com`), Artspace Aotearoa (`artspace-aotearoa.nz`, open Tue–Sat), Te Uru, Gus Fisher Gallery.
3. **Talks & Comedy (`talks`):**
   - **Auckland Live** (`aucklandlive.co.nz`) — Auckland Town Hall, The Civic, Aotea Centre, Bruce Mason Centre (cultural talks, visiting podcasters, lectures, comedy)
   - Auckland Art Gallery public lectures, Covert Theatre.
4. **Film (`film`):**
   - **The Hollywood Avondale** (`hollywoodavondale.nz`) — 35mm, repertory, and special film nights
   - Academy Cinemas (`academycinemas.co.nz` — including \$5 Wednesdays), Eventfinda Film.
5. **Sport (`sport`):**
   - **Auckland FC** (`aucklandfc.co.nz`), **One NZ Warriors** (`warriors.kiwi`)
   - Go Media Stadium (`aucklandstadiums.co.nz`), Eden Park (`edenpark.co.nz`), Spark Arena / BNZ Breakers, major Auckland sporting fixtures.
6. **Bars & Kai (`food`):**
   - **Fortnightly Rotating Always-Good Bars, Breweries & Rooftops:** **Urbanaut Brewing Co.** (`urbanautbeer.com`, 597 New North Rd, Kingsland + Burgernaut Fort St), **Galbraith's Alehouse** (`alehouse.co.nz`, Grafton), **Northcote Tavern** (`northcotetavern.co.nz`, Northcote Point), **Hallertau Brewery & Biergarten** (`hallertau.co.nz`, Riverhead & Clevedon), **Sunset Bar** (Sudima Rooftop), and **Queens Rooftop & Wineshop** (Commercial Bay).
7. **Markets & Pop-Ups (`markets`):**
   - **Regular Auckland Markets:** **Central Flea Market** (`centralflea.com`, 170 Balmoral Rd — fortnightly/summer Sundays + tour dates), **Clevedon Village Farmers Market** (`clevedonfarmersmarket.co.nz`, every Sunday 8am–1pm), **Waiheke Ostend Saturday Market** (`waihekeostendmarket.co.nz`, every Saturday 8am–1pm).
   - **Pop-Ups & Night Markets:** Watch The Denizen (`thedenizen.co.nz`), Britomart, Humanitix, and Discover Auckland for one-off pop-up bars, night markets, and notable openings.
8. **Walks & Maunga (`walks`):**
   - DOC Auckland tracks, Auckland Council regional parks, coastal & maunga walks (Waitākere / Mercer Bay Loop, Rangitoto, Te Henga, Maungawhau, North Head), plus `r/auckland` and reader tip-offs via FormGate (`fg_aucklandia_com_934b101d`).

---

## Twice-Weekly Update Workflow

1. Pull latest `main` and compute today's NZ date (`TZ=Pacific/Auckland date +%Y-%m-%d`). On scheduled runs, skip immediately if `content.js` already has `calendarStart === today` (protects the +1h backup cron from duplicating work).
2. Harvest verified upcoming events across all 8 pillars for a **21-day curated horizon** (`horizonDays: 21`):
   - **Days 0–13 (`This week` + `Next week`):** Visible 14-day rolling calendar (`calendarDays: 14`) with rich daily coverage (2–4+ listings/day).
   - **Days 14–20 (7-day hidden runway):** Pre-stage at least 2 verified listings per day (confirmed future shows, auto-promoted `bookAhead` items, weekly recurring staples, ongoing exhibitions, and day-safe pubs/walks). These stay hidden until NZ midnight rolls the 14-day window forward, eliminating `"Quiet day"` gaps between Monday and Thursday updates (plus a 3-day safety cushion).
   - **Public holidays:** On Christmas Day (25 Dec) and New Year's Day (1 Jan), schedule always-open outdoor maunga and coastal walks rather than indoor galleries or markets.
3. Update `content.js`: set `calendarStart` and `updated` to today's NZ date, keep `calendarDays: 14` and `horizonDays: 21`, merge Gemini's compact delta (`addEvents` / `removeEventIds`) with preserved upcoming events, auto-promote any `bookAhead` items entering the 21-day horizon (`mergeDeltaEvents`), run the deterministic gap-filler (`ensureFullHorizonCoverage`) so every date has at least 2 listings, prune past `bookAhead` items (keeping `isoDate` for automatic calendar graduation), deterministically rotate `anytime` (Always good) fortnightly from `anytimePool` to **always exactly 9 cards** (3 bars/breweries/rooftops, 2 markets, 2 art galleries, 2 walks), and replace the single weekly roundup post in `articles` using `WEEK_1_ROUNDUP_TRUTH_TABLE` and New Zealand English (using `assets/harbour.svg`, closing with *Good things happen when you go outside.*).
4. Run `node --check content.js && node --check app.js && node --check scripts/curate.mjs && node --check scripts/build-seo.mjs && node scripts/curate.mjs --validate-only` and verify zero past dates, zero empty days across all 21 days, valid categories, venue opening-day compliance (`checkVenueScheduleRules`), Weekly Roundup weekday/date/NZ-English accuracy (`validateRoundupAccuracy`), exactly 9 Always good cards, synced SEO/AEO artifacts, and zero demographic/age/race copy.
5. Push directly to `main` on scheduled runs (or open a PR on manual `pr` test runs) and trigger GitHub Pages build.
