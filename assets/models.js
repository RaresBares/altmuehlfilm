/* =========================================================
   Altmühlfilm – Modelle
   Alles aus Grundkörpern im Code gebaut (Baukasten: engine.js).
   Jedes Modell liefert { parts, print(), floor … }.
   Ein Teil: { geo, group, out:[x,y,z] (Weg in der Explosion),
               at (Reihenfolge 0…1), spin, turn, glass }
   ========================================================= */
(function () {
  'use strict';
  const AF = (window.AF = window.AF || {});
  const { circle, roundRect, capsule, sector, gearOutline, extrude, lathe, cyl, rbox, curve, tube, ribbon, loft, screw, group, seg, quality } = AF.G;
  const M = AF.M, PI = Math.PI, TAU = PI * 2;
  const SERIF = '"Young Serif", Georgia, serif', SANS = '"Hanken Grotesk", system-ui, sans-serif';

  /* Aufdruck-Atlas 1024×1024: Ausschnitt [x, y, w, h] in Pixeln (y von oben) auf ein Rechteck der Ebene legen */
  const decal = (geo, px, rect) => geo.map((x, y) => [(px[0] + (x - rect[0]) / rect[2] * px[2]) / 1024, 1 - (px[1] + (1 - (y - rect[1]) / rect[3]) * px[3]) / 1024]);
  const plate = (w, h, px, o) => { o = o || {}; const g = decal(extrude(roundRect(w, h, o.r || 0.3), o.d || 0.12, { mat: o.side === undefined ? M.PRINT : o.side, cap: M.PRINT }), px, [-w / 2, -h / 2, w, h]); return g; };
  const text = (c, s, x, y, font, color, o) => { o = o || {}; c.font = font; c.fillStyle = color; c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; if ('letterSpacing' in c) c.letterSpacing = (o.ls || 0) + 'px'; c.fillText(s, x, y); if ('letterSpacing' in c) c.letterSpacing = '0px'; };
  const arcText = (c, s, cx, cy, r, a0, step) => { [...s].forEach((ch, k) => { c.save(); c.translate(cx, cy); c.rotate(a0 + k * step); c.fillText(ch, 0, -r); c.restore(); }); };
  const logo = (c, x, y, r, bg, wave) => { /* Marke: halbe Sonne über der Altmühl */
    c.save(); c.translate(x, y); c.scale(r / 24, r / 24); c.fillStyle = bg; c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.fill(); c.fillStyle = '#E39A2D'; c.beginPath(); c.arc(0, 2, 10, PI, 0); c.fill();
    c.strokeStyle = wave; c.lineCap = 'round'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-15, 7); c.bezierCurveTo(-10, 4, -5, 10, 0, 7); c.bezierCurveTo(5, 4, 10, 10, 15, 7); c.stroke(); c.globalAlpha = 0.55; c.lineWidth = 2; c.beginPath(); c.moveTo(-11, 12.5); c.bezierCurveTo(-7.3, 10.5, -3.7, 14.5, 0, 12.5); c.bezierCurveTo(3.7, 10.5, 7.3, 14.5, 11, 12.5); c.stroke(); c.restore(); };

  /* ---------------------------------------------------------
     Filmkamera auf Holzstativ
     Objektivachse zeigt nach −x, Bedienseite (Tür) nach +z.
     Baugruppen: optik · gehaeuse · werk · film (+ band) · stativ
     --------------------------------------------------------- */
  AF.camera = function () {
    const parts = [], add = (g, group_, out, at, o) => { parts.push(Object.assign({ geo: g, group: group_, out, at: at || 0 }, o || {})); return parts[parts.length - 1]; };
    const X = { axis: 'x' }, Z = { axis: 'z' };
    /* Drehteil entlang der Objektivachse: Profil [[r, f], …], f = Abstand nach vorn */
    const front = (prof, o) => lathe(prof.map((p) => [p[0], -p[1], p[2]]).reverse(), Object.assign({ axis: 'x' }, o));
    /* geriffelter Ring entlang der Objektivachse */
    const knurl = (r, bore, f0, f1, n, d, mat) => { const o = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, s = TAU / n; o.push([r * Math.cos(a - s * 0.32), r * Math.sin(a - s * 0.32)], [r * Math.cos(a + s * 0.1), r * Math.sin(a + s * 0.1)], [(r - d) * Math.cos(a + s * 0.26), (r - d) * Math.sin(a + s * 0.26)], [(r - d) * Math.cos(a + s * 0.52), (r - d) * Math.sin(a + s * 0.52)]); } return extrude(o, f1 - f0, { holes: [circle(bore, seg(40))], bevel: 0.1, mat, crease: 0.5, fine: 5 }).ry(-PI / 2).t(-f0, 0, 0); };

    /* ── Gehäuse ── */
    const tray = group(
      extrude(roundRect(15, 15, 2.4), 0.9, { bevel: 0.28, mat: M.PAINT }).t(0, 0, -4.5),
      extrude(roundRect(15, 15, 2.4), 7.3, { holes: [roundRect(13.3, 13.3, 1.7)], mat: M.PAINT }).t(0, 0, -3.65),
      extrude(roundRect(15.3, 15.3, 2.55), 0.32, { holes: [roundRect(13.3, 13.3, 1.7)], bevel: 0.1, mat: M.ALU }).t(0, 0, 3.36),
      extrude(roundRect(15.3, 15.3, 2.55), 0.32, { holes: [roundRect(14.6, 14.6, 2.2)], bevel: 0.1, mat: M.ALU }).t(0, 0, -3.62),
      rbox(12.6, 1, 6.6, 0.25, { mat: M.ALU }).t(0, -7.75, 0),
      rbox(8.2, 0.7, 5.8, 0.25, { mat: M.ALU }).t(0, 7.65, 0));
    [[-3.3, -2.2], [3.3, -2.2], [-3.3, 2.2], [3.3, 2.2]].forEach(([x, z]) => tray.add(screw(0.28, M.STEEL, M.BLACK).rx(-PI / 2).t(x, 8, z)));
    add(tray, 'gehaeuse', [0, 0, -7], 0.25);
    const face = group(extrude(roundRect(7.8, 10.6, 1.4), 0.75, { holes: [circle(2.6, seg(40))], bevel: 0.16, mat: M.ALU }).ry(-PI / 2).t(-7.4, 0, 0));
    [[-4.5, -3], [-4.5, 3], [4.5, -3], [4.5, 3]].forEach(([y, z]) => face.add(screw(0.34, M.STEEL, M.BLACK).ry(-PI / 2).t(-8.15, y, z)));
    add(face, 'gehaeuse', [-3.6, 0, 0], 0.3);

    const door = group(
      extrude(roundRect(15, 15, 2.4), 0.95, { bevel: 0.3, mat: M.PAINT }).t(0, 0, 3.7),
      extrude(roundRect(12.4, 8.2, 1), 0.3, { bevel: 0.12, mat: M.ALU }).t(0, -1.9, 4.6),
      extrude(roundRect(11.7, 7.5, 0.75), 0.34, { bevel: 0.1, mat: M.LEATHER }).t(0, -1.9, 4.65),
      cyl(2.35, 0, 0.5, { axis: 'z', mat: M.BRASS, bevel: 0.14 }).t(-3.1, -1.9, 4.8),
      decal(extrude(circle(2.05, seg(48)), 0.1, { mat: M.PRINT }), [32, 32, 320, 320], [-2.05, -2.05, 4.1, 4.1]).t(-3.1, -1.9, 5.25),
      rbox(7.9, 1.5, 0.3, 0.12, { mat: M.BRASS }).t(-1.6, 4.55, 4.72),
      plate(7.5, 1.14, [32, 384, 750, 114], { r: 0.12 }).t(-1.6, 4.55, 4.82));
    [[-6.3, 6.3], [6.3, 6.3], [-6.3, -6.55], [6.3, -6.55]].forEach(([x, y]) => door.add(screw(0.42, M.STEEL, M.BLACK).rz(x + y).t(x, y, 4.6)));
    door.add(cyl(0.95, 0, 0.8, { axis: 'z', mat: M.ALU }).t(4.9, 4.55, 4.6), rbox(2.1, 0.5, 0.45, 0.14, { mat: M.ALU }).rz(0.5).t(4.9, 4.55, 5.5));
    [-4.2, 4.2].forEach((y) => door.add(cyl(0.42, -1.3, 1.3, { mat: M.STEEL }).t(7.55, y, 4.3)));
    add(door, 'gehaeuse', [0.5, 0, 15], 0, { tag: 'tuer', turn: { axis: [0, 1, 0], w: 0.42, o: [7.5, 0, 4.2] } });

    add(group(lathe([[0, 7.4], [1.7, 7.4], [1.7, 8.6], [1.35, 8.9], [1.35, 12.2], [1.6, 12.4], [1.6, 13], [1.35, 13], [0, 13]], { axis: 'x', mat: M.BLACK, seg: seg(36) }), lathe([[1.62, 9.6], [1.8, 9.7], [1.8, 10.5], [1.62, 10.6]], { axis: 'x', mat: M.BRASS, seg: seg(36) })).t(0, 3.9, -0.6), 'gehaeuse', [5, 0, 0], 0.15);
    add(lathe([[0, 13.1], [1.5, 13.1], [1.6, 13.4], [2.4, 15.2], [2.5, 15.6], [2.2, 15.5], [1.2, 13.7], [0, 13.7, M.GLASS]], { axis: 'x', mat: M.RUBBER, seg: seg(36) }).t(0, 3.9, -0.6), 'gehaeuse', [9, 0, 0], 0);

    /* ── Werk ── */
    const S1 = [-1.4, 3.1], S2 = [-1.4, -3.1], C = [2.87, 0], mod = 0.22, phi = Math.atan2(S1[1] - C[1], S1[0] - C[0]), TC = 28, TS = 20;
    const wheel = (teeth, th, mat, holes, r) => { const h = [circle(0.45, seg(16))]; for (let k = 0; k < holes; k++) { const a = (k + 0.5) / holes * TAU; h.push(circle(r, seg(16), Math.cos(a) * teeth * mod * 0.29, Math.sin(a) * teeth * mod * 0.29)); } return group(extrude(gearOutline(teeth, mod), th, { holes: h, bevel: 0.07, mat, crease: 0.35, fine: 3 }), cyl(0.95, -0.15, th + 0.45, { axis: 'z', mat, bore: 0.4 })); };
    add(group(wheel(TC, 0.7, M.BRASS, 5, 0.62)).t(C[0], C[1], -2.6), 'werk', [3.5, 0, 2.2], 0.15, { spin: { axis: [0, 0, 1], o: [C[0], C[1], 0], k: 1, phase: phi } });
    const ph = (p) => { const f = Math.atan2(p[1] - C[1], p[0] - C[0]); return f + PI + PI / TS + (f - phi) * TC / TS; };
    [[S1, 1], [S2, -1]].forEach(([p, s]) => {
      add(group(wheel(TS, 0.6, M.DARK, 0, 0)).t(p[0], p[1], -2.55), 'werk', [-1.5, 1.6 * s, 2.2], 0.12, { spin: { axis: [0, 0, 1], o: [p[0], p[1], 0], k: -TC / TS, phase: ph(p) } });
      const drum = lathe([[0, -1.75], [1.55, -1.75], [1.7, -1.6], [1.7, -1.05], [1.4, -0.9], [1.4, 0.9], [1.7, 1.05], [1.7, 1.6], [1.55, 1.75], [0, 1.75]], { axis: 'z', mat: M.ALU, seg: seg(36) });
      for (let k = 0; k < 14; k++) for (const z of [-1.33, 1.33]) drum.add(rbox(0.36, 0.3, 0.28, 0.08, { mat: M.STEEL, seg: 1 }).t(1.78, 0, z).rz(k / 14 * TAU));
      drum.add(cyl(0.5, -2.6, 2.3, { axis: 'z', mat: M.STEEL }), screw(0.42, M.BRASS, M.BLACK).t(0, 0, 2.3));
      add(drum.t(p[0], p[1], 0), 'werk', [-1.5, 1.6 * s, 7], 0.08, { spin: { axis: [0, 0, 1], o: [p[0], p[1], 0], k: -TC / TS } });
    });
    const gate = group(extrude(roundRect(4.2, 5.6, 0.4), 0.55, { holes: [roundRect(1.7, 1.3, 0.15)], bevel: 0.1, mat: M.DARK }), extrude(roundRect(3.6, 5, 0.3), 0.35, { holes: [roundRect(1.7, 1.3, 0.15)], bevel: 0.08, mat: M.BRASS }).t(0, 0, 0.55)); [-2.1, 2.1].forEach((y) => gate.add(screw(0.24, M.STEEL, M.BLACK).t(1.2, y, 0.9), screw(0.24, M.STEEL, M.BLACK).t(-1.2, y, 0.9)));
    add(gate.ry(-PI / 2).t(-4.4, 0, 0), 'werk', [-4.4, -2.5, 4.5], 0.2);
    const shutter = group(extrude(sector(0.4, 4.1, 0, PI * 1.06), 0.16, { mat: M.STEEL, bevel: 0.04 }), extrude(sector(0.4, 2, PI * 1.02, PI * 2.04), 0.16, { mat: M.STEEL, bevel: 0.04 }), cyl(0.7, -0.2, 0.5, { axis: 'z', mat: M.BRASS })).ry(-PI / 2).t(-5.9, 0, 0);
    add(shutter, 'werk', [-4.6, 0, 4.5], 0.25, { spin: { axis: [1, 0, 0], o: [0, -0.4, 0], k: 3 } });
    const motor = group(cyl(1.5, -3.4, 1.2, Object.assign({ mat: M.DARK }, X)), cyl(0.35, -4.6, 1.8, Object.assign({ mat: M.STEEL }, X)));
    for (let k = 0; k < 7; k++) motor.add(lathe([[1.5, -2.7 + k * 0.48], [1.66, -2.6 + k * 0.48], [1.66, -2.38 + k * 0.48], [1.5, -2.28 + k * 0.48]], { axis: 'x', mat: M.COPPER, seg: seg(32) }));
    add(motor.t(3.6, -4.7, 1), 'werk', [3.5, -3.4, 6], 0.1);
    [[-4.4, 4.7], [-4.4, -4.9], [1.7, 5.1], [2.2, -2.7]].forEach(([x, y], k) => add(group(lathe([[0, -1.8], [0.75, -1.8], [0.75, -1.4], [0.5, -1.2], [0.5, 1.2], [0.75, 1.4], [0.75, 1.8], [0, 1.8]], { axis: 'z', mat: k > 1 ? M.STEEL : M.BRASS, seg: seg(20) }), cyl(0.2, -3.6, -1.7, { axis: 'z', mat: M.STEEL })).t(x, y, 0), 'werk', [x * 0.35, y * 0.35, 8.5], 0.05));
    /* Handkurbel: dreht auf der Welle des großen Zahnrads */
    add(group(cyl(0.42, 4.4, 6.9, { axis: 'z', mat: M.STEEL }), cyl(0.95, 5.55, 6.6, { axis: 'z', mat: M.BRASS }),
      extrude(capsule(0, 0, 0, -4.7, 0.62, 0.5), 0.42, { bevel: 0.13, mat: M.STEEL }).t(0, 0, 6.2),
      cyl(0.25, 6.4, 7.2, { axis: 'z', mat: M.STEEL }).t(0, -4.7, 0),
      lathe([[0, 7], [0.5, 7], [0.62, 7.3], [0.78, 8.6], [0.72, 9.7], [0.5, 10.1], [0, 10.2]], { axis: 'z', mat: M.WOOD, seg: seg(24) }).t(0, -4.7, 0)).t(C[0], C[1], 0), 'gehaeuse', [1.2, 0, 21], 0, { spin: { axis: [0, 0, 1], o: [C[0], C[1], 0], k: 1 } });

    /* ── Optik ── */
    const F = 0.86;                                         // Staffelung der Auszugswege
    const mount = front([[2.6, 8.1], [3.5, 8.1], [3.6, 8.2], [3.6, 8.9], [3.5, 9], [2.6, 9], [2.6, 8.1]], { mat: M.STEEL });
    for (let k = 0; k < 6; k++) mount.add(screw(0.26, M.DARK, M.BLACK).t(3.1 * Math.cos(k / 6 * TAU + 0.3), 3.1 * Math.sin(k / 6 * TAU + 0.3), 0).ry(-PI / 2).t(-9, 0, 0));
    add(mount, 'optik', [-6 * F, 0, 0], 0.34);
    const lens = (r, f0, f1, c0, c1) => { const n = seg(12), p = [[0, f0 - c0]]; for (let k = 1; k <= n; k++) { const t = k / n; p.push([r * t, f0 - c0 * (1 - t * t)]); } for (let k = n - 1; k >= 0; k--) { const t = k / n; p.push([r * t, f1 + c1 * (1 - t * t)]); } return front(p, { mat: M.GLASS, crease: 0.4 }); };
    const cell = (r, f0, f1, mat) => front([[r, f0], [r + 0.32, f0], [r + 0.32, f1], [r, f1], [r, f0]], { mat });
    add(cell(2.2, 9.1, 10.2, M.BRASS), 'optik', [-8.6 * F, 0, 0], 0.32); add(lens(2.2, 9.45, 9.85, 0.5, 0.55), 'optik', [-8.6 * F, 0, 0], 0.32, { glass: true });
    const rear = group(front([[2.6, 9], [2.95, 9], [3.05, 9.15], [3.05, 10.6], [3.3, 11], [2.6, 11], [2.6, 9]], { mat: M.BLACK }));
    add(rear, 'optik', [-11.4 * F, 0, 0], 0.28);
    const iris = extrude(circle(2.75, seg(48)), 0.14, { holes: [circle(1.25, 8)], mat: M.DARK }); for (let k = 0; k < 8; k++) iris.add(rbox(1.7, 0.06, 0.06, 0.02, { mat: M.STEEL, seg: 1 }).rz(0.7).t(1.95, 0.2, 0.16).rz(k / 8 * TAU));
    add(iris.ry(-PI / 2).t(-11.4, 0, 0), 'optik', [-13.4 * F, 0, 0], 0.25);
    const ap = knurl(3.55, 2.8, 11, 12.05, Math.round(48 * quality()), 0.1, M.ALU); add(ap, 'optik', [-15.4 * F, 0, 0], 0.22);
    add(cell(2.65, 12.2, 13.2, M.BRASS), 'optik', [-17.6 * F, 0, 0], 0.18); add(lens(2.65, 12.5, 12.9, 0.7, -0.35), 'optik', [-17.6 * F, 0, 0], 0.18, { glass: true });
    const focus = group(front([[2.95, 12.05], [3.55, 12.05], [3.6, 12.15], [3.6, 14.7], [3.55, 14.8], [2.95, 14.8], [2.95, 12.05]], { mat: M.BLACK }), knurl(4, 3.5, 12.45, 13.95, Math.round(32 * quality()), 0.22, M.RUBBER));
    for (let k = 0; k < 40; k++) { const big = k % 5 === 0; focus.add(rbox(big ? 0.42 : 0.26, 0.07, 0.07, 0.02, { mat: big ? M.AMBER : M.CREAM, seg: 1 }).t(-14.4 + (big ? 0 : 0.08), 3.6, 0).rx(k / 40 * TAU)); }
    add(focus, 'optik', [-20.6 * F, 0, 0], 0.12);
    add(front([[3.4, 14.8], [4.15, 14.8], [4.25, 14.9], [4.25, 15.15], [4.15, 15.25], [3.4, 15.25], [3.4, 14.8]], { mat: M.AMBER }), 'optik', [-22.4 * F, 0, 0], 0.08);
    add(front([[3.4, 15.25], [4.3, 15.25], [4.75, 16.4], [4.8, 16.6], [4.8, 18.1], [4.65, 18.25], [4.45, 18.25], [4.35, 17.4], [3.9, 17.1], [3.4, 15.25]], { mat: M.BLACK }), 'optik', [-24.6 * F, 0, 0], 0.05);
    add(lens(3.85, 16.2, 16.7, 0.4, 1.05), 'optik', [-27.2 * F, 0, 0], 0.03, { glass: true });
    const ring = decal(extrude(circle(4.4, seg(56)), 0.12, { holes: [circle(3.55, seg(48))], mat: M.BLACK, cap: M.PRINT }), [384, 32, 320, 320], [-4.4, -4.4, 8.8, 8.8]).ry(-PI / 2).t(-17.25, 0, 0);
    add(ring, 'optik', [-28.4 * F, 0, 0], 0.02);
    /* Kompendium (Gegenlichtblende) */
    const rr = (w, h, r) => roundRect(w, h, r, seg(5));
    const mb = group(extrude(rr(10.6, 11.2, 0.9), 0.6, { holes: [circle(4.6, seg(44))], bevel: 0.14, mat: M.BLACK }).t(0, 0, 18.3),
      loft([[rr(10.4, 10.2, 0.8), 18.8], [rr(15, 12.4, 0.8), 23.4]], { mat: M.BLACK }), loft([[rr(9.9, 9.7, 0.7), 18.95], [rr(14.6, 12, 0.7), 23.4]], { mat: M.RUBBER, flip: true }), extrude(rr(15.3, 12.7, 0.9), 0.4, { holes: [rr(14.4, 11.8, 0.7)], bevel: 0.12, mat: M.ALU }).t(0, 0, 23.2),
      rbox(6.4, 1.3, 0.9, 0.2, { mat: M.ALU }).t(0, -6.2, 18.6)).ry(-PI / 2);
    add(mb, 'optik', [-32 * F, 0, 0], 0);
    const rods = group(); [-2.4, 2.4].forEach((z) => rods.add(cyl(0.34, -20.4, 4, { axis: 'x', mat: M.STEEL }).t(0, -9.05, z), rbox(1.2, 1.5, 1.4, 0.2, { mat: M.ALU }).t(-4.6, -8.9, z)));
    rods.add(rbox(0.9, 2.4, 6.2, 0.25, { mat: M.ALU }).t(-18.7, -8.3, 0));
    add(rods, 'optik', [-6, -3, 0], 0.2);

    /* ── Film ── */
    const R1 = [-7.4, 15.6], R2 = [7.4, 15.6];              // Vorrat vorn, Aufwicklung hinten
    const arm = group(extrude(capsule(-2.6, 7.4, R1[0], R1[1], 1.5, 0.95), 0.7, { bevel: 0.16, mat: M.DARK }), extrude(capsule(2.6, 7.4, R2[0], R2[1], 1.5, 0.95), 0.7, { bevel: 0.16, mat: M.DARK }), rbox(9, 1.4, 1.2, 0.25, { mat: M.ALU }).t(0, 8.2, 0.3)).t(0, 0, -3.5);
    [R1, R2].forEach(([x, y]) => arm.add(cyl(1.05, -3.7, -2.5, { axis: 'z', mat: M.ALU }).t(x, y, 0), cyl(0.42, -2.6, 2.7, { axis: 'z', mat: M.STEEL }).t(x, y, 0)));
    add(arm, 'film', [0, 2.4, -7], 0.12);
    [[R1, 5.75, -1, 0.75], [R2, 4.7, 1, 0.95]].forEach(([c, pack, s, k]) => {
      const holes = [circle(0.5, seg(16))]; for (let q = 0; q < 5; q++) { const a = q / 5 * TAU + 0.3, mid = 4, hw = 0.42; const o = []; const n = seg(8); for (let z = 0; z <= n; z++) { const w = a - hw + 2 * hw * z / n; o.push([(mid + 1.35) * Math.cos(w), (mid + 1.35) * Math.sin(w)]); } for (let z = n; z >= 0; z--) { const w = a - hw * 0.8 + 1.6 * hw * z / n; o.push([(mid - 1.45) * Math.cos(w), (mid - 1.45) * Math.sin(w)]); } holes.push(o); }
      const flange = () => group(extrude(circle(6.7, seg(72)), 0.2, { holes, bevel: 0.06, mat: M.SPUN, fine: 1.9 }), lathe([[6.45, 0], [6.7, -0.06], [6.86, 0.1], [6.7, 0.26], [6.45, 0.2]], { axis: 'z', mat: M.STEEL, seg: seg(72) }));
      const sp = { axis: [0, 0, 1], o: [c[0], c[1], 0], k, phase: s > 0 ? 0.5 : 0 };
      add(flange().t(c[0], c[1], -2.05).map(() => c), 'film', [s * 2.4, 3.6, -2.5], 0.1, { spin: sp });
      add(group(lathe([[1.7, -1.7], [pack - 0.05, -1.7], [pack, -1.6], [pack, 1.6], [pack - 0.05, 1.7], [1.7, 1.7]], { axis: 'z', mat: M.WOUND, seg: seg(64) }), cyl(1.75, -1.75, 1.75, { axis: 'z', mat: M.BLACK, bore: 0.5 })).t(c[0], c[1], 0).map(() => [c[0], c[1]]), 'film', [s * 2.4, 3.6, 2.6], 0.06, { spin: sp });
      add(flange().t(c[0], c[1], 1.85).map(() => c), 'film', [s * 2.4, 3.6, 8.4], 0.03, { spin: sp });
      add(group(lathe([[0.5, 2.05], [1.5, 2.05], [1.5, 2.35], [1.05, 2.6], [1.05, 3.1], [0.9, 3.25], [0, 3.3]], { axis: 'z', mat: M.BRASS, seg: seg(28) }), rbox(1.6, 0.34, 0.3, 0.1, { mat: M.BRASS }).t(0, 0, 3.35)).t(c[0], c[1], 0), 'film', [s * 2.4, 3.6, 13], 0, { spin: sp });
    });
    const tan = (c, r, a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)], run = [];
    for (let a = PI * 0.72; a > -0.28; a -= 0.2) run.push(tan(R1, 5.9, a));
    run.push([-1.7, 11.2], [-1.65, 8.6], [-3.1, 6], [-3.7, 5.1], [-3.55, 3.9], [-2.75, 4.35], [-1.4, 4.95], [0.25, 4.3], [0.55, 3], [-0.6, 2.1], [-2.2, 2.3], [-3.5, 1.9], [-3.75, 0.8], [-3.75, -0.8], [-3.5, -1.9], [-2.2, -2.2], [-0.6, -2], [0.6, -3], [0.2, -4.4], [-1.4, -4.95], [-0.2, -5.6], [3.2, -5.2], [4.9, -2], [4.4, 3], [2.4, 6], [1.75, 8.6], [1.9, 11.6]);
    for (let a = PI + 0.2; a > PI * 0.25; a -= 0.2) run.push(tan(R2, 4.85, a));
    add(ribbon(curve(run, quality() > 0.8 ? 7 : 4), 3.2, 0.09, { mat: M.FILM }), 'band', [0, 3.6, 5.2], 0.05);

    /* ── Stativ ── */
    add(group(rbox(9.6, 0.9, 6.4, 0.25, { mat: M.ALU }).t(0, -10.6, 0), rbox(4.2, 2.6, 4.6, 0.5, { mat: M.PAINT }).t(0, -12, 0), cyl(1.35, -3, 3, { axis: 'z', mat: M.BRASS }).t(0, -12, 0), cyl(1.0, -3.4, 3.5, { axis: 'z', mat: M.BLACK }).t(0, -12, 0)), 'stativ', [0, -2.6, 0], 0.1);
    add(group(lathe([[0, -15], [3.1, -15], [3.2, -14.9], [3.2, -13.9], [3, -13.7], [0, -13.7]], { mat: M.PAINT }), lathe([[3.2, -14.6], [3.32, -14.5], [3.32, -14.1], [3.2, -14]], { mat: M.BRASS })), 'stativ', [0, -4.6, 0], 0.15);
    const h0 = [1.5, -12.3, 2.8], h1 = [15.5, -18.8, 8.2], along = (t) => h0.map((x, k) => x + (h1[k] - x) * t);
    add(group(tube([h0, along(0.6), along(0.75)], 0.32, { mat: M.STEEL }), tube([along(0.62), along(0.66), along(0.96), along(1)], 0.62, { mat: M.RUBBER, seg: seg(16) }), tube([along(0.6), along(0.625)], 0.72, { mat: M.BRASS, seg: seg(16) })), 'stativ', [7, -4, 3], 0.05);
    const crown = group(lathe([[0, -18.4], [2.1, -18.4], [2.3, -18.2], [3.4, -16.2], [3.5, -15.9], [3.5, -15.2], [3.35, -15.05], [0, -15.05]], { mat: M.ALU })); const az = [0.42, 0.42 + TAU / 3, 0.42 + TAU * 2 / 3];
    az.forEach((a) => crown.add(rbox(2.3, 1.5, 2.6, 0.3, { mat: M.ALU }).t(3.6, -16.5, 0).ry(-a)));
    add(crown, 'stativ', [0, -7, 0], 0.2);
    az.forEach((a) => {
      const L = 30, tilt = 0.40, w = [Math.cos(a), 0, Math.sin(a)], place = (g) => g.rz(tilt).t(4.3, -16.7, 0).ry(-a), wood = (g) => g.map((x, y, z) => [x + z * 1.3, y]);
      const up = group(); [-1.45, 1.45].forEach((z) => up.add(wood(rbox(1.15, 17, 0.75, 0.16, { mat: M.WOOD })).t(0, -8.2, z)));
      up.add(cyl(0.34, -2.1, 2.1, { axis: 'z', mat: M.BRASS }), rbox(1.5, 0.8, 3.9, 0.15, { mat: M.ALU }).t(0, -16.4, 0), rbox(1.3, 0.6, 2.4, 0.12, { mat: M.BRASS }).t(0, -8, 0), cyl(0.55, 1.9, 2.9, { axis: 'z', mat: M.BRASS }).t(0, -16.4, 0));
      add(place(up), 'stativ', [w[0] * 5, -12, w[2] * 5], 0.22);
      const low = group(wood(rbox(1.05, 17, 1.7, 0.18, { mat: M.WOOD })).t(0, -18.2, 0), rbox(1.3, 1.6, 1.95, 0.2, { mat: M.ALU }).t(0, -26.4, 0), lathe([[0, -L], [0.12, -L + 0.1], [0.55, -27.6], [0.55, -27], [0, -27]], { mat: M.STEEL, seg: seg(20) }), lathe([[0, -28.6], [1, -28.6], [1.1, -28.4], [0.7, -27.3], [0, -27.3]], { mat: M.RUBBER, seg: seg(20) }));
      add(place(low), 'stativ', [w[0] * 9, -20, w[2] * 9], 0.28);
    });

    return {
      parts, filmSpeed: -2.6, floor: -44.4, floorAt: [0, 0], floorR: 46,
      print(c) {
        logo(c, 192, 192, 160, '#143D33', '#FAF6EE');
        c.fillStyle = '#0c0f0e'; c.fillRect(384, 32, 320, 320); c.fillStyle = '#efe6d2'; c.font = '600 17px ' + SANS; c.textAlign = 'center'; c.textBaseline = 'middle';
        const s = 'ALTMÜHLFILM  ·  GUNZENHAUSEN  ·  WEB  ·  SICHERHEIT  ·  FILM  ·  '; arcText(c, s, 544, 192, 144, 0, TAU / s.length);
        c.fillStyle = '#12382f'; c.fillRect(32, 384, 750, 114); text(c, 'ALTMÜHLFILM', 215, 443, '42px ' + SERIF, '#f3dcb0', { ls: 2 }); text(c, 'GUNZENHAUSEN', 580, 443, '600 28px ' + SANS, '#f3dcb0', { ls: 5 }); c.fillStyle = '#d9a04c'; c.fillRect(392, 420, 3, 46);
      },
    };
  };

  /* Kleine Helfer für die Kurzmodelle der Unterseiten */
  const kit = () => { const parts = []; return { parts, add: (geo, out, at, o) => { parts.push(Object.assign({ geo, group: 'a', out, at: at || 0 }, o || {})); } }; };
  const bar = (w, h, d, mat) => extrude(capsule(-(w - h) / 2, 0, (w - h) / 2, 0, h / 2), d, { bevel: Math.min(0.08, h * 0.2), mat });

  /* ---------------------------------------------------------
     Website: Browserfenster und Handy aus Einzelteilen
     --------------------------------------------------------- */
  AF.website = function () {
    const { parts, add } = kit();
    add(extrude(roundRect(28, 20, 1.3), 1, { bevel: 0.25, mat: M.CREAM }).t(0, 0, -1), [0, 0, -8], 0);
    add(extrude(roundRect(26.6, 2.3, 0.75), 0.45, { bevel: 0.12, mat: M.PAINT }).t(0, 8.1, 0), [0, 7, 3], 0.05, { turn: { axis: [1, 0, 0], w: 0.5 } });
    [M.AMBER, M.CREAM, M.GREEN].forEach((m, k) => add(cyl(0.42, 0.45, 0.85, { axis: 'z', mat: m }).t(-12 + k * 1.25, 8.1, 0), [-5 + k * 0.8, 9 + k * 1.6, 8 + k * 2], 0.12));
    add(plate(15, 1.35, [32, 32, 660, 60], { r: 0.66, d: 0.3, side: M.CREAM }).t(1, 8.1, 0.45), [4, 10, 7], 0.15);
    add(extrude(roundRect(26.6, 8.6, 0.8), 0.45, { bevel: 0.12, mat: M.PAINT }).t(0, 2.3, 0), [0, 1.5, 5], 0.1, { turn: { axis: [0, 1, 0], w: -0.35 } });
    /* Relief: Sonne über der Altmühl */
    add(extrude(sector(0.01, 3.1, 0, PI), 0.7, { bevel: 0.18, mat: M.AMBER }).t(7.4, 1.6, 0.45), [9, 5, 12], 0.3, { turn: { axis: [0, 0, 1], w: 1.2 } });
    [0, 1, 2].forEach((k) => { const p = []; for (let q = 0; q <= 30; q++) { const x = 2.4 + q / 30 * 10; p.push([x, 0.9 - k * 1.05 + Math.sin(q / 30 * TAU * 1.5 + k) * 0.3, 0.75]); } add(tube(p, 0.24 - k * 0.03, { mat: M.CREAM }), [8 + k * 2, -1 - k * 1.5, 14 + k * 2], 0.34 - k * 0.03); });
    add(bar(10, 1.15, 0.4, M.CREAM).t(-7, 4.6, 0.45), [-8, 3, 10], 0.24); add(bar(7.4, 1.15, 0.4, M.CREAM).t(-8.3, 2.9, 0.45), [-10, 1.6, 12], 0.27);
    add(bar(8.6, 0.4, 0.2, M.GREEN).t(-7.7, 1.5, 0.45), [-9, 0.6, 14], 0.3);
    add(plate(5.4, 1.5, [32, 112, 270, 75], { r: 0.74, d: 0.5, side: M.AMBER }).t(-9.3, -0.5, 0.45), [-8, -2, 17], 0.4);
    const icons = [() => group(extrude([[-1.1, -0.9], [1.1, -0.9], [1.1, 0.35], [0, 1.25], [-1.1, 0.35]], 0.35, { bevel: 0.08, mat: M.GREEN })), () => extrude(gearOutline(10, 0.21), 0.35, { holes: [circle(0.42, seg(20))], bevel: 0.06, mat: M.BRASS }), () => extrude([[-0.8, -1.05], [1.15, 0], [-0.8, 1.05]], 0.35, { bevel: 0.08, mat: M.AMBER })];
    [-1, 0, 1].forEach((k) => {
      const x = k * 9.05, z = 0.5;
      add(plate(8.5, 6, [712, 32, 64, 64], { r: 0.8, d: 0.4, side: M.CREAM }).t(x, -6, 0), [k * 7, -5 - Math.abs(k), 5 + k * 1.5], 0.12, { turn: { axis: [1, 0.3 * k, 0], w: -0.6 } });
      add(icons[k + 1]().t(x - 2.6, -4.9, 0.4), [k * 9, -5, 13 + k * 2], 0.36);
      add(group(bar(3.6, 0.6, 0.18, M.GREEN).t(x + 1, -4.6, 0.4), bar(6.4, 0.32, 0.12, M.WOOD).t(x - 0.1, -6.7, 0.4), bar(5.2, 0.32, 0.12, M.WOOD).t(x - 0.7, -7.5, 0.4)), [k * 8, -7, 9 + z], 0.28);
    });
    /* Handy davor */
    add(group(extrude(roundRect(7.2, 14.4, 1.15), 0.8, { bevel: 0.2, mat: M.BLACK }), extrude(roundRect(7.3, 14.5, 1.2), 0.3, { holes: [roundRect(6.9, 14.1, 1)], bevel: 0.08, mat: M.STEEL }).t(0, 0, 0.26)).t(13, -5.4, 3.2), [9, -4, 10], 0.05, { turn: { axis: [0, 1, 0], w: 0.7 } });
    add(plate(6.5, 13.7, [712, 128, 280, 590], { r: 0.85, d: 0.06, side: M.BLACK }).t(13, -5.4, 4), [9, -4, 17], 0.2, { turn: { axis: [0, 1, 0], w: 0.7 } });
    add(extrude([[0, 0], [0.9, -2.35], [1.35, -1.45], [2.4, -2.3], [2.8, -1.85], [1.8, -0.95], [2.7, -0.55]].map(([x, y]) => [x, y]), 0.35, { bevel: 0.08, mat: M.BLACK }).t(-7.4, -0.7, 2), [6, -9, 14], 0.45);
    return {
      parts, view: { t: [1.5, -0.6, 1], yaw0: -0.75, yaw: -0.34, pitch0: 0.42, pitch: 0.14, r0: 23, r: 16.5 },
      print(c) {
        c.fillStyle = '#FAF6EE'; c.fillRect(0, 0, 1024, 1024); text(c, 'www.ihr-betrieb.de', 362, 63, '600 34px ' + SANS, '#143D33', { ls: 1 });
        c.fillStyle = '#E39A2D'; c.fillRect(32, 112, 270, 75); text(c, 'Anfragen', 167, 151, '700 36px ' + SANS, '#0d2a23');
        c.fillStyle = '#ffffff'; c.fillRect(708, 28, 72, 72);
        c.save(); c.translate(712, 128); c.fillStyle = '#FAF6EE'; c.fillRect(0, 0, 280, 590); c.fillStyle = '#143D33'; c.fillRect(0, 0, 280, 300); logo(c, 36, 44, 18, '#1f5546', '#FAF6EE'); text(c, 'Ihr Betrieb', 64, 45, '22px ' + SERIF, '#FAF6EE', { align: 'left' });
        text(c, 'Schön,', 24, 122, '44px ' + SERIF, '#FAF6EE', { align: 'left' }); text(c, 'dass Sie da', 24, 168, '44px ' + SERIF, '#FAF6EE', { align: 'left' }); text(c, 'sind.', 24, 214, '44px ' + SERIF, '#E39A2D', { align: 'left' });
        c.fillStyle = '#E39A2D'; c.beginPath(); c.roundRect(24, 246, 130, 34, 17); c.fill(); text(c, 'Anfragen', 89, 264, '700 17px ' + SANS, '#0d2a23');
        [0, 1, 2].forEach((k) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(18, 320 + k * 86, 244, 74, 12); c.fill(); c.fillStyle = ['#143D33', '#E39A2D', '#1f5546'][k]; c.beginPath(); c.roundRect(30, 332 + k * 86, 50, 50, 10); c.fill(); c.fillStyle = '#143D33'; c.fillRect(94, 340 + k * 86, 110, 10); c.fillStyle = '#c9c2b2'; c.fillRect(94, 360 + k * 86, 150, 6); c.fillRect(94, 372 + k * 86, 120, 6); }); c.restore();
      },
    };
  };

  /* ---------------------------------------------------------
     Sicherheit: Vorhängeschloss mit Zylinder, Stiften, Schlüssel
     --------------------------------------------------------- */
  AF.schloss = function () {
    const { parts, add } = kit(), o = () => roundRect(16, 13.5, 2.6);
    add(extrude(o(), 1.3, { bevel: 0.35, mat: M.PAINT }).t(0, 0, -3.1), [0, 0, -9], 0);
    add(group(extrude(o(), 3.4, { holes: [roundRect(12.6, 9.6, 1.6)], bevel: 0.05, mat: M.ALU }).t(0, 0, -1.75)), [0, 0, -3.5], 0.1);
    const front = group(extrude(o(), 1.4, { holes: [circle(2.3, seg(40), 0, -1)], bevel: 0.4, mat: M.PAINT }).t(0, 0, 1.7), lathe([[2.3, 0], [3.4, 0], [3.4, 0.35], [3.1, 0.6], [2.5, 0.6], [2.3, 0.4], [2.3, 0]], { axis: 'z', mat: M.BRASS, seg: seg(48) }).t(0, -1, 3.05));
    [[-6.2, 5], [6.2, 5], [-6.2, -5], [6.2, -5]].forEach(([x, y]) => front.add(screw(0.42, M.STEEL, M.BLACK).rz(x * y).t(x, y, 3.05))); front.add(plate(6.6, 1.2, [32, 384, 660, 120], { r: 0.2, d: 0.14, side: M.BRASS }).t(0, 4.3, 3.05)); add(front, [0, 0, 11], 0.05);
    const arc = [[-5, 2, 0], [-5, 6, 0], [-5, 9, 0]]; for (let k = 0; k <= 14; k++) { const a = PI - k / 14 * PI; arc.push([5 * Math.cos(a), 10.6 + 5 * Math.sin(a), 0]); } arc.push([5, 9, 0], [5, 7, 0], [5, 4.4, 0]);
    add(group(tube(curve(arc, 3), 1.15, { mat: M.STEEL, seg: seg(24) }), lathe([[1.17, 0], [1.4, 0], [1.4, 0.7], [1.17, 0.7]], { mat: M.BRASS, seg: seg(28) }).t(-5, 7, 0), lathe([[1.17, 0], [1.4, 0], [1.4, 0.7], [1.17, 0.7]], { mat: M.BRASS, seg: seg(28) }).t(5, 7, 0)), [0, 8, -3], 0.2);
    const slot = [[-0.28, -1.2], [0.28, -1.2], [0.28, 0.9], [-0.28, 0.9]];
    add(group(extrude(circle(2.15, seg(40)), 5, { holes: [slot], bevel: 0.14, mat: M.BRASS }).t(0, -1, -1.6)), [0, 0, 17], 0.24, { spin: { axis: [0, 0, 1], o: [0, -1, 0], k: 0 }, live: (st, e) => AF.rotAbout([0, 0, 1], -PI / 2 * AF.smooth((st.act || 0)), [0, -1, 0]) });
    [-1.6, -0.6, 0.4, 1.4].forEach((z, k) => { const h = [1.1, 1.5, 0.9, 1.3][k];
      add(group(lathe([[0, 0], [0.36, 0.3], [0.36, h + 0.2], [0, h + 0.2]], { mat: M.STEEL, seg: seg(16) }).t(0, 1.2, z)), [-6 + k * 4 - 0.6, 7.5, 6 + z], 0.34 - k * 0.02);
      const hx = []; for (let q = 0; q <= 60; q++) { const a = q / 60 * TAU * 5; hx.push([0.32 * Math.cos(a), 2.7 + q / 60 * 1.5, z + 0.32 * Math.sin(a)]); } add(tube(hx, 0.07, { mat: M.COPPER, seg: 6 }), [-6 + k * 4 - 0.6, 9.4, 6 + z], 0.38 - k * 0.02); });
    /* Schlüssel */
    const blade = [[-0.42, 0], [0.42, 0], [0.42, 6.4], [0.1, 7], [-0.42, 6.4], [-0.42, 5.9], [-0.14, 5.5], [-0.42, 5.1], [-0.42, 4.6], [-0.05, 4.2], [-0.42, 3.8], [-0.42, 3.4], [-0.2, 3.1], [-0.42, 2.8]];
    const key = group(extrude(blade.map(([x, y]) => [x * 1.35, y]), 0.34, { bevel: 0.05, mat: M.STEEL }).t(0, 0, -0.17), extrude(circle(2.5, seg(44), 0, -2.3), 0.62, { holes: [circle(0.75, seg(24), 0, -3.4)], bevel: 0.16, mat: M.AMBER }).t(0, 0, -0.31), rbox(1.7, 0.7, 0.8, 0.15, { mat: M.STEEL }).t(0, 0.15, 0));
    key.rx(-PI / 2).t(0, -1, 4.3); add(key, [0, -3, 25], 0, { live: (st, e) => { const a = AF.smooth(st.act || 0); return AF.rotAbout([0, 0, 1], -PI / 2 * a + PI / 2, [0, -1, 0]); } });
    return { parts, view: { t: [0, 2.6, 2], yaw0: -1.0, yaw: -0.5, pitch0: 0.3, pitch: 0.12, r0: 25, r: 14 }, print(c) { c.fillStyle = '#12382f'; c.fillRect(0, 0, 1024, 1024); text(c, 'GEPRÜFT', 362, 446, '64px ' + SERIF, '#f3dcb0', { ls: 8 }); } };
  };

  /* ---------------------------------------------------------
     Film: Klappe mit Filmrolle
     --------------------------------------------------------- */
  AF.klappe = function () {
    const { parts, add } = kit();
    add(group(extrude(roundRect(25, 15.5, 0.9), 1, { bevel: 0.2, mat: M.BLACK }).t(0, -3.4, -1), plate(24, 14.4, [0, 0, 1024, 614], { r: 0.5, d: 0.08, side: M.BLACK }).t(0, -3.4, 0)), [0, -4, -4], 0);
    const stripes = (n) => { const g = group(); for (let k = 0; k < n; k++) { const w = 25 / n, x = -12.5 + k * w, sk = 1.2, x1 = Math.min(12.5, x + w); const o = [[x, 0], [x1, 0], [Math.min(12.5, x1 + sk), 2.3], [Math.min(12.5, x + sk), 2.3]]; if (k === 0) o[3] = [x, 2.3]; g.add(extrude(o, 1.1, { bevel: 0.05, mat: k % 2 ? M.CREAM : M.PAINT, crease: 0.2 })); } return g; };
    add(stripes(9).t(0, 4.9, -1.05), [-3, 1.5, 5], 0.08);
    add(stripes(9).t(0, 7.4, -1.05), [2, 5, 9], 0.15, { live: (st) => AF.rotAbout([0, 0, 1], 0.52 * (1 - AF.smooth(st.act || 0)), [-11.7, 7.4, 0]) });
    add(group(extrude(roundRect(3, 5, 0.6), 0.3, { bevel: 0.1, mat: M.STEEL }).t(-11.1, 6.6, 0.05), screw(0.5, M.BRASS, M.BLACK).t(-11.7, 7.6, 0.35), screw(0.4, M.BRASS, M.BLACK).t(-10.3, 5.6, 0.35)), [-7, 3, 14], 0.2);
    const c = [10.5, -9.2, 3.4], holes = [circle(0.5, seg(16))]; for (let q = 0; q < 5; q++) holes.push(circle(1.15, seg(28), 3 * Math.cos(q / 5 * TAU + 0.3), 3 * Math.sin(q / 5 * TAU + 0.3)));
    const sp = { axis: [0, 0, 1], o: [c[0], c[1], 0], k: -0.7 }, fl = (z) => group(extrude(circle(5.2, seg(64)), 0.2, { holes, bevel: 0.06, mat: M.SPUN, fine: 1.9 }), lathe([[5, 0], [5.2, -0.06], [5.34, 0.1], [5.2, 0.26], [5, 0.2]], { axis: 'z', mat: M.STEEL, seg: seg(64) })).t(c[0], c[1], z).map(() => c);
    add(fl(1.1), [6, -4, 2], 0.1, { spin: sp }); add(group(lathe([[1.4, -1.25], [4.3, -1.25], [4.35, -1.15], [4.35, 1.15], [4.3, 1.25], [1.4, 1.25]], { axis: 'z', mat: M.WOUND, seg: seg(56) })).t(c[0], c[1], 2.6).map(() => c), [6, -4, 7], 0.08, { spin: sp }); add(fl(3.9), [6, -4, 13], 0.05, { spin: sp });
    add(lathe([[0, 4], [1.3, 4], [1.3, 4.35], [0.8, 4.6], [0.8, 5.1], [0, 5.2]], { axis: 'z', mat: M.BRASS, seg: seg(28) }).t(c[0], c[1], 0), [6, -4, 18], 0, { spin: sp });
    const run = []; for (let a = 0.6; a > -PI * 0.62; a -= 0.22) run.push([c[0] + 4.5 * Math.cos(a), c[1] + 4.5 * Math.sin(a), 2.6]); run.push([3.5, -13.4, 2.6], [-1, -11.4, 2.9], [-6, -12.6, 3.2], [-10.5, -11.2, 3.4], [-15, -12.8, 3.4], [-18.5, -11.4, 3.2]);
    add(ribbon(curve(run, quality() > 0.8 ? 7 : 4), 2.4, 0.08, { mat: M.FILM }), [-3, -7, 6], 0.12);
    return {
      parts, filmSpeed: 1.6, view: { t: [-0.8, -1.2, 0], yaw0: 0.75, yaw: 0.3, pitch0: 0.3, pitch: 0.1, r0: 24, r: 18 },
      print(c) {
        c.fillStyle = '#101513'; c.fillRect(0, 0, 1024, 614); c.strokeStyle = '#e9dfca'; c.lineWidth = 4; const L = (a, b, d, e) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); };
        L(40, 170, 984, 170); L(40, 340, 984, 340); L(350, 170, 350, 340); L(680, 170, 680, 340); const lab = (s, x, y) => text(c, s, x, y, '700 25px ' + SANS, '#E39A2D', { align: 'left', ls: 3 }), val = (s, x, y, f) => text(c, s, x, y, (f || 74) + 'px ' + SERIF, '#f6eedd', { align: 'left' });
        lab('PRODUKTION', 48, 48); val('Ihr Betrieb', 46, 115); lab('ROLLE', 48, 205); val('1', 46, 275); lab('FORMAT', 380, 205); val('9:16', 376, 275); lab('LÄNGE', 710, 205); val('30 s', 706, 275); lab('KAMERA', 48, 385); val('Altmühlfilm', 46, 455); lab('ORT', 48, 530); text(c, 'Altmühlfranken', 130, 531, '600 34px ' + SANS, '#f6eedd', { align: 'left' }); logo(c, 890, 470, 74, '#143D33', '#FAF6EE');
      },
    };
  };

  /* ---------------------------------------------------------
     Laufende Betreuung: Uhrwerk, das von selbst läuft
     --------------------------------------------------------- */
  AF.uhrwerk = function () {
    const { parts, add } = kit(), mod = 0.24;
    add(group(cyl(11.6, -3.2, -2.2, { axis: 'z', mat: M.PAINT, bevel: 0.25, seg: seg(80) }), lathe([[8.8, -2.2], [9, -2.05], [10.9, -2.05], [11, -2.2]], { axis: 'z', mat: M.ALU, seg: seg(80) })), [0, 0, -9], 0);
    add(lathe([[11.2, -3.4], [12.3, -3.4], [12.6, -3.1], [12.6, 1.6], [12.2, 2.1], [11.6, 2.1], [11.4, 1.8], [11.2, 1.8], [11.2, -3.4]], { axis: 'z', mat: M.STEEL, seg: seg(88) }), [0, 0, -4], 0.06);
    /* Räderwerk: jedes Rad greift ins nächste */
    const T = [36, 18, 26, 14], mats = [M.BRASS, M.STEEL, M.COPPER, M.BRASS], pos = [[-3, -2.6]], ang = [1.0, -0.55, -1.9]; for (let k = 1; k < 4; k++) { const d = (T[k - 1] + T[k]) * mod / 2, a = ang[k - 1]; pos.push([pos[k - 1][0] + d * Math.cos(a), pos[k - 1][1] + d * Math.sin(a)]); }
    let rot = 0, k0 = 1; pos.forEach((p, i) => {
      if (i) { const f = ang[i - 1], r = -T[i - 1] / T[i]; rot = f + PI + PI / T[i] - (f - rot) * r; k0 *= r; }
      const n = [6, 0, 5, 0][i], R = T[i] * mod / 2, h = [circle(0.5, seg(16))]; for (let q = 0; q < n; q++) { const a0 = q / n * TAU, w = TAU / n * 0.36, o = [], s = seg(8); for (let z = 0; z <= s; z++) { const a = a0 - w + 2 * w * z / s; o.push([(R - 0.85) * Math.cos(a), (R - 0.85) * Math.sin(a)]); } for (let z = s; z >= 0; z--) { const a = a0 - w * 0.7 + 1.4 * w * z / s; o.push([1.3 * Math.cos(a), 1.3 * Math.sin(a)]); } h.push(o); }
      add(group(extrude(gearOutline(T[i], mod), 0.75, { holes: h, bevel: 0.08, mat: mats[i], crease: 0.35, fine: 2 }), cyl(1, -0.2, 1.25, { axis: 'z', mat: mats[i], bore: 0.45 }), cyl(0.42, -1, 2, { axis: 'z', mat: M.STEEL }), cyl(0.24, 1.9, 2.1, { axis: 'z', mat: M.AMBER })).t(p[0], p[1], -1.4), [p[0] * 0.9, p[1] * 0.9, 1 + i * 3.2], 0.1 + i * 0.03, { spin: { axis: [0, 0, 1], o: [p[0], p[1], 0], k: k0, phase: rot } });
    });
    const br = group(extrude(capsule(pos[1][0], pos[1][1], pos[2][0], pos[2][1], 0.95), 0.4, { bevel: 0.12, mat: M.ALU }), screw(0.5, M.STEEL, M.BLACK).t(pos[1][0], pos[1][1], 0.4), screw(0.5, M.STEEL, M.BLACK).t(pos[2][0], pos[2][1], 0.4)).t(0, 0, -0.1); add(br, [4, 5, 14], 0.2);
    const dial = lathe([[9.1, 0.7], [11.2, 0.7], [11.2, 1], [9.1, 1], [9.1, 0.7]], { axis: 'z', mat: M.CREAM, seg: seg(88) }); for (let k = 0; k < 60; k++) { const b = k % 5 === 0; dial.add(rbox(b ? 1.2 : 0.5, b ? 0.3 : 0.1, 0.14, 0.04, { mat: b ? M.PAINT : M.BLACK, seg: 1 }).t(b ? 10.15 : 10.6, 0, 1.03).rz(k / 60 * TAU)); } add(dial, [0, 0, 12], 0.12);
    const hand = (l, w, z, m) => group(extrude([[-w, -1.6], [w, -1.6], [w * 0.8, l * 0.7], [0, l], [-w * 0.8, l * 0.7]], 0.2, { bevel: 0.05, mat: m }), cyl(0.75, -0.05, 0.3, { axis: 'z', mat: m })).t(0, 0, z);
    add(hand(6.3, 0.42, 1.45, M.PAINT).rz(-1.05), [0, 0, 17], 0.06, { spin: { axis: [0, 0, 1], o: [0, 0, 0], k: -0.04 } }); add(hand(9.4, 0.3, 1.8, M.AMBER).rz(0.95), [0, 0, 20], 0.04, { spin: { axis: [0, 0, 1], o: [0, 0, 0], k: -0.48 } }); add(cyl(0.5, 1.2, 2.5, { axis: 'z', mat: M.BRASS }), [0, 0, 23], 0.02);
    return { parts, view: { t: [0, 0, 0.5], yaw0: -0.95, yaw: -0.36, pitch0: 0.32, pitch: 0.14, r0: 22, r: 14.4 } };
  };
})();
