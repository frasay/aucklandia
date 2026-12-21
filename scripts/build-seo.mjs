#!/usr/bin/env node
/**
 * aucklandia.com — Zero-Dependency SEO & AEO Generator (Node 22)
 * Reads window.AUCKLANDIA from content.js and generates/updates:
 *  1. Complete Schema.org JSON-LD @graph in index.html (WebSite, Organization, CollectionPage,
 *     Event subtypes, Place/LocalBusiness/ArtGallery/Park, Article, FAQPage)
 *  2. Fresh meta description & Open Graph / Twitter metadata in index.html
 *  3. Pre-rendered static HTML inside index.html for instant FCP/LCP, zero CLS, and full
 *     crawlability by non-JS search engines and AI bots
 *  4. Static canonical Weekly Roundup page at roundup/index.html with Article + BreadcrumbList schema
 *  5. robots.txt, sitemap.xml, llms.txt, and llms-full.txt for search engines and AI answer engines
 *
 * Usage:
 *   node scripts/build-seo.mjs
 *   node scripts/build-seo.mjs --validate-only
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const SITE_URL = 'https://aucklandia.com';
const OG_IMAGE_URL = `${SITE_URL}/assets/og-card.png`;
const LOGO_IMAGE_URL = `${SITE_URL}/assets/logo-512.png`;
const OG_IMAGE_ALT = 'aucklandia — Good things happen when you go outside. Weekly guide to gigs, art, talks, sport, bars, markets, and walks in Tāmaki Makaurau with Rangitoto Island line art.';

const FAQS = [
  {
    question: 'How often is aucklandia.com updated?',
    answer: 'We update the 14-day Auckland calendar twice a week: Mondays at 4:00pm NZT for midweek openings, cinema schedules, and ticket alerts, and Thursdays at 7:30am NZT for weekend gigs, markets, sport, and walks.'
  },
  {
    question: 'What types of Auckland events and places are listed?',
    answer: 'Every edition covers eight pillars across Tāmaki Makaurau: live music and gigs, art galleries and exhibitions, talks and comedy, independent film, sport, bars, weekend markets and pop-ups, and coastal or maunga walks.'
  },
  {
    question: 'Are the events and galleries free or ticketed?',
    answer: 'Each listing shows whether entry is free, walk-in, or ticketed alongside practical tips and direct links to the official venue or organiser page.'
  },
  {
    question: 'How can I suggest an Auckland event, venue, or market?',
    answer: 'Use the tip-off form on this page with the event name, venue, suburb, date, and official link. We verify details before adding listings to the next Monday or Thursday update.'
  }
];

const ICONS = {
  all: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="4.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="14" width="7" height="6.5" rx="1.5"/><rect x="13.5" y="14" width="7" height="6.5" rx="1.5"/></svg>',
  music: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 6.5a5.5 5.5 0 0 1 5.5 5.5"/></svg>',
  art: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 15.5 9.5 10l4 4 2.5-2.5L20 15.5"/><circle cx="15" cy="8.5" r="1.2"/></svg>',
  talks: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3.5" width="6" height="10" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/></svg>',
  film: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7.5 5v14M16.5 5v14M3.5 9.5h4M3.5 14.5h4M16.5 9.5h4M16.5 14.5h4"/></svg>',
  sport: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M5.5 7.5c2.2 2.5 2.2 6.5 0 9M18.5 7.5c-2.2 2.5-2.2 6.5 0 9M12 3.5v17"/></svg>',
  food: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3.5h8l-.8 6a3.2 3.2 0 0 1-3.2 2.8 3.2 3.2 0 0 1-3.2-2.8L8 3.5Z"/><path d="M12 12.3v8.2M8.5 20.5h7"/></svg>',
  markets: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 9.5 5 4.5h14l1.5 5"/><path d="M3.5 9.5a2.83 2.83 0 0 0 5.66 0 2.84 2.84 0 0 0 5.68 0 2.83 2.83 0 0 0 5.66 0"/><path d="M5.5 12v7.5h13V12"/><path d="M9.5 19.5V15h5v4.5"/></svg>',
  walks: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18.5 9.5 8.5l4.2 5.5 2.8-3.6L21 18.5H3Z"/><circle cx="17" cy="6.5" r="1.6"/></svg>'
};

const DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function iconSvg(key, cls = 'cat-ico') {
  return (ICONS[key] || ICONS.all).replace('class="cat-ico"', `class="${cls}"`);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/<\//g, '<\\/');
}

function formatVenueSuburb(venue, suburb) {
  const v = String(venue || '').trim();
  const s = String(suburb || '').trim();
  if (!s) return v;
  return v.toLowerCase().includes(s.toLowerCase()) ? v : `${v}, ${s}`;
}

function loadContent(rootDir) {
  const contentPath = path.join(rootDir, 'content.js');
  const code = fs.readFileSync(contentPath, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  if (!sandbox.window.AUCKLANDIA) {
    throw new Error('Failed to load window.AUCKLANDIA from content.js');
  }
  return sandbox.window.AUCKLANDIA;
}

function getNzOffsetForDate(isoDate) {
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const probe = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const parts = new Intl.DateTimeFormat('en-NZ', {
      timeZone: 'Pacific/Auckland',
      timeZoneName: 'longOffset'
    }).formatToParts(probe);
    const tz = parts.find(p => p.type === 'timeZoneName')?.value || 'GMT+13:00';
    const match = tz.match(/GMT([+-]\d{2}:\d{2})/);
    if (match) return match[1];
  } catch {}
  return '+13:00';
}

function parseClockTime(str) {
  const m = String(str || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (!m) return null;
  let hour = Number(m[1]);
  const min = Number(m[2] || 0);
  const mer = m[3].toLowerCase();
  if (mer === 'pm' && hour < 12) hour += 12;
  if (mer === 'am' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:00`;
}

function buildEventDates(isoDate, timeStr) {
  const offset = getNzOffsetForDate(isoDate);
  const raw = String(timeStr || '').trim();
  const rangeMatch = raw.match(/(\d{1,2}(?::\d{2})?\s*[ap]m)\s*[–-]\s*(\d{1,2}(?::\d{2})?\s*[ap]m)/i);
  if (rangeMatch) {
    const startT = parseClockTime(rangeMatch[1]);
    const endT = parseClockTime(rangeMatch[2]);
    if (startT && endT) {
      return {
        startDate: `${isoDate}T${startT}${offset}`,
        endDate: `${isoDate}T${endT}${offset}`
      };
    }
  }
  const singleMatch = raw.match(/(\d{1,2}(?::\d{2})?\s*[ap]m)/i);
  if (singleMatch) {
    const startT = parseClockTime(singleMatch[1]);
    if (startT) {
      return { startDate: `${isoDate}T${startT}${offset}` };
    }
  }
  return { startDate: isoDate };
}

function resolveBookAheadIso(evOrLabel, calendarStart) {
  if (evOrLabel && typeof evOrLabel === 'object') {
    if (typeof evOrLabel.isoDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(evOrLabel.isoDate)) {
      return evOrLabel.isoDate;
    }
    evOrLabel = evOrLabel.dateLabel;
  }
  const m = String(evOrLabel || '').match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i);
  if (!m || !calendarStart) return null;
  const day = Number(m[1]);
  const monIdx = MON_SHORT.findIndex(x => x.toLowerCase() === m[2].toLowerCase());
  if (monIdx === -1) return null;
  const [startY, startM] = calendarStart.split('-').map(Number);
  const year = monIdx + 1 < startM ? startY + 1 : startY;
  return `${year}-${String(monIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function filterVisibleBookAhead(bookAhead, visibleDays, calendarStart) {
  const lastVisibleIso = visibleDays?.[visibleDays.length - 1]?.iso || '';
  return (bookAhead || []).filter(ev => {
    const iso = resolveBookAheadIso(ev, calendarStart);
    return !iso || !lastVisibleIso || iso > lastVisibleIso;
  });
}

function buildDateRange(startIso, count) {
  const [y, m, d] = startIso.split('-').map(Number);
  const out = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    const iso = dt.toISOString().slice(0, 10);
    const dowIdx = dt.getUTCDay();
    const dayNum = dt.getUTCDate();
    out.push({
      iso,
      dow: DOW_NAMES[dowIdx],
      dayNum,
      dayPad: String(dayNum).padStart(2, '0'),
      month: MON_SHORT[dt.getUTCMonth()],
      isWeekend: dowIdx === 0 || dowIdx === 6,
      isToday: i === 0,
      isFirst: i === 0
    });
  }
  return out;
}

function formatSpan(days) {
  const first = days[0];
  const last = days[days.length - 1];
  return first.month === last.month
    ? `${first.dayNum}–${last.dayNum} ${last.month}`
    : `${first.dayNum} ${first.month}–${last.dayNum} ${last.month}`;
}

function mapEventSchemaType(ev) {
  const text = `${ev.title || ''} ${ev.blurb || ''}`.toLowerCase();
  switch (ev.category) {
    case 'music': return 'MusicEvent';
    case 'art': return 'ExhibitionEvent';
    case 'film': return 'ScreeningEvent';
    case 'sport': return 'SportsEvent';
    case 'food': return 'FoodEvent';
    case 'talks':
      return /comedy|humour|humor/.test(text) ? 'ComedyEvent' : 'Event';
    default:
      return 'Event';
  }
}

function mapPlaceSchemaType(item) {
  const text = `${item.title || ''} ${item.blurb || ''}`.toLowerCase();
  if (item.group === 'books') return item.category === 'music' ? 'MusicStore' : 'BookStore';
  if (item.group === 'coffee') return 'CafeOrCoffeeShop';
  if (item.group === 'eats') return 'Restaurant';
  if (item.group === 'drinking' || item.group === 'bars') {
    return /brew|taproom|alehouse/.test(text) ? 'Brewery' : 'BarOrPub';
  }
  if (item.group === 'art' || item.category === 'art') return 'ArtGallery';
  if (item.group === 'walks' || item.category === 'walks') return 'Park';
  return 'LocalBusiness';
}

function buildPlaceLocation(venue, suburb) {
  const cleanVenue = String(venue || '').trim();
  const cleanSuburb = String(suburb || 'Auckland').trim();
  const parts = cleanVenue.split(',').map(s => s.trim()).filter(Boolean);
  const name = parts[0] || cleanVenue || 'Auckland';
  const streetAddress = parts.length > 1 ? parts.slice(1).join(', ') : cleanVenue;

  return {
    '@type': 'Place',
    name,
    address: {
      '@type': 'PostalAddress',
      streetAddress,
      addressLocality: cleanSuburb.includes('Auckland') ? cleanSuburb : `${cleanSuburb}, Auckland`,
      addressRegion: 'Auckland',
      addressCountry: 'NZ'
    }
  };
}

function buildOffer(item) {
  const priceStr = String(item.price || '').trim();
  const isFree = /^free(\b|$)/i.test(priceStr);
  const offer = {
    '@type': 'Offer',
    url: item.url,
    priceCurrency: 'NZD',
    availability: 'https://schema.org/InStock'
  };
  if (isFree) {
    offer.price = 0;
  } else {
    const numMatch = priceStr.match(/\$(\d+(?:\.\d{1,2})?)/);
    if (numMatch) {
      offer.price = Number(numMatch[1]);
    }
  }
  return { offer, isFree };
}

function buildEventSchema(ev) {
  const { startDate, endDate } = buildEventDates(ev.date, ev.time);
  const { offer, isFree } = buildOffer(ev);
  const descParts = [ev.blurb, ev.verdict].filter(Boolean);
  const node = {
    '@type': mapEventSchemaType(ev),
    name: ev.title,
    description: descParts.join(' '),
    startDate,
    ...(endDate ? { endDate } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: buildPlaceLocation(ev.venue, ev.suburb),
    image: OG_IMAGE_URL,
    url: ev.url,
    ...(isFree ? { isAccessibleForFree: true } : {}),
    offers: offer,
    organizer: {
      '@type': 'Organization',
      name: ev.source,
      url: ev.url
    }
  };
  return node;
}

function buildBookAheadSchema(ev, calendarStart) {
  const iso = resolveBookAheadIso(ev, calendarStart);
  if (!iso) return null;
  const { offer, isFree } = buildOffer(ev);
  return {
    '@type': mapEventSchemaType(ev),
    name: ev.title,
    description: [ev.verdict, ev.tip].filter(Boolean).join(' '),
    startDate: iso,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: buildPlaceLocation(ev.venue, ev.suburb),
    image: OG_IMAGE_URL,
    url: ev.url,
    ...(isFree ? { isAccessibleForFree: true } : {}),
    offers: offer,
    organizer: {
      '@type': 'Organization',
      name: ev.source,
      url: ev.url
    }
  };
}

function buildAlwaysGoodSchema(item) {
  const isFree = /^free(\b|$)/i.test(String(item.price || '').trim());
  const placeType = mapPlaceSchemaType(item);
  const node = {
    '@type': placeType,
    name: item.title,
    description: [item.blurb, item.verdict].filter(Boolean).join(' '),
    url: item.url,
    image: OG_IMAGE_URL,
    address: {
      '@type': 'PostalAddress',
      streetAddress: item.venue,
      addressLocality: item.suburb || 'Auckland',
      addressRegion: 'Auckland',
      addressCountry: 'NZ'
    },
    ...(isFree ? { isAccessibleForFree: true } : {})
  };
  return node;
}

function formatRoundupInline(text) {
  return escapeHtml(String(text || ''))
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function isRoundupDayBullet(line) {
  const s = String(line || '').trim();
  return /^(?:[-*•]\s+)?\*{0,2}(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i.test(s);
}

function renderRoundupBodyHtml(paragraphs) {
  const blocks = [];
  let listItems = [];
  const flushList = () => {
    if (!listItems.length) return;
    blocks.push(`<ul class="story-days">\n          ${listItems.join('\n          ')}\n        </ul>`);
    listItems = [];
  };

  for (const raw of (paragraphs || [])) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    if (isRoundupDayBullet(trimmed)) {
      const cleaned = trimmed.replace(/^[-*•]\s+/, '');
      listItems.push(`<li>${formatRoundupInline(cleaned)}</li>`);
    } else {
      flushList();
      const plain = trimmed.replace(/\*/g, '').trim();
      const isSignoff = /^Good things happen when you go outside\.?$/i.test(plain);
      blocks.push(
        isSignoff
          ? `<p class="story-signoff">${formatRoundupInline(trimmed)}</p>`
          : `<p>${formatRoundupInline(trimmed)}</p>`
      );
    }
  }
  flushList();
  return blocks.join('\n        ');
}

