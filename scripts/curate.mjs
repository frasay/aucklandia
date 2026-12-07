#!/usr/bin/env node
/**
 * aucklandia.com — Automated Twice-Weekly Curation Script (Node 22, zero dependencies)
 * Runs via GitHub Actions every Monday 4:00pm NZT & Thursday 7:30am NZT.
 *
 * Works 100% on the Google AI Studio FREE tier:
 *  - Fetches live HTML directly from Aucklandia's locked-in Auckland venues & guides
 *  - Calls Gemini 4 Hydrogen (with automatic fallback to Gemini 3.8 Flash / 3.5 Flash-Lite)
 *  - Uses Google Search grounding when available, gracefully falling back to live-fetched
 *    venue snapshots + JSON mode on free-tier API keys
 *  - Enforces strict validation guardrails before touching content.js
 *
 * Usage:
 *   GEMINI_API_KEY=... node scripts/curate.mjs
 *   node scripts/curate.mjs --validate-only
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const CONTENT_PATH = path.join(ROOT, 'content.js');
const INDEX_PATH = path.join(ROOT, 'index.html');
const PLAYBOOK_PATH = path.join(ROOT, 'UPDATE_PLAYBOOK.md');

const VALIDATE_ONLY = process.argv.includes('--validate-only');
const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite'
].filter((v, i, a) => v && a.indexOf(v) === i);

const LIVE_SOURCES = [
  { name: 'The Powerstation', url: 'https://www.powerstation.net.nz/', limit: 4500 },
  { name: 'The Hollywood Avondale', url: 'https://www.hollywoodavondale.nz/', limit: 4000 },
  { name: 'UnderTheRadar Auckland Gigs', url: 'https://www.undertheradar.co.nz/utr/gigRegion/Auckland', limit: 6000 },
  { name: 'Objectspace Exhibitions', url: 'https://www.objectspace.org.nz/exhibitions/', limit: 3500 },
  { name: 'Gow Langsford Gallery', url: 'https://gowlangsfordgallery.co.nz/', limit: 3000 },
  { name: 'Central Flea Market', url: 'https://www.centralflea.com/', limit: 3000 },
  { name: 'Academy Cinemas', url: 'https://www.academycinemas.co.nz/', limit: 3000 },
  { name: 'Auckland FC Home Season', url: 'https://www.aucklandstadiums.co.nz/event/auckland-fc-20262027-home-a-league-season', limit: 3000 },
  { name: 'Auckland Art Gallery Exhibitions', url: 'https://www.aucklandartgallery.com/visit/exhibitions', limit: 3500 }
];

function getNzDateInfo(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long'
  }).formatToParts(now);

  const y = Number(parts.find(p => p.type === 'year').value);
  const m = Number(parts.find(p => p.type === 'month').value);
  const d = Number(parts.find(p => p.type === 'day').value);
  const weekday = parts.find(p => p.type === 'weekday').value;

  const monShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monLong = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const pad = (n) => String(n).padStart(2, '0');
  const todayIso = `${y}-${pad(m)}-${pad(d)}`;
  const endDt = new Date(Date.UTC(y, m - 1, d + 13));
  const endIso = endDt.toISOString().slice(0, 10);
  const week1EndDt = new Date(Date.UTC(y, m - 1, d + 6));
  const week1EndDay = week1EndDt.getUTCDate();
  const week1EndMonLong = monLong[week1EndDt.getUTCMonth()];

  return {
    todayIso,
    endIso,
    weekday,
    edition: `${monLong[m - 1]} ${y}`,
    updatedShort: `${d} ${monShort[m - 1]} ${y}`,
    updatedLong: `${d} ${monLong[m - 1]} ${y}`,
    week1Label: m - 1 === week1EndDt.getUTCMonth()
      ? `${d}–${week1EndDay} ${monLong[m - 1]}`
      : `${d} ${monLong[m - 1]}–${week1EndDay} ${week1EndMonLong}`
  };
}

function loadExistingContent() {
  const code = fs.readFileSync(CONTENT_PATH, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  if (!sandbox.window.AUCKLANDIA) {
    throw new Error('Failed to load window.AUCKLANDIA from content.js');
  }
  return sandbox.window.AUCKLANDIA;
}

function stripHtmlToText(html, maxLen) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function fetchLiveAucklandSources() {
  const results = await Promise.all(LIVE_SOURCES.map(async (src) => {
    try {
      const res = await fetch(src.url, {
        signal: AbortSignal.timeout(9000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; aucklandia-curator/1.0; +https://aucklandia.com)'
        }
      });
      if (!res.ok) {
        console.log(`Source skip (${res.status}): ${src.name}`);
        return null;
      }
      const html = await res.text();
      const text = stripHtmlToText(html, src.limit);
      if (text.length < 100) return null;
      console.log(`Source fetched (${text.length} chars): ${src.name}`);
      return `### ${src.name} (${src.url})\n${text}`;
    } catch (err) {
      console.log(`Source unreachable (${err.name || 'err'}): ${src.name}`);
      return null;
    }
  }));
  return results.filter(Boolean).join('\n\n');
}

const BANNED_PATTERNS = [
  /\bsky\s+tower\b/i,
  /\bfriendly\b/i,
  /\bgen[\s-]?[xyz]\b/i,
  /\bmillennials?\b/i,
  /\bboomers?\b/i,
  /\b35[\s–-]+55\b/i,
  /\bmiddle[\s-]?aged\b/i,
  /\bhidden\s+gem\b/i
];

function validatePayload(data, expectedStart, expectedEnd, requiredCatKeys) {
  const errors = [];
  if (!data || typeof data !== 'object') throw new Error('Payload is not an object');

  if (data.calendarStart !== expectedStart) {
    errors.push(`calendarStart is "${data.calendarStart}", expected "${expectedStart}"`);
  }
  if (data.calendarDays !== 14) {
    errors.push(`calendarDays must be 14 (got ${data.calendarDays})`);
  }

  const catKeys = Object.keys(data.categories || {});
  for (const k of requiredCatKeys) {
    if (!catKeys.includes(k)) errors.push(`Missing required category "${k}"`);
  }

  if (!Array.isArray(data.events) || data.events.length < 18) {
    errors.push(`events must have at least 18 listings across 14 days (got ${data.events?.length ?? 0})`);
  } else {
    const seenIds = new Set();
    for (const ev of data.events) {
      if (!ev.id || seenIds.has(ev.id)) errors.push(`Missing or duplicate event id: ${ev.id}`);
      seenIds.add(ev.id);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.date || '')) {
        errors.push(`Invalid date format on ${ev.id}: ${ev.date}`);
      } else if (ev.date < expectedStart || ev.date > expectedEnd) {
        errors.push(`Event ${ev.id} date ${ev.date} outside ${expectedStart}..${expectedEnd}`);
      }
      if (!requiredCatKeys.includes(ev.category)) {
        errors.push(`Invalid category "${ev.category}" on ${ev.id}`);
      }
      for (const field of ['time', 'title', 'venue', 'suburb', 'price', 'blurb', 'verdict', 'tip', 'source', 'url']) {
        if (typeof ev[field] !== 'string' || !ev[field].trim()) {
          errors.push(`Event ${ev.id} missing non-empty string field "${field}"`);
        }
      }
      if (ev.url && !/^https?:\/\//.test(ev.url)) {
        errors.push(`Event ${ev.id} has non-http(s) url: ${ev.url}`);
      }
    }
  }

  if (!Array.isArray(data.bookAhead) || data.bookAhead.length < 4) {
    errors.push(`bookAhead must have at least 4 upcoming items (got ${data.bookAhead?.length ?? 0})`);
  }
  if (!Array.isArray(data.anytime) || data.anytime.length !== 9) {
    errors.push(`anytime (Always good) must contain exactly 9 cards (got ${data.anytime?.length ?? 0})`);
  }
  if (!Array.isArray(data.articles) || data.articles.length !== 1) {
    errors.push(`articles must contain exactly 1 weekly roundup post (got ${data.articles?.length ?? 0})`);
  } else {
    const art = data.articles[0];
    if (art.image !== 'assets/harbour.svg') {
      errors.push(`articles[0].image must be "assets/harbour.svg" (got "${art.image}")`);
    }
    if (!Array.isArray(art.paragraphs) || art.paragraphs.length < 4) {
      errors.push('articles[0].paragraphs must have at least 4 paragraphs');
    }
  }

  const serialized = JSON.stringify(data);
  for (const re of BANNED_PATTERNS) {
    if (re.test(serialized)) {
      errors.push(`Banned copy matched pattern ${re}`);
    }
  }

  if (errors.length) {
    throw new Error(`Validation failed:\n - ${errors.join('\n - ')}`);
  }
}

/* Deterministic fortnightly 9-card selector (3 bars, 2 markets, 2 art galleries, 2 walks)
   anchored at 2026-12-07 so each 14-day window smoothly rotates the Always Good pool. */
