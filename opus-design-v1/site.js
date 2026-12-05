/* Beautique Bar — shared page script.
   Everywhere: mobile menu and photo lightbox. Inner pages only (the homepage's opus.js already does these):
   section-aware header, booking dialog, photography-notes toggle. Native scroll only. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const header = $('.site-header');
  const isHome = !!$('.opening');

  // ---- Mobile menu ------------------------------------------------------------------------
  const btn = $('.menu-btn'), panel = $('#menu-panel');
  if (btn && panel) {
    let lastTone = null;
    const setOpen = open => {
      btn.setAttribute('aria-expanded', open);
      panel.hidden = !open;
      document.documentElement.classList.toggle('menu-open', open);
      document.body.style.overflow = open ? 'hidden' : '';
      btn.querySelector('.menu-label').textContent = open ? 'Close' : 'Menu';
      if (open) { lastTone = header.dataset.bg; panel.querySelector('a').focus(); }
      else if (lastTone) { header.dataset.bg = lastTone; }
    };
    btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && !panel.hidden) { setOpen(false); btn.focus(); }
    });
    panel.addEventListener('click', ev => { if (ev.target.closest('a')) setOpen(false); });
    matchMedia('(min-width: 901px)').addEventListener('change', m => { if (m.matches) setOpen(false); });
  }

  // ---- Lightbox for [data-lightbox] links (gallery + work strips, all pages) --------------------
  const lbLinks = $$('a[data-lightbox]');
  if (lbLinks.length) {
    const d = document.createElement('dialog');
    d.className = 'lightbox';
    d.setAttribute('aria-label', 'Photo viewer');
    d.innerHTML = '<p aria-live="polite"></p><button type="button" class="lb-btn lb-close" aria-label="Close">×</button>' +
      '<button type="button" class="lb-btn lb-prev" aria-label="Previous photo">←</button><button type="button" class="lb-btn lb-next" aria-label="Next photo">→</button>';
    document.body.appendChild(d);
    const im = new Image(), cap = d.querySelector('p');
    im.decoding = 'async';
    let idx = 0, from = null;
    const show = i => {
      idx = (i + lbLinks.length) % lbLinks.length;
      const a = lbLinks[idx];
      im.src = a.getAttribute('href'); im.alt = a.querySelector('img').alt;
      if (!im.isConnected) d.prepend(im);
      cap.textContent = `${a.dataset.lightbox} · ${idx + 1} / ${lbLinks.length}`;
    };
    lbLinks.forEach((a, i) => a.addEventListener('click', ev => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      ev.preventDefault(); from = a; show(i); d.showModal(); d.querySelector('.lb-close').focus();
    }));
    d.querySelector('.lb-close').addEventListener('click', () => d.close());
    d.querySelector('.lb-prev').addEventListener('click', () => show(idx - 1));
    d.querySelector('.lb-next').addEventListener('click', () => show(idx + 1));
    d.addEventListener('keydown', ev => { if (ev.key === 'ArrowLeft') show(idx - 1); if (ev.key === 'ArrowRight') show(idx + 1); });
    d.addEventListener('click', ev => { if (ev.target === d) d.close(); });
    d.addEventListener('close', () => { from && from.focus(); });
  }

  // ---- Conversion events (all pages) ----------------------------------------------------------
  // One dataLayer event per booking, call, text, directions or email click:
  //   {event: 'bb_book'|'bb_call'|'bb_text'|'bb_whatsapp'|'bb_directions'|'bb_email', bb_salon: 'yonge'|'bridlewood'|'shared' (WhatsApp only),
  //    bb_link: <href>, bb_placement: <where on the page>}
  // Google Tag Manager (GTM-M6WHQ2D5, production build only) turns these into GA4 events and Ads conversions.
  const SALON = [
    [/e0fzhnga|4164847788|4374344884|3430|beautiquebar\.yonge@|3115765850667802737/i, 'yonge'],
    [/bkuolnwc|m7weksrj|pId=32159|6477705232|Bridlewood|2900|beautiquebar88@|11450623828444848637/i, 'bridlewood'],
  ];
  // Page context: on a salon page, a link without its own salon (the shared email) belongs to that salon.
  const PAGE_SALON = /^\/(locations\/)?yonge\/?$/.test(location.pathname) ? 'yonge'
    : /^\/(locations\/)?warden\/?$/.test(location.pathname) ? 'bridlewood' : null;
  const PLACES = [
    ['.wa-fab', 'floating-button'], ['.book-dialog', 'booking-dialog'], ['.menu-panel', 'mobile-menu'], ['.site-header', 'header'],
    ['.site-footer', 'footer'], ['.pg-hero', 'hero'], ['.opening', 'hero'], ['.facts', 'salon-details'],
    ['.facts-sec', 'salon-details'], ['.book-pair', 'prices'], ['.menu', 'menu'], ['.salon', 'salon-card'], ['.close, .close--inner', 'closing'],
    ['.ct-col', 'contact'], ['.contact', 'contact'], ['.post-body', 'article'],
  ];
  const placement = a => {
    const tagged = a.closest('[data-placement]');
    if (tagged) return tagged.dataset.placement;
    for (const [sel, name] of PLACES) if (a.closest(sel)) return name;
    const sec = a.closest('section[id]');
    return sec ? sec.id : 'body';
  };
  // ---- Ad click ID hand-off to Fresha (all pages) ---------------------------------------------
  // Bookings finish on fresha.com, a different site. The Google Ads click ID that arrives on our page (?gclid=, or
  // gbraid / wbraid on some iPhones) does not travel there by itself, so Fresha's Google Ads tag cannot tie the booking
  // to the ad click, above all in Safari. Fresha's booking page stores a gclid it finds in its URL (checked 3 Dec 2026),
  // so: remember the ID and add it to a Fresha link at the moment it is clicked.
  // It is kept for this visit (sessionStorage) and for 30 days on this device (localStorage, same length as the Google Ads
  // click window), so someone who clicks an ad today and books in a new tab or on another day is still counted.
  // Visitors who did not come from an ad get the plain link. bb_link below keeps the plain link too.
  const AD_KEYS = ['gclid', 'gbraid', 'wbraid'];
  const adIds = (() => {
    const ok = v => typeof v === 'string' && /^[\w.-]{10,400}$/.test(v);
    let ids = {};
    try { const s = JSON.parse(sessionStorage.getItem('bb_ad') || '{}'); AD_KEYS.forEach(k => { if (ok(s[k])) ids[k] = s[k]; }); } catch (e) {}
    let fresh = false;
    try { const q = new URLSearchParams(location.search); AD_KEYS.forEach(k => { const v = q.get(k); if (ok(v)) { ids[k] = v; fresh = true; } }); } catch (e) {}
    if (fresh) {
      try { sessionStorage.setItem('bb_ad', JSON.stringify(ids)); } catch (e) {}
      try { localStorage.setItem('bb_ad', JSON.stringify({ t: Date.now(), ids })); } catch (e) {}
    } else if (!AD_KEYS.some(k => ids[k])) {
      // New tab or later visit: the copy kept on this device, if it is under 30 days old.
      try {
        const kept = JSON.parse(localStorage.getItem('bb_ad') || 'null');
        if (kept && Date.now() - kept.t < 30 * 864e5) AD_KEYS.forEach(k => { if (ok(kept.ids && kept.ids[k])) ids[k] = kept.ids[k]; });
        else if (kept) localStorage.removeItem('bb_ad');
      } catch (e) {}
    }
    // Later page or later visit: Google's own first-party cookie from the conversion linker, "GCL.<time>.<gclid>".
    if (!ids.gclid) { const m = document.cookie.match(/(?:^|; )_gcl_aw=GCL\.\d+\.([\w.-]{10,400})/); if (m) ids.gclid = m[1]; }
    return ids;
  })();
  const withAdIds = url => {
    if (!AD_KEYS.some(k => adIds[k])) return url;
    try {
      const u = new URL(url, location.href);
      if (!/(^|\.)fresha\.com$/i.test(u.hostname)) return url;
      AD_KEYS.forEach(k => { if (adIds[k] && !u.searchParams.has(k)) u.searchParams.set(k, adIds[k]); });
      return u.toString();
    } catch (e) { return url; }
  };
  const handOff = ev => {
    const a = ev.target.closest && ev.target.closest('a[href]');
    if (a && /fresha\.com/i.test(a.getAttribute('href'))) a.href = withAdIds(a.href);
  };
  document.addEventListener('auxclick', handOff, true);       // middle click
  document.addEventListener('contextmenu', handOff, true);    // "open in new tab"

  document.addEventListener('click', ev => {
    const a = ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (/fresha\.com/i.test(href)) a.href = withAdIds(a.href);
    const kind = /wa\.me\//i.test(href) ? 'whatsapp' : /fresha\.com/i.test(href) ? 'book' : /^tel:/i.test(href) ? 'call' : /^sms:/i.test(href) ? 'text'
      : /google\.[^/]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps/i.test(href) ? 'directions' : /^mailto:/i.test(href) ? 'email' : null;
    if (!kind) return;
    // WhatsApp: one shared number for both salons, so the salon is the page it was tapped on ('yonge' / 'bridlewood'),
    // or 'shared' anywhere else (the WhatsApp assistant then asks the customer which salon).
    const hit = kind === 'whatsapp' ? null : SALON.find(([re]) => re.test(href));
    (window.dataLayer = window.dataLayer || []).push({
      event: 'bb_' + kind, bb_salon: hit ? hit[1] : (a.dataset.bbSalon || PAGE_SALON || (kind === 'whatsapp' ? 'shared' : 'unknown')), bb_link: href, bb_placement: placement(a),
    });
  }, true);

  if (isHome) return;

  // ---- Section-aware header ---------------------------------------------------------------
  const toned = $$('[data-tone]');
  const footer = $('.site-footer');
  let queued = false;
  function draw() {
    queued = false;
    let bg = 'light';
    const probe = 40;
    const hit = toned.find(s => { const r = s.getBoundingClientRect(); return r.top <= probe && r.bottom > probe; });
    if (hit) bg = hit.dataset.tone;
    if (footer && footer.getBoundingClientRect().top <= probe) bg = 'dark';
    if (!document.documentElement.classList.contains('menu-open') && header.dataset.bg !== bg) header.dataset.bg = bg;
    header.classList.toggle('is-solid', scrollY > 30);
    document.body.classList.toggle('mbar-on', scrollY > innerHeight * .6);   // phone Book bar (CSS shows it only on phones)
  }
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  draw();

  // ---- Booking dialog ---------------------------------------------------------------------
  const dlg = $('.book-dialog'); let opener = null;
  if (dlg) {
    $$('[data-book]').forEach(b => b.addEventListener('click', () => { opener = b; dlg.showModal(); }));
    $('.dlg-close', dlg).addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => opener && opener.focus());
    dlg.addEventListener('click', ev => {
      if (ev.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) dlg.close();
    });
  }

  // ---- Photography notes toggle -----------------------------------------------------------
  const notes = $('.notes-toggle');
  if (notes) {
    const set = on => { document.body.classList.toggle('show-notes', on); notes.setAttribute('aria-pressed', on); };
    notes.addEventListener('click', () => set(!document.body.classList.contains('show-notes')));
    if (/[?&]notes\b/.test(location.search)) set(true);
  }
})();