function buildArticleSchema(article, data) {
  const offset = getNzOffsetForDate(data.calendarStart);
  const wordCount = (article.paragraphs || [])
    .join(' ')
    .replace(/\*/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    '@type': 'Article',
    '@id': `${SITE_URL}/roundup/#article`,
    headline: article.title,
    description: article.excerpt,
    datePublished: `${data.calendarStart}T09:00:00${offset}`,
    dateModified: `${data.calendarStart}T09:00:00${offset}`,
    inLanguage: 'en-NZ',
    articleSection: article.category || 'Weekly roundup',
    wordCount,
    url: `${SITE_URL}/roundup/`,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${SITE_URL}/roundup/`
    },
    image: {
      '@type': 'ImageObject',
      url: OG_IMAGE_URL,
      width: 1200,
      height: 630,
      caption: article.imageAlt || OG_IMAGE_ALT
    },
    author: { '@id': `${SITE_URL}/#organization` },
    publisher: { '@id': `${SITE_URL}/#organization` },
    about: {
      '@type': 'City',
      name: 'Auckland',
      alternateName: 'Tāmaki Makaurau',
      sameAs: 'https://www.wikidata.org/wiki/Q37100'
    }
  };
}

function buildHomeJsonLd(data, visibleDays, horizonDays) {
  const offset = getNzOffsetForDate(data.calendarStart);
  const rangeSpan = formatSpan([visibleDays[0], visibleDays[visibleDays.length - 1]]);
  const horizonSpan = formatSpan([horizonDays[0], horizonDays[horizonDays.length - 1]]);
  const article = (data.articles || [])[0];
  const visibleBookAhead = filterVisibleBookAhead(data.bookAhead, visibleDays, data.calendarStart);
  const bookAheadSchemas = visibleBookAhead
    .map(ev => buildBookAheadSchema(ev, data.calendarStart))
    .filter(Boolean);

  const graph = [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'aucklandia',
      alternateName: 'aucklandia.com',
      url: `${SITE_URL}/`,
      slogan: 'Good things happen when you go outside.',
      logo: {
        '@type': 'ImageObject',
        url: LOGO_IMAGE_URL,
        width: 512,
        height: 512
      },
      areaServed: {
        '@type': 'City',
        name: 'Auckland',
        alternateName: 'Tāmaki Makaurau',
        sameAs: 'https://www.wikidata.org/wiki/Q37100'
      }
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'aucklandia',
      alternateName: ['aucklandia.com', 'Aucklandia Guide'],
      url: `${SITE_URL}/`,
      inLanguage: 'en-NZ',
      description: 'What’s on in Auckland: gigs, galleries, talks, film, sport, bars, markets, and walks. Updated twice a week.',
      publisher: { '@id': `${SITE_URL}/#organization` }
    },
    {
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}/#webpage`,
      url: `${SITE_URL}/`,
      name: `aucklandia — What’s on in Auckland (${rangeSpan})`,
      description: `Independent 14-day guide to Auckland events and places (${rangeSpan}): live gigs, art galleries, talks, film, sport, pubs, markets, pop-ups, and walks in Tāmaki Makaurau.`,
      inLanguage: 'en-NZ',
      dateModified: `${data.calendarStart}T09:00:00${offset}`,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: {
        '@type': 'City',
        name: 'Auckland',
        alternateName: 'Tāmaki Makaurau',
        sameAs: 'https://www.wikidata.org/wiki/Q37100'
      },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: OG_IMAGE_URL,
        width: 1200,
        height: 630
      },
      mainEntity: { '@id': `${SITE_URL}/#events-list` },
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['#hero-title', '.hero-lead', '#calendar-heading', '#anytime-heading', '#journal-heading']
      }
    },
    {
      '@type': 'ItemList',
      '@id': `${SITE_URL}/#events-list`,
      name: `Auckland weekly events calendar (${horizonSpan})`,
      description: `Curated ${horizonDays.length}-day schedule (14-day rolling view plus pre-staged runway) of live music, art exhibitions, talks, cinema, sport, bars, weekend markets, pop-ups, and walks in Auckland, New Zealand.`,
      numberOfItems: (data.events || []).length,
      itemListElement: (data.events || []).map((ev, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: buildEventSchema(ev)
      }))
    },
    {
      '@type': 'ItemList',
      '@id': `${SITE_URL}/#book-ahead-list`,
      name: 'Worth booking early in Auckland',
      description: 'Upcoming talks, visiting podcasters, stadium fixtures, and seasonal highlights across Tāmaki Makaurau.',
      numberOfItems: bookAheadSchemas.length,
      itemListElement: bookAheadSchemas.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item
      }))
    },
    {
      '@type': 'ItemList',
      '@id': `${SITE_URL}/#places-list`,
      name: 'Always good places in Auckland',
      description: 'Curated independent Auckland coffee roasters, neighbourhood wine and listening bars, cult eats, artist-run galleries, weekend markets, and coastal walks.',
      numberOfItems: (data.anytime || []).length,
      itemListElement: (data.anytime || []).map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: buildAlwaysGoodSchema(item)
      }))
    },
    ...(article ? [buildArticleSchema(article, data)] : []),
    {
      '@type': 'FAQPage',
      '@id': `${SITE_URL}/#faq`,
      mainEntity: FAQS.map(f => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.answer
        }
      }))
    }
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': graph
  };
}

function renderCatFiltersHtml(data) {
  const cats = data.categories || {};
  const keys = Object.keys(cats);
  return [
    `<button type="button" class="cat-pill active" data-main-cat="all" aria-pressed="true">${iconSvg('all')}All</button>`,
    ...keys.map(k => `<button type="button" class="cat-pill" data-main-cat="${escapeHtml(k)}" aria-pressed="false"><span class="cat-dot" style="background:${escapeHtml(cats[k].light)};"></span>${iconSvg(k)}${escapeHtml(cats[k].label)}</button>`)
  ].join('');
}

function getTimeSortKey(timeStr) {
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

function renderWeek1CalendarHtml(data, week1Days) {
  const cats = data.categories || {};
  const weekSet = new Set(week1Days.map(d => d.iso));
  const weekEvents = (data.events || []).filter(ev => weekSet.has(ev.date));

  return week1Days.map((day, idx) => {
    const dayEvents = sortEventsByTime(weekEvents.filter(ev => ev.date === day.iso));
    return `<div class="swiss-col ${day.isWeekend ? 'is-weekend' : ''} ${day.isToday ? 'is-today' : ''}" style="--col-i:${idx};">
            <div class="swiss-col-head">
              <div class="swiss-col-meta">
                <time class="swiss-dow" datetime="${day.iso}">${day.dow} · ${day.month}</time>
                ${day.isToday ? '<span class="swiss-today-tag">Today</span>' : ''}
              </div>
              <div class="swiss-date-num">${day.dayPad}</div>
            </div>
            <div class="swiss-col-events">
              ${dayEvents.length ? dayEvents.map(ev => {
                const c = cats[ev.category] || { light: '#145239', short: ev.category };
                return `<button type="button" class="cal-chip" data-open-id="${escapeHtml(ev.id)}" aria-haspopup="dialog" style="--chip-color:${escapeHtml(c.light)};">
                <div class="cal-chip-top">
                  <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${iconSvg(ev.category, 'cat-tag-ico')}${escapeHtml(c.short)}</span>
                  <span>${escapeHtml(ev.time)}</span>
                </div>
                <div class="cal-chip-title">${escapeHtml(ev.title)}</div>
                <div class="cal-chip-sub">${escapeHtml(ev.suburb)} · ${escapeHtml(ev.price)}</div>
              </button>`;
              }).join('') : '<div class="cal-empty-note">Quiet day — try a place from Always good below.</div>'}
            </div>
          </div>`;
  }).join('');
}

function renderNoscriptWeek2Html(data, week2Days) {
  const week2Set = new Set(week2Days.map(d => d.iso));
  const w2Events = (data.events || [])
    .filter(ev => week2Set.has(ev.date))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || (getTimeSortKey(a.time) - getTimeSortKey(b.time)));
  const rangeSpan = formatSpan(week2Days);
  const items = w2Events.map(ev => {
    const d = week2Days.find(x => x.iso === ev.date);
    const label = d ? `${d.dow} ${d.dayNum} ${d.month}` : ev.date;
    return `<li><strong>${escapeHtml(label)} (${escapeHtml(ev.time)})</strong> — <a href="${escapeHtml(ev.url)}" rel="noopener noreferrer">${escapeHtml(ev.title)}</a> at ${escapeHtml(formatVenueSuburb(ev.venue, ev.suburb))} (${escapeHtml(ev.price)}). ${escapeHtml(ev.blurb)}</li>`;
  }).join('\n              ');

  return `<div class="noscript-schedule">
            <h3>Next week in Auckland (${escapeHtml(rangeSpan)})</h3>
            <ul>
              ${items}
            </ul>
          </div>`;
}

