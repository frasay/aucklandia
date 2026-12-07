#!/usr/bin/env node
/**
 * aucklandia.com — Automated Twice-Weekly Curation Script (Node 22, zero dependencies)
 * Runs via GitHub Actions every Monday 4:00pm NZT & Thursday 7:30am NZT.
 * Uses Gemini API with live Google Search grounding + strict validation guardrails.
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
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function getNzDateInfo(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long',
    monthName: undefined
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
  if (!Array.isArray(data.anytime) || data.anytime.length < 10) {
    errors.push(`anytime (Always good) must have at least 10 items (got ${data.anytime?.length ?? 0})`);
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

async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set.');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 16384
    }
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 600)}`);
  }

  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const text = parts.map(p => p.text || '').join('\n');
  if (!text.trim()) {
    throw new Error(`Empty response from Gemini API: ${JSON.stringify(json).slice(0, 500)}`);
  }
  return text;
}

function buildPrompt(existing, playbook, nz) {
  const keptEvents = (existing.events || []).filter(e => e.date >= nz.todayIso && e.date <= nz.endIso);
  const editionFocus = nz.weekday === 'Thursday'
    ? 'Thursday 7:30am NZT — Weekend Radar (confirm Fri–Sun gigs, markets, matchdays, pop-ups & walks)'
    : 'Monday 4:00pm NZT — Midweek, Openings & Ticket Alerts (new midweek shows, galleries, Academy $5 Wed, upcoming weekend markets & early bookings)';

  return `You are the editor of aucklandia.com, an independent weekly guide to Tāmaki Makaurau (Auckland, New Zealand).
Use Google Search to research and verify real, upcoming Auckland events for the 14-day window:
- Today (Pacific/Auckland): ${nz.weekday}, ${nz.updatedLong} (${nz.todayIso})
- Rolling 14-day window: ${nz.todayIso} through ${nz.endIso}
- Run focus: ${editionFocus}

STRICT EDITORIAL & TECHNICAL CONTRACT (follow UPDATE_PLAYBOOK.md below):
${playbook}

ADDITIONAL HARD RULES:
1. Output ONLY a single valid JSON object (no prose before or after, no markdown commentary) with keys:
   "events", "bookAhead", "articles"
   (We will preserve "categories" and "anytime" verbatim from the existing file so nothing breaks.)
2. Every item in "events" MUST have:
   - "id" (unique kebab-case string)
   - "date" ("YYYY-MM-DD" strictly between "${nz.todayIso}" and "${nz.endIso}")
   - "time", "category" (one of: music, art, talks, film, sport, food, markets, walks)
   - "title", "venue", "suburb", "price", "blurb", "verdict", "tip", "stamps" (array of 3 short strings), "source", "url" (real https:// URL)
3. Preserve valid, still-upcoming events from CURRENT_UPCOMING_EVENTS below (unless cancelled or superseded), prune any past dates (< ${nz.todayIso}), and add fresh verified events — especially for any newly exposed days at the end of the 14-day window (aim for 28–42 quality listings across all 14 days and all 8 categories).
4. Include recurring verified weekend markets on their actual Saturdays/Sundays inside the window:
   - Clevedon Village Farmers Market (every Sunday 8:00am–1:00pm, Clevedon A&P Showgrounds, 107 Monument Rd, https://www.clevedonfarmersmarket.co.nz/)
   - Waiheke Ostend Saturday Market (every Saturday 8:00am–1:00pm, 76 Ostend Rd, Waiheke Island, https://www.waihekeostendmarket.co.nz/)
   - Central Flea Market (Balmoral, 170 Balmoral Rd, check https://www.centralflea.com/ for scheduled Sunday/Saturday dates inside ${nz.todayIso}..${nz.endIso})
5. "bookAhead": 5 curated upcoming highlights AFTER ${nz.endIso} (next 1–4 months, verified real dates and correct days of week).
6. "articles": EXACTLY ONE weekly roundup object covering "${nz.week1Label}":
   - slug: "this-week-in-tamaki-makaurau-${nz.todayIso}"
   - title: "This week in Tāmaki Makaurau: ${nz.week1Label}"
   - category: "Weekly roundup", minutes: 3, author: "aucklandia", date: "${nz.updatedLong}", label: "Weekly roundup"
   - image: "assets/harbour.svg"
   - imageAlt: "Graphic illustration of Rangitoto silhouette, volcanic maunga contours, and a warm orange sun over the Waitematā."
   - visual: "harbour"
   - excerpt: 1–2 plain sentences ending with "Good things happen when you go outside."
   - paragraphs: 5–6 concise GOV.UK-plain-English paragraphs highlighting this week's real calendar picks, with light natural te reo Māori, NEVER using the word "friendly", NEVER mentioning demographics/ages/races, NEVER mentioning "Sky Tower" or "hidden gem", and ending the final paragraph starting with "Good things happen when you go outside."

CURRENT_UPCOMING_EVENTS (${keptEvents.length} valid items inside ${nz.todayIso}..${nz.endIso}):
${JSON.stringify(keptEvents, null, 2)}

CURRENT_BOOK_AHEAD:
${JSON.stringify(existing.bookAhead || [], null, 2)}
`;
}

function writeContentJs(data, nz) {
  const header = `/* AUCKLANDIA CONTENT DESK — ${nz.edition.toUpperCase()}
   Updated Mondays 4:00pm NZT and Thursdays 7:30am NZT.
   Tone: Plain, direct English (GOV.UK style) with natural te reo Māori.
   Rule: No demographic, age, or race labels anywhere on site.
   See UPDATE_PLAYBOOK.md for locked-in venues and monthly bar rotation.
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
    console.log(`OK: content.js valid (${existing.events.length} events across ${start}..${end}, updated ${existing.updated})`);
    return;
  }

  console.log(`Running Aucklandia curation for ${nz.weekday} ${nz.updatedLong} (${nz.todayIso}..${nz.endIso}) using ${MODEL}...`);
  const playbook = fs.readFileSync(PLAYBOOK_PATH, 'utf8');
  const prompt = buildPrompt(existing, playbook, nz);
  const responseText = await callGemini(prompt);
  const fresh = extractJsonObject(responseText);

  const merged = {
    edition: nz.edition,
    updated: nz.updatedShort,
    calendarStart: nz.todayIso,
    calendarDays: 14,
    categories: existing.categories,
    events: (fresh.events || []).slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    bookAhead: fresh.bookAhead || existing.bookAhead,
    anytime: existing.anytime,
    articles: fresh.articles || existing.articles
  };

  validatePayload(merged, nz.todayIso, nz.endIso, requiredCats);
  writeContentJs(merged, nz);
  updateIndexFallbackDate(nz);

  console.log(`Updated content.js cleanly: ${merged.events.length} events (${nz.todayIso}..${nz.endIso}), ${merged.bookAhead.length} bookAhead, 1 weekly roundup.`);
}

main().catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
