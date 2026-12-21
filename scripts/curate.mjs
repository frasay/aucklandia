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
import { fileURLToPath } from 'node:url';
import { buildSeoArtifacts, validateSeoArtifacts } from './build-seo.mjs';

const ROOT = process.cwd();
const CONTENT_PATH = path.join(ROOT, 'content.js');
const PLAYBOOK_PATH = path.join(ROOT, 'UPDATE_PLAYBOOK.md');
const CURATION_SPEC_PATH = path.join(ROOT, 'CURATION_SPEC.md');
const TONE_GUIDE_PATH = path.join(ROOT, 'TONE_OF_VOICE.md');
const BUZZBANK_PATH = path.join(ROOT, 'buzzbank.json');
const ROUNDUP_ARCHIVE_PATH = path.join(ROOT, 'roundup-archive.json');

const VALIDATE_ONLY = process.argv.includes('--validate-only');
const VISIBLE_DAYS = 14;
const HORIZON_DAYS = 21; // 14 visible days + 7 pre-staged runway days revealed daily at NZ midnight
const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash'
].filter((v, i, a) => v && a.indexOf(v) === i);

export const LIVE_SOURCES = [
  // Category A: Underground, Indie, Synth & Experimental Music (Year-Round)
  { name: 'UnderTheRadar NZ Shows RSS (filter: Auckland)', category: 'A: Music', url: 'https://feeds.feedburner.com/UndertheradarconzShows', limit: 4500 },
  { name: 'Resident Advisor Auckland', category: 'A: Music', url: 'https://ra.co/events/nz/auckland', limit: 2200, jsRendered: true },
  { name: 'Audio Foundation', category: 'A: Music (Priority 1: Synth/ModFest/MEL)', url: 'https://www.audiofoundation.org.nz/', limit: 2400 },
  { name: 'BIG FAN Events', category: 'A: Music', url: 'https://www.bigfan.co.nz/events', limit: 2400 },
  { name: 'CJC Creative Jazz Club', category: 'A: Music', url: 'https://www.creativejazzclub.co.nz/', limit: 2200 },

  // Category B: Talks, Tech, Makers & Community Meetups (Year-Round)
  { name: 'Luma Auckland Discovery', category: 'B: Talks/Tech/Makers', url: 'https://lu.ma/auckland', limit: 2200, jsRendered: true },
  { name: 'NZ Tech Events', category: 'B: Talks/Tech/Makers', url: 'https://techevents.co.nz/', limit: 2400 },
  { name: 'Humanitix NZ', category: 'B: Talks/Tech/Makers', url: 'https://humanitix.com/nz', limit: 2000 },
  { name: 'Hackland Makerspace', category: 'B: Talks/Tech/Makers', url: 'https://www.hackland.nz/', limit: 1800 },
  { name: 'The Button Factory', category: 'B: Talks/Tech/Makers', url: 'https://thebuttonfactory.co.nz/', limit: 2000 },
  { name: 'Unity Books Auckland (filter: Auckland / 19 High St only)', category: 'B: Talks/Tech/Makers', url: 'https://www.unitybooks.co.nz/news-and-events', limit: 2000 },

  // Category C: Indie Art, Contemporary Galleries, Craft Workshops & Artist-Run Spaces (Year-Round)
  { name: 'RM Gallery & Project Space', category: 'C: Art/Craft', url: 'https://rm.org.nz/', limit: 1600 },
  { name: 'Artspace Aotearoa', category: 'C: Art/Craft', url: 'https://artspace-aotearoa.nz/', limit: 1800 },
  { name: 'Gus Fisher Gallery', category: 'C: Art/Craft', url: 'https://gusfishergallery.auckland.ac.nz/', limit: 1800 },
  { name: 'Studio One Toi Tū', category: 'C: Art/Craft', url: 'https://www.studioone.org.nz/', limit: 2000 },
  { name: 'Te Tuhi', category: 'C: Art/Craft', url: 'https://tetuhi.art/', limit: 1800 },
  { name: 'DEPOT Artspace', category: 'C: Art/Craft', url: 'https://depot.org.nz/depot-whats-on/', limit: 2000 },
  { name: 'Te Uru', category: 'C: Art/Craft', url: 'https://teuru.org.nz/pages/exhibitions-events', limit: 2000 },
  { name: 'Corban Estate Arts Centre', category: 'C: Art/Craft', url: 'https://ceac.org.nz/', limit: 2000 },
  { name: 'Two Rooms', category: 'C: Art/Craft', url: 'https://tworooms.co.nz/', limit: 1600 },
  { name: 'Melanie Roger Gallery', category: 'C: Art/Craft', url: 'https://melanierogergallery.com/exhibitions/', limit: 1600 },
  { name: 'Anna Miles Gallery', category: 'C: Art/Craft', url: 'https://annamilesgallery.com/exhibitions/', limit: 1600 },
  { name: 'Fresh Gallery Ōtara', category: 'C: Art/Craft', url: 'https://ourauckland.aucklandcouncil.govt.nz/pages/community-venues/fresh-gallery-otara/', limit: 1600 },
  { name: 'Ivan Anthony Gallery', category: 'C: Art/Craft', url: 'https://www.ivananthony.com/', limit: 1600 },
  { name: 'NorthArt', category: 'C: Art/Craft', url: 'https://northart.co.nz/events/', limit: 1800 },
  { name: 'Sanderson Contemporary', category: 'C: Art/Craft', url: 'https://sanderson.co.nz/', limit: 1600 },
  { name: 'Starkwhite', category: 'C: Art/Craft', url: 'https://starkwhite.co.nz/', limit: 1600 },
  { name: 'Coastal Signs', category: 'C: Art/Craft', url: 'https://coastal-signs.net/', limit: 1600 },

  // Category D: Indie & Boutique Film, Full-Dome Projection & Light Art (Year-Round)
  { name: 'The Hollywood Avondale', category: 'D: Film/Projection/Light', url: 'https://www.hollywoodavondale.nz/', limit: 2600, jsRendered: true },
  { name: 'Academy Cinemas', category: 'D: Film/Projection/Light', url: 'https://www.academycinemas.co.nz/', limit: 2200, jsRendered: true },
  { name: 'The Lido Cinema (Epsom)', category: 'D: Film/Projection/Light', url: 'https://www.lido.co.nz/', limit: 1800 },
  { name: 'The Capitol Cinema (Balmoral)', category: 'D: Film/Projection/Light', url: 'https://www.capitol.co.nz/', limit: 1800 },
  { name: 'The Bridgeway Cinema (Northcote Point)', category: 'D: Film/Projection/Light', url: 'https://www.bridgeway.co.nz/', limit: 1800 },
  { name: 'Auckland Film Society', category: 'D: Film/Projection/Light', url: 'https://www.nzfilmsociety.org.nz/', limit: 2000 },
  { name: 'Te Whatu Stardome', category: 'D: Film/Projection/Light', url: 'https://www.stardome.org.nz/', limit: 2200 },
  { name: 'MOTAT', category: 'D: Film/Projection/Light', url: 'https://www.motat.nz/', limit: 2200 },

  // Category E: Major Venues, International Indie & Seasonal Festivals
  { name: 'Auckland Live', category: 'E: Major/Indie/Festivals', url: 'https://www.aucklandlive.co.nz/', limit: 2400 },
  { name: 'The Powerstation', category: 'E: Major/Indie/Festivals', url: 'https://www.powerstation.net.nz/', limit: 2600 },
  { name: 'The Tuning Fork', category: 'E: Major/Indie/Festivals', url: 'https://www.tuningfork.co.nz/', limit: 2400 },
  { name: 'Q Theatre', category: 'E: Major/Indie/Festivals', url: 'https://www.qtheatre.co.nz/', limit: 2200 },
  { name: 'The Basement (Basement Theatre)', category: 'E: Major/Indie/Festivals (Underground Comedy/Music/Theatre)', url: 'https://basementtheatre.co.nz/', limit: 2400 },
  { name: 'The Classic: Comedy Club', category: 'E: Major/Indie/Festivals (Stand-up Comedy — cool/sharp acts only)', url: 'https://www.comedy.co.nz/', limit: 2000 },
  { name: 'Dolphin Theatre (Onehunga)', category: 'E: Major/Indie/Festivals (Community Theatre — no musicals/pantomime)', url: 'https://dolphintheatre.org.nz/', limit: 1800 },
  { name: 'NZIFF', category: 'E: Major/Indie/Festivals', url: 'https://www.nziff.co.nz/', limit: 2200 },
  { name: 'Auckland Council Movies in Parks', category: 'D: Summer Outdoor Film (Dec–Apr — cult/classic/adult-friendly films)', url: 'https://ourauckland.aucklandcouncil.govt.nz/movies-in-parks/movies/', limit: 2000, activeMonths: [12, 1, 2, 3, 4] },
  { name: 'Auckland Studio Potters (Big Clay Day Out)', category: 'C: Art/Craft (Annual Dec Pottery Fair & Ceramics)', url: 'https://www.ceramics.co.nz/events', limit: 1800 },
  { name: 'Auckland Arts Festival', category: 'E: Seasonal Festival (Feb–Mar)', url: 'https://www.aaf.co.nz/', limit: 2400, activeMonths: [2, 3] },
  { name: 'Auckland Writers Festival', category: 'E: Seasonal Festival (Apr–May)', url: 'https://www.writersfestival.co.nz/', limit: 2400, activeMonths: [4, 5] },
  { name: 'Auckland Fringe Festival', category: 'E: Seasonal Festival (Aug–Sep)', url: 'https://aucklandfringe.co.nz/', limit: 2400, activeMonths: [8, 9] },

  // Core Aucklandia Pillars (preserved alongside the verified sources)
  { name: 'Objectspace Exhibitions', category: 'Core Pillar', url: 'https://www.objectspace.org.nz/exhibitions/', limit: 2000 },
  { name: 'Gow Langsford Gallery', category: 'Core Pillar', url: 'https://gowlangsfordgallery.co.nz/', limit: 1800 },
  { name: 'Central Flea Market', category: 'Core Pillar', url: 'https://www.centralflea.com/', limit: 1800 },
  { name: 'General Collective Markets & Pop-Ups', category: 'Core Pillar (Design/Craft Markets)', url: 'https://generalcollective.co.nz/pages/whats-on', limit: 1800 },
  { name: 'Maungawhau Market (Village Square Trust)', category: 'Core Pillar (Markets)', url: 'https://villagesquare.org.nz/maungawhau-market', limit: 1600 },
  { name: 'Auckland Night Markets', category: 'Core Pillar (Night Markets)', url: 'https://www.aucklandnightmarkets.co.nz/locations', limit: 1600 },
  { name: 'Auckland FC Home Season', category: 'Core Pillar', url: 'https://www.aucklandstadiums.co.nz/event/auckland-fc-20262027-home-a-league-season', limit: 1800 },
  { name: 'Auckland Art Gallery Exhibitions', category: 'Core Pillar', url: 'https://www.aucklandartgallery.com/visit/exhibitions', limit: 2000 }
];

const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON_SHORT_LIST = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function addDaysIso(isoDate, offsetDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offsetDays)).toISOString().slice(0, 10);
}

