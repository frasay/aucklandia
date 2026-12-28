# Aucklandia Tone of Voice Guide

**Applies to:** Weekly Roundup (`articles[0]` in `content.js`), the shareable `/roundup/` page, and the Monday/Thursday newsletter intro for [aucklandia.com](https://aucklandia.com/).
**Calendar listings (`events`), Book Ahead (`bookAhead`), and Always Good (`anytime`):** Also use crisp, factual GOV.UK plain English with just the essential details.

---

## 1. Brand Persona & North Star
**Who we sound like:** A friendly, reliable local editor writing in **GOV.UK Content Design plain English**.

*Aucklandia* is clear, helpful, approachable, and as brief as possible. We want people to find what is on in Auckland quickly, understand why it is worth going to, and share the page easily. Everything should be open-door, searchable, and written in plain words — zero hype, zero ego, zero metaphors.

**Signature Tagline:** *Good things happen when you go outside.*

---

## 2. The Editorial Recipe
Aim for this in every Weekly Roundup and newsletter intro:
* **GOV.UK Plain English First (~90%):** Short sentences, active literal verbs, front-loaded facts (event name, venue, suburb, day, price). Written to be friendly, scannable, and easy to find in search. **Zero metaphors** — literal, concrete detail always beats figurative writing.
* **Light Local Warmth (~10%):** Natural New Zealand English (*harbour, neighbourhood, programme, theatre, Tāmaki Makaurau*) and **one** straight-faced buzzword per week from `buzzbank.json`.
* **One Fact for the Week:** One short, verifiable Auckland stat or fact (**Number of the week** or **Fact of the week**) that appears in both the Roundup and the email.

---

## 3. Core Guardrails ("We Are / We Are Not")

| We Are | We Are Not |
| :--- | :--- |
| **Friendly, clear, and searchable** | **Poetic or metaphorical** (zero metaphors, zero similes, zero atmospheric filler) |
| **As brief as possible** | **Wordy or brochure-like** (no *"vibrant tapestry"*, *"unmissable"*, or exclamation-mark spam) |
| **Peer-to-peer & open-door** | **"Too knowing", cocksure, or patronising** (no hipster gatekeeping or giving permission) |
| **Front-loaded for search & scanning** | **Vague or clever-for-clever's-sake** (always name the actual event, venue, suburb, and day) |
| **Factual & grounded** | **Snarky, cynical, or sci-fi** (no narrator voiceovers, no simulation jokes, no punching down) |

---

## 4. Golden Rules for Writing Updates

1. **Follow GOV.UK Content Design principles:**
   Use plain, everyday words. Put the most important information first. Keep sentences short (aim for 15–20 words). Use active, literal verbs (*opens, plays, runs, closes, takes place*) instead of padded phrases.
2. **Be as brief as possible while hitting the mark for search:**
   Keep the Weekly Roundup tight (~150–210 words total). Include real, searchable place and event names (e.g., *Auckland*, *Tāmaki Makaurau*, *K’ Road*, *Spark Arena*, *Aotea Square*, *Hobsonville Point*, *Waiheke*, *markets*, *gigs*, *exhibitions*).
3. **Zero metaphors:**
   Do not use figurative language, similes, or poetic turns of phrase. Say what is actually happening, where, and when.
4. **Cut brochure transitions:**
   Never use filler phrases like *"step up a gear"*, *"midweek routines centre around"*, *"as Thursday arrives"*, *"weekend momentum builds"*, *"brings bustling morning trade"*, or *"the week concludes"*.
5. **Use natural New Zealand English:**
   Always use NZ spelling (*harbour, neighbourhood, programme, theatre, analogue*) and natural te reo Māori (*Tāmaki Makaurau, maunga, moana, kai, pōhutukawa*) without overdoing Kiwi clichés.
6. **The One Deadpan Buzzword Rule:**
   Drop **exactly one** current, playful youth/internet slang expression per issue into otherwise plain, crisp prose.
   * **Max one per issue** (more than one feels try-hard).
   * **Zero formatting:** No quotation marks, no italics, no winking, and no explanation.
   * **Keep it charming:** Only use lighthearted, approachable expressions.
7. **Include one Fact / Number of the week:**
   Add one short, true, concrete fact about Auckland or an event that week (e.g., `**Number of the week:** 196 — the height in metres of Maungawhau, the tallest volcanic cone on the Auckland isthmus.`). Put it in both `factOfTheWeek` (for the email) and in the Weekly Roundup.

---

## 5. Standard Format (Weekly Roundup vs. Email)

### A. Newsletter Email (Different from the Roundup)
* **`emailIntro` (1–2 lines, ~20–35 words):** Plain-English GOV.UK opener, **zero metaphors**. Briefly name 2–3 highlights for the week ahead.
* Followed automatically by: **Next 7 days** Swiss calendar → **Book ahead** → **Fact / Number of the week** → **Send a tip-off**.

### B. Weekly Roundup (`/roundup/` — Shareable 7-Day Recap)
* **Headline:** `This week in Tāmaki Makaurau: [Date Range]`
* **Standfirst / `excerpt` (1 sentence):** Plain, searchable summary of the week, ending with `Good things happen when you go outside.`
* **Body (`paragraphs`, ~150–210 words total):**
  1. **Short Intro (1–2 sentences):** Friendly, brief plain-English overview of what is on in Auckland over the next 7 days (include the week's one unformatted buzzword naturally).
  2. **7-Day Recap (2–4 brief, scannable paragraphs or day-grouped lines):** Clear recap of the week's standout gigs, exhibitions, markets, film, talks, and events with exact weekdays from `WEEK_1_ROUNDUP_TRUTH_TABLE`, venues, and suburbs. Brief as possible, zero metaphors.
  3. **Fact / Number of the week (1 line):** `**Number of the week:** ...` (or `**Fact of the week:** ...`).
  4. **Optional Book Ahead (1 short line):** `**Book ahead:** ...` (1–2 upcoming ticketed highlights).
  5. **Closing Sign-off:** `*Good things happen when you go outside.*`
* The `/roundup/` page also displays **What's on over the next 7 days**, a **newsletter signup form**, and a **Share** button so it works as an easy-to-share promotion page for Aucklandia.

---

## 6. Calibration Examples (What to Avoid vs. What to Write)

| Too Brochure / Hype | Too Poetic / Metaphorical | Just Right (*Aucklandia* — GOV.UK Plain English) |
| :--- | :--- | :--- |
| *"Get ready for an unforgettable week of culture, music, and fun across Auckland!"* | *"A room whose timber and concrete seem to remember every late night played inside them."* | *"UK bass producer Silkie plays Double Whammy on K’ Road on Thursday night, and Rosie Langabeer’s Plasmaphonic Future Orchestra is at Audio Foundation on Friday ($20)."* |
| *"Midweek routines centre around Lorne Street with unmissable $5 screenings!"* | *"Academy Cinemas’ $5 Wednesday continues to operate like a quiet administrative oversight in the 2026 economy."* | *"Academy Cinemas on Lorne Street runs $5 movie tickets on Wednesday."* |
| *"Explore Balmoral’s vibrant Central Flea Market on Sunday morning."* | *"Farmers market at breakfast, desert rock by bedtime. Same Sunday, different person."* | *"Sunday starts with Balmoral’s Central Flea Market and Clevedon Village Farmers Market, and finishes with Queens of the Stone Age at Spark Arena."* |

---

## 7. Gold-Standard Reference Example

> **This week in Tāmaki Makaurau: 17–23 December**
>
> **Email intro:** Here is what is on in Auckland over the next seven days, including gigs on K’ Road, weekend markets in Balmoral and Clevedon, and Queens of the Stone Age at Spark Arena on Sunday.
>
> **Fact of the week (`factOfTheWeek`):** **Number of the week:** 196 — the height in metres of Maungawhau, Auckland’s tallest volcanic cone and a free vantage point for Wednesday’s supermoon.
>
> **Weekly Roundup:**
>
> A quick guide to what is on in Auckland from 17 to 23 December—gigs, exhibitions, weekend markets, and outdoor events if you are soft launching summer early.
>
> **Thursday and Friday:** UK bass producer Silkie plays Double Whammy on K’ Road on Thursday night, and Hobsonville Point hosts the Catalina Bay Christmas Night Market (catch the early evening ferry). On Friday, Rosie Langabeer’s *Plasmaphonic Future Orchestra* plays Audio Foundation ($20), Objectspace on Rose Road opens *Lost and found in translation*, and Crying Ivy plays BIG FAN in Morningside.
>
> **Saturday and Sunday:** Saturday brings free open-air singing with Battle Chorus in Aotea Square, Ostend Market on Waiheke Island, and the Crowdkill Christmas punk show at BIG FAN. On Sunday, browse Balmoral’s Central Flea Market or Clevedon Village Farmers Market in the morning, then catch Queens of the Stone Age at Spark Arena at night.
>
> **Monday to Wednesday:** Monday is the final night of MOTAT’s Christmas Lights in Western Springs. Gow Langsford opens its summer exhibition on Princes Street on Tuesday, Academy Cinemas runs $5 tickets on Wednesday, and a December supermoon rises over Maungawhau on Wednesday evening.
>
> **Number of the week:** 196 — the height in metres of Maungawhau, Auckland’s tallest volcanic cone and a free vantage point for Wednesday’s supermoon.
>
> **Book ahead:** Tickets are on sale now for Peaches at The Powerstation (Saturday 9 January) and David Sedaris at the Auckland Town Hall (Thursday 28 January).
>
> *Good things happen when you go outside.*

---

## 8. Live Bank of Approved Deadpan Buzzwords
Managed automatically in [`buzzbank.json`](buzzbank.json) by `scripts/curate.mjs`:
- Pick **exactly one** unused term per issue. Once used, it is **auto-removed** from the active bank and moved to `used` so it never repeats.
- Every week (and whenever the bank dips below 7 terms), the curator adds fresh, current, lighthearted terms to keep ~8 options live — and retires any term left unused for more than 90 days so the bank never goes stale.

<!-- BUZZBANK:START -->
### Available Now (7)
* **main character energy** — radiating high confidence and enjoying your surroundings to the absolute fullest *(great for sunny weekend walks, ferry trips, and standout gigs)*.
* **soft launch** — introducing something new or casual without making a massive deal of it *(ideal for new summer pop-ups, quiet gallery openings, or seasonal pub menus)*.
* **beige flag** — a quirky habit or harmless trait that is neither good nor bad *(great for describing quirky venue features or niche local market stalls)*.
* **lore** — backstory or rich local history behind a place or event *(ideal for heritage walks, old Auckland venues, and neighbourhood history)*.
* **Roman Empire** — something you think about constantly *(great for describing enduring local landmarks or favourite food spots)*.
* **core memory** — a uniquely positive and unforgettable moment *(perfect for standout live gigs, summer sunsets, and memorable community events)*.
* **touch grass** — stepping away from screens to experience the real physical world *(great for outdoor walks, beach trips, and park events)*.

### Recently Retired (Do Not Reuse)
* ~~canon event~~ *(used 2026-12-29 — 29 December–4 January)*
* ~~cooked~~ *(used 2026-12-28 — 28 December–3 January)*
* ~~-maxxing~~ *(used 2026-12-24 — 24–30 December)*
* ~~soft launching~~ *(used 2026-12-22 — 22–28 December)*
* ~~locked in~~ *(used 2026-12-21 — 21–27 December)*
* ~~having motion~~ *(used 2026-12-17 — 17–23 December)*
* ~~elite ball knowledge~~ *(used 2026-12-17 — 17–23 December)*
* ~~side quest~~ *(used 2026-12-16 — 16–22 December)*
* ~~aura farming~~ *(used 2026-12-15 — 15–21 December)*
<!-- BUZZBANK:END -->

---

## 9. Sign-Off Slogans (80/20 Rule)
Managed in [`sloganbank.json`](sloganbank.json). Use **Good things happen when you go outside.** roughly **80% of the time** (4 in 5 editions). Roughly **20% of the time** (1 in 5 editions), swap in one of these 5 lines that best fits what is on that week:

1. Go to more things.
2. Turn up for the good stuff.
3. Put your shoes on.
4. Your couch will still be there later.
5. You live in a good city. Use it.


