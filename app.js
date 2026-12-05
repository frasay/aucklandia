(() => {
  'use strict';

  const data = window.AUCKLANDIA || { categories: {}, events: [], bookAhead: [], anytime: [], articles: [], videos: [] };
  const $ = (sel) => document.querySelector(sel);
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const CATS = data.categories || {};
  const CAT_KEYS = Object.keys(CATS);

  function isNightMode() {
    return root.getAttribute('data-theme') === 'afterhours';
  }

  function catColor(catKey) {
    const c = CATS[catKey];
    if (!c) return '#D95326';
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

  /* Build rolling N-day date sequence, advancing past expired days automatically in NZT */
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
      out.push({
        iso,
        dow: dowNames[dowIdx],
        dayNum: dt.getUTCDate(),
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

  /* Lookup map for opening Quick-View modal from any event / bookAhead / anytime card */
  const ITEM_BY_ID = new Map();
  [...(data.events || []), ...(data.bookAhead || []), ...(data.anytime || [])].forEach(it => ITEM_BY_ID.set(it.id, it));

  /* =========================================================================
     1. QUICK-VIEW <dialog> MODAL
     ========================================================================= */
  const venueDialog = $('#venue-dialog');

  function openQuickView(item) {
    if (!venueDialog || !item) return;
    const whenText = item.date
      ? `${ALL_DAYS.find(d => d.iso === item.date)?.dow || ''} ${item.date.slice(8)} ${ALL_DAYS.find(d => d.iso === item.date)?.month || ''} · ${item.time || ''}`
      : (item.dateLabel || item.when || 'Ongoing');

    const metaEl = $('#venue-meta');
    metaEl.textContent = `${catLabel(item.category)} · ${item.suburb} · ${whenText} · ${item.price}`;
    metaEl.style.color = catColor(item.category);

    $('#venue-title').textContent = item.title;
    $('#venue-place').textContent = item.venue;
    $('#venue-verdict').textContent = item.verdict;
    $('#venue-tip').textContent = item.tip;
    $('#venue-source').textContent = `Researched via ${item.source}`;

    const link = $('#venue-link');
    if (item.url) { link.href = item.url; link.hidden = false; }
    else { link.hidden = true; }

    $('#venue-stamps').innerHTML = (item.stamps || [])
      .map(s => `<span class="stamp stamp-outline">${s}</span>`)
      .join('');

    venueDialog.showModal();
  }

  if (venueDialog) {
    $('#close-venue').addEventListener('click', () => venueDialog.close());
    venueDialog.addEventListener('click', e => { if (e.target === venueDialog) venueDialog.close(); });
  }

  /* =========================================================================
     2. HERO RIGHT-HAND 7-DAY INTERACTIVE MINI CALENDAR
     ========================================================================= */
  let miniWeekIdx = 0; // 0 = days 0..6, 1 = days 7..13
  let miniCat = 'all';
  const todayEntry = ALL_DAYS.find(d => d.isToday);
  let selectedDayIso = (todayEntry && todayEntry.iso) || (ALL_DAYS[0] && ALL_DAYS[0].iso) || TODAY_NZ_ISO;

  function renderMiniCatBar() {
    const bar = $('#mini-cat-bar');
    if (!bar) return;
    bar.innerHTML = [
      `<button type="button" class="mini-cat-btn ${miniCat === 'all' ? 'active' : ''}" data-mini-cat="all">All</button>`,
      ...CAT_KEYS.map(k => `
        <button type="button" class="mini-cat-btn ${miniCat === k ? 'active' : ''}" data-mini-cat="${k}">
          <span class="cat-dot" style="background:${catColor(k)};"></span>${catShort(k)}
        </button>
      `)
    ].join('');
  }

  function renderMiniWeek() {
    const squaresEl = $('#mini-week-squares');
    const agendaEl = $('#mini-day-agenda');
    const rangeEl = $('#week-range');
    if (!squaresEl || !agendaEl) return;

    const slice = ALL_DAYS.slice(miniWeekIdx * 7, miniWeekIdx * 7 + 7);
    if (!slice.some(d => d.iso === selectedDayIso) && slice[0]) {
      selectedDayIso = slice[0].iso;
    }

    if (rangeEl && slice.length) {
      const first = slice[0], last = slice[slice.length - 1];
      rangeEl.textContent = `${first.dow.toUpperCase()} ${first.dayNum} – ${last.dow.toUpperCase()} ${last.dayNum} ${last.month.toUpperCase()}`;
    }

    squaresEl.innerHTML = slice.map(day => {
      const dayEvents = (data.events || []).filter(ev => ev.date === day.iso && (miniCat === 'all' || ev.category === miniCat));
      const dots = dayEvents.slice(0, 5).map(ev => `<span class="cat-dot" style="background:${catColor(ev.category)};"></span>`).join('');
      const isSel = day.iso === selectedDayIso;
      return `
        <button type="button" class="mini-day-sq ${isSel ? 'selected' : ''}" data-mini-day="${day.iso}" role="tab" aria-selected="${isSel}">
          <span class="mini-day-dow">${day.dow}</span>
          <span class="mini-day-num">${day.dayNum}</span>
          <span class="mini-day-dots">${dots || '<span style="opacity:0.25;font-size:9px;">·</span>'}</span>
        </button>
      `;
    }).join('');

    const activeDayObj = ALL_DAYS.find(d => d.iso === selectedDayIso) || slice[0];
    const items = (data.events || []).filter(ev => ev.date === selectedDayIso && (miniCat === 'all' || ev.category === miniCat));

    agendaEl.innerHTML = `
      <div class="mini-agenda-head">${activeDayObj.dow} ${activeDayObj.dayNum} ${activeDayObj.month} · ${items.length} ${items.length === 1 ? 'Pick' : 'Picks'}</div>
      ${items.length ? items.map(ev => `
        <button type="button" class="mini-agenda-item" data-open-id="${ev.id}" style="--item-color:${catColor(ev.category)};">
          <div class="mini-agenda-meta">
            <span style="color:${catColor(ev.category)}; font-weight:600;">${catShort(ev.category)} · ${ev.time}</span>
            <span>${ev.suburb}</span>
          </div>
          <div class="mini-agenda-title">${ev.title}</div>
        </button>
      `).join('') : `<div style="font-family:var(--ak-font-mono);font-size:11px;color:var(--ak-ink-muted);padding:10px 0;">Quiet on this filter — try "All" or tap another day square.</div>`}
    `;
  }

  const miniCatBarEl = $('#mini-cat-bar');
  if (miniCatBarEl) {
    miniCatBarEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-mini-cat]');
      if (!btn) return;
      miniCat = btn.dataset.miniCat;
      renderMiniCatBar();
      renderMiniWeek();
    });
  }

  const miniSquaresEl = $('#mini-week-squares');
  if (miniSquaresEl) {
    miniSquaresEl.addEventListener('click', e => {
      const sq = e.target.closest('[data-mini-day]');
      if (!sq) return;
      selectedDayIso = sq.dataset.miniDay;
      renderMiniWeek();
    });
  }

  const weekPrev = $('#week-prev'), weekNext = $('#week-next');
  if (weekPrev && weekNext) {
    weekPrev.addEventListener('click', () => {
      miniWeekIdx = 0;
      weekPrev.classList.add('active'); weekPrev.setAttribute('aria-pressed', 'true');
      weekNext.classList.remove('active'); weekNext.setAttribute('aria-pressed', 'false');
      renderMiniWeek();
    });
    weekNext.addEventListener('click', () => {
      miniWeekIdx = 1;
      weekNext.classList.add('active'); weekNext.setAttribute('aria-pressed', 'true');
      weekPrev.classList.remove('active'); weekPrev.setAttribute('aria-pressed', 'false');
      renderMiniWeek();
    });
  }

  /* =========================================================================
     3. MAIN 14-DAY INTERACTIVE COLOUR-CODED CALENDAR SQUARES + BOOK AHEAD
     ========================================================================= */
  let mainCat = 'all';
  let calView = 'squares'; // 'squares' | 'cards'

  function renderMainCatFilters() {
    const el = $('#main-cat-filters');
    if (!el) return;
    el.innerHTML = [
      `<button type="button" class="cat-pill ${mainCat === 'all' ? 'active' : ''}" data-main-cat="all" aria-pressed="${mainCat === 'all'}">All Pillars</button>`,
      ...CAT_KEYS.map(k => `
        <button type="button" class="cat-pill ${mainCat === k ? 'active' : ''}" data-main-cat="${k}" aria-pressed="${mainCat === k}">
          <span class="cat-dot" style="background:${catColor(k)};"></span>${CATS[k].label}
        </button>
      `)
    ].join('');
  }

  function renderMainCalendar() {
    const squaresMount = $('#calendar-squares');
    const cardsMount = $('#calendar-cards');
    const countEl = $('#calendar-count');
    if (!squaresMount || !cardsMount) return;

    const activeSet = new Set(ALL_DAYS.map(d => d.iso));
    const filteredEvents = (data.events || []).filter(ev => activeSet.has(ev.date) && (mainCat === 'all' || ev.category === mainCat));
    if (countEl) {
      countEl.textContent = `${String(filteredEvents.length).padStart(2, '0')} DATED EVENTS ACROSS 14 DAYS`;
    }

    squaresMount.hidden = calView !== 'squares';
    cardsMount.hidden = calView !== 'cards';

    // Calendar Squares View
    squaresMount.innerHTML = ALL_DAYS.map(day => {
      const dayEvents = filteredEvents.filter(ev => ev.date === day.iso);
      // When filtering to a specific category, collapse empty squares cleanly
      if (mainCat !== 'all' && dayEvents.length === 0) return '';

      const showToday = day.isToday || (!ALL_DAYS.some(d => d.isToday) && day.isFirst);
      return `
        <div class="cal-square ${day.isWeekend ? 'is-weekend' : ''} ${showToday ? 'is-today' : ''} ${dayEvents.length === 0 ? 'is-empty' : ''}">
          <div class="cal-sq-head">
            <div>
              <div class="cal-sq-dow">${day.dow} ${day.month}</div>
              <div class="cal-sq-num">${day.dayNum}</div>
            </div>
            ${showToday ? '<span class="cal-today-tag">TODAY</span>' : ''}
          </div>
          <div class="cal-sq-events">
            ${dayEvents.length ? dayEvents.map(ev => `
              <button type="button" class="cal-chip" data-open-id="${ev.id}" style="--chip-color:${catColor(ev.category)};">
                <div class="cal-chip-top">
                  <span class="cal-chip-cat">${catShort(ev.category)}</span>
                  <span>${ev.time}</span>
                </div>
                <div class="cal-chip-title">${ev.title}</div>
                <div class="cal-chip-sub">${ev.suburb} · ${ev.price}</div>
              </button>
            `).join('') : '<div class="cal-empty-note">Open day — hit an Anytime walk or exhibit ↓</div>'}
          </div>
        </div>
      `;
    }).join('');

    // Alternate All Event Cards View
    cardsMount.innerHTML = filteredEvents.map(ev => {
      const dObj = ALL_DAYS.find(d => d.iso === ev.date);
      const dateStr = dObj ? `${dObj.dow} ${dObj.dayNum} ${dObj.month} · ${ev.time}` : ev.time;
      return `
        <article class="guide-card ak-riso-card" role="button" tabindex="0" data-open-id="${ev.id}" style="--chip-color:${catColor(ev.category)};">
          <div>
            <div class="guide-card-top">
              <span class="guide-cat">${catLabel(ev.category)}</span>
              <span class="guide-suburb">${ev.suburb} · ${ev.price}</span>
            </div>
            <h3>${ev.title}</h3>
            <div class="guide-when">${dateStr}</div>
            <p class="guide-blurb">${ev.blurb}</p>
          </div>
          <div class="guide-card-foot">
            <span>${ev.source}</span>
            <span class="guide-cta">Quick View ↗</span>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderBookAhead() {
    const mount = $('#book-ahead-grid');
    if (!mount) return;
    mount.innerHTML = (data.bookAhead || []).map(ev => `
      <article class="ahead-card ak-riso-card" role="button" tabindex="0" data-open-id="${ev.id}" style="--chip-color:${catColor(ev.category)};">
        <div>
          <div class="ahead-date">${ev.dateLabel}</div>
          <h4 class="ahead-title">${ev.title}</h4>
          <p class="ahead-venue">${ev.venue}</p>
        </div>
        <div class="guide-card-foot" style="padding-top:8px;">
          <span>${catShort(ev.category)}</span>
          <span class="guide-cta">Details ↗</span>
        </div>
      </article>
    `).join('');
  }

  const mainCatEl = $('#main-cat-filters');
  if (mainCatEl) {
    mainCatEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-main-cat]');
      if (!btn) return;
      mainCat = btn.dataset.mainCat;
      renderMainCatFilters();
      renderMainCalendar();
    });
  }

  document.querySelectorAll('[data-cal-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      calView = btn.dataset.calView;
      document.querySelectorAll('[data-cal-view]').forEach(b => {
        const on = b.dataset.calView === calView;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      renderMainCalendar();
    });
  });

  /* =========================================================================
     4. ALWAYS GOOD — ANYTIME OPENINGS, EXHIBITS & SCENIC WALKS
     ========================================================================= */
  let anyCat = 'all';

  function renderAnytime() {
    const mount = $('#anytime-grid');
    if (!mount) return;
    const list = (data.anytime || []).filter(it => anyCat === 'all' || it.category === anyCat);
    mount.innerHTML = list.map(it => `
      <article class="guide-card ak-riso-card" role="button" tabindex="0" data-open-id="${it.id}" style="--chip-color:${catColor(it.category)};">
        <div>
          <div class="guide-card-top">
            <span class="guide-cat">${catLabel(it.category)}</span>
            <span class="guide-suburb">${it.suburb} · ${it.price}</span>
          </div>
          <h3>${it.title}</h3>
          <div class="guide-when">${it.when}</div>
          <p class="guide-blurb">${it.blurb}</p>
        </div>
        <div class="guide-card-foot">
          <span>${it.source}</span>
          <span class="guide-cta">Quick View ↗</span>
        </div>
      </article>
    `).join('');
  }

  document.querySelectorAll('[data-any-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      anyCat = btn.dataset.anyCat;
      document.querySelectorAll('[data-any-cat]').forEach(b => {
        const on = b.dataset.anyCat === anyCat;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      renderAnytime();
    });
  });

  /* Unified click & keyboard delegation for all Quick-View items */
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-open-id]');
    if (!trigger) return;
    const item = ITEM_BY_ID.get(trigger.dataset.openId);
    if (item) openQuickView(item);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const trigger = e.target.closest('article[data-open-id]');
    if (trigger) {
      e.preventDefault();
      const item = ITEM_BY_ID.get(trigger.dataset.openId);
      if (item) openQuickView(item);
    }
  });

  /* =========================================================================
     5. DUAL-MODE TEMPO SWITCHER (☀ DAYLIGHT ↔ ☾ AFTER-HOURS K' RD)
     ========================================================================= */
  const tempoToggle = $('#tempo-toggle');
  const heroTempoBtn = $('#hero-tempo-btn');
  const tempoIndicator = $('#tempo-indicator');
  const heroTag = $('#hero-tag');
  const heroTitle = $('#hero-title');
  const metaTheme = $('#meta-theme-color');

  function syncTempoUI() {
    const night = isNightMode();
    if (tempoToggle) tempoToggle.textContent = night ? '☀ Daylight Auckland' : '☾ After-Hours K’ Rd';
    if (metaTheme) metaTheme.setAttribute('content', night ? '#101216' : '#F2EFE7');
    if (tempoIndicator) {
      tempoIndicator.textContent = night
        ? '☾ AFTER-HOURS EDITION · K’ ROAD & CIVIC NIGHT-OUT RADAR'
        : '☀ DAYLIGHT EDITION · CONCRETE, BOTANICAL & INDIE PRESS';
    }
    if (heroTag) {
      heroTag.textContent = night
        ? 'AFTER-HOURS · GIGS, BARS, TALKS & 35MM CINEMA'
        : 'DECEMBER EDIT · TĀMAKI MAKAURAU';
    }
    if (heroTitle) {
      heroTitle.textContent = night
        ? 'After dark: the 95bFM Christmas Party, Double Whammy, and Grey Lynn wine bars.'
        : 'Subtropical concrete, Picasso by Paul Smith, Auckland FC, and K’ Rd after dark.';
    }
    renderMiniCatBar();
    renderMiniWeek();
    renderMainCatFilters();
    renderMainCalendar();
    renderBookAhead();
    renderAnytime();
  }

  function flipTempo(evt) {
    const next = isNightMode() ? 'daylight' : 'afterhours';
    const rect = evt?.currentTarget?.getBoundingClientRect();
    if (rect) {
      root.style.setProperty('--vt-x', `${rect.left + rect.width / 2}px`);
      root.style.setProperty('--vt-y', `${rect.top + rect.height / 2}px`);
    }
    const apply = () => {
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('ak-theme', next); } catch {}
      syncTempoUI();
    };
    if (document.startViewTransition && !reduced.matches) document.startViewTransition(apply);
    else apply();
  }

  const savedTheme = (() => { try { return localStorage.getItem('ak-theme'); } catch { return null; } })();
  if (savedTheme === 'afterhours' || savedTheme === 'daylight') root.setAttribute('data-theme', savedTheme);
  if (tempoToggle) tempoToggle.addEventListener('click', flipTempo);
  if (heroTempoBtn) heroTempoBtn.addEventListener('click', flipTempo);

  if (data.edition && $('#edition-label')) $('#edition-label').textContent = data.edition.toUpperCase();
  if (data.updated && $('#edition-updated')) $('#edition-updated').textContent = `UPDATED ${data.updated.toUpperCase()}`;

  /* =========================================================================
     6. CULTURAL MUSINGS & SINGLE-STORY READER (?story=<slug>)
     ========================================================================= */
  function renderArticles(filter = 'all') {
    const container = $('#articles');
    if (!container) return;
    const list = (data.articles || []).filter(a => filter === 'all' || a.category === filter);
    container.innerHTML = list.map(a => `
      <article class="article-card ak-riso-card">
        <a href="?story=${encodeURIComponent(a.slug)}">
          <div class="card-image">
            <img src="${a.image}" alt="${a.imageAlt || ''}" loading="lazy" decoding="async" />
          </div>
          <div class="card-body">
            <div class="card-meta">
              <span>${a.category}</span>
              <span>${a.minutes} min read</span>
            </div>
            <h3>${a.title}</h3>
            <p>${a.excerpt}</p>
            <div class="article-byline">By ${a.author || 'Guy Fraser'} · ${a.date || 'Archive'} →</div>
          </div>
        </a>
      </article>
    `).join('');
    if ($('#article-count')) {
      $('#article-count').textContent = `${String(list.length).padStart(2, '0')} ${list.length === 1 ? 'MUSINGS ENTRY' : 'MUSINGS ENTRIES'}`;
    }
  }

  document.querySelectorAll('[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-filter]').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      renderArticles(btn.dataset.filter);
    });
  });

  function renderStory(slug) {
    $('#home-view').hidden = true;
    const view = $('#story-view');
    view.hidden = false;
    const article = (data.articles || []).find(a => a.slug === slug);
    if (!article) {
      document.title = 'Story not found — aucklandia';
      view.innerHTML = `<a href="./#journal" class="btn btn-outline btn-sm" style="margin-bottom:24px;">← Back to aucklandia</a><h1>A slight detour.</h1><p class="story-lede">That story isn’t here.</p>`;
      return;
    }
    document.title = `${article.title} — aucklandia`;
    view.innerHTML = `
      <a href="./#journal" class="btn btn-outline btn-sm" style="margin-bottom:24px;">← Back to Musings</a>
      <span class="eyebrow">${article.category} · ${article.minutes} min read · By ${article.author || 'Guy Fraser'} (${article.date || 'aucklandia'})</span>
      <h1>${article.title}</h1>
      <p class="story-lede">${article.excerpt}</p>
      <img class="story-image" src="${article.image}" alt="${article.imageAlt || ''}" />
      <div class="story-body">${(article.paragraphs || []).map(p => `<p>${p}</p>`).join('')}</div>
      <div class="story-actions">
        <button id="share-story-btn" type="button" class="btn btn-primary btn-sm">Copy Story Link ↗</button>
        <span id="share-status" role="status" class="count-readout"></span>
      </div>
    `;
    $('#share-story-btn').addEventListener('click', async () => {
      const st = $('#share-status');
      try { await navigator.clipboard.writeText(location.href); st.textContent = 'LINK COPIED.'; }
      catch { st.textContent = location.href; }
    });
  }

  /* =========================================================================
     7. THE CINEMA — PRESERVED YOUTUBE LIGHTBOX
     ========================================================================= */
  const videoDialog = $('#video-dialog');
  function openFilm(video) {
    if (!videoDialog || !/^[A-Za-z0-9_-]{11}$/.test(video.youtubeId)) return;
    $('#video-dialog-title').textContent = `● SCREENING · ${video.title.toUpperCase()} — ${video.credit.toUpperCase()}`;
    $('#youtube-fallback').href = `https://www.youtube.com/watch?v=${video.youtubeId}`;
    $('#video-mount').innerHTML = `<iframe title="${video.title} by Guy Fraser" src="https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    videoDialog.showModal();
  }
  if (videoDialog) {
    $('#close-video').addEventListener('click', () => videoDialog.close());
    videoDialog.addEventListener('click', e => { if (e.target === videoDialog) videoDialog.close(); });
    videoDialog.addEventListener('close', () => { $('#video-mount').innerHTML = ''; });
  }
  function renderFilms() {
    const mount = $('#films');
    if (!mount) return;
    mount.innerHTML = (data.videos || []).map((v, idx) => `
      <article class="film-card">
        <button type="button" class="film-poster" data-film-idx="${idx}" aria-label="Play ${v.title}, ${v.duration}">
          <img src="https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg" alt="${v.title}" loading="lazy" decoding="async" />
          <span class="film-play-badge">▶ Play Film · ${v.duration}</span>
        </button>
        <div class="film-details">
          <div class="film-credit">${v.credit} · ${v.location}</div>
          <h3>${v.subtitle}</h3>
          <p>${v.description}</p>
        </div>
      </article>
    `).join('');
    mount.addEventListener('click', e => {
      const btn = e.target.closest('[data-film-idx]');
      if (btn) openFilm(data.videos[Number(btn.dataset.filmIdx)]);
    });
  }

  /* =========================================================================
     8. FORMGATE CONTACT & TIP-OFF HANDLER (siteKey: "fg_aucklandia_com_934b101d")
     ========================================================================= */
  const FORMGATE_CONFIG = {
    endpoint: 'https://formgate-worker.formgate-worker.workers.dev/submit',
    siteKey: 'fg_aucklandia_com_934b101d'
  };

  const contactForm = $('#ak-contact-form');
  const submitBtn = $('#ak-submit');
  const statusBox = $('#ak-status');
  const subjectInput = $('#ak-subject');

  document.querySelectorAll('[data-topic]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-topic]').forEach(b => b.classList.toggle('active', b === btn));
      if (subjectInput) { subjectInput.value = btn.dataset.topic; subjectInput.focus(); }
    });
  });

  if (contactForm) {
    const clearErrors = () => {
      contactForm.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
      statusBox.hidden = true; statusBox.className = 'form-status'; statusBox.textContent = '';
    };
    const showErrors = (fields = {}) => {
      for (const [k, msg] of Object.entries(fields)) {
        const el = contactForm.querySelector(`[data-error-for="${k}"]`);
        if (el) el.textContent = msg;
      }
    };
    const showStatus = (type, msg) => { statusBox.hidden = false; statusBox.className = `form-status ${type}`; statusBox.textContent = msg; };
    const resetTurnstile = () => { if (window.turnstile && typeof window.turnstile.reset === 'function') window.turnstile.reset(); };

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearErrors();
      const fd = new FormData(contactForm);
      const name = String(fd.get('name') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const subject = String(fd.get('subject') || '').trim();
      const message = String(fd.get('message') || '').trim();
      const website = String(fd.get('website') || '');
      const turnstileToken = String(fd.get('cf-turnstile-response') || '');

      const errs = {};
      if (name.length < 2) errs.name = 'Please enter your name (at least 2 characters).';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errs.email = 'Please enter a valid email address.';
      if (message.length < 5) errs.message = 'Please add a short note or tip-off (at least 5 characters).';
      if (!turnstileToken) errs.turnstile = 'Please wait for the verification check to complete.';
      if (Object.keys(errs).length > 0) { showErrors(errs); showStatus('error', 'Please check the highlighted fields.'); return; }

      submitBtn.disabled = true; submitBtn.textContent = 'Sending…';
      try {
        const res = await fetch(FORMGATE_CONFIG.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ site_key: FORMGATE_CONFIG.siteKey, name, email, subject: subject || 'Tip-off from aucklandia.com', message, website, turnstile_token: turnstileToken })
        });
        const result = await res.json().catch(() => ({}));
        if (res.ok && result.ok) {
          showStatus('success', result.message || 'Tip-off received — cheers for sending it through.');
          contactForm.reset();
          document.querySelectorAll('[data-topic]').forEach(b => b.classList.remove('active'));
          resetTurnstile();
        } else {
          if (result.fields) showErrors(result.fields);
          if (result.turnstile_reset) resetTurnstile();
          showStatus('error', result.error || 'Could not send right now. Please try again.');
        }
      } catch {
        showStatus('error', 'Could not reach FormGate right now. Please check your connection.');
      } finally {
        submitBtn.disabled = false; submitBtn.textContent = 'Send Tip-Off →';
      }
    });
  }

  /* =========================================================================
     9. INIT, LIVE AUCKLAND CLOCK & READING PROGRESS
     ========================================================================= */
  const slug = new URLSearchParams(location.search).get('story');
  if (slug !== null) {
    renderStory(slug);
  } else {
    syncTempoUI();
    renderArticles();
    renderFilms();
  }

  if ($('#year')) $('#year').textContent = new Date().getFullYear();
  function updateClock() {
    const el = $('#local-time');
    if (el) {
      el.textContent = new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()) + ' NZDT';
    }
  }
  updateClock();
  setInterval(updateClock, 60000);

  let raf = false;
  function updateProgress() {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    const bar = $('.reading-progress');
    if (bar) bar.style.width = `${h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0}%`;
    raf = false;
  }
  window.addEventListener('scroll', () => { if (!raf) { raf = true; requestAnimationFrame(updateProgress); } }, { passive: true });
  updateProgress();
})();
