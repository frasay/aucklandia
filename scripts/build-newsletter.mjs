#!/usr/bin/env node
/**
 * aucklandia.com — Newsletter HTML & Plain-Text Builder
 *
 * Reads `content.js` and builds a crisp, responsive, inline-CSS email matching
 * `DESIGN_SYSTEM.md` (Daylight Kōwhai Cream `#F8F4DF`, Kauri Green `#145239`,
 * Pōhutukawa Rust `#B53810`) containing:
 *   1. Tight 1–2 line plain-English intro (`articles[0].emailIntro` / `excerpt`) + link to `/roundup/`
 *   2. "Next 7 days" Swiss oversized-numeral calendar (events-first: excludes routine bars & walks unless new/one-off)
 *   3. Book Ahead ticket alerts (`bookAhead` upcoming items)
 *   4. Fact / Number of the week (`articles[0].factOfTheWeek`)
 *   5. Community Tip-Off callout strip & 80/20 sign-off (`sloganbank.json`)
 *
 * Usage:
 *   node scripts/build-newsletter.mjs --out /tmp/newsletter-preview.html
 *   node scripts/build-newsletter.mjs --json
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SITE_URL = 'https://aucklandia.com';
const LOGO_URL = `${SITE_URL}/assets/logo-512.png`;

const CATEGORY_COLORS = {
  music: '#B53810',
  art: '#08709E',
  talks: '#8A5A00',
  film: '#9E2144',
  sport: '#444C54',
  food: '#703468',
  markets: '#0F6B5B',
  walks: '#3B5E1A'
};

// Routine bars (`food`) and walks (`walks`) are excluded from the newsletter
// unless the listing explicitly indicates a new opening, pop-up, or one-off event.
const NEW_OR_ONEOFF_RE = /\b(new|opening|launch|pop-?up|one-?off|final night|festival|supermoon|special|party|takeover)\b/i;

export function isNewsletterWorthyEvent(ev) {
  if (!ev) return false;
  if (ev.category === 'food' || ev.category === 'walks') {
    const text = `${ev.title || ''} ${ev.blurb || ''}`;
    return NEW_OR_ONEOFF_RE.test(text);
  }
  return true;
}

export function getNzDateIso(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return y && m && d ? `${y}-${m}-${d}` : now.toISOString().slice(0, 10);
}

export function addDaysIso(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function getSwissDayParts(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dowIndex = dt.getUTCDay(); // 0 Sun, 6 Sat
  const weekday = new Intl.DateTimeFormat('en-NZ', { timeZone: 'UTC', weekday: 'short' }).format(dt);
  const month = new Intl.DateTimeFormat('en-NZ', { timeZone: 'UTC', month: 'short' }).format(dt);
  return {
    dayNum: String(d).padStart(2, '0'),
    dowMonth: `${weekday} ${month}`.toUpperCase(),
    shortLabel: `${weekday} ${d} ${month}`,
    isWeekend: dowIndex === 0 || dowIndex === 6
  };
}

export function getEditionInfo(isoDate, overrideEdition = '') {
  if (overrideEdition === 'midweek') {
    return { key: 'midweek', pill: 'Midweek Edition', label: 'Midweek, Openings & Ticket Alerts' };
  }
  if (overrideEdition === 'weekend') {
    return { key: 'weekend', pill: 'Weekend Radar', label: 'Weekend Radar (Fri–Sun)' };
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay(); // 0 Sun .. 6 Sat
  if (day >= 1 && day <= 3) {
    return { key: 'midweek', pill: 'Midweek Edition', label: 'Midweek, Openings & Ticket Alerts' };
  }
  return { key: 'weekend', pill: 'Weekend Radar', label: 'Weekend Radar (Fri–Sun)' };
}

export function loadContentData(contentPath = path.join(ROOT, 'content.js')) {
  const code = fs.readFileSync(contentPath, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  if (!sandbox.window?.AUCKLANDIA) {
    throw new Error('Failed to load window.AUCKLANDIA from content.js');
  }
  return sandbox.window.AUCKLANDIA;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanExcerpt(excerpt) {
  return String(excerpt || '')
    .replace(/\s*Good things happen when you go outside\.?\s*$/i, '')
    .trim();
}

export function getTimeSortKey(timeStr) {
  const s = String(timeStr || '').trim().toLowerCase();
  if (!s || /\b(all\s*day|all\s*sessions|open\s*daily|check\s*event\s*times|tbc|tbd|various)\b/.test(s)) return -1;
  const m12 = s.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (m12) {
    let h = Number(m12[1]) % 12;
    if (m12[3] === 'pm') h += 12;
    return h * 60 + Number(m12[2] || 0);
  }
  const m24 = s.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (m24) return Number(m24[1]) * 60 + Number(m24[2]);
  if (/\bmorning\b/.test(s)) return 540;
  if (/\b(midday|lunch|noon)\b/.test(s)) return 720;
  if (/\b(afternoon|arvo)\b/.test(s)) return 840;
  if (/\b(evening|sunset|dusk|moonrise)\b/.test(s)) return 1080;
  if (/\b(night|late)\b/.test(s)) return 1260;
  return -1;
}

function sortEventsByTime(list) {
  return (list || []).slice().sort((a, b) => getTimeSortKey(a.time) - getTimeSortKey(b.time));
}

function renderNext7DaysHtml(events, categories, startIso) {
  const days = [0, 1, 2, 3, 4, 5, 6].map((offset) => addDaysIso(startIso, offset));
  const grouped = days
    .map((iso) => ({
      iso,
      ...getSwissDayParts(iso),
      items: sortEventsByTime((events || [])
        .filter((ev) => ev.date === iso && isNewsletterWorthyEvent(ev)))
        .slice(0, 4)
    }))
    .filter((g) => g.items.length > 0);

  if (!grouped.length) return '';

  const dayRows = grouped.map((group) => {
    const rowBg = group.isWeekend ? '#EFE9C8' : '#FDFCF6';
    const itemBorder = group.isWeekend ? '#DBD4B4' : '#EFE9C8';
    const itemRows = group.items.map((ev, idx) => {
      const cat = categories?.[ev.category] || {};
      const catLabel = cat.short || ev.category || 'Event';
      const catColor = CATEGORY_COLORS[ev.category] || '#145239';
      const metaParts = [ev.time, ev.venue, ev.price].filter(Boolean).map(escapeHtml);
      const href = ev.url ? escapeHtml(ev.url) : SITE_URL;
      const isLast = idx === group.items.length - 1;
      const padBottom = isLast ? '0' : '10px';
      const borderStyle = isLast ? 'none' : `1px solid ${itemBorder}`;
      const padTop = idx === 0 ? '0' : '10px';

      return `
        <tr>
          <td style="padding:${padTop} 0 ${padBottom};border-bottom:${borderStyle};">
            <div style="margin-bottom:4px;">
              <span style="display:inline-block;padding:2px 8px;border-radius:999px;background-color:${catColor};color:#FDFCF6;font-size:10.5px;font-weight:700;letter-spacing:0.03em;text-transform:uppercase;">${escapeHtml(catLabel)}</span>
              ${ev.suburb ? `<span style="font-size:12px;color:#505650;margin-left:6px;">${escapeHtml(ev.suburb)}</span>` : ''}
            </div>
            <div style="font-size:15px;font-weight:700;line-height:1.35;margin-bottom:2px;">
              <a href="${href}" style="color:#141614;text-decoration:none;">${escapeHtml(ev.title)}</a>
            </div>
            <div style="font-size:13px;line-height:1.45;color:#505650;">${metaParts.join(' &middot; ')}</div>
          </td>
        </tr>`;
    }).join('');

    return `
      <tr>
        <td style="background-color:${rowBg};border-top:1px solid #DBD4B4;padding:15px 24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td valign="top" width="66" style="width:66px;padding-right:14px;">
                <div style="font-size:32px;font-weight:800;line-height:0.95;letter-spacing:-0.04em;color:#145239;font-variant-numeric:tabular-nums;">${escapeHtml(group.dayNum)}</div>
                <div style="font-size:10.5px;font-weight:800;letter-spacing:0.07em;text-transform:uppercase;color:#505650;margin-top:5px;">${escapeHtml(group.dowMonth)}</div>
              </td>
              <td valign="top">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  ${itemRows}
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>`;
  }).join('');

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FDFCF6;border:1px solid #DBD4B4;border-radius:12px;overflow:hidden;margin-bottom:18px;">
      <tr>
        <td style="padding:22px 24px 14px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#B53810;margin-bottom:4px;">Next 7 days</div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;line-height:1.25;color:#141614;">On the calendar</h2>
          <p style="margin:0;font-size:13.5px;line-height:1.5;color:#505650;">Gigs, exhibitions, markets, film, talks &amp; sport across Tāmaki Makaurau.</p>
        </td>
      </tr>
      ${dayRows}
      <tr>
        <td style="padding:16px 24px 20px;border-top:1px solid #DBD4B4;">
          <a href="${SITE_URL}/#calendar" style="display:inline-block;padding:10px 18px;background-color:#145239;color:#FDFCF6;font-size:13.5px;font-weight:700;text-decoration:none;border-radius:8px;">Open full 14-day calendar &rarr;</a>
        </td>
      </tr>
    </table>`;
}

function renderBookAheadHtml(bookAhead, startIso) {
  const upcoming = (bookAhead || [])
    .filter((item) => (!item.isoDate || item.isoDate >= startIso) && isNewsletterWorthyEvent(item))
    .slice(0, 4);

  if (!upcoming.length) return '';

  const rows = upcoming.map((item, idx) => {
    const href = item.url ? escapeHtml(item.url) : `${SITE_URL}/#book-ahead`;
    const meta = [item.dateLabel, item.venue, item.price].filter(Boolean).map(escapeHtml).join(' &middot; ');
    const border = idx === upcoming.length - 1 ? 'none' : '1px solid #EFE9C8';
    return `
      <tr>
        <td style="padding:10px 0;border-bottom:${border};">
          <div style="font-size:15px;font-weight:700;line-height:1.35;margin-bottom:2px;">
            <a href="${href}" style="color:#141614;text-decoration:none;">${escapeHtml(item.title)}</a>
          </div>
          <div style="font-size:13px;line-height:1.45;color:#505650;">${meta}</div>
          ${item.tip ? `<div style="font-size:12.5px;line-height:1.45;color:#145239;margin-top:3px;">${escapeHtml(item.tip)}</div>` : ''}
        </td>
      </tr>`;
  }).join('');

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FDFCF6;border:1px solid #DBD4B4;border-radius:12px;margin-bottom:18px;">
      <tr>
        <td style="padding:22px 24px 18px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#B53810;margin-bottom:4px;">Ticket alerts</div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;line-height:1.25;color:#141614;">Book ahead</h2>
          <p style="margin:0 0 8px;font-size:13.5px;line-height:1.5;color:#505650;">Upcoming shows and matches worth locking in early.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            ${rows}
          </table>
        </td>
      </tr>
    </table>`;
}

function extractFactOfTheWeek(article) {
  let raw = String(article?.factOfTheWeek || '').trim();
  if (!raw && Array.isArray(article?.paragraphs)) {
    const match = article.paragraphs.find((p) => /^\*\*(Number|Fact) of the week:\*\*/i.test(String(p || '').trim()));
    if (match) raw = String(match).trim();
  }
  if (!raw) return null;
  const cleaned = raw.replace(/\*\*/g, '').trim();
  const m = cleaned.match(/^(Number of the week|Fact of the week)\s*:\s*(.+)$/i);
  if (m) {
    return { label: m[1], body: m[2].trim() };
  }
  return { label: 'Fact of the week', body: cleaned };
}

