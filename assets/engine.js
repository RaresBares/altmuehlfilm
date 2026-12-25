/* =========================================================
   Altmühlfilm – 3D-Engine
   Eigener WebGL2-Renderer + prozeduraler Modellbaukasten.
   Keine Fremdbibliothek, keine Modelldateien: Alle Körper entstehen
   beim Laden im Browser (siehe models.js).

   AF.G       Baukasten (Drehteile, Extrusionen, Zahnräder, Schläuche …)
   AF.Stage   Renderer für ein Modell auf einem <canvas>
   ========================================================= */
(function () {
  'use strict';
  const AF = (window.AF = window.AF || {});
  const PI = Math.PI, TAU = PI * 2;

  /* ---------------------------------------------------------
     1. Geometrie
     --------------------------------------------------------- */
  class Geo {
    constructor() { this.p = []; this.n = []; this.uv = []; this.m = []; this.i = []; }
    vert(x, y, z, nx, ny, nz, u, v, m) {
      this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u || 0, v || 0); this.m.push(m || 0);
      return this.m.length - 1;
    }
    tri(a, b, c) { this.i.push(a, b, c); return this; }
    quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); return this; }
    add(...gs) {
      for (const g of gs) {
        if (Array.isArray(g)) { this.add(...g); continue; }
        const o = this.m.length;
        for (let k = 0; k < g.p.length; k++) { this.p.push(g.p[k]); this.n.push(g.n[k]); }
        for (let k = 0; k < g.uv.length; k++) this.uv.push(g.uv[k]);
        for (let k = 0; k < g.m.length; k++) this.m.push(g.m[k]);
        for (let k = 0; k < g.i.length; k++) this.i.push(g.i[k] + o);
      }
      return this;
    }
    each(fp, fn) {
      for (let k = 0; k < this.p.length; k += 3) {
        const a = fp(this.p[k], this.p[k + 1], this.p[k + 2]); this.p[k] = a[0]; this.p[k + 1] = a[1]; this.p[k + 2] = a[2];
        const b = (fn || fp)(this.n[k], this.n[k + 1], this.n[k + 2]); this.n[k] = b[0]; this.n[k + 1] = b[1]; this.n[k + 2] = b[2];
      }
      return this;
    }
    t(x, y, z) { return this.each((a, b, c) => [a + x, b + y, c + z], (a, b, c) => [a, b, c]); }
    rx(w) { const s = Math.sin(w), c = Math.cos(w); return this.each((x, y, z) => [x, y * c - z * s, y * s + z * c]); }
    ry(w) { const s = Math.sin(w), c = Math.cos(w); return this.each((x, y, z) => [x * c + z * s, y, -x * s + z * c]); }
    rz(w) { const s = Math.sin(w), c = Math.cos(w); return this.each((x, y, z) => [x * c - y * s, x * s + y * c, z]); }
    mat(m) { this.m.fill(m); return this; }
    /* Textur-/Maserungskoordinaten aus der Lage ableiten (vor dem Verschieben aufrufen) */
    map(f) { for (let k = 0; k < this.m.length; k++) { const q = f(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]); this.uv[k * 2] = q[0]; this.uv[k * 2 + 1] = q[1]; } return this; }
    /* Große Dreiecke teilen, damit die eingebackene Umgebungsverdeckung sauber verläuft */
    fine(max) {
      const m2 = max * max;
      for (let pass = 0; pass < 6; pass++) {
        const mid = new Map(), out = [], P = this.p; let any = false;
        const len = (a, b) => { const x = P[a * 3] - P[b * 3], y = P[a * 3 + 1] - P[b * 3 + 1], z = P[a * 3 + 2] - P[b * 3 + 2]; return x * x + y * y + z * z; };
        const half = (a, b) => {
          const key = a < b ? a * 1e6 + b : b * 1e6 + a; let v = mid.get(key);
          if (v === undefined) {
            const h = (arr, s, o) => (arr[a * s + o] + arr[b * s + o]) / 2;
            let x = h(this.n, 3, 0), y = h(this.n, 3, 1), z = h(this.n, 3, 2); const l = Math.hypot(x, y, z) || 1;
            v = this.vert(h(P, 3, 0), h(P, 3, 1), h(P, 3, 2), x / l, y / l, z / l, h(this.uv, 2, 0), h(this.uv, 2, 1), this.m[a]); mid.set(key, v);
          }
          return v;
        };
        for (let k = 0; k < this.i.length; k += 3) {
          const a = this.i[k], b = this.i[k + 1], c = this.i[k + 2];
          const ab = len(a, b) > m2, bc = len(b, c) > m2, ca = len(c, a) > m2, n = ab + bc + ca;
          if (!n) { out.push(a, b, c); continue; }
          any = true;
          if (n === 3) { const x = half(a, b), y = half(b, c), z = half(c, a); out.push(a, x, z, x, b, y, z, y, c, x, y, z); }
          else if (n === 1) {
            if (ab) { const x = half(a, b); out.push(a, x, c, x, b, c); } else if (bc) { const x = half(b, c); out.push(a, b, x, a, x, c); } else { const x = half(c, a); out.push(a, b, x, x, b, c); }
          } else {
            if (!ab) { const y = half(b, c), z = half(c, a); out.push(a, b, y, a, y, z, z, y, c); }
            else if (!bc) { const x = half(a, b), z = half(c, a); out.push(a, x, z, x, b, c, x, c, z); }
            else { const x = half(a, b), y = half(b, c); out.push(x, b, y, a, x, y, a, y, c); }
          }
        }
        this.i = out; if (!any) break;
      }
      return this;
    }
    /* Umlaufsinn an den Normalen ausrichten (nötig für Backface-Culling) */
    fixWinding() {
      const P = this.p, N = this.n, I = this.i;
      for (let k = 0; k < I.length; k += 3) {
        const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        const d = (uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]);
        if (d < 0) { const s = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = s; }
      }
      return this;
    }
  }

  let Q = 1;                                                  // Detailstufe 0.5 … 1 (Handy … Desktop)
  const seg = (n) => Math.max(n < 14 ? 5 : 10, Math.round(n * Q));

  /* Umrisse (gegen den Uhrzeigersinn) */
  const circle = (r, n, cx, cy) => { n = n || seg(48); const o = []; for (let k = 0; k < n; k++) o.push([(cx || 0) + r * Math.cos(k / n * TAU), (cy || 0) + r * Math.sin(k / n * TAU)]); return o; };
  const roundRect = (w, h, r, n) => {
    n = n || seg(8); const o = [], X = w / 2 - r, Y = h / 2 - r;
    [[X, Y, 0], [-X, Y, 1], [-X, -Y, 2], [X, -Y, 3]].forEach(([cx, cy, q]) => { for (let k = 0; k <= n; k++) { const a = (q + k / n) * PI / 2; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } });
    return o;
  };
  const capsule = (x0, y0, x1, y1, r0, r1, n) => {
    n = n || seg(12); r1 = r1 === undefined ? r0 : r1; const a = Math.atan2(y1 - y0, x1 - x0), o = [];
    for (let k = 0; k <= n; k++) { const w = a - PI / 2 + k / n * PI; o.push([x1 + r1 * Math.cos(w), y1 + r1 * Math.sin(w)]); }
    for (let k = 0; k <= n; k++) { const w = a + PI / 2 + k / n * PI; o.push([x0 + r0 * Math.cos(w), y0 + r0 * Math.sin(w)]); }
    return o;
  };
  const sector = (r0, r1, a0, a1, n) => { n = n || seg(40); const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([r1 * Math.cos(a), r1 * Math.sin(a)]); } for (let k = n; k >= 0; k--) { const a = a0 + (a1 - a0) * k / n; o.push([r0 * Math.cos(a), r0 * Math.sin(a)]); } return o; };
  const gearOutline = (teeth, mod, depth) => {
    const r = teeth * mod / 2, ro = r + mod * 0.9 * (depth || 1), ri = r - mod * 1.05 * (depth || 1), s = TAU / teeth, o = [];
    for (let k = 0; k < teeth; k++) { const a = k * s; [[ri, -0.30], [r, -0.235], [ro, -0.12], [ro, 0.12], [r, 0.235], [ri, 0.30]].forEach(([q, f]) => o.push([q * Math.cos(a + f * s), q * Math.sin(a + f * s)])); }
    return o;
  };

  const area = (o) => { let a = 0; for (let k = 0, j = o.length - 1; k < o.length; j = k++) a += (o[j][0] * o[k][1] - o[k][0] * o[j][1]); return a / 2; };
  /* Ohrenschneiden mit Löchern: liefert Dreiecke als Punktlisten */
  function triangulate(outer, holes) {
    let poly = (area(outer) < 0 ? outer.slice().reverse() : outer.slice());
    const hs = (holes || []).map((h) => (area(h) > 0 ? h.slice().reverse() : h.slice()));
    hs.sort((a, b) => Math.max(...b.map((p) => p[0])) - Math.max(...a.map((p) => p[0])));
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const cut = (a, b, c, d) => { const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d); return d1 * d2 < -1e-12 && d3 * d4 < -1e-12; };
    hs.forEach((h, hi) => {
      let best = null, bd = 1e9;
      for (let i = 0; i < h.length; i += Math.max(1, h.length >> 4)) for (let j = 0; j < poly.length; j++) {
        const d = Math.hypot(h[i][0] - poly[j][0], h[i][1] - poly[j][1]); if (d >= bd) continue;
        let ok = true;
        for (const ring of [poly, ...hs.slice(hi)]) { for (let k = 0, l = ring.length - 1; k < ring.length && ok; l = k++) if (cut(h[i], poly[j], ring[l], ring[k])) ok = false; if (!ok) break; }
        if (ok) { bd = d; best = [i, j]; }
      }
      if (!best) return;
      const [i, j] = best;
      poly = [...poly.slice(0, j + 1), ...h.slice(i), ...h.slice(0, i + 1), ...poly.slice(j)];
    });
    const out = [], ix = poly.map((_, k) => k); let guard = ix.length * ix.length + 10, k = 0;
    while (ix.length > 3 && guard-- > 0) {
      const n = ix.length; k %= n; const a = poly[ix[(k + n - 1) % n]], b = poly[ix[k]], c = poly[ix[(k + 1) % n]];
      if (cross(a, b, c) > 1e-10) {
        let ear = true;
        for (const q of ix) { const p = poly[q]; if (p === a || p === b || p === c) continue; if ((p[0] === a[0] && p[1] === a[1]) || (p[0] === c[0] && p[1] === c[1]) || (p[0] === b[0] && p[1] === b[1])) continue; if (cross(a, b, p) >= -1e-10 && cross(b, c, p) >= -1e-10 && cross(c, a, p) >= -1e-10) { ear = false; break; } }
        if (ear) { out.push([a, b, c]); ix.splice(k, 1); k = k ? k + 1 : 0; guard = ix.length * ix.length + 10; continue; }
      } else if (Math.abs(cross(a, b, c)) <= 1e-10) { ix.splice(k, 1); continue; }
      k++;
    }
    if (ix.length === 3) out.push(ix.map((q) => poly[q]));
    return out;
  }

  /* Umriss nach innen versetzen (für Fasen) */
  const inset = (o, d) => {
    const n = o.length, s = area(o) < 0 ? -1 : 1;
    return o.map((p, k) => {
      let a = o[(k + n - 1) % n], b = o[(k + 1) % n];
      let e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]]; const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
      const n1 = [-e1[1] / l1 * s, e1[0] / l1 * s], n2 = [-e2[1] / l2 * s, e2[0] / l2 * s]; let m = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(...m) || 1; m = [m[0] / ml, m[1] / ml];
      const c = Math.max(0.35, m[0] * n1[0] + m[1] * n1[1]); return [p[0] + m[0] * d / c, p[1] + m[1] * d / c];
    });
  };

  /* Umriss in die Tiefe ziehen: z = 0 … depth */
  function extrude(outline, depth, opt) {
    opt = opt || {}; const g = new Geo(), m = opt.mat || 0, cm = opt.cap === undefined ? m : opt.cap, b = Math.min(opt.bevel || 0, depth / 2 - 1e-4);
    const rings = [area(outline) < 0 ? outline.slice().reverse() : outline, ...(opt.holes || []).map((h) => (area(h) > 0 ? h.slice().reverse() : h))];
    const crease = Math.cos(opt.crease === undefined ? 0.7 : opt.crease);
    const caps = rings.map((r, k) => (b > 0 ? (k === 0 ? inset(r, b) : inset(r, -b)) : r));
    rings.forEach((r, ri) => {
      const n = r.length, cap = caps[ri];
      const nrm = r.map((p, k) => { const q = r[(k + 1) % n]; const x = q[1] - p[1], y = p[0] - q[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
      for (let k = 0; k < n; k++) {
        const q = (k + 1) % n, N = nrm[k], pr = nrm[(k + n - 1) % n], nx = nrm[q];
        const sm = (A) => { if (A[0] * N[0] + A[1] * N[1] < crease) return N; const x = A[0] + N[0], y = A[1] + N[1], l = Math.hypot(x, y); return [x / l, y / l]; };
        const na = sm(pr), nb = sm(nx), A = r[k], B = r[q];
        const strip = (z0, z1, P0, P1, P2, P3, nz) => {
          const f = nz ? Math.SQRT1_2 : 1, e = nz * Math.SQRT1_2;
          const v0 = g.vert(P0[0], P0[1], z0, na[0] * f, na[1] * f, e, 0, z0, m), v1 = g.vert(P1[0], P1[1], z0, nb[0] * f, nb[1] * f, e, 0, z0, m), v2 = g.vert(P2[0], P2[1], z1, nb[0] * f, nb[1] * f, e, 0, z1, m), v3 = g.vert(P3[0], P3[1], z1, na[0] * f, na[1] * f, e, 0, z1, m);
          g.quad(v0, v1, v2, v3);
        };
        strip(b, depth - b, A, B, B, A, 0);
        if (b > 0) { strip(0, b, cap[k], cap[q], B, A, -1); strip(depth - b, depth, A, B, cap[q], cap[k], 1); }
      }
    });
    const tris = triangulate(caps[0], caps.slice(1));
    [[0, -1], [depth, 1]].forEach(([z, nz]) => {
      const seen = new Map();
      const id = (p) => { let v = seen.get(p); if (v === undefined) { v = g.vert(p[0], p[1], z, 0, 0, nz, p[0], p[1], cm); seen.set(p, v); } return v; };
      tris.forEach(([a, c, d]) => g.tri(id(a), id(c), id(d)));
    });
    return g.fine((opt.fine || 2.4) / Q);
  }

  /* Drehteil: profile = [[r, h, mat?], …]; Achse x, y oder z */
  function lathe(profile, opt) {
    opt = opt || {}; const g = new Geo(), ax = opt.axis || 'y', S = opt.seg || seg(48), crease = Math.cos(opt.crease === undefined ? 0.6 : opt.crease), m = opt.mat || 0, a0 = opt.a0 || 0, a1 = opt.a1 === undefined ? TAU : opt.a1;
    const nr = []; for (let k = 0; k < profile.length - 1; k++) { const dr = profile[k + 1][0] - profile[k][0], dh = profile[k + 1][1] - profile[k][1], l = Math.hypot(dr, dh) || 1; nr.push([dh / l, -dr / l]); }
    const mix = (a, b) => { if (!b || a[0] * b[0] + a[1] * b[1] < crease) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
    const put = (r, h, N, a, mm, u, v) => { const c = Math.cos(a), s = Math.sin(a);
      return ax === 'y' ? g.vert(r * c, h, r * s, N[0] * c, N[1], N[0] * s, u, v, mm) : ax === 'x' ? g.vert(h, r * c, r * s, N[1], N[0] * c, N[0] * s, u, v, mm) : g.vert(r * c, r * s, h, N[0] * c, N[0] * s, N[1], u, v, mm); };
    for (let k = 0; k < nr.length; k++) {
      const P = profile[k], R = profile[k + 1], na = mix(nr[k], nr[k - 1]), nb = mix(nr[k], nr[k + 1]), mm = P[2] === undefined ? m : P[2];
      const parts = Math.max(1, Math.ceil(Math.hypot(R[0] - P[0], R[1] - P[1]) / ((opt.fine || 3) / Q)));
      let prev = null;
      for (let q = 0; q <= parts; q++) {
        const f = q / parts, r = P[0] + (R[0] - P[0]) * f, h = P[1] + (R[1] - P[1]) * f; let nx = na[0] + (nb[0] - na[0]) * f, ny = na[1] + (nb[1] - na[1]) * f; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        const ring = []; for (let s = 0; s <= S; s++) ring.push(put(r, h, [nx, ny], a0 + (a1 - a0) * s / S, mm, s / S, h));
        if (prev) for (let s = 0; s < S; s++) { if (P[0] === 0 && q === 1) g.tri(prev[s], ring[s + 1], ring[s]); else if (R[0] === 0 && q === parts) g.tri(prev[s], prev[s + 1], ring[s]); else g.quad(prev[s], prev[s + 1], ring[s + 1], ring[s]); }
        prev = ring;
      }
    }
    return g;
  }
  /* Zylinder mit gefasten Kanten; h0 → h1 entlang der Achse, optional Bohrung */
  function cyl(r, h0, h1, opt) {
    opt = opt || {}; const b = opt.bevel === undefined ? Math.min(0.12, r * 0.15) : opt.bevel, c = opt.bore || 0;
    const p = c ? [[c, h1 - b], [c, h0 + b], [c + b, h0], [r - b, h0], [r, h0 + b], [r, h1 - b], [r - b, h1], [c + b, h1], [c, h1 - b]] : [[0, h0], [r - b, h0], [r, h0 + b], [r, h1 - b], [r - b, h1], [0, h1]];
    return lathe(p, opt);
  }

  /* Quader mit runden Kanten, um den Ursprung */
  function rbox(w, h, d, r, opt) {
    opt = opt || {}; const g = new Geo(), n = opt.seg || Math.max(1, Math.round(2 * Q)), fine = (opt.fine || 3.2) / Q, m = opt.mat || 0; r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const H = [w / 2, h / 2, d / 2];
    const line = (s) => { const o = [], I = s - r; for (let k = 0; k <= n; k++) o.push(-I - r * Math.cos(k / n * PI / 2) + 0); const c = Math.max(1, Math.ceil(2 * I / fine)); for (let k = 1; k < c; k++) o.push(-I + 2 * I * k / c); for (let k = 0; k <= n; k++) o.push(I + r * Math.sin(k / n * PI / 2)); return o; };
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const U = (ax + 1) % 3, V = (ax + 2) % 3, lu = line(H[U]), lv = line(H[V]), base = g.m.length;
      for (const b of lv) for (const a of lu) {
        const q = [0, 0, 0]; q[ax] = s * H[ax]; q[U] = a; q[V] = b;
        const c = q.map((x, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, x))); let e = q.map((x, k) => x - c[k]); const l = Math.hypot(...e) || 1; e = e.map((x) => x / l);
        g.vert(c[0] + e[0] * r, c[1] + e[1] * r, c[2] + e[2] * r, e[0], e[1], e[2], ax === 0 ? c[2] : c[0], ax === 1 ? c[2] : c[1], m);
      }
      const W = lu.length; for (let y = 0; y < lv.length - 1; y++) for (let x = 0; x < W - 1; x++) g.quad(base + y * W + x, base + y * W + x + 1, base + (y + 1) * W + x + 1, base + (y + 1) * W + x);
    }
    return g;
  }

  /* Weiche Kurve durch Stützpunkte */
  function curve(pts, per) {
    const o = [], n = pts.length, at = (k) => pts[Math.max(0, Math.min(n - 1, k))]; per = per || 8;
    for (let k = 0; k < n - 1; k++) { const a = at(k - 1), b = at(k), c = at(k + 1), d = at(k + 2); for (let q = 0; q < per; q++) { const t = q / per, t2 = t * t, t3 = t2 * t; o.push(b.map((_, x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t2 + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t3))); } }
    o.push(pts[n - 1].slice()); return o;
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /* Schlauch / Stange / Feder entlang einer Kurve */
  function tube(pts, r, opt) {
    opt = opt || {}; const g = new Geo(), S = opt.seg || seg(12), m = opt.mat || 0; let nrm = null, prev = null, L = 0;
    pts.forEach((p, k) => {
      const T = norm(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)]));
      if (!nrm) nrm = norm(crs(T, Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); else nrm = norm(sub(nrm, T.map((x) => x * dot(nrm, T))));
      const B = crs(T, nrm), ring = []; if (k) L += Math.hypot(...sub(p, pts[k - 1]));
      for (let s = 0; s <= S; s++) { const a = s / S * TAU, c = Math.cos(a), q = Math.sin(a), n = [0, 1, 2].map((x) => nrm[x] * c + B[x] * q); ring.push(g.vert(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, n[0], n[1], n[2], s / S, L, m)); }
      if (prev) for (let s = 0; s < S; s++) g.quad(prev[s], prev[s + 1], ring[s + 1], ring[s]);
      if (k === 0 || k === pts.length - 1) { const d = k ? 1 : -1, c = g.vert(p[0], p[1], p[2], T[0] * d, T[1] * d, T[2] * d, 0, L, m); const e = ring.map((v) => g.vert(g.p[v * 3], g.p[v * 3 + 1], g.p[v * 3 + 2], T[0] * d, T[1] * d, T[2] * d, 0, L, m)); for (let s = 0; s < S; s++) g.tri(c, e[s], e[s + 1]); }
      prev = ring;
    });
    return g;
  }
  /* Flaches Band (Filmstreifen) entlang einer Kurve in der xy-Ebene, Breite in z */
  function ribbon(pts, width, th, opt) {
    opt = opt || {}; const g = new Geo(), m = opt.mat || 0, cols = 2; let L = opt.u0 || 0; const rows = [];
    pts.forEach((p, k) => {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, z = p[2] || 0; if (k) L += Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]);
      const row = []; for (const s of [1, -1]) for (let c = 0; c <= cols; c++) { const v = c / cols; row.push(g.vert(p[0] + nx * th / 2 * s, p[1] + ny * th / 2 * s, z + (v - 0.5) * width, nx * s, ny * s, 0, L, v, m)); }
      for (const e of [-1, 1]) for (const s of [1, -1]) row.push(g.vert(p[0] + nx * th / 2 * s, p[1] + ny * th / 2 * s, z + e * width / 2, 0, 0, e, L, -1, m));
      rows.push(row);
    });
    for (let k = 1; k < rows.length; k++) { const A = rows[k - 1], B = rows[k], w = cols + 1; for (const o of [0, w]) for (let c = 0; c < cols; c++) g.quad(A[o + c], A[o + c + 1], B[o + c + 1], B[o + c]); for (const o of [2 * w, 2 * w + 2]) g.quad(A[o], A[o + 1], B[o + 1], B[o]); }
    return g;
  }
  /* Rahmenprofil durch mehrere Umrisse gleicher Punktzahl: [[umriss, z], …] */
  function loft(rings, opt) {
    opt = opt || {}; const g = new Geo(), m = opt.mat || 0, n = rings[0][0].length;
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, P = (r, q) => [rings[r][0][q][0], rings[r][0][q][1], rings[r][1]], a = P(k, i), b = P(k, j), c = P(k + 1, j), d = P(k + 1, i);
      let N = norm(crs(sub(b, a), sub(d, a))); if (!isFinite(N[0]) || Math.hypot(...crs(sub(b, a), sub(d, a))) < 1e-9) N = norm(crs(sub(c, b), sub(d, c))); if (opt.flip) N = N.map((x) => -x);
      g.quad(...[a, b, c, d].map((v) => g.vert(v[0], v[1], v[2], N[0], N[1], N[2], v[0], v[1], m)));
    }
    return g.fine((opt.fine || 2.6) / Q);
  }
  /* Schraube mit Schlitz, Kopf zeigt nach +z */
  const screw = (r, mat, dark) => new Geo().add(lathe([[r, -0.1], [r, r * 0.35], [r * 0.8, r * 0.6], [0, r * 0.68]], { axis: 'z', seg: seg(16), mat }), rbox(r * 1.5, r * 0.28, 0.04, 0.015, { mat: dark, seg: 1 }).t(0, 0, r * 0.68));
  const group = (...g) => new Geo().add(...g);

  AF.G = { Geo, circle, roundRect, capsule, sector, gearOutline, extrude, lathe, cyl, rbox, curve, tube, ribbon, loft, screw, group, seg, quality: (q) => { if (q !== undefined) Q = q; return Q; } };

  /* ---------------------------------------------------------
     2. Materialien
     [Farbe, Rauheit, Metall, Klarlack, Körnung, Sonderfall]
     Sonderfall: 1 Schrumpflack/Leder, 2 Holz, 3 Film, 4 Textur, 5 Glas, 6 leuchtend, 7 gebürstet,
                8 Wickel, 9 gedreht (Reflex läuft radial)
     --------------------------------------------------------- */
  const MATS = [
    ['#114738', 0.40, 0.0, 0.55, 0.30, 1],   // 0 Waldgrün, Schrumpflack
    ['#0b0d0d', 0.46, 0.0, 0.35, 0.18, 0],   // 1 Schwarz, seidenmatt
    ['#cfd3d6', 0.20, 1.0, 0.0, 0.0, 0],     // 2 Stahl, poliert
    ['#b9bec2', 0.38, 1.0, 0.0, 0.0, 7],     // 3 Aluminium, gebürstet
    ['#d9a04c', 0.24, 1.0, 0.0, 0.0, 0],     // 4 Messing
    ['#101211', 0.82, 0.0, 0.0, 0.25, 0],    // 5 Gummi
    ['#0a1210', 0.04, 0.0, 1.0, 0.0, 5],     // 6 Glas, vergütet
    ['#2a1408', 0.26, 0.0, 0.5, 0.0, 3],     // 7 Film
    ['#f1e8d6', 0.40, 0.0, 0.45, 0.0, 0],    // 8 Creme, lackiert
    ['#a8703a', 0.52, 0.0, 0.25, 0.0, 2],    // 9 Esche, geölt
    ['#ffb545', 0.40, 0.0, 0.0, 0.0, 6],     // 10 Licht
    ['#4b5157', 0.42, 1.0, 0.0, 0.0, 7],     // 11 dunkler Stahl
    ['#ffffff', 0.42, 0.0, 0.35, 0.0, 4],    // 12 bedruckt (Textur)
    ['#e8961f', 0.36, 0.0, 0.6, 0.0, 0],     // 13 Amber, lackiert
    ['#c0623a', 0.30, 1.0, 0.0, 0.0, 0],     // 14 Kupfer
    ['#17120e', 0.62, 0.0, 0.0, 0.7, 1],     // 15 Leder
    ['#1b6a54', 0.34, 0.0, 0.6, 0.0, 0],     // 16 helles Grün, lackiert
    ['#3a1d0c', 0.34, 0.0, 0.25, 0.0, 8],    // 17 Filmwickel (feine Rillen)
    ['#c9ced1', 0.22, 1.0, 0.0, 0.0, 9],     // 18 Aluminium, gedreht (Mittelpunkt in uv)
  ];
  AF.M = { PAINT: 0, BLACK: 1, STEEL: 2, ALU: 3, BRASS: 4, RUBBER: 5, GLASS: 6, FILM: 7, CREAM: 8, WOOD: 9, LIGHT: 10, DARK: 11, PRINT: 12, AMBER: 13, COPPER: 14, LEATHER: 15, GREEN: 16, WOUND: 17, SPUN: 18 };

  /* ---------------------------------------------------------
     3. Shader
     --------------------------------------------------------- */
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n';
  const PART = `
uniform sampler2D uParts;
void part(int id, out vec4 a, out vec4 b, out vec4 c, out vec4 d){ a=texelFetch(uParts,ivec2(0,id),0); b=texelFetch(uParts,ivec2(1,id),0); c=texelFetch(uParts,ivec2(2,id),0); d=texelFetch(uParts,ivec2(3,id),0); }`;
  const VS_DEPTH = HEAD + PART + `
layout(location=0) in vec3 aPos; layout(location=3) in vec2 aId; uniform mat4 uVP;
void main(){ vec4 a,b,c,d; part(int(aId.x+.5),a,b,c,d); vec4 p=vec4(aPos,1.); gl_Position=uVP*vec4(dot(a,p),dot(b,p),dot(c,p),1.); }`;
  const FS_DEPTH = HEAD + 'void main(){}';
  const VS_FULL = HEAD + 'void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }';
  /* Umgebungsverdeckung: je Eckpunkt prüfen, aus welchen Richtungen er sichtbar ist */
  const FS_AO = HEAD + PART + `
uniform sampler2D uPos,uNrm,uDepth; uniform mat4 uVP; uniform vec3 uDir; uniform float uBias; out vec4 o;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 P=texelFetch(uPos,q,0); vec3 N=texelFetch(uNrm,q,0).xyz; vec4 a,b,c,d; part(int(P.w+.5),a,b,c,d);
 vec4 p=vec4(P.xyz,1.); vec3 w=vec3(dot(a,p),dot(b,p),dot(c,p)); N=normalize(vec3(dot(a.xyz,N),dot(b.xyz,N),dot(c.xyz,N)));
 float l=dot(N,uDir); if(l<=0.){ o=vec4(0.); return; }
 vec4 s=uVP*vec4(w+N*uBias+uDir*uBias,1.); vec3 e=s.xyz*.5+.5; float v=texture(uDepth,e.xy).r<e.z?0.:1.; o=vec4(v*l,l,0.,0.); }`;
  const VS = HEAD + PART + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUv; layout(location=3) in vec2 aId;
