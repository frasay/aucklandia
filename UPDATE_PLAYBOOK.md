# Aucklandia — Twice-Weekly Curation & Update Playbook

## Recommended Twice-Weekly Schedule (`Pacific/Auckland`)

| Run | Day & Time (NZT) | Edition Focus | Why This Timing Works Best |
| --- | --- | --- | --- |
| **Update #1** | **Monday 4:00pm NZT** | **Midweek, Openings & Ticket Alerts** | The Denizen & hospitality outlets publish new bar/restaurant reviews early in the week; Academy Cinemas updates its weekly programme (including **$5 Wednesdays**); galleries open midweek previews; Auckland Live & stadiums drop early ticket alerts before they sell out. |
| **Update #2** | **Thursday 7:30am NZT** | **The Weekend Radar (Fri–Sun)** | Smart 20–40s lock in Friday/Saturday/Sunday plans on **Thursday** (group chats peak at Thursday lunch). UnderTheRadar, 95bFM, Eventfinda, Auckland FC / Warriors matchday notes, and weekend weather-fit scenic walks are finalized by Thursday morning. |

---

## Curated Source Matrix (All 7 Pillars)

1. **Music & Gigs:** `undertheradar.co.nz/utr/gigRegion/Auckland`, 95bFM Gig Guide, Whammy / Double Whammy, BIG FAN, Powerstation, Hollywood Avondale.
2. **Art & Exhibits:** Auckland Art Gallery Toi o Tāmaki (`aucklandartgallery.com`), Objectspace (`objectspace.org.nz`), Artspace Aotearoa (`artspace-aotearoa.nz`), Te Uru, Gus Fisher Gallery, The Depot Devonport.
3. **Talks, Comedy & Visiting Podcasters:** Auckland Live (`aucklandlive.co.nz`), Auckland Town Hall, The Civic, Aotea Centre, Auckland Art Gallery lectures, Covert Theatre.
4. **Movies & Film:** Academy Cinemas (`academycinemas.co.nz`), The Hollywood Avondale (`hollywoodavondale.nz`), Auckland Film Society, Eventfinda Film.
5. **Sport & Big Games:** Auckland FC (`aucklandfc.co.nz`), One NZ Warriors (`warriors.kiwi`), Go Media Stadium (`aucklandstadiums.co.nz`), Eden Park (`edenpark.co.nz`), Spark Arena / BNZ Breakers, ASB Classic.
6. **Bars & Food Openings:** The Denizen (`thedenizen.co.nz/new-opening/`), local suburb gems (`K' Rd`, `Grey Lynn`, `Ponsonby`, `Kingsland`, `CBD`, `Morningside`).
7. **Scenic Walks & Local Pulse:** `r/auckland`, DOC Auckland tracks, Auckland Council paths, moon/tide/weather-timed dusk walks + FormGate reader tip-offs (`fg_aucklandia_com_934b101d`).

---

## Automated Update Workflow (5 Minutes End-to-End)

Every Monday at 4:00pm NZT and Thursday at 7:30am NZT (via a recurring Antigravity `/schedule` trigger):
1. **Harvest & Verify:** Research the next 14 days across the 7 pillars above + check reader tip-offs in FormGate Admin.
2. **Roll `content.js` Forward:** Set `calendarStart` to today's date (`YYYY-MM-DD`), prune past dates, add verified new `events` (1–3 crisp items per day), refresh `bookAhead` & `anytime` highlights, and update `updated`.
3. **Editorial Polish:** Write sharp, specific collective-"we" verdicts & "Order / Do This" insider tips (strictly zero Sky Tower / "hidden gem" clichés).
4. **Validate & Open PR:** Run `node --check content.js`, push to `update/aucklandia-YYYY-MM-DD`, and open a Pull Request on `frasay/aucklandia` for a quick 1-click review & merge (or auto-merge if preferred).
