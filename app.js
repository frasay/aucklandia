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

  const ITEM_BY_ID = new Map();
  [...(data.events || []), ...(data.bookAhead || []), ...(data.anytime || [])].forEach(it => ITEM_BY_ID.set(it.id, it));

  /* =========================================================================
     1. ACCESSIBLE QUICK-VIEW <dialog>
     ========================================================================= */
  const venueDialog = $('#venue-dialog');

  function openQuickView(item) {
    if (!venueDialog || !item) return;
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
    if (item.url) { link.href = item.url; link.hidden = false; }
    else { link.hidden = true; }

    $('#venue-stamps').innerHTML = (item.stamps || [])
      .map(s => `<span class="venue-tag">${s}</span>`)
      .join('');

    venueDialog.showModal();
  }

  if (venueDialog) {
    $('#close-venue').addEventListener('click', () => venueDialog.close());
    venueDialog.addEventListener('click', e => { if (e.target === venueDialog) venueDialog.close(); });
  }

  /* =========================================================================
     2. SINGLE EXPANDED 7-DAY INTERACTIVE CALENDAR (WEEK 1 / WEEK 2 + CALENDAR / CARDS)
     ========================================================================= */
  let activeWeekIdx = 0; // 0 = days 0..6, 1 = days 7..13
  let mainCat = 'all';
  let calView = 'squares'; // 'squares' (default) | 'cards'

  function updateWeekButtonLabels() {
    const w1 = ALL_DAYS.slice(0, 7);
    const w2 = ALL_DAYS.slice(7, 14);
    const b1 = $('#week-1-btn');
    const b2 = $('#week-2-btn');
    if (b1 && w1.length) b1.textContent = `Week 1 (${w1[0].dayNum}–${w1[w1.length - 1].dayNum} ${w1[w1.length - 1].month})`;
    if (b2 && w2.length) b2.textContent = `Week 2 (${w2[0].dayNum}–${w2[w2.length - 1].dayNum} ${w2[w2.length - 1].month})`;
  }

  function renderMainCatFilters() {
    const el = $('#main-cat-filters');
    if (!el) return;
    el.innerHTML = [
      `<button type="button" class="cat-pill ${mainCat === 'all' ? 'active' : ''}" data-main-cat="all" aria-pressed="${mainCat === 'all'}">All topics</button>`,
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
    const rangeEl = $('#week-range-label');
    if (!squaresMount || !cardsMount) return;

    const weekDays = ALL_DAYS.slice(activeWeekIdx * 7, activeWeekIdx * 7 + 7);
    const weekSet = new Set(weekDays.map(d => d.iso));
    const weekEvents = (data.events || []).filter(ev => weekSet.has(ev.date) && (mainCat === 'all' || ev.category === mainCat));

    if (rangeEl && weekDays.length) {
      const first = weekDays[0], last = weekDays[weekDays.length - 1];
      rangeEl.textContent = `${first.dow} ${first.dayNum} ${first.month} – ${last.dow} ${last.dayNum} ${last.month}`;
    }

    if (countEl) {
      const label = weekEvents.length === 1 ? '1 event this week' : `${weekEvents.length} events this week`;
      countEl.textContent = mainCat === 'all' ? label : `${label} · ${catLabel(mainCat)}`;
    }

    /* Strictly one view at a time — never Calendar and Cards simultaneously */
    squaresMount.hidden = calView !== 'squares';
    cardsMount.hidden = calView !== 'cards';

    if (calView === 'squares') {
      const renderedSquares = weekDays.map(day => {
        const dayEvents = weekEvents.filter(ev => ev.date === day.iso);
        if (mainCat !== 'all' && dayEvents.length === 0) return '';

        const showToday = day.isToday;
        return `
          <div class="cal-square ${day.isWeekend ? 'is-weekend' : ''} ${showToday ? 'is-today' : ''}">
            <div class="cal-sq-head">
              <div>
                <div class="cal-sq-dow">${day.dow} ${day.month}</div>
                <div class="cal-sq-num">${day.dayNum}</div>
              </div>
              ${showToday ? '<span class="cal-today-tag">Today</span>' : ''}
            </div>
            <div class="cal-sq-events">
              ${dayEvents.length ? dayEvents.map(ev => `
                <button type="button" class="cal-chip" data-open-id="${ev.id}" style="--chip-color:${catColor(ev.category)};">
                  <div class="cal-chip-top">
                    <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${catShort(ev.category)}</span>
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

      squaresMount.innerHTML = renderedSquares || `<div class="cal-empty-state">No ${catLabel(mainCat).toLowerCase()} listings in this week. Try switching to Week ${activeWeekIdx === 0 ? '2' : '1'} or selecting All topics.</div>`;
      cardsMount.innerHTML = '';
    } else {
      squaresMount.innerHTML = '';
      cardsMount.innerHTML = weekEvents.length ? weekEvents.map(ev => {
        const dObj = weekDays.find(d => d.iso === ev.date);
        const dateStr = dObj ? `${dObj.dow} ${dObj.dayNum} ${dObj.month} · ${ev.time}` : ev.time;
        return `
          <article class="guide-card" role="button" tabindex="0" data-open-id="${ev.id}" style="--chip-color:${catColor(ev.category)};">
            <div>
              <div class="guide-card-top">
                <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${catLabel(ev.category)}</span>
                <span class="guide-suburb">${ev.suburb} · ${ev.price}</span>
              </div>
              <h3>${ev.title}</h3>
              <div class="guide-when">${dateStr}</div>
              <p class="guide-blurb">${ev.blurb}</p>
            </div>
            <div class="guide-card-foot">
              <span>${ev.venue}</span>
              <span class="guide-cta">Details</span>
            </div>
          </article>
        `;
      }).join('') : `<div class="cal-empty-state">No ${catLabel(mainCat).toLowerCase()} listings in this week. Try switching weeks or selecting All topics.</div>`;
    }
  }

  function renderBookAhead() {
    const mount = $('#book-ahead-grid');
    if (!mount) return;
    mount.innerHTML = (data.bookAhead || []).map(ev => `
      <article class="ahead-card" role="button" tabindex="0" data-open-id="${ev.id}" style="--chip-color:${catColor(ev.category)};">
        <div>
          <div class="ahead-top">
            <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${catShort(ev.category)}</span>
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
    });
  });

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

  /* =========================================================================
     3. ALWAYS GOOD (MONTHLY BARS/PUBS/ROOFTOPS, GALLERIES & WALKS)
     ========================================================================= */
  let anyFilter = 'all';

  function renderAnytime() {
    const mount = $('#anytime-grid');
    if (!mount) return;
    const list = (data.anytime || []).filter(item => anyFilter === 'all' || item.group === anyFilter);
    mount.innerHTML = list.map(item => `
      <article class="guide-card" role="button" tabindex="0" data-open-id="${item.id}" style="--chip-color:${catColor(item.category)};">
        <div>
          <div class="guide-card-top">
            <span class="cat-tag"><span class="cat-tag-dot" aria-hidden="true"></span>${catLabel(item.category)}</span>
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
    });
  });

  /* Delegated quick-view trigger for all event & anytime items */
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
     4. DUAL-MODE THEME SWITCHER (DAYLIGHT <-> AFTER-HOURS)
     ========================================================================= */
  const tempoBtn = $('#tempo-toggle');
  const metaTheme = $('#meta-theme-color');

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    const night = theme === 'afterhours';
    if (tempoBtn) tempoBtn.textContent = night ? 'Daylight mode' : 'After-Hours mode';
    if (metaTheme) metaTheme.setAttribute('content', night ? '#0E1116' : '#F5F3EE');
    renderMainCatFilters();
    renderMainCalendar();
    renderBookAhead();
    renderAnytime();
  }

  function flipTheme(event) {
    const next = isNightMode() ? 'daylight' : 'afterhours';
    const commit = () => {
      applyTheme(next);
      try { localStorage.setItem('ak-theme', next); } catch {}
    };
    if (!document.startViewTransition || reduced.matches) { commit(); return; }
    const x = event?.clientX ?? window.innerWidth * 0.88;
    const y = event?.clientY ?? 32;
    root.style.setProperty('--vt-x', `${x}px`);
    root.style.setProperty('--vt-y', `${y}px`);
    document.startViewTransition(commit);
  }

  const savedTheme = (() => { try { return localStorage.getItem('ak-theme'); } catch { return null; } })();
  if (savedTheme === 'afterhours' || savedTheme === 'daylight') {
    root.setAttribute('data-theme', savedTheme);
  }
  if (tempoBtn) tempoBtn.addEventListener('click', flipTheme);

  /* =========================================================================
     5. MUSINGS & STORY READER
     ========================================================================= */
  function renderArticles() {
    const mount = $('#articles');
    if (!mount) return;
    mount.innerHTML = (data.articles || []).map(a => `
      <a class="article-card" href="?story=${encodeURIComponent(a.slug)}">
        <div class="card-image">
          <img src="${a.image}" alt="${a.imageAlt || ''}" loading="lazy" decoding="async" />
        </div>
        <div class="card-body">
          <div class="card-meta">${a.date || 'Archive'} · ${a.minutes} min read</div>
          <h3 class="card-title">${a.title}</h3>
          <p class="card-excerpt">${a.excerpt}</p>
          <span class="card-read">Read article</span>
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
      view.innerHTML = `<a href="./#journal" class="btn btn-outline btn-sm" style="margin-bottom:24px;">Back to calendar</a><h1>Article not found</h1><p class="story-lede">That article is no longer published here.</p>`;
      return;
    }

    document.title = `${article.title} — aucklandia`;
    view.innerHTML = `
      <a href="./#journal" class="btn btn-outline btn-sm" style="margin-bottom:24px;">Back to Musings</a>
      <div class="story-meta">${article.date || 'Archive'} · ${article.minutes} min read · By ${article.author || 'Guy Fraser'}</div>
      <h1>${article.title}</h1>
      <p class="story-lede">${article.excerpt}</p>
      <img class="story-image" src="${article.image}" alt="${article.imageAlt || ''}" />
      <div class="story-body">${article.paragraphs.map(p => `<p>${p}</p>`).join('')}</div>
      <div class="story-actions">
        <button type="button" id="share-story-btn" class="btn btn-outline btn-sm">Copy link</button>
        <span id="share-status" class="meta-text" aria-live="polite"></span>
      </div>
    `;

    $('#share-story-btn').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        $('#share-status').textContent = 'Link copied.';
      } catch {
        $('#share-status').textContent = 'Copy the address from your browser bar.';
      }
    });
  }

  /* =========================================================================
     6. CINEMA SCREENING ROOM
     ========================================================================= */
  const videoDialog = $('#video-dialog'), videoMount = $('#video-mount');

  function openVideo(v) {
    if (!videoDialog || !videoMount) return;
    $('#video-dialog-title').textContent = `${v.title} · ${v.duration}`;
    $('#youtube-fallback').href = `https://www.youtube.com/watch?v=${v.youtubeId}`;
    videoMount.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v.youtubeId}?autoplay=1&rel=0&modestbranding=1" title="${v.title}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    videoDialog.showModal();
  }

  function closeVideo() {
    if (!videoDialog) return;
    videoDialog.close();
    if (videoMount) videoMount.innerHTML = '';
  }

  if (videoDialog) {
    $('#close-video').addEventListener('click', closeVideo);
    videoDialog.addEventListener('click', e => { if (e.target === videoDialog) closeVideo(); });
    videoDialog.addEventListener('close', () => { if (videoMount) videoMount.innerHTML = ''; });
  }

  function renderFilms() {
    const mount = $('#films');
    if (!mount) return;
    mount.innerHTML = (data.videos || []).map((v, i) => `
      <div class="film-feature">
        <button type="button" class="film-poster" data-play-video="${i}" aria-label="Play ${v.title}">
          <img src="https://i.ytimg.com/vi/${v.youtubeId}/maxresdefault.jpg" alt="Still frame from ${v.title}" loading="lazy" />
          <span class="play-badge"><span class="play-circle" aria-hidden="true">▶</span></span>
        </button>
        <div class="film-details">
          <div class="film-meta-text">${v.location} · ${v.duration}</div>
          <h3>${v.title}</h3>
          <p class="film-sub">${v.subtitle}</p>
          <p class="film-desc">${v.description}</p>
          <div class="film-actions">
            <button type="button" class="btn cinema-btn" data-play-video="${i}">Watch film</button>
            <a class="cinema-link" href="https://www.youtube.com/watch?v=${v.youtubeId}" target="_blank" rel="noopener noreferrer">Open on YouTube</a>
          </div>
        </div>
      </div>
    `).join('');

    mount.querySelectorAll('[data-play-video]').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = data.videos[Number(btn.dataset.playVideo)];
        if (v) openVideo(v);
      });
    });
  }

  /* =========================================================================
     7. FORMGATE TIP-OFF FORM (siteKey: "fg_aucklandia_com_934b101d")
     ========================================================================= */
  const FORMGATE_CONFIG = {
    endpoint: 'https://formgate-worker.formgate-worker.workers.dev/submit',
    siteKey: 'fg_aucklandia_com_934b101d'
  };

  const contactForm = $('#ak-contact-form');
  if (contactForm) {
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

  /* =========================================================================
     8. READING PROGRESS, CLOCK & INIT
     ========================================================================= */
  const bar = $('.reading-progress');
  const updateProgress = () => {
    if (!bar) return;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = h > 0 ? `${Math.min(100, (window.scrollY / h) * 100)}%` : '0%';
  };
  window.addEventListener('scroll', updateProgress, { passive: true });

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
  if ($('#edition-updated') && data.updated) $('#edition-updated').textContent = `Updated ${data.updated}`;
  if ($('#year')) $('#year').textContent = String(new Date().getFullYear());

  const storySlug = new URLSearchParams(window.location.search).get('story');
  updateWeekButtonLabels();
  applyTheme(root.getAttribute('data-theme') || 'daylight');
  renderArticles();
  renderFilms();
  if (storySlug) renderStory(storySlug);
})();