function renderBookAheadHtml(data, visibleDays) {
  const cats = data.categories || {};
  const visibleBookAhead = filterVisibleBookAhead(data.bookAhead, visibleDays, data.calendarStart);
  return visibleBookAhead.map(ev => {
    const c = cats[ev.category] || { light: '#145239', short: ev.category };
    return `<article class="ahead-card" role="button" tabindex="0" data-open-id="${escapeHtml(ev.id)}" aria-haspopup="dialog" style="--chip-color:${escapeHtml(c.light)};">
              <div>
                <div class="ahead-top">
                  <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${iconSvg(ev.category, 'cat-tag-ico')}${escapeHtml(c.short)}</span>
                  <span class="ahead-date">${escapeHtml(ev.dateLabel)}</span>
                </div>
                <h4 class="ahead-title">${escapeHtml(ev.title)}</h4>
                <p class="ahead-venue">${escapeHtml(ev.venue)}</p>
              </div>
              <div class="guide-card-foot" style="padding-top:8px;">
                <span>${escapeHtml(ev.price)}</span>
                <span class="guide-cta">Details</span>
              </div>
            </article>`;
  }).join('');
}

function interleaveAllAnytime(items) {
  const outItems = items.filter(i => i.group === 'out');
  const outMixed = [];
  const outBuckets = [
    outItems.filter(i => i.category === 'walks'),
    outItems.filter(i => i.category === 'art'),
    outItems.filter(i => i.category === 'markets')
  ];
  const outSeen = new Set(outBuckets.flat().map(i => i.id));
  const outRest = outItems.filter(i => !outSeen.has(i.id));
  if (outRest.length) outBuckets.push(outRest);
  let addedOut = true;
  while (addedOut) {
    addedOut = false;
    for (const b of outBuckets) {
      if (b.length) {
        outMixed.push(b.shift());
        addedOut = true;
      }
    }
  }

  const buckets = [
    items.filter(i => i.group === 'coffee'),
    items.filter(i => i.group === 'drinking'),
    items.filter(i => i.group === 'eats'),
    outMixed,
    items.filter(i => i.group === 'books')
  ];
  const seen = new Set(buckets.flat().map(i => i.id));
  const rest = items.filter(i => !seen.has(i.id));
  if (rest.length) buckets.push(rest);

  const out = [];
  let added = true;
  while (added) {
    added = false;
    for (const b of buckets) {
      if (b.length) {
        out.push(b.shift());
        added = true;
      }
    }
  }
  return out;
}

function renderAnytimeHtml(data) {
  const cats = data.categories || {};
  const groupLabels = { coffee: 'Coffee', drinking: 'Drinking', eats: 'Eats', books: 'Books & Vinyl' };
  const pool = (Array.isArray(data.anytimePool) && data.anytimePool.length) ? data.anytimePool : (data.anytime || []);
  return interleaveAllAnytime(pool).map(item => {
    const c = cats[item.category] || { light: '#145239', label: item.category };
    const badge = groupLabels[item.group] || c.label;
    return `<article class="guide-card" role="button" tabindex="0" data-open-id="${escapeHtml(item.id)}" aria-haspopup="dialog" style="--chip-color:${escapeHtml(c.light)};">
              <div>
                <div class="guide-card-top">
                  <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${iconSvg(item.category, 'cat-tag-ico')}${escapeHtml(badge)}</span>
                  <span class="guide-suburb">${escapeHtml(item.suburb)} · ${escapeHtml(item.price)}</span>
                </div>
                <h3>${escapeHtml(item.title)}</h3>
                <div class="guide-when">${escapeHtml(item.when)}</div>
                <p class="guide-blurb">${escapeHtml(item.blurb)}</p>
              </div>
              <div class="guide-card-foot">
                <span>${escapeHtml(item.venue)}</span>
                <span class="guide-cta">Details</span>
              </div>
            </article>`;
  }).join('');
}

function renderArticlesHtml(data) {
  return (data.articles || []).map(a => `<a class="article-card" href="roundup/">
              <div class="card-image">
                <img src="${escapeHtml(a.image)}" alt="${escapeHtml(a.imageAlt || '')}" width="1600" height="850" loading="lazy" decoding="async" />
              </div>
              <div class="card-body">
                <div class="card-meta">${escapeHtml(a.date || 'This week')} · ${escapeHtml(a.minutes)} min read</div>
                <h3 class="card-title">${escapeHtml(a.title)}</h3>
                <p class="card-excerpt">${escapeHtml(a.excerpt)}</p>
                <span class="card-read">Read weekly roundup →</span>
              </div>
            </a>`).join('');
}

function replaceBlock(html, startMarker, endMarker, innerContent) {
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`Missing markers ${startMarker} .. ${endMarker} in index.html`);
  }
  return `${html.slice(0, startIdx + startMarker.length)}${innerContent}${html.slice(endIdx)}`;
}

function buildMetaBlock(data, days) {
  const rangeSpan = formatSpan([days[0], days[days.length - 1]]);
  const metaDesc = `What’s on in Auckland (${rangeSpan}): gigs, galleries, talks, film, sport, bars, markets, and walks. Updated twice a week.`;
  const ogDesc = `What’s on in Auckland (${rangeSpan}): gigs, galleries, talks, film, sport, bars, markets, and walks. Updated twice a week.`;

  return `
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
  <meta name="geo.region" content="NZ-AUK" />
  <meta name="geo.placename" content="Auckland, Tāmaki Makaurau" />
  <meta name="geo.position" content="-36.8485;174.7633" />
  <meta name="ICBM" content="-36.8485, 174.7633" />
  <link rel="canonical" href="${SITE_URL}/" />
  <link rel="alternate" hreflang="en-NZ" href="${SITE_URL}/" />
  <link rel="alternate" hreflang="x-default" href="${SITE_URL}/" />
  <link rel="alternate" type="text/markdown" title="aucklandia.com AI &amp; LLM Guide" href="${SITE_URL}/llms.txt" />
  <meta property="og:site_name" content="aucklandia" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="en_NZ" />
  <meta property="og:url" content="${SITE_URL}/" />
  <meta property="og:title" content="aucklandia — What’s on in Auckland | Good things happen when you go outside." />
  <meta property="og:description" content="${escapeHtml(ogDesc)}" />
  <meta property="og:image" content="${OG_IMAGE_URL}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="aucklandia — What’s on in Auckland | Good things happen when you go outside." />
  <meta name="twitter:description" content="${escapeHtml(ogDesc)}" />
  <meta name="twitter:image" content="${OG_IMAGE_URL}" />
  <meta name="twitter:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}" />
  `;
}

