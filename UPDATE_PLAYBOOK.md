# Aucklandia — Curation Sources, Tone & Twice-Weekly Update Playbook

## Editorial Voice & Audience Rules

1. **GOV.UK Content Team clarity:** Write in plain, direct English. Lead with the useful facts (what, where, when, cost). Use active voice and short sentences. Cut hype, exclamation marks, and marketing clichés.
2. **Light, natural te reo Māori:** Include te reo words where the English meaning is obvious in context (for example, *Tāmaki Makaurau*, *maunga*, *moana*, *kai*, *kōrero*, *ngā toi*, *pōhutukawa*).
3. **Never mention target demographics, ages, or races:** Do not reference age brackets, generations, or race/ethnicity demographics anywhere on the site. Keep the calendar welcoming to everyone.
4. **Never use italics in headings:** All `h1`, `h2`, `h3`, `h4` headings must be bold or regular weight only — never italic.
5. **Zero tourist clichés:** No Sky Tower filler or generic "hidden gem" phrasing.

---

## Twice-Weekly Refresh Schedule (`Pacific/Auckland`)

| Run | Day & Time (NZT) | Edition Focus | Why This Timing Works |
| --- | --- | --- | --- |
| **Update #1** | **Monday 4:00pm NZT** | **Midweek, Openings & Ticket Alerts** | Hospitality openings publish early in the week; Academy Cinemas updates its weekly schedule (ahead of \$5 Wednesday); galleries announce midweek openings; Auckland Live and stadiums drop early ticket releases. |
| **Update #2** | **Thursday 7:30am NZT** | **Weekend Radar (Fri–Sun)** | People lock in Friday–Sunday plans on Thursday. Gig guides, weekend matchdays, pop-ups, and weather-checked walks are confirmed by Thursday morning. |

---

## Locked-In Curation Sources (8 Pillars)

1. **Music & Gigs (`music`):**
   - **The Hollywood Avondale** (`hollywoodavondale.nz`) — live concerts and special screenings
   - **The Powerstation** (`powerstation.net.nz`) — Mt Eden Rd live shows
   - **Goblin** (134 Ponsonby Rd — `undertheradar.co.nz/venue/6541/Goblin-Akl.utr`, Resident Advisor, Humanitix)
   - UnderTheRadar Auckland (`undertheradar.co.nz/utr/gigRegion/Auckland`), 95bFM Gig Guide, Whammy / Double Whammy, BIG FAN, The Tuning Fork, Spark Arena.
2. **Art & Galleries (`art`):**
   - **Objectspace** (`objectspace.org.nz`) — 13 Rose Rd, Ponsonby
   - **Gow Langsford Gallery** (`gowlangsfordgallery.co.nz`) — Lorne St (CBD) & Onehunga
   - Auckland Art Gallery Toi o Tāmaki (`aucklandartgallery.com`), Artspace Aotearoa (`artspace-aotearoa.nz`), Te Uru, Gus Fisher Gallery.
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

1. Pull latest `main` and compute today's NZ date (`TZ=Pacific/Auckland date +%Y-%m-%d`).
2. Harvest verified upcoming events across all 8 pillars for the next 14 days (`This week` + `Next week`).
3. Update `content.js`: set `calendarStart` and `updated` to today's NZ date, prune expired events, populate This week and Next week, refresh `bookAhead`, deterministically rotate `anytime` (Always good) fortnightly from `anytimePool` so there are **always exactly 9 cards** (3 bars/breweries/rooftops, 2 markets, 2 art galleries, 2 walks), and replace the single weekly roundup post in `articles` with a fresh overview of the week (using `assets/harbour.svg`, warm and grounded tone without over-hyping, closing with *Good things happen when you go outside.*).
4. Run `node --check content.js && node --check app.js && node scripts/curate.mjs --validate-only` and verify zero past dates, valid categories, exactly 9 Always good cards, and zero demographic/age/race copy.
5. Push directly to `main` on scheduled runs (or open a PR on manual `pr` test runs) and trigger GitHub Pages build.
