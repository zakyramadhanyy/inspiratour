// Shared behaviour for every page. Each block runs only when its markup is on the page.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  /* Home: boarding intro. The CSS runs and hides it on its own; this sizes the zoom,
     lets visitors skip, and removes it afterwards. */
  const board = $('[data-board]');
  const root = document.documentElement;
  if (board && root.classList.contains('boarding')) {
    // Smallest scale at which the window shape covers the viewport corners, plus a margin.
    const win = $('.board__win', board);
    const w = win.offsetWidth / 2;
    const h = win.offsetHeight / 2;
    const rx = w * 0.92; // --win radius is 46% / 33% of the full box
    const ry = h * 0.66;
    const covers = (s) => {
      const x = innerWidth / 2 / s - (w - rx);
      const y = innerHeight / 2 / s - (h - ry);
      return x <= 0 || y <= 0 || (x / rx) ** 2 + (y / ry) ** 2 <= 1;
    };
    let zoom = 1;
    while (!covers(zoom) && zoom < 40) zoom += 0.1;
    board.style.setProperty('--zoom', (zoom * 1.08).toFixed(2));

    const skipEvents = ['wheel', 'touchmove', 'keydown'];
    const end = () => {
      root.classList.remove('boarding');
      board.remove();
      skipEvents.forEach((ev) => removeEventListener(ev, onInput));
    };
    const onInput = (e) => { if (e.type !== 'keydown' || e.key === 'Escape') end(); };
    skipEvents.forEach((ev) => addEventListener(ev, onInput, { passive: true }));
    $('[data-board-skip]', board).addEventListener('click', end);
    board.addEventListener('animationend', (e) => { if (e.target === board) end(); });
  }

  /* Navigation */
  const toggles = $$('.nav__t');
  const closeSubs = (but) => toggles.forEach((t) => t !== but && t.setAttribute('aria-expanded', 'false'));
  toggles.forEach((t) => {
    const item = t.parentElement;
    t.addEventListener('click', () => { closeSubs(t); t.setAttribute('aria-expanded', String(t.getAttribute('aria-expanded') !== 'true')); });
    item.addEventListener('focusout', (e) => { if (!item.contains(e.relatedTarget)) t.setAttribute('aria-expanded', 'false'); });
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && t.getAttribute('aria-expanded') === 'true') { t.setAttribute('aria-expanded', 'false'); t.focus(); }
    });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.has-sub')) closeSubs(); });

  const menu = $('#menu');
  const opener = $('[data-menu-open]');
  if (menu && opener) {
    opener.addEventListener('click', () => { menu.showModal(); opener.setAttribute('aria-expanded', 'true'); });
    $('[data-menu-close]').addEventListener('click', () => menu.close());
    menu.addEventListener('click', (e) => { if (e.target.closest('a[href]')) menu.close(); });
    menu.addEventListener('close', () => opener.setAttribute('aria-expanded', 'false'));
    matchMedia('(min-width: 1080px)').addEventListener('change', (e) => { if (e.matches && menu.open) menu.close(); });
  }

  /* Scroll progress as a flight route in the nav bar; the plane turns round when you scroll back up. */
  const bar = $('.bar');
  if (bar) {
    const route = document.createElement('span');
    route.className = 'route';
    route.setAttribute('aria-hidden', 'true');
    route.innerHTML = '<span class="route__done"></span><svg class="route__plane" viewBox="0 0 24 24"><path d="M22 12c0-.9-.7-1.4-1.6-1.4H15L10.2 3H8l2.6 7.6H5.4L3.6 8H2l1.1 4L2 16h1.6l1.8-2.6h5.2L8 21h2.2l4.8-7.6h5.4c.9 0 1.6-.5 1.6-1.4z"/></svg>';
    bar.append(route);
    const plane = $('.route__plane', route);
    let last = scrollY;
    let queued = false;
    const draw = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      route.style.setProperty('--p', p.toFixed(4));
      plane.style.translate = `${(p * route.clientWidth).toFixed(1)}px 0`;
      if (Math.abs(scrollY - last) > 4) {
        route.classList.toggle('is-back', scrollY < last);
        last = scrollY;
      }
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(draw); } }, { passive: true });
    addEventListener('resize', draw);
    draw();
  }

  /* Destination cards get a pin. Pins and the boarding-pass stamp land when their block scrolls into view. */
  const pinSvg = '<svg viewBox="0 0 26 34"><path d="M13 1C6.4 1 1 6.2 1 12.6 1 21.3 13 33 13 33s12-11.7 12-20.4C25 6.2 19.6 1 13 1z" style="fill:var(--green);stroke:var(--green-deep)" stroke-width="1.5"/><circle cx="13" cy="12.5" r="4.5" style="fill:var(--white)"/></svg>';
  $$('.places__row, .dests').forEach((row) => {
    row.setAttribute('data-reveal', '');
    $$('.ring', row).forEach((ring, i) => {
      const pin = document.createElement('span');
      pin.className = 'pin';
      pin.setAttribute('aria-hidden', 'true');
      pin.style.setProperty('--i', i);
      pin.innerHTML = pinSvg;
      ring.prepend(pin);
    });
  });
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    seen.unobserve(e.target);
  }), { threshold: 0.25 });
  $$('[data-reveal]').forEach((el) => seen.observe(el));

  /* Home: paper plane trail. Drawn in full by default; the motion block below flies it once. */
  let flyTrail = null;
  const trail = $('[data-trail]');
  if (trail) {
    const line = $('.trail__line', trail);
    const mask = $('.trail__draw', trail);
    const paper = $('.trail__plane', trail);
    const len = line.getTotalLength();
    mask.style.strokeDasharray = len;
    flyTrail = (t) => {
      const d = len * t;
      const a = line.getPointAtLength(Math.max(0, d - 1));
      const b = line.getPointAtLength(Math.min(len, d + 1));
      const at = line.getPointAtLength(d);
      paper.setAttribute('transform', `translate(${at.x} ${at.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`);
      mask.style.strokeDashoffset = len * (1 - t);
    };
    flyTrail(1);
    paper.style.visibility = 'visible';
  }

  /* Home: activities list drives the sticky photo */
  const acts = $$('.act');
  const frames = $$('[data-acts-frame] img');
  if (acts.length && frames.length) {
    const setAct = (i) => {
      acts.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      frames.forEach((f, k) => f.classList.toggle('is-on', k === i));
    };
    let spinning = false;
    let held = false; // after a pick, scrolling the pick into view must not move the highlight
    const release = () => { held = false; };
    const mid = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !spinning && !held) setAct(acts.indexOf(e.target)); }), { rootMargin: '-48% 0px -48% 0px' });
    acts.forEach((a, i) => {
      mid.observe(a);
      ['pointerenter', 'focus'].forEach((ev) => a.addEventListener(ev, () => { if (!spinning && !held) setAct(i); }));
      a.addEventListener('click', () => { if (!spinning) { held = false; setAct(i); } });
    });

    /* Captain's pick: spin once round the list, slow down, land on a random activity and stamp it. */
    const pick = $('[data-pick]');
    if (pick) {
      const section = pick.closest('.acts');
      const out = $('[data-pick-out]');
      const stamp = $('[data-pick-stamp]');
      const frame = $('[data-acts-frame]');
      const wide = matchMedia('(min-width: 901px)');
      let last = -1;
      pick.hidden = false;
      const land = (i) => {
        spinning = false;
        held = true;
        ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => addEventListener(ev, release, { once: true, passive: true }));
        setAct(i);
        const name = $('b', acts[i]).textContent;
        $('[data-pick-name]', stamp).textContent = name;
        (wide.matches ? frame : acts[i]).append(stamp);
        stamp.hidden = false;
        stamp.classList.remove('is-stamping');
        void stamp.offsetWidth; // restart the stamp animation
        stamp.classList.add('is-stamping');
        out.textContent = `Captain’s pick: ${name}. Excellent choice, if we say so ourselves.`;
        section.classList.replace('is-picking', 'is-picked');
        pick.removeAttribute('aria-disabled');
        const r = acts[i].getBoundingClientRect();
        if (r.top < 100 || r.bottom > innerHeight) acts[i].scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' });
      };
      pick.addEventListener('click', () => {
        if (spinning) return;
        let target;
        do { target = Math.floor(Math.random() * acts.length); } while (target === last);
        last = target;
        stamp.hidden = true;
        out.textContent = '';
        section.classList.remove('is-picked');
        section.classList.add('is-picking');
        if (still.matches) { land(target); return; }
        spinning = true;
        pick.setAttribute('aria-disabled', 'true');
        let at = Math.max(0, acts.findIndex((a) => a.hasAttribute('aria-current')));
        const steps = acts.length + ((target - at + acts.length) % acts.length || acts.length);
        let k = 0;
        const tick = () => {
          k += 1;
          at = (at + 1) % acts.length;
          setAct(at);
          if (k >= steps) { land(target); return; }
          setTimeout(tick, 40 + (k / steps) ** 2 * 230);
        };
        tick();
      });
    }
  }

  /* Home: the mission as a packing list. Ticking items fills the suitcase; a full one says so. */
  const pack = $('[data-pack]');
  if (pack) {
    const boxes = $$('input', pack);
    const bag = $('[data-bag]');
    const count = $('[data-bag-count]');
    const unpack = $('[data-unpack]');
    const done = $('[data-pack-done]');
    bag.hidden = false;
    const update = () => {
      const n = boxes.filter((b) => b.checked).length;
      const full = n === boxes.length;
      bag.style.setProperty('--packed', (n / boxes.length).toFixed(3));
      count.textContent = full ? 'Suitcase full' : `${n} of ${boxes.length} packed`;
      unpack.hidden = n === 0;
      bag.classList.toggle('is-full', full);
      done.hidden = !full;
    };
    boxes.forEach((b) => b.addEventListener('change', update));
    unpack.addEventListener('click', () => {
      boxes.forEach((b) => { b.checked = false; });
      update();
      boxes[0].focus();
    });
    update();
  }

  /* Home: arrivals board. Plain figures without script; with it, each character sits on a tile
     and the digits flip through a few values before settling, once, when the board is in view. */
  const arrivals = $('[data-arrivals]');
  if (arrivals) {
    $$('[data-flap]', arrivals).forEach((dd) => {
      const text = dd.textContent.trim();
      const sr = document.createElement('span');
      sr.className = 'sr';
      sr.textContent = text;
      const row = document.createElement('span');
      row.className = 'flaps';
      row.setAttribute('aria-hidden', 'true');
      [...text].forEach((ch) => {
        const tile = document.createElement('span');
        tile.className = ch === '+' ? 'flap flap--sym' : 'flap';
        tile.dataset.ch = ch;
        tile.innerHTML = '<span class="flap__c"></span>';
        tile.firstChild.textContent = ch;
        row.append(tile);
      });
      dd.replaceChildren(sr, row);
    });
    const digits = $$('.flap', arrivals).filter((t) => /\d/.test(t.dataset.ch));
    if (!still.matches) {
      digits.forEach((t) => { t.firstChild.textContent = '0'; });
      const watch = new IntersectionObserver((es) => {
        if (!es[0].isIntersecting) return;
        watch.disconnect();
        digits.forEach((t, i) => {
          const c = t.firstChild;
          let left = 5 + (i % 4) + Math.floor(Math.random() * 4);
          const flip = () => {
            c.textContent = left > 0 ? String(Math.floor(Math.random() * 10)) : t.dataset.ch;
            c.animate([{ transform: 'perspective(240px) rotateX(-80deg)', opacity: 0.5 }, { transform: 'none', opacity: 1 }], { duration: 90, easing: 'ease-out' });
            if (left-- > 0) setTimeout(flip, 75);
          };
          setTimeout(flip, i * 45);
        });
      }, { threshold: 0.4 });
      watch.observe(arrivals);
    }
  }

  /* Home: Inspira moment seats */
  const seats = $$('.seat');
  seats.forEach((s) => $('button', s).addEventListener('click', () => seats.forEach((o) => {
    const on = o === s;
    o.classList.toggle('is-on', on);
    $('button', o).setAttribute('aria-expanded', String(on));
  })));

  /* Home: gallery viewer with region tabs */
  const view = $('[data-view]');
  if (view) {
    const tabs = $$('[data-gal-tabs] [role="tab"]');
    const shots = (id) => $$(`#${id} [data-trip]`);
    let region = 'asia';
    const stamp = $('[data-view-stamp]');
    const show = (btn) => {
      const [title, ...rest] = btn.getAttribute('aria-label').split(', ');
      if (stamp) {
        const tab = tabs.find((t) => t.getAttribute('aria-controls') === region);
        $('[data-view-region]', stamp).textContent = tab.textContent.replace('Gallery ', '');
        stamp.classList.remove('is-stamping');
        void stamp.offsetWidth; // restart the stamp animation on every pick
        stamp.classList.add('is-stamping');
      }
      shots(region).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      view.src = `assets/img/trips/${btn.dataset.trip}.webp`;
      view.alt = `${title} group, ${rest.join(', ')}`;
      $('[data-view-t]').textContent = title;
      $('[data-view-s]').textContent = rest.join(', ');
    };
    const pick = (id, focus) => {
      region = id;
      tabs.forEach((t) => {
        const on = t.getAttribute('aria-controls') === id;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        $(`#${t.getAttribute('aria-controls')}`).hidden = !on;
        if (on && focus) t.focus();
      });
      show(shots(id)[0]);
    };
    const step = (d) => {
      const list = shots(region);
      const i = list.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
      show(list[(i + d + list.length) % list.length]);
    };
    view.addEventListener('error', () => { $('[data-view-s]').textContent = 'This photo could not be loaded. Check your connection and try again.'; });
    $$('[data-trip]').forEach((b) => b.addEventListener('click', () => show(b)));
    $('[data-view-prev]').addEventListener('click', () => step(-1));
    $('[data-view-next]').addEventListener('click', () => step(1));
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(t.getAttribute('aria-controls')));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        pick(tabs[(i + 1) % tabs.length].getAttribute('aria-controls'), true);
      });
    });
    $$('[data-open-tab]').forEach((a) => a.addEventListener('click', () => pick(a.dataset.openTab)));
  }

  /* Gallery page: lightbox over each region's photos */
  const box = $('#lightbox');
  if (box) {
    const img = $('[data-box-img]', box);
    let list = [];
    let at = 0;
    const show = (i) => {
      at = (i + list.length) % list.length;
      const b = list[at];
      img.src = b.dataset.full;
      img.alt = b.dataset.alt;
      $('[data-box-t]', box).textContent = b.dataset.client;
      $('[data-box-s]', box).textContent = b.dataset.title;
      $('[data-box-n]', box).textContent = `${at + 1} / ${list.length}`;
    };
    img.addEventListener('error', () => { $('[data-box-s]', box).textContent = 'This photo could not be loaded. Check your connection and try again.'; });
    $$('[data-shot]').forEach((b) => b.addEventListener('click', () => {
      list = $$('[data-shot]', b.closest('[data-shots]'));
      show(list.indexOf(b));
      box.showModal();
    }));
    $('[data-box-prev]', box).addEventListener('click', () => show(at - 1));
    $('[data-box-next]', box).addEventListener('click', () => show(at + 1));
    $('[data-box-close]', box).addEventListener('click', () => box.close());
    box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'ArrowRight') show(at + 1);
    });
    box.addEventListener('close', () => { if (list[at]) list[at].focus(); });
  }

  /* Filter chips: testimonials by company, destinations by region */
  $$('[data-filter]').forEach((bar) => {
    const items = $$(`[data-group="${bar.dataset.filter}"] [data-tags]`);
    const status = $(`[data-filter-status="${bar.dataset.filter}"]`);
    const chips = $$('button', bar);
    chips.forEach((chip) => chip.addEventListener('click', () => {
      const key = chip.dataset.key;
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      let shown = 0;
      items.forEach((it) => {
        const on = key === 'all' || it.dataset.tags.split(' ').includes(key);
        it.hidden = !on;
        if (on) shown += 1;
      });
      if (status) status.textContent = `Showing ${shown} of ${items.length}`;
    }));
  });

  /* Inspiration page: a video loads only when asked for */
  const player = $('#player');
  if (player) {
    const frame = $('[data-player-frame]', player);
    const open = (btn) => {
      frame.innerHTML = '';
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${btn.dataset.video}?autoplay=1&rel=0`;
      f.title = btn.dataset.title;
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      frame.append(f);
      $('[data-player-t]', player).textContent = btn.dataset.title;
      $('[data-player-yt]', player).href = `https://youtu.be/${btn.dataset.video}`;
      player.showModal();
    };
    let last = null;
    $$('[data-video]').forEach((b) => b.addEventListener('click', () => { last = b; open(b); }));
    $('[data-player-close]', player).addEventListener('click', () => player.close());
    player.addEventListener('click', (e) => { if (e.target === player) player.close(); });
    player.addEventListener('close', () => { frame.innerHTML = ''; if (last) last.focus(); });
  }

  /* Contact page: validate, then hand the message to the visitor's email app */
  const form = $('[data-contact-form]');
  if (form) {
    const done = $('[data-sent]');
    const fields = $$('input, textarea', form);
    const message = (f) => {
      if (f.validity.valueMissing) return f.dataset.empty;
      if (f.validity.typeMismatch) return 'Please enter an email address like name@company.com.';
      return '';
    };
    const check = (f) => {
      const msg = message(f);
      const out = $(`#${f.id}-err`);
      f.setAttribute('aria-invalid', String(Boolean(msg)));
      if (out) out.textContent = msg;
      return !msg;
    };
    fields.forEach((f) => {
      f.addEventListener('blur', () => { if (f.value || f.getAttribute('aria-invalid') === 'true') check(f); });
      f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); });
    });
    const count = $('[data-count-of="msg"]');
    const msgField = $('#msg');
    if (count && msgField) msgField.addEventListener('input', () => { count.textContent = `${msgField.value.length} / ${msgField.maxLength}`; });
    $$('[data-subject]').forEach((b) => b.addEventListener('click', () => {
      const s = $('#subject');
      s.value = b.dataset.subject;
      check(s);
      s.focus();
    }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const bad = fields.filter((f) => !check(f));
      if (bad.length) { bad[0].focus(); return; }
      const v = (id) => $(`#${id}`).value.trim();
      const subject = v('subject') || 'Question for Inspira Tour';
      const body = [v('msg'), '', `${v('name')}`, v('company'), v('email')].filter((x, i) => x || i === 1).join('\n');
      const href = `mailto:info@inspiratour.co.id?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      $('[data-copy-text]').textContent = `To: info@inspiratour.co.id\nSubject: ${subject}\n\n${body}`;
      $('[data-mail-again]').href = href;
      done.hidden = false;
      done.focus();
      window.location.href = href;
    });
    $('[data-copy]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText($('[data-copy-text]').textContent);
        btn.textContent = 'Copied';
      } catch {
        btn.textContent = 'Select the text above and copy it';
      }
    });
    $('[data-edit]').addEventListener('click', () => { done.hidden = true; $('#name').focus(); });
  }

  /* Motion: GSAP and Lenis, skipped entirely under reduced motion */
  addEventListener('DOMContentLoaded', () => {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined' || still.matches) return;
    gsap.registerPlugin(ScrollTrigger);

    // Wheel smoothing only; touch keeps native scrolling.
    if (typeof Lenis !== 'undefined' && matchMedia('(pointer: fine)').matches) {
      const lenis = new Lenis({ lerp: 0.11, anchors: true });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      $$('dialog').forEach((d) => new MutationObserver(() => (d.open ? lenis.stop() : lenis.start())).observe(d, { attributes: true, attributeFilter: ['open'] }));
    }

    gsap.matchMedia().add('(min-width: 901px)', () => {
      document.documentElement.classList.add('parallax');

      const hero = $('[data-hero]');
      if (hero) {
        gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })
          .to('[data-layer="back"]', { y: () => hero.offsetHeight * 0.22 }, 0)
          .to('[data-layer="title"]', { y: () => hero.offsetHeight * 0.3 }, 0)
          .to('[data-layer="text"]', { y: () => hero.offsetHeight * 0.3 }, 0);
      }

      const photo = $('.open__photo');
      if (photo) {
        gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '[data-open]', start: 'top top', end: 'bottom bottom', scrub: true } })
          .fromTo(photo, { clipPath: 'inset(17% 37.5% 13% 37.5% round 168px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 0.8, ease: 'power1.inOut' }, 0)
          .fromTo($('img', photo), { scale: 1.22 }, { scale: 1.02, duration: 1 }, 0)
          .to('.open__words span:first-child', { x: -60, duration: 0.8 }, 0)
          .to('.open__words span:last-child', { x: 60, duration: 0.8 }, 0);
      }

      // Photos lag behind their frame, so each section edge slides past them.
      $$('.px').forEach((frame) => {
        const p = Number(getComputedStyle(frame).getPropertyValue('--p')) || 12;
        const shift = (p / (100 + 2 * p)) * 100;
        gsap.fromTo($('img', frame), { yPercent: -shift }, { yPercent: shift, ease: 'none', scrollTrigger: { trigger: frame.closest('.vcard, .ready, .band') || frame, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      $$('[data-drift]').forEach((el) => {
        const d = Number(el.dataset.drift);
        gsap.fromTo(el, { y: d }, { y: -d, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      $$('[data-col]').forEach((col) => {
        const d = [40, 130, 0][Number(col.dataset.col)];
        gsap.fromTo(col, { y: d }, { y: -d * 0.4, ease: 'none', scrollTrigger: { trigger: col.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      // Clouds on the first sheet's edge drift apart as the hero scrolls away.
      $$('[data-cloud]').forEach((c) => {
        gsap.fromTo(c, { x: 0 }, { x: Number(c.dataset.cloud), ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'top top', scrub: true } });
      });
      const cards = $$('.vcard');
      cards.slice(0, -1).forEach((card, i) => {
        gsap.to(card, { scale: 0.95 - (1 - i) * 0.02, ease: 'none', scrollTrigger: { trigger: cards[i + 1], start: 'top 85%', end: 'top 20%', scrub: true } });
      });
      return () => document.documentElement.classList.remove('parallax');
    });

    // The shades come down as the flight ends.
    $$('[data-night] .shade').forEach((s, i) => {
      gsap.fromTo(s, { yPercent: -101 }, { yPercent: [-30, -52, -78, -44, -24][i % 5], ease: 'none', scrollTrigger: { trigger: '[data-night]', start: 'top 70%', end: 'top 8%', scrub: true } });
    });

    const splitWords = (el) => {
      const frag = document.createDocumentFragment();
      el.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (!part.trim()) { frag.append(' '); return; }
        const mask = document.createElement('span');
        const word = document.createElement('span');
        mask.className = 'w';
        word.textContent = part;
        mask.append(word);
        frag.append(mask);
      });
      el.replaceChildren(frag);
      return $$('.w > span', el);
    };
    $$('[data-words]').forEach((el) => {
      const words = splitWords(el);
      gsap.set(words, { yPercent: 118 });
      ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => gsap.to(words, { yPercent: 0, duration: 0.6, ease: 'power3.out', stagger: 0.04, clearProps: 'transform' }) });
    });
    $$('[data-stagger]').forEach((list) => {
      gsap.from(list.children, { opacity: 0, y: 24, duration: 0.5, ease: 'power3.out', stagger: 0.05, clearProps: 'opacity,transform', scrollTrigger: { trigger: list, start: 'top 86%', once: true } });
    });
    if (flyTrail) {
      const flight = { t: 0 };
      flyTrail(0);
      ScrollTrigger.create({ trigger: '[data-trail]', start: 'top 85%', once: true, onEnter: () => gsap.to(flight, { t: 1, duration: 1.8, ease: 'power1.inOut', onUpdate: () => flyTrail(flight.t) }) });
    }
    $$('[data-count]').forEach((el) => {
      const n = { v: 0 };
      gsap.to(n, { v: Number(el.dataset.count), duration: 1.1, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(n.v); }, scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });

    addEventListener('load', () => ScrollTrigger.refresh());
  });
})();
