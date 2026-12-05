(() => {
  'use strict';

  const data = window.AUCKLANDIA || { radar: { daylight: [], afterhours: [] }, guide: [], articles: [], videos: [] };
  const $ = (sel) => document.querySelector(sel);
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* =========================================================================
     1. DUAL-MODE TEMPO SWITCHER (☀ DAYLIGHT ↔ ☾ AFTER-HOURS K' RD)
     ========================================================================= */
  const tempoToggle = $('#tempo-toggle');
  const heroTempoBtn = $('#hero-tempo-btn');
  const tempoIndicator = $('#tempo-indicator');
  const heroTag = $('#hero-tag');
  const heroTitle = $('#hero-title');
  const radarHeading = $('#radar-heading');
  const radarList = $('#radar-list');
  const metaTheme = $('#meta-theme-color');

  function renderRadar(isNight) {
    if (!radarList) return;
    const list = isNight ? (data.radar.afterhours || []) : (data.radar.daylight || []);
    radarList.innerHTML = list.map(item => `
      <div class="radar-item">
        <div class="radar-item-meta">
          <span class="radar-item-time">${item.time}</span>
          <span class="radar-item-suburb">${item.suburb}</span>
        </div>
        <div class="radar-item-title">${item.title}</div>
        <span class="radar-item-src">via ${item.source}</span>
      </div>
    `).join('');
  }

  function syncTempoUI() {
    const isNight = root.getAttribute('data-theme') === 'afterhours';
    if (tempoToggle) tempoToggle.textContent = isNight ? '☀ Daylight Auckland' : '☾ After-Hours K’ Rd';
    if (metaTheme) metaTheme.setAttribute('content', isNight ? '#101216' : '#F2EFE7');
    if (tempoIndicator) {
      tempoIndicator.textContent = isNight
        ? '☾ AFTER-HOURS EDITION · K’ ROAD & CIVIC NIGHT-OUT RADAR'
        : '☀ DAYLIGHT EDITION · CONCRETE, BOTANICAL & INDIE PRESS';
    }
    if (heroTag) {
      heroTag.textContent = isNight
        ? 'TONIGHT & THIS WEEK · K’ RD, AVONDALE & CBD'
        : 'DECEMBER EDIT · TĀMAKI MAKAURAU';
    }
    if (heroTitle) {
      heroTitle.textContent = isNight
        ? 'After dark: the 95bFM Christmas Party, Double Whammy gigs, and new Grey Lynn wine bars.'
        : 'Subtropical concrete, new Grey Lynn wine bars, and a stacked December calendar.';
    }
    if (radarHeading) {
      radarHeading.textContent = isNight ? '● AFTER-HOURS RADAR' : '● RIGHT NOW (DAYLIGHT)';
    }
    renderRadar(isNight);
  }

  function flipTempo(evt) {
    const next = root.getAttribute('data-theme') === 'afterhours' ? 'daylight' : 'afterhours';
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
    if (document.startViewTransition && !reduced.matches) {
      document.startViewTransition(apply);
    } else {
      apply();
    }
  }

  const savedTheme = (() => { try { return localStorage.getItem('ak-theme'); } catch { return null; } })();
  if (savedTheme === 'afterhours' || savedTheme === 'daylight') {
    root.setAttribute('data-theme', savedTheme);
  }
  if (tempoToggle) tempoToggle.addEventListener('click', flipTempo);
  if (heroTempoBtn) heroTempoBtn.addEventListener('click', flipTempo);

  if (data.edition && $('#edition-label')) $('#edition-label').textContent = data.edition.toUpperCase();
  if (data.updated && $('#edition-updated')) $('#edition-updated').textContent = `UPDATED ${data.updated.toUpperCase()}`;
  syncTempoUI();

  /* =========================================================================
     2. THE AUCKLANDIA EDIT — FILTERABLE CITY GUIDE + QUICK-VIEW <dialog>
     ========================================================================= */
  let guideCat = 'all';
  let guideSuburb = 'all';

  const venueDialog = $('#venue-dialog');

  function openVenue(item) {
    if (!venueDialog || !item) return;
    $('#venue-meta').textContent = `${item.categoryLabel} · ${item.suburb} · ${item.when} · ${item.price}`;
    $('#venue-title').textContent = item.title;
    $('#venue-place').textContent = item.venue;
    $('#venue-verdict').textContent = item.verdict;
    $('#venue-tip').textContent = item.tip;
    $('#venue-source').textContent = `Researched via ${item.source}`;

    const link = $('#venue-link');
    if (item.url) {
      link.href = item.url;
      link.hidden = false;
    } else {
      link.hidden = true;
    }

    $('#venue-stamps').innerHTML = (item.stamps || [])
      .map(s => `<span class="stamp stamp-outline">${s}</span>`)
      .join('');

    venueDialog.showModal();
  }

  function renderGuide() {
    const grid = $('#guide-grid');
    if (!grid) return;

    const list = (data.guide || []).filter(item => {
      const catOk = guideCat === 'all' || item.category === guideCat;
      const subOk = guideSuburb === 'all' || item.suburb === guideSuburb;
      return catOk && subOk;
    });

    if ($('#guide-count')) {
      $('#guide-count').textContent = `${String(list.length).padStart(2, '0')} ${list.length === 1 ? 'PICK' : 'PICKS'}`;
    }

    if (!list.length) {
      grid.innerHTML = `<div style="grid-column: 1 / -1; padding: 36px; border: 1px dashed var(--ak-border-hairline); text-align: center; color: var(--ak-ink-muted); font-family: var(--ak-font-mono); font-size: 12px;">
        No picks matching that combo yet — try switching suburb or category.
      </div>`;
      return;
    }

    grid.innerHTML = list.map(item => `
      <article class="guide-card ak-riso-card" role="button" tabindex="0" data-guide-id="${item.id}">
        <div>
          <div class="guide-card-top">
            <span class="guide-cat">${item.categoryLabel}</span>
            <span class="guide-suburb">${item.suburb} · ${item.price}</span>
          </div>
          <h3>${item.title}</h3>
          <div class="guide-when">${item.when}</div>
          <p class="guide-blurb">${item.blurb}</p>
        </div>
        <div class="guide-card-foot">
          <span>${item.source}</span>
          <span class="guide-cta">Quick View ↗</span>
        </div>
      </article>
    `).join('');
  }

  document.querySelectorAll('[data-guide-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      guideCat = btn.dataset.guideCat;
      document.querySelectorAll('[data-guide-cat]').forEach(b => {
        const active = b.dataset.guideCat === guideCat;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      renderGuide();
    });
  });

  document.querySelectorAll('[data-suburb]').forEach(btn => {
    btn.addEventListener('click', () => {
      guideSuburb = btn.dataset.suburb;
      document.querySelectorAll('[data-suburb]').forEach(b => {
        const active = b.dataset.suburb === guideSuburb;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      renderGuide();
    });
  });

  const guideGridEl = $('#guide-grid');
  if (guideGridEl) {
    guideGridEl.addEventListener('click', e => {
      const card = e.target.closest('[data-guide-id]');
      if (!card) return;
      const item = data.guide.find(g => g.id === card.dataset.guideId);
      openVenue(item);
    });
    guideGridEl.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        const card = e.target.closest('[data-guide-id]');
        if (card) {
          e.preventDefault();
          const item = data.guide.find(g => g.id === card.dataset.guideId);
          openVenue(item);
        }
      }
    });
  }

  if (venueDialog) {
    $('#close-venue').addEventListener('click', () => venueDialog.close());
    venueDialog.addEventListener('click', e => { if (e.target === venueDialog) venueDialog.close(); });
  }

  /* =========================================================================
     3. CULTURAL MUSINGS & SINGLE-STORY READER (?story=<slug>)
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
      document.title = 'Story not found — Aucklandia';
      view.innerHTML = `
        <a href="./#journal" class="btn btn-outline btn-sm" style="margin-bottom: 24px;">← Back to Aucklandia</a>
        <h1>A slight detour.</h1>
        <p class="story-lede">That story isn’t here. Head back to the front page for this week’s Auckland picks.</p>
      `;
      return;
    }

    document.title = `${article.title} — Aucklandia`;
    const metaDesc = $('meta[name="description"]');
    if (metaDesc) metaDesc.content = article.excerpt;

    view.innerHTML = `
      <a href="./#journal" class="btn btn-outline btn-sm" style="margin-bottom: 24px;">← Back to Musings</a>
      <span class="eyebrow">${article.category} · ${article.minutes} min read · By ${article.author || 'Guy Fraser'} (${article.date || 'Aucklandia'})</span>
      <h1>${article.title}</h1>
      <p class="story-lede">${article.excerpt}</p>
      <img class="story-image" src="${article.image}" alt="${article.imageAlt || ''}" />
      <div class="story-body">
        ${(article.paragraphs || []).map(p => `<p>${p}</p>`).join('')}
      </div>
      <div class="story-actions">
        <button id="share-story-btn" type="button" class="btn btn-primary btn-sm">Copy Story Link ↗</button>
        <span id="share-status" role="status" class="count-readout"></span>
      </div>
    `;

    $('#share-story-btn').addEventListener('click', async () => {
      const st = $('#share-status');
      try {
        await navigator.clipboard.writeText(location.href);
        st.textContent = 'LINK COPIED — SEND IT TO THE GROUP CHAT.';
      } catch {
        st.textContent = location.href;
      }
    });
  }

  /* =========================================================================
     4. THE CINEMA — PRESERVED YOUTUBE LIGHTBOX
     ========================================================================= */
  const videoDialog = $('#video-dialog');

  function openFilm(video) {
    if (!videoDialog || !/^[A-Za-z0-9_-]{11}$/.test(video.youtubeId)) return;
    $('#video-dialog-title').textContent = `● SCREENING · ${video.title.toUpperCase()} — ${video.credit.toUpperCase()}`;
    $('#youtube-fallback').href = `https://www.youtube.com/watch?v=${video.youtubeId}`;
    $('#video-mount').innerHTML = `
      <iframe
        title="${video.title} by Guy Fraser"
        src="https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin">
      </iframe>
    `;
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
      if (!btn) return;
      openFilm(data.videos[Number(btn.dataset.filmIdx)]);
    });
  }

  /* =========================================================================
     5. LIVE AUCKLAND CLOCK, READING PROGRESS & INIT
     ========================================================================= */
  const slug = new URLSearchParams(location.search).get('story');
  if (slug !== null) {
    renderStory(slug);
  } else {
    renderGuide();
    renderArticles();
    renderFilms();
  }

  if ($('#year')) $('#year').textContent = new Date().getFullYear();

  function updateClock() {
    const el = $('#local-time');
    if (!el) return;
    el.textContent = new Intl.DateTimeFormat('en-NZ', {
      timeZone: 'Pacific/Auckland',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date()) + ' NZDT';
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
  window.addEventListener('scroll', () => {
    if (!raf) { raf = true; requestAnimationFrame(updateProgress); }
  }, { passive: true });
  updateProgress();

  /* =========================================================================
     6. FORMGATE CONTACT & TIP-OFF HANDLER (siteKey: "aucklandia")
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
      if (subjectInput) {
        subjectInput.value = btn.dataset.topic;
        subjectInput.focus();
      }
    });
  });

  if (contactForm) {
    const clearErrors = () => {
      contactForm.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
      statusBox.hidden = true;
      statusBox.className = 'form-status';
      statusBox.textContent = '';
    };
    const showErrors = (fields = {}) => {
      for (const [k, msg] of Object.entries(fields)) {
        const el = contactForm.querySelector(`[data-error-for="${k}"]`);
        if (el) el.textContent = msg;
      }
    };
    const showStatus = (type, msg) => {
      statusBox.hidden = false;
      statusBox.className = `form-status ${type}`;
      statusBox.textContent = msg;
    };
    const resetTurnstile = () => {
      if (window.turnstile && typeof window.turnstile.reset === 'function') {
        window.turnstile.reset();
      }
    };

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

      if (Object.keys(errs).length > 0) {
        showErrors(errs);
        showStatus('error', 'Please check the highlighted fields before sending.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending…';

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
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Tip-Off →';
      }
    });
  }
})();
