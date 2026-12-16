(() => {
  'use strict';
  window.MT = true; // tells the inline boot script that animations are handled

  const d = document;
  const root = d.documentElement;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const OUT_EASE = 'cubic-bezier(.19,1,.22,1)';
  const raf = requestAnimationFrame;
  let lbOpen = false;
  if (reduce) root.classList.add('no-anim');

  // ---------- visit stats (cookieless, see src/stats.js); skipped for Do Not Track / GPC ----------
  const optOut = navigator.globalPrivacyControl || navigator.doNotTrack === '1';
  const track = (t, item) => {
    if (optOut || !navigator.sendBeacon) return;
    const body = { t, item };
    if (t === 'view') Object.assign(body, { ref: d.referrer, utm: new URLSearchParams(location.search).get('utm_source') });
    try { navigator.sendBeacon('/api/t', JSON.stringify(body)); } catch {}
  };
  track('view');
  d.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const kind = href.startsWith('mailto:') ? 'email' : href.startsWith('tel:') ? 'phone' : /instagram\.com/.test(href) ? 'instagram' : '';
    if (kind) track('contact', kind);
  });
  // A photo counts as viewed once it has stayed open in the lightbox for a moment.
  let seenTimer = 0;
  const seen = tile => {
    clearTimeout(seenTimer);
    if (tile) seenTimer = setTimeout(() => track('photo', tile.dataset.id), 700);
  };

  // ---------- smooth scroll ----------
  const lenis = !reduce && window.Lenis ? new window.Lenis({ autoRaf: true, anchors: true, lerp: 0.12 }) : null;
  const lock = on => {
    if (lenis) on ? lenis.stop() : lenis.start();
    d.body.style.overflow = on ? 'hidden' : '';
  };

  // ---------- instant hero reveal (no blocking splash) ----------
  raf(() => root.classList.add('is-ready'));

  // ---------- nav: solid / hide on scroll down / progress / active section ----------
  const nav = $('#nav'), progress = $('#progress'), burger = $('#burger'), menu = $('#menu');
  let menuOpen = false, lastY = scrollY;
  const updateNav = y => {
    nav.classList.toggle('scrolled', y > 36);
    if (!menuOpen && !lbOpen) {
      if (y > lastY + 5 && y > 300) nav.classList.add('hide');
      else if (y < lastY - 5 || y < 300) nav.classList.remove('hide');
    }
    lastY = y;
    const max = root.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  };

  const setMenu = open => {
    menuOpen = open;
    menu.classList.toggle('open', open);
    root.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) nav.classList.remove('hide');
    lock(open);
  };
  burger.addEventListener('click', () => setMenu(!menuOpen));
  $$('a', menu).forEach(a => a.addEventListener('click', () => menuOpen && setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && menuOpen) { setMenu(false); burger.focus(); } });
  matchMedia('(min-width: 900px)').addEventListener('change', e => e.matches && menuOpen && setMenu(false));

  const navLinks = $$('[data-nav]');
  const sectionIO = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) navLinks.forEach(a => a.classList.toggle('active', a.dataset.nav === e.target.id));
  }, { rootMargin: '-42% 0px -52% 0px' });
  $$('main > section').forEach(s => sectionIO.observe(s));

  // ---------- interactive service booking topic ----------
  const enquiryPill = $('#enquiryPill');
  const enquiryTopic = $('#enquiryTopic');
  const enquiryClear = $('#enquiryClear');
  const contactEmailBtn = $('#contactEmailBtn');
  const contactMailLink = $('#contactMailLink');
  const setEnquiry = topic => {
    if (!enquiryPill || !contactEmailBtn) return;
    const mail = contactEmailBtn.dataset.baseMail || '';
    if (topic) {
      const href = `mailto:${mail}?subject=${encodeURIComponent(`Booking — ${topic}`)}`;
      enquiryTopic.textContent = topic;
      enquiryPill.hidden = false;
      contactEmailBtn.href = href;
      if (contactMailLink) contactMailLink.href = href;
    } else {
      enquiryPill.hidden = true;
      enquiryTopic.textContent = '';
      contactEmailBtn.href = `mailto:${mail}?subject=${encodeURIComponent('Booking enquiry')}`;
      if (contactMailLink) contactMailLink.href = `mailto:${mail}`;
    }
  };
  $$('[data-service]').forEach(link => {
    link.addEventListener('click', () => setEnquiry(link.dataset.service || ''));
  });
  enquiryClear?.addEventListener('click', () => setEnquiry(''));

  // ---------- scroll-linked: subtle parallax + image drift ----------
  const speeds = $$('[data-speed]').map(el => ({ el, k: +el.dataset.speed, top: 0, h: 0, cur: 0 }));
  const drifts = $$('[data-pz]').map(el => ({ el, box: el.parentElement, top: 0, h: 0 }));
  let vh = innerHeight;
  const measure = () => {
    vh = innerHeight;
    const y = scrollY;
    for (const p of speeds) { const r = p.el.getBoundingClientRect(); p.top = r.top + y - p.cur; p.h = r.height; }
    for (const p of drifts) { const r = p.box.getBoundingClientRect(); p.top = r.top + y; p.h = r.height; }
  };
  const parallax = y => {
    if (reduce) return;
    const k = innerWidth < 900 ? 0.45 : 1;
    for (const p of speeds) {
      if (p.top + p.h < y - 200 || p.top > y + vh + 200) continue;
      p.cur = (y + vh / 2 - (p.top + p.h / 2)) * p.k * k;
      p.el.style.transform = `translate3d(0,${p.cur.toFixed(1)}px,0)`;
    }
    for (const p of drifts) {
      const t = (y + vh - p.top) / (vh + p.h);
      if (t < 0 || t > 1) continue;
      p.el.style.transform = `translate3d(0,${((0.5 - t) * 0.14 * p.h).toFixed(1)}px,0)`;
    }
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    raf(() => { ticking = false; const y = scrollY; updateNav(y); parallax(y); });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { measure(); onScroll(); });
  measure();
  onScroll();

  // ---------- reveals ----------
  const countUp = el => {
    const b = $('[data-count]', el);
    if (!b || reduce) return;
    const final = b.textContent;
    const parts = final.split(/(\d+(?:\.\d+)?)/);
    if (parts.length < 2) return;
    b.setAttribute('aria-label', final);
    const t0 = performance.now(), dur = 1050;
    const step = now => {
      const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
      b.textContent = parts.map((p, i) => (i % 2 ? (parseFloat(p) * e).toFixed((p.split('.')[1] || '').length) : p)).join('');
      if (t < 1) raf(step);
      else b.textContent = final;
    };
    raf(step);
  };

  const revealIO = new IntersectionObserver(entries => {
    let k = 0;
    entries
      .filter(e => e.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      .forEach(e => {
        revealIO.unobserve(e.target);
        const el = proxied.get(e.target) || e.target;
        el.style.setProperty('--d', Math.min(k++, 5) * 0.055 + 's');
        el.classList.add('in');
        if (el.classList.contains('stat')) setTimeout(() => countUp(el), 80);
        setTimeout(() => el.style.removeProperty('--d'), 1400);
      });
  }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
  // A clipped-away element may not intersect cleanly, so masks are watched through their parent.
  const proxied = new Map();
  $$('.mask').forEach(el => proxied.set(el.parentElement, el));
  $$('.reveal, .split, .footer-name').concat([...proxied.keys()]).forEach(el => revealIO.observe(el));

  // ---------- gallery: adaptive 3-col editorial masonry + smooth filtering ----------
  const gallery = $('#gallery');
  const tiles = gallery ? $$('.tile', gallery) : [];
  if (gallery) {
    const items = [...gallery.children];
    const chips = $$('.chip');
    let filter = 'all';

    // Pick balanced column count per group so editorial sets never leave awkward trailing gaps.
    const colsFor = (count, W) => {
      if (count <= 1) return 1;
      if (W < 640) return 2;
      if (W < 900) return count === 2 || count === 4 ? 2 : 3;
      if (count === 2 || count === 4) return 2;
      if (count % 3 === 0) return 3;
      if (count >= 8 && count % 4 === 0) return 4;
      return 3;
    };

    const layout = () => {
      const W = gallery.clientWidth;
      if (!W) return;
      gallery.classList.add('masonry');
      const gap = parseFloat(getComputedStyle(gallery).columnGap) || 16;

      // Split visible items into runs delimited by visible dividers.
      const runs = [];
      let curRun = { divider: null, tiles: [] };
      for (const el of items) {
        if (el.classList.contains('hide')) continue;
        if (el.classList.contains('g-divider')) {
          if (curRun.divider || curRun.tiles.length) runs.push(curRun);
          curRun = { divider: el, tiles: [] };
        } else {
          curRun.tiles.push(el);
        }
      }
      if (curRun.divider || curRun.tiles.length) runs.push(curRun);

      let yOffset = 0;
      runs.forEach((run, runIdx) => {
        if (run.divider) {
          const mt = runIdx > 0 ? Math.round(Math.min(58, Math.max(32, W * 0.045))) : 0;
          yOffset += mt;
          run.divider.style.cssText = `--x:0px;--y:${yOffset}px;width:${W}px;margin:0`;
          yOffset += run.divider.offsetHeight + Math.round(gap * 1.15);
        }
        if (!run.tiles.length) return;
        const cols = colsFor(run.tiles.length, W);
        const colW = cols === 1 ? Math.min(W, 480) : (W - gap * (cols - 1)) / cols;
        const startX = cols === 1 ? (W - colW) / 2 : 0;
        const heights = Array(cols).fill(yOffset);
        for (const el of run.tiles) {
          const img = $('img', el);
          const ar = Math.min(2, Math.max(0.5, img.getAttribute('width') / img.getAttribute('height') || 0.667));
          const c = heights.indexOf(Math.min(...heights));
          const h = colW / ar;
          el.style.setProperty('--x', startX + c * (colW + gap) + 'px');
          el.style.setProperty('--y', heights[c] + 'px');
          el.style.width = colW + 'px';
          el.style.height = h + 'px';
          if (!el.classList.contains('in')) el.style.setProperty('--d', c * 0.055 + 's');
          heights[c] += h + gap;
        }
        yOffset = Math.max(...heights);
      });
      gallery.style.height = Math.max(0, yOffset - gap) + 'px';
    };

    const still = fn => {
      gallery.classList.add('still');
      fn();
      gallery.offsetHeight; // commit positions before transitions resume
      raf(() => gallery.classList.remove('still'));
    };

    const applyFilter = f => {
      if (f === filter) return;
      filter = f;
      chips.forEach(c => {
        const on = c.dataset.filter === f;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', on);
      });
      const wanted = el => (el.classList.contains('g-divider') ? f === 'all' : f === 'all' || el.dataset.cat === f);
      const leaving = items.filter(el => !el.classList.contains('hide') && !wanted(el));
      const entering = items.filter(el => el.classList.contains('hide') && wanted(el));
      leaving.forEach(el => el.classList.add('out'));
      setTimeout(() => {
        leaving.forEach(el => el.classList.add('hide'));
        entering.forEach(el => { el.classList.remove('hide'); el.classList.add('out', 'in'); el.style.transition = 'none'; });
        layout();
        gallery.offsetHeight;
        entering.forEach((el, k) => { el.style.transition = ''; el.style.transitionDelay = Math.min(k, 8) * 0.03 + 's'; });
        raf(() => entering.forEach(el => el.classList.remove('out')));
        leaving.forEach(el => el.classList.remove('out'));
        setTimeout(() => { entering.forEach(el => (el.style.transitionDelay = '')); measure(); }, 800);
      }, reduce || !leaving.length ? 0 : 220);
    };
    chips.forEach(c => c.addEventListener('click', () => applyFilter(c.dataset.filter)));

    let lastW = 0;
    new ResizeObserver(() => {
      if (gallery.clientWidth === lastW) return;
      lastW = gallery.clientWidth;
      still(layout);
      measure();
    }).observe(gallery);
    still(layout);

    const tileIO = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); tileIO.unobserve(e.target); }
    }, { threshold: 0.01, rootMargin: '140px 0px' });
    tiles.forEach(t => tileIO.observe(t));
  }

  // ---------- lightbox: fast zoom-out + description + thumbnail strip ----------
  const lb = $('#lightbox'), lbImg = $('#lbImg'), lbBg = $('.lb-bg', lb);
  const lbIdx = $('#lbIdx'), lbTotal = $('#lbTotal'), lbCap = $('#lbCap');
  const lbDesc = $('#lbDesc'), lbThumbs = $('#lbThumbs');
  let list = [], cur = 0, rect = null, lastFocus = null, thumbBtns = [];

  const arOf = tile => { const i = $('img', tile); return i.getAttribute('width') / i.getAttribute('height') || 0.667; };
  const fit = ar => {
    const vw = innerWidth, vhh = innerHeight, small = vw < 900;
    const top = small ? 68 : 78;
    const bottom = small ? 104 : 118;
    const side = small ? 14 : Math.max(100, vw * 0.085);
    const mw = Math.max(120, vw - side * 2);
    const mh = Math.max(120, vhh - top - bottom);
    let w = mw, h = w / ar;
    if (h > mh) { h = mh; w = h * ar; }
    return { x: (vw - w) / 2, y: top + (mh - h) / 2, w, h };
  };
  const T = (r, dx = 0, dy = 0, s = 1) => `translate(${r.x + dx}px,${r.y + dy}px) scale(${s})`;
  const fromTile = (tile, r) => {
    const b = $('.tile-in', tile).getBoundingClientRect();
    return `translate(${b.left}px,${b.top}px) scale(${b.width / r.w},${b.height / r.h})`;
  };
  const place = r => {
    rect = r;
    lbImg.style.width = r.w + 'px';
    lbImg.style.height = r.h + 'px';
    lbImg.style.transform = T(r);
  };
  const lift = tile => tiles.forEach(t => (t.style.opacity = t === tile ? '0' : ''));
  const decoded = src => { const i = new Image(); i.src = src; return i.decode().then(() => i, () => i); };

  const loadFull = tile => {
    decoded(tile.dataset.full).then(() => { if (lbOpen && list[cur] === tile) lbImg.src = tile.dataset.full; });
    [1, -1].forEach(k => { const n = list[(cur + k + list.length) % list.length]; if (n) new Image().src = n.dataset.full; });
  };

  const buildThumbs = () => {
    if (!lbThumbs) return;
    lbThumbs.replaceChildren();
    thumbBtns = list.map((tile, idx) => {
      const btn = d.createElement('button');
      btn.type = 'button';
      btn.className = 'lb-thumb';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-label', `Photo ${idx + 1} of ${list.length}`);
      const img = d.createElement('img');
      img.src = tile.dataset.thumb || $('img', tile).src;
      img.alt = '';
      img.loading = 'lazy';
      btn.append(img);
      btn.addEventListener('click', () => jumpTo(idx));
      lbThumbs.append(btn);
      return btn;
    });
  };

  const updateUI = () => {
    const t = list[cur];
    lbIdx.textContent = String(cur + 1).padStart(2, '0');
    lbTotal.textContent = String(list.length).padStart(2, '0');
    lbCap.textContent = t.dataset.label || '';
    lbImg.alt = t.dataset.alt || '';
    if (lbDesc) lbDesc.textContent = t.dataset.alt || '';
    thumbBtns.forEach((btn, idx) => {
      const on = idx === cur;
      btn.classList.toggle('is-current', on);
      btn.setAttribute('aria-selected', String(on));
      if (on) btn.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    });
  };

  const openLb = tile => {
    if (lbOpen) return;
    list = tiles.filter(t => !t.classList.contains('hide'));
    cur = list.indexOf(tile);
    lastFocus = d.activeElement;
    lbOpen = true;
    lb.hidden = false;
    lock(true);
    buildThumbs();
    const thumb = $('img', tile);
    lbImg.src = thumb.currentSrc || thumb.src;
    place(fit(arOf(tile)));
    updateUI();
    lift(tile);
    if (!reduce) lbImg.animate([{ transform: fromTile(tile, rect) }, { transform: T(rect) }], { duration: 380, easing: OUT_EASE });
    raf(() => lb.classList.add('open'));
    loadFull(tile);
    seen(tile);
    lb.focus({ preventScroll: true });
  };

  const closeLb = () => {
    if (!lbOpen) return;
    lbOpen = false;
    slide?.cancel();
    seen(null);
    const tile = list[cur];
    const b = tile.getBoundingClientRect();
    const onScreen = b.bottom > 0 && b.top < innerHeight;
    lb.classList.remove('open');
    lbBg.style.opacity = '';
    const anim = reduce
      ? null
      : onScreen
        ? lbImg.animate([{ transform: lbImg.style.transform }, { transform: fromTile(tile, rect) }], { duration: 300, easing: OUT_EASE, fill: 'forwards' })
        : lbImg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
    const done = () => {
      lb.hidden = true;
      anim?.cancel();
      lbImg.removeAttribute('src');
      lift(null);
    };
    anim ? (anim.onfinish = done) : done();
    lock(false);
    lastFocus?.focus({ preventScroll: true });
  };

  let navId = 0, slide = null;
  const switchTo = (nextIdx, dir) => {
    if (!lbOpen || list.length < 2) return;
    const id = ++navId;
    cur = (nextIdx + list.length) % list.length;
    const tile = list[cur];
    const thumb = $('img', tile);
    const src = thumb.currentSrc || thumb.src;
    updateUI();
    lift(tile);
    seen(tile);
    decoded(src).then(() => {
      if (id !== navId || !lbOpen) return;
      slide?.cancel();
      lbImg.src = src;
      place(fit(arOf(tile)));
      loadFull(tile);
      slide = reduce ? null : lbImg.animate(
        [{ transform: T(rect, dir * 36, 0, 0.985), opacity: 0 }, { transform: T(rect), opacity: 1 }],
        { duration: 240, easing: OUT_EASE },
      );
    });
  };
  const go = dir => switchTo(cur + dir, dir);
  const jumpTo = idx => { if (idx !== cur) switchTo(idx, idx > cur ? 1 : -1); };

  if (lb) {
    tiles.forEach(t => t.addEventListener('click', () => openLb(t)));
    $('#lbClose').addEventListener('click', closeLb);
    $('#lbPrev').addEventListener('click', () => go(-1));
    $('#lbNext').addEventListener('click', () => go(1));
    lbBg.addEventListener('click', closeLb);
    addEventListener('keydown', e => {
      if (!lbOpen) return;
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'Tab') {
        const f = $$('button:not([hidden])', lb);
        const i = f.indexOf(d.activeElement);
        if (i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); return; }
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    addEventListener('resize', () => { if (lbOpen) place(fit(arOf(list[cur]))); });

    // drag / swipe: sideways = next/previous, down = close
    let drag = null;
    lbImg.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      slide?.cancel();
      drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, axis: null };
      try { lbImg.setPointerCapture(e.pointerId); } catch {}
      lbImg.classList.add('dragging');
    });
    lbImg.addEventListener('pointermove', e => {
      if (!drag) return;
      drag.dx = e.clientX - drag.x;
      drag.dy = e.clientY - drag.y;
      if (!drag.axis && Math.hypot(drag.dx, drag.dy) > 8) drag.axis = Math.abs(drag.dx) > Math.abs(drag.dy) ? 'x' : 'y';
      if (drag.axis === 'x') lbImg.style.transform = T(rect, drag.dx);
      if (drag.axis === 'y') {
        const dy = Math.max(0, drag.dy);
        lbImg.style.transform = T(rect, 0, dy, 1 - Math.min(dy / innerHeight, 0.22));
        lbBg.style.opacity = String(1 - Math.min(dy / 460, 0.7));
      }
    });
    const endDrag = () => {
      if (!drag) return;
      const { dx, dy, axis } = drag;
      drag = null;
      lbImg.classList.remove('dragging');
      if (axis === 'x' && Math.abs(dx) > 60) return go(dx < 0 ? 1 : -1);
      if (axis === 'y' && dy > 100) return closeLb();
      if (axis) {
        lbBg.style.opacity = '';
        const from = lbImg.style.transform;
        lbImg.style.transform = T(rect);
        if (!reduce) lbImg.animate([{ transform: from }, { transform: T(rect) }], { duration: 320, easing: OUT_EASE });
      }
    };
    lbImg.addEventListener('pointerup', endDrag);
    lbImg.addEventListener('pointercancel', endDrag);
  }

  // ---------- magnetic buttons, subtle hover light (mouse only) ----------
  if (fine && !reduce) {
    $$('[data-magnetic]').forEach(el => {
      const k = el.classList.contains('logo') ? 0.3 : 0.18;
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.transition = 'transform .28s cubic-bezier(.19,1,.22,1)';
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * k}px,${(e.clientY - r.top - r.height / 2) * k}px)`;
      });
      el.addEventListener('pointerleave', () => {
        el.style.transition = 'transform .6s cubic-bezier(.19,1,.22,1)';
        el.style.transform = '';
      });
    });

    const hero = $('.hero');
    if (hero) {
      let tx = 0, ty = 0, cx = 0, cy = 0, run = false;
      const tilt = () => {
        cx += (tx - cx) * 0.08;
        cy += (ty - cy) * 0.08;
        hero.style.setProperty('--mx', cx.toFixed(4));
        hero.style.setProperty('--my', cy.toFixed(4));
        run = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001;
        if (run) raf(tilt);
      };
      hero.addEventListener('pointermove', e => {
        tx = e.clientX / innerWidth - 0.5;
        ty = e.clientY / innerHeight - 0.5;
        if (!run) { run = true; raf(tilt); }
      });
      hero.addEventListener('pointerleave', () => { tx = ty = 0; if (!run) { run = true; raf(tilt); } });
    }

    const contact = $('.contact');
    contact?.addEventListener('pointermove', e => {
      const r = contact.getBoundingClientRect();
      contact.style.setProperty('--gx', e.clientX - r.left + 'px');
      contact.style.setProperty('--gy', e.clientY - r.top + 'px');
    });
  }

  // ---------- footer name fills the width ----------
  const footName = $('.footer-name');
  const fitName = () => {
    if (!footName) return;
    const span = footName.firstElementChild;
    footName.style.fontSize = '';
    const w = span.getBoundingClientRect().width;
    if (w) footName.style.fontSize = (parseFloat(getComputedStyle(footName).fontSize) * footName.clientWidth) / w + 'px';
  };

  // ---------- comp card PDF ----------
  const ccData = $('#compcard-data');
  if (ccData) {
    let pdf = null;
    $$('[data-compcard]').forEach(btn => {
      btn.hidden = false;
      btn.addEventListener('click', async () => {
        if (btn.getAttribute('aria-busy') === 'true') return;
        const small = $('small', btn);
        btn.setAttribute('aria-busy', 'true');
        if (small) small.textContent = '…';
        track('compcard');
        try {
          const data = JSON.parse(ccData.textContent);
          const { buildCompCard, saveBlob } = await import('/compcard.js');
          pdf ||= await buildCompCard(data);
          saveBlob(pdf, `${data.name.replace(/[^\w]+/g, '-')}-comp-card.pdf`);
          if (small) small.textContent = 'PDF';
        } catch (err) {
          console.error(err);
          if (small) small.textContent = 'Retry';
        } finally {
          btn.removeAttribute('aria-busy');
        }
      });
    });
  }

  // ---------- once fonts are in, sizes are final ----------
  const settle = () => { fitName(); measure(); onScroll(); };
  (d.fonts?.ready || Promise.resolve()).then(settle);
  addEventListener('load', settle);
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(fitName, 120); });
})();
