# AI Vibe-Coding Design System Prompt — aucklandia.com

> Drop this file into your repository root as `DESIGN_SYSTEM.md` (or paste into your AI coding assistant) when building or iterating on **aucklandia.com** in Astro, Next.js, Vite, or vanilla HTML/CSS/JS.

---

## Role & Aesthetic Mandate

You are building **aucklandia.com** — an insider cultural journal and sharp city guide to Auckland / Tāmaki Makaurau for cool 20–40s (food, bars, live music, movies, things to see, and cultural musings).

**Visual North Star:** **Dual-Mode "Concrete & K' Rd" Synthesis** (sister brand to `guyfraser.com`):
- **Daylight Auckland Mode (Default):** Tactile uncoated concrete & driftwood paper (`#F2EFE7`), crisp card stock (`#FCFBF8`), black-sand ink (`#151816`), **Subtropical Kauri Green** (`#1D5E43`), **Persimmon Riso Stamp** (`#D95326`), **Vinyl Ochre** (`#C7841E`), and **Riso Cobalt** (`#1D49B8`).
- **After-Hours Auckland Mode (`[data-theme="afterhours"]`):** Volcanic basalt night (`#101216`), midnight club slate (`#181C23`), poster bone (`#F4F1E8`), **Sodium-Lamp Amber** (`#F2A93B`), **Tangerine Gig Signal** (`#F25C3B`), and **Civic Mint Live Radar** (`#38D39F`).

---

## Non-Negotiable Architecture Rules

1. **Import `aucklandia.tokens.css`** and use semantic `--ak-*` variables exclusively.
2. **Sister-Brand 12-Col Swiss Grid Spine:** `max-width: 1440px`, crisp `1px solid var(--ak-border-hairline)` rules, sharp editorial corners (`2px–4px` max), tabular uppercase `JetBrains Mono` suburb/category/price stamps (`K' RD`, `PONSONBY`, `GREY LYNN`, `MORNINGSIDE`, `$$`).
3. **Typography Separation:**
   - **Masthead & Guide Headlines:** `Plus Jakarta Sans` (crisp geometric-editorial sans, bold `700`, tight `-0.03em` tracking; main masthead wordmark is all-lowercase **`aucklandia`** with persimmon dot).
   - **Cultural Musings & Essays:** `Newsreader` or `Baskerville` (`18px` body, `62ch` measure, italic pull-quotes).
   - **UI & Venue Copy:** `Inter`.
   - **Stamps & Radar:** `JetBrains Mono`.
4. **Functional Day ↔ After-Hours Switch:** Toggling the masthead mode switch uses `document.startViewTransition()` AND dynamically surfaces time-appropriate picks (coffee, walks, galleries & vinyl crates in Daylight ↔ wine bars, Whammy gigs, late-night dumplings & midnight 35mm cinema in After-Hours).
5. **Tactile Indie-Press Interactions:** Use crisp hard-offset print hover shadows (`3px 3px 0`) on guide cards, fast client-side suburb/category filtering, and native `<dialog closedby="any">` Venue Quick-View drawers (The Verdict, Order This, Suburb/Hours, Vibe Stamps).
6. **Voice:** Magazine/collective **"we"** for city-guide listings; clear author bylines (e.g., *By Guy Fraser*) on opinionated cultural musings. Specific, witty, non-snobby.

---

## Forbidden Anti-Patterns

- **ZERO Auckland tourist clichés:** No Sky Tower icons, no silver ferns, no "City of Sails" copy, no "hidden gem" / "culinary journey" listicle fluff.
- **NO TripAdvisor star ratings or cluttered sponsor banners.**
- **NO muddy blurred drop shadows or purple-on-dark AI gradients.**
