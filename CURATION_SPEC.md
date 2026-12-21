# AUCKLANDIA MASTER EDITORIAL & CURATION GUIDE

**Site:** [aucklandia.com](https://aucklandia.com/)  
**Location:** Tāmaki Makaurau / Auckland, Aotearoa New Zealand  
**Signature Tagline:** *Good things happen when you go outside.*  
**Purpose:** End-to-end instructions for automated weekly event discovery, filtering, scoring, balanced curation, and copywriting for *Aucklandia*’s weekly / bi-weekly “What’s On” updates and newsletter.  
**Pair with:** [`TONE_OF_VOICE.md`](TONE_OF_VOICE.md) (live auto-rotating buzzword bank in [`buzzbank.json`](buzzbank.json)) and [`UPDATE_PLAYBOOK.md`](UPDATE_PLAYBOOK.md). *(Calendar event listings in `events` and `bookAhead` stay crisp, factual GOV.UK plain English; Part 6 Tone of Voice applies to the Weekly Roundup `articles[0]` and newsletter.)*

---

## PART 1: AUTOMATED PIPELINE OVERVIEW

Run this five-step workflow every week via `scripts/curate.mjs`:
1. **Ingest:** Crawl the **31 verified sources** in Part 2 (28 year-round + 3 seasonal festival monitors activated automatically during their active months, plus core Aucklandia pillars in `UPDATE_PLAYBOOK.md`) for events in the upcoming **7-day window** (14-day visible calendar + 7-day hidden runway), plus standout ticketed shows **2–4 weeks out** for `bookAhead`. Deduplicate cross-listed events.
2. **Filter:** Apply all **Hard Exclusion & Content Guardrails** (Part 3).
3. **Score:** Rank remaining candidates using the **10-Point Rubric + Signature Boosts** (Part 4).
4. **Balance:** Select **10–14+ featured picks** across Week 1 satisfying the **Weekly Mix Mandate, Festival Cap & Geographic Spread** (Part 5).
5. **Write & QA:** Draft the Weekly Roundup strictly following the **Tone of Voice Guide** (Part 6) and verify against the **Pre-Publish Checklist** (Part 7).

---

## PART 2: THE 31 VERIFIED SOURCES (CRAWL LIST)

### Category A: Underground, Indie, Synth & Experimental Music (Year-Round)
| # | Source | URL | Best For | Crawl Method |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **UnderTheRadar (Auckland)** | `https://feeds.feedburner.com/UndertheradarconzShows` | Indie, punk, synth, DIY, grassroots NZ gigs | **RSS XML feed** (native shows feed, filtered for Auckland) |
| 2 | **Resident Advisor (Auckland)** | `https://ra.co/events/nz/auckland` | Club nights, techno, dubstep, vinyl, hi-fi listening bars | Headless / Playwright (skipped gracefully on plain HTTP 403) |
| 3 | **Audio Foundation** *(Priority 1 for ModFest & MEL)* | `https://www.audiofoundation.org.nz/` | Experimental, noise, sound art, **ModFest** (May modular synth + VJing fest), **MEL** DIY synth workshops | HTML / WordPress feed |
| 4 | **BIG FAN** | `https://www.bigfan.co.nz/events` | Morningside indie gigs, record fairs, producer labs | HTML scrape (`/events` page) |
| 5 | **CJC Creative Jazz Club** | `https://www.creativejazzclub.co.nz/` | Original live jazz + wider Auckland jazz gig guide | HTML / Squarespace (`.ics` available) |

### Category B: Talks, Tech, Makers & Community Meetups (Year-Round)
| # | Source | URL | Best For | Crawl Method |
| :--- | :--- | :--- | :--- | :--- |
| 6 | **Luma (Auckland Discovery)** | `https://lu.ma/auckland` | Indie tech, AI salons, founder/builder hangouts, co-working clubs | HTML / JS-rendered discovery page |
| 7 | **NZ Tech Events** | `https://techevents.co.nz/` | Open-source NZ tech/AI/maker community calendar | Clean HTML / `.ics` links (filter: Auckland) |
| 8 | **Humanitix (Auckland)** | `https://humanitix.com/nz` | Grassroots workshops, indie festivals, community spaces | HTML / JSON scrape (filter: Auckland) |
| 9 | **Hackland Makerspace** | `https://www.hackland.nz/` | Morningside weekly maker nights, electronics, sewing, 3D printing | HTML scrape (Wix) |
| 10 | **The Button Factory** | `https://thebuttonfactory.co.nz/` | CreativeMornings Auckland, craft/sewing workshops, indie gigs | HTML / WordPress scrape |
| 10b | **Unity Books Auckland** | `https://www.unitybooks.co.nz/news-and-events` | In-person author talks, book launches, literary evenings at 19 High St | HTML scrape (strictly filter: Auckland / 19 High St only — exclude Wellington) |

### Category C: Indie Art, Contemporary Galleries, Craft Workshops & Artist-Run Spaces (Year-Round)
| # | Source | URL | Best For | Crawl Method |
| :--- | :--- | :--- | :--- | :--- |
| 11 | **RM Gallery & Project Space** | `https://rm.org.nz/` | NZ’s longest-running artist-run space (Samoa House Lane) | HTML / WordPress feed |
| 11b | **Artspace Aotearoa** | `https://artspace-aotearoa.nz/` | Contemporary art exhibitions, late nights & public talks (292 K’ Road) | HTML scrape *(note: the old NZ Film Archive branch at 300 K’ Rd closed in 2015)* |
| 12 | **Gus Fisher Gallery** | `https://gusfishergallery.auckland.ac.nz/` | Contemporary art, artist kōrero, experimental film screenings | HTML scrape |
| 13 | **Studio One Toi Tū** | `https://www.studioone.org.nz/` | Ponsonby ceramics, printmaking, craft workshops & pop-ups | HTML / WordPress scrape |
| 14 | **Te Tuhi** | `https://tetuhi.art/` | Pakuranga contemporary art, book fairs, carving/wānanga | HTML / WordPress scrape |
| 15 | **DEPOT Artspace** | `https://depot.org.nz/depot-whats-on/` | Devonport ceramic workshops, First Thursdays, indie exhibitions | HTML / WordPress scrape |
| 16 | **Te Uru** | `https://teuru.org.nz/pages/exhibitions-events` | Titirangi contemporary art, adult workshops, talks | HTML / Shopify-backed scrape |
| 17 | **Corban Estate Arts Centre** | `https://ceac.org.nz/` | Henderson galleries, hands-on craft workshops, open studios | Clean HTML scrape |
| 17b | **Two Rooms** | `https://tworooms.co.nz/` | Warehouse contemporary art exhibitions (16 Putiki St, Grey Lynn) | HTML / WordPress scrape |
| 17c | **Melanie Roger Gallery** | `https://melanierogergallery.com/exhibitions/` | Contemporary NZ & Australian art openings (444 K’ Road, Newton) | Clean HTML scrape |
| 17d | **Anna Miles Gallery** | `https://annamilesgallery.com/exhibitions/` | Contemporary art, ceramics & photography (10/30 Upper Queen St) | HTML / WordPress scrape |
| 17e | **Fresh Gallery Ōtara** | `https://ourauckland.aucklandcouncil.govt.nz/pages/community-venues/fresh-gallery-otara/` | Contemporary Pasifika & South Auckland art, talks & workshops (Ōtara) | Clean HTML scrape |
| 17f | **Ivan Anthony Gallery** | `https://www.ivananthony.com/` | Contemporary NZ art exhibitions (564 Great North Rd, Grey Lynn) | Clean HTML scrape |
| 17g | **NorthArt** | `https://northart.co.nz/events/` | North Shore public contemporary art gallery (1 Ernie Mays St, Northcote) | HTML / WordPress scrape |
| 17h | **Sanderson Contemporary** | `https://sanderson.co.nz/` | Contemporary NZ art exhibitions (Osborne Lane, Newmarket) | Clean HTML scrape |
| 17i | **Starkwhite** | `https://starkwhite.co.nz/` | Interdisciplinary contemporary art (94 Newton Rd, Eden Terrace) | HTML / WordPress scrape |
| 17j | **Coastal Signs** | `https://coastal-signs.net/` | Artist-led contemporary gallery on K’ Road (Sarah Hopkinson’s active successor to Hopkinson Mossman, which closed in 2019) | Clean HTML scrape |

### Category D: Indie & Boutique Film, Full-Dome Projection & Light Art (Year-Round)
| # | Source | URL | Best For | Crawl Method |
| :--- | :--- | :--- | :--- | :--- |
| 18 | **The Hollywood Avondale** | `https://www.hollywoodavondale.nz/` | 35mm cult screenings, movie marathons, indie live shows | HTML scrape (Wix) |
| 19 | **Academy Cinemas** | `https://www.academycinemas.co.nz/` | $5 Wednesdays, arthouse/cult retrospectives, Q&As | HTML / JS scrape |
| 19b | **The Lido Cinema** | `https://www.lido.co.nz/` | Epsom boutique arthouse, festival screenings & Q&As (427 Manukau Rd) | HTML / JS scrape |
| 19c | **The Capitol Cinema** | `https://www.capitol.co.nz/` | Heritage Balmoral boutique cinema, indie & cult screenings (610 Dominion Rd) | HTML / JS scrape |
| 19d | **The Bridgeway Cinema** | `https://www.bridgeway.co.nz/` | Northcote Point boutique cinema, arthouse & NZIFF venue (122 Queen St) | HTML / JS scrape |
| 20 | **Auckland Film Society** | `https://www.nzfilmsociety.org.nz/` | Curated Monday world/classic cinema (public screenings marked) | Static HTML scrape (seasonal) |
| 21 | **Te Whatu Stardome** | `https://www.stardome.org.nz/` | 360° full-dome projection shows, astronomy visuals, live AV nights | Clean HTML scrape (Epsom) |
| 22 | **MOTAT** | `https://www.motat.nz/` | Nocturnal light installations (e.g. La Lumiere), science/tech late nights | Clean HTML scrape (Western Springs) |

### Category E: Major Venues, International Indie & Seasonal Festivals

**Year-Round Monitors (Crawl Weekly):**
| # | Source | URL | Best For | Crawl Notes |
| :--- | :--- | :--- | :--- | :--- |
| 23 | **Auckland Live** | `https://www.aucklandlive.co.nz/` | International indie at Town Hall/Civic, weird Herald Theatre shows, free Aotea Square activations | Exclude `Dance`, `Ballet`, `Cabaret`, `Musicals`, `Family/Kids` |
| 24 | **The Powerstation** | `https://www.powerstation.net.nz/` | Mid-sized international indie, post-punk, synth, electronic & cult rock tours | Clean HTML scrape (exclude tribute bands) |
| 25 | **The Tuning Fork** | `https://www.tuningfork.co.nz/` | Intimate international indie, alt-folk, shoegaze, touring cult comedy | HTML/JS scrape (exclude generic theme parties) |
| 26 | **Q Theatre** | `https://www.qtheatre.co.nz/` | High-concept indie theatre, alt-comedy, AAF & May Comedy Fest hub | Apply strict Part 3 content blocklist |
| 27 | **The Basement (Basement Theatre)** | `https://basementtheatre.co.nz/` | Underground comedy, live music, offbeat emerging indie theatre, Fringe hub | Shopify HTML; apply strict Part 3 blocklist |
| 28 | **The Classic: Comedy Club** | `https://www.comedy.co.nz/` | Stand-up comedy (321 Queen St) — curate only when the act/lineup sounds interesting, sharp, or cool | HTML scrape (skip generic tourist showcases) |
| 29 | **Dolphin Theatre** | `https://dolphintheatre.org.nz/` | Onehunga independent/community theatre (12 Spring St) | Squarespace HTML (exclude musicals & pantomimes) |
| 30 | **NZIFF (Year-Round + Festival)** | `https://www.nziff.co.nz/` | Main festival (**Jul–Aug**) + year-round **NZIFF Presents** cult restorations & indie docs | Crawl weekly year-round; ramp up Jun–Aug |
| 31 | **Auckland Studio Potters (Big Clay Day Out)** | `https://www.ceramics.co.nz/events` | Annual early-December **Big Clay Day Out** pottery fair (Onehunga) + ceramics open days/workshops | Clean HTML scrape (peak: Nov–Dec) |

**Seasonal Festival & Summer Monitors (Auto-Activated During Active Months):**
| # | Festival | URL | Active Window | Target Highlights |
| :--- | :--- | :--- | :--- | :--- |
| 32 | **Auckland Council Movies in Parks** | `https://ourauckland.aucklandcouncil.govt.nz/movies-in-parks/movies/` | **Dec–Apr** *(Summer)* | Free outdoor screenings in Auckland parks — prioritise cult, classic, and adult-friendly films (skip kids-only cartoons) |
| 33 | **Te Ahurei Toi o Tāmaki \| Auckland Arts Festival** | `https://www.aaf.co.nz/` | **Feb–Mar** *(Festival: March)* | Weird/high-concept theatre, live-scored cinema, international indie music, sound/light installations, free talks (strictly NO dance, cirque, cabaret, or musicals) |
| 34 | **Auckland Writers Festival Waituhi o Tāmaki** | `https://www.writersfestival.co.nz/` | **Apr–May** *(Festival: May)* | Offbeat non-fiction, music/culture/science/tech thinkers, *Plot Twist* & *Streetside: Britomart*, free sessions |
| 35 | **Auckland Fringe Festival** | `https://aucklandfringe.co.nz/` | **Aug–Sep** *(verify dates annually)* | Weird DIY theatre, absurd character comedy, site-specific oddities, spoken word, experimental music |

### Category F: Rotating Regular Markets & Pop-Ups (Anti-Repetition Pool)
To prevent back-to-back issues from listing the same 2–3 markets every weekend, `getRecurringFixturesForDate()` in `scripts/curate.mjs` deterministically rotates **1 Saturday + 1 Sunday weekly market** across regions and surfaces **monthly standouts** only on their exact scheduled weekend:
* **Weekly Saturday Rotation (6 regions):** **Ōtara Markets** (South, 6am–12pm), **Catalina Bay Farmers Market** (Hobsonville Point, 8:30am–2pm), **Matakana Village Farmers’ Market** (North day trip, 8am–1pm), **Waiheke Ostend Saturday Market** (Waiheke, 8am–1pm), **Britomart Saturday Market** (City Centre, 8am–2pm), **Parnell Farmers’ Market** (Parnell, 8am–12pm).
* **Weekly Sunday Rotation (6 regions):** **Avondale Sunday Market** (West, 5am–12pm), **Takapuna Beach Sunday Market** (North Shore / Waiwharariki Anzac Square, 7am–12pm), **Maungawhau Market** (Eden Terrace / Maungawhau Station, 8:30am–1:30pm), **Grey Lynn Farmers Market** (Inner West, 8:30am–12pm), **Clevedon Village Farmers Market** (South-East, 8am–1pm), **Central Flea Market** (Balmoral, 8am–1pm).
* **Calendar-Aware Monthly Standouts & Seasonal Pop-Ups:** **Coatesville Market** (1st Sun, excl. Jan), **Smales Farm Market** (2nd Sun, Takapuna), **Kumeū Market** (3rd Sun, excl. Jan/Feb), **Titirangi Village Market** (Last Sun, excl. Dec/Jan), **Te Atatū Food Truck Fridays** (1st Fri, Oct–Apr).
* **Crawlable Pop-Up & Night Market Sources (`LIVE_SOURCES`):** **General Collective** (`https://generalcollective.co.nz/pages/whats-on`), **Maungawhau Market / Village Square Trust** (`https://villagesquare.org.nz/maungawhau-market`), and **Auckland Night Markets** (`https://www.aucklandnightmarkets.co.nz/locations`). *(Note: La Cigale is permanently closed — never list.)*

*(Optional Human Radar Layer: Scan `r/auckland` weekly for local word-of-mouth + monitor a dedicated `radar@aucklandia.com` inbox subscribed to MoveSpace, Waiheke Community Art Gallery, and Leigh Sawmill Café.)*

---

## PART 3: HARD EXCLUSIONS & CONTENT GUARDRAILS

Auto-discard any scraped event (in **both** `events` and `bookAhead`) matching these criteria **before scoring** (enforced both in the curation prompt and deterministically via `checkHardExclusions()` in `scripts/curate.mjs`):

### 1. Logistics & Spam Exclusions
* **Wrong location / online-only:** Must be physically in Auckland / wider Tāmaki Makaurau (or immediate day-trip proximity like Waiheke, Helensville, Matakana, Leigh). No remote-only webinars (unless tied to an in-person Auckland watch party).
* **Corporate & sales pitches:** No property investment seminars, crypto shills, MLM/B2B lead-gen networking breakfasts, or generic corporate conferences.
* **Generic fillers & family/kids shows:** No routine pub quizzes, generic karaoke, family-oriented spectaculars, kids/children's shows, school holiday camps, pantomimes, or generic club theme nights (*"2000s Pop Appreciation Party"*).
* **Generic mainstream touring:** No tribute bands, mainstream country touring acts, or corporate symphony pop crossovers.
* **Sold-out events:** Verify ticket availability before featuring.

### 2. Strict Genre & Content Blocklist (Zero Exceptions — Calendar & Book Ahead)
Automatically reject any show whose tags, title, synopsis, or content warnings match:
* **No Dance (Completely):** `dance`, `dance theater`, `dance theatre`, `contemporary dance`, `ballet`, `choreography`, `dance-led`, `ballroom`, `tango`, `flamenco`, `salsa`, `tap dance`, `physical theatre`. *(Only spare electronic/indie music terms like `dance-punk` or `dancefloor`.)*
* **No Circus or Cirque du Soleil:** `circus`, `cirque`, `cirque du soleil`, `aerial`, `acrobatics`, `trapeze`, `spiegeltent`.
* **No Cabaret / Burlesque / Variety:** `cabaret`, `burlesque`, `boylesque`, `vaudeville`, `circus cabaret`, `variety cabaret`, `drag cabaret`, `late-night cabaret`.
* **No Musicals:** `musical`, `musicals`, `musical theatre`, `musical theater`, `jukebox musical`, `broadway musical`, `west end musical`, `pantomime`.
* **No Risqué / Nude / Shock-Value Content:** `nudity`, `full frontal`, `partial nudity`, `nude`, `risqué`, `raunchy`, `erotic`, `sexual content`, `kink`, `fetish`, `strip`, `explicit adult cabaret`.

> **CRITICAL TECHNICAL RULE — Liquor License vs. Content Rating:**  
> Do **NOT** auto-reject events simply for carrying an `R18` ticket tag. Most Auckland live music venues (Powerstation, Tuning Fork, Double Whammy, Neck of the Woods) tag gigs `R18` solely for liquor licensing. Only reject `R18` events if the **description or content advisory** triggers the dance, circus/cirque, cabaret, musical, or risqué/nudity keywords above.

---

## PART 4: SCORING RUBRIC & SIGNATURE BOOSTS

### 1. Base 10-Point "Aucklandia Score" (0–2 Points Each)
Candidates scoring **7+** are strong picks; **5–6** are backups for quiet days; **<5** are dropped.

| Criterion | 0 Points | 1 Point | 2 Points |
| :--- | :--- | :--- | :--- |
| **1. Local & Indie Spirit** | Major corporate chain or commercial promo | Established local institution (Town Hall, AAG) | Artist-run, community-led, indie promoter, or DIY space |
| **2. Discovery Factor** | Already plastered on billboards | Known venue, fresh lineup or season | *"Oh cool, I didn't know that existed!"* energy |
| **3. Active / Social Hook** | Passive ongoing display with no specific date | Standard screening, talk, or daytime market | Opening night, live gig, hands-on workshop, Q&A, or one-off pop-up |
| **4. Accessibility / Value** | $80+ / VIP-heavy pricing | $30–$75 standard ticket | Free, koha, or under $30 |
| **5. Cultural Contrast / Quirk** | Generic format | Solid niche appeal (jazz, ceramics, tech) | Hyper-specific, memorable hook (35mm marathon, alleyway gig, gear repair + record fair) |

### 2. Automatic Bonus Modifiers (Stackable)
* **+2 "Signature Obsession" Auto-Boost (Synth & Projection Mapping):**  
  Automatically add **+2** and prioritise any event matching:
  * **Synth Culture (Pop to Experimental):** `synth`, `synthesizer`, `synth-pop`, `synthpop`, `modular`, `Eurorack`, `darkwave`, `coldwave`, `minimal synth`, `electro`, `analogue synth`, `Moog`, `drum machine`, `Korg`, `ModFest`, `hardware live set`.
  * **Projection Mapping & Audio-Visual Art:** `projection mapping`, `mapped visuals`, `360 dome`, `full-dome`, `planetarium`, `VJ`, `video feedback`, `live visuals`, `audiovisual`, `AV set`, `light installation`, `interactive light`, `generative visuals`, `laser installation`.
* **+2 "Weird & Smart Festival Gem" Boost:**  
  Apply when mining large programmes (AAF, Writers Fest, NZIFF, Fringe, Auckland Live, Q, Basement) for:
  * **Film (NZIFF):** 4K/35mm cult restorations, music docs, niche-obsession docs, Kiwi indie horror-comedy, director Q&As, midnight/cult strands.
  * **Theatre / Fringe / AAF:** Sci-fi/absurdist premises, immersive/audience-game formats, live-scored cinema, sound installations, clever solo comedy.
  * **Writers Festival:** Weird history, tech/AI/science, investigative journalism, musicians/filmmakers in conversation, late-night debates, free sessions.
  * **International Indie Touring:** Acclaimed international indie, synth, post-punk, jazz, electronic, folk, or cult legacy artists playing Town Hall, Civic, Powerstation, or Tuning Fork.

---

## PART 5: WEEKLY ISSUE BALANCE MANDATE

Every 7-day update (targeting **10–14+ featured events** across all 7 days) must satisfy these quotas (audited live by `auditWeeklyMix()` in `scripts/curate.mjs`):
* **Music / Nightlife:** At least **2 picks** (including at least **1 underground, experimental, synth, jazz, or DIY gig**).
* **Art / Design / Exhibitions:** At least **1–2 picks** (prioritise openings, late nights, or artist-run spaces).
* **Talk / Tech / Maker / Ideas:** At least **1 pick** (Luma, NZ Tech Events, Hackland, CreativeMornings, gallery kōrero, or Writers Fest).
* **Hands-On Craft / Workshop / Market:** At least **1 pick** (Studio One, DEPOT, Te Tuhi, Corban Estate, or a neighbourhood market).
* **Indie Film / Full-Dome / Weird Wildcard:** At least **1 pick** (Hollywood Avondale, Academy, AFS, NZIFF, Stardome, or offbeat community gathering).
* **Geographic Spread Rule:** Maximum **50% CBD / K’ Road / Ponsonby**. At least **3 picks per issue** must cover suburban or edge-of-Auckland areas (e.g., Epsom, Morningside, Avondale, Grey Lynn, Western Springs, Devonport, Pakuranga, Henderson, Titirangi, Hobsonville, Waiheke, Helensville).
* **Festival Cap Rule:** During major festivals (March AAF, May Writers Fest, Jul/Aug NZIFF, Sep Fringe), cap any single festival at **2–3 standout highlights per issue** so it never drowns out grassroots listings.
* **Events-Only Bars Rule (from 2026-12-28):** Keep the calendar focused on **events**. Do **not** add routine bars, pubs, breweries, or taprooms unless they are hosting a specific dated event (gig, DJ, live music, vinyl night, launch, pop-up, tasting, talk, etc.). Always Good bars stay permanently in the Always Good section.
* **Quarterly Walk Cooldown (from 2026-12-28):** Do **not** add the same walk to the calendar more than **once per quarter (90 days)** — tracked deterministically via `walk-history.json` in `scripts/curate.mjs`.
* **Early-Warning Slot (`Book ahead:`):** Include **1–2 standout picks** happening 2–4 weeks out that are likely to sell out (e.g., international indie/synth touring shows or one-off NZIFF Presents screenings).

---

## PART 6: TONE OF VOICE GUIDE (SUMMARY)

Full guide and live auto-rotating buzzword bank live in [`TONE_OF_VOICE.md`](TONE_OF_VOICE.md) and [`buzzbank.json`](buzzbank.json):
* **Recipe:** 60% NYT/New Yorker brisk curation + 25% laid-back Auckland warmth + 15% light English/*McSweeney’s* wit.
* **70/30 Rule:** ~70% crisp, warm recommendation and ~30% light humour; never snarky, smug, or permission-giving.
* **Zero brochure filler** (*"step up a gear"*, *"weekend momentum builds"*, *"unmissable"*, exclamation-mark spam).
* **One Deadpan Buzzword Rule:** Exactly **1** unused term from `buzzbank.json` per issue, zero quotes/italics/winking, never reusing retired terms.
* **Standard Roundup Output Format (`articles[0]`):**
  * **Headline:** `This week in Tāmaki Makaurau: [Date Range]`
  * **Standfirst:** 1–2 sentences ending with `Good things happen when you go outside.`
  * **Day-by-Day Bullets (7):** `**[Day Date] — [2–5 word vibe hook]:** [1–2 crisp sentences naming event, venue, suburb, and key detail.]`
  * **Optional Early-Warning Line:** `**Book ahead:** [1–2 high-demand picks 2–4 weeks out.]`
  * **Closing Sign-off:** `*Good things happen when you go outside.*`

---

## PART 7: PRE-PUBLISH QA CHECKLIST

Before finalising any update, verify all nine checks:
- [ ] **Dates, venues & ticket status verified** (no sold-out, cancelled, or wrong-city events).
- [ ] **Zero blocked content** (no dance/ballet, no cabaret/burlesque/circus, no risqué/nudity, no corporate pitches, no tribute bands or generic theme parties; `R18` liquor-license gigs allowed).
- [ ] **Synth & projection mapping checked** (did we surface any available synth or projection/full-dome/AV listings this week?).
- [ ] **Weekly mix quotas met** (music + art + tech/talk + craft/market + film/full-dome/wildcard; festival cap ≤3; ≥3 non-CBD suburban picks; ≤50% central).
- [ ] **Zero brochure transitions** (*"momentum builds"*, *"as Thursday arrives"*, etc.) and **zero exclamation-mark spam**.
- [ ] **Warm, peer-to-peer tone** (no smug "too knowing" jokes, no giving readers "permission" to relax).
- [ ] **70/30 humour balance** (not every single day forces a punchline).
- [ ] **Exactly ONE deadpan buzzword** used naturally from `buzzbank.json` with zero quotes, italics, or explanation.
- [ ] **NZ English spelling** used throughout, opening and closing with **`Good things happen when you go outside.`**

---

## PART 8: GA4 ANALYTICS & INTEGRITY-FIRST GROWTH

### 1. Access & Safety Rules
* **Read-Only Access:** Query GA4 via the MCP server in **read-only mode** only. Never alter GA4 property settings, tags, or goals without explicit human approval.
* **Monthly Review Cadence:** Run an automated analytics review **once a month** (not daily—avoid knee-jerk reactions to single-week noise) and output a concise **Growth & UX Proposal** for human sign-off before changing site code or curation weights.

### 2. North-Star Metrics (What Success Actually Looks Like)
Prioritise these metrics over raw pageviews or session duration:
1. **`outbound_event_click` Rate:** Percentage of visitors clicking through to venue pages or ticket links (broken down by `event_category` and `event_suburb`).
2. **`newsletter_signup` Rate:** Growth in direct, algorithm-proof subscribers.
3. **Returning Users (28-Day):** Proof that *Aucklandia* is becoming a trusted local habit.
4. **Mobile Engagement & Drop-Off:** Identifying layout, speed, or navigation friction on phones.

### 3. The "Taste Firewall" (Strict Growth Guardrails)
When proposing improvements based on GA4 data, Antigravity **MUST obey** these boundaries:

* **ALLOWED (Packaging, UX & Discovery):**
  * Propose site speed, mobile layout, calendar filtering, or internal-linking improvements where GA4 shows drop-off.
  * Identify optimal publish days/times based on peak Auckland visitor traffic.
  * Surface **underserved niches** (e.g., *"Suburban workshops and 35mm screenings had 2x average outbound clicks this month—expand discovery in these areas"*).
  * Suggest cleaner, clearer page titles/meta descriptions that remain 100% compliant with `Part 6: Tone of Voice`.
* **FORBIDDEN (Integrity Violations):**
  * **Never** recommend dropping low-volume underground, experimental, synth, or artist-run listings simply because mainstream markets or big venues got more clicks. *(Broad picks are the front door; underground picks are the soul.)*
  * **Never** override the **Part 3 Hard Exclusions** (no dance, cabaret, risqué content, tribute bands, or corporate pitches—regardless of search volume).
  * **Never** propose clickbait headlines, generic SEO listicles (*"25 Best Things to Do in Auckland"*), aggressive pop-ups, or intrusive newsletter gates.
  * **Never** let GA4 alter the **Weekly Issue Balance Mandate (Part 5)** without explicit human approval.

### 4. Monthly Analytics Prompt Template (Run Inside Antigravity)
> *"Query the last 30 days of GA4 data for aucklandia.com via MCP. Summarise: (1) top 5 pages and outbound event clicks by category/suburb, (2) returning visitor trend and newsletter signups, (3) any mobile pages with abnormally high bounce/drop-off, and (4) 3 concrete UX, timing, or discovery-source improvements that strictly respect the Part 8 Taste Firewall."*