function getDowIndex(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function formatIsoWithDow(isoDate, longDow = false) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = longDow ? DOW_LONG[dt.getUTCDay()] : DOW_SHORT[dt.getUTCDay()];
  const mon = MON_SHORT_LIST[dt.getUTCMonth()];
  return `${dow} ${dt.getUTCDate()} ${mon} (${isoDate})`;
}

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
  const visibleEndIso = addDaysIso(todayIso, VISIBLE_DAYS - 1);
  const runwayStartIso = addDaysIso(todayIso, VISIBLE_DAYS);
  const horizonEndIso = addDaysIso(todayIso, HORIZON_DAYS - 1);
  const week1EndDt = new Date(Date.UTC(y, m - 1, d + 6));
  const week1EndDay = week1EndDt.getUTCDate();
  const week1EndMonLong = monLong[week1EndDt.getUTCMonth()];

  return {
    todayIso,
    visibleEndIso,
    runwayStartIso,
    horizonEndIso,
    endIso: horizonEndIso,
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

function decodeEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;|&#0?38;/gi, '&')
    .replace(/&#39;|&apos;|&#x27;|&#8217;|&#8216;/gi, "'")
    .replace(/&quot;|&#8220;|&#8221;/gi, '"')
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/&middot;|&bull;/gi, '·')
    .replace(/&#x24;/gi, '$');
}

function stripHtmlToText(html, maxLen) {
  // Format RSS/Atom feeds cleanly so each gig/event retains its title, link, and venue/date details
  if (/<(?:rss|feed)\b/i.test(html.slice(0, 600)) && /<item\b/i.test(html)) {
    const items = [];
    for (const m of html.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
      const block = m[1];
      const pick = (tag) => {
        const tm = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
        return tm ? decodeEntities(tm[1]).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
      };
      const title = pick('title');
      const link = pick('link');
      const desc = pick('description').slice(0, 220);
      if (title) items.push(`- ${title}${desc ? ` | ${desc}` : ''}${link ? ` (${link})` : ''}`);
    }
    if (items.length) return items.join('\n').slice(0, maxLen);
  }

  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');

  const stripped = body
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

  const toText = (s) => decodeEntities(s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const mainText = toText(stripped);
  return (mainText.length >= 250 ? mainText : toText(body)).slice(0, maxLen);
}

export function getActiveSourcesForMonth(month) {
  return LIVE_SOURCES.filter(src => !Array.isArray(src.activeMonths) || src.activeMonths.includes(month));
}

async function fetchJsSourcesWithPlaywright(jsSources) {
  if (!jsSources.length) return new Map();
  const out = new Map();
  let pw;
  try {
    pw = await import('playwright-core');
  } catch {
    try {
      pw = await import('playwright');
    } catch {
      console.log('Playwright not installed — skipping headless JS fallback.');
      return out;
    }
  }
  let browser;
  try {
    browser = await pw.chromium.launch({ headless: true });
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      locale: 'en-NZ',
      timezoneId: 'Pacific/Auckland'
    });
    for (const src of jsSources) {
      let page;
      try {
        page = await context.newPage();
        await page.goto(src.url, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.waitForTimeout(2200);
        const bodyText = await page.evaluate(() => (document.body?.innerText || '').replace(/\s+/g, ' ').trim());
        if (bodyText && bodyText.length >= 120) {
          const clipped = bodyText.slice(0, src.limit || 2200);
          out.set(src.url, clipped);
          console.log(`Source fetched via Playwright (${clipped.length} chars): [${src.category}] ${src.name}`);
        } else {
          console.log(`Playwright skip (short body): ${src.name}`);
        }
      } catch (err) {
        console.log(`Playwright unreachable (${err.name || 'err'}): ${src.name}`);
      } finally {
        if (page) await page.close().catch(() => {});
      }
    }
  } catch (err) {
    console.log(`Playwright launch skipped (${err.message || err})`);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return out;
}

async function fetchLiveAucklandSources(nzMonth = Number(getNzDateInfo().todayIso.slice(5, 7))) {
  const activeSources = getActiveSourcesForMonth(nzMonth);
  const usePlaywright = process.env.ENABLE_PLAYWRIGHT_FALLBACK === 'true';
  const needsJsFallback = [];

  const results = await Promise.all(activeSources.map(async (src) => {
    try {
      const res = await fetch(src.url, {
        signal: AbortSignal.timeout(9000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; aucklandia-curator/1.0; +https://aucklandia.com)'
        }
      });
      if (!res.ok) {
        if (src.jsRendered && usePlaywright) needsJsFallback.push(src);
        else console.log(`Source skip (${res.status}): ${src.name}`);
        return null;
      }
      const html = await res.text();
      let text = stripHtmlToText(html, src.limit);
      if (text.length < 180) {
        if (src.jsRendered && usePlaywright) needsJsFallback.push(src);
        return null;
      }

      // Priority 1 Audio Foundation enrichment: homepage only lists bare titles, so follow up to 2 /event/ pages for exact time, price & lineup
      if (/audiofoundation\.org\.nz/i.test(src.url)) {
        const evLinks = [...new Set([...html.matchAll(/href="(https?:\/\/(?:www\.)?audiofoundation\.org\.nz\/event\/[^"#?]+\/?)"/gi)].map(m => m[1]))].slice(0, 2);
        const subBlocks = await Promise.all(evLinks.map(async (evUrl) => {
          try {
            const subRes = await fetch(evUrl, {
              signal: AbortSignal.timeout(7000),
              headers: { 'User-Agent': 'Mozilla/5.0 (compatible; aucklandia-curator/1.0; +https://aucklandia.com)' }
            });
            if (!subRes.ok) return null;
            const subText = stripHtmlToText(await subRes.text(), 1100);
            return subText ? `  - Event detail (${evUrl}): ${subText}` : null;
          } catch {
            return null;
          }
        }));
        const extra = subBlocks.filter(Boolean).join('\n');
        if (extra) text = `${text}\n${extra}`;
      }

      console.log(`Source fetched (${text.length} chars): [${src.category}] ${src.name}`);
      return `### [${src.category}] ${src.name} (${src.url})\n${text}`;
    } catch (err) {
      if (src.jsRendered && usePlaywright) needsJsFallback.push(src);
      else console.log(`Source unreachable (${err.name || 'err'}): ${src.name}`);
      return null;
    }
  }));

  const blocks = results.filter(Boolean);
  if (needsJsFallback.length) {
    const pwMap = await fetchJsSourcesWithPlaywright(needsJsFallback);
    for (const src of needsJsFallback) {
      const txt = pwMap.get(src.url);
      if (txt) blocks.push(`### [${src.category}] ${src.name} (${src.url})\n${txt}`);
    }
  }
  return blocks.join('\n\n');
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

const MON_SHORT_MAP = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
};

export function resolveBookAheadIso(ev, refIso) {
  if (ev && typeof ev.isoDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ev.isoDate)) {
    return ev.isoDate;
  }
  const m = String(ev?.dateLabel || '').match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i);
  if (!m || !refIso) return null;
  const day = Number(m[1]);
  const mon = MON_SHORT_MAP[m[2].toLowerCase()];
  if (!mon) return null;
  const [startY, startM] = refIso.split('-').map(Number);
  const year = mon < startM ? startY + 1 : startY;
  return `${year}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function normalizeBookAhead(items, refIso) {
  return (items || [])
    .map(ev => {
      const isoDate = resolveBookAheadIso(ev, refIso);
      return isoDate ? { ...ev, isoDate } : { ...ev };
    })
    .filter(ev => !ev.isoDate || !refIso || ev.isoDate >= refIso)
    .filter(ev => !checkHardExclusions(ev));
}

function parseUntilDateIso(whenStr) {
  const m = String(whenStr || '').match(/until\s+(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})/i);
  if (!m) return null;
  const day = Number(m[1]);
  const mon = MON_SHORT_MAP[m[2].toLowerCase()];
  const year = Number(m[3]);
  if (!mon || !year) return null;
  return `${year}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getRecurringFixturesForDate(isoDate, dow) {
  const mmdd = isoDate.slice(5);
  const fixtures = [];

  if (dow === 3 && mmdd !== '12-25' && mmdd !== '01-01') {
    fixtures.push({
      matchRe: /academy\s+cinemas/i,
      event: {
        id: `academy-5-wed-${isoDate}`,
        date: isoDate,
        time: 'All sessions',
        category: 'film',
        title: 'Academy Cinemas $5 Wednesdays',
        venue: 'Academy Cinemas, 44 Lorne St',
        suburb: 'City Centre',
        price: '$5',
        blurb: 'Every arthouse and independent screening costs $5 all day beneath the Central City Library.',
        verdict: 'Consistent midweek cinema curation with festival releases, classics, and comfortable seating.',
        tip: 'Book evening seats online by midday — popular sessions regularly sell out.',
        stamps: ['$5 tickets', 'Lorne St', 'Film'],
        source: 'Academy Cinemas',
        url: 'https://www.academycinemas.co.nz/'
      }
    });
  }

  const isHolidayClosure = mmdd === '12-25' || mmdd === '12-26' || mmdd === '01-01';
  const weekIdx = getRotationWeekIndex(isoDate);
  const { nth, isLast, month } = getNthWeekdayInfo(isoDate);

  // Rotating Saturday market pool (1 distinct region per Saturday — zero back-to-back repeats)
  if (dow === 6 && !isHolidayClosure) {
    const satMarket = WEEKLY_SAT_MARKETS[weekIdx % WEEKLY_SAT_MARKETS.length];
    fixtures.push(satMarket.build(isoDate));
  }

  // Rotating Sunday market pool (1 distinct weekly market per Sunday)
  if (dow === 0 && mmdd !== '12-25' && mmdd !== '01-01') {
    const sunMarket = WEEKLY_SUN_MARKETS[weekIdx % WEEKLY_SUN_MARKETS.length];
    fixtures.push(sunMarket.build(isoDate));

    // Calendar-aware monthly Sunday standout markets (surface only on their exact weekend)
    if (nth === 1 && month !== 1) {
      fixtures.push({
        matchRe: /coatesville\s+market/i,
        event: {
          id: `coatesville-market-${isoDate}`,
          date: isoDate,
          time: '10:00am–2:00pm',
          category: 'markets',
          title: 'Coatesville Market',
          venue: 'Coatesville Settlers Hall, 4 Mahoenui Valley Rd',
          suburb: 'Coatesville',
          price: 'Free entry',
          blurb: 'First-Sunday country market north of Albany with 100+ stalls, artisan baking, growers, crafts, and live music.',
          verdict: 'Easy Sunday morning drive out past Albany with wide green lawns and strong local bakeries.',
          tip: 'Runs the first Sunday of every month except January; arrive before 11am for easy parking.',
          stamps: ['1st Sunday', 'Coatesville', 'Free entry'],
          source: 'Coatesville Market',
          url: 'https://www.coatesvillemarket.co.nz/'
        }
      });
    } else if (nth === 2) {
      fixtures.push({
        matchRe: /smales\s+farm\s+market/i,
        event: {
          id: `smales-farm-market-${isoDate}`,
          date: isoDate,
          time: '9:00am–2:00pm',
          category: 'markets',
          title: 'Smales Farm Market',
          venue: 'Goodside at Smales Farm, 72 Taharoto Rd',
          suburb: 'Takapuna',
          price: 'Free entry',
          blurb: 'Monthly North Shore artisan and makers market set in the leafy Goodside courtyard with organic produce and small-batch food.',
          verdict: 'Well-curated second-Sunday Shore stop — grab brunch at Goodside or pair it with a walk down to Takapuna Beach.',
          tip: 'Easy Northern Express bus stop right outside; watch for their twice-yearly 100+ vendor Plant Market editions.',
          stamps: ['2nd Sunday', 'North Shore', 'Free entry'],
          source: 'Smales Farm',
          url: 'https://smalesfarm.co.nz/'
        }
      });
    } else if (nth === 3 && month !== 1 && month !== 2) {
      fixtures.push({
        matchRe: /kume[uū]\s+market/i,
        event: {
          id: `kumeu-market-${isoDate}`,
          date: isoDate,
          time: '9:00am–2:00pm',
          category: 'markets',
          title: 'Kumeū Market',
          venue: 'Kumeū Showgrounds, 35 Access Rd',
          suburb: 'Kumeū',
          price: 'Free entry',
          blurb: 'Third-Sunday north-west market filling Kumeū Showgrounds with 100+ indoor and outdoor food, produce, and craft stalls.',
          verdict: 'Classic West Auckland wine-country stop — pair it with a cellar door or a drive out to Muriwai.',
          tip: 'Free parking on site; runs third Sunday of each month excluding January and February (no dogs on showgrounds).',
          stamps: ['3rd Sunday', 'Kumeū', 'Free entry'],
          source: 'Kumeū Market',
          url: 'https://www.aucklandnz.com/explore/kumeu-market'
        }
      });
    } else if (isLast && month !== 12 && month !== 1) {
      fixtures.push({
        matchRe: /titirangi\s+village\s+market/i,
        event: {
          id: `titirangi-village-market-${isoDate}`,
          date: isoDate,
          time: '10:00am–2:00pm',
          category: 'markets',
          title: 'Titirangi Village Market',
          venue: 'Titirangi War Memorial Hall, 500 South Titirangi Rd',
          suburb: 'Titirangi',
          price: 'Free entry',
          blurb: 'Last-Sunday West Auckland arts, ceramics, vintage, and independent makers market in the heart of Titirangi Village.',
          verdict: 'High craft standard with genuine local makers right next door to Te Uru Waitākere Contemporary Gallery.',
          tip: 'Pair the market with an exhibition at Te Uru and a bush walk out towards Piha or Arataki.',
          stamps: ['Last Sunday', 'Titirangi', 'Arts & craft'],
          source: 'Titirangi Village Market',
          url: 'https://www.aucklandnz.com/explore/titirangi-village-market'
        }
      });
    }
  }

  // First Friday of daylight-saving months (Oct–Apr): Te Atatū Food Truck Fridays
  if (dow === 5 && nth === 1 && (month >= 10 || month <= 4) && !isHolidayClosure) {
    fixtures.push({
      matchRe: /te\s+atat[uū]\s+food\s+truck/i,
      event: {
        id: `te-atatu-food-trucks-${isoDate}`,
        date: isoDate,
        time: '4:30pm–8:30pm',
        category: 'markets',
        title: 'Te Atatū Food Truck Fridays',
        venue: 'Te Atatū South Community Centre, 247 Edmonton Rd',
        suburb: 'Te Atatū South',
        price: 'Free entry',
        blurb: 'First-Friday summer street-food gathering out west with rotating Auckland food trucks, desserts, and live local music.',
        verdict: 'Laid-back West Auckland Friday dinner option during daylight-saving months.',
        tip: 'Bring a picnic rug and arrive around 5pm before the longest queues build.',
        stamps: ['1st Friday', 'Street food', 'West Auckland'],
        source: 'Te Atatū Food Truck Fridays',
        url: 'https://www.aucklandnz.com/explore/te-atatu-food-truck-fridays'
      }
    });
  }

  return fixtures;
}

function getRotationWeekIndex(isoDate) {
  const anchorMs = Date.UTC(2026, 11, 7); // Monday 2026-12-07
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d);
  return Math.max(0, Math.floor((utcMs - anchorMs) / (7 * 86400000)));
}

function getNthWeekdayInfo(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const nth = Math.ceil(d / 7);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { nth, isLast: d + 7 > daysInMonth, month: m };
}

const WEEKLY_SAT_MARKETS = [
  {
    build: (isoDate) => ({
      matchRe: /[oō]tara\s+(flea\s+)?market/i,
      event: {
        id: `otara-markets-${isoDate}`,
        date: isoDate,
        time: '6:00am–12:00pm',
        category: 'markets',
        title: 'Ōtara Markets',
        venue: 'Ōtara Town Centre Car Park, Newbury St',
        suburb: 'Ōtara',
        price: 'Free entry',
        blurb: 'Essential Saturday South Auckland institution since 1976 with Samoan umu food, Tongan crafts, Māori carvings, Filipino snacks, and fresh produce.',
        verdict: 'One of Tāmaki Makaurau’s most vital cultural mornings — zero polish, serious kai, and deep Pacific roots.',
        tip: 'Arrive before 9am for the best hot food stalls before signature dishes sell out; bring cash.',
        stamps: ['Every Saturday', 'Ōtara', 'Free entry'],
        source: 'Ōtara Markets',
        url: 'https://www.otaramarkets.co.nz/'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /catalina\s+bay\s+farmers/i,
      event: {
        id: `catalina-bay-farmers-market-${isoDate}`,
        date: isoDate,
        time: '8:30am–2:00pm',
        category: 'markets',
        title: 'Catalina Bay Farmers Market',
        venue: 'Hudson Bay Rd Extension, Hobsonville Point',
        suburb: 'Hobsonville Point',
        price: 'Free entry',
        blurb: 'Undercover waterfront market beside the Hobsonville ferry wharf with artisan bakers, fresh growers, egg tarts, coffee, and craft stalls.',
        verdict: 'Easy Saturday morning ferry trip from Downtown — pair it with the Hobsonville coastal walkway or a pint at Little Creatures.',
        tip: 'Runs undercover rain or shine on both Saturdays and Sundays.',
        stamps: ['Ferry ride', 'Hobsonville', 'Free entry'],
        source: 'Catalina Bay Farmers Market',
        url: 'https://www.catalinabay.co.nz/farmers-market'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /matakana\s+village\s+farmers/i,
      event: {
        id: `matakana-farmers-market-${isoDate}`,
        date: isoDate,
        time: '8:00am–1:00pm',
        category: 'markets',
        title: 'Matakana Village Farmers’ Market',
        venue: 'Matakana Square, 2 Matakana Valley Rd',
        suburb: 'Matakana',
        price: 'Free entry',
        blurb: 'Saturday morning growers and artisan food market north of the city with Mahurangi oysters, sourdough, local coffee, and live acoustic music.',
        verdict: 'Worth the 50-minute drive north — turn it into a full day trip with Omaha Beach or Leigh Sawmill Café.',
        tip: 'Zero-waste market: bring a reusable cup and tote bag.',
        stamps: ['Day trip', 'Matakana', 'Free entry'],
        source: 'Matakana Village',
        url: 'https://www.matakanavillage.co.nz/'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /waiheke\s+ostend/i,
      event: {
        id: `waiheke-ostend-market-${isoDate}`,
        date: isoDate,
        time: '8:00am–1:00pm',
        category: 'markets',
        title: 'Waiheke Ostend Saturday Market',
        venue: 'Waiheke War Memorial Hall & Anzac Reserve, 76 Ostend Rd',
        suburb: 'Waiheke Island',
        price: 'Free entry',
        blurb: 'Waiheke’s weekly Saturday island market with fresh baking, local produce, vintage finds, and live music.',
        verdict: 'Easy Saturday ferry trip — grab coffee and pastries at the stalls, then head to Palm Beach or Onetangi.',
        tip: 'Runs rain or shine, with stalls moving inside the War Memorial Hall in wet weather.',
        stamps: ['Every Saturday', 'Waiheke Island', 'Free entry'],
        source: 'Waiheke Ostend Market',
        url: 'https://www.waihekeostendmarket.co.nz/'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /britomart\s+saturday\s+market/i,
      event: {
        id: `britomart-saturday-market-${isoDate}`,
        date: isoDate,
        time: '8:00am–2:00pm',
        category: 'markets',
        title: 'Britomart Saturday Market',
        venue: 'Te Ara Tahuhu Walking Street & Takutai Square',
        suburb: 'City Centre',
        price: 'Free entry',
        blurb: 'Inner-city Saturday morning market right beside Britomart Station with fresh flowers, pastries, seasonal produce, and street food.',
        verdict: 'Reliable waterfront stop when you want a Saturday market stroll without leaving the city centre.',
        tip: 'Step straight off the train or ferry; best coffee and pastry selection before 11am.',
        stamps: ['Every Saturday', 'City Centre', 'Free entry'],
        source: 'Britomart',
        url: 'https://britomart.org/the-britomart-saturday-market/'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /parnell\s+farmers/i,
      event: {
        id: `parnell-farmers-market-${isoDate}`,
        date: isoDate,
        time: '8:00am–12:00pm',
        category: 'markets',
        title: 'Parnell Farmers’ Market',
        venue: 'Jubilee Building Car Park, 545 Parnell Rd',
        suburb: 'Parnell',
        price: 'Free entry',
        blurb: 'Compact, producer-only Saturday morning farmers market with seasonal fruit, vegetables, cheeses, flowers, and fresh baking.',
        verdict: 'Quick, well-edited Saturday morning shop — easy to pair with a gallery lap down Parnell Road or Auckland Domain.',
        tip: 'Runs rain or shine from 8am to midday.',
        stamps: ['Every Saturday', 'Parnell', 'Free entry'],
        source: 'The Village Square Trust',
        url: 'https://villagesquare.org.nz/parnell-farmers-market'
      }
    })
  }
];

const WEEKLY_SUN_MARKETS = [
  {
    build: (isoDate) => ({
      matchRe: /avondale\s+sunday\s+market/i,
      event: {
        id: `avondale-sunday-market-${isoDate}`,
        date: isoDate,
        time: '5:00am–12:00pm',
        category: 'markets',
        title: 'Avondale Sunday Market',
        venue: 'Avondale Racecourse, 23 Elm St / Ash St',
        suburb: 'Avondale',
        price: 'Free entry',
        blurb: 'New Zealand’s largest and oldest one-day market, packed with Pacific and Asian produce, fresh fruit, herbs, and sprawling car-boot stalls.',
        verdict: 'Unfiltered West Auckland institution — unbeatable prices on specialist ingredients you will not find in supermarkets.',
        tip: 'Bring cash and a big bag; on-site racecourse parking is $3, and Avondale Mainstreet cafés are right next door.',
        stamps: ['Every Sunday', 'Avondale', 'Free entry'],
        source: 'Avondale Sunday Market',
        url: 'https://www.avondalesundaymarkets.co.nz/'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /takapuna\s+(beach\s+)?sunday\s+market/i,
      event: {
        id: `takapuna-sunday-market-${isoDate}`,
        date: isoDate,
        time: '7:00am–12:00pm',
        category: 'markets',
        title: 'Takapuna Beach Sunday Market',
        venue: 'Waiwharariki Anzac Square, 38 Hurstmere Rd',
        suburb: 'Takapuna',
        price: 'Free entry',
        blurb: 'Long-running North Shore Sunday market in its Anzac Square home, mixing fresh produce, vintage clothes, antiques, houseplants, and hot food.',
        verdict: 'Easy Sunday Shore morning — browse the stalls, grab a coffee, and walk five minutes to Takapuna Beach or Lake Pupuke.',
        tip: 'Best vintage and produce selection before 10:30am.',
        stamps: ['Every Sunday', 'Takapuna', 'Free entry'],
        source: 'Takapuna Sunday Market',
        url: 'https://www.aucklandnz.com/explore/takapuna-sunday-market'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /maungawhau\s+market/i,
      event: {
        id: `maungawhau-market-${isoDate}`,
        date: isoDate,
        time: '8:30am–1:30pm',
        category: 'markets',
        title: 'Maungawhau Market',
        venue: 'Maungawhau Station, 27 Shaddock St',
        suburb: 'Eden Terrace',
        price: 'Free entry',
        blurb: 'New weekly Sunday market at the redeveloped Maungawhau Station with 60+ stalls covering fresh produce, street food, handmade goods, and live music.',
        verdict: 'One of the easiest car-free markets in Auckland — step right off the train and pair it with a walk up Maungawhau.',
        tip: 'Runs Sundays 8:30am–1:30pm right beside Eden Terrace cafés and Small Gods Taproom.',
        stamps: ['Every Sunday', 'Eden Terrace', 'Free entry'],
        source: 'The Village Square Trust',
        url: 'https://villagesquare.org.nz/maungawhau-market'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /grey\s+lynn\s+farmers/i,
      event: {
        id: `grey-lynn-farmers-market-${isoDate}`,
        date: isoDate,
        time: '8:30am–12:00pm',
        category: 'markets',
        title: 'Grey Lynn Farmers Market',
        venue: 'Grey Lynn Community Centre, 510 Richmond Rd',
        suburb: 'Grey Lynn',
        price: 'Free entry',
        blurb: 'Community-run neighbourhood Sunday market focused on ethical local growers, sourdough bakers, cheeses, flowers, and zero commercial bloat.',
        verdict: 'Sharp inner-west Sunday routine — grab your week’s produce and a coffee on Richmond Road.',
        tip: 'Bring your own bags and containers; runs indoors and outdoors rain or shine.',
        stamps: ['Every Sunday', 'Grey Lynn', 'Free entry'],
        source: 'Grey Lynn Farmers Market',
        url: 'https://www.greylynnfarmersmarket.co.nz/'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /clevedon\s+village\s+farmers/i,
      event: {
        id: `clevedon-farmers-market-${isoDate}`,
        date: isoDate,
        time: '8:00am–1:00pm',
        category: 'markets',
        title: 'Clevedon Village Farmers Market',
        venue: 'Clevedon A&P Showgrounds, 107 Monument Rd',
        suburb: 'Clevedon',
        price: 'Free entry',
        blurb: 'Weekly Sunday farmers market with South Auckland growers, artisan cheese, sourdough, and seasonal produce.',
        verdict: 'Consistent Sunday morning staple south of the city with wide-open showgrounds and free parking.',
        tip: 'Bring a chilly bag for dairy and produce, then swing past Hallertau Clevedon nearby.',
        stamps: ['Every Sunday', 'Clevedon', 'Free entry'],
        source: 'Clevedon Village Farmers Market',
        url: 'https://www.clevedonfarmersmarket.co.nz/'
      }
    })
  },
  {
    build: (isoDate) => ({
      matchRe: /central\s+flea/i,
      event: {
        id: `central-flea-market-${isoDate}`,
        date: isoDate,
        time: '8:00am–1:00pm',
        category: 'markets',
        title: 'Central Flea Market',
        venue: '170 Balmoral Rd',
        suburb: 'Balmoral',
        price: 'Free entry',
        blurb: 'Sunday morning flea market along Balmoral Road packed with vintage clothing, vinyl records, ceramics, and street food.',
        verdict: 'Best inner-suburb crate-digging and vintage browse — easy to pair with dumplings on Dominion Road.',
        tip: 'Runs weekly in summer (fortnightly in winter); arrive before 10am for the best vinyl and jacket racks.',
        stamps: ['Vintage & vinyl', 'Balmoral', 'Free entry'],
        source: 'Central Flea Market',
        url: 'https://www.centralflea.com/'
      }
    })
  }
];

export const WALK_COOLDOWN_DAYS = 90;
export const EVENTS_ONLY_BARS_EFFECTIVE = '2026-12-28';
const WALK_HISTORY_PATH = path.join(ROOT, 'walk-history.json');

const EVENT_SIGNAL_RE = /\b(gig|gigs|live\s+music|live\s+set|dj|djs|vinyl|jazz|band|acoustic|concert|show|launch|opening|pop-?up|takeover|party|tasting|tap\s*takeover|quiz|talk|comedy|screening|festival|special|one-?off|anniversary|edition|night\s+market|session|workshop)\b/i;

export function hasSpecificEventSignal(ev) {
  if (!ev || typeof ev !== 'object') return false;
  if (ev.category && ev.category !== 'food' && ev.category !== 'walks') return true;
  const text = `${ev.title || ''} ${ev.blurb || ''}`;
  return EVENT_SIGNAL_RE.test(text);
}

export function isRoutineBarWithoutEvent(ev) {
  if (!ev || typeof ev !== 'object') return false;
  if (/^runway-drink-/i.test(String(ev.id || ''))) return true;
  return isDrinkingEvent(ev) && !hasSpecificEventSignal(ev);
}

export function getWalkCanonicalKey(ev) {
  const raw = `${ev?.title || ''} ${ev?.venue || ''}`.toLowerCase();
  if (/rangitoto/.test(raw)) return 'rangitoto';
  if (/maungawhau|mt\s*eden|mount\s*eden/.test(raw)) return 'maungawhau';
  if (/[oō]manawanui/.test(raw)) return 'omanawanui';
  if (/north\s*head|maungauika/.test(raw)) return 'north-head';
  if (/mercer\s*bay/.test(raw)) return 'mercer-bay';
  if (/te\s*henga|bethells/.test(raw)) return 'te-henga';
  if (/maungakiekie|one\s*tree\s*hill/.test(raw)) return 'maungakiekie';
  if (/takarunga|mt\s*victoria|mount\s*victoria/.test(raw)) return 'takarunga';
  if (/waitekere|waitākere/.test(raw) && /cascade|falls/.test(raw)) return 'waitakere-falls';
  return String(ev?.title || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(walk|track|loop|summit|trail|hike|new\s*year'?s?\s*day|boxing\s*day|coastal|maunga|guided|morning|afternoon|evening|lava\s*caves)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function loadWalkHistory(filePath = WALK_HISTORY_PATH) {
  try {
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveWalkHistory(events, filePath = WALK_HISTORY_PATH) {
  const history = loadWalkHistory(filePath);
  for (const ev of events || []) {
    if (!ev || ev.category !== 'walks' || !/^\d{4}-\d{2}-\d{2}$/.test(ev.date || '')) continue;
    const key = getWalkCanonicalKey(ev);
    if (!key) continue;
    if (!history[key] || ev.date > history[key]) {
      history[key] = ev.date;
    }
  }
  fs.writeFileSync(filePath, `${JSON.stringify(history, null, 2)}\n`, 'utf8');
}

function isPoolItemOpenOnDate(item, isoDate, dow) {
  const mmdd = isoDate.slice(5);
  const isMajorHoliday = mmdd === '12-25' || mmdd === '01-01';
  if (isMajorHoliday) return item.category === 'walks';
  if (item.category === 'markets') return false; // Handled explicitly by verified market fixtures
  if (item.group === 'coffee' || item.group === 'eats' || item.group === 'books') return false; // Keep runway gap-filler event/culture focused
  if (isoDate >= EVENTS_ONLY_BARS_EFFECTIVE && isRoutineBarWithoutEvent(item)) return false; // No routine bars from next week on
  if (item.id === 'out-objectspace' || item.id === 'gallery-objectspace' || item.id === 'out-pah-homestead') {
    if (dow === 1) return false;
  }
  if (item.id === 'out-artspace' && (dow === 0 || dow === 1)) return false;
  if (item.id === 'drink-bar-martin' && dow === 1) return false;
  if ((item.id === 'drink-achos' || item.id === 'drink-the-bramble') && dow === 0) return false;
  if (item.id === 'drink-apero' && (dow === 0 || dow === 6)) return false;
  const untilIso = parseUntilDateIso(item.when);
  if (untilIso && isoDate > untilIso) return false;
  return true;
}

function buildRunwayEventFromPool(poolItem, isoDate, usedIds) {
  let id = `runway-${poolItem.id}-${isoDate}`;
  let suffix = 2;
  while (usedIds.has(id)) {
    id = `runway-${poolItem.id}-${isoDate}-${suffix++}`;
  }
  const time = poolItem.category === 'walks'
    ? 'Open all day'
    : poolItem.category === 'art'
      ? '10:00am–5:00pm'
      : poolItem.id === 'drink-urbanaut'
        ? 'From 4:00pm'
        : 'From 3:00pm';

  return {
    id,
    date: isoDate,
    time,
    category: poolItem.category,
    title: poolItem.title,
    venue: poolItem.venue,
    suburb: poolItem.suburb,
    price: poolItem.price,
    blurb: poolItem.blurb,
    verdict: poolItem.verdict,
    tip: poolItem.tip,
    stamps: Array.isArray(poolItem.stamps) && poolItem.stamps.length ? poolItem.stamps.slice(0, 3) : ['Always good', poolItem.suburb || 'Auckland', poolItem.price || 'Walk-in'],
    source: poolItem.source,
    url: poolItem.url
  };
}

export const MAX_DRINKING_PER_WEEK = 2;

export function isDrinkingEvent(ev) {
  if (!ev || typeof ev !== 'object') return false;
  if (ev.group === 'drinking') return true;
  if (ev.category !== 'food') return false;
  const text = `${ev.title || ''} ${ev.venue || ''} ${ev.blurb || ''} ${ev.verdict || ''} ${(Array.isArray(ev.stamps) ? ev.stamps.join(' ') : '')}`;
  return /\b(?:bar|bars|pub|pubs|tavern|brew(?:ery|pub|house)|taproom|alehouse|biergarten|wine\s*(?:bar|shop)|cocktail|rooftop|craft\s*beer|cask\s*beer|pours|drinks?)\b/i.test(text);
}

/**
 * Deterministic safety net: guarantees every single day across the full 21-day horizon
 * has at least `minPerDay` verified listings (default 2), preventing any "Quiet day" gaps
 * as the 14-day calendar rolls forward daily between Monday and Thursday runs.
 * Starting EVENTS_ONLY_BARS_EFFECTIVE (2026-12-28):
 *   - Drops routine bars without a specific event (gig/DJ/pop-up/tasting/etc.).
 *   - Enforces WALK_COOLDOWN_DAYS (90 days / once per quarter) per canonical walk.
 */
export function ensureFullHorizonCoverage(events, startIso, horizonDays = HORIZON_DAYS, anytimePool = [], minPerDay = 2) {
  const endIso = addDaysIso(startIso, horizonDays - 1);
  const usedIds = new Set();
  const kept = [];
  const walkHistory = loadWalkHistory();
  const seenWalkDates = new Map();
  const weekIdxForDate = (iso) => {
    const [sy, sm, sd] = startIso.split('-').map(Number);
    const [ey, em, ed] = iso.split('-').map(Number);
    const diffDays = Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86400000);
    return Math.max(0, Math.floor(diffDays / 7));
  };

  const orderedIncoming = (events || []).slice().sort((a, b) => (a?.date || '').localeCompare(b?.date || ''));
  for (const ev of orderedIncoming) {
    if (!ev || !ev.date || ev.date < startIso || ev.date > endIso) continue;
    // From next week on: skip routine bars without a specific event
    if (ev.date >= EVENTS_ONLY_BARS_EFFECTIVE && isRoutineBarWithoutEvent(ev)) continue;
    // From next week on: max once per quarter (90 days) per canonical walk
    if (ev.date >= EVENTS_ONLY_BARS_EFFECTIVE && ev.category === 'walks') {
      const wKey = getWalkCanonicalKey(ev);
      if (wKey) {
        const lastHist = walkHistory[wKey];
        const lastKept = seenWalkDates.get(wKey);
        const tooSoonHist = lastHist && lastHist < ev.date && Math.abs(daysBetweenIso(lastHist, ev.date)) < WALK_COOLDOWN_DAYS;
        const tooSoonKept = lastKept && Math.abs(daysBetweenIso(lastKept, ev.date)) < WALK_COOLDOWN_DAYS;
        if (tooSoonHist || tooSoonKept) continue;
        seenWalkDates.set(wKey, ev.date);
      }
    }
    let id = String(ev.id || '').trim() || `event-${ev.date}-${kept.length + 1}`;
    let n = 2;
    while (usedIds.has(id)) {
      id = `${ev.id}-${n++}`;
    }
    usedIds.add(id);
    kept.push({ ...ev, id });
  }

  // Enforce max 2 drinking/bar listings per 7-day week for pre-2026-12-28 dates
  const drinkingByWeek = new Map();
  for (const ev of kept) {
    if (!isDrinkingEvent(ev)) continue;
    const w = weekIdxForDate(ev.date);
    if (!drinkingByWeek.has(w)) drinkingByWeek.set(w, []);
    drinkingByWeek.get(w).push(ev);
  }
  const droppedDrinkingIds = new Set();
  for (const [, list] of drinkingByWeek.entries()) {
    if (list.length <= MAX_DRINKING_PER_WEEK) continue;
    // Prefer keeping real dated non-runway events over synthetic runway-bar-* fillers
    const ranked = [...list].sort((a, b) => {
      const aRunway = /^runway-bar-/i.test(a.id) ? 1 : 0;
      const bRunway = /^runway-bar-/i.test(b.id) ? 1 : 0;
      return aRunway - bRunway || (a.date || '').localeCompare(b.date || '');
    });
    for (const extra of ranked.slice(MAX_DRINKING_PER_WEEK)) {
      droppedDrinkingIds.add(extra.id);
    }
  }
  if (droppedDrinkingIds.size) {
    const filteredKept = kept.filter(ev => !droppedDrinkingIds.has(ev.id));
    kept.length = 0;
    kept.push(...filteredKept);
  }

  const byDate = new Map();
  for (let i = 0; i < horizonDays; i++) {
    byDate.set(addDaysIso(startIso, i), []);
  }
  const drinkingCountByWeek = new Map();
  for (const ev of kept) {
    if (byDate.has(ev.date)) byDate.get(ev.date).push(ev);
    if (isDrinkingEvent(ev)) {
      const w = weekIdxForDate(ev.date);
      drinkingCountByWeek.set(w, (drinkingCountByWeek.get(w) || 0) + 1);
    }
  }

  const lastUsedDayIdx = new Map();
  let poolCursor = 0;

  for (let dayIdx = 0; dayIdx < horizonDays; dayIdx++) {
    const isoDate = addDaysIso(startIso, dayIdx);
    const weekIdx = Math.floor(dayIdx / 7);
    const [y, m, d] = isoDate.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const dayList = byDate.get(isoDate);

    // Step 1: Ensure verified recurring weekly staples exist on matching days if day is light
    if (dayList.length < minPerDay) {
      for (const fixture of getRecurringFixturesForDate(isoDate, dow)) {
        if (dayList.length >= minPerDay) break;
        const alreadyThere = dayList.some(ev => fixture.matchRe.test(`${ev.title} ${ev.venue}`));
        if (!alreadyThere) {
          let id = fixture.event.id;
          let n = 2;
          while (usedIds.has(id)) id = `${fixture.event.id}-${n++}`;
          usedIds.add(id);
          const item = { ...fixture.event, id };
          dayList.push(item);
          kept.push(item);
        }
      }
    }

    // Step 2: Fill remaining runway slots from day-safe anytimePool items without weekly repeats
    const safePool = (anytimePool || []).filter(item => isPoolItemOpenOnDate(item, isoDate, dow));
    let guard = 0;
    while (dayList.length < minPerDay && safePool.length > 0 && guard < safePool.length * 2) {
      guard++;
      const weekDrinks = drinkingCountByWeek.get(weekIdx) || 0;
      const sortedCandidates = safePool
        .map((item, idx) => ({
          item,
          isDrink: isDrinkingEvent(item),
          order: (idx - (poolCursor % safePool.length) + safePool.length) % safePool.length,
          lastDay: lastUsedDayIdx.has(item.id) ? lastUsedDayIdx.get(item.id) : -999
        }))
        .filter(({ item, isDrink }) => {
          if (isDrink && weekDrinks >= MAX_DRINKING_PER_WEEK) return false;
          if (isoDate >= EVENTS_ONLY_BARS_EFFECTIVE && item.category === 'walks') {
            const wKey = getWalkCanonicalKey(item);
            if (wKey) {
              const lastHist = walkHistory[wKey];
              const lastKept = seenWalkDates.get(wKey);
              if (lastHist && lastHist < isoDate && Math.abs(daysBetweenIso(lastHist, isoDate)) < WALK_COOLDOWN_DAYS) return false;
              if (lastKept && Math.abs(daysBetweenIso(lastKept, isoDate)) < WALK_COOLDOWN_DAYS) return false;
            }
          }
          const titleKey = item.title.toLowerCase();
          return !dayList.some(ev =>
            (ev.title || '').toLowerCase().includes(titleKey) ||
            titleKey.includes((ev.title || '').toLowerCase()) ||
            (ev.url && item.url && ev.url === item.url)
          );
        });

      if (!sortedCandidates.length) break;

      // Prefer non-drinking items and items not used within the last 6 days
      const freshCandidates = sortedCandidates.filter(c => dayIdx - c.lastDay >= 6);
      const bucket = freshCandidates.length ? freshCandidates : sortedCandidates;
      bucket.sort((a, b) => (a.isDrink ? 1 : 0) - (b.isDrink ? 1 : 0) || a.lastDay - b.lastDay || a.order - b.order);

      const chosen = bucket[0].item;
      const synth = buildRunwayEventFromPool(chosen, isoDate, usedIds);
      usedIds.add(synth.id);
      dayList.push(synth);
      kept.push(synth);
      if (synth.category === 'walks') {
        const wKey = getWalkCanonicalKey(synth);
        if (wKey) seenWalkDates.set(wKey, isoDate);
      }
      if (isDrinkingEvent(synth)) {
        drinkingCountByWeek.set(weekIdx, (drinkingCountByWeek.get(weekIdx) || 0) + 1);
      }
      lastUsedDayIdx.set(chosen.id, dayIdx);
      poolCursor++;
    }
  }

  return kept.sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.id || '').localeCompare(b.id || ''));
}

const GENERIC_ANCHOR_WORDS = new Set([
  'auckland', 'tamaki', 'makaurau', 'summer', 'winter', 'spring', 'autumn',
  'market', 'markets', 'gallery', 'galleries', 'walk', 'walks', 'stroll', 'track',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'opening', 'programme', 'program', 'exhibition', 'exhibitions', 'event', 'events',
  'final', 'day', 'night', 'morning', 'afternoon', 'evening', 'weekend', 'edition',
  'music', 'live', 'craft', 'design', 'film', 'art', 'sport', 'free', 'show',
  'objectspace', 'gow langsford', 'gow langsford gallery', 'auckland art gallery',
  'artspace aotearoa', 'the powerstation', 'spark arena', 'eden park', 'academy cinemas'
]);

const NZ_ENGLISH_US_SPELLING_CHECKS = [
  { re: /\bneighborhoods?\b/i, fix: 'neighbourhood' },
  { re: /\b(?:city|town|arts?|community|shopping)\s+centers?\b/i, fix: 'centre' },
  { re: /\bcolors?\b/i, fix: 'colour' },
  { re: /\bharbors?\b/i, fix: 'harbour' }
];

function normalizeMatchText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .toLowerCase();
}

export function checkVenueScheduleRules(ev) {
  if (!ev || !/^\d{4}-\d{2}-\d{2}$/.test(ev.date || '')) return null;
  const dow = getDowIndex(ev.date);
  const dowName = DOW_LONG[dow];
  const combined = `${ev.title || ''} ${ev.venue || ''}`;

  if (/\bobjectspace\b/i.test(combined) && dow === 1) {
    return `Event ${ev.id} schedules Objectspace on ${dowName} (${ev.date}), but Objectspace is closed on Mondays (open Tue–Sun)`;
  }
  if (/\bartspace\s+aotearoa\b/i.test(combined) && (dow === 0 || dow === 1)) {
    return `Event ${ev.id} schedules Artspace Aotearoa on ${dowName} (${ev.date}), but Artspace is closed Sundays and Mondays (open Tue–Sat)`;
  }
  if (/\bgow\s+langsford\b/i.test(combined) && dow === 0) {
    return `Event ${ev.id} schedules Gow Langsford on ${dowName} (${ev.date}), but Gow Langsford is closed on Sundays`;
  }
  if (/academy\s+cinemas\s+\$5\s+wednesday/i.test(combined) && dow !== 3) {
    return `Event ${ev.id} schedules Academy Cinemas $5 Wednesdays on ${dowName} (${ev.date}) instead of Wednesday`;
  }
  if (/waiheke\s+ostend\s+saturday\s+market/i.test(combined) && dow !== 6) {
    return `Event ${ev.id} schedules Waiheke Ostend Saturday Market on ${dowName} (${ev.date}) instead of Saturday`;
  }
  if (/clevedon\s+village\s+farmers/i.test(combined) && dow !== 0) {
    return `Event ${ev.id} schedules Clevedon Village Farmers Market on ${dowName} (${ev.date}) instead of Sunday`;
  }
  return null;
}

/* ============================================================================
   CURATION ENGINE: HARD EXCLUSIONS, CONTENT BLOCKLIST, SIGNATURE BOOSTS,
   DEDUPLICATION & WEEKLY MIX AUDIT (CURATION_SPEC.md Parts 3, 4 & 5)
   ============================================================================ */

const HARD_EXCLUSION_RULES = [
  {
    name: 'online-only webinar',
    test(ev) {
      const venueSuburb = `${ev.venue || ''} ${ev.suburb || ''}`;
      const text = `${ev.title || ''} ${ev.blurb || ''} ${venueSuburb}`;
      if (/\bwatch\s+party\b/i.test(text)) return false;
      if (/^\s*(?:online|virtual|zoom|webinar|livestream)\s*$/i.test(ev.venue || '')) return true;
      if (/^\s*(?:online|virtual|remote)\s*$/i.test(ev.suburb || '')) return true;
      return /\b(?:online[- ]only|virtual\s+webinar|zoom\s+webinar|live\s+webinar)\b/i.test(text);
    }
  },
  {
    name: 'corporate sales pitch or seminar',
    test(ev) {
      const text = `${ev.title || ''} ${ev.blurb || ''} ${ev.verdict || ''}`;
      return /\b(?:property\s+investment\s+(?:roadshow|seminar|workshop)|crypto\s+(?:shill|trading\s+seminar)|multi[- ]level\s+marketing|\bmlm\b|b2b\s+lead[- ]?gen|networking\s+breakfast|sales\s+pitch\s+seminar|corporate\s+conference)\b/i.test(text);
    }
  },
  {
    name: 'generic recurring filler or theme party',
    test(ev) {
      const text = `${ev.title || ''} ${ev.blurb || ''}`;
      return /\b(?:weekly|standard|regular|tuesday|wednesday|thursday)\s+pub\s+quiz\b/i.test(text)
        || /\b(?:routine|weekly|regular|open)\s+karaoke\b/i.test(text)
        || /\bschool\s+holiday\s+(?:camp|programme|program)\b/i.test(text)
        || /\b(?:2000s|90s|80s|taylor\s+swift|pop)\s+(?:appreciation|throwback)\s+(?:party|night)\b/i.test(text);
    }
  },
  {
    name: 'generic mainstream touring (tribute/musicals/crossover)',
    test(ev) {
      const text = normalizeMatchText(`${ev.title || ''} ${ev.blurb || ''} ${ev.verdict || ''} ${(Array.isArray(ev.stamps) ? ev.stamps.join(' ') : '')}`);
      return /\b(?:tribute\s+(?:band|show|act|night)|musicals|musical\s+(?:theat(?:re|er)|show|comedy|production|spectacular|extravaganza|revue|adaptation|classic)|jukebox\s+musical|broadway\s+(?:musical|hit|show)|west\s+end\s+musical|rock\s+musical|pantomime|symphony\s+pop\s+crossover)\b/i.test(text);
    }
  },
  {
    name: 'family-oriented / kids-only show',
    test(ev) {
      const text = normalizeMatchText(`${ev.title || ''} ${ev.blurb || ''} ${ev.verdict || ''} ${(Array.isArray(ev.stamps) ? ev.stamps.join(' ') : '')}`);
      return /\b(?:family[- ]oriented|family\s+(?:show|spectacular|musical|entertainment)|kids[- ]?only|children'?s\s+(?:show|theatre|theater|musical)|school\s+holiday\s+(?:camp|show|programme))\b/i.test(text);
    }
  },
  {
    name: 'sold-out event',
    test(ev) {
      const statusText = `${ev.title || ''} ${ev.price || ''} ${(Array.isArray(ev.stamps) ? ev.stamps.join(' ') : '')}`;
      return /\bsold[\s-]+out\b/i.test(statusText);
    }
  },
  {
    name: 'blocked genre: dance / movement / circus / cirque',
    test(ev) {
      // Strip safe electronic/indie music idioms ("dance-punk", "dancefloor", "dance floor", "dance music") before checking
      const raw = normalizeMatchText(`${ev.title || ''} ${ev.blurb || ''} ${ev.verdict || ''} ${(Array.isArray(ev.stamps) ? ev.stamps.join(' ') : '')}`);
      const text = raw.replace(/\b(?:dance[- ]?punk|dance[- ]?floor|dance\s+music|indie\s+dance)\b/gi, '');
      return /\b(?:dance|dancing|dancer(?:s)?|ballet|choreograph(?:y|er|ed)|aerial(?:ist|s)?|acrobat(?:ics|s)?|trapeze|circus|cirque(?:\s+du\s+soleil)?|physical\s+theat(?:re|er)|ballroom|flamenco|tango|salsa\s+class)\b/i.test(text);
    }
  },
  {
    name: 'blocked genre: cabaret / burlesque / variety',
    test(ev) {
      const text = normalizeMatchText(`${ev.title || ''} ${ev.blurb || ''} ${ev.verdict || ''} ${(Array.isArray(ev.stamps) ? ev.stamps.join(' ') : '')}`);
      return /\b(?:cabaret|burlesque|boylesque|vaudeville|spiegeltent)\b/i.test(text);
    }
  },
  {
    name: 'blocked content: risqué / nudity / shock-value',
    test(ev) {
      // CRITICAL: Never rejects events solely for an R18 liquor-license tag
      const text = normalizeMatchText(`${ev.title || ''} ${ev.blurb || ''} ${ev.verdict || ''} ${(Array.isArray(ev.stamps) ? ev.stamps.join(' ') : '')}`);
      return /\b(?:nudity|full\s+frontal|partial\s+nudity|\bnude\b|risque|raunchy|erotic|sexual\s+content|\bkink\b|fetish|striptease|strip\s+show|explicit\s+adult)\b/i.test(text);
    }
  }
];

export function checkHardExclusions(ev) {
  if (!ev || typeof ev !== 'object') return null;
  for (const rule of HARD_EXCLUSION_RULES) {
    if (rule.test(ev)) {
      return `Event ${ev.id || ev.title} rejected by hard exclusion filter (${rule.name}) — see CURATION_SPEC.md Part 3`;
    }
  }
  return null;
}

const SYNTH_BOOST_RE = /\b(?:synth|synthesizer|synth[- ]?pop|modular|eurorack|darkwave|coldwave|minimal\s+synth|electro|analogu?e\s+synth|moog|drum\s+machine|korg|modfest|hardware\s+live\s+set)\b/i;
const PROJECTION_AV_BOOST_RE = /\b(?:projection\s+mapping|mapped\s+visuals|360(?:-?degree)?\s+dome|full[- ]?dome|planetarium|stardome|\bvj\b|video\s+feedback|live\s+visuals|audiovisual|\bav\s+set\b|light\s+installation|interactive\s+light|generative\s+visuals|laser\s+installation|la\s+lumiere)\b/i;

export function detectSignatureBoosts(ev) {
  if (!ev || typeof ev !== 'object') return { synth: false, projectionAv: false, boost: 0 };
  const text = normalizeMatchText(`${ev.title || ''} ${ev.venue || ''} ${ev.blurb || ''} ${ev.verdict || ''} ${(ev.stamps || []).join(' ')}`);
  const synth = SYNTH_BOOST_RE.test(text);
  const projectionAv = PROJECTION_AV_BOOST_RE.test(text);
  return { synth, projectionAv, boost: (synth || projectionAv) ? 2 : 0 };
}

/**
 * Normalizes date + title so cross-platform duplicates (e.g. a BIG FAN gig listed on
 * both UnderTheRadar and Resident Advisor as "Artist @ BIG FAN" vs "Artist") collapse cleanly.
 */
export function normalizeEventDedupeKey(date, title, venue = '') {
  const normTitle = normalizeMatchText(title || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+(?:@|at)\s+[a-z0-9'&\s-]+$/i, '')
    .replace(/\blive\b$/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const normVenueLead = normalizeMatchText(venue || '')
    .split(',')[0]
    .replace(/^the\s+/, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    titleKey: `${date}|${normTitle}`,
    venueTitleKey: normVenueLead ? `${date}|${normTitle}|${normVenueLead}` : `${date}|${normTitle}`
  };
}

const CENTRAL_SUBURB_RE = /\b(?:cbd|city\s+centre|city\s+center|auckland\s+central|central\s+auckland|britomart|viaduct|wynyard|commercial\s+bay|k['’]?\s*road|karangahape|ponsonby|lorne\s+st|aotea|st\s+kevin['’]?s|samoa\s+house|poynton\s+terrace)\b/i;
const UNDERGROUND_MUSIC_RE = /\b(?:audio\s+foundation|big\s+fan|creative\s+jazz|cjc|whammy|double\s+whammy|goblin|button\s+factory|hollywood\s+avondale|tuning\s+fork|undertheradar|resident\s+advisor|jazz|experimental|noise|improvised|punk|indie|diy|vinyl|hi-fi|dubstep|techno|bass|synth|modular|darkwave|underground|alleyway)\b/i;
const TALKS_TECH_MAKER_RE = /\b(?:luma|nz\s+tech|techevents|hackland|button\s+factory|creativemornings|k[oō]rero|artist\s+talk|talk|lecture|salon|ai\b|tech|maker|makerspace|electronics|3d\s+printing|founder|builder|co-working|writers\s+festival|gridakl)\b/i;
const CRAFT_WORKSHOP_MARKET_RE = /\b(?:workshop|ceramics|pottery|printmaking|zine|sewing|carving|w[aā]nanga|craft|open\s+studio|market|flea|car\s+boot|farmers|pop-up|studio\s+one|depot\s+artspace|corban\s+estate|te\s+tuhi|te\s+uru)\b/i;
const FILM_WILDCARD_RE = /\b(?:cinema|film|35mm|screening|retrospective|marathon|theatre|theater|comedy|spoken\s+word|poetry|improv|academy\s+cinemas|hollywood\s+avondale|film\s+society|nziff|stardome|full[- ]?dome|planetarium|projection|light\s+installation|la\s+lumiere|q\s+theatre|basement\s+theatre|fringe)\b/i;

const FESTIVAL_MATCHERS = [
  { key: 'Auckland Arts Festival', re: /\b(?:auckland\s+arts\s+festival|te\s+ahurei\s+toi|aaf\.co\.nz)\b/i },
  { key: 'Auckland Writers Festival', re: /\b(?:auckland\s+writers\s+festival|waituhi\s+o\s+tamaki|writersfestival\.co\.nz)\b/i },
  { key: 'NZIFF', re: /\b(?:nziff|new\s+zealand\s+international\s+film\s+festival)\b/i },
  { key: 'Auckland Fringe', re: /\b(?:auckland\s+fringe|aucklandfringe\.co\.nz)\b/i }
];

/**
 * Audits the upcoming 7-day window (Week 1) against CURATION_SPEC.md Parts 4 & 5
 * ("The Mix Rules", Signature Boosts, Festival Cap Rule & Geographic Spread Rule).
 */
export function auditWeeklyMix(events, startIso) {
  const week1End = addDaysIso(startIso, 6);
  const week1 = (events || []).filter(ev => ev && ev.date >= startIso && ev.date <= week1End);

  let music = 0;
  let undergroundMusic = 0;
  let art = 0;
  let talksTechMaker = 0;
  let craftWorkshopMarket = 0;
  let filmWildcard = 0;
  let synthAv = 0;
  let centralCount = 0;
  let outerCount = 0;
  const festivalCounts = {};

  for (const ev of week1) {
    const text = normalizeMatchText(`${ev.title || ''} ${ev.venue || ''} ${ev.blurb || ''} ${ev.source || ''} ${ev.url || ''} ${(ev.stamps || []).join(' ')}`);
    const loc = `${ev.suburb || ''} ${ev.venue || ''}`;

    if (ev.category === 'music') {
      music++;
      if (UNDERGROUND_MUSIC_RE.test(text)) undergroundMusic++;
    }
    if (ev.category === 'art') art++;
    if (ev.category === 'talks' || TALKS_TECH_MAKER_RE.test(text)) talksTechMaker++;
    if (ev.category === 'markets' || CRAFT_WORKSHOP_MARKET_RE.test(text)) craftWorkshopMarket++;
    if (ev.category === 'film' || FILM_WILDCARD_RE.test(text)) filmWildcard++;
    if (detectSignatureBoosts(ev).boost > 0) synthAv++;

    for (const fest of FESTIVAL_MATCHERS) {
      if (fest.re.test(text)) {
        festivalCounts[fest.key] = (festivalCounts[fest.key] || 0) + 1;
      }
    }

    if (CENTRAL_SUBURB_RE.test(loc)) {
      centralCount++;
    } else if (ev.suburb && !/^auckland$/i.test(ev.suburb.trim())) {
      outerCount++;
    }
  }

  const total = week1.length;
  const centralSharePct = total ? Math.round((centralCount / total) * 100) : 0;
  const gaps = [];

  if (music < 2) gaps.push(`Needs ${2 - music} more Music/Nightlife event(s) in Week 1 (currently ${music}/2)`);
  if (undergroundMusic < 1) gaps.push('Needs at least 1 underground/experimental/synth/jazz/DIY gig in Week 1 (e.g. UTR, Audio Foundation, BIG FAN, CJC, Whammy, Goblin, Tuning Fork)');
  if (art < 1) gaps.push('Needs at least 1–2 Art/Design/Exhibition picks in Week 1 (prioritise openings, late nights, or artist-run spaces)');
  if (talksTechMaker < 1) gaps.push('Needs at least 1 Talk/Tech/Maker/Ideas event in Week 1 (e.g. Luma, NZ Tech Events, Hackland, Button Factory, gallery kōrero, Writers Fest)');
  if (craftWorkshopMarket < 1) gaps.push('Needs at least 1 Hands-On Craft/Workshop/Market event in Week 1 (e.g. ceramics, printmaking, zine-making, Studio One, DEPOT, Corban Estate, Central Flea, Grey Lynn Car Boot, Clevedon)');
  if (filmWildcard < 1) gaps.push('Needs at least 1 Indie Film/Full-Dome/Wildcard event in Week 1 (e.g. Hollywood Avondale, Academy Cinemas, AFS, NZIFF, Stardome, MOTAT, Q/Basement Theatre)');
  if (centralSharePct > 50) gaps.push(`Geographic spread too central (${centralSharePct}% CBD/K' Road/Ponsonby; target <= 50%) — add suburban/outer picks`);
  if (outerCount < 3) gaps.push(`Needs ${3 - outerCount} more outer/suburban picks in Week 1 (currently ${outerCount}/3 — e.g. Epsom, Morningside, Avondale, Grey Lynn, Western Springs, Devonport, Pakuranga, Henderson, Titirangi, Hobsonville, Waiheke, Helensville)`);

  for (const [festName, count] of Object.entries(festivalCounts)) {
    if (count > 3) {
      gaps.push(`Festival Cap exceeded: ${festName} has ${count} Week 1 picks (cap at 2–3 per issue so grassroots listings stay visible)`);
    }
  }

  return {
    total,
    quotas: { music, undergroundMusic, art, talksTechMaker, craftWorkshopMarket, filmWildcard, synthAv },
    festivalCounts,
    centralCount,
    outerCount,
    centralSharePct,
    gaps
  };
}

function extractEventAnchors(title) {
  const cleaned = String(title || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(at|in|on)\s+the\s+[a-z0-9'’\s]+$/i, '')
    .trim();

  const segments = cleaned
    .split(/[:|—–]|\s+(?:at|vs\.?|by|with|×)\s+/i)
    .map(s => s.replace(/\blive\b$/i, '').replace(/^(?:the\s+)/i, '').trim())
    .filter(Boolean);

  const anchors = new Set();
  for (const seg of [cleaned, ...segments]) {
    const norm = normalizeMatchText(seg).replace(/[^a-z0-9'&\s-]/g, ' ').replace(/\s+/g, ' ').trim();
    if (norm.length < 5 || GENERIC_ANCHOR_WORDS.has(norm)) continue;
    anchors.add(norm);
    // Also add concise 2-word lead for multi-word artist/event names like "miles warren watercolours" -> "miles warren"
    const words = norm.split(' ');
    if (words.length >= 3) {
      const lead2 = words.slice(0, 2).join(' ');
      if (lead2.length >= 7 && !GENERIC_ANCHOR_WORDS.has(lead2)) {
        anchors.add(lead2);
      }
    }
  }
  return [...anchors];
}

const BANNED_BROCHURE_PHRASES = [
  /\bstep(?:s|ping)?\s+up\s+a\s+gear\b/i,
  /\bmidweek\s+routines?\s+cent(?:re|er)s?\s+around\b/i,
  /\bas\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+arrives\b/i,
  /\bweekend\s+momentum\s+builds\b/i,
  /\bbrings?\s+bustling\s+morning\s+trade\b/i,
  /\bthe\s+week\s+concludes\b/i,
  /\bvibrant\s+tapestry\b/i,
  /\bunmissable\b/i
];

const SHORT_TO_LONG_DOW = {
  sun: 'sunday', mon: 'monday', tue: 'tuesday', wed: 'wednesday',
  thu: 'thursday', fri: 'friday', sat: 'saturday'
};

/**
 * Fact-checks the Weekly Roundup article against the actual calendar events:
 * 1. Enforces New Zealand English spelling and bans stiff brochure clichés in roundup prose.
 * 2. Verifies every weekday ("Monday".."Sunday" and day-bullet headings like "**Tue 15 Dec — ...:**")
 *    and explicit date ("12 December") paired with an event matches the event's real NZ calendar date.
 */
export function validateRoundupAccuracy(data, buzzbank = null) {
  const errors = [];
  const art = data?.articles?.[0];
  if (!art) return errors;

  const proseBlocks = [art.title || '', art.excerpt || '', ...(art.paragraphs || [])];
  const fullProse = proseBlocks.join(' ');

  // 1. Check NZ English spelling in roundup prose
  for (const { re, fix } of NZ_ENGLISH_US_SPELLING_CHECKS) {
    const m = fullProse.match(re);
    if (m) {
      errors.push(`Weekly roundup uses US spelling "${m[0]}" — use NZ English "${fix}"`);
    }
  }

  // 1b. Check stiff brochure clichés banned by TONE_OF_VOICE.md
  for (const re of BANNED_BROCHURE_PHRASES) {
    const m = fullProse.match(re);
    if (m) {
      errors.push(`Weekly roundup uses banned brochure cliché "${m[0]}" — rewrite naturally per TONE_OF_VOICE.md`);
    }
  }

  // 2. Build anchor -> valid weekdays & day-of-month sets across all scheduled events
  const anchorMap = new Map();
  for (const ev of (data.events || [])) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.date || '')) continue;
    const dow = DOW_LONG[getDowIndex(ev.date)].toLowerCase();
    const dayNum = Number(ev.date.slice(8, 10));
    const monShort = MON_SHORT_LIST[Number(ev.date.slice(5, 7)) - 1].toLowerCase();

    for (const anchor of extractEventAnchors(ev.title)) {
      if (!anchorMap.has(anchor)) {
        anchorMap.set(anchor, {
          sampleTitle: ev.title,
          validDows: new Set(),
          validDates: new Set(),
          validDayMons: new Set()
        });
      }
      const entry = anchorMap.get(anchor);
      entry.validDows.add(dow);
      entry.validDates.add(ev.date);
      entry.validDayMons.add(`${dayNum} ${monShort}`);
    }
  }

  // Enrich anchors with any event whose full normalized title contains the anchor phrase
  // (e.g. "Urbanaut Brewing Co." matches "Urbanaut Brewing Co. Taproom & Burgernaut").
  for (const ev of (data.events || [])) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.date || '')) continue;
    const normTitle = normalizeMatchText(ev.title || '');
    const dow = DOW_LONG[getDowIndex(ev.date)].toLowerCase();
    const dayNum = Number(ev.date.slice(8, 10));
    const monShort = MON_SHORT_LIST[Number(ev.date.slice(5, 7)) - 1].toLowerCase();
    for (const [anchor, entry] of anchorMap.entries()) {
      const escaped = anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(normTitle)) {
        entry.validDows.add(dow);
        entry.validDates.add(ev.date);
        entry.validDayMons.add(`${dayNum} ${monShort}`);
      }
    }
  }

  const weekdayRe = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi;
  const dateNumRe = /\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi;
  const dayBulletHeadRe = /^(?:[-*•]\s+)?\*{0,2}(mon|tue|wed|thu|fri|sat|sun)\s+(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i;

  // Inspect paragraph & excerpt clauses
  const bodyBlocks = [art.excerpt || '', ...(art.paragraphs || [])];
  const reported = new Set();

  for (const block of bodyBlocks) {
    const trimmed = String(block).trim();

    // Skip optional early-warning "Book ahead:" paragraph (references 2–4 weeks out, outside Week 1)
    if (/^\*{0,2}book\s+ahead:/i.test(trimmed)) continue;

    // 2a. Day-by-day bullet check: "**Tue 15 Dec — Gallery hopping:** ..."
    const headMatch = trimmed.match(dayBulletHeadRe);
    if (headMatch) {
      const bulletDow = SHORT_TO_LONG_DOW[headMatch[1].toLowerCase()];
      const bulletDayMon = `${Number(headMatch[2])} ${headMatch[3].toLowerCase()}`;
      const normBlock = normalizeMatchText(trimmed);

      for (const [anchor, info] of anchorMap.entries()) {
        const escaped = anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const anchorRe = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`);
        if (!anchorRe.test(normBlock)) continue;

        if (!info.validDows.has(bulletDow) || !info.validDayMons.has(bulletDayMon)) {
          const key = `bullet|${info.sampleTitle}|${bulletDow}|${bulletDayMon}`;
          if (!reported.has(key)) {
            reported.add(key);
            const expected = [...info.validDows].map(d => d[0].toUpperCase() + d.slice(1)).join('/');
            const dates = [...info.validDates].join(', ');
            errors.push(`Weekly roundup day-bullet mismatch: "${info.sampleTitle}" is on ${expected} (${dates}), but appears under "${headMatch[1]} ${headMatch[2]} ${headMatch[3]}"`);
          }
        }
      }
      continue;
    }

    // 2b. Prose sentence/clause check
    const sentences = trimmed.split(/(?<=[.!?])\s+/);
    for (const sentence of sentences) {
      const clauses = sentence.split(/[,;—–]|\b(?:and|while|before|after|then)\b/i);
      for (const rawClause of clauses) {
        const clause = normalizeMatchText(rawClause);
        if (!clause.trim()) continue;

        const foundDows = [...clause.matchAll(weekdayRe)].map(m => m[1].toLowerCase());
        const foundDates = [...clause.matchAll(dateNumRe)].map(m => `${Number(m[1])} ${m[2].slice(0, 3).toLowerCase()}`);
        if (!foundDows.length && !foundDates.length) continue;

        for (const [anchor, info] of anchorMap.entries()) {
          const escaped = anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const anchorRe = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`);
          if (!anchorRe.test(clause)) continue;

          if (foundDows.length && !foundDows.some(d => info.validDows.has(d))) {
            const key = `dow|${info.sampleTitle}|${foundDows.join(',')}`;
            if (!reported.has(key)) {
              reported.add(key);
              const expected = [...info.validDows].map(d => d[0].toUpperCase() + d.slice(1)).join('/');
              const dates = [...info.validDates].join(', ');
              errors.push(`Weekly roundup weekday mismatch: "${info.sampleTitle}" is on ${expected} (${dates}), but clause says "${rawClause.trim()}"`);
            }
          }

          if (foundDates.length && !foundDates.some(dm => info.validDayMons.has(dm))) {
            const key = `date|${info.sampleTitle}|${foundDates.join(',')}`;
            if (!reported.has(key)) {
              reported.add(key);
              const dates = [...info.validDates].join(', ');
              errors.push(`Weekly roundup date mismatch: "${info.sampleTitle}" is on ${dates}, but clause says "${rawClause.trim()}"`);
            }
          }
        }
      }
    }
  }

  // 3. Ensure previously retired buzzwords are never reused
  if (buzzbank && Array.isArray(buzzbank.used)) {
    for (const item of buzzbank.used) {
      if (!item?.term) continue;
      // Allow the term used on the currently published edition's own date during --validate-only
      if (item.usedDate && item.usedDate === data.calendarStart) continue;
      if (buzzwordMatchesText(item.term, fullProse)) {
        errors.push(`Weekly roundup reuses retired buzzword "${item.term}" (already used on ${item.usedDate || 'an earlier edition'}) — pick an unused term from buzzbank.json`);
      }
    }
  }

  return errors;
}

/* ============================================================================
   AUTO-ROTATING DEADPAN BUZZWORD BANK (buzzbank.json <-> TONE_OF_VOICE.md)
   ============================================================================ */

export function daysBetweenIso(isoA, isoB) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoA || '') || !/^\d{4}-\d{2}-\d{2}$/.test(isoB || '')) return 999;
  const [ya, ma, da] = isoA.split('-').map(Number);
  const [yb, mb, db] = isoB.split('-').map(Number);
  return Math.floor((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

export function loadBuzzbank(bankPath = BUZZBANK_PATH) {
  if (!fs.existsSync(bankPath)) {
    return { lastReplenishedIso: '', targetSize: 8, maxUnusedDays: 90, available: [], used: [] };
  }
  const parsed = JSON.parse(fs.readFileSync(bankPath, 'utf8'));
  return {
    lastReplenishedIso: String(parsed.lastReplenishedIso || ''),
    targetSize: Number(parsed.targetSize) || 8,
    maxUnusedDays: Number(parsed.maxUnusedDays) || 90,
    available: Array.isArray(parsed.available) ? parsed.available : [],
    used: Array.isArray(parsed.used) ? parsed.used : []
  };
}

export function buzzwordMatchesText(term, text) {
  const cleanTerm = String(term || '').trim();
  const haystack = String(text || '');
  if (!cleanTerm || !haystack) return false;
  if (cleanTerm.startsWith('-')) {
    const suffix = cleanTerm.slice(1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b[a-z0-9]+-?${suffix}\\b`, 'i').test(haystack);
  }
  const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(haystack);
}

export function detectUsedBuzzwords(available, article) {
  if (!Array.isArray(available) || !article) return [];
  const text = [article.title || '', article.excerpt || '', ...(article.paragraphs || [])].join(' ');
  return available.filter(item => buzzwordMatchesText(item.term, text));
}

export function needsBuzzbankReplenish(bank, todayIso) {
  const target = bank.targetSize || 8;
  const weeklyDue = !bank.lastReplenishedIso || daysBetweenIso(bank.lastReplenishedIso, todayIso) >= 7;
  const projectedRemaining = Math.max(0, (bank.available?.length || 0) - 1);
  if (weeklyDue) {
    // Runs twice a week (Mon & Thu), so weekly replenishment adds at least 2 fresh terms
    // (or enough to return to targetSize) so the bank never runs dry or goes stale.
    const countNeeded = Math.min(4, Math.max(2, target - projectedRemaining));
    return { shouldReplenish: true, weeklyDue: true, countNeeded };
  }
  if (projectedRemaining < target - 1) {
    const countNeeded = Math.min(3, Math.max(1, target - projectedRemaining));
    return { shouldReplenish: true, weeklyDue: false, countNeeded };
  }
  return { shouldReplenish: false, weeklyDue: false, countNeeded: 0 };
}

export function updateBuzzbankAfterRun(bank, fresh, article, nz) {
  const next = {
    lastReplenishedIso: bank.lastReplenishedIso || nz.todayIso,
    targetSize: bank.targetSize || 8,
    maxUnusedDays: bank.maxUnusedDays || 90,
    available: (bank.available || []).map(x => ({ ...x })),
    used: (bank.used || []).map(x => ({ ...x }))
  };

  // 1. Auto-remove any buzzword used in this issue (declared by Gemini OR detected in prose)
  const declared = cleanStr(fresh?.usedBuzzword).toLowerCase();
  const detectedTerms = new Set(detectUsedBuzzwords(next.available, article).map(x => x.term.toLowerCase()));
  if (declared) detectedTerms.add(declared);

  const removedTerms = [];
  next.available = next.available.filter(item => {
    const low = String(item.term || '').toLowerCase();
    if (detectedTerms.has(low)) {
      removedTerms.push(item.term);
      if (!next.used.some(u => String(u.term || '').toLowerCase() === low)) {
        next.used.unshift({
          term: item.term,
          usedDate: nz.todayIso,
          edition: nz.week1Label
        });
      }
      return false;
    }
    return true;
  });

  // 2. Retire stale unused terms (> maxUnusedDays) on weekly refresh so the bank stays current
  const { shouldReplenish, weeklyDue } = needsBuzzbankReplenish(bank, nz.todayIso);
  const retiredStale = [];
  if (weeklyDue) {
    next.available = next.available.filter(item => {
      const age = item.addedDate ? daysBetweenIso(item.addedDate, nz.todayIso) : 0;
      if (age > next.maxUnusedDays) {
        retiredStale.push(item.term);
        const low = String(item.term || '').toLowerCase();
        if (!next.used.some(u => String(u.term || '').toLowerCase() === low)) {
          next.used.unshift({
            term: item.term,
            usedDate: nz.todayIso,
            edition: `Retired (unused >${next.maxUnusedDays}d)`
          });
        }
        return false;
      }
      return true;
    });
  }

  // 3. Add newly proposed fresh buzzwords (deduped against available + used, safety-checked)
  const addedTerms = [];
  const seenLower = new Set([
    ...next.available.map(x => String(x.term || '').toLowerCase()),
    ...next.used.map(x => String(x.term || '').toLowerCase())
  ]);
  const incoming = Array.isArray(fresh?.newBuzzwords) ? fresh.newBuzzwords : [];
  for (const raw of incoming) {
    const term = cleanStr(raw?.term).replace(/^["'“”*]+|["'“”*]+$/g, '').trim();
    const meaning = cleanStr(raw?.meaning).replace(/\.$/, '');
    const useCase = cleanStr(raw?.useCase).replace(/\.$/, '');
    if (!term || term.length < 2 || term.length > 32 || /[\r\n"*`]/.test(term)) continue;
    if (!meaning || !useCase) continue;
    const low = term.toLowerCase();
    if (seenLower.has(low)) continue;
    const combined = `${term} ${meaning} ${useCase}`;
    if (BANNED_PATTERNS.some(re => re.test(combined))) continue;
    seenLower.add(low);
    next.available.push({ term, meaning, useCase, addedDate: nz.todayIso });
    addedTerms.push(term);
  }

  if (addedTerms.length > 0 && shouldReplenish) {
    next.lastReplenishedIso = nz.todayIso;
  }

  // Keep active list crisp (cap at targetSize + 2)
  const maxActive = next.targetSize + 2;
  if (next.available.length > maxActive) {
    next.available = next.available.slice(-maxActive);
  }

  return { bank: next, removedTerms, retiredStale, addedTerms };
}

export function renderBuzzbankMarkdown(bank) {
  const avail = bank.available || [];
  const recentUsed = (bank.used || []).slice(0, 12);
  const lines = [`### Available Now (${avail.length})`];
  for (const item of avail) {
    lines.push(`* **${item.term}** — ${item.meaning} *(${item.useCase})*.`);
  }
  lines.push('');
  lines.push('### Recently Retired (Do Not Reuse)');
  if (!recentUsed.length) {
    lines.push('* *(None yet)*');
  } else {
    for (const u of recentUsed) {
      lines.push(`* ~~${u.term}~~ *(used ${u.usedDate}${u.edition ? ` — ${u.edition}` : ''})*`);
    }
  }
  return lines.join('\n');
}

export function writeBuzzbankAndSyncToneGuide(bank, bankPath = BUZZBANK_PATH, tonePath = TONE_GUIDE_PATH) {
  fs.writeFileSync(bankPath, `${JSON.stringify(bank, null, 2)}\n`, 'utf8');
  if (!fs.existsSync(tonePath)) return;
  const md = fs.readFileSync(tonePath, 'utf8');
  const startMarker = '<!-- BUZZBANK:START -->';
  const endMarker = '<!-- BUZZBANK:END -->';
  const startIdx = md.indexOf(startMarker);
  const endIdx = md.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) return;
  const updated = `${md.slice(0, startIdx + startMarker.length)}\n${renderBuzzbankMarkdown(bank)}\n${md.slice(endIdx)}`;
  if (updated !== md) {
    fs.writeFileSync(tonePath, updated, 'utf8');
  }
}

export function validatePayload(data, expectedStart, expectedHorizonEnd, requiredCatKeys, expectedHorizonDays = HORIZON_DAYS, buzzbank = null) {
  const errors = [];
  if (!data || typeof data !== 'object') throw new Error('Payload is not an object');

  if (data.calendarStart !== expectedStart) {
    errors.push(`calendarStart is "${data.calendarStart}", expected "${expectedStart}"`);
  }
  if (data.calendarDays !== VISIBLE_DAYS) {
    errors.push(`calendarDays must be ${VISIBLE_DAYS} (got ${data.calendarDays})`);
  }
  const actualHorizon = data.horizonDays || data.calendarDays || VISIBLE_DAYS;
  if (actualHorizon < expectedHorizonDays) {
    errors.push(`horizonDays must be at least ${expectedHorizonDays} for zero-gap runway buffering (got ${actualHorizon})`);
  }

  const catKeys = Object.keys(data.categories || {});
  for (const k of requiredCatKeys) {
    if (!catKeys.includes(k)) errors.push(`Missing required category "${k}"`);
  }

  const minEvents = Math.max(24, expectedHorizonDays);
  const eventsByDate = new Map();
  if (!Array.isArray(data.events) || data.events.length < minEvents) {
    errors.push(`events must have at least ${minEvents} listings across ${expectedHorizonDays} days (got ${data.events?.length ?? 0})`);
  } else {
    const seenIds = new Set();
    for (const ev of data.events) {
      if (!ev.id || seenIds.has(ev.id)) errors.push(`Missing or duplicate event id: ${ev.id}`);
      seenIds.add(ev.id);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.date || '')) {
        errors.push(`Invalid date format on ${ev.id}: ${ev.date}`);
      } else if (ev.date < expectedStart || ev.date > expectedHorizonEnd) {
        errors.push(`Event ${ev.id} date ${ev.date} outside ${expectedStart}..${expectedHorizonEnd}`);
      } else {
        eventsByDate.set(ev.date, (eventsByDate.get(ev.date) || 0) + 1);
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
      const venueErr = checkVenueScheduleRules(ev);
      if (venueErr) errors.push(venueErr);
      const exclusionErr = checkHardExclusions(ev);
      if (exclusionErr) errors.push(exclusionErr);
    }

    // Hard zero-quiet-day guardrail across every single day of the curated horizon
    for (let i = 0; i < expectedHorizonDays; i++) {
      const iso = addDaysIso(expectedStart, i);
      if (!eventsByDate.get(iso)) {
        errors.push(`Zero events scheduled for ${iso} — every day in the ${expectedHorizonDays}-day horizon must have at least 1 listing`);
      }
    }

    // Hard drinking/bar cap: max 2 drinking listings per 7-day calendar week
    const [sy, sm, sd] = expectedStart.split('-').map(Number);
    const drinkingPerWeek = new Map();
    for (const ev of data.events) {
      if (!isDrinkingEvent(ev) || !/^\d{4}-\d{2}-\d{2}$/.test(ev.date || '')) continue;
      const [ey, em, ed] = ev.date.split('-').map(Number);
      const wIdx = Math.max(0, Math.floor(Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86400000) / 7));
      if (!drinkingPerWeek.has(wIdx)) drinkingPerWeek.set(wIdx, []);
      drinkingPerWeek.get(wIdx).push(`${ev.date} ${ev.title}`);
    }
    for (const [wIdx, items] of drinkingPerWeek.entries()) {
      if (items.length > MAX_DRINKING_PER_WEEK) {
        errors.push(`Week ${wIdx + 1} has ${items.length} drinking/bar listings (max ${MAX_DRINKING_PER_WEEK} per week): ${items.join('; ')}`);
      }
    }
  }

  if (!Array.isArray(data.bookAhead) || data.bookAhead.length < 4) {
    errors.push(`bookAhead must have at least 4 upcoming items (got ${data.bookAhead?.length ?? 0})`);
  } else {
    for (const ba of data.bookAhead) {
      const blocked = checkHardExclusions(ba);
      if (blocked) errors.push(`bookAhead: ${blocked}`);
    }
  }
  if (!Array.isArray(data.anytime) || data.anytime.length !== 12) {
    errors.push(`anytime (Always good) must contain exactly 12 cards (got ${data.anytime?.length ?? 0})`);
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
    errors.push(...validateRoundupAccuracy(data, buzzbank));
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

/* Deterministic fortnightly 12-card selector (3 coffee, 3 drinking, 2 eats, 2 books, 2 out & about)
   anchored at 2026-12-07 so each 14-day window smoothly rotates the Always Good pool. */
export function selectFortnightlyAnytime(pool, todayIso) {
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
    ...pickFromGroup('coffee', 3),
    ...pickFromGroup('drinking', 3),
    ...pickFromGroup('eats', 2),
    ...pickFromGroup('books', 2),
    ...pickFromGroup('out', 2)
  ].slice(0, 12);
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

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function requestGemini({ model, prompt, useSearch }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set.');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.25,
      maxOutputTokens: 16384
    }
  };
  if (useSearch) {
    body.tools = [{ google_search: {} }];
  } else {
    body.generationConfig.responseMimeType = 'application/json';
  }

  const maxTransientAttempts = 2;
  for (let attempt = 1; attempt <= maxTransientAttempts; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(110000)
    });

    if (!res.ok) {
      const errText = await res.text();
      const err = new Error(`Gemini (${model}, search=${useSearch}) HTTP ${res.status}: ${errText.slice(0, 300)}`);
      err.status = res.status;
      if ((res.status === 503 || res.status === 429) && attempt < maxTransientAttempts) {
        const delayMs = attempt * 5000;
        console.log(`Transient HTTP ${res.status} on ${model}, retrying in ${delayMs / 1000}s...`);
        await sleep(delayMs);
        continue;
      }
      throw err;
    }

    const json = await res.json();
    const candidate = json?.candidates?.[0];
    const finishReason = candidate?.finishReason || 'UNKNOWN';
    const parts = candidate?.content?.parts || [];
    const text = parts.map(p => p.text || '').join('\n');
    if (!text.trim()) {
      throw new Error(`Empty response from ${model} (finishReason=${finishReason}): ${JSON.stringify(json).slice(0, 300)}`);
    }
    if (finishReason === 'MAX_TOKENS') {
      throw new Error(`Truncated response from ${model} (finishReason=MAX_TOKENS, chars=${text.length})`);
    }
    return text;
  }
}

async function callGeminiWithFallback(prompt, validateCandidate) {
  const attempts = [];
  const preferSearch = process.env.ENABLE_SEARCH_GROUNDING === 'true';

  for (const model of MODEL_CANDIDATES) {
    const modes = preferSearch ? [true, false] : [false];
    for (const useSearch of modes) {
      let currentPrompt = prompt;
      for (let fixAttempt = 0; fixAttempt < 2; fixAttempt++) {
        try {
          console.log(`Calling Gemini model=${model} search=${useSearch}${fixAttempt ? ' (correction retry)' : ''}...`);
          const responseText = await requestGemini({ model, prompt: currentPrompt, useSearch });
          const parsed = extractJsonObject(responseText);
          const hasEventPayload = Array.isArray(parsed?.addEvents) || Array.isArray(parsed?.events);
          const hasArticle = Array.isArray(parsed?.articles) && parsed.articles.length === 1;
          if (!parsed || !hasEventPayload || !hasArticle) {
            throw new Error(`Parsed JSON from ${model} missing addEvents/events or articles[0]`);
          }
          if (typeof validateCandidate === 'function') {
            return validateCandidate(parsed);
          }
          return parsed;
        } catch (err) {
          const msg = err.message || String(err);
          console.log(`Attempt failed (${model}, search=${useSearch}): ${msg}`);
          attempts.push(`${model} (search=${useSearch}): ${msg}`);

          // If JSON parsed cleanly but tripped editorial/roundup fact-check validation, give the same model one targeted self-correction pass
          if (fixAttempt === 0 && msg.startsWith('Validation failed:')) {
            currentPrompt = `${prompt}\n\nIMPORTANT — YOUR PREVIOUS DRAFT FAILED FACT-CHECK VALIDATION:\n${msg}\n\nFix every single error listed above using the exact weekdays from WEEK_1_ROUNDUP_TRUTH_TABLE, New Zealand English spelling, and TONE_OF_VOICE.md (zero brochure clichés), then output ONLY the corrected compact JSON object.`;
            continue;
          }
          break;
        }
      }
    }
  }
  throw new Error(`All Gemini attempts failed:\n${attempts.join('\n')}`);
}

const VALID_CATEGORIES = new Set(['music', 'art', 'talks', 'film', 'sport', 'food', 'markets', 'walks']);

function cleanStr(v) {
  return typeof v === 'string' ? v.trim() : '';
}

export function mergeDeltaEvents(existingEvents, fresh, startIso, horizonDays = HORIZON_DAYS, bookAheadItems = []) {
  const endIso = addDaysIso(startIso, horizonDays - 1);
  const removeSet = new Set(Array.isArray(fresh?.removeEventIds) ? fresh.removeEventIds : []);
  const preserved = (existingEvents || []).filter(ev =>
    ev && ev.date >= startIso && ev.date <= endIso && !removeSet.has(ev.id)
  );

  // Support both compact delta mode (addEvents) and legacy full-list mode (events)
  const incoming = Array.isArray(fresh?.addEvents)
    ? fresh.addEvents
    : (Array.isArray(fresh?.events) ? fresh.events : []);

  const merged = [...preserved];
  const seenKeys = new Set();
  for (const ev of merged) {
    const { titleKey, venueTitleKey } = normalizeEventDedupeKey(ev.date, ev.title, ev.venue);
    seenKeys.add(titleKey);
    seenKeys.add(venueTitleKey);
  }
  const seenIds = new Set(merged.map(ev => ev.id));

  const appendNormalized = (raw, fallbackIdPrefix = 'event') => {
    if (!raw || typeof raw !== 'object') return;
    const date = cleanStr(raw.date);
    const title = cleanStr(raw.title);
    const venue = cleanStr(raw.venue);
    const category = cleanStr(raw.category);
    const url = cleanStr(raw.url);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < startIso || date > endIso) return;
    if (!title || !venue || !VALID_CATEGORIES.has(category) || !/^https?:\/\//.test(url)) return;

    // Skip any incoming addition that violates known fixed Auckland venue closed days
    if (checkVenueScheduleRules({ id: raw.id || title, date, title, venue })) return;

    // Auto-discard any incoming addition matching CURATION_SPEC.md Section 2 Hard Exclusions
    if (checkHardExclusions({ ...raw, date, title, venue, category, url })) return;

    // From next week on (2026-12-28): keep calendar focused on events; skip routine bars without a gig/event
    if (date >= EVENTS_ONLY_BARS_EFFECTIVE && isRoutineBarWithoutEvent({ ...raw, date, title, venue, category, url })) return;

    // Cross-platform deduplication (e.g. same gig listed on both UTR and RA)
    const { titleKey, venueTitleKey } = normalizeEventDedupeKey(date, title, venue);
    if (seenKeys.has(titleKey) || seenKeys.has(venueTitleKey)) return;

    const baseId = cleanStr(raw.id) || `${fallbackIdPrefix}-${date}-${merged.length + 1}`;
    let id = baseId;
    let n = 2;
    while (seenIds.has(id)) id = `${baseId}-${n++}`;

    const verdict = cleanStr(raw.verdict) || cleanStr(raw.blurb) || cleanStr(raw.description) || `${title} at ${venue}.`;
    const blurb = cleanStr(raw.blurb) || cleanStr(raw.summary) || cleanStr(raw.description) || verdict;
    const tip = cleanStr(raw.tip) || 'Check the official link for hours and tickets before heading out.';
    const time = cleanStr(raw.time) || 'Check event times';
    const suburb = cleanStr(raw.suburb) || 'Auckland';
    const price = cleanStr(raw.price) || 'Check link';
    const source = cleanStr(raw.source) || venue;
    const stamps = Array.isArray(raw.stamps) && raw.stamps.length
      ? raw.stamps.map(s => cleanStr(s)).filter(Boolean).slice(0, 3)
      : [suburb, price, category];

    seenIds.add(id);
    seenKeys.add(titleKey);
    seenKeys.add(venueTitleKey);
    merged.push({
      id,
      date,
      time,
      category,
      title,
      venue,
      suburb,
      price,
      blurb,
      verdict,
      tip,
      stamps,
      source,
      url
    });
  };

  for (const raw of incoming) {
    appendNormalized(raw, 'event');
  }

  // Deterministically auto-promote any bookAhead highlight whose isoDate has entered the 21-day horizon
  for (const ba of (bookAheadItems || [])) {
    if (!ba || typeof ba !== 'object') continue;
    const isoDate = resolveBookAheadIso(ba, startIso);
    if (!isoDate || isoDate < startIso || isoDate > endIso) continue;
    const promotedId = `promoted-${cleanStr(ba.id) || isoDate}`;
    if (removeSet.has(ba.id) || removeSet.has(promotedId)) continue;
    appendNormalized({
      ...ba,
      id: promotedId,
      date: isoDate,
      time: cleanStr(ba.time) || 'Check event times',
      blurb: cleanStr(ba.blurb) || cleanStr(ba.verdict)
    }, 'promoted');
  }

  return merged;
}

function formatMixAuditSummary(mix) {
  const q = mix.quotas;
  const fests = Object.entries(mix.festivalCounts || {}).map(([k, v]) => `${k}=${v}`).join(', ');
  return `Week 1 mix (${mix.total} events): music=${q.music} (indie/underground=${q.undergroundMusic}), art=${q.art}, talks/tech/makers=${q.talksTechMaker}, craft/workshops/markets=${q.craftWorkshopMarket}, film/dome/wildcard=${q.filmWildcard}, synth/AV=${q.synthAv}, outer=${mix.outerCount}/${mix.total} (central=${mix.centralSharePct}%)${fests ? `, festivals=[${fests}]` : ''}`;
}

function buildPrompt(existing, playbook, curationSpec, toneGuide, buzzbank, nz, liveSnapshot) {
  const keptEvents = (existing.events || []).filter(e => e.date >= nz.todayIso && e.date <= nz.horizonEndIso);
  const countsByDate = new Map();
  for (let i = 0; i < HORIZON_DAYS; i++) {
    countsByDate.set(addDaysIso(nz.todayIso, i), 0);
  }
  for (const ev of keptEvents) {
    if (countsByDate.has(ev.date)) countsByDate.set(ev.date, countsByDate.get(ev.date) + 1);
  }
  const datesNeedingEvents = [...countsByDate.entries()]
    .filter(([, count]) => count < 2)
    .map(([iso, count]) => `${formatIsoWithDow(iso)} (currently ${count})`);

  const existingSummary = keptEvents
    .map(ev => `- ${formatIsoWithDow(ev.date)} | ${ev.id} | ${ev.category} | ${ev.time} | ${ev.title} (${ev.venue})`)
    .join('\n');

  const week1Lines = [];
  for (let i = 0; i < 7; i++) {
    const iso = addDaysIso(nz.todayIso, i);
    const dayEvs = keptEvents.filter(ev => ev.date === iso);
    const items = dayEvs.length
      ? dayEvs.map(ev => `${ev.title} [${ev.time}, ${ev.venue}]`).join('; ')
      : '(none yet — check addEvents)';
    week1Lines.push(`- ${formatIsoWithDow(iso, true)}: ${items}`);
  }
  const week1TruthTable = week1Lines.join('\n');

  const mixAudit = auditWeeklyMix(keptEvents, nz.todayIso);
  const mixAuditBlock = [
    formatMixAuditSummary(mixAudit),
    mixAudit.gaps.length
      ? `PRIORITY GAPS TO FILL IN addEvents:\n${mixAudit.gaps.map(g => `- ${g}`).join('\n')}`
      : '- All Week 1 category quotas, festival caps, and geographic spread rules are currently satisfied.'
  ].join('\n');

  const availBuzz = (buzzbank?.available || []).map(b => `- ${b.term}: ${b.meaning} (${b.useCase})`).join('\n');
  const retiredBuzz = (buzzbank?.used || []).map(u => u.term).join(', ') || '(none yet)';
  const { shouldReplenish, countNeeded } = needsBuzzbankReplenish(buzzbank || {}, nz.todayIso);

  const editionFocus = nz.weekday === 'Thursday'
    ? 'Thursday 7:30am NZT — Weekend Radar (confirm Fri–Sun gigs, markets, matchdays, pop-ups & walks, plus stage the trailing runway)'
    : 'Monday 4:00pm NZT — Midweek, Openings & Ticket Alerts (new midweek shows, galleries, Academy $5 Wed, upcoming weekend markets, early bookings & trailing runway)';

  return `You are the editor of aucklandia.com, an independent weekly guide to Tāmaki Makaurau (Auckland, New Zealand).
We ALREADY preserve all valid upcoming events in EXISTING_PRESERVED_EVENTS (and auto-promote any CURRENT_BOOK_AHEAD items entering the 21-day horizon) automatically in code — DO NOT repeat or copy them!
Return ONLY a compact JSON delta containing NEW verified events to add, updated bookAhead, 1 fresh weekly roundup, and buzzword tracking:
- Today (Pacific/Auckland): ${nz.weekday}, ${nz.updatedLong} (${nz.todayIso})
- Visible 14-day calendar: ${formatIsoWithDow(nz.todayIso)} through ${formatIsoWithDow(nz.visibleEndIso)}
- Hidden 7-day runway buffer: ${formatIsoWithDow(nz.runwayStartIso)} through ${formatIsoWithDow(nz.horizonEndIso)}
- Full curated horizon: ${nz.todayIso} through ${nz.horizonEndIso} (${HORIZON_DAYS} days total)
- Run focus: ${editionFocus}

STRICT EDITORIAL & TECHNICAL CONTRACT (follow UPDATE_PLAYBOOK.md below):
${playbook}

MASTER CURATION ENGINE, 31 SOURCES, STRICT CONTENT BLOCKLIST, 10-POINT RUBRIC + SIGNATURE BOOSTS & WEEKLY BALANCE MANDATE (follow CURATION_SPEC.md below):
${curationSpec}

WEEKLY ROUNDUP / NEWSLETTER TONE OF VOICE GUIDE (applies ONLY to "articles[0]" — keep calendar "addEvents" and "bookAhead" strictly plain, factual GOV.UK details):
${toneGuide}

LIVE BUZZWORD BANK (pick EXACTLY ONE unused term from AVAILABLE for this roundup; NEVER reuse any RETIRED term):
AVAILABLE:
${availBuzz || '(none — pick one fresh lighthearted term)'}
RETIRED (DO NOT USE): ${retiredBuzz}

ADDITIONAL HARD RULES:
1. Output ONLY a single compact valid JSON object (no markdown fences, no prose) with keys:
   "addEvents", "removeEventIds", "bookAhead", "articles", "usedBuzzword", "newBuzzwords"
2. "addEvents": array of ALL standout NEW verified dated events (typically 8–16 items) to add inside ${nz.todayIso}..${nz.horizonEndIso}:
   - IMPORTANT: Do NOT stop adding events just because a date already has 2 existing listings! Many preserved slots are ongoing galleries or routine Always Good pubs/walks. Actively harvest EVERY standout dated gig, experimental/synth/jazz show (especially from Audio Foundation, UnderTheRadar RSS, BIG FAN, The Tuning Fork, CJC), exhibition opening, hands-on workshop, talk/maker night, and full-dome/light/film event visible in LIVE_AUCKLAND_SOURCE_SNAPSHOTS that is NOT already in EXISTING_PRESERVED_EVENTS!
   - Apply CURATION_SPEC.md Parts 3–5 strictly before adding any candidate (in BOTH "addEvents" AND "bookAhead"):
     * Auto-discard online-only webinars (unless tied to an in-person Auckland watch party), corporate sales/property/crypto/MLM/B2B pitches, generic weekly pub quizzes / routine karaoke / family-oriented or kids-only shows / school holiday camps / generic club theme nights, tribute bands, sold-out events, and ALL blocklisted genres/content: NO Dance of any kind (contemporary dance, dance theater/theatre, ballet, choreography, physical theatre), NO Circus or Cirque du Soleil (cirque, aerial, acrobatics, trapeze, spiegeltent), NO Cabaret/Burlesque/Vaudeville, NO Musicals/Pantomime, and NO risqué/nudity/erotic/kink/fetish/strip content.
     * Venue nuance: For The Classic: Comedy Club, only pick acts/lineups that sound genuinely interesting, sharp, or cool (skip generic tourist showcases). For Movies in Parks (summer), prioritise cult, classic, or adult-friendly outdoor films (skip kids-only cartoons).
     * CRITICAL R18 RULE: Do NOT reject gigs solely for an R18 liquor-license tag (Powerstation, Tuning Fork, Double Whammy, Neck of the Woods, The Classic) — only reject if the description triggers the blocklist above.
     * Score candidates using the 10-Point "Aucklandia Score" Rubric (7+ strong, 5–6 quiet-day backups, <5 dropped) PLUS stackable **+2 Synth & Projection Mapping Auto-Boost** (synth/modular/darkwave/ModFest, projection mapping/360° full-dome/Stardome/VJ/light installations) and **+2 Weird & Smart Festival Gem Boost**.
     * Actively close every gap listed in WEEK_1_MIX_AUDIT below (underground/synth/indie music, artist-run spaces, talks/tech/makers, hands-on craft/workshops/markets, indie film/full-dome/wildcards, <=50% central, >=3 outer-suburb picks, Festival Cap <=3 per single festival). **Events-only bars rule:** Do NOT add routine bars, pubs, breweries, or taprooms unless they are hosting a specific event (gig, DJ, live music, vinyl night, pop-up, launch, tasting, etc.). **Quarterly walk cooldown:** Do NOT add the same walk more than once per quarter (90 days).
     * Deduplicate events appearing on multiple platforms (e.g. BIG FAN shows listed on both UTR and RA).
   - Keep copy crisp, direct, factual GOV.UK plain English (what, where, when, cost — do NOT apply the newsletter humour or buzzwords to calendar listings).
   - Populate EVERY date listed in DATES_NEEDING_EVENTS below with verified listings. Respect venue opening days (Objectspace is closed Mondays; Artspace Aotearoa is closed Sun–Mon; Gow Langsford is closed Sundays; on Christmas Day 25 Dec and New Year's Day 1 Jan use always-open maunga/coastal walks).
   - Every item in "addEvents" MUST include ALL fields in this exact shape (including non-empty "blurb", "verdict", and "tip"):
     {"id":"kebab-id","date":"YYYY-MM-DD","time":"7:30pm","category":"music","title":"Event Name","venue":"Venue, Street","suburb":"Suburb","price":"Free","blurb":"One short factual sentence.","verdict":"One short editorial sentence.","tip":"One practical tip.","stamps":["Tag 1","Tag 2","Tag 3"],"source":"Venue","url":"https://..."}
3. "removeEventIds": array of IDs from EXISTING_PRESERVED_EVENTS to remove if confirmed cancelled, sold out, blocklisted, moved, OR if a routine Always Good filler (like a generic pub/walk card) can be replaced on a busy day that now has 2+ real dated gigs/events (otherwise []).
4. "bookAhead": 5 curated upcoming highlights AFTER ${nz.visibleEndIso} (2–4+ weeks out; preserve valid future items from CURRENT_BOOK_AHEAD and add newly announced international indie/synth tours, NZIFF Presents screenings, or cult events likely to sell out). Every item MUST include "isoDate": "YYYY-MM-DD" alongside "dateLabel".
5. "articles": EXACTLY ONE weekly roundup object covering "${nz.week1Label}", written strictly in the voice and format of TONE_OF_VOICE.md & CURATION_SPEC.md Parts 6–7:
   - slug: "this-week-in-tamaki-makaurau-${nz.todayIso}"
   - title: "This week in Tāmaki Makaurau: ${nz.week1Label}"
   - category: "Weekly roundup", minutes: 3, author: "aucklandia", date: "${nz.updatedLong}", label: "Weekly roundup"
   - image: "assets/harbour.svg"
   - imageAlt: "Rangitoto Island silhouette, volcanic maunga contours, subtropical arch, and warm persimmon sun over the Waitematā Harbour in Tāmaki Makaurau."
   - visual: "harbour"
   - excerpt: 1 crisp, searchable plain-English sentence summarising what is on in Auckland this week, ending with "Good things happen when you go outside."
   - emailIntro: 1–2 short, friendly GOV.UK plain-English lines (zero metaphors, ~20–35 words) for the Monday/Thursday email opener — different from the roundup intro, simply naming 2–3 standout happenings this week.
   - factOfTheWeek: 1 short, concrete, verifiable Auckland fact or number for the week (e.g. "Number of the week: 196 — the height in metres of Maungawhau, Auckland’s tallest volcanic cone and a free vantage point for Wednesday’s supermoon."). Used in both the email and the Weekly Roundup.
   - paragraphs: Array of 6–7 brief, scannable paragraphs (~150–210 words total) in **GOV.UK plain English** and **New Zealand English** (centre, neighbourhood, programme, colour, harbour, analogue) following TONE_OF_VOICE.md — friendly, searchable, as brief as possible, **zero metaphors**:
     * Paragraph 1 (1–2 short sentences): Friendly, plain-English intro summarising what is on in Auckland over the next 7 days, easy to share with friends. Drop **exactly one** deadpan unformatted buzzword from AVAILABLE above across the entire issue (no quotes, no italics, no winking; NEVER reuse any RETIRED term).
     * Paragraphs 2–4 (2–3 brief sentences each): Crisp, searchable 7-day recap grouped chronologically (e.g. "**Thursday and Friday:** ...", "**Saturday and Sunday:** ...", "**Monday to Wednesday:** ...") naming verified events, venues, suburbs, and exact weekdays from WEEK_1_ROUNDUP_TRUTH_TABLE below (never guess weekdays mentally). Keep sentences short, active, and literal — zero metaphors, zero brochure transitions.
     * Paragraph 5 (1 short line): "**Number of the week:** ..." (or "**Fact of the week:** ...") matching factOfTheWeek above.
     * Optional Paragraph 6 (when strong 2–4 week out ticket alerts exist in bookAhead): "**Book ahead:** [1–2 upcoming ticketed picks from bookAhead with venue and date.]"
     * Final paragraph: "*Good things happen when you go outside.*"
     * Self-verify against CURATION_SPEC.md Part 7 (Pre-Publish QA Checklist): zero metaphors, zero brochure transitions, zero exclamation-mark spam, zero patronising/cocksure lines, zero demographics / "Sky Tower" / "hidden gem".
6. "usedBuzzword": string matching the exact term from AVAILABLE above that you used in "articles[0]" (e.g. "side quest" or "-maxxing") so code auto-removes it from buzzbank.json.
7. "newBuzzwords": ${shouldReplenish
    ? `array of EXACTLY ${countNeeded} fresh, current, lighthearted youth/internet slang terms to replenish buzzbank.json so it never goes stale (each object MUST have {"term":"...","meaning":"short plain definition","useCase":"where it fits in an Auckland roundup"}). Must be charming, deadpan-ready, broadly understandable, NOT mean or corporate, and NOT already in AVAILABLE or RETIRED above.`
    : 'empty array [] (buzzbank was already replenished within the last 7 days and still has plenty of active terms).'}

WEEK_1_MIX_AUDIT (current 7-day balance against CURATION_SPEC.md Parts 4 & 5 — prioritise filling any gaps below):
${mixAuditBlock}

WEEK_1_ROUNDUP_TRUTH_TABLE (authoritative NZ weekdays for the Weekly Roundup — DO NOT contradict these days):
${week1TruthTable}

DATES_NEEDING_EVENTS (< 2 listings currently):
${datesNeedingEvents.length ? datesNeedingEvents.join(', ') : '(All 21 dates already have 2+ events — add only newly verified shows/openings/workshops/synth/projection picks.)'}

EXISTING_PRESERVED_EVENTS (${keptEvents.length} items already kept automatically — do NOT repeat in addEvents):
${existingSummary || '(None)'}

CURRENT_BOOK_AHEAD:
${JSON.stringify(existing.bookAhead || [], null, 2)}

LIVE_AUCKLAND_SOURCE_SNAPSHOTS (fetched right now across the 31 verified sources + core venues):
${liveSnapshot || '(No live snapshots returned — add verified recurring/runway listings for DATES_NEEDING_EVENTS only.)'}
`;
}

function writeContentJs(data, nz) {
  const header = `/* AUCKLANDIA CONTENT DESK — ${nz.edition.toUpperCase()}
   Updated Mondays 4:00pm NZT and Thursdays 7:30am NZT.
   Visible rolling calendar: 14 days; curated runway horizon: 21 days (revealed daily at NZ midnight).
   Tone: Calendar listings = plain GOV.UK facts; Weekly Roundup = TONE_OF_VOICE.md + natural te reo Māori.
   Rule: No demographic, age, or race labels anywhere on site.
   See CURATION_SPEC.md, UPDATE_PLAYBOOK.md & TONE_OF_VOICE.md for 31 sources, blocklist, rubric, boosts, mix rules & voice guide.
*/
window.AUCKLANDIA = `;
  const out = `${header}${JSON.stringify(data, null, 2)};\n`;
  fs.writeFileSync(CONTENT_PATH, out, 'utf8');
  saveWalkHistory(data.events);
}

async function main() {
  const existing = loadExistingContent();
  const requiredCats = Object.keys(existing.categories);
  const nz = getNzDateInfo();
  const buzzbank = loadBuzzbank();

  if (VALIDATE_ONLY) {
    const start = existing.calendarStart;
    const horizonDays = existing.horizonDays || existing.calendarDays || VISIBLE_DAYS;
    const end = addDaysIso(start, horizonDays - 1);
    validatePayload(existing, start, end, requiredCats, HORIZON_DAYS, buzzbank);
    validateSeoArtifacts(ROOT, BANNED_PATTERNS);
    const mix = auditWeeklyMix(existing.events, start);
    console.log(`OK: content.js, buzzbank.json & SEO/AEO artifacts valid (${existing.events.length} events across ${horizonDays}-day horizon ${start}..${end}, ${existing.anytime.length} Always good cards, ${buzzbank.available.length} available buzzwords / ${buzzbank.used.length} retired, updated ${existing.updated})`);
    console.log(`Mix audit: ${formatMixAuditSummary(mix)}${mix.gaps.length ? ` | Gaps: ${mix.gaps.join('; ')}` : ' | All quotas met'}`);
    return;
  }

  console.log(`Running Aucklandia curation for ${nz.weekday} ${nz.updatedLong} (visible ${nz.todayIso}..${nz.visibleEndIso}, full ${HORIZON_DAYS}-day horizon through ${nz.horizonEndIso})...`);
  const playbook = fs.readFileSync(PLAYBOOK_PATH, 'utf8');
  const curationSpec = fs.existsSync(CURATION_SPEC_PATH) ? fs.readFileSync(CURATION_SPEC_PATH, 'utf8') : '';
  const toneGuide = fs.existsSync(TONE_GUIDE_PATH) ? fs.readFileSync(TONE_GUIDE_PATH, 'utf8') : '';
  const nzMonth = Number(nz.todayIso.slice(5, 7));
  const liveSnapshot = await fetchLiveAucklandSources(nzMonth);
  const prompt = buildPrompt(existing, playbook, curationSpec, toneGuide, buzzbank, nz, liveSnapshot);

  const pool = Array.isArray(existing.anytimePool) && existing.anytimePool.length >= 12
    ? existing.anytimePool
    : existing.anytime;
  const rotatedAnytime = selectFortnightlyAnytime(pool, nz.todayIso);

  const { candidate: merged, fresh } = await callGeminiWithFallback(prompt, (freshDelta) => {
    const allBookAhead = [...(existing.bookAhead || []), ...(freshDelta.bookAhead || [])];
    const combinedEvents = mergeDeltaEvents(existing.events || [], freshDelta, nz.todayIso, HORIZON_DAYS, allBookAhead);
    const fullEvents = ensureFullHorizonCoverage(combinedEvents, nz.todayIso, HORIZON_DAYS, pool, 2);
    const normalizedBookAhead = normalizeBookAhead(freshDelta.bookAhead || existing.bookAhead, nz.todayIso);

    const candidate = {
      edition: nz.edition,
      updated: nz.updatedShort,
      calendarStart: nz.todayIso,
      calendarDays: VISIBLE_DAYS,
      horizonDays: HORIZON_DAYS,
      categories: existing.categories,
      events: fullEvents,
      bookAhead: normalizedBookAhead,
      anytimePool: pool,
      anytime: rotatedAnytime,
      articles: freshDelta.articles || existing.articles
    };

    validatePayload(candidate, nz.todayIso, nz.horizonEndIso, requiredCats, HORIZON_DAYS, buzzbank);
    return { candidate, fresh: freshDelta };
  });

  archivePreviousRoundup(existing.articles?.[0], existing.calendarStart, merged.articles?.[0], nz.todayIso);
  writeContentJs(merged, nz);
  const buzzResult = updateBuzzbankAfterRun(buzzbank, fresh, merged.articles?.[0], nz);
  writeBuzzbankAndSyncToneGuide(buzzResult.bank);
  buildSeoArtifacts(ROOT);
  validateSeoArtifacts(ROOT, BANNED_PATTERNS);

  const finalMix = auditWeeklyMix(merged.events, nz.todayIso);
  console.log(`Updated content.js, roundup-archive.json, buzzbank.json, TONE_OF_VOICE.md & SEO/AEO artifacts cleanly: ${merged.events.length} events across ${HORIZON_DAYS}-day horizon (${nz.todayIso}..${nz.horizonEndIso}), ${merged.bookAhead.length} bookAhead, ${merged.anytime.length} Always good cards, buzzbank removed=[${buzzResult.removedTerms.join(', ')}] added=[${buzzResult.addedTerms.join(', ')}] (${buzzResult.bank.available.length} available).`);
  console.log(`Mix audit: ${formatMixAuditSummary(finalMix)}${finalMix.gaps.length ? ` | Remaining gaps: ${finalMix.gaps.join('; ')}` : ' | All quotas met'}`);
}

export function archivePreviousRoundup(prevArticle, prevIsoDate, nextArticle, nextIsoDate, archivePath = ROUNDUP_ARCHIVE_PATH) {
  if (!prevArticle || !Array.isArray(prevArticle.paragraphs) || prevArticle.paragraphs.length < 2) return false;
  const prevIso = /^\d{4}-\d{2}-\d{2}$/.test(String(prevIsoDate || '')) ? String(prevIsoDate) : '';
  const nextIso = /^\d{4}-\d{2}-\d{2}$/.test(String(nextIsoDate || '')) ? String(nextIsoDate) : '';
  const prevSlug = String(prevArticle.slug || (prevIso ? `this-week-in-tamaki-makaurau-${prevIso}` : '')).trim()
    .toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  const nextSlug = String(nextArticle?.slug || (nextIso ? `this-week-in-tamaki-makaurau-${nextIso}` : '')).trim()
    .toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');

  // Only archive when rolling forward to a genuinely new edition (different date & slug)
  if (!prevSlug || prevSlug === nextSlug || (prevIso && nextIso && prevIso === nextIso)) {
    return false;
  }

  let archive = [];
  if (fs.existsSync(archivePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(archivePath, 'utf8'));
      if (Array.isArray(parsed)) archive = parsed;
    } catch {
      archive = [];
    }
  }

  const entry = {
    slug: prevSlug,
    isoDate: prevIso || (prevSlug.match(/\d{4}-\d{2}-\d{2}/)?.[0] || ''),
    date: prevArticle.date || prevIso,
    title: prevArticle.title,
    minutes: prevArticle.minutes || 3,
    author: prevArticle.author || 'aucklandia',
    image: prevArticle.image || 'assets/harbour.svg',
    imageAlt: prevArticle.imageAlt || 'Rangitoto Island silhouette, volcanic maunga contours, subtropical arch, and warm persimmon sun over the Waitematā Harbour in Tāmaki Makaurau.',
    excerpt: prevArticle.excerpt || '',
    ...(prevArticle.factOfTheWeek ? { factOfTheWeek: prevArticle.factOfTheWeek } : {}),
    paragraphs: prevArticle.paragraphs
  };

  // Deduplicate by slug or isoDate, keep newest first
  const filtered = archive.filter(item => item.slug !== entry.slug && (!entry.isoDate || item.isoDate !== entry.isoDate));
  filtered.unshift(entry);
  filtered.sort((a, b) => String(b.isoDate || '').localeCompare(String(a.isoDate || '')));

  fs.writeFileSync(archivePath, JSON.stringify(filtered, null, 2) + '\n', 'utf8');
  return true;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch(err => {
    const msg = String(err?.message || err).replace(/\r?\n/g, ' | ');
    console.error(`::error::${msg}`);
    process.exit(1);
  });
}