function loadRoundupArchive(rootDir, currentSlug = '') {
  const archivePath = path.join(rootDir, 'roundup-archive.json');
  if (!fs.existsSync(archivePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(archivePath, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    return parsed
      .filter(item => item && item.slug && item.title && Array.isArray(item.paragraphs) && item.paragraphs.length)
      .filter(item => item.slug !== currentSlug)
      .filter(item => {
        if (seen.has(item.slug)) return false;
        seen.add(item.slug);
        return true;
      })
      .sort((a, b) => String(b.isoDate || '').localeCompare(String(a.isoDate || '')));
  } catch {
    return [];
  }
}

function renderArchivePreviewHtml(archive, archiveBaseHref = 'roundup/archive/', maxItems = 3) {
  if (!archive.length) return '';
  const shown = archive.slice(0, maxItems);
  const itemsHtml = shown.map(item => `
              <li>
                <a class="archive-row" href="${escapeHtml(archiveBaseHref)}${escapeHtml(item.slug)}/">
                  <span class="archive-row-date">${escapeHtml(item.date || item.isoDate || '')}</span>
                  <span class="archive-row-title">${escapeHtml(item.title)}</span>
                  <span class="archive-row-cta" aria-hidden="true">Read →</span>
                </a>
              </li>`).join('');
  return `
          <div class="archive-strip" aria-labelledby="previous-roundups-heading">
            <div class="archive-strip-head">
              <h3 id="previous-roundups-heading" class="archive-strip-title">Previous roundups</h3>
              <a class="archive-strip-all" href="${escapeHtml(archiveBaseHref)}">All ${archive.length} archived ${archive.length === 1 ? 'edition' : 'editions'} →</a>
            </div>
            <ul class="archive-list">${itemsHtml}
            </ul>
          </div>`;
}

function updateIndexHtml(rootDir, data, visibleDays, horizonDays, archive = []) {
  const indexPath = path.join(rootDir, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');

  const week1 = visibleDays.slice(0, 7);
  const week2 = visibleDays.slice(7, 14);
  const week1Set = new Set(week1.map(d => d.iso));
  const week1Events = (data.events || []).filter(ev => week1Set.has(ev.date));
  const weekRangeText = `${week1[0].dow} ${week1[0].dayNum} ${week1[0].month} – ${week1[6].dow} ${week1[6].dayNum} ${week1[6].month}`;
  const weekCountText = week1Events.length === 1 ? '1 listing' : `${week1Events.length} listings`;

  const jsonLd = buildHomeJsonLd(data, visibleDays, horizonDays);
  const schemaScript = `\n  <script type="application/ld+json">\n${safeJsonLd(jsonLd)}\n  </script>\n  `;

  html = replaceBlock(html, '<!-- AUCKLANDIA:META:START -->', '<!-- AUCKLANDIA:META:END -->', buildMetaBlock(data, visibleDays));
  html = replaceBlock(html, '<!-- AUCKLANDIA:SCHEMA:START -->', '<!-- AUCKLANDIA:SCHEMA:END -->', schemaScript);

  html = html.replace(
    /(<span class="meta-pill" id="edition-label">)[^<]*(<\/span>)/,
    `$1${escapeHtml(data.edition)}$2`
  );
  html = html.replace(
    /(<span class="meta-text" id="edition-updated">)[\s\S]*?(<\/span>)/,
    `$1Updated <time datetime="${escapeHtml(data.calendarStart)}">${escapeHtml(data.updated)}</time>$2`
  );
  html = html.replace(
    /(<span id="week-range-label" class="week-range-inline">)[\s\S]*?(<\/span>)/,
    `$1${escapeHtml(weekRangeText)}$2`
  );
  html = html.replace(
    /(<span id="calendar-count" class="count-inline" aria-live="polite">)[\s\S]*?(<\/span>)/,
    `$1${escapeHtml(weekCountText)}$2`
  );
  html = html.replace(
    /(<button type="button" id="week-1-btn"[^>]*>)[^<]*(<\/button>)/,
    `$1This week (${escapeHtml(formatSpan(week1))})$2`
  );
  html = html.replace(
    /(<button type="button" id="week-2-btn"[^>]*>)[^<]*(<\/button>)/,
    `$1Next week (${escapeHtml(formatSpan(week2))})$2`
  );
  html = html.replace(
    /(<div id="calendar-squares" class="swiss-calendar" data-ssr-start=")[^"]*(")/,
    `$1${escapeHtml(data.calendarStart)}$2`
  );

  html = replaceBlock(html, '<!-- AUCKLANDIA:CAT_FILTERS:START -->', '<!-- AUCKLANDIA:CAT_FILTERS:END -->', renderCatFiltersHtml(data));
  html = replaceBlock(html, '<!-- AUCKLANDIA:CALENDAR:START -->', '<!-- AUCKLANDIA:CALENDAR:END -->', renderWeek1CalendarHtml(data, week1));
  html = replaceBlock(html, '<!-- AUCKLANDIA:NOSCRIPT_WEEK2:START -->', '<!-- AUCKLANDIA:NOSCRIPT_WEEK2:END -->', renderNoscriptWeek2Html(data, week2));
  html = replaceBlock(html, '<!-- AUCKLANDIA:BOOK_AHEAD:START -->', '<!-- AUCKLANDIA:BOOK_AHEAD:END -->', renderBookAheadHtml(data, visibleDays));
  html = replaceBlock(html, '<!-- AUCKLANDIA:ANYTIME:START -->', '<!-- AUCKLANDIA:ANYTIME:END -->', renderAnytimeHtml(data));
  html = replaceBlock(html, '<!-- AUCKLANDIA:ARTICLES:START -->', '<!-- AUCKLANDIA:ARTICLES:END -->', renderArticlesHtml(data));
  if (html.includes('<!-- AUCKLANDIA:ARCHIVE_PREVIEW:START -->')) {
    html = replaceBlock(html, '<!-- AUCKLANDIA:ARCHIVE_PREVIEW:START -->', '<!-- AUCKLANDIA:ARCHIVE_PREVIEW:END -->', renderArchivePreviewHtml(archive, 'roundup/archive/', 3));
  }

  fs.writeFileSync(indexPath, html, 'utf8');
}

function buildRoundupHtml(data, days, archive = []) {
  const article = (data.articles || [])[0];
  if (!article) throw new Error('No weekly roundup article found in content.js');

  const offset = getNzOffsetForDate(data.calendarStart);
  const week1 = days.slice(0, 7);
  const week1Set = new Set(week1.map(d => d.iso));
  const week1Events = (data.events || []).filter(ev => week1Set.has(ev.date));

  const roundupGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'aucklandia',
        url: `${SITE_URL}/`,
        logo: {
          '@type': 'ImageObject',
          url: LOGO_IMAGE_URL,
          width: 512,
          height: 512
        }
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${SITE_URL}/roundup/#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'aucklandia', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Weekly roundup', item: `${SITE_URL}/roundup/` }
        ]
      },
      buildArticleSchema(article, data)
    ]
  };

  const highlightsHtml = week1Events.map(ev => {
    const d = week1.find(x => x.iso === ev.date);
    const dayLabel = d ? `${d.dow} ${d.dayNum} ${d.month}` : ev.date;
    return `<li><strong>${escapeHtml(dayLabel)} · ${escapeHtml(ev.time)}</strong> — <a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer" data-outbound-id="${escapeHtml(ev.id)}" data-outbound-title="${escapeHtml(ev.title)}" data-outbound-cat="${escapeHtml(ev.category)}" data-outbound-suburb="${escapeHtml(ev.suburb || '')}" data-outbound-venue="${escapeHtml(ev.venue || '')}">${escapeHtml(ev.title)}</a>, ${escapeHtml(ev.venue)} (${escapeHtml(ev.suburb)} · ${escapeHtml(ev.price)})</li>`;
  }).join('\n          ');

  const isoPublished = `${data.calendarStart}T09:00:00${offset}`;
  const imgSrc = article.image.startsWith('http') ? article.image : `../${article.image}`;
  const year = data.calendarStart.slice(0, 4);
  const roundupDesc = (() => {
    const raw = String(article.excerpt || '').trim();
    if (raw.length <= 160) return raw;
    const firstSentence = raw.match(/^[^.!?]+[.!?]/)?.[0]?.trim();
    if (firstSentence && firstSentence.length >= 90 && firstSentence.length <= 160) return firstSentence;
    return `${raw.slice(0, 157).replace(/\s+\S*$/, '')}…`;
  })();

  return `<!doctype html>
<html lang="en-NZ" data-theme="daylight">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#F8F4DF" id="meta-theme-color" />
  <title>${escapeHtml(article.title)} — aucklandia</title>
  <meta name="description" content="${escapeHtml(roundupDesc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
  <meta name="geo.region" content="NZ-AUK" />
  <meta name="geo.placename" content="Auckland, Tāmaki Makaurau" />
  <link rel="canonical" href="${SITE_URL}/roundup/" />
  <link rel="alternate" hreflang="en-NZ" href="${SITE_URL}/roundup/" />
  <link rel="alternate" hreflang="x-default" href="${SITE_URL}/roundup/" />
  <link rel="alternate" type="text/markdown" title="aucklandia.com AI &amp; LLM Guide" href="${SITE_URL}/llms.txt" />
  <meta property="og:site_name" content="aucklandia" />
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="en_NZ" />
  <meta property="og:url" content="${SITE_URL}/roundup/" />
  <meta property="og:title" content="${escapeHtml(article.title)} — aucklandia" />
  <meta property="og:description" content="${escapeHtml(roundupDesc)}" />
  <meta property="og:image" content="${OG_IMAGE_URL}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:alt" content="${escapeHtml(article.imageAlt || OG_IMAGE_ALT)}" />
  <meta property="article:published_time" content="${escapeHtml(isoPublished)}" />
  <meta property="article:modified_time" content="${escapeHtml(isoPublished)}" />
  <meta property="article:section" content="Weekly roundup" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(article.title)} — aucklandia" />
  <meta name="twitter:description" content="${escapeHtml(roundupDesc)}" />
  <meta name="twitter:image" content="${OG_IMAGE_URL}" />
  <meta name="twitter:image:alt" content="${escapeHtml(article.imageAlt || OG_IMAGE_ALT)}" />

  <!-- Google tag (gtag.js) -->
  <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-JGYSSJ4Y5M"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-JGYSSJ4Y5M');
  </script>

  <link rel="icon" href="../assets/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="../assets/logo-512.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />

  <link rel="stylesheet" href="../tokens.css" />
  <link rel="stylesheet" href="../styles.css" />
  <script src="../nav.js" defer></script>

  <script type="application/ld+json">
${safeJsonLd(roundupGraph)}
  </script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>

  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <a class="wordmark" href="../" aria-label="aucklandia home">
        <svg class="brand-mark" viewBox="9 9 142 142" width="41" height="41" aria-hidden="true">
          <defs><clipPath id="ak-curtain-roundup-header"><circle cx="80" cy="80" r="66"/></clipPath></defs>
          <g clip-path="url(#ak-curtain-roundup-header)">
            <circle cx="80" cy="80" r="66" fill="var(--ak-logo-sky)"/>
            <circle class="curtain-sun" cx="106" cy="58" r="20" fill="var(--ak-logo-sun)"/>
            <rect x="14" y="92" width="132" height="22" fill="var(--ak-logo-kauri)"/>
            <rect x="14" y="112" width="132" height="38" fill="var(--ak-logo-water)"/>
            <g class="curtain-panel">
              <rect x="8" y="10" width="66" height="140" fill="var(--ak-logo-navy)"/>
              <rect x="66" y="10" width="10" height="140" fill="var(--ak-logo-cream)"/>
            </g>
          </g>
          <circle cx="80" cy="80" r="67.75" fill="none" stroke="var(--ak-logo-ring)" stroke-width="3.5"/>
        </svg>
        <span class="wordmark-text"><span>aucklandia</span><span class="wordmark-dot" aria-hidden="true"></span></span>
      </a>

      <nav class="site-nav" aria-label="Primary">
        <a href="../#calendar">Calendar</a>
        <a href="../#anytime">Always good</a>
        <a href="../about/">About</a>
        <a href="../#contact">Contact</a>
      </nav>

      <div class="header-actions">
        <button id="tempo-toggle" type="button" class="tempo-btn" aria-label="Switch colour theme between Daylight and After-Hours">
          After-Hours
        </button>
        <button id="nav-drawer-open" type="button" class="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="nav-drawer">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
        </button>
      </div>
    </div>
  </header>

  <dialog class="nav-drawer" id="nav-drawer" aria-label="Primary navigation">
    <div class="nav-drawer-scroller">
      <nav class="nav-drawer-sheet" aria-label="Mobile navigation">
        <div class="nav-drawer-head">
          <span class="nav-drawer-title">aucklandia<span class="footer-dot" aria-hidden="true">.</span></span>
          <button id="nav-drawer-close" type="button" class="nav-drawer-close" aria-label="Close menu" autofocus>Close</button>
        </div>
        <ul class="nav-drawer-list">
          <li><a href="../#calendar">Calendar</a></li>
          <li><a href="../#anytime">Always good</a></li>
          <li><a href="./" aria-current="page">Weekly roundup</a></li>
          <li><a href="../about/">About</a></li>
          <li><a href="../#contact">Contact</a></li>
        </ul>
        <p class="nav-drawer-foot">Good things happen when you go outside.</p>
      </nav>
    </div>
  </dialog>

  <main id="main" tabindex="-1">
    <article class="story-view container">
      <a href="../#calendar" class="btn btn-outline btn-sm" style="margin-bottom:24px;">← Back to weekly calendar</a>
      <div class="story-meta"><time datetime="${escapeHtml(data.calendarStart)}">${escapeHtml(article.date || data.updated)}</time> · ${escapeHtml(article.minutes)} min read · Weekly roundup</div>
      <h1>${escapeHtml(article.title)}</h1>
      <p class="story-lede">Good things happen when you go outside.</p>
      <div class="story-body">
        ${renderRoundupBodyHtml(article.paragraphs)}
      </div>

      <section class="noscript-schedule" aria-labelledby="roundup-listings-heading">
        <h2 id="roundup-listings-heading" style="font-size:18px;font-weight:800;margin-bottom:10px;">What’s on over the next 7 days (${escapeHtml(formatSpan(week1))})</h2>
        <ul>
          ${highlightsHtml}
        </ul>
      </section>

      <div class="newsletter-bar" id="newsletter" style="margin-top:24px;margin-bottom:0;">
        <div class="newsletter-bar-copy">
          <span class="newsletter-kicker">Monday &amp; Thursday email</span>
          <h2 class="newsletter-title" style="font-size:18px;">Get the Aucklandia newsletter</h2>
          <p class="newsletter-lead">A short plain-English email with the next 7 days on the calendar, Book Ahead ticket alerts, and one fact for the week.</p>
        </div>
        <form id="ak-roundup-newsletter-form" class="ak-newsletter-form" novalidate>
          <div class="hp-field" aria-hidden="true">
            <label for="ak-rnl-website">Website</label>
            <input type="text" id="ak-rnl-website" name="website" tabindex="-1" autocomplete="off" />
          </div>
          <div class="newsletter-input-row">
            <label class="sr-only" for="ak-rnl-email">Email address</label>
            <input type="email" id="ak-rnl-email" name="email" placeholder="you@example.com" required maxlength="254" autocomplete="email" />
            <button type="submit" class="btn btn-primary">Subscribe</button>
          </div>
          <div class="newsletter-turnstile" hidden>
            <div class="cf-turnstile" data-sitekey="0x4AAAAAAGXxYi45DsrmvA7Y" data-theme="auto"></div>
          </div>
          <span class="field-error" data-error-for="email"></span>
          <span class="field-error" data-error-for="turnstile"></span>
          <div class="form-status" role="status" aria-live="polite" hidden></div>
        </form>
      </div>

      <div class="story-actions">
        <button type="button" id="share-story-btn" class="btn btn-primary btn-sm">Share this post</button>
        <a href="../#calendar" class="btn btn-outline btn-sm">Open full 14-day calendar</a>
        ${archive.length ? '<a href="archive/" class="btn btn-outline btn-sm">Previous roundups</a>' : ''}
        <span id="share-status" class="meta-text" aria-live="polite"></span>
      </div>
      ${renderArchivePreviewHtml(archive, 'archive/', 5)}

      <img class="story-image" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(article.imageAlt || '')}" width="1600" height="850" loading="lazy" decoding="async" style="margin-top:28px;margin-bottom:0;" />
    </article>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <a href="../" class="footer-brand">
          <svg class="brand-mark" viewBox="9 9 142 142" width="34" height="34" aria-hidden="true">
            <defs><clipPath id="ak-curtain-roundup-footer"><circle cx="80" cy="80" r="66"/></clipPath></defs>
            <g clip-path="url(#ak-curtain-roundup-footer)">
              <circle cx="80" cy="80" r="66" fill="var(--ak-logo-sky)"/>
              <circle class="curtain-sun" cx="106" cy="58" r="20" fill="var(--ak-logo-sun)"/>
              <rect x="14" y="92" width="132" height="22" fill="var(--ak-logo-kauri)"/>
              <rect x="14" y="112" width="132" height="38" fill="var(--ak-logo-water)"/>
              <g class="curtain-panel">
                <rect x="8" y="10" width="66" height="140" fill="var(--ak-logo-navy)"/>
                <rect x="66" y="10" width="10" height="140" fill="var(--ak-logo-cream)"/>
              </g>
            </g>
            <circle cx="80" cy="80" r="67.75" fill="none" stroke="var(--ak-logo-ring)" stroke-width="3.5"/>
          </svg>
          <span>aucklandia<span class="footer-dot" aria-hidden="true">.</span></span>
        </a>
        <p class="footer-tagline">Good things happen when you go outside.</p>
      </div>
      <div class="footer-meta">
        <span>© ${escapeHtml(year)} aucklandia.com</span>
      </div>
    </div>
  </footer>

  <script>
    (() => {
      const root = document.documentElement;
      const btn = document.getElementById('tempo-toggle');
      const meta = document.getElementById('meta-theme-color');
      const apply = (theme) => {
        root.setAttribute('data-theme', theme);
        const night = theme === 'afterhours';
        if (btn) btn.textContent = night ? 'Daylight' : 'After-Hours';
        if (meta) meta.setAttribute('content', night ? '#0D1B2E' : '#F8F4DF');
      };
      const getNzDefault = () => {
        try {
          const h = Number(new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', hour: '2-digit', hour12: false }).format(new Date()));
          return (h >= 18 || h < 6) ? 'afterhours' : 'daylight';
        } catch { return 'daylight'; }
      };
      const saved = (() => { try { return localStorage.getItem('ak-theme'); } catch { return null; } })();
      apply((saved === 'afterhours' || saved === 'daylight') ? saved : getNzDefault());
      if (btn) btn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'afterhours' ? 'daylight' : 'afterhours';
        apply(next);
        try { localStorage.setItem('ak-theme', next); } catch {}
      });
      const shareBtn = document.getElementById('share-story-btn');
      const shareStatus = document.getElementById('share-status');
      if (shareBtn) shareBtn.addEventListener('click', async () => {
        if (navigator.share) {
          try {
            await navigator.share({ title: document.title, url: window.location.href });
            if (shareStatus) shareStatus.textContent = 'Shared.';
            return;
          } catch {}
        }
        try {
          await navigator.clipboard.writeText(window.location.href);
          if (shareStatus) shareStatus.textContent = 'Link copied — ready to share.';
        } catch {
          if (shareStatus) shareStatus.textContent = 'Copy the address from your browser bar.';
        }
      });

      let turnstileLoaded = false;
      const loadTurnstile = () => {
        if (turnstileLoaded) return;
        turnstileLoaded = true;
        const s = document.createElement('script');
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
        s.async = true;
        s.defer = true;
        document.head.appendChild(s);
      };
      const nlForm = document.getElementById('ak-roundup-newsletter-form');
      if (nlForm) {
        const turnstileWrap = nlForm.querySelector('.newsletter-turnstile');
        const submitBtn = nlForm.querySelector('button[type="submit"]');
        const statusBox = nlForm.querySelector('.form-status');
        const clearErrors = () => {
          nlForm.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
          if (statusBox) { statusBox.hidden = true; statusBox.className = 'form-status'; }
        };
        const setErr = (f, m) => {
          const el = nlForm.querySelector(\`[data-error-for="\${f}"]\`);
          if (el) el.textContent = m;
        };
        const showStatus = (type, msg) => {
          if (!statusBox) return;
          statusBox.textContent = msg;
          statusBox.className = \`form-status \${type}\`;
          statusBox.hidden = false;
        };
        nlForm.addEventListener('focusin', () => {
          if (turnstileWrap) turnstileWrap.hidden = false;
          loadTurnstile();
        }, { once: true });
        nlForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          clearErrors();
          if (turnstileWrap) turnstileWrap.hidden = false;
          loadTurnstile();
          const fd = new FormData(nlForm);
          const email = String(fd.get('email') || '').trim();
          const website = String(fd.get('website') || '');
          const turnstileToken = String(fd.get('cf-turnstile-response') || '').trim();
          if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
            setErr('email', 'Enter a valid email address.');
            return;
          }
          if (!turnstileToken) {
            setErr('turnstile', 'Complete the verification check to subscribe.');
            return;
          }
          if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Subscribing...'; }
          try {
            const res = await fetch('https://aucklandia-newsletter.formgate-worker.workers.dev/subscribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, website, turnstile_token: turnstileToken, source: 'roundup-page' })
            });
            const result = await res.json().catch(() => ({}));
            if (res.ok && result.ok) {
              showStatus('success', result.message || 'Subscribed. Look out for Monday & Thursday editions.');
              if (typeof window.gtag === 'function') {
                window.gtag('event', 'newsletter_signup', { location: 'roundup-page' });
              }
              nlForm.reset();
              if (window.turnstile) window.turnstile.reset();
            } else {
              showStatus('error', result.error || 'Could not subscribe right now. Please try again.');
              if (window.turnstile) window.turnstile.reset();
            }
          } catch {
            showStatus('error', 'Network error while subscribing. Please try again.');
          } finally {
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Subscribe'; }
          }
        });
      }
      document.addEventListener('click', (e) => {
        const a = e.target.closest('a[data-outbound-id]');
        if (!a || typeof window.gtag !== 'function') return;
        window.gtag('event', 'outbound_event_click', {
          event_id: a.dataset.outboundId || '',
          event_title: a.dataset.outboundTitle || '',
          event_category: a.dataset.outboundCat || '',
          event_suburb: a.dataset.outboundSuburb || '',
          event_venue: a.dataset.outboundVenue || '',
          event_source: 'roundup',
          link_url: a.href || '',
          transport_type: 'beacon'
        });
      });
    })();
  </script>
</body>
</html>
`;
}

