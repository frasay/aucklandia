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

## Locked-In Curation Sources (8 Pillars + 31 Verified Sources)

See **[`CURATION_SPEC.md`](CURATION_SPEC.md)** for the complete 31-source crawl list (28 year-round + 3 seasonal festival monitors), Hard Exclusions & Strict Genre/Content Blocklist (including the `R18` liquor-license rule), 10-Point "Aucklandia Score" Rubric + Signature Boosts (+2 Synth & Projection Mapping, +2 Weird & Smart Festival Gems), Weekly Issue Balance Mandate, and Pre-Publish QA Checklist.

1. **Music & Gigs (`music`):**
   - **Underground, Indie, Synth & Experimental (Category A):** UnderTheRadar Auckland (`undertheradar.co.nz/utr/gigRegion/Auckland`), Resident Advisor Auckland (`ra.co/events/nz/auckland`), Audio Foundation (`audiofoundation.org.nz` — Priority 1 for ModFest & MEL), BIG FAN (`bigfan.co.nz`), CJC Creative Jazz Club (`creativejazzclub.co.nz`).
   - **Major Indie & Touring Venues (Category E):** **The Powerstation** (`powerstation.net.nz`), **The Tuning Fork** (`tuningfork.co.nz`), **Auckland Live** (`aucklandlive.co.nz`), **The Hollywood Avondale** (`hollywoodavondale.nz`), **Goblin** (134 Ponsonby Rd), Whammy / Double Whammy. *(Exclude tribute bands and generic club theme nights; do NOT reject `R18` liquor-license gigs.)*
2. **Art & Galleries (`art`):**
   - **Artist-Run Spaces & Suburban Galleries (Category C):** RM Gallery & Project Space (`rm.org.nz`), Gus Fisher Gallery (`gusfishergallery.auckland.ac.nz`), Studio One Toi Tū (`studioone.org.nz`), Te Tuhi (`tetuhi.art`), DEPOT Artspace (`depot.org.nz/depot-whats-on/`), Te Uru (`teuru.org.nz/pages/exhibitions-events`), Corban Estate Arts Centre (`ceac.org.nz`).
   - **Core Galleries:** **Objectspace** (`objectspace.org.nz`, 13 Rose Rd, Ponsonby — open Tue–Sun, closed Mondays), **Gow Langsford Gallery** (`gowlangsfordgallery.co.nz` — closed Sundays), Auckland Art Gallery Toi o Tāmaki (`aucklandartgallery.com`), Artspace Aotearoa (`artspace-aotearoa.nz`, open Tue–Sat).
3. **Talks, Tech, Makers & Indie Theatre/Comedy (`talks`):**
   - **Talks, Tech & Makers (Category B):** Luma Auckland (`lu.ma/auckland`), NZ Tech Events (`techevents.co.nz`), Humanitix NZ (`humanitix.com/nz`), Hackland Makerspace (`hackland.nz`), The Button Factory (`thebuttonfactory.co.nz`, incl. CreativeMornings Auckland).
   - **Indie Theatre, Comedy & Festivals (Category E):** **Q Theatre** (`qtheatre.co.nz`), **The Basement / Basement Theatre** (`basementtheatre.co.nz` — underground comedy, music & indie theatre), **Auckland Live** (`aucklandlive.co.nz`), plus seasonal monitors **Auckland Arts Festival** (`aaf.co.nz`, Feb–Mar), **Auckland Writers Festival** (`writersfestival.co.nz`, Apr–May), and **Auckland Fringe** (`aucklandfringe.co.nz`, Aug–Sep). *(Apply strict Part 3 blocklist: no dance/ballet/circus, no cabaret/burlesque, no risqué/nudity.)*
4. **Film, Full-Dome Projection & Light Art (`film`):**
   - **Category D + NZIFF:** **The Hollywood Avondale** (`hollywoodavondale.nz`), **Academy Cinemas** (`academycinemas.co.nz` — \$5 Wednesdays & retrospectives), **Auckland Film Society** (`nzfilmsociety.org.nz`), **Te Whatu Stardome** (`stardome.org.nz` — 360° full-dome projection & live AV), **MOTAT** (`motat.nz` — nocturnal light installations & late nights), **NZIFF** (`nziff.co.nz` — year-round NZIFF Presents + Jul–Aug festival).
