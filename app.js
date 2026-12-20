(() => {
  'use strict';

  const data = window.AUCKLANDIA || { categories: {}, events: [], bookAhead: [], anytime: [], articles: [] };
  const $ = (sel) => document.querySelector(sel);
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const CATS = data.categories || {};
  const CAT_KEYS = Object.keys(CATS);

  function trackEvent(name, params = {}) {
    if (typeof window.gtag === 'function') {
      window.gtag('event', name, params);
    }
  }

  /* Bespoke Minimalist NZ Line Icon Set (24x24 grid, 1.6px round stroke) */
  const ICONS = {
    all:   '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="4.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="14" width="7" height="6.5" rx="1.5"/><rect x="13.5" y="14" width="7" height="6.5" rx="1.5"/></svg>',
    music: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 6.5a5.5 5.5 0 0 1 5.5 5.5"/></svg>',
    art:   '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 15.5 9.5 10l4 4 2.5-2.5L20 15.5"/><circle cx="15" cy="8.5" r="1.2"/></svg>',
    talks: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3.5" width="6" height="10" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/></svg>',
    film:  '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7.5 5v14M16.5 5v14M3.5 9.5h4M3.5 14.5h4M16.5 9.5h4M16.5 14.5h4"/></svg>',
    sport: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M5.5 7.5c2.2 2.5 2.2 6.5 0 9M18.5 7.5c-2.2 2.5-2.2 6.5 0 9M12 3.5v17"/></svg>',
    food:    '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3.5h8l-.8 6a3.2 3.2 0 0 1-3.2 2.8 3.2 3.2 0 0 1-3.2-2.8L8 3.5Z"/><path d="M12 12.3v8.2M8.5 20.5h7"/></svg>',
    markets: '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 9.5 5 4.5h14l1.5 5"/><path d="M3.5 9.5a2.83 2.83 0 0 0 5.66 0 2.84 2.84 0 0 0 5.68 0 2.83 2.83 0 0 0 5.66 0"/><path d="M5.5 12v7.5h13V12"/><path d="M9.5 19.5V15h5v4.5"/></svg>',
    walks:   '<svg class="cat-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18.5 9.5 8.5l4.2 5.5 2.8-3.6L21 18.5H3Z"/><circle cx="17" cy="6.5" r="1.6"/></svg>'
  };

  function iconSvg(key, cls = 'cat-ico') {
    return (ICONS[key] || ICONS.all).replace('class="cat-ico"', `class="${cls}"`);
  }

  function isNightMode() {
    return root.getAttribute('data-theme') === 'afterhours';
  }

  function catColor(catKey) {
    const c = CATS[catKey];
    if (!c) return '#145239';
    return isNightMode() ? c.dark : c.light;
  }

  function catLabel(catKey) {
    return (CATS[catKey] && CATS[catKey].label) || catKey;
  }

  function catShort(catKey) {
    return (CATS[catKey] && CATS[catKey].short) || catKey;
  }

  /* Current date in Pacific/Auckland (YYYY-MM-DD) so the calendar rolls forward daily */
  function getAucklandTodayIso() {
    try {
      const parts = new Intl.DateTimeFormat('en-NZ', {
        timeZone: 'Pacific/Auckland',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date());
      const y = parts.find(p => p.type === 'year')?.value;
      const m = parts.find(p => p.type === 'month')?.value;
      const d = parts.find(p => p.type === 'day')?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch (_) {}
    return new Date().toISOString().slice(0, 10);
  }

  const TODAY_NZ_ISO = getAucklandTodayIso();

  function resolveCalendarStart() {
    const base = data.calendarStart || TODAY_NZ_ISO;
    const eventDates = (data.events || []).map(e => e.date).filter(Boolean).sort();
    const latestEventDate = eventDates[eventDates.length - 1] || base;
    if (TODAY_NZ_ISO > base && TODAY_NZ_ISO <= latestEventDate) {
      return TODAY_NZ_ISO;
    }
    return base;
  }

  function buildDateRange(startIso, count) {
    const [y, m, d] = startIso.split('-').map(Number);
    const out = [];
    const dowNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let i = 0; i < count; i++) {
      const dt = new Date(Date.UTC(y, m - 1, d + i));
      const iso = dt.toISOString().slice(0, 10);
      const dowIdx = dt.getUTCDay();
      const dayNum = dt.getUTCDate();
      out.push({
        iso,
        dow: dowNames[dowIdx],
        dayNum,
        dayPad: String(dayNum).padStart(2, '0'),
        month: monNames[dt.getUTCMonth()],
        isWeekend: dowIdx === 0 || dowIdx === 6,
        isToday: iso === TODAY_NZ_ISO,
        isFirst: i === 0
      });
    }
    return out;
  }

  const EFFECTIVE_START = resolveCalendarStart();
  const ALL_DAYS = buildDateRange(EFFECTIVE_START, data.calendarDays || 14);
  const LAST_VISIBLE_ISO = ALL_DAYS[ALL_DAYS.length - 1]?.iso || EFFECTIVE_START;

  const ITEM_BY_ID = new Map();
  [...(data.events || []), ...(data.bookAhead || []), ...(data.anytimePool || []), ...(data.anytime || [])].forEach(it => ITEM_BY_ID.set(it.id, it));

  const MON_SHORT_IDX = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

  function resolveBookAheadIso(ev, refIso) {
    if (ev && typeof ev.isoDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ev.isoDate)) {
      return ev.isoDate;
    }
    const m = String(ev?.dateLabel || '').match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i);
    if (!m || !refIso) return null;
    const day = Number(m[1]);
    const mon = MON_SHORT_IDX[m[2].toLowerCase()];
    if (!mon) return null;
    const [startY, startM] = refIso.split('-').map(Number);
    const year = mon < startM ? startY + 1 : startY;
    return `${year}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  /* Belt-and-suspenders client fallback if automated updates are ever offline >7 days */
  function getFallbackEventsForDay(day) {
    const pool = (Array.isArray(data.anytimePool) && data.anytimePool.length) ? data.anytimePool : (data.anytime || []);
    if (!pool.length) return [];
    const mmdd = day.iso.slice(5);
    const isMajorHoliday = mmdd === '12-25' || mmdd === '01-01';
    const candidates = pool.filter(it => {
      if (isMajorHoliday) return it.group === 'walks';
      if (it.group === 'markets') {
        if (day.dow === 'Sat' && it.id === 'market-waiheke-ostend' && mmdd !== '12-26') return true;
        if (day.dow === 'Sun' && it.id === 'market-clevedon') return true;
        return false;
      }
      if (it.id === 'gallery-objectspace' && day.dow === 'Mon') return false;
      if (it.id === 'gallery-gow-langsford' && (day.dow === 'Sun' || mmdd === '12-26')) return false;
      return true;
    });
    const list = candidates.length ? candidates : pool.filter(it => it.group === 'walks');
    if (!list.length) return [];
    const [y, m, d] = day.iso.split('-').map(Number);
    const epochDay = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
    const pick = list[Math.abs(epochDay) % list.length];
    const fallbackId = `fallback-${pick.id}-${day.iso}`;
    if (!ITEM_BY_ID.has(fallbackId)) {
      const timeLabel = pick.group === 'walks'
        ? 'Open all day'
        : pick.group === 'markets'
          ? '8:00am–1:00pm'
          : pick.group === 'art'
            ? '10:00am–5:00pm'
            : 'Open today';
      ITEM_BY_ID.set(fallbackId, {
        ...pick,
        id: fallbackId,
        date: day.iso,
        time: timeLabel
      });
    }
    return [ITEM_BY_ID.get(fallbackId)];
  }

  /* =========================================================================
     1. ACCESSIBLE QUICK-VIEW <dialog>
     ========================================================================= */
  const venueDialog = $('#venue-dialog');
  let activeQuickViewItem = null;

  function openQuickView(item) {
    if (!venueDialog || !item) return;
    activeQuickViewItem = item;
    const dObj = item.date ? ALL_DAYS.find(d => d.iso === item.date) : null;
    const whenText = item.date
      ? `${dObj ? `${dObj.dow} ${dObj.dayNum} ${dObj.month}` : item.date} · ${item.time || ''}`
      : (item.dateLabel || item.when || 'Open now');

    const metaEl = $('#venue-meta');
    metaEl.textContent = `${catLabel(item.category)} · ${item.suburb} · ${whenText} · ${item.price}`;
    metaEl.style.color = catColor(item.category);

    $('#venue-title').textContent = item.title;
    $('#venue-place').textContent = item.venue;
    $('#venue-verdict').textContent = item.verdict;
    $('#venue-tip').textContent = item.tip;
    $('#venue-source').textContent = `Source: ${item.source}`;

    const link = $('#venue-link');
    if (item.url) {
      const isFreeOrWalkIn = /\b(?:free|koha|walk[- ]?in)\b/i.test(item.price || '');
      link.textContent = isFreeOrWalkIn ? 'More info' : 'Tickets & info';
      link.href = item.url;
      link.hidden = false;
    } else {
      link.hidden = true;
    }

    $('#venue-stamps').innerHTML = (item.stamps || [])
      .map(s => `<span class="venue-tag">${s}</span>`)
      .join('');

    venueDialog.showModal();
    trackEvent('view_event_detail', {
      event_id: item.id,
      event_title: item.title,
      event_category: item.category,
      suburb: item.suburb || ''
    });
  }

  if (venueDialog) {
    $('#close-venue').addEventListener('click', () => venueDialog.close());
    venueDialog.addEventListener('click', e => { if (e.target === venueDialog) venueDialog.close(); });
    const venueLink = $('#venue-link');
    if (venueLink) {
      venueLink.addEventListener('click', () => {
        if (!activeQuickViewItem) return;
        trackEvent('click_tickets_info', {
          event_id: activeQuickViewItem.id,
          event_title: activeQuickViewItem.title,
          event_category: activeQuickViewItem.category,
          suburb: activeQuickViewItem.suburb || '',
          link_url: activeQuickViewItem.url || ''
        });
      });
    }
  }

  /* =========================================================================
     2. FLOATING FROSTED FILTER BAR + OVERSIZED SWISS 7-DAY CALENDAR
     ========================================================================= */
  let activeWeekIdx = 0; // 0 = days 0..6, 1 = days 7..13
  let mainCat = 'all';

  function updateWeekButtonLabels() {
    const w1 = ALL_DAYS.slice(0, 7);
    const w2 = ALL_DAYS.slice(7, 14);
    const b1 = $('#week-1-btn');
    const b2 = $('#week-2-btn');
    const formatSpan = (days) => {
      const first = days[0], last = days[days.length - 1];
      return first.month === last.month
        ? `${first.dayNum}–${last.dayNum} ${last.month}`
        : `${first.dayNum} ${first.month}–${last.dayNum} ${last.month}`;
    };
    if (b1 && w1.length) b1.textContent = `This week (${formatSpan(w1)})`;
    if (b2 && w2.length) b2.textContent = `Next week (${formatSpan(w2)})`;
  }

  function renderMainCatFilters() {
    const el = $('#main-cat-filters');
    if (!el) return;
    el.innerHTML = [
      `<button type="button" class="cat-pill ${mainCat === 'all' ? 'active' : ''}" data-main-cat="all" aria-pressed="${mainCat === 'all'}">${iconSvg('all')}All</button>`,
      ...CAT_KEYS.map(k => `
        <button type="button" class="cat-pill ${mainCat === k ? 'active' : ''}" data-main-cat="${k}" aria-pressed="${mainCat === k}">
          <span class="cat-dot" style="background:${catColor(k)};"></span>${iconSvg(k)}${CATS[k].label}
        </button>
      `)
    ].join('');
  }

  function renderMainCalendar() {
    const squaresMount = $('#calendar-squares');
    const countEl = $('#calendar-count');
    const rangeEl = $('#week-range-label');
    if (!squaresMount) return;

    const weekDays = ALL_DAYS.slice(activeWeekIdx * 7, activeWeekIdx * 7 + 7);
    const weekSet = new Set(weekDays.map(d => d.iso));
    const weekEvents = (data.events || []).filter(ev => weekSet.has(ev.date) && (mainCat === 'all' || ev.category === mainCat));

    const dayBuckets = weekDays.map(day => {
      const matched = weekEvents.filter(ev => ev.date === day.iso);
      const events = (matched.length === 0 && mainCat === 'all') ? getFallbackEventsForDay(day) : matched;
      return { day, events };
    });

    const totalShown = dayBuckets.reduce((sum, b) => sum + b.events.length, 0);

    if (rangeEl && weekDays.length) {
      const first = weekDays[0], last = weekDays[weekDays.length - 1];
      rangeEl.textContent = `${first.dow} ${first.dayNum} ${first.month} – ${last.dow} ${last.dayNum} ${last.month}`;
    }

    if (countEl) {
      const label = totalShown === 1 ? '1 listing' : `${totalShown} listings`;
      countEl.textContent = mainCat === 'all' ? label : `${label} in ${catLabel(mainCat)}`;
    }

    let colIdx = 0;
    const renderedCols = dayBuckets.map(({ day, events: dayEvents }) => {
      if (mainCat !== 'all' && dayEvents.length === 0) return '';

      const idx = colIdx++;
      return `
        <div class="swiss-col ${day.isWeekend ? 'is-weekend' : ''} ${day.isToday ? 'is-today' : ''}" style="--col-i:${idx};">
          <div class="swiss-col-head">
            <div class="swiss-col-meta">
              <time class="swiss-dow" datetime="${day.iso}">${day.dow} · ${day.month}</time>
              ${day.isToday ? '<span class="swiss-today-tag">Today</span>' : ''}
            </div>
            <div class="swiss-date-num">${day.dayPad}</div>
          </div>
          <div class="swiss-col-events">
            ${dayEvents.length ? dayEvents.map(ev => `
              <button type="button" class="cal-chip" data-open-id="${ev.id}" aria-haspopup="dialog" style="--chip-color:${catColor(ev.category)};">
                <div class="cal-chip-top">
                  <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${iconSvg(ev.category, 'cat-tag-ico')}${catShort(ev.category)}</span>
                  <span>${ev.time}</span>
                </div>
                <div class="cal-chip-title">${ev.title}</div>
                <div class="cal-chip-sub">${ev.suburb} · ${ev.price}</div>
              </button>
            `).join('') : '<div class="cal-empty-note">Quiet day — try a place from Always good below.</div>'}
          </div>
        </div>
      `;
    }).join('');

    squaresMount.innerHTML = renderedCols || `<div class="cal-empty-state">No ${catLabel(mainCat).toLowerCase()} listings this week. Try switching to ${activeWeekIdx === 0 ? 'Next week' : 'This week'} or selecting All.</div>`;
  }

  function renderBookAhead() {
    const mount = $('#book-ahead-grid');
    if (!mount) return;
    const visibleBookAhead = (data.bookAhead || []).filter(ev => {
      const iso = resolveBookAheadIso(ev, EFFECTIVE_START);
      return !iso || iso > LAST_VISIBLE_ISO;
    });
    mount.innerHTML = visibleBookAhead.map(ev => `
      <article class="ahead-card" role="button" tabindex="0" data-open-id="${ev.id}" aria-haspopup="dialog" style="--chip-color:${catColor(ev.category)};">
        <div>
          <div class="ahead-top">
            <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${iconSvg(ev.category, 'cat-tag-ico')}${catShort(ev.category)}</span>
            <span class="ahead-date">${ev.dateLabel}</span>
          </div>
          <h4 class="ahead-title">${ev.title}</h4>
          <p class="ahead-venue">${ev.venue}</p>
        </div>
        <div class="guide-card-foot" style="padding-top:8px;">
          <span>${ev.price}</span>
          <span class="guide-cta">Details</span>
        </div>
      </article>
    `).join('');
  }

  document.querySelectorAll('[data-week-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeWeekIdx = Number(btn.dataset.weekIdx);
      document.querySelectorAll('[data-week-idx]').forEach(b => {
        const on = Number(b.dataset.weekIdx) === activeWeekIdx;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      renderMainCalendar();
      trackEvent('switch_calendar_week', { week_number: activeWeekIdx + 1 });
    });
  });

  const mainCatEl = $('#main-cat-filters');
  if (mainCatEl) {
    mainCatEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-main-cat]');
      if (!btn) return;
      mainCat = btn.dataset.mainCat;
      renderMainCatFilters();
      renderMainCalendar();
      trackEvent('filter_category', { category: mainCat });
    });
  }

  /* =========================================================================
     3. ALWAYS GOOD — TABBED HORIZONTAL RAIL (COFFEE, DRINKING, EATS & OUT)
     ========================================================================= */
  let anyFilter = 'all';
  const ANY_GROUP_LABEL = {
    coffee: 'Coffee',
    drinking: 'Drinking',
    eats: 'Eats',
    books: 'Books'
  };

  function anyBadgeLabel(item) {
    return ANY_GROUP_LABEL[item.group] || catLabel(item.category);
  }

  function renderAnytime() {
    const mount = $('#anytime-grid');
    if (!mount) return;
    const pool = (Array.isArray(data.anytimePool) && data.anytimePool.length) ? data.anytimePool : (data.anytime || []);
    const list = anyFilter === 'all'
      ? (data.anytime || [])
      : pool.filter(item => item.group === anyFilter);
    mount.innerHTML = list.map(item => `
      <article class="guide-card" role="button" tabindex="0" data-open-id="${item.id}" aria-haspopup="dialog" style="--chip-color:${catColor(item.category)};">
        <div>
          <div class="guide-card-top">
            <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${iconSvg(item.category, 'cat-tag-ico')}${anyBadgeLabel(item)}</span>
            <span class="guide-suburb">${item.suburb} · ${item.price}</span>
          </div>
          <h3>${item.title}</h3>
          <div class="guide-when">${item.when}</div>
          <p class="guide-blurb">${item.blurb}</p>
        </div>
        <div class="guide-card-foot">
          <span>${item.venue}</span>
          <span class="guide-cta">Details</span>
        </div>
      </article>
    `).join('');
  }

  document.querySelectorAll('[data-any-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      anyFilter = btn.dataset.anyCat;
      document.querySelectorAll('[data-any-cat]').forEach(b => {
        const on = b.dataset.anyCat === anyFilter;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      renderAnytime();
      const rail = $('#anytime-grid');
      if (rail) rail.scrollTo({ left: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
      trackEvent('filter_always_good', { group: anyFilter });
    });
  });

  const scrollAnytimeRail = (dir) => {
    const rail = $('#anytime-grid');
    if (!rail) return;
    const step = Math.max(280, Math.round(rail.clientWidth * 0.72));
    rail.scrollBy({ left: dir * step, behavior: reduced.matches ? 'auto' : 'smooth' });
  };
  $('#anytime-prev')?.addEventListener('click', () => scrollAnytimeRail(-1));
  $('#anytime-next')?.addEventListener('click', () => scrollAnytimeRail(1));

  /* Delegated quick-view trigger for all items */
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-open-id]');
    if (!trigger) return;
    const item = ITEM_BY_ID.get(trigger.dataset.openId);
    if (item) openQuickView(item);
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const trigger = e.target.closest('[data-open-id][role="button"]');
    if (!trigger) return;
    e.preventDefault();
    const item = ITEM_BY_ID.get(trigger.dataset.openId);
    if (item) openQuickView(item);
  });

  /* =========================================================================
     4. DUAL-MODE THEME SWITCHER (FAINT KŌWHAI CREAM <-> DEEP WAITEMATĀ NAVY)
     ========================================================================= */
  const tempoBtn = $('#tempo-toggle');
  const metaTheme = $('#meta-theme-color');

  function getDefaultNzTheme() {
    try {
      const h = Number(new Intl.DateTimeFormat('en-NZ', {
        timeZone: 'Pacific/Auckland',
        hour: '2-digit',
        hour12: false
      }).format(new Date()));
      return (h >= 18 || h < 6) ? 'afterhours' : 'daylight';
    } catch {
      return 'daylight';
    }
  }

  function applyTheme(theme, skipRerender = false) {
    root.setAttribute('data-theme', theme);
    const night = theme === 'afterhours';
    if (tempoBtn) tempoBtn.textContent = night ? 'Daylight' : 'After-Hours';
    if (metaTheme) metaTheme.setAttribute('content', night ? '#0D1B2E' : '#F8F4DF');
    if (!skipRerender) {
      renderMainCatFilters();
      renderMainCalendar();
      renderBookAhead();
      renderAnytime();
    }
  }

  function flipTheme(event) {
    const next = isNightMode() ? 'daylight' : 'afterhours';
    const commit = () => {
      applyTheme(next);
      try { localStorage.setItem('ak-theme', next); } catch {}
      trackEvent('toggle_theme', { theme: next });
    };
    if (!document.startViewTransition || reduced.matches) { commit(); return; }
    const x = event?.clientX ?? window.innerWidth * 0.88;
    const y = event?.clientY ?? 32;
    root.style.setProperty('--vt-x', `${x}px`);
    root.style.setProperty('--vt-y', `${y}px`);
    document.startViewTransition(commit);
  }

  const savedTheme = (() => { try { return localStorage.getItem('ak-theme'); } catch { return null; } })();
  root.setAttribute('data-theme', (savedTheme === 'afterhours' || savedTheme === 'daylight') ? savedTheme : getDefaultNzTheme());
  if (tempoBtn) tempoBtn.addEventListener('click', flipTheme);

  /* =========================================================================
     5. SINGLE WEEKLY ROUNDUP & STORY READER
     ========================================================================= */
  function setMetaContent(selector, value) {
    const el = document.querySelector(selector);
    if (el && value) el.setAttribute('content', value);
  }

  function renderArticles() {
    const mount = $('#articles');
    if (!mount) return;
    mount.innerHTML = (data.articles || []).map(a => `
      <a class="article-card" href="roundup/">
        <div class="card-image">
          <img src="${a.image}" alt="${a.imageAlt || ''}" width="1600" height="850" loading="lazy" decoding="async" />
        </div>
        <div class="card-body">
          <div class="card-meta">${a.date || 'This week'} · ${a.minutes} min read</div>
          <h3 class="card-title">${a.title}</h3>
          <p class="card-excerpt">${a.excerpt}</p>
          <span class="card-read">Read weekly roundup →</span>
        </div>
      </a>
    `).join('');
  }

  function renderStory(slug) {
    const home = $('#home-view'), view = $('#story-view');
    if (!home || !view) return;
    const article = (data.articles || []).find(a => a.slug === slug);
    home.hidden = true;
    view.hidden = false;
    window.scrollTo({ top: 0 });

    if (!article) {
      document.title = 'Article not found — aucklandia';
      view.innerHTML = `<a href="./#calendar" class="btn btn-outline btn-sm" style="margin-bottom:24px;">Back to calendar</a><h1>Article not found</h1><p class="story-lede">That article is no longer published here.</p>`;
      return;
    }

    document.title = `${article.title} — aucklandia`;
    setMetaContent('meta[name="description"]', article.excerpt);
    setMetaContent('meta[property="og:title"]', `${article.title} — aucklandia`);
    setMetaContent('meta[property="og:description"]', article.excerpt);
    setMetaContent('meta[property="og:type"]', 'article');
    setMetaContent('meta[property="og:url"]', 'https://aucklandia.com/roundup/');
    setMetaContent('meta[name="twitter:title"]', `${article.title} — aucklandia`);
    setMetaContent('meta[name="twitter:description"]', article.excerpt);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', 'https://aucklandia.com/roundup/');

    const escapeStoryHtml = (s) => String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    const formatInline = (s) => escapeStoryHtml(s)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
    const isDayLine = (s) => /^(?:[-*•]\s+)?\*{0,2}(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i.test(String(s || '').trim());
    const renderBody = (paragraphs) => {
      const blocks = [];
      let items = [];
      const flush = () => {
        if (!items.length) return;
        blocks.push(`<ul class="story-days">${items.join('')}</ul>`);
        items = [];
      };
      for (const raw of (paragraphs || [])) {
        const t = String(raw || '').trim();
        if (!t) continue;
        if (isDayLine(t)) {
          items.push(`<li>${formatInline(t.replace(/^[-*•]\s+/, ''))}</li>`);
        } else {
          flush();
          const isSignoff = /^Good things happen when you go outside\.?$/i.test(t.replace(/\*/g, '').trim());
          blocks.push(isSignoff ? `<p class="story-signoff">${formatInline(t)}</p>` : `<p>${formatInline(t)}</p>`);
        }
      }
      flush();
      return blocks.join('');
    };

    view.innerHTML = `
      <a href="./#calendar" class="btn btn-outline btn-sm" style="margin-bottom:24px;">← Back to weekly calendar</a>
      <div class="story-meta">${article.date || 'This week'} · ${article.minutes} min read</div>
      <h1>${escapeStoryHtml(article.title)}</h1>
      <p class="story-lede">Good things happen when you go outside.</p>
      <div class="story-body">${renderBody(article.paragraphs)}</div>
      <div class="story-actions">
        <button type="button" id="share-story-btn" class="btn btn-primary btn-sm">Share this post</button>
        <a href="./#calendar" class="btn btn-outline btn-sm">Open weekly calendar</a>
        <span id="share-status" class="meta-text" aria-live="polite"></span>
      </div>
      <img class="story-image" src="${escapeStoryHtml(article.image)}" alt="${escapeStoryHtml(article.imageAlt || '')}" width="1600" height="850" loading="lazy" decoding="async" style="margin-top:28px;margin-bottom:0;" />
    `;

    $('#share-story-btn').addEventListener('click', async () => {
      if (navigator.share) {
        try {
          await navigator.share({ title: article.title, text: article.excerpt, url: window.location.href });
          $('#share-status').textContent = 'Shared.';
          return;
        } catch {}
      }
      try {
        await navigator.clipboard.writeText(window.location.href);
        $('#share-status').textContent = 'Link copied — ready to share.';
      } catch {
        $('#share-status').textContent = 'Copy the address from your browser bar.';
      }
    });
  }

  /* =========================================================================
     6. FORMGATE TIP-OFF FORM (siteKey: "fg_aucklandia_com_934b101d")
     ========================================================================= */
  const FORMGATE_CONFIG = {
    endpoint: 'https://formgate-worker.formgate-worker.workers.dev/submit',
    siteKey: 'fg_aucklandia_com_934b101d'
  };

  const NEWSLETTER_CONFIG = {
    endpoint: 'https://aucklandia-newsletter.formgate-worker.workers.dev/subscribe'
  };

  let turnstileLoaded = false;
  const loadTurnstile = () => {
    if (turnstileLoaded || window.turnstile) return;
    turnstileLoaded = true;
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    s.async = true;
    s.defer = true;
    document.head.appendChild(s);
  };

  const contactForm = $('#ak-contact-form');
  if (contactForm) {
    const contactSection = $('#contact');
    if (window.location.hash === '#contact') {
      loadTurnstile();
    } else if (contactSection && 'IntersectionObserver' in window) {
      const tio = new IntersectionObserver((entries) => {
        if (entries.some(en => en.isIntersecting)) {
          loadTurnstile();
          tio.disconnect();
        }
      }, { rootMargin: '450px 0px' });
      tio.observe(contactSection);
    } else {
      loadTurnstile();
    }
    contactForm.addEventListener('focusin', loadTurnstile, { once: true });

    const submitBtn = $('#ak-submit');
    const statusBox = $('#ak-status');
    const subjectInput = $('#ak-subject');

    document.querySelectorAll('.topic-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.topic-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        if (subjectInput) subjectInput.value = chip.dataset.topic;
      });
    });

    const clearErrors = () => {
      contactForm.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
      if (statusBox) { statusBox.hidden = true; statusBox.className = 'form-status'; }
    };
    const setErr = (f, m) => {
      const el = contactForm.querySelector(`[data-error-for="${f}"]`);
      if (el) el.textContent = m;
    };
    const showStatus = (type, msg) => {
      if (!statusBox) return;
      statusBox.textContent = msg;
      statusBox.className = `form-status ${type}`;
      statusBox.hidden = false;
    };

    contactForm.addEventListener('submit', async e => {
      e.preventDefault();
      clearErrors();
      const fd = new FormData(contactForm);
      const name = String(fd.get('name') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const subject = String(fd.get('subject') || '').trim();
      const message = String(fd.get('message') || '').trim();
      const website = String(fd.get('website') || '');
      const turnstileToken = String(fd.get('cf-turnstile-response') || '').trim();

      const errs = {};
      if (name.length < 2) errs.name = 'Enter your name (at least 2 characters).';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = 'Enter a valid email address.';
      if (message.length < 5) errs.message = 'Add a short note or tip-off (at least 5 characters).';
      if (!turnstileToken) errs.turnstile = 'Complete the verification check before sending.';

      if (Object.keys(errs).length) {
        Object.entries(errs).forEach(([k, v]) => setErr(k, v));
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      try {
        const res = await fetch(FORMGATE_CONFIG.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            site_key: FORMGATE_CONFIG.siteKey,
            name,
            email,
            subject: subject || 'Tip-off from aucklandia.com',
            message,
            website,
            turnstile_token: turnstileToken
          })
        });
        const result = await res.json().catch(() => ({}));
        if (res.ok && result.ok) {
          const activeChip = contactForm.querySelector('.topic-chip.active');
          trackEvent('submit_tip_off', { topic: activeChip ? activeChip.dataset.topic : 'general' });
          showStatus('success', result.message || 'Tip-off received. Thank you for sending it through.');
          contactForm.reset();
          document.querySelectorAll('.topic-chip').forEach(c => c.classList.remove('active'));
          if (window.turnstile) window.turnstile.reset();
        } else {
          showStatus('error', result.error || 'Could not send your message. Please try again.');
          if (window.turnstile) window.turnstile.reset();
        }
      } catch {
        showStatus('error', 'Network error while sending. Please try again.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send tip-off';
      }
    });
  }

  document.querySelectorAll('.ak-newsletter-form').forEach(form => {
    const turnstileWrap = form.querySelector('.newsletter-turnstile');
    const submitBtn = form.querySelector('button[type="submit"]');
    const statusBox = form.querySelector('.form-status');
    const clearErrors = () => {
      form.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
      if (statusBox) { statusBox.hidden = true; statusBox.className = 'form-status'; }
    };
    const setErr = (f, m) => {
      const el = form.querySelector(`[data-error-for="${f}"]`);
      if (el) el.textContent = m;
    };
    const showStatus = (type, msg) => {
      if (!statusBox) return;
      statusBox.textContent = msg;
      statusBox.className = `form-status ${type}`;
      statusBox.hidden = false;
    };

    form.addEventListener('focusin', () => {
      if (turnstileWrap) turnstileWrap.hidden = false;
      loadTurnstile();
    }, { once: true });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      clearErrors();
      if (turnstileWrap) turnstileWrap.hidden = false;
      loadTurnstile();

      const fd = new FormData(form);
      const email = String(fd.get('email') || '').trim();
      const website = String(fd.get('website') || '');
      const turnstileToken = String(fd.get('cf-turnstile-response') || '').trim();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setErr('email', 'Enter a valid email address.');
        return;
      }
      if (!turnstileToken) {
        setErr('turnstile', 'Complete the verification check to subscribe.');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Subscribing...';
      }
      try {
        const res = await fetch(NEWSLETTER_CONFIG.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            website,
            turnstile_token: turnstileToken,
            source: form.id || 'newsletter'
          })
        });
        const result = await res.json().catch(() => ({}));
        if (res.ok && result.ok) {
          trackEvent('newsletter_signup', { location: form.id || 'newsletter' });
          showStatus('success', result.message || 'Subscribed. Look out for Monday & Thursday editions.');
          form.reset();
          if (window.turnstile) window.turnstile.reset();
        } else {
          showStatus('error', result.error || 'Could not subscribe right now. Please try again.');
          if (window.turnstile) window.turnstile.reset();
        }
      } catch {
        showStatus('error', 'Network error while subscribing. Please try again.');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Subscribe';
        }
      }
    });
  });

  /* =========================================================================
     7. CHILLED SCROLL CHOREOGRAPHY (MASTHEAD, FROSTED DOCK, REVEALS, PARALLAX)
     ========================================================================= */
  const bar = $('.reading-progress');
  const headerEl = $('#site-header');
  const dockWrap = $('#frosted-dock');
  const parallaxEls = Array.from(document.querySelectorAll('[data-parallax]'));
  const supportsScrollTimeline = Boolean(
    window.CSS && CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)')
  );
  let headerScrolled = false;
  let ticking = false;

  function onScrollFrame() {
    ticking = false;
    const y = window.scrollY || 0;

    if (bar) {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = h > 0 ? Math.min(1, Math.max(0, y / h)) : 0;
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (headerEl && (!supportsScrollTimeline || reduced.matches)) {
      if (!headerScrolled && y > 48) {
        headerScrolled = true;
        headerEl.classList.add('is-scrolled');
      } else if (headerScrolled && y < 16) {
        headerScrolled = false;
        headerEl.classList.remove('is-scrolled');
      }
    }
    if (dockWrap) {
      const top = dockWrap.getBoundingClientRect().top;
      dockWrap.classList.toggle('is-stuck', top <= 68 && y > 100);
    }
    if (!reduced.matches && parallaxEls.length) {
      const progress = Math.min(1, y / 520);
      parallaxEls.forEach(el => {
        const amp = Number(el.dataset.parallax) || 12;
        el.style.transform = `translate3d(0, ${(progress * amp).toFixed(1)}px, 0)`;
      });
    }
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScrollFrame);
    }
  }, { passive: true });
  onScrollFrame();

  if (!reduced.matches && 'IntersectionObserver' in window) {
    const hashTarget = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
    const bands = Array.from(document.querySelectorAll('.reveal-band'));
    bands.forEach(el => {
      const r = el.getBoundingClientRect();
      if ((r.top < window.innerHeight && r.bottom > 0) || (hashTarget && (el === hashTarget || el.contains(hashTarget)))) {
        el.classList.add('is-visible');
      }
    });
    root.classList.add('js-motion');
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });

    bands.forEach(el => {
      if (!el.classList.contains('is-visible')) io.observe(el);
    });
  }

  /* =========================================================================
     7b. HERO ILLUSTRATION ROTATION (RANDOM ON REFRESH + CLICK-TO-CYCLE)
     ========================================================================= */
  function initHeroMotifRotation() {
    const heroSvg = $('#hero-motif-svg');
    const cycleBtn = $('#hero-art-cycle');
    if (!heroSvg || !cycleBtn) return;

    const motifs = Array.from(document.querySelectorAll('.motifs-row .motif-item')).map(fig => {
      const svg = fig.querySelector('svg');
      const titleEl = svg?.querySelector('title');
      const label = fig.querySelector('figcaption')?.textContent?.trim() || 'Auckland';
      return svg ? {
        label,
        title: titleEl?.textContent?.trim() || label,
        nodes: Array.from(svg.children).filter(n => n.tagName.toLowerCase() !== 'title')
      } : null;
    }).filter(Boolean);

    if (motifs.length < 2) return;

    const STORAGE_KEY = 'ak-hero-motif-idx';
    let lastIdx = -1;
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved !== null) lastIdx = Number(saved);
    } catch {}

    const pickRandomOther = (exclude) => {
      const pool = motifs.map((_, i) => i).filter(i => i !== exclude);
      return pool[Math.floor(Math.random() * pool.length)];
    };

    let currentIdx = pickRandomOther(lastIdx);

    const renderMotif = (idx, animate = false) => {
      const motif = motifs[idx];
      if (!motif) return;
      const applySwap = () => {
        heroSvg.innerHTML = '';
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        t.id = 'hero-rangitoto-title';
        t.textContent = motif.title;
        heroSvg.appendChild(t);
        motif.nodes.forEach(node => heroSvg.appendChild(node.cloneNode(true)));
        cycleBtn.title = `${motif.label} · Click to see another Auckland drawing`;
        cycleBtn.setAttribute('aria-label', `${motif.label} — click to show another Auckland illustration`);
        try { sessionStorage.setItem(STORAGE_KEY, String(idx)); } catch {}
      };

      if (animate && !reduced.matches) {
        heroSvg.classList.add('is-swapping');
        window.setTimeout(() => {
          applySwap();
          heroSvg.classList.remove('is-swapping');
        }, 160);
      } else {
        applySwap();
      }
    };

    renderMotif(currentIdx, false);

    cycleBtn.addEventListener('click', () => {
      currentIdx = (currentIdx + 1) % motifs.length;
      renderMotif(currentIdx, true);
    });
  }

  /* =========================================================================
     8. CLOCK & INIT
     ========================================================================= */
  const localTimeEl = $('#local-time');
  const updateClock = () => {
    if (!localTimeEl) return;
    try {
      const fmt = new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', weekday: 'short', hour: '2-digit', minute: '2-digit' });
      localTimeEl.textContent = `Auckland ${fmt.format(new Date())}`;
    } catch {}
  };
  updateClock();
  setInterval(updateClock, 30000);

  if ($('#edition-label') && data.edition) $('#edition-label').textContent = data.edition;
  if ($('#edition-updated') && data.updated) {
    $('#edition-updated').innerHTML = `Updated <time datetime="${data.calendarStart || TODAY_NZ_ISO}">${data.updated}</time>`;
  }
  if ($('#year')) $('#year').textContent = String(new Date().getFullYear());

  const storySlug = new URLSearchParams(window.location.search).get('story');
  const initialTheme = root.getAttribute('data-theme') || 'daylight';
  const isSsrFresh = Boolean(
    $('#calendar-squares')?.dataset.ssrStart === EFFECTIVE_START &&
    $('#calendar-squares')?.children.length > 0 &&
    $('#main-cat-filters')?.children.length > 0 &&
    $('#book-ahead-grid')?.children.length > 0 &&
    $('#anytime-grid')?.children.length > 0 &&
    initialTheme === 'daylight'
  );

  initHeroMotifRotation();
  updateWeekButtonLabels();
  applyTheme(initialTheme, isSsrFresh);
  if (!$('#articles')?.children.length) renderArticles();
  if (storySlug) renderStory(storySlug);
})();