function buildSubpageThemeScript(includeShare = false) {
  return `  <script>
    (() => {
      const root = document.documentElement;
      const btn = document.getElementById('tempo-toggle');
      const meta = document.getElementById('meta-theme-color');
      const apply = (theme) => {
        root.setAttribute('data-theme', theme);
        const night = theme === 'afterhours';
        if (btn) btn.textContent = night ? 'Daylight' : 'After-Hours';
        if (meta) meta.setAttribute('content', night ? '#0D1B2E' : '#F8F4DF');
      };
      const getNzDefault = () => {
        try {
          const h = Number(new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', hour: '2-digit', hour12: false }).format(new Date()));
          return (h >= 18 || h < 6) ? 'afterhours' : 'daylight';
        } catch { return 'daylight'; }
      };
      const saved = (() => { try { return localStorage.getItem('ak-theme'); } catch { return null; } })();
      apply((saved === 'afterhours' || saved === 'daylight') ? saved : getNzDefault());
      if (btn) btn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'afterhours' ? 'daylight' : 'afterhours';
        apply(next);
        try { localStorage.setItem('ak-theme', next); } catch {}
      });${includeShare ? `
      const shareBtn = document.getElementById('share-story-btn');
      const shareStatus = document.getElementById('share-status');
      if (shareBtn) shareBtn.addEventListener('click', async () => {
        if (navigator.share) {
          try {
            await navigator.share({ title: document.title, url: window.location.href });
            if (shareStatus) shareStatus.textContent = 'Shared.';
            return;
          } catch {}
        }
        try {
          await navigator.clipboard.writeText(window.location.href);
          if (shareStatus) shareStatus.textContent = 'Link copied.';
        } catch {
          if (shareStatus) shareStatus.textContent = window.location.href;
        }
      });` : ''}
    })();
  </script>`;
}

