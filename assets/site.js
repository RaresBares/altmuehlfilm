/* =========================================================
   Altmühlfilm – Navigation und Scroll-Effekte
   Alles ist Zugabe: Ohne JavaScript bleibt jede Seite vollständig
   lesbar. Bei „Bewegung reduzieren“ entfallen die Effekte.
   ========================================================= */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (x) => Math.min(1, Math.max(0, x)), soft = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, out = (t) => 1 - Math.pow(1 - clamp(t), 3);

  /* ---------- Alte Sprungmarken der früheren Einzelseite ---------- */
  const moved = { '#leistungen': 'leistungen.html', '#erklaert': 'website-hosting.html#erklaert' };
  const home = document.body.dataset.page === 'start';
  if (home && moved[location.hash]) { location.replace(moved[location.hash]); return; }

  /* ---------- Navigation ---------- */
  const header = $('.site-header'), nav = $('.nav'), burger = $('.burger'), sub = $('.has-sub'), subBtn = sub && $('button', sub), small = window.matchMedia('(max-width: 980px)');
  const openSub = (on) => { if (!sub) return; sub.classList.toggle('open', on); subBtn.setAttribute('aria-expanded', on); };
  const openMenu = (on, focus) => {
    if (!burger) return; header.classList.toggle('menu-open', on); document.documentElement.classList.toggle('locked', on); burger.setAttribute('aria-expanded', on); burger.setAttribute('aria-label', on ? 'Menü schließen' : 'Menü öffnen');
    $$('main, footer').forEach((el) => { el.inert = on; }); if (on) { const a = $('a, button', nav); setTimeout(() => a && a.focus({ preventScroll: true }), 60); } else { openSub(false); if (focus) burger.focus(); }
  };
  if (burger) {
    burger.addEventListener('click', () => openMenu(burger.getAttribute('aria-expanded') !== 'true', true));
    nav.addEventListener('click', (e) => { if (e.target.closest('a') && small.matches) openMenu(false); });
    small.addEventListener('change', () => openMenu(false));
    header.addEventListener('keydown', (e) => {                           // Fokus bleibt im geöffneten Menü
      if (e.key !== 'Tab' || !header.classList.contains('menu-open')) return;
      const f = $$('a[href], button', header).filter((x) => x.offsetParent && getComputedStyle(x).visibility !== 'hidden'), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
  }
  if (sub) {
    subBtn.addEventListener('click', () => openSub(!sub.classList.contains('open')));
    if (hover) { let t; sub.addEventListener('pointerenter', () => { clearTimeout(t); if (!small.matches) openSub(true); }); sub.addEventListener('pointerleave', () => { if (!small.matches) t = setTimeout(() => openSub(false), 180); }); subBtn.addEventListener('pointerdown', (e) => { if (!small.matches && e.pointerType === 'mouse') { e.preventDefault(); } }); subBtn.addEventListener('click', (e) => { if (!small.matches && e.detail) openSub(true); }); }
    sub.addEventListener('focusout', (e) => { if (!small.matches && !sub.contains(e.relatedTarget)) openSub(false); });
    document.addEventListener('click', (e) => { if (!small.matches && !sub.contains(e.target)) openSub(false); });
  }
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (header.classList.contains('menu-open')) openMenu(false, true); else if (sub && sub.classList.contains('open')) { openSub(false); subBtn.focus(); } });

  /* ---------- Ein gemeinsamer Takt für alles, was am Scrollen hängt ---------- */
  const jobs = []; let queued = false, vh = window.innerHeight;
  const tick = () => { queued = false; const y = window.scrollY; jobs.forEach((j) => j(y, vh)); };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
  window.addEventListener('scroll', ask, { passive: true }); window.addEventListener('resize', () => { vh = window.innerHeight; ask(); }); window.addEventListener('load', ask);
  const near = (r) => r.bottom > -vh * 0.3 && r.top < vh * 1.3;

  const darks = $$('[data-dark]');
  jobs.push((y) => { const h = 36; header.classList.toggle('on-dark', darks.some((d) => { const r = d.getBoundingClientRect(); return r.top <= h && r.bottom > h; })); header.classList.toggle('at-top', y < 30); });

  /* ---------- Einblenden ---------- */
  $$('[data-words]').forEach((el) => {                                    // Überschriften wortweise aufdecken, Text bleibt für Screenreader ganz
    if (calm) return; let k = 0;
    const walk = (n) => { [...n.childNodes].forEach((c) => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) { f.append(' '); return; } const a = document.createElement('span'), b = document.createElement('span'); a.className = 'w'; b.textContent = w; b.style.setProperty('--k', k++); a.append(b); f.append(a); }); c.replaceWith(f); } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c); }); };
    walk(el);
  });
  const count = (el) => {                                                 // Zahlen zählen hoch; Endwert steht schon im HTML
    const nodes = $$('[data-to]', el).concat(el.dataset.to ? [el] : []); if (calm || !nodes.length) return; const t0 = performance.now();
    const run = (now) => { const t = clamp((now - t0) / 1500), e = 1 - Math.pow(1 - t, 4); nodes.forEach((n) => { const v = +n.dataset.to, d = +(n.dataset.dec || 0), s = +(n.dataset.from || 0); n.textContent = (s + (v - s) * e).toFixed(d).replace('.', ','); }); if (t < 1) requestAnimationFrame(run); }; requestAnimationFrame(run);
  };
  $$('[data-group]').forEach((g) => [...g.children].forEach((c, k) => { c.dataset.rise = ''; c.style.setProperty('--n', k % 6); }));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; io.unobserve(e.target); e.target.classList.add('in'); if (e.target.hasAttribute('data-count')) count(e.target); }), { rootMargin: '0px 0px -12% 0px', threshold: 0.05 });
  $$('[data-rise], [data-words], [data-count], [data-in], .draw').forEach((el) => io.observe(el));

  /* ---------- Karten fügen sich beim Scrollen zusammen ---------- */
  if (!calm) $$('[data-join]').forEach((g) => {
    const kids = [...g.children], place = () => { const w = g.clientWidth / 2; kids.forEach((c) => { const d = (c.offsetLeft - g.offsetLeft + c.offsetWidth / 2 - w) / (w || 1), lone = g.clientWidth < 620; c.style.setProperty('--jx', (lone ? 0 : d * 130) + 'px'); c.style.setProperty('--jy', (70 + Math.abs(d) * 60) + 'px'); c.style.setProperty('--jr', (lone ? 0 : d * -34) + 'deg'); }); };
    place(); window.addEventListener('resize', place);
    jobs.push(() => { const G = g.getBoundingClientRect(); if (!near(G)) return; kids.forEach((c, k) => { const top = G.top + c.offsetTop - g.offsetTop; const a = out((vh * 1.02 - top) / (vh * 0.42)); if (c._a !== a) { c._a = a; c.style.setProperty('--a', a.toFixed(3)); } }); });
  });

  /* ---------- Kartenstapel ---------- */
  const panels = $$('.panel');
  if (panels.length) {
    const stackScale = window.matchMedia('(min-width: 860px) and (hover: hover) and (pointer: fine)');
    const fit = () => {                                                 // Stapel nur, wenn alle Karten samt Sticky-Abstand hineinpassen
      panels.forEach((p) => p.classList.add('fits'));
      const ok = !calm && panels.every((p) => p.offsetHeight + (parseFloat(getComputedStyle(p).top) || 0) <= vh - 8);
      panels.forEach((p) => { p.classList.toggle('fits', ok); if (!ok || !stackScale.matches) p.style.removeProperty('--s'); });
    };
    fit(); window.addEventListener('resize', fit); window.addEventListener('load', fit);
    if (!calm) jobs.push(() => {
      if (!stackScale.matches) { panels.forEach((p) => p.style.removeProperty('--s')); return; }
      panels.forEach((p, k) => { const n = panels[k + 1]; if (!n || !p.classList.contains('fits')) return; const r = n.getBoundingClientRect(), s = 1 - 0.06 * soft(1 - (r.top - 90) / (vh * 0.75)); p.style.setProperty('--s', s.toFixed(4)); });
    });
  }

  /* ---------- Website setzt sich zusammen ---------- */
  const build = $('.build');
  if (build) {
    const li = $$('.build-steps li', build), slots = $$('.slot', build), pcs = slots.map((s) => $('.pc', s)), frame = $('.site-frame', build), stamp = $('.stamp', build);
    if (calm) { build.classList.add('is-static'); li.forEach((l) => l.classList.add('is-on')); }
    else {
      const from = pcs.map((_, k) => { const a = k * 2.4 + 0.6, d = 55 + (k % 3) * 22; return { x: Math.cos(a) * d, wx: Math.abs(Math.cos(a)) * d, y: Math.sin(a) * d * 0.8, z: 180 + (k % 4) * 110, r: (k % 2 ? 1 : -1) * (14 + k * 3), q: (k % 3 - 1) * 38 }; });
      jobs.push(() => {
        const r = build.getBoundingClientRect(); if (!near(r)) return; const p = clamp(-r.top / (r.height - vh)), n = li.length, now = Math.min(n - 1, Math.floor(p * n * 0.999));
        li.forEach((l, k) => { l.classList.toggle('is-on', k === now); l.style.setProperty('--f', clamp(p * n - k).toFixed(3)); });
        frame.style.transform = `rotateX(${(16 * (1 - soft(p / 0.75))).toFixed(2)}deg) rotateY(${(-20 * (1 - soft(p / 0.75))).toFixed(2)}deg)`;
        const w = frame.clientWidth / 100, side = window.innerWidth >= 980;
        pcs.forEach((el, k) => {
          slots[k].style.setProperty('--bp', (clamp((p - 0.10 - k * 0.018) / 0.10) * (1 - clamp((p - 0.62 - k * 0.014) / 0.08))).toFixed(3));
          const t = out((p - 0.36 - k * 0.026) / 0.22), f = from[k], q = 1 - t; el.style.opacity = clamp(t * 3).toFixed(3); el.style.transform = t >= 1 ? 'none' : `translate3d(${((side ? f.wx : f.x * 0.55) * q * w).toFixed(1)}px,${(f.y * q * w).toFixed(1)}px,${(f.z * q).toFixed(1)}px) rotateZ(${(f.r * q).toFixed(2)}deg) rotateY(${(f.q * q).toFixed(2)}deg)`;
        });
        const s = out((p - 0.86) / 0.08); stamp.style.opacity = s.toFixed(2); stamp.style.transform = `rotate(${(6 + 20 * (1 - s)).toFixed(1)}deg) scale(${(1.9 - 0.9 * s).toFixed(3)})`;
      });
    }
  }

  /* ---------- Galerie: senkrecht scrollen, waagrecht fahren (nur Desktop) ---------- */
  const gal = $('.gallery');
  if (gal && !calm) {
    const track = $('.track', gal), pin = $('.gallery-pin', gal), wide = window.matchMedia('(min-width: 900px) and (min-height: 640px)'); let way = 0;
    const set = () => { gal.classList.remove('pinned'); gal.style.height = ''; track.style.transform = ''; way = 0; if (wide.matches) { gal.classList.add('pinned'); way = Math.max(0, track.scrollWidth - window.innerWidth); gal.style.height = window.innerHeight + way + 'px'; } ask(); };
    set(); window.addEventListener('resize', set); window.addEventListener('load', set);
    jobs.push(() => { if (!way) return; const r = gal.getBoundingClientRect(); if (near(r)) track.style.transform = `translate3d(${(-clamp(-r.top / way) * way).toFixed(1)}px,0,0)`; });
    track.addEventListener('focusin', (e) => { if (!way) return; const c = e.target.closest('.shot'); pin.scrollLeft = 0; if (c) window.scrollTo({ top: window.scrollY + gal.getBoundingClientRect().top + Math.min(way, Math.max(0, c.offsetLeft - 80)), behavior: 'auto' }); });
  }

  /* ---------- Filmstreifen, Parallaxe, Zeitachse ---------- */
  const film = $('.film-track');
  if (film && !calm && hover) jobs.push(() => { const r = film.parentElement.getBoundingClientRect(); if (!near(r)) return; const t = clamp((vh - r.top) / (vh + r.height)); film.style.transform = `translate3d(${(-(film.scrollWidth - window.innerWidth) * t).toFixed(1)}px,0,0)`; });
  if (!calm) {
    $$('[data-drift]').forEach((el) => jobs.push(() => { const r = el.parentElement.getBoundingClientRect(); if (near(r)) el.style.transform = `translate3d(0,${((r.top + r.height / 2 - vh / 2) * +el.dataset.drift).toFixed(1)}px,0)`; }));
    $$('.line').forEach((l) => jobs.push(() => { const r = l.getBoundingClientRect(); if (near(r)) l.style.setProperty('--f', clamp((vh * 0.62 - r.top) / r.height).toFixed(4)); }));
  }

  /* ---------- Mikrointeraktionen mit der Maus ---------- */
  if (hover && !calm) {
    $$('.btn-amber, .btn-green').forEach((b) => {                         // Knöpfe folgen dem Zeiger ein kleines Stück
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.setProperty('--bx', ((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1) + 'px'); b.style.setProperty('--by', ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + 'px'); });
      b.addEventListener('pointerleave', () => { b.style.setProperty('--bx', '0px'); b.style.setProperty('--by', '0px'); });
    });
    $$('.panel-art').forEach((a) => { const i = $('img', a), p = a.closest('.panel'); i.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1)'; p.addEventListener('pointermove', (e) => { const r = p.getBoundingClientRect(); i.style.transform = `perspective(900px) rotateY(${(((e.clientX - r.left) / r.width - 0.5) * 14).toFixed(1)}deg) rotateX(${(((e.clientY - r.top) / r.height - 0.5) * -10).toFixed(1)}deg) scale(1.03)`; }); p.addEventListener('pointerleave', () => { i.style.transform = ''; }); });
  }

  /* ---------- Preisvergleich filtern ---------- */
  const table = $('.compare');
  if (table) {
    const rows = $$('tbody tr', table), chips = $$('.chip'), say = $('#filter-status');
    chips.forEach((c) => c.addEventListener('click', () => {
      const before = new Map(rows.map((r) => [r, r.hidden ? null : r.getBoundingClientRect().top])); chips.forEach((x) => x.setAttribute('aria-pressed', x === c)); let n = 0;
      rows.forEach((r) => { r.hidden = c.dataset.f !== 'alle' && !r.dataset.f.split(' ').includes(c.dataset.f); if (!r.hidden) n++; }); if (say) say.textContent = n + ' Angebote werden angezeigt';
      if (!calm && rows[0].animate) rows.forEach((r) => { if (r.hidden) return; const o = before.get(r); r.animate(o === null ? [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }] : [{ transform: `translateY(${o - r.getBoundingClientRect().top}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' }); });
    }));
  }

  /* ---------- Videos: immer nur eines mit Ton ---------- */
  const vids = $$('video'); vids.forEach((v) => v.addEventListener('play', () => vids.forEach((o) => { if (o !== v) o.pause(); })));

  /* ---------- Videostil wählen: drei Optionen ---------- */
  const stil = $('[data-stilwahl]');
  if (stil) {
    const radios = $$('input[name="videostil"]', stil), panels = $$('.stil-panel', stil), say = $('[data-stil-status]', stil);
    const namen = { animiert: 'Animiert', realistisch: 'Realistisch', material: 'Echtes Material' };
    const waehle = (wert) => {
      panels.forEach((p) => { const on = p.dataset.stil === wert; p.classList.toggle('is-active', on); p.hidden = !on; if (!on) $$('video', p).forEach((v) => v.pause()); });
      if (say) say.textContent = 'Gewählter Stil: ' + (namen[wert] || wert);
    };
    radios.forEach((r) => r.addEventListener('change', () => { if (r.checked) waehle(r.value); }));
    const vor = radios.find((r) => r.checked) || radios[0]; if (vor) { vor.checked = true; waehle(vor.value); }
  }

  /* ---------- Anfrage-Helfer: baut nur einen mailto-Link, überträgt nichts ---------- */
  const comp = $('.composer');
  if (comp) {
    const stile = { animiert: 'Animiert (flache Illustration)', realistisch: 'Realistisch (KI-generiert)', material: 'Echtes Material (Fotos und Aufnahmen)' };
    const stilWahl = new URLSearchParams(location.search).get('video'), stilText = stile[stilWahl] || '';
    if (stilText) { const box = $$('input[name="thema"]', comp).find((i) => i.value === 'Werbevideo'); if (box) box.checked = true; const note = $('.stil-note', comp); if (note) { $('b', note).textContent = stilText; note.hidden = false; } }
    const link = $('.composer .btn'), make = () => {
      const want = $$('input[name="thema"]:checked', comp).map((i) => i.value), site = $('input[name="seite"]:checked', comp), v = (id) => $('#' + id).value.trim();
      const L = ['Guten Tag,', '', 'ich interessiere mich für: ' + (want.join(', ') || '…'), '', ...(stilText ? ['Gewünschter Videostil: ' + stilText, ''] : []), 'Betrieb: ' + v('f-betrieb'), 'Ort: ' + v('f-ort'), 'Aktuelle Website: ' + (site ? site.value : ''), '', 'Kurz zu meinem Betrieb: ', '', 'Viele Grüße'];
      link.href = 'mailto:marketing@altmuehlfilm.de?subject=' + encodeURIComponent('Anfrage' + (v('f-betrieb') ? ' – ' + v('f-betrieb') : '')) + '&body=' + encodeURIComponent(L.join('\r\n'));
    };
    comp.addEventListener('input', make); comp.addEventListener('submit', (e) => { e.preventDefault(); make(); location.href = link.href; }); make();
  }

  /* ---------- Fragen: Sprungziel öffnen ---------- */
  const reveal = () => { const t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t && t.tagName === 'DETAILS') t.open = true; };
  window.addEventListener('hashchange', () => { if (home && moved[location.hash]) location.href = moved[location.hash]; reveal(); }); reveal();

  /* Karten im Stapel kleben: für die Zielposition kurz lösen */
  const jump = (t, how) => { const fits = panels.filter((p) => p.classList.contains('fits')); if (t.classList.contains('panel')) fits.forEach((p) => p.classList.remove('fits')); const top = t.getBoundingClientRect().top + window.scrollY - header.offsetHeight - 16; fits.forEach((p) => p.classList.add('fits')); window.scrollTo({ top: t.tagName === 'SECTION' && !t.classList.contains('panel') ? top + header.offsetHeight + 16 : top, behavior: how }); };
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href*="#"]'); if (!a || e.defaultPrevented || a.pathname !== location.pathname || a.hash.length < 2 || a.host !== location.host) return; const t = document.getElementById(decodeURIComponent(a.hash.slice(1))); if (!t || t.id === 'inhalt') return; e.preventDefault(); history.pushState(null, '', a.hash); reveal(); jump(t, calm ? 'auto' : 'smooth'); t.setAttribute('tabindex', t.getAttribute('tabindex') || '-1'); t.focus({ preventScroll: true }); });

  /* Gepinnte Abschnitte ändern die Seitenhöhe erst jetzt: angesprungenes Ziel nachführen */
  if (location.hash.length > 1) { const go = () => { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) jump(t, 'instant'); }; requestAnimationFrame(go); window.addEventListener('load', () => setTimeout(go, 60), { once: true }); }
  tick();
})();