uniform mat4 uVP; uniform sampler2D uAO0,uAO1; uniform float uOpen; uniform vec2 uShift;
out vec3 vW,vO,vN; out vec2 vUv; out float vAO; flat out int vMat; flat out vec4 vInfo; flat out float vSeed;
void main(){ int id=int(aId.x+.5); vec4 a,b,c,d; part(id,a,b,c,d); vec4 p=vec4(aPos,1.);
 vW=vec3(dot(a,p),dot(b,p),dot(c,p)); vO=aPos; vN=vec3(dot(a.xyz,aNrm),dot(b.xyz,aNrm),dot(c.xyz,aNrm)); vUv=aUv; vMat=int(aId.y+.5); vInfo=d; vSeed=float(id);
 ivec2 q=ivec2(gl_VertexID&255,gl_VertexID>>8); vec2 k0=texelFetch(uAO0,q,0).rg,k1=texelFetch(uAO1,q,0).rg;
 float o0=k0.g>0.?k0.r/k0.g:1.,o1=k1.g>0.?k1.r/k1.g:1.; vAO=mix(o0,o1,smoothstep(0.,.55,max(d.y,uOpen*.8)));
 gl_Position=uVP*vec4(vW,1.); gl_Position.xy+=uShift*gl_Position.w; }`;
  const SHADOW = `