function buildArchiveIndexHtml(data, archive = []) {
  const current = (data.articles || [])[0];
  const year = String(data.calendarStart || '2026').slice(0, 4);
  const canonicalUrl = `${SITE_URL}/roundup/archive/`;
  const pageTitle = 'Previous roundups (Archive) — aucklandia';
  const pageDesc = 'Past weekly guides to Auckland: gigs, galleries, talks, film, sport, bars, markets, and walks from aucklandia.com.';

  const archiveGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'aucklandia',
        url: `${SITE_URL}/`,
        logo: { '@type': 'ImageObject', url: LOGO_IMAGE_URL, width: 512, height: 512 }
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'aucklandia', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Weekly roundup', item: `${SITE_URL}/roundup/` },
          { '@type': 'ListItem', position: 3, name: 'Archive', item: canonicalUrl }
        ]
      },
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        name: 'Previous weekly roundups — aucklandia',
        description: pageDesc,
        url: canonicalUrl,
        inLanguage: 'en-NZ',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: archive.length + (current ? 1 : 0),
          itemListElement: [
            ...(current ? [{
              '@type': 'ListItem',
              position: 1,
              name: current.title,
              url: `${SITE_URL}/roundup/`
            }] : []),
            ...archive.map((item, i) => ({
              '@type': 'ListItem',
              position: i + (current ? 2 : 1),
              name: item.title,
              url: `${SITE_URL}/roundup/archive/${item.slug}/`
            }))
          ]
        }
      }
    ]
  };

  const currentCardHtml = current ? `
      <a class="archive-card archive-card--current" href="../">
        <div class="archive-card-meta">
          <span class="archive-badge">Current edition</span>
          <span>${escapeHtml(current.date || data.updated)} · ${escapeHtml(current.minutes || 3)} min read</span>
        </div>
        <h2>${escapeHtml(current.title)}</h2>
        <p>${escapeHtml(current.excerpt || '')}</p>
        <span class="card-read">Read this week’s roundup →</span>
      </a>` : '';

  const pastCardsHtml = archive.length
    ? archive.map(item => `
      <a class="archive-card" href="${escapeHtml(item.slug)}/">
        <div class="archive-card-meta">
          <time datetime="${escapeHtml(item.isoDate || '')}">${escapeHtml(item.date || item.isoDate || '')}</time>
          <span>· ${escapeHtml(item.minutes || 3)} min read</span>
        </div>
        <h2>${escapeHtml(item.title)}</h2>
        <p>${escapeHtml(item.excerpt || '')}</p>
        <span class="card-read">Read archived roundup →</span>
      </a>`).join('')
    : `<p class="story-lede">Past weekly roundups will appear here automatically each time a new edition is published.</p>`;

  return `<!DOCTYPE html>
<html lang="en-NZ" data-theme="daylight">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(pageDesc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <meta name="theme-color" content="#F8F4DF" id="meta-theme-color" />
  <link rel="canonical" href="${canonicalUrl}" />
  <link rel="alternate" hreflang="en-NZ" href="${canonicalUrl}" />
  <link rel="alternate" hreflang="x-default" href="${canonicalUrl}" />
  <meta property="og:site_name" content="aucklandia" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="en_NZ" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(pageDesc)}" />
  <meta property="og:image" content="${OG_IMAGE_URL}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(pageDesc)}" />
  <meta name="twitter:image" content="${OG_IMAGE_URL}" />
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-JGYSSJ4Y5M"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-JGYSSJ4Y5M');
  </script>
  <link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../../tokens.css" />
  <link rel="stylesheet" href="../../styles.css" />
  <script>
    (() => {
      try {
        const saved = localStorage.getItem('ak-theme');
        let theme = (saved === 'afterhours' || saved === 'daylight') ? saved : '';
        if (!theme) {
          const h = Number(new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', hour: '2-digit', hour12: false }).format(new Date()));
          theme = (h >= 18 || h < 6) ? 'afterhours' : 'daylight';
        }
        document.documentElement.setAttribute('data-theme', theme);
        const m = document.getElementById('meta-theme-color');
        if (m) m.setAttribute('content', theme === 'afterhours' ? '#0D1B2E' : '#F8F4DF');
      } catch {}
    })();
  </script>
  <script src="../../nav.js" defer></script>
  <script type="application/ld+json">
${safeJsonLd(archiveGraph)}
  </script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>

  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <a class="wordmark" href="../../" aria-label="aucklandia home">
        <svg class="brand-mark" viewBox="9 9 142 142" width="41" height="41" aria-hidden="true">
          <defs><clipPath id="ak-curtain-archive-header"><circle cx="80" cy="80" r="66"/></clipPath></defs>
          <g clip-path="url(#ak-curtain-archive-header)">
            <circle cx="80" cy="80" r="66" fill="var(--ak-logo-sky)"/>
            <circle class="curtain-sun" cx="106" cy="58" r="20" fill="var(--ak-logo-sun)"/>
            <rect x="14" y="92" width="132" height="22" fill="var(--ak-logo-kauri)"/>
            <rect x="14" y="112" width="132" height="38" fill="var(--ak-logo-water)"/>
            <g class="curtain-panel">
              <rect x="8" y="10" width="66" height="140" fill="var(--ak-logo-navy)"/>
              <rect x="66" y="10" width="10" height="140" fill="var(--ak-logo-cream)"/>
            </g>
          </g>
          <circle cx="80" cy="80" r="67.75" fill="none" stroke="var(--ak-logo-ring)" stroke-width="3.5"/>
        </svg>
        <span class="wordmark-text"><span>aucklandia</span><span class="wordmark-dot" aria-hidden="true"></span></span>
      </a>

      <nav class="site-nav" aria-label="Primary">
        <a href="../../#calendar">Calendar</a>
        <a href="../../#anytime">Always good</a>
        <a href="../../about/">About</a>
        <a href="../../#contact">Contact</a>
      </nav>

      <div class="header-actions">
        <button id="tempo-toggle" type="button" class="tempo-btn" aria-label="Switch colour theme between Daylight and After-Hours">
          After-Hours
        </button>
        <button id="nav-drawer-open" type="button" class="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="nav-drawer">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
        </button>
      </div>
    </div>
  </header>

  <dialog class="nav-drawer" id="nav-drawer" aria-label="Primary navigation">
    <div class="nav-drawer-scroller">
      <nav class="nav-drawer-sheet" aria-label="Mobile navigation">
        <div class="nav-drawer-head">
          <span class="nav-drawer-title">aucklandia<span class="footer-dot" aria-hidden="true">.</span></span>
          <button id="nav-drawer-close" type="button" class="nav-drawer-close" aria-label="Close menu" autofocus>Close</button>
        </div>
        <ul class="nav-drawer-list">
          <li><a href="../../#calendar">Calendar</a></li>
          <li><a href="../../#anytime">Always good</a></li>
          <li><a href="../" aria-current="page">Weekly roundup</a></li>
          <li><a href="../../about/">About</a></li>
          <li><a href="../../#contact">Contact</a></li>
        </ul>
        <p class="nav-drawer-foot">Good things happen when you go outside.</p>
      </nav>
    </div>
  </dialog>

  <main id="main" tabindex="-1">
    <section class="story-view container">
      <a href="../../#calendar" class="btn btn-outline btn-sm" style="margin-bottom:24px;">← Back to weekly calendar</a>
      <div class="story-meta">Weekly roundup archive · ${archive.length + (current ? 1 : 0)} editions</div>
      <h1>Previous roundups</h1>
      <p class="story-lede">Past weekly guides to Auckland. Browse previous editions to see the gigs, galleries, talks, film, sport, bars, markets, and walks we cover.</p>

      <div class="archive-index-list">
        ${currentCardHtml}
        ${pastCardsHtml}
      </div>

      <div class="story-actions">
        <a href="../" class="btn btn-primary btn-sm">Read this week’s roundup</a>
        <a href="../../#calendar" class="btn btn-outline btn-sm">Open live 14-day calendar</a>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <a href="../../" class="footer-brand">
          <svg class="brand-mark" viewBox="9 9 142 142" width="34" height="34" aria-hidden="true">
            <defs><clipPath id="ak-curtain-archive-footer"><circle cx="80" cy="80" r="66"/></clipPath></defs>
            <g clip-path="url(#ak-curtain-archive-footer)">
              <circle cx="80" cy="80" r="66" fill="var(--ak-logo-sky)"/>
              <circle class="curtain-sun" cx="106" cy="58" r="20" fill="var(--ak-logo-sun)"/>
              <rect x="14" y="92" width="132" height="22" fill="var(--ak-logo-kauri)"/>
              <rect x="14" y="112" width="132" height="38" fill="var(--ak-logo-water)"/>
              <g class="curtain-panel">
                <rect x="8" y="10" width="66" height="140" fill="var(--ak-logo-navy)"/>
                <rect x="66" y="10" width="10" height="140" fill="var(--ak-logo-cream)"/>
              </g>
            </g>
            <circle cx="80" cy="80" r="67.75" fill="none" stroke="var(--ak-logo-ring)" stroke-width="3.5"/>
          </svg>
          <span>aucklandia<span class="footer-dot" aria-hidden="true">.</span></span>
        </a>
        <p class="footer-tagline">Good things happen when you go outside.</p>
      </div>
      <div class="footer-meta">
        <span>© ${escapeHtml(year)} aucklandia.com</span>
      </div>
    </div>
  </footer>

${buildSubpageThemeScript(false)}
</body>
</html>
`;
}

