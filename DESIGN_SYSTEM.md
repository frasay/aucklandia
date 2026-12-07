# aucklandia.com — Design System & AI Coding Spec (v4 Agency Synthesis)

> Single source of truth for design, voice, iconography, layout, and curation guardrails on **aucklandia.com**. Synced with `/Style guides/aucklandia/aucklandia-ai-vibe-coding-spec.md` on Google Drive.

## Brand & Tone Contract
- **Wordmark & favicon:** Strictly lowercase modern non-serif `Plus Jakarta Sans` 800 `aucklandia.` + Pōhutukawa Rust dot (`#C8461B` Daylight / `#FF7857` After-Hours). The **right side of the hero** features **04 Rangitoto & Clouds** on its own (no `a.` box on the page); the `a.` + rust dot tile is reserved for the browser tab favicon (`assets/favicon.svg`) only.
- **Official 8-Piece Auckland Fine-Line Suite (`assets/illustrations/`, `160×110`, `1.35px` stroke):** `03-snapper.svg`, `04-rangitoto-clouds.svg`, `05-west-coast-surf.svg`, `08-crl-train.svg`, `11-pohutukawa.svg`, `15-maungawhau-contours.svg`, `16-harbour-bridge.svg`, `18-waitakere-track.svg` (displayed together in the calm motif strip above the footer; generic leaf drawings retired).
- **Brand line:** *Good things happen when you go outside.*
- **Curved pill buttons:** Use Kauri Dark Green (`#145239` Daylight / `#F5B44B` After-Hours) for active calendar toggles & filter pills and Pōhutukawa Rust (`#B53810` Daylight / `#FF7857` After-Hours) for edition & topic pills — never black pill fills.
- **Voice:** UK Gov Content Team plain English + natural te reo Māori (*Tāmaki Makaurau*, *maunga*, *moana*, *kai*, *kōrero*, *ngā toi*, *pōhutukawa*). Warm and grounded — never say it's "friendly", zero hype.
- **Hard bans:** Zero demographic/age/race mentions, zero Sky Tower clichés, zero italic headings (`font-style: normal !important`), zero `4px` coloured left/top bars on cards, zero Cinema section or sister-site links.

## Visual, Iconography & Scroll Contract
- **Daylight (Default — Faint Kōwhai Cream):** Canvas `#F8F4DF`, warm cream-cotton surface `#FDFCF6`, weekend wash `#EFE9C8`, hairline `#DBD4B4`, frosted pill dock `rgba(253,252,246,0.80)` with `blur(18px)`, inks `#141614` / `#2F342F` / `#505650`, Kauri primary `#145239`, Pōhutukawa Rust pill `#B53810`.
- **After-Hours (Deep Waitematā Navy):** Canvas `#0D1B2E`, midnight navy surface `#142640`, weekend navy wash `#1B3152`, steel-navy hairline `#2A4469`, frosted dark navy dock `rgba(20,38,64,0.82)`, alabaster `#F7F4EC`, Sodium Amber `#F5B44B`, rust-coral `#FF7857`.
- **8 Pillar Palette & Bespoke 24×24 `1.7px` Line Icons:** Music (`#B53810`/`#FF8566`, vinyl), Art (`#08709E`/`#8BB4FF`, frame), Talks (`#8A5A00`/`#F5B44B`, mic), Film (`#9E2144`/`#FF84A5`, film frame), Sport (`#444C54`/`#56DFCF`, ball), Bars & kai (`#703468`/`#58DF9D`, glass), Markets & pop-ups (`#0F6B5B`/`#C4A1FF`, market stall awning), Walks (`#3B5E1A`/`#A9DF5E`, maunga).
- **Layout:** Compressing frosted sticky header (`66px` → `56px`), sticky floating frosted filter pill bar, single expanded 7-day **oversized Swiss column calendar** (`06`–`12` bold tabular numerals, `1px` vertical dividers, `This week (dates)` / `Next week (dates)` auto-rolling in `Pacific/Auckland`, calendar view only — no Cards toggle), horizontal scroll-snap Book Ahead strip, Always Good section (**exactly 9 curated cards** rotated fortnightly from `anytimePool` across `Bars & pubs`, `Markets`, `Art galleries`, `Walks & maunga`), single auto-updated Weekly Roundup feature card (`assets/harbour.svg`), and FormGate Tip-Off (`fg_aucklandia_com_934b101d`).
- **Scroll Choreography:** Smooth `IntersectionObserver` section glides, `42ms` staggered column reveals, gentle `rAF` parallax on hero Rangitoto & Clouds SVG, circular View-Transition theme switch — strictly respecting `prefers-reduced-motion: reduce`.

## Locked-In Curation Sources (Mon 4pm & Thu 7:30am NZT)
- **Music & Film:** The Hollywood Avondale, The Powerstation, Goblin (134 Ponsonby Rd), Academy Cinemas ($5 Wed), UnderTheRadar, 95bFM, Whammy / Double Whammy, BIG FAN.
- **Art:** Objectspace, Gow Langsford Gallery (CBD & Onehunga), Auckland Art Gallery Toi o Tāmaki, Artspace Aotearoa, Te Uru, Gus Fisher Gallery.
- **Talks & Sport:** Auckland Live (Town Hall, Civic, Aotea Centre, Bruce Mason), Auckland FC, One NZ Warriors, Go Media Stadium, Eden Park, Spark Arena.
- **Markets & Pop-Ups:** Central Flea Market (170 Balmoral Rd), Clevedon Village Farmers Market (Sundays), Waiheke Ostend Saturday Market (Saturdays), plus seasonal waterfront pop-ups.
- **Fortnightly 9-Card Always Good Pool (`anytimePool` → 3 bars, 2 markets, 2 galleries, 2 walks):** Urbanaut Brewing Co. (Kingsland & Burgernaut Fort St), Galbraith's Alehouse, Northcote Tavern, Hallertau Brewery & Biergarten (Riverhead & Clevedon), Sunset Bar, Queens Rooftop & Wineshop, regular weekend markets, free art galleries, and regional maunga/coastal walks.