uniform sampler2DShadow uSh; uniform mat4 uShVP; uniform float uShR; uniform int uTaps;
float shadow(vec3 w, vec3 n, float nl){ vec4 s=uShVP*vec4(w+n*(.10+.22*(1.-nl)),1.); vec3 e=s.xyz*.5+.5; if(e.x<0.||e.y<0.||e.x>1.||e.y>1.||e.z>1.) return 1.;
 float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853, v=0.;
 for(int k=0;k<uTaps;k++){ float r=sqrt((float(k)+.5)/float(uTaps)), a=float(k)*2.3999632+g; v+=texture(uSh,vec3(e.xy+vec2(cos(a),sin(a))*r*uShR,e.z-.0009)); }
 return v/float(uTaps); }`;
  const FS = HEAD + `
in vec3 vW,vO,vN; in vec2 vUv; in float vAO; flat in int vMat; flat in vec4 vInfo; flat in float vSeed;
uniform vec3 uCam,uL; uniform mat3 uStudio; uniform vec4 uA[19],uB[19]; uniform sampler2D uTex; uniform float uFilm,uGlow; out vec4 frag;` + SHADOW + `
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
/* rechteckige Lichtwanne im Studio, Kante wird mit der Rauheit weicher */
float box(vec3 d, vec3 c, vec3 r, vec2 sz, float k){ float t=dot(d,c); if(t<=.02) return 0.; vec3 u=cross(c,r); vec2 q=abs(vec2(dot(d,r),dot(d,u)))/t; k=.025+k*1.5; vec2 e=smoothstep(sz+k,max(sz-k,-k*.4),q); return e.x*e.y*(sz.x*sz.y)/((sz.x+k*.55)*(sz.y+k*.55)); }
const vec3 CK=vec3(-.5376,.6272,.5636), RK=vec3(.7237,0.,.6901), CR=vec3(-.9034,.1004,-.4168), RR=vec3(.4190,0.,-.9080), CT=vec3(.0995,.9950,0.), RT=vec3(.9950,-.0995,0.), CB=vec3(.8009,.1502,-.5796), RB=vec3(-.5863,0.,-.8101), CF=vec3(.3482,-.0995,.9321), RF=vec3(.9368,0.,-.3499);
vec3 studioKey(vec3 d,float k){ return vec3(1.,.96,.90)*box(d,CK,RK,vec2(.55,.42),k)*7.5; }
vec3 studio(vec3 d,float k){ vec3 c=mix(vec3(.020,.026,.023),vec3(.115,.140,.135),smoothstep(-.5,1.,d.y));
 c+=vec3(.05,.10,.08)*smoothstep(.35,.0,abs(d.y))*(1.-k*.5);
 c+=vec3(.86,.96,1.)*box(d,CR,RR,vec2(.26,1.1),k)*4.6;
 c+=vec3(1.,.98,.94)*box(d,CT,RT,vec2(1.1,.28),k)*2.4;
 c+=vec3(1.,.66,.28)*box(d,CB,RB,vec2(.34,.8),k)*4.6;
 c+=vec3(.80,.92,.88)*box(d,CF,RF,vec2(.9,.55),k)*.62; return c; }
