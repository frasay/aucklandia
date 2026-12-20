/* ==========================================================================
   aucklandia.com — Accessible Mobile Navigation Drawer
   Native modal <dialog> with CSS scroll-snap swipe-to-dismiss and fallbacks.
   ========================================================================== */
(() => {
  const drawer = document.getElementById('nav-drawer');
  const openBtn = document.getElementById('nav-drawer-open');
  if (!drawer || !openBtn) return;

  const scroller = drawer.querySelector('.nav-drawer-scroller');
  const sheet = drawer.querySelector('.nav-drawer-sheet');
  const closeBtn = document.getElementById('nav-drawer-close');
  if (!scroller || !sheet || !closeBtn) return;

  let isClosing = false;

  async function openDrawer() {
    if (drawer.open) return;
    isClosing = false;
    drawer.showModal();

    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
    }

    scroller.scrollTo({ left: 0, behavior: 'auto' });
  }

  function closeDrawer() {
    if (!drawer.open || isClosing) return;
    isClosing = true;
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  }

  function onDrawerOpened() {
    isClosing = false;
    openBtn.setAttribute('aria-expanded', 'true');
  }

  function onDrawerClosed() {
    isClosing = false;
    if (drawer.open) drawer.close();
    openBtn.setAttribute('aria-expanded', 'false');
  }

  const visibleThreshold = 1 / Math.max(window.innerWidth || 375, 1);
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1);
      if (!entry) return;
      if (entry.intersectionRatio < visibleThreshold) onDrawerClosed();
      if (entry.intersectionRatio >= 0.99) onDrawerOpened();
    },
    { root: drawer, threshold: [visibleThreshold, 0.99] }
  );
  observer.observe(sheet);

  if (!CSS.supports('animation-timeline: scroll()')) {
    scroller.addEventListener('scroll', () => {
      const width = sheet.offsetWidth || 1;
      const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / width));
      drawer.style.setProperty('--drawer-backdrop', String(ratio));
    }, { passive: true });
  }

  openBtn.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', closeDrawer);

  drawer.addEventListener('click', (event) => {
    if (!sheet.contains(event.target)) {
      closeDrawer();
      return;
    }
    const link = event.target.closest('a[href]');
    if (link) {
      closeDrawer();
    }
  });

  drawer.addEventListener('cancel', (event) => {
    if (event.cancelable) {
      event.preventDefault();
      closeDrawer();
    } else {
      openBtn.setAttribute('aria-expanded', 'false');
    }
  });
})();