function selectFortnightlyAnytime(pool, todayIso) {
  const anchorMs = Date.UTC(2026, 11, 7); // 2026-12-07
  const [y, m, d] = todayIso.split('-').map(Number);
  const todayMs = Date.UTC(y, m - 1, d);
  const diffDays = Math.max(0, Math.floor((todayMs - anchorMs) / 86400000));
  const fortnightIdx = Math.floor(diffDays / 14);

  const pickFromGroup = (group, count) => {
    const items = pool.filter(it => it.group === group);
    if (items.length <= count) return items.slice();
    const start = (fortnightIdx * count) % items.length;
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push(items[(start + i) % items.length]);
    }
    return out;
  };

  return [
    ...pickFromGroup('bars', 3),
    ...pickFromGroup('markets', 2),
    ...pickFromGroup('art', 2),
    ...pickFromGroup('walks', 2)
  ].slice(0, 9);
}

function extractJsonObject(text) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const raw = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Model response did not contain a JSON object');
  }
  return JSON.parse(raw.slice(firstBrace, lastBrace + 1));
}

async function requestGemini({ model, prompt, useSearch }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set.');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 16384
    }
  };
  if (useSearch) {
    body.tools = [{ google_search: {} }];
  } else {
    body.generationConfig.responseMimeType = 'application/json';
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90000)
  });

  if (!res.ok) {
    const errText = await res.text();
    const err = new Error(`Gemini (${model}, search=${useSearch}) HTTP ${res.status}: ${errText.slice(0, 400)}`);
    err.status = res.status;
    throw err;
  }

  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const text = parts.map(p => p.text || '').join('\n');
  if (!text.trim()) {
    throw new Error(`Empty response from ${model}: ${JSON.stringify(json).slice(0, 400)}`);
  }
  return text;
}