void main(){
 vec4 A=uA[vMat],B=uB[vMat]; vec3 base=A.rgb; float ro=A.a,me=B.x,co=B.y,gr=B.z,al=1.; int sp=int(B.w+.5);
 vec3 V=normalize(uCam-vW), Ng=normalize(vN); vec3 N=Ng; vec3 emi=vec3(0.);
 float px=length(fwidth(vO));
 if(sp==1){ float s=vMat==15?5.5:9.5; vec3 q=vO*s+vSeed*3.; float f=clamp(1.3-px*s*1.1,0.,1.); if(f>0.){ float a=vn(q),e=.35; vec3 g=vec3(vn(q+vec3(e,0,0)),vn(q+vec3(0,e,0)),vn(q+vec3(0,0,e)))-a; N=normalize(N-g*gr*f); base*=mix(1.,.72+.5*a,f*.6);} else { ro=min(1.,ro+.08); } }
 else if(sp==2){ float y=vUv.y*.33,x=vUv.x*3.4; float g=vn(vec3(x*2.1+vn(vec3(x,y*1.4,vSeed))*1.6,y*.55,vSeed*7.)); float f=vn(vec3(x*9.,y*1.6,vSeed)); base*=.62+.55*g+.16*f; ro+=.12*(1.-g); }
 else if(sp==3){ float u=vUv.x+uFilm, v=vUv.y; if(v>=0.){ float hu=fract(u*1.15); float edge=min(v,1.-v); float aa=fwidth(v)*1.2; bool hole=abs(edge-.085)<.042&&hu>.27&&hu<.73; if(hole&&fwidth(u*1.15)<.5) discard;
   float fu=fract(u*.2875); float fr=smoothstep(.17-aa,.17+aa,edge)*smoothstep(.05,.05+.02+aa,fu)*smoothstep(.95,.93-aa,fu); base=mix(base,mix(vec3(.55,.24,.05),vec3(.95,.62,.22),smoothstep(.2,.8,v)),fr*.55); emi+=vec3(.50,.22,.05)*fr*.16; } }
 else if(sp==4){ vec4 t=texture(uTex,vUv); base=t.rgb; }
 else if(sp==7){ float s=vn(vec3(vO.x*.7,vO.y*.7,vO.z*9.)+vSeed); ro=clamp(ro+(s-.5)*.12,.1,1.); }
 else if(sp==8){ float r=length(vO.xy-vUv); float f=clamp(1.2-fwidth(r)*9.,0.,1.); float s=vn(vec3(r*7.,vSeed,0.)); base*=1.+(s-.5)*1.1*f; ro+=(s-.5)*.2*f; }
 if(gr>0.&&sp==0){ float s=9.; float f=clamp(1.2-px*s,0.,1.); ro+=(vn(vO*s)-.5)*gr*f; }
 float nv=clamp(dot(N,V),0.,1.), nl=dot(N,uL), sh=nl>0.?shadow(vW,Ng,clamp(dot(Ng,uL),0.,1.)):0.;
 float ao=clamp(vAO*1.08,0.,1.); ao=ao*ao*(3.-2.*ao)*.35+ao*.65;
 vec3 Ns=uStudio*N, R=uStudio*reflect(-V,N), Rg=uStudio*reflect(-V,Ng);
 /* Diffus */
 vec3 dif=mix(vec3(.040,.052,.046),vec3(.23,.255,.25),Ns.y*.5+.5)*ao;
 dif+=max(dot(Ns,CR),0.)*vec3(.86,.96,1.)*.34*ao+max(dot(Ns,CB),0.)*vec3(1.,.62,.22)*.42*ao;
 dif+=max(nl,0.)*sh*vec3(1.,.96,.90)*1.75;
 /* Spiegelnd */
 vec3 F0=mix(vec3(.04),base,me), F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.); float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.); float sk=mix(1.,sh,.72);
 if(sp==5){ /* Glas: Vergütung schimmert grün bis bernstein, Alpha aus Fresnel */
  float fr=.05+.95*pow(1.-nv,4.); vec3 tint=mix(vec3(.30,.95,.62),vec3(1.,.55,.85),smoothstep(.15,.95,nv)); vec3 c=(studio(R,.02)+studioKey(R,.02)*sk)*(fr*vec3(1.)+.10*tint);
  c+=vec3(.012,.05,.036)+pow(1.-nv,2.)*vec3(.02,.10,.07); al=clamp(.34+fr*.7,0.,1.); c*=mix(.4,1.,vInfo.x); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); frag=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*1.,al); return; }
 vec3 spec=studio(R,ro)+studioKey(R,ro)*sk;
 if(sp==9){ vec2 q=vO.xy-vUv; vec3 rd=normalize(vN.z*vN.z>.3?vec3(q,0.):vec3(1.,0.,0.)); float g=vn(vec3(length(q)*8.,vSeed,0.)); spec=vec3(0.); for(int k=0;k<6;k++){ float t=(float(k)-2.5)*.17+(g-.5)*.12; vec3 q2=uStudio*reflect(-V,normalize(N+rd*t)); spec+=studio(q2,.16)+studioKey(q2,.16)*sk; } spec/=6.; spec*=.86+.28*g; }
 vec3 col=dif*base*(1.-me)+spec*F*so;
 if(co>0.){ float fc=.04+.96*pow(1.-clamp(dot(Ng,V),0.,1.),5.); col+=(studio(Rg,.10)+studioKey(Rg,.10)*sk)*fc*co*so; }
 if(sp==6) col=base*(1.1+uGlow*2.2);
 col+=emi;
 /* Hervorhebung: nicht gemeinte Baugruppen treten zurück */
 float hl=vInfo.x; float lum=dot(col,vec3(.3,.6,.1)); col=mix(mix(vec3(lum),col,.35)*.26,col,hl);
 col*=1.06; col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
 frag=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
}`;
  const VS_FLOOR = HEAD + `uniform mat4 uVP; uniform vec4 uF; uniform vec2 uShift; out vec3 vW; out vec2 vq; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vq=q; vW=vec3(uF.x+q.x*uF.w,uF.y,uF.z+q.y*uF.w); gl_Position=uVP*vec4(vW,1.); gl_Position.xy+=uShift*gl_Position.w; }`;
  const FS_FLOOR = HEAD + 'in vec3 vW; in vec2 vq; uniform float uFade; uniform vec3 uL; out vec4 frag;' + SHADOW + 'void main(){ float s=shadow(vW,vec3(0.,1.,0.),1.); float f=smoothstep(1.,.25,length(vq)); frag=vec4(0.,0.,0.,(1.-s)*f*.55*uFade); }';

  /* ---------------------------------------------------------
     4. Matrizen (spaltenweise)
     --------------------------------------------------------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const persp = (f, a, n, z) => { const t = 1 / Math.tan(f / 2), k = 1 / (n - z); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) * k, -1, 0, 0, 2 * z * n * k, 0]; };
  const ortho = (r, n, z) => [1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (z - n), 0, 0, 0, -(z + n) / (z - n), 1];
  const look = (e, c, up) => { const Z = norm(sub(e, c)), X = norm(crs(up, Z)), Y = crs(Z, X); return [X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0, -dot(X, e), -dot(Y, e), -dot(Z, e), 1]; };
  /* 3×4 (zeilenweise): Drehung um Achse durch Punkt */
  const rotAbout = (ax, w, o) => { const [x, y, z] = ax, c = Math.cos(w), s = Math.sin(w), t = 1 - c; const m = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, 0, t * x * y + s * z, t * y * y + c, t * y * z - s * x, 0, t * x * z - s * y, t * y * z + s * x, t * z * z + c, 0]; for (let r = 0; r < 3; r++) m[r * 4 + 3] = o[r] - (m[r * 4] * o[0] + m[r * 4 + 1] * o[1] + m[r * 4 + 2] * o[2]); return m; };
  const mul34 = (a, b) => { const o = new Array(12); for (let r = 0; r < 3; r++) { for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0); } return o; };
  const smooth = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * t * (t * (6 * t - 15) + 10); };

  /* ---------------------------------------------------------
     5. Stage: ein Modell auf einem Canvas
     --------------------------------------------------------- */
  class Stage {
    constructor(canvas, build, opt) {
      this.canvas = canvas; this.opt = opt = opt || {}; this.small = !!opt.small; this.scale = 1;
      const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('WebGL2 nicht verfügbar');
      this.build = build; this.spin = 0; this.act = 0; this.ready = false;
    }
    /* Aufbau in Häppchen, damit die Seite beim Laden bedienbar bleibt */
    async init() {
      const gl = this.gl, pause = () => new Promise((r) => setTimeout(r, 0)), par = gl.getExtension('KHR_parallel_shader_compile');
      this.programs();
      if (par) for (let k = 0; k < 300 && !this.list.every((q) => gl.getProgramParameter(q.p, par.COMPLETION_STATUS_KHR)); k++) await new Promise((r) => setTimeout(r, 16));
      this.link(); await pause();
      AF.G.quality(this.small ? 0.62 : 1); this.model = this.build(); this.parts = this.model.parts; await pause();
      this.upload(); await pause(); this.textures(); this.bake(); this.ready = true; return this;
    }
    prog(vs, fs, names) {
      const gl = this.gl, p = gl.createProgram(), sh = [];
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); sh.push(s); }
      gl.linkProgram(p); return { p, sh, names, u: {} };
    }
    programs() {
      this.pDepth = this.prog(VS_DEPTH, FS_DEPTH, 'uParts uVP');
      this.pAO = this.prog(VS_FULL, FS_AO, 'uParts uPos uNrm uDepth uVP uDir uBias');
      this.pMain = this.prog(VS, FS, 'uParts uVP uAO0 uAO1 uOpen uShift uCam uL uStudio uA uB uTex uFilm uGlow uSh uShVP uShR uTaps');
      this.pFloor = this.prog(VS_FLOOR, FS_FLOOR, 'uVP uF uShift uFade uL uSh uShVP uShR uTaps');
      this.list = [this.pDepth, this.pAO, this.pMain, this.pFloor];
    }
    link() {
      const gl = this.gl;
      this.list.forEach(({ p, sh, names, u }) => {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Shader: ' + (gl.getProgramInfoLog(p) || '') + sh.map((s) => gl.getShaderInfoLog(s) || '').join('\n'));
        names.split(' ').forEach((n) => { u[n] = gl.getUniformLocation(p, n); });
      });
      const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)), A = [], B = [];
      MATS.forEach(([hex, ro, me, co, gr, sp]) => { const v = parseInt(hex.slice(1), 16); A.push(lin((v >> 16 & 255) / 255), lin((v >> 8 & 255) / 255), lin((v & 255) / 255), ro); B.push(me, co, gr, sp); });
      gl.useProgram(this.pMain.p); gl.uniform4fv(this.pMain.u.uA, A); gl.uniform4fv(this.pMain.u.uB, B);
    }
    upload() {
      const gl = this.gl; let V = 0, I = 0; const solid = [], glass = [];
      this.parts.forEach((p, k) => { p.id = k; p.geo.fixWinding(); V += p.geo.m.length; I += p.geo.i.length; (p.glass ? glass : solid).push(p); });
      const st = 28, buf = new ArrayBuffer(V * st), f = new Float32Array(buf), b8 = new Int8Array(buf), u8 = new Uint8Array(buf), idx = new Uint32Array(I); let v = 0, i = 0;
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; this.V = V;
      const H = Math.ceil(V / 256), pos = new Float32Array(256 * H * 4), nrm = new Float32Array(256 * H * 4);
      const put = (p) => {
        const g = p.geo, o = v; p.first = i; p.lo = [1e9, 1e9, 1e9]; p.hi = [-1e9, -1e9, -1e9];
        for (let k = 0; k < g.m.length; k++, v++) {
          const F = v * 7, B = v * st;
          for (let c = 0; c < 3; c++) { const x = g.p[k * 3 + c]; f[F + c] = x; b8[B + 12 + c] = Math.round(Math.max(-1, Math.min(1, g.n[k * 3 + c])) * 127); pos[v * 4 + c] = x; nrm[v * 4 + c] = g.n[k * 3 + c]; if (x < p.lo[c]) p.lo[c] = x; if (x > p.hi[c]) p.hi[c] = x; }
          pos[v * 4 + 3] = p.id; f[F + 4] = g.uv[k * 2]; f[F + 5] = g.uv[k * 2 + 1]; u8[B + 24] = p.id; u8[B + 25] = g.m[k];
        }
        for (let k = 0; k < g.i.length; k++) idx[i++] = g.i[k] + o;
        p.count = i - p.first; p.mid = p.lo.map((x, c) => (x + p.hi[c]) / 2); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p.lo[c]); hi[c] = Math.max(hi[c], p.hi[c]); } p.geo = null;
      };
      solid.forEach(put); this.solid = i; glass.forEach(put); this.glass = glass; this.triangles = I / 3;
      this.box = { lo, hi };
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
      [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 2, gl.FLOAT, false, 16], [3, 2, gl.UNSIGNED_BYTE, false, 24]].forEach(([l, n, t, nn, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nn, st, o); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); this.empty = gl.createVertexArray();
      this.tPos = this.ftex(256, H, pos); this.tNrm = this.ftex(256, H, nrm); this.aoH = H;
      this.pd = new Float32Array(this.parts.length * 16); this.tParts = this.ftex(4, this.parts.length, this.pd);
    }
    ftex(w, h, data) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data); this.near(); return t; }
    near() { const gl = this.gl; for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); }
    depthTarget(size, compare) {
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); this.near();
      if (compare) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, size };
    }
    textures() {
      const gl = this.gl, c = document.createElement('canvas'); c.width = c.height = 1024; if (this.model.print) this.model.print(c.getContext('2d'), 1024);
      this.tPrint = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tPrint); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      this.shadow = this.depthTarget(this.small ? 1024 : 2048, true);
    }
    /* Schriften im Aufdruck stehen evtl. erst später bereit */
    reprint() { const gl = this.gl; if (this.lost || !this.ready) return; const old = this.tPrint, sh = this.shadow; this.textures(); gl.deleteTexture(old); gl.deleteTexture(sh.t); gl.deleteFramebuffer(sh.f); }

    /* Lage aller Teile für einen Zustand berechnen.
       open: Funktion(part) → 0…1, light: Funktion(part) → 0…1 */
    pose(open, light) {
      const d = this.pd, X = [1, 0, 0]; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], sum = 0;
      this.parts.forEach((p, k) => {
        const e = open(p), o = p.out || [0, 0, 0]; let m = null; sum += e;
        if (p.spin) { const s = p.spin; m = rotAbout(s.axis, this.spin * s.k + (s.phase || 0), s.o); }
        if (p.turn && e) { const r = rotAbout(p.turn.axis, p.turn.w * e, p.turn.o || p.mid); m = m ? mul34(r, m) : r; }
        if (p.live) { const r = p.live(this, e); if (r) m = m ? mul34(r, m) : r; }
        m = m || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; const x = [o[0] * e, o[1] * e, o[2] * e], b = k * 16;
        for (let c = 0; c < 12; c++) d[b + c] = m[c]; d[b + 3] += x[0]; d[b + 7] += x[1]; d[b + 11] += x[2]; d[b + 12] = light ? light(p) : 1; d[b + 13] = e;
        for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p.lo[c] + x[c]); hi[c] = Math.max(hi[c], p.hi[c] + x[c]); }
      });
      this.open = sum / this.parts.length; this.now = { lo, hi };
      const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tParts); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, this.parts.length, gl.RGBA, gl.FLOAT, d);
    }
    sphere() { const { lo, hi } = this.now, c = lo.map((x, k) => (x + hi[k]) / 2); return { c, r: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 }; }

    bake() {
      const gl = this.gl, ok = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), H = this.aoH;
      const mk = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 256, H, 0, gl.RGBA, gl.HALF_FLOAT, null); this.near(); return t; };
      this.ao = [mk(), mk()]; if (!ok) return;
      const n = this.small ? 40 : 72, D = this.depthTarget(this.small ? 384 : 640), fb = gl.createFramebuffer(), ga = PI * (3 - Math.sqrt(5));
      gl.bindVertexArray(this.vao);
      [0, 1].forEach((state) => {
        this.spin = 0; this.pose(() => state); const s = this.sphere(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ao[state], 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        for (let k = 0; k < n; k++) {
          const y = 1 - (k + 0.5) / n * 2, r = Math.sqrt(1 - y * y), d = [Math.cos(k * ga) * r, y, Math.sin(k * ga) * r], vp = mul(ortho(s.r, 0, s.r * 2), look(s.c.map((x, q) => x + d[q] * s.r), s.c, Math.abs(y) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
          gl.bindFramebuffer(gl.FRAMEBUFFER, D.f); gl.viewport(0, 0, D.size, D.size); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.bindVertexArray(this.vao); gl.useProgram(this.pDepth.p); this.bind(0, this.tParts); gl.uniform1i(this.pDepth.u.uParts, 0); gl.uniformMatrix4fv(this.pDepth.u.uVP, false, vp); gl.drawElements(gl.TRIANGLES, this.solid, gl.UNSIGNED_INT, 0);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, 256, H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const u = this.pAO.u; gl.useProgram(this.pAO.p);
          this.bind(0, this.tParts); this.bind(1, this.tPos); this.bind(2, this.tNrm); this.bind(3, D.t); gl.uniform1i(u.uParts, 0); gl.uniform1i(u.uPos, 1); gl.uniform1i(u.uNrm, 2); gl.uniform1i(u.uDepth, 3); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uDir, d); gl.uniform1f(u.uBias, s.r * 0.006);
          gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteFramebuffer(D.f); gl.deleteTexture(D.t);
    }
    bind(u, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); }

    resize() {
      const c = this.canvas, cap = this.small ? 1.75 : 2, dpr = Math.min(window.devicePixelRatio || 1, cap) * this.scale, w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    }

    /* view: { t:[x,y,z], yaw, pitch, r, area:[cx,cy,fw,fh] } – area = Bildausschnitt (−1…1), in den die Kugel mit Radius r passt */
    render(view, state) {
      const gl = this.gl; if (this.lost || gl.isContextLost()) return; this.resize();
      const w = this.canvas.width, h = this.canvas.height, asp = w / h, fov = 0.42, tn = Math.tan(fov / 2), [cx, cy, fw, fh] = view.area;
      this.pose(state.open, state.light);
      const dist = Math.max(view.r / (tn * fh), view.r / (tn * asp * fw)), cp = Math.cos(view.pitch), dir = [cp * Math.sin(view.yaw), Math.sin(view.pitch), cp * Math.cos(view.yaw)], eye = view.t.map((x, k) => x + dir[k] * dist);
      const S = this.sphere(), far = Math.hypot(...sub(eye, S.c)) + S.r * 1.6, near = Math.max(1, dist * 0.12), vp = mul(persp(fov, asp, near, far), look(eye, view.t, [0, 1, 0]));
      /* Studio dreht zu 70 % mit der Kamera, so bleiben Reflexe lebendig und das Führungslicht vorn */
      const ya = view.yaw * 0.7 + (state.lightYaw || 0), cs = Math.cos(ya), sn = Math.sin(ya), K = [-0.5376, 0.6272, 0.5636], L = [K[0] * cs + K[2] * sn, K[1], -K[0] * sn + K[2] * cs];
      const floor = this.model.floor, fade = floor === undefined ? 0 : Math.max(0, 1 - this.open * 3.2) * (state.floor === undefined ? 1 : state.floor);
      const shR = S.r * 1.02, svp = mul(ortho(shR, 0, shR * 4), look(S.c.map((x, k) => x + L[k] * shR * 2), S.c, [0, 1, 0]));

      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.f); gl.viewport(0, 0, this.shadow.size, this.shadow.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.cullFace(gl.BACK); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      gl.bindVertexArray(this.vao); gl.useProgram(this.pDepth.p); this.bind(0, this.tParts); gl.uniform1i(this.pDepth.u.uParts, 0); gl.uniformMatrix4fv(this.pDepth.u.uVP, false, svp); gl.drawElements(gl.TRIANGLES, this.solid, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const u = this.pMain.u, taps = this.small ? 6 : 12, shRad = 0.0034 * (30 / Math.max(30, S.r)) + 0.0012;
      const common = (q) => { gl.uniformMatrix4fv(q.uVP, false, vp); gl.uniform2f(q.uShift, cx, cy); gl.uniform3fv(q.uL, L); this.bind(5, this.shadow.t); gl.uniform1i(q.uSh, 5); gl.uniformMatrix4fv(q.uShVP, false, svp); gl.uniform1f(q.uShR, shRad); gl.uniform1i(q.uTaps, taps); };
      gl.useProgram(this.pMain.p); common(u); this.bind(0, this.tParts); this.bind(1, this.ao[0]); this.bind(2, this.ao[1]); this.bind(3, this.tPrint); gl.uniform1i(u.uParts, 0); gl.uniform1i(u.uAO0, 1); gl.uniform1i(u.uAO1, 2); gl.uniform1i(u.uTex, 3);
      gl.uniform1f(u.uOpen, this.open); gl.uniform3fv(u.uCam, eye); gl.uniformMatrix3fv(u.uStudio, false, [cs, 0, sn, 0, 1, 0, -sn, 0, cs]); gl.uniform1f(u.uFilm, (this.spin * (this.model.filmSpeed || 0)) % 80); gl.uniform1f(u.uGlow, state.glow || 0);
      gl.drawElements(gl.TRIANGLES, this.solid, gl.UNSIGNED_INT, 0);
      gl.enable(gl.BLEND);
      if (fade > 0.01) { const q = this.pFloor.u; gl.useProgram(this.pFloor.p); common(q); gl.uniform4f(q.uF, this.model.floorAt ? this.model.floorAt[0] : 0, floor, this.model.floorAt ? this.model.floorAt[1] : 0, this.model.floorR || 40); gl.uniform1f(q.uFade, fade); gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.CULL_FACE); }
      if (this.glass.length) {
        gl.useProgram(this.pMain.p); gl.bindVertexArray(this.vao); gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        this.glass.map((p) => { const b = p.id * 16, c = p.mid.map((x, k) => x + this.pd[b + k * 4 + 3]); return [p, dot(sub(c, eye), dir)]; }).sort((a, b) => a[1] - b[1]).forEach(([p]) => gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, p.first * 4));
      }
      gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    }
  }
  AF.Stage = Stage; AF.smooth = smooth; AF.rotAbout = rotAbout;
})();