function renderFactOfTheWeekHtml(fact) {
  if (!fact || !fact.body) return '';
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#EFE9C8;border:1px solid #DBD4B4;border-left:4px solid #145239;border-radius:10px;margin-bottom:18px;">
      <tr>
        <td style="padding:16px 20px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#145239;margin-bottom:5px;">${escapeHtml(fact.label)}</div>
          <p style="margin:0;font-size:14.5px;line-height:1.55;color:#141614;font-weight:500;">${escapeHtml(fact.body)}</p>
        </td>
      </tr>
    </table>`;
}

export function pickFooterSlogan(nzDate, weekEvents = [], sloganPath = path.join(ROOT, 'sloganbank.json')) {
  const fallback = 'Good things happen when you go outside.';
  try {
    const bank = JSON.parse(fs.readFileSync(sloganPath, 'utf8'));
    const permanent = bank.permanent || fallback;
    const list = Array.isArray(bank.rotating) ? bank.rotating.filter(Boolean) : [];
    if (!list.length) return permanent;

    // Twice-weekly deterministic slot (~1 slot per Mon/Thu edition)
    const [y, m, d] = String(nzDate || '').split('-').map(Number);
    const daysSinceEpoch = Math.floor(Date.UTC(y || 2026, (m || 1) - 1, d || 1) / 86400000);
    const slot = Math.floor(daysSinceEpoch / 3.5);

    // 80% main tagline (4 of 5 editions), 20% relevant rotating sign-off (1 of 5 editions)
    if (((slot % 5) + 5) % 5 !== 0) return permanent;

    const counts = {};
    for (const ev of weekEvents || []) {
      if (ev?.category) counts[ev.category] = (counts[ev.category] || 0) + 1;
    }

    const candidates = [];
    if ((counts.walks || 0) + (counts.markets || 0) >= 2) {
      candidates.push('Put your shoes on.');
    }
    if ((counts.music || 0) >= 4) {
      candidates.push('Turn up for the good stuff.', 'Your couch will still be there later.');
    }
    if (Object.keys(counts).length >= 5) {
      candidates.push('You live in a good city. Use it.', 'Go to more things.');
    }

    const matched = candidates.filter((line) => list.includes(line));
    const pool = matched.length ? matched : list;
    const cycle = Math.floor(slot / 5);
    return pool[((cycle % pool.length) + pool.length) % pool.length];
  } catch {
    return fallback;
  }
}

function renderTipOffStripHtml() {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FDFCF6;border:1px dashed #DBD4B4;border-radius:10px;margin-bottom:18px;">
      <tr>
        <td style="padding:14px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td align="left" valign="middle" style="font-size:13.5px;line-height:1.45;color:#2F342F;">
                Spotted a gig, exhibition, market, or pop-up we should list?
              </td>
              <td align="right" valign="middle" style="padding-left:12px;white-space:nowrap;">
                <a href="${SITE_URL}/#contact" style="color:#145239;font-size:13.5px;font-weight:700;text-decoration:none;">Send a tip-off &rarr;</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`;
}