5. **Sport (`sport`):**
   - **Auckland FC** (`aucklandfc.co.nz`), **One NZ Warriors** (`warriors.kiwi`), Go Media Stadium (`aucklandstadiums.co.nz`), Eden Park (`edenpark.co.nz`), Spark Arena / BNZ Breakers.
6. **Coffee, Drinking & Eats (`food`):** *(Calendar cap: max **1–2 drinking/bar listings per 7-day week** — never pad quiet nights with multiple pubs/bars.)*
   - **Always Good Pool (12-card fortnightly rotation: 3 Coffee, 3 Drinking, 2 Eats, 2 Books & Vinyl, 2 Out & about):**
     - *Coffee (7):* **Gray's** (Dominion Rd), **Mibo** (Mt Eden & Wynyard Quarter), **Open Coffee** (553 K' Road), **Allpress Espresso Roastery** (Freemans Bay), **Dear Deer Coffee** (Onehunga / Ellerslie), **Coffee Supreme** (Ponsonby), **Duo Eatery** (Birkenhead).
     - *Drinking (14):* **Bar Martin** (Mt Albert), **Freida Margolis** (Grey Lynn), **309 Acho's** (K' Road), **The Bramble** (Onehunga), **Apéro Food & Wine** (K' Road), **Small Gods Taproom** (Eden Terrace), **Urbanaut Brewing Co.** (Kingsland), **Vic Road Wine Bar** (Devonport), **Northcote Tavern** (Northcote Point), **Hallertau Brewery & Biergarten** (Riverhead / Clevedon), **Galbraith's Alehouse** (Grafton), **Bon Pinard** (Birkenhead), **Caretaker** (Britomart), **Dice & Fork** (Victoria Park Market — board game bar & meetups).
     - *Eats (10):* **Pici** (St Kevin's Arcade), **Bar Magda** (Cross St), **Gemmayze Street** (St Kevin's Arcade), **Lilian** (Grey Lynn), **Cazador** (Dominion Rd), **Peach's Hot Chicken** (Panmure), **Cielito Lindo** (Henderson), **Eden Noodles** (Dominion Rd), **Sim's Kitchen** (Onehunga), **Ghost Street** (Britomart).
     - *Books & Vinyl (8):* **Unity Books** (19 High St — also crawled for in-person Auckland author talks & launches), **Hard to Find Books** (4 Glenside Cres, Eden Terrace), **Time Out Bookstore** (Mt Eden), **The Open Book** (Ponsonby), **The Green Dolphin Bookshop** (Pitt St), **Real Groovy** (Victoria St W), **Flying Nun Records** (K' Road), **Southbound Records** (Symonds St).
     - *Out & about (15):* **Objectspace**, **Artspace Aotearoa**, **Te Uru**, **Pah Homestead** (Hillsborough), **Coastal Signs** (K' Road), **Central Flea Market**, **Clevedon Village Farmers Market**, coastal & maunga walks, plus **Parnell Baths**, **Minnehaha Beach**, **Granny's Bay**, & **St Leonards Beach**.
7. **Markets, Craft Workshops & Pop-Ups (`markets`):**
   - **Rotating Weekly Markets (auto-rotated 1 Sat + 1 Sun per week in `scripts/curate.mjs` to avoid back-to-back repeats):**
     - *Saturdays:* **Ōtara Markets** (South), **Catalina Bay Farmers Market** (Hobsonville Point), **Matakana Village Farmers’ Market** (North day trip), **Waiheke Ostend Saturday Market** (Waiheke), **Britomart Saturday Market** (City Centre), **Parnell Farmers’ Market** (Parnell).
     - *Sundays:* **Avondale Sunday Market** (West), **Takapuna Beach Sunday Market** (Waiwharariki Anzac Square, North Shore), **Maungawhau Market** (Eden Terrace / Maungawhau Station), **Grey Lynn Farmers Market** (Inner West), **Clevedon Village Farmers Market** (South-East), **Central Flea Market** (Balmoral).
   - **Calendar-Aware Monthly & Seasonal Standouts:** **Coatesville Market** (1st Sun, ex Jan), **Smales Farm Market** (2nd Sun, Takapuna), **Kumeū Market** (3rd Sun, ex Jan/Feb), **Titirangi Village Market** (Last Sun, ex Dec/Jan), **Te Atatū Food Truck Fridays** (1st Fri, Oct–Apr).
   - **Crawlable Pop-Up & Craft Sources:** **General Collective** (`generalcollective.co.nz/pages/whats-on`), **Auckland Night Markets** (`aucklandnightmarkets.co.nz/locations`), Studio One Toi Tū, DEPOT Artspace, Corban Estate Arts Centre, Te Uru, The Button Factory, Humanitix, Britomart. *(Note: La Cigale is permanently closed.)*
8. **Walks & Maunga (`walks`):**
   - DOC Auckland tracks, Auckland Council regional parks, coastal & maunga walks (Waitākere / Mercer Bay Loop, Rangitoto, Te Henga, Maungawhau, North Head), plus `r/auckland` and reader tip-offs via FormGate (`fg_aucklandia_com_934b101d`).

---

## Twice-Weekly Update Workflow

1. Pull latest `main` and compute today's NZ date (`TZ=Pacific/Auckland date +%Y-%m-%d`). On scheduled runs, skip immediately if `content.js` already has `calendarStart === today` (protects the +1h backup cron from duplicating work).
2. Harvest verified upcoming events across all 31 verified sources (28 year-round + active seasonal festival monitors) + core venues for a **21-day curated horizon** (`horizonDays: 21`), applying `CURATION_SPEC.md`:
   - **Hard Exclusions & Strict Blocklist:** Auto-discard online-only webinars, corporate/property/crypto/MLM/B2B pitches, generic pub quizzes / karaoke / kids holiday camps / club theme nights, tribute bands / jukebox musicals, sold-out events, dance/ballet/circus, cabaret/burlesque/vaudeville, and risqué/nudity content. Never auto-reject gigs solely for an `R18` liquor-license tag.
   - **10-Point Rubric + Signature Boosts:** Score candidates 0–10 (7+ strong, 5–6 backups, <5 dropped), plus **+2 Synth & Projection Mapping Auto-Boost** and **+2 Weird & Smart Festival Gem Boost**.
   - **Weekly Balance Mandate & Festival Cap:** Every 7-day window targets 2+ Music (≥1 underground/synth/jazz/DIY), 1–2+ Art, 1+ Talk/Tech/Maker, 1+ Craft/Workshop/Market, 1+ Indie Film/Full-Dome/Wildcard, **max 50% CBD/K’ Road/Ponsonby**, **≥3 outer/suburban picks**, and **≤3 picks from any single festival**.
   - **Days 0–13 (`This week` + `Next week`):** Visible 14-day rolling calendar (`calendarDays: 14`) with rich daily coverage (2–4+ listings/day).
   - **Days 14–20 (7-day hidden runway):** Pre-stage at least 2 verified listings per day so NZ midnight rollovers never create `"Quiet day"` gaps.
   - **Public holidays:** On Christmas Day (25 Dec) and New Year's Day (1 Jan), schedule always-open outdoor maunga and coastal walks rather than indoor galleries or markets.
3. Update `content.js`: set `calendarStart` and `updated` to today's NZ date, keep `calendarDays: 14` and `horizonDays: 21`, deduplicate and merge Gemini's compact delta (`addEvents` / `removeEventIds`) with preserved upcoming events, auto-promote any `bookAhead` items entering the 21-day horizon (`mergeDeltaEvents`), run the deterministic gap-filler (`ensureFullHorizonCoverage`) so every date has at least 2 listings, prune past `bookAhead` items (keeping `isoDate` for automatic calendar graduation), deterministically rotate `anytime` (Always good) fortnightly from `anytimePool` to **always exactly 12 cards** (3 Coffee, 3 Drinking, 3 Eats, 3 Out & about), and replace the single weekly roundup post in `articles` using `WEEK_1_ROUNDUP_TRUTH_TABLE` and New Zealand English (using `assets/harbour.svg`, optional `**Book ahead:**` line, closing with *Good things happen when you go outside.*).
4. Run `node --check content.js && node --check app.js && node --check scripts/curate.mjs && node --check scripts/build-seo.mjs && node scripts/curate.mjs --validate-only` and verify zero past dates, zero empty days across all 21 days, zero hard-excluded/blocklisted events, valid categories, venue opening-day compliance (`checkVenueScheduleRules`), Week 1 mix, Synth/AV, festival cap & geographic balance audit (`auditWeeklyMix`), Weekly Roundup weekday/date/NZ-English accuracy (`validateRoundupAccuracy`), exactly 12 Always good cards, synced SEO/AEO artifacts, and zero demographic/age/race copy.
5. Push directly to `main` on scheduled runs (or open a PR on manual `pr` test runs) and trigger GitHub Pages build.