function buildArchivedRoundupHtml(data, item, archive = [], idx = 0) {
  const iso = item.isoDate || data.calendarStart;
  const offset = getNzOffsetForDate(iso);
  const year = String(iso || '2026').slice(0, 4);
  const canonicalUrl = `${SITE_URL}/roundup/archive/${item.slug}/`;
  const imgSrc = `../../../${item.image || 'assets/harbour.svg'}`;
  const newerItem = idx > 0 ? archive[idx - 1] : null;
  const olderItem = idx + 1 < archive.length ? archive[idx + 1] : null;

  const archivedGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'aucklandia',
        url: `${SITE_URL}/`,
        logo: { '@type': 'ImageObject', url: LOGO_IMAGE_URL, width: 512, height: 512 }
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'aucklandia', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Weekly roundup', item: `${SITE_URL}/roundup/` },
          { '@type': 'ListItem', position: 3, name: 'Archive', item: `${SITE_URL}/roundup/archive/` },
          { '@type': 'ListItem', position: 4, name: item.title, item: canonicalUrl }
        ]
      },
      {
        '@type': 'Article',
        '@id': `${canonicalUrl}#article`,
        headline: item.title,
        description: item.excerpt || '',
        datePublished: `${iso}T09:00:00${offset}`,
        dateModified: `${iso}T09:00:00${offset}`,
        inLanguage: 'en-NZ',
        articleSection: 'Weekly roundup archive',
        wordCount: (item.paragraphs || []).join(' ').trim().split(/\s+/).filter(Boolean).length,
        url: canonicalUrl,
        mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
        image: {
          '@type': 'ImageObject',
          url: OG_IMAGE_URL,
          width: 1200,
          height: 630,
          caption: item.imageAlt || OG_IMAGE_ALT
        },
        author: { '@id': `${SITE_URL}/#organization` },
        publisher: { '@id': `${SITE_URL}/#organization` },
        about: {
          '@type': 'City',
          name: 'Auckland',
          alternateName: 'Tāmaki Makaurau',
          sameAs: 'https://www.wikidata.org/wiki/Q37100'
        }
      }
    ]
  };

  const pagerHtml = (newerItem || olderItem) ? `
      <nav class="archive-pager" aria-label="Adjacent archived editions">
        ${newerItem
          ? `<a class="archive-pager-link" href="../${escapeHtml(newerItem.slug)}/"><span class="archive-pager-dir">← Newer edition</span><span class="archive-pager-title">${escapeHtml(newerItem.title)}</span></a>`
          : `<a class="archive-pager-link" href="../../"><span class="archive-pager-dir">← Current edition</span><span class="archive-pager-title">This week’s roundup</span></a>`}
        ${olderItem
          ? `<a class="archive-pager-link archive-pager-link--next" href="../${escapeHtml(olderItem.slug)}/"><span class="archive-pager-dir">Older edition →</span><span class="archive-pager-title">${escapeHtml(olderItem.title)}</span></a>`
          : ''}
      </nav>` : '';

  return `<!DOCTYPE html>
<html lang="en-NZ" data-theme="daylight">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(item.title)} (Archive) — aucklandia</title>
  <meta name="description" content="${escapeHtml(item.excerpt || '')}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <meta name="theme-color" content="#F8F4DF" id="meta-theme-color" />
  <link rel="canonical" href="${canonicalUrl}" />
  <link rel="alternate" hreflang="en-NZ" href="${canonicalUrl}" />
  <link rel="alternate" hreflang="x-default" href="${canonicalUrl}" />
  <meta property="og:site_name" content="aucklandia" />
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="en_NZ" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:title" content="${escapeHtml(item.title)} — aucklandia archive" />
  <meta property="og:description" content="${escapeHtml(item.excerpt || '')}" />
  <meta property="og:image" content="${OG_IMAGE_URL}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeHtml(item.imageAlt || OG_IMAGE_ALT)}" />
  <meta property="article:published_time" content="${iso}T09:00:00${offset}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(item.title)} — aucklandia archive" />
  <meta name="twitter:description" content="${escapeHtml(item.excerpt || '')}" />
  <meta name="twitter:image" content="${OG_IMAGE_URL}" />
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-JGYSSJ4Y5M"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-JGYSSJ4Y5M');
  </script>
  <link rel="icon" href="../../../assets/favicon.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../../../tokens.css" />
  <link rel="stylesheet" href="../../../styles.css" />
  <script>
    (() => {
      try {
        const saved = localStorage.getItem('ak-theme');
        let theme = (saved === 'afterhours' || saved === 'daylight') ? saved : '';
        if (!theme) {
          const h = Number(new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', hour: '2-digit', hour12: false }).format(new Date()));
          theme = (h >= 18 || h < 6) ? 'afterhours' : 'daylight';
        }
        document.documentElement.setAttribute('data-theme', theme);
        const m = document.getElementById('meta-theme-color');
        if (m) m.setAttribute('content', theme === 'afterhours' ? '#0D1B2E' : '#F8F4DF');
      } catch {}
    })();
  </script>
  <script src="../../../nav.js" defer></script>
  <script type="application/ld+json">
${safeJsonLd(archivedGraph)}
  </script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>

  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <a class="wordmark" href="../../../" aria-label="aucklandia home">
        <svg class="brand-mark" viewBox="9 9 142 142" width="41" height="41" aria-hidden="true">
          <defs><clipPath id="ak-curtain-archived-header"><circle cx="80" cy="80" r="66"/></clipPath></defs>
          <g clip-path="url(#ak-curtain-archived-header)">
            <circle cx="80" cy="80" r="66" fill="var(--ak-logo-sky)"/>
            <circle class="curtain-sun" cx="106" cy="58" r="20" fill="var(--ak-logo-sun)"/>
            <rect x="14" y="92" width="132" height="22" fill="var(--ak-logo-kauri)"/>
            <rect x="14" y="112" width="132" height="38" fill="var(--ak-logo-water)"/>
            <g class="curtain-panel">
              <rect x="8" y="10" width="66" height="140" fill="var(--ak-logo-navy)"/>
              <rect x="66" y="10" width="10" height="140" fill="var(--ak-logo-cream)"/>
            </g>
          </g>
          <circle cx="80" cy="80" r="67.75" fill="none" stroke="var(--ak-logo-ring)" stroke-width="3.5"/>
        </svg>
        <span class="wordmark-text"><span>aucklandia</span><span class="wordmark-dot" aria-hidden="true"></span></span>
      </a>

      <nav class="site-nav" aria-label="Primary">
        <a href="../../../#calendar">Calendar</a>
        <a href="../../../#anytime">Always good</a>
        <a href="../../../about/">About</a>
        <a href="../../../#contact">Contact</a>
      </nav>

      <div class="header-actions">
        <button id="tempo-toggle" type="button" class="tempo-btn" aria-label="Switch colour theme between Daylight and After-Hours">
          After-Hours
        </button>
        <button id="nav-drawer-open" type="button" class="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="nav-drawer">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
        </button>
      </div>
    </div>
  </header>

  <dialog class="nav-drawer" id="nav-drawer" aria-label="Primary navigation">
    <div class="nav-drawer-scroller">
      <nav class="nav-drawer-sheet" aria-label="Mobile navigation">
        <div class="nav-drawer-head">
          <span class="nav-drawer-title">aucklandia<span class="footer-dot" aria-hidden="true">.</span></span>
          <button id="nav-drawer-close" type="button" class="nav-drawer-close" aria-label="Close menu" autofocus>Close</button>
        </div>
        <ul class="nav-drawer-list">
          <li><a href="../../../#calendar">Calendar</a></li>
          <li><a href="../../../#anytime">Always good</a></li>
          <li><a href="../../" aria-current="page">Weekly roundup</a></li>
          <li><a href="../../../about/">About</a></li>
          <li><a href="../../../#contact">Contact</a></li>
        </ul>
        <p class="nav-drawer-foot">Good things happen when you go outside.</p>
      </nav>
    </div>
  </dialog>

  <main id="main" tabindex="-1">
    <article class="story-view container">
      <a href="../" class="btn btn-outline btn-sm" style="margin-bottom:20px;">← All previous roundups</a>

      <div class="archive-notice" role="note">
        <span><strong>Archived edition</strong> from ${escapeHtml(item.date || iso)} — these events have passed.</span>
        <a href="../../">Read this week’s roundup →</a>
      </div>

      <div class="story-meta"><time datetime="${escapeHtml(iso)}">${escapeHtml(item.date || iso)}</time> · ${escapeHtml(item.minutes || 3)} min read · Weekly roundup archive</div>
      <h1>${escapeHtml(item.title)}</h1>
      <p class="story-lede">Good things happen when you go outside.</p>
      <div class="story-body">
        ${renderRoundupBodyHtml(item.paragraphs)}
      </div>

      ${pagerHtml}

      <div class="story-actions">
        <button type="button" id="share-story-btn" class="btn btn-primary btn-sm">Share this post</button>
        <a href="../../" class="btn btn-outline btn-sm">This week’s roundup</a>
        <a href="../../../#calendar" class="btn btn-outline btn-sm">Open live 14-day calendar</a>
        <span id="share-status" class="meta-text" aria-live="polite"></span>
      </div>

      <img class="story-image" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.imageAlt || '')}" width="1600" height="850" loading="lazy" decoding="async" style="margin-top:28px;margin-bottom:0;" />
    </article>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <a href="../../../" class="footer-brand">
          <svg class="brand-mark" viewBox="9 9 142 142" width="34" height="34" aria-hidden="true">
            <defs><clipPath id="ak-curtain-archived-footer"><circle cx="80" cy="80" r="66"/></clipPath></defs>
            <g clip-path="url(#ak-curtain-archived-footer)">
              <circle cx="80" cy="80" r="66" fill="var(--ak-logo-sky)"/>
              <circle class="curtain-sun" cx="106" cy="58" r="20" fill="var(--ak-logo-sun)"/>
              <rect x="14" y="92" width="132" height="22" fill="var(--ak-logo-kauri)"/>
              <rect x="14" y="112" width="132" height="38" fill="var(--ak-logo-water)"/>
              <g class="curtain-panel">
                <rect x="8" y="10" width="66" height="140" fill="var(--ak-logo-navy)"/>
                <rect x="66" y="10" width="10" height="140" fill="var(--ak-logo-cream)"/>
              </g>
            </g>
            <circle cx="80" cy="80" r="67.75" fill="none" stroke="var(--ak-logo-ring)" stroke-width="3.5"/>
          </svg>
          <span>aucklandia<span class="footer-dot" aria-hidden="true">.</span></span>
        </a>
        <p class="footer-tagline">Good things happen when you go outside.</p>
      </div>
      <div class="footer-meta">
        <span>© ${escapeHtml(year)} aucklandia.com</span>
      </div>
    </div>
  </footer>

${buildSubpageThemeScript(true)}
</body>
</html>
`;
}

function buildRobotsTxt() {
  return `# robots.txt for https://aucklandia.com
# Search engines and AI answer/search engines are welcome to crawl, index, and cite this guide.
# AI/LLM structured Markdown guides: https://aucklandia.com/llms.txt and https://aucklandia.com/llms-full.txt

User-agent: *
Allow: /

User-agent: Googlebot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Applebot
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Meta-ExternalAgent
Allow: /

User-agent: Amazonbot
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
}

function buildSitemapXml(data, archive = []) {
  const lastmod = data.calendarStart;
  const archiveUrls = archive.map(item => `  <url>
    <loc>${SITE_URL}/roundup/archive/${escapeHtml(item.slug)}/</loc>
    <lastmod>${escapeHtml(item.isoDate || lastmod)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE_URL}/about/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>${SITE_URL}/roundup/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${SITE_URL}/roundup/archive/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>${archiveUrls ? `\n${archiveUrls}` : ''}
</urlset>
`;
}

function buildLlmsTxt(data, visibleDays, archive = []) {
  const week1 = visibleDays.slice(0, 7);
  const fullSpan = formatSpan([visibleDays[0], visibleDays[visibleDays.length - 1]]);
  const article = (data.articles || [])[0];
  const week1Set = new Set(week1.map(d => d.iso));
  const week1Events = (data.events || []).filter(ev => week1Set.has(ev.date));
  const visibleBookAhead = filterVisibleBookAhead(data.bookAhead, visibleDays, data.calendarStart);

  const lines = [
    '# aucklandia.com',
    '',
    '> What’s on in Auckland (Tāmaki Makaurau): gigs, galleries, talks, film, sport, bars, markets, and walks. Updated Mondays at 4:00pm NZT and Thursdays at 7:30am NZT.',
    '',
    `Current edition: ${data.edition} (Updated ${data.updated}; 14-day schedule ${fullSpan}).`,
    '',
    '## Key Pages',
    '',
    `- [Auckland 14-Day Events Calendar & Always Good Guide](${SITE_URL}/): Live 14-day rolling schedule across 8 topics (backed by a 21-day pre-staged runway), upcoming Book Ahead highlights, and ${(Array.isArray(data.anytimePool) && data.anytimePool.length) ? data.anytimePool.length : (data.anytime || []).length} Always Good Auckland staples.`,
    `- [About aucklandia](${SITE_URL}/about/): Independent Auckland events and culture guide launched in December 2026 by a small local team.`,
    `- [Weekly Roundup: ${article ? article.title : 'This week in Tāmaki Makaurau'}](${SITE_URL}/roundup/): Plain-English editorial overview of this week’s standout Auckland picks.`,
    `- [Previous Roundups Archive](${SITE_URL}/roundup/archive/): Archive of past weekly editions (${archive.length} archived ${archive.length === 1 ? 'edition' : 'editions'}).`,
    `- [Full Structured Listings for AI & Answer Engines](${SITE_URL}/llms-full.txt): Complete curated calendar horizon, Book Ahead events, Always Good Auckland venues, and full weekly roundup text.`,
    '',
    `## This Week’s Auckland Highlights (${formatSpan(week1)})`,
    '',
    ...week1Events.map(ev => `- **${ev.date}** (${ev.time}) — [${ev.title}](${ev.url}) at ${formatVenueSuburb(ev.venue, ev.suburb)} (${ev.price}): ${ev.blurb}`),
    '',
    '## Always Good Auckland Places (Active Rotation)',
    '',
    ...(data.anytime || []).map(item => `- [${item.title}](${item.url}) (${item.suburb} · ${item.price}) — ${item.blurb}`),
    '',
    '## Worth Booking Early',
    '',
    ...visibleBookAhead.map(ev => `- **${ev.dateLabel}** — [${ev.title}](${ev.url}) at ${ev.venue} (${ev.price})`),
    ''
  ];

  return lines.join('\n');
}

