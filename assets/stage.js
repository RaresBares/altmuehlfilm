/* =========================================================
   Altmühlfilm – Bühne
   Verbindet Scrollposition und 3D-Engine:
   [data-stage="camera"]  große Kamerafahrt auf der Startseite
   [data-scene="…"]       kurzes Modell im Kopf der Unterseiten
   Rechnet nur, solange die Bühne sichtbar ist. Ohne WebGL2 und bei
   Fehlern erscheint ein Standbild (data-still); bei „Bewegung
   reduzieren“ wird genau ein Bild gezeichnet.
   ========================================================= */
(function () {
  'use strict';
  const AF = window.AF || {}, calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a, b) => Math.min(b === undefined ? 1 : b, Math.max(a === undefined ? 0 : a, x)), mix = (a, b, t) => a + (b - a) * t, soft = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const isSmall = () => Math.min(window.innerWidth, window.innerHeight) < 700 || !!(navigator.connection && navigator.connection.saveData);
  const order = (E, at) => AF.smooth((E - at) / 0.55);     // Teile starten nacheinander, at = 0 … 0.45

  const still = (sec) => {
    sec.classList.add('no-3d');
    if (sec.dataset.still && !sec.querySelector('.stage-still')) { const i = new Image(); i.className = 'stage-still'; i.alt = ''; i.decoding = 'async'; i.src = sec.dataset.still; sec.querySelector('canvas').after(i); }
  };

  /* Gemeinsamer Ablauf: laden, zeichnen, ziehen, pausieren */
  function run(sec, name, director) {
    const canvas = sec.querySelector('canvas'); let st = null, raf = 0, seen = false, last = 0, slow = 0, frames = 0, busy = false, dead = false;
    const drag = { on: false, x: 0, y: 0, yaw: 0, pitch: 0, vy: 0, id: null };
    const fail = (e) => { dead = true; if (e) console.info('3D-Ansicht nicht verfügbar:', e.message || e); still(sec); };
    async function load() {
      if (busy || dead) return; busy = true;
      try {
        const small = isSmall(); st = new AF.Stage(canvas, AF[name], { small }); await st.init();
        if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('20px "Young Serif"'), document.fonts.load('600 20px "Hanken Grotesk"')]).then(() => { st.reprint(); kick(); }, () => {});
        director.ready(st); sec.classList.add('is-3d'); kick();
      } catch (e) { st = null; fail(e); }
    }
    function frame(now) {
      raf = 0; if (!st || !st.ready || !seen || document.hidden) { last = 0; return; }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      if (last && !calm) { slow = slow * 0.92 + (now - last) * 0.08; if (++frames > 50 && slow > 26 && st.scale > 0.6) { st.scale *= 0.82; frames = 0; slow = 16; } }   // zu langsam? Auflösung senken
      last = now;
      if (!drag.on) { drag.yaw += drag.vy; drag.vy *= 0.92; const k = Math.exp(-dt * 1.1); drag.yaw *= k; drag.pitch *= k; }
      const more = director.draw(st, dt, drag);
      if (!calm && (more || drag.on || Math.abs(drag.yaw) > 0.002)) raf = requestAnimationFrame(frame); else last = 0;
    }
    function kick() { if (!raf && st && seen) raf = requestAnimationFrame(frame); }

    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) kick(); }, { rootMargin: '10% 0px' }).observe(sec);
    new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(load, { timeout: 400 }); } }, { rootMargin: '60% 0px' }).observe(sec);
    if (!calm) window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick); document.addEventListener('visibilitychange', kick);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (st) st.lost = true; st = null; sec.classList.remove('is-3d'); });
    canvas.addEventListener('webglcontextrestored', () => { busy = false; load(); });

    /* Ziehen dreht das Modell. Senkrechtes Wischen bleibt immer Scrollen (touch-action: pan-y). */
    if (!calm) {
      const grab = sec.querySelector('.stage-pin') || sec;
      grab.addEventListener('pointerdown', (e) => { if (!st || e.button || e.target.closest('a,button,summary,input')) return; if (e.pointerType === 'mouse' && e.target.closest('p,h1,h2,h3,li')) return; drag.on = true; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.vy = 0; sec.classList.add('is-grabbing'); kick(); });
      window.addEventListener('pointermove', (e) => { if (!drag.on || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.yaw -= dx * 0.0062; drag.vy = -dx * 0.0022; if (e.pointerType === 'mouse') { drag.pitch = clamp(drag.pitch + dy * 0.004, -0.35, 0.6); } });
      const end = (e) => { if (drag.on && e.pointerId === drag.id) { drag.on = false; sec.classList.remove('is-grabbing'); kick(); } };
      window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    }
    return { kick };
  }

  /* ---------------------------------------------------------
     Startseite: Kamerafahrt in sieben Einstellungen
     e = Explosion je Baugruppe, on = hervorgehobene Baugruppen (leer = alle)
     a/m = Bildausschnitt Desktop/Handy [Mitte x, Mitte y, Breite, Höhe]
     --------------------------------------------------------- */
  const SHOTS = [
    { e: {}, t: [-3, 4.2, 0], yaw: -0.56, pitch: 0.10, r: 25, a: [0.45, -0.03, 0.58, 0.90], m: [0.02, 0.42, 1.12, 0.62], run: 1 },
    { e: { optik: 1, gehaeuse: 1, tuer: 1, werk: 1, film: 1, band: 1, stativ: 1 }, t: [-6, 0, 4], yaw: -0.62, pitch: 0.15, r: 38.5, a: [0.50, 0.02, 0.57, 0.96], m: [0.02, 0.34, 1.16, 0.70] },
    { e: { optik: 1 }, on: ['optik'], t: [-23, 0.5, 0], yaw: -1.02, pitch: 0.13, r: 21, a: [0.40, 0.02, 0.62, 0.78], m: [0, 0.36, 1.04, 0.56] },
    { e: { gehaeuse: 1, tuer: 1 }, on: ['gehaeuse', 'tuer', 'werk', 'band'], t: [3, 0.5, 6], yaw: -0.42, pitch: 0.12, r: 17.5, a: [0.54, 0.02, 0.50, 0.84], m: [0, 0.38, 1.0, 0.54] },
    { e: { film: 1, band: 0.5 }, on: ['film', 'band'], t: [0, 17, 3], yaw: -0.46, pitch: 0.06, r: 16.5, a: [0.37, 0.06, 0.60, 0.80], m: [0, 0.40, 1.0, 0.54] },
    { e: { stativ: 1 }, on: ['stativ'], t: [2, -27, 0], yaw: -0.30, pitch: 0.16, r: 27, a: [0.36, 0.0, 0.62, 0.94], m: [0, 0.38, 1.0, 0.58] },
    { e: {}, t: [-3, -11, 0], yaw: -0.50, pitch: 0.07, r: 35.5, a: [0.34, -0.02, 0.66, 0.96], m: [0.04, 0.33, 1.2, 0.66], run: 1 },
  ];
  function camera(sec) {
    const steps = [...sec.querySelectorAll('.stage-step')], n = steps.length, tc = sec.querySelector('.tc-now'), fill = sec.querySelector('.tc-fill'), dots = [...sec.querySelectorAll('.chapters a')];
    let cur = 0, intro = calm ? 0 : 1, active = -1, mx = 0, my = 0, px = 0, py = 0;
    /* Fortschritt 0 … n−1: Welcher Schritt liegt gerade in der Bildmitte? */
    const progress = () => {
      const mid = window.innerHeight / 2, c = steps.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
      if (c[0] >= mid) return 0; for (let k = 1; k < n; k++) if (c[k] >= mid) return k - 1 + (mid - c[k - 1]) / (c[k] - c[k - 1]); return n - 1;
    };
    /* Handy: Das erste Bild bekommt nur den Platz über der Überschrift */
    const S0 = SHOTS[0], m0 = S0.m; let fitH = 0;
    const fit = () => { const H = window.innerHeight; if (H === fitH || window.innerWidth >= 900) return; fitH = H; const k = Math.min(1, (1 - (steps[0].firstElementChild.offsetHeight + 74) / H) / 0.48); S0.m = [m0[0], 1 - (1 - m0[1]) * k, m0[2], m0[3] * k]; };
    const first = steps[0].firstElementChild, label = (p) => {
      first.style.opacity = clamp(1.15 - p * 3.4).toFixed(3);
      const s = p / (n - 1) * 30; if (tc) tc.textContent = '00:' + String(Math.floor(s)).padStart(2, '0'); if (fill) fill.style.transform = 'scaleX(' + (p / (n - 1)).toFixed(4) + ')';
      const a = Math.min(n - 1, Math.floor(p + (window.innerWidth >= 900 ? 0.5 : 0.64))); if (a !== active) { active = a; steps.forEach((el, k) => el.classList.toggle('is-on', k === a)); dots.forEach((d, k) => { if (k === a) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); }); }
    };
    if (calm) sec.classList.add('is-static'); else { window.addEventListener('scroll', () => label(progress()), { passive: true }); label(0); }
    if (window.matchMedia('(hover: hover)').matches) sec.addEventListener('pointermove', (e) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; ctl.kick(); });
    const ctl = run(sec, 'camera', {
      ready() { cur = calm ? 0 : progress(); if (cur > 0.6) intro = 0; },
      draw(st, dt, drag) {
        const goal = calm ? 0 : progress(), before = cur; cur += (goal - cur) * (1 - Math.exp(-dt * 7)); if (Math.abs(goal - cur) < 0.0006) cur = goal;
        if (intro > 0) intro = Math.max(0, intro - dt / 1.9);
        fit(); px += (mx - px) * (1 - Math.exp(-dt * 4)); py += (my - py) * (1 - Math.exp(-dt * 4));
        const i = Math.min(n - 2, Math.floor(cur)), wide = window.innerWidth >= 900, f = soft(wide ? (cur - i - 0.12) / 0.76 : (cur - i - 0.12) / 0.62), A = SHOTS[i], B = SHOTS[i + 1], ka = wide ? 'a' : 'm';
        const E = (g) => mix(A.e[g] || 0, B.e[g] || 0, f), on = (s, g) => (!s.on || s.on.includes(g) ? 1 : 0), fly = AF.smooth(intro);
        const moving = Math.abs(goal - cur) > 0.001 || intro > 0, runs = mix(A.run || 0, B.run || 0, f) > 0.5;
        st.spin += dt * (runs ? 1.15 : 0.12) * (calm ? 0 : 1) + (cur - before) * 2.4;
        const view = { t: A.t.map((x, k) => mix(x, B.t[k], f)), yaw: mix(A.yaw, B.yaw, f) + drag.yaw + px * 0.14 + fly * 0.9, pitch: clamp(mix(A.pitch, B.pitch, f) + drag.pitch + py * 0.06 + fly * 0.12, -0.12, 0.9), r: mix(A.r, B.r, f) * (1 + fly * 0.35), area: A[ka].map((x, k) => mix(x, B[ka][k], f)) };
        st.render(view, { open: (p) => Math.max(order(E(p.tag || p.group), p.at), order(intro, p.at * 0.8)), light: (p) => mix(on(A, p.tag || p.group), on(B, p.tag || p.group), f), floor: 1 });
        return moving || (runs || !st.small) || Math.abs(mx - px) + Math.abs(my - py) > 0.004;
      },
    });
    if (dots.length) dots.forEach((d, k) => d.addEventListener('click', (e) => { e.preventDefault(); const r = steps[k].getBoundingClientRect(); window.scrollTo({ top: window.scrollY + r.top + r.height / 2 - window.innerHeight / 2, behavior: calm ? 'auto' : 'smooth' }); }));
  }

  /* ---------------------------------------------------------
     Unterseiten: Modell setzt sich beim Scrollen zusammen
     --------------------------------------------------------- */
  function scene(sec) {
    const name = sec.dataset.scene, pin = sec.querySelector('.stage-pin'); let cur = 0, act = calm ? 1 : 0, intro = calm ? 0 : 1; if (calm) sec.classList.add('is-static');
    const progress = () => { const span = sec.offsetHeight - pin.offsetHeight; return calm || span < 40 ? 1 : clamp((window.scrollY - (sec.getBoundingClientRect().top + window.scrollY) + 0) / span); };
    const box = sec.querySelector('.scene-area');
    run(sec, name, {
      ready() { cur = progress(); },
      draw(st, dt, drag) {
        const goal = progress(); cur += (goal - cur) * (1 - Math.exp(-dt * 7)); if (Math.abs(goal - cur) < 0.0006) cur = goal; if (calm) cur = 1; intro = Math.max(0, intro - dt / 1.4);
        const E = clamp(1 - soft(cur / 0.82)) * 0.78 + AF.smooth(intro) * 0.22, want = cur > 0.8 ? 1 : 0; act = calm ? 1 : act + (want - act) * (1 - Math.exp(-dt * 6)); st.act = act; if (!calm) st.spin += dt * mix(0.25, 1, 1 - E);
        const v = st.model.view, k = soft(E), c = st.canvas.getBoundingClientRect(), b = box.getBoundingClientRect();
        const area = [((b.left + b.right) / 2 - c.left) / c.width * 2 - 1, 1 - ((b.top + b.bottom) / 2 - c.top) / c.height * 2, b.width / c.width, b.height / c.height];
        st.render({ t: v.t, yaw: mix(v.yaw, v.yaw0, k) + drag.yaw, pitch: mix(v.pitch, v.pitch0, k) + drag.pitch, r: mix(v.r, v.r0, k) * 0.97, area }, { open: (p) => order(E, p.at) });
        return Math.abs(goal - cur) > 0.001 || intro > 0 || Math.abs(want - act) > 0.004 || !st.small || cur > 0.75;
      },
    });
  }

  document.querySelectorAll('[data-stage="camera"], [data-scene]').forEach((sec) => {
    try { if (!AF.Stage || !('IntersectionObserver' in window)) return still(sec); if (sec.dataset.stage) camera(sec); else scene(sec); } catch (e) { console.info('Bühne:', e.message); still(sec); }
  });
})();