async function callGeminiWithFallback(prompt) {
  const attempts = [];
  const preferSearch = process.env.ENABLE_SEARCH_GROUNDING === 'true';

  for (const model of MODEL_CANDIDATES) {
    const modes = preferSearch ? [true, false] : [false];
    for (const useSearch of modes) {
      try {
        console.log(`Calling Gemini model=${model} search=${useSearch}...`);
        return await requestGemini({ model, prompt, useSearch });
      } catch (err) {
        console.log(`Attempt failed: ${err.message}`);
        attempts.push(err.message);
      }
    }
  }
  throw new Error(`All Gemini attempts failed:\n${attempts.join('\n')}`);
}

function buildPrompt(existing, playbook, nz, liveSnapshot) {
  const keptEvents = (existing.events || []).filter(e => e.date >= nz.todayIso && e.date <= nz.endIso);
  const editionFocus = nz.weekday === 'Thursday'
    ? 'Thursday 7:30am NZT — Weekend Radar (confirm Fri–Sun gigs, markets, matchdays, pop-ups & walks)'
    : 'Monday 4:00pm NZT — Midweek, Openings & Ticket Alerts (new midweek shows, galleries, Academy $5 Wed, upcoming weekend markets & early bookings)';

  return `You are the editor of aucklandia.com, an independent weekly guide to Tāmaki Makaurau (Auckland, New Zealand).
Produce the refreshed 14-day schedule using ONLY verified facts from CURRENT_UPCOMING_EVENTS, LIVE_AUCKLAND_SOURCE_SNAPSHOTS below, and verified recurring Auckland institutions:
- Today (Pacific/Auckland): ${nz.weekday}, ${nz.updatedLong} (${nz.todayIso})
- Rolling 14-day window: ${nz.todayIso} through ${nz.endIso}
- Run focus: ${editionFocus}

STRICT EDITORIAL & TECHNICAL CONTRACT (follow UPDATE_PLAYBOOK.md below):
${playbook}

ADDITIONAL HARD RULES:
1. Output ONLY a single valid JSON object (no prose before or after) with keys:
   "events", "bookAhead", "articles"
2. Every item in "events" MUST have:
   - "id" (unique kebab-case string)
   - "date" ("YYYY-MM-DD" strictly between "${nz.todayIso}" and "${nz.endIso}")
   - "time", "category" (one of: music, art, talks, film, sport, food, markets, walks)
   - "title", "venue", "suburb", "price", "blurb", "verdict", "tip", "stamps" (array of 3 short strings), "source", "url" (real https:// URL)
3. Preserve all valid, still-upcoming events from CURRENT_UPCOMING_EVENTS below (do NOT invent fake concerts or fake dates), prune expired dates (< ${nz.todayIso}), and add newly verified events found in LIVE_AUCKLAND_SOURCE_SNAPSHOTS below (target 26–42 quality listings across all 14 days and all 8 categories).
4. Always include these verified recurring Auckland listings on their matching days inside ${nz.todayIso}..${nz.endIso}:
   - Clevedon Village Farmers Market (every Sunday 8:00am–1:00pm, Clevedon A&P Showgrounds, 107 Monument Rd, https://www.clevedonfarmersmarket.co.nz/)
   - Waiheke Ostend Saturday Market (every Saturday 8:00am–1:00pm, 76 Ostend Rd, Waiheke Island, https://www.waihekeostendmarket.co.nz/)
   - Central Flea Market (170 Balmoral Rd, only on dates explicitly listed in the Central Flea snapshot below)
   - Academy Cinemas $5 Wednesday (every Wednesday, 44 Lorne St, https://www.academycinemas.co.nz/)
   - Scenic Auckland walks (Mercer Bay Loop, Rangitoto Summit, Te Henga Walkway, Maungauika/North Head) and locked-in pubs (Urbanaut Brewing Co., Galbraith's Alehouse, Northcote Tavern, Hallertau Riverhead/Clevedon) if any weekend day needs balance.
5. "bookAhead": 5 curated upcoming highlights AFTER ${nz.endIso} (preserve valid future items from CURRENT_BOOK_AHEAD and add any newly announced shows from the live snapshots).
6. "articles": EXACTLY ONE weekly roundup object covering "${nz.week1Label}":
   - slug: "this-week-in-tamaki-makaurau-${nz.todayIso}"
   - title: "This week in Tāmaki Makaurau: ${nz.week1Label}"
   - category: "Weekly roundup", minutes: 3, author: "aucklandia", date: "${nz.updatedLong}", label: "Weekly roundup"
   - image: "assets/harbour.svg"
   - imageAlt: "Graphic illustration of Rangitoto silhouette, volcanic maunga contours, and a warm orange sun over the Waitematā."
   - visual: "harbour"
   - excerpt: 1–2 plain sentences ending with "Good things happen when you go outside."
   - paragraphs: 5–6 concise GOV.UK-plain-English paragraphs highlighting this week's real calendar picks, with light natural te reo Māori, NEVER using the word "friendly", NEVER mentioning demographics/ages/races, NEVER mentioning "Sky Tower" or "hidden gem", and starting the final paragraph with "Good things happen when you go outside."

CURRENT_UPCOMING_EVENTS (${keptEvents.length} valid items inside ${nz.todayIso}..${nz.endIso}):
${JSON.stringify(keptEvents, null, 2)}

CURRENT_BOOK_AHEAD:
${JSON.stringify(existing.bookAhead || [], null, 2)}

LIVE_AUCKLAND_SOURCE_SNAPSHOTS (fetched right now):
${liveSnapshot || '(No live snapshots returned — preserve existing verified events and verified recurring schedules.)'}
`;
}