export function buildNewsletterPayload({
  data = loadContentData(),
  dateIso = '',
  edition = '',
  unsubscribeUrl = '{{{RESEND_UNSUBSCRIBE_URL}}}'
} = {}) {
  const nzDate = dateIso || data.calendarStart || getNzDateIso();
  const editionInfo = getEditionInfo(nzDate, edition);
  const article = (data.articles && data.articles[0]) || {
    title: `This week in Tāmaki Makaurau (${nzDate})`,
    date: data.updated || nzDate,
    excerpt: 'What is worth leaving the house for across Auckland.'
  };

  const introLine = String(article.emailIntro || '').trim() || cleanExcerpt(article.excerpt);
  const factOfTheWeek = extractFactOfTheWeek(article);
  const week7Dates = new Set([0, 1, 2, 3, 4, 5, 6].map((offset) => addDaysIso(nzDate, offset)));
  const week7Events = (data.events || []).filter((e) => week7Dates.has(e.date) && isNewsletterWorthyEvent(e));
  const footerSlogan = pickFooterSlogan(nzDate, week7Events);

  const subject = `${editionInfo.pill}: ${article.title}`;
  const previewText = introLine || `${editionInfo.label} — Aucklandia guide for Tāmaki Makaurau.`;

  const html = `<!doctype html>
<html lang="en-NZ">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F8F4DF;color:#141614;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(previewText)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8F4DF;">
    <tr>
      <td align="center" style="padding:24px 12px 36px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
          <!-- Header -->
          <tr>
            <td style="padding:4px 4px 16px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="${SITE_URL}/" style="text-decoration:none;color:#141614;font-size:22px;font-weight:800;letter-spacing:-0.03em;">
                      <img src="${LOGO_URL}" alt="aucklandia" width="28" height="28" style="vertical-align:middle;border:0;margin-right:8px;border-radius:50%;" />
                      <span style="vertical-align:middle;">aucklandia<span style="color:#C8461B;">.</span></span>
                    </a>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#B53810;color:#FDFCF6;font-size:11.5px;font-weight:700;letter-spacing:0.03em;">${escapeHtml(editionInfo.pill)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 1. Tight 1-2 Line Plain-English Intro -->
          <tr>
            <td>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FDFCF6;border:1px solid #DBD4B4;border-radius:12px;margin-bottom:18px;">
                <tr>
                  <td style="padding:24px 24px 22px;">
                    <div style="font-size:12px;font-weight:700;color:#505650;margin-bottom:6px;">${escapeHtml(article.date || nzDate)} &middot; ${escapeHtml(editionInfo.label)}</div>
                    <h1 style="margin:0 0 10px;font-size:25px;font-weight:800;line-height:1.18;letter-spacing:-0.02em;color:#141614;">${escapeHtml(article.title)}</h1>
                    ${introLine ? `<p style="margin:0 0 14px;font-size:15.5px;line-height:1.6;color:#2F342F;font-weight:400;">${escapeHtml(introLine)}</p>` : ''}
                    <div>
                      <a href="${SITE_URL}/roundup/" style="color:#145239;font-size:13.5px;font-weight:700;text-decoration:none;">Read the weekly roundup on aucklandia.com &rarr;</a>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 2. Next 7 Days (Swiss Oversized Date Numerals, Events Only) -->
          <tr>
            <td>
              ${renderNext7DaysHtml(data.events || [], data.categories || {}, nzDate)}
            </td>
          </tr>

          <!-- 3. Book Ahead -->
          <tr>
            <td>
              ${renderBookAheadHtml(data.bookAhead || [], nzDate)}
            </td>
          </tr>

          <!-- 4. Fact / Number of the Week -->
          ${factOfTheWeek ? `<tr>
            <td>
              ${renderFactOfTheWeekHtml(factOfTheWeek)}
            </td>
          </tr>` : ''}

          <!-- 5. Community Tip-Off Strip -->
          <tr>
            <td>
              ${renderTipOffStripHtml()}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:8px 6px 0;text-align:center;font-size:12.5px;line-height:1.6;color:#505650;">
              <p style="margin:0 0 6px;font-weight:700;color:#141614;">aucklandia.com &mdash; ${escapeHtml(footerSlogan)}</p>
              <p style="margin:0 0 6px;">Sent every Monday &amp; Thursday in line with updates to <a href="${SITE_URL}/" style="color:#145239;font-weight:600;">aucklandia.com</a>.</p>
              <p style="margin:0 0 8px;">
                <a href="${SITE_URL}/roundup/archive/" style="color:#505650;text-decoration:underline;">Previous roundups</a>
                &nbsp;&middot;&nbsp;
                <a href="${SITE_URL}/about/" style="color:#505650;text-decoration:underline;">About</a>
                &nbsp;&middot;&nbsp;
                <a href="${SITE_URL}/#contact" style="color:#505650;text-decoration:underline;">Send a tip-off</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(unsubscribeUrl)}" style="color:#505650;text-decoration:underline;">Unsubscribe</a>
              </p>
              <p style="margin:0;font-size:11.5px;color:#6E736E;">Heads-up: dates, hours, and entry prices (including free or koha listings) can change at short notice &mdash; always double-check with the venue before heading out.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const next7DaysText = [0, 1, 2, 3, 4, 5, 6]
    .map((offset) => addDaysIso(nzDate, offset))
    .map((iso) => {
      const items = sortEventsByTime((data.events || [])
        .filter((e) => e.date === iso && isNewsletterWorthyEvent(e)))
        .slice(0, 4);
      if (!items.length) return '';
      const lines = items.map((e) => `  - ${e.title} (${[e.time, e.venue, e.price].filter(Boolean).join(' · ')}) ${e.url || SITE_URL}`);
      return `${getSwissDayParts(iso).shortLabel}\n${lines.join('\n')}`;
    })
    .filter(Boolean)
    .join('\n\n');

  const bookAheadText = (data.bookAhead || [])
    .filter((b) => (!b.isoDate || b.isoDate >= nzDate) && isNewsletterWorthyEvent(b))
    .slice(0, 4)
    .map((b) => `  - ${b.title} (${[b.dateLabel, b.venue, b.price].filter(Boolean).join(' · ')}) ${b.url || SITE_URL}`)
    .join('\n');

  const text = [
    `AUCKLANDIA — ${editionInfo.pill.toUpperCase()}`,
    article.title,
    introLine,
    `Read the weekly roundup: ${SITE_URL}/roundup/`,
    '',
    '--- NEXT 7 DAYS ---',
    next7DaysText,
    bookAheadText ? `\n--- BOOK AHEAD ---\n${bookAheadText}` : '',
    factOfTheWeek ? `\n--- ${factOfTheWeek.label.toUpperCase()} ---\n${factOfTheWeek.body}` : '',
    '',
    `aucklandia.com — ${footerSlogan}`,
    `Spotted a gig, exhibition, market, or pop-up we should list? Send a tip-off: ${SITE_URL}/#contact`,
    `Full calendar: ${SITE_URL}/ | Previous roundups: ${SITE_URL}/roundup/archive/ | About: ${SITE_URL}/about/`,
    'Heads-up: dates, hours, and entry prices (including free or koha listings) can change at short notice — always double-check with the venue before heading out.',
    `Unsubscribe: ${unsubscribeUrl}`
  ].filter((line) => line !== undefined).join('\n');

  return { subject, previewText, html, text, nzDate, edition: editionInfo.key };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--out') args.out = argv[++i];
    else if (a === '--edition') args.edition = argv[++i];
    else if (a === '--date') args.date = argv[++i];
    else if (a === '--json') args.json = true;
    else if (a === '--preview-unsub') args.previewUnsub = true;
  }
  return args;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  const payload = buildNewsletterPayload({
    dateIso: args.date || '',
    edition: args.edition || '',
    unsubscribeUrl: args.previewUnsub || args.out ? `${SITE_URL}/#newsletter` : '{{{RESEND_UNSUBSCRIBE_URL}}}'
  });

  if (args.out) {
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    fs.writeFileSync(args.out, payload.html, 'utf8');
    console.log(`Wrote newsletter HTML preview (${payload.html.length} bytes) to ${args.out}`);
  } else if (args.json) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(`${payload.subject}\n${payload.text}`);
  }
}