function buildLlmsFullTxt(data, visibleDays, horizonDays) {
  const cats = data.categories || {};
  const fullSpan = formatSpan([horizonDays[0], horizonDays[horizonDays.length - 1]]);
  const article = (data.articles || [])[0];
  const pool = Array.isArray(data.anytimePool) && data.anytimePool.length ? data.anytimePool : (data.anytime || []);
  const visibleBookAhead = filterVisibleBookAhead(data.bookAhead, visibleDays, data.calendarStart);

  const lines = [
    '# aucklandia.com — Complete Auckland Events & Places Digest',
    '',
    '> Good things happen when you go outside. Independent guide to Tāmaki Makaurau (Auckland, New Zealand), updated Mondays 4:00pm NZT and Thursdays 7:30am NZT.',
    '',
    `- Website: ${SITE_URL}/`,
    `- Weekly Roundup: ${SITE_URL}/roundup/`,
    `- Edition: ${data.edition}`,
    `- Last updated: ${data.updated} (${data.calendarStart})`,
    `- Curated horizon (${horizonDays.length} days): ${fullSpan} (${horizonDays[0].iso} to ${horizonDays[horizonDays.length - 1].iso})`,
    '',
    `## ${horizonDays.length}-Day Auckland Events Calendar`,
    ''
  ];

  for (const day of horizonDays) {
    const dayEvents = sortEventsByTime((data.events || []).filter(ev => ev.date === day.iso));
    if (!dayEvents.length) continue;
    lines.push(`### ${day.dow} ${day.dayNum} ${day.month} (${day.iso})`);
    lines.push('');
    for (const ev of dayEvents) {
      const catLabel = (cats[ev.category] && cats[ev.category].label) || ev.category;
      lines.push(`- **${ev.title}** (${catLabel})`);
      lines.push(`  - When: ${ev.date} · ${ev.time}`);
      lines.push(`  - Where: ${ev.venue} (${ev.suburb}, Auckland)`);
      lines.push(`  - Cost: ${ev.price}`);
      lines.push(`  - Summary: ${ev.blurb} ${ev.verdict}`);
      lines.push(`  - Practical tip: ${ev.tip}`);
      lines.push(`  - Official link (${ev.source}): ${ev.url}`);
    }
    lines.push('');
  }

  lines.push('## Worth Booking Early (Upcoming Auckland Highlights)');
  lines.push('');
  for (const ev of visibleBookAhead) {
    const catLabel = (cats[ev.category] && cats[ev.category].label) || ev.category;
    lines.push(`- **${ev.title}** (${catLabel} · ${ev.dateLabel})`);
    lines.push(`  - Where: ${ev.venue} (${ev.suburb}, Auckland)`);
    lines.push(`  - Cost: ${ev.price}`);
    lines.push(`  - Summary: ${ev.verdict}`);
    lines.push(`  - Practical tip: ${ev.tip}`);
    lines.push(`  - Official link (${ev.source}): ${ev.url}`);
  }
  lines.push('');

  lines.push('## Always Good Auckland Places (Coffee, Bars, Eats, Bookshops, Galleries, Markets & Walks)');
  lines.push('');
  for (const item of pool) {
    const catLabel = (cats[item.category] && cats[item.category].label) || item.category;
    lines.push(`- **${item.title}** (${catLabel})`);
    lines.push(`  - Where: ${item.venue} (${item.suburb}, Auckland)`);
    lines.push(`  - Hours / cadence: ${item.when}`);
    lines.push(`  - Cost: ${item.price}`);
    lines.push(`  - Summary: ${item.blurb} ${item.verdict}`);
    lines.push(`  - Practical tip: ${item.tip}`);
    lines.push(`  - Official link (${item.source}): ${item.url}`);
  }
  lines.push('');

  if (article) {
    lines.push(`## Weekly Roundup: ${article.title}`);
    lines.push('');
    lines.push(`Published: ${article.date} · Canonical URL: ${SITE_URL}/roundup/`);
    lines.push('');
    lines.push(article.excerpt);
    lines.push('');
    for (const p of (article.paragraphs || [])) {
      const t = String(p || '').trim();
      if (!t) continue;
      if (isRoundupDayBullet(t)) {
        lines.push(`- ${t.replace(/^[-*•]\s+/, '')}`);
      } else {
        if (lines.length && lines[lines.length - 1].startsWith('- ')) lines.push('');
        lines.push(t);
        lines.push('');
      }
    }
    if (lines.length && lines[lines.length - 1] !== '') lines.push('');
  }

  lines.push('## Common Questions');
  lines.push('');
  for (const f of FAQS) {
    lines.push(`### ${f.question}`);
    lines.push(f.answer);
    lines.push('');
  }

  return lines.join('\n');
}

export function buildSeoArtifacts(rootDir = process.cwd()) {
  const data = loadContent(rootDir);
  const visibleDays = buildDateRange(data.calendarStart, data.calendarDays || 14);
  const horizonDays = buildDateRange(data.calendarStart, data.horizonDays || data.calendarDays || 14);
  const currentSlug = (data.articles && data.articles[0] && data.articles[0].slug) || '';
  const archive = loadRoundupArchive(rootDir, currentSlug);

  updateIndexHtml(rootDir, data, visibleDays, horizonDays, archive);

  const roundupDir = path.join(rootDir, 'roundup');
  fs.mkdirSync(roundupDir, { recursive: true });
  fs.writeFileSync(path.join(roundupDir, 'index.html'), buildRoundupHtml(data, visibleDays, archive), 'utf8');

  const archiveDir = path.join(roundupDir, 'archive');
  fs.mkdirSync(archiveDir, { recursive: true });
  fs.writeFileSync(path.join(archiveDir, 'index.html'), buildArchiveIndexHtml(data, archive), 'utf8');

  archive.forEach((item, idx) => {
    const slugDir = path.join(archiveDir, item.slug);
    fs.mkdirSync(slugDir, { recursive: true });
    fs.writeFileSync(path.join(slugDir, 'index.html'), buildArchivedRoundupHtml(data, item, archive, idx), 'utf8');
  });

  fs.writeFileSync(path.join(rootDir, 'robots.txt'), buildRobotsTxt(), 'utf8');
  fs.writeFileSync(path.join(rootDir, 'sitemap.xml'), buildSitemapXml(data, archive), 'utf8');
  fs.writeFileSync(path.join(rootDir, 'llms.txt'), buildLlmsTxt(data, visibleDays, archive), 'utf8');
  fs.writeFileSync(path.join(rootDir, 'llms-full.txt'), buildLlmsFullTxt(data, visibleDays, horizonDays), 'utf8');

  return {
    eventsCount: (data.events || []).length,
    bookAheadCount: (data.bookAhead || []).length,
    anytimeCount: (data.anytime || []).length,
    archiveCount: archive.length,
    calendarStart: data.calendarStart
  };
}

export function validateSeoArtifacts(rootDir = process.cwd(), bannedPatterns = []) {
  const data = loadContent(rootDir);
  const currentSlug = (data.articles && data.articles[0] && data.articles[0].slug) || '';
  const archive = loadRoundupArchive(rootDir, currentSlug);
  const errors = [];

  const requiredFiles = [
    'index.html',
    'roundup/index.html',
    'roundup/archive/index.html',
    ...archive.map(item => `roundup/archive/${item.slug}/index.html`),
    'robots.txt',
    'sitemap.xml',
    'llms.txt',
    'llms-full.txt',
    'assets/og-card.png',
    'assets/logo-512.png'
  ];

  for (const rel of requiredFiles) {
    if (!fs.existsSync(path.join(rootDir, rel))) {
      errors.push(`Missing SEO/AEO file: ${rel}`);
    }
  }

  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const schemaMatch = indexHtml.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
  if (!schemaMatch) {
    errors.push('index.html is missing JSON-LD structured data');
  } else {
    try {
      const parsed = JSON.parse(schemaMatch[1]);
      if (!Array.isArray(parsed['@graph']) || parsed['@graph'].length < 6) {
        errors.push('index.html JSON-LD @graph is incomplete');
      }
      const eventsList = parsed['@graph'].find(n => n['@id'] === `${SITE_URL}/#events-list`);
      if (!eventsList || eventsList.numberOfItems !== data.events.length) {
        errors.push(`JSON-LD events count (${eventsList?.numberOfItems}) does not match content.js (${data.events.length})`);
      }
    } catch (e) {
      errors.push(`index.html JSON-LD is invalid JSON: ${e.message}`);
    }
  }

  if (!indexHtml.includes(`data-ssr-start="${data.calendarStart}"`)) {
    errors.push(`index.html pre-rendered SSR calendar is out of sync with calendarStart="${data.calendarStart}"`);
  }

  for (const rel of ['roundup/index.html', 'roundup/archive/index.html', ...archive.map(item => `roundup/archive/${item.slug}/index.html`)]) {
    const filePath = path.join(rootDir, rel);
    if (!fs.existsSync(filePath)) continue;
    const html = fs.readFileSync(filePath, 'utf8');
    const match = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
    if (!match) {
      errors.push(`${rel} is missing JSON-LD structured data`);
    } else {
      try {
        JSON.parse(match[1]);
      } catch (e) {
        errors.push(`${rel} JSON-LD is invalid JSON: ${e.message}`);
      }
    }
  }

  const sitemap = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
  if (!sitemap.includes(`<lastmod>${data.calendarStart}</lastmod>`)) {
    errors.push(`sitemap.xml lastmod is out of sync with ${data.calendarStart}`);
  }

  for (const rel of ['index.html', 'roundup/index.html', 'roundup/archive/index.html', ...archive.map(item => `roundup/archive/${item.slug}/index.html`), 'llms.txt', 'llms-full.txt']) {
    const filePath = path.join(rootDir, rel);
    if (!fs.existsSync(filePath)) continue;
    const text = fs.readFileSync(filePath, 'utf8');
    for (const re of bannedPatterns) {
      if (re.test(text)) {
        errors.push(`SEO/AEO file ${rel} matched banned pattern ${re}`);
      }
    }
  }

  if (errors.length) {
    throw new Error(`SEO/AEO validation failed:\n - ${errors.join('\n - ')}`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const validateOnly = process.argv.includes('--validate-only');
  const banned = [
    /\bsky\s+tower\b/i,
    /\bfriendly\b/i,
    /\bgen[\s-]?[xyz]\b/i,
    /\bmillennials?\b/i,
    /\bboomers?\b/i,
    /\b35[\s–-]+55\b/i,
    /\bmiddle[\s-]?aged\b/i,
    /\bhidden\s+gem\b/i
  ];
  if (validateOnly) {
    validateSeoArtifacts(process.cwd(), banned);
    console.log('OK: SEO & AEO artifacts valid and synced with content.js');
  } else {
    const summary = buildSeoArtifacts(process.cwd());
    validateSeoArtifacts(process.cwd(), banned);
    console.log(`Built & validated SEO/AEO artifacts (${summary.eventsCount} events, ${summary.bookAheadCount} bookAhead, ${summary.anytimeCount} Always good, start ${summary.calendarStart})`);
  }
}