function writeContentJs(data, nz) {
  const header = `/* AUCKLANDIA CONTENT DESK — ${nz.edition.toUpperCase()}
   Updated Mondays 4:00pm NZT and Thursdays 7:30am NZT.
   Tone: Plain, direct English (GOV.UK style) with natural te reo Māori.
   Rule: No demographic, age, or race labels anywhere on site.
   See UPDATE_PLAYBOOK.md for locked-in venues and fortnightly Always Good rotation.
*/
window.AUCKLANDIA = `;
  const out = `${header}${JSON.stringify(data, null, 2)};\n`;
  fs.writeFileSync(CONTENT_PATH, out, 'utf8');
}

function updateIndexFallbackDate(nz) {
  const html = fs.readFileSync(INDEX_PATH, 'utf8');
  const next = html.replace(
    /(<span class="meta-text" id="edition-updated">)Updated [^<]+(<\/span>)/,
    `$1Updated ${nz.updatedShort}$2`
  );
  if (next !== html) {
    fs.writeFileSync(INDEX_PATH, next, 'utf8');
  }
}

async function main() {
  const existing = loadExistingContent();
  const requiredCats = Object.keys(existing.categories);
  const nz = getNzDateInfo();

  if (VALIDATE_ONLY) {
    const start = existing.calendarStart;
    const [y, m, d] = start.split('-').map(Number);
    const end = new Date(Date.UTC(y, m - 1, d + (existing.calendarDays || 14) - 1)).toISOString().slice(0, 10);
    validatePayload(existing, start, end, requiredCats);
    console.log(`OK: content.js valid (${existing.events.length} events across ${start}..${end}, ${existing.anytime.length} Always good cards, updated ${existing.updated})`);
    return;
  }

  console.log(`Running Aucklandia curation for ${nz.weekday} ${nz.updatedLong} (${nz.todayIso}..${nz.endIso})...`);
  const playbook = fs.readFileSync(PLAYBOOK_PATH, 'utf8');
  const liveSnapshot = await fetchLiveAucklandSources();
  const prompt = buildPrompt(existing, playbook, nz, liveSnapshot);
  const responseText = await callGeminiWithFallback(prompt);
  const fresh = extractJsonObject(responseText);

  const pool = Array.isArray(existing.anytimePool) && existing.anytimePool.length >= 9
    ? existing.anytimePool
    : existing.anytime;
  const rotatedAnytime = selectFortnightlyAnytime(pool, nz.todayIso);

  const merged = {
    edition: nz.edition,
    updated: nz.updatedShort,
    calendarStart: nz.todayIso,
    calendarDays: 14,
    categories: existing.categories,
    events: (fresh.events || []).slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    bookAhead: fresh.bookAhead || existing.bookAhead,
    anytimePool: pool,
    anytime: rotatedAnytime,
    articles: fresh.articles || existing.articles
  };

  validatePayload(merged, nz.todayIso, nz.endIso, requiredCats);
  writeContentJs(merged, nz);
  updateIndexFallbackDate(nz);

  console.log(`Updated content.js cleanly: ${merged.events.length} events (${nz.todayIso}..${nz.endIso}), ${merged.bookAhead.length} bookAhead, ${merged.anytime.length} Always good cards (fortnightly rotation), 1 weekly roundup.`);
}

main().catch(err => {
  const msg = String(err?.message || err).replace(/\r?\n/g, ' | ');
  console.error(`::error::${msg}`);
  process.exit(1);
});
