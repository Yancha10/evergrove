// Interiores variados según el tipo de edificio (Burgueira, Belesar, As Eiras y el resto de la Tierra).
// ------------------------------------------------------------------------------
// El juego construye cada interior con un «oficio» (un objeto { name, draw(d) }) que coloca los
// muebles en un cuarto de 11,6 × 9,8 m con la puerta en z = +4,7. Hasta ahora el oficio salía
// al azar de una lista fija. Este plugin mira el edificio (piedra, bloque, casa noble, cuadra,
// adega, pueblo, río cerca...) y elige entre los oficios de siempre y los nuevos de aquí.
//
// Gancho en el juego (`mw` en src/evergrove.js): `Evergrove._interior(casa, info)` devuelve
// `{ trade, title? }` o nada (y entonces se queda lo de antes). Los oficios nuevos pueden llevar
// `lvSolo` (el cuarto ya va amueblado: sin armario, cómoda ni alfombra genéricos), `lvFire`
// (luz cálida fuerte de lumbre) y `lvStone` (suelo de losas).
//
// En `d` llegan: b (muebles), g (lo que brilla), rng, objects (choques), accent, wall,
// lvZone (hueco de la escalera en casas de dos plantas: ahí no se pone nada).
// Todo es diseño propio: no reproduce casas ni datos de nadie.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;

  // ---------- utilidades ----------
  const WOOD = `#70412d`,
    WOOD2 = `#a46137`,
    BRASS = `#dea04a`,
    DARK = `#412933`,
    IRON = `#2b2624`,
    LINEN = `#f3ead6`,
    STONE = `#9a9286`;
  const hex = (c) => {
    const n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const mix = (a, b, t) => {
    const p = hex(a),
      q = hex(b),
      k = Math.max(0, Math.min(1, t));
    return `#` + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, `0`)).join(``);
  };
  const pick = (d, list) => list[(d.rng() * list.length) | 0];
  const inStair = (d, x, z) => !!d.lvZone && x > d.lvZone.x0 - 0.4 && x < d.lvZone.x1 + 0.4 && z > d.lvZone.z0 - 0.4 && z < d.lvZone.z1 + 0.4;
  // Coloca lo que dibuje `fn` en (x, z) girado `rot`; nada si cae en el hueco de la escalera.
  const at = (d, x, z, rot, fn) => {
    if (inStair(d, x, z)) return !1;
    (d.b.place([x, 0, z], [0, rot, 0]), d.g.place([x, 0, z], [0, rot, 0]));
    try {
      fn();
    } finally {
      (d.b.place([0, 0, 0]), d.g.place([0, 0, 0]));
    }
    return !0;
  };
  const solid = (d, x, z, r, h = 1.5) => inStair(d, x, z) || d.objects.push({ x, z, r, h });
  // Mueble + choque en un paso (r: radio del choque).
  const put = (d, x, z, rot, r, fn, h) => at(d, x, z, rot, fn) && solid(d, x, z, r, h);

  // ---------- piezas sueltas (en coordenadas locales: el frente mira a +z) ----------
  const P = {
    table(d, w, dp, col = WOOD2, h = 0.78) {
      d.b.box([0, h, 0], [w, 0.07, dp], col);
      for (const a of [-1, 1]) for (const c of [-1, 1]) d.b.box([a * (w / 2 - 0.08), h / 2, c * (dp / 2 - 0.08)], [0.07, h, 0.07], WOOD);
    },
    roundTable(d, r, col = WOOD2, h = 0.76) {
      (d.b.pole([0, h - 0.03, 0], [0, h + 0.03, 0], r, r, col, 14), d.b.pole([0, 0.05, 0], [0, h, 0], 0.06, 0.06, WOOD, 6), d.b.pole([0, 0, 0], [0, 0.05, 0], 0.3, 0.3, WOOD, 8));
    },
    cloth(d, w, dp, col, h = 0.82) {
      (d.b.box([0, h, 0], [w + 0.1, 0.012, dp + 0.1], col), d.b.box([0, h - 0.15, dp / 2 + 0.05], [w + 0.1, 0.3, 0.012], col), d.b.box([0, h - 0.15, -dp / 2 - 0.05], [w + 0.1, 0.3, 0.012], col));
    },
    chair(d, col = WOOD) {
      (d.b.box([0, 0.46, 0], [0.46, 0.06, 0.46], col), d.b.box([0, 0.9, -0.21], [0.46, 0.84, 0.05], col));
      for (const a of [-1, 1]) for (const c of [-1, 1]) d.b.box([a * 0.19, 0.22, c * 0.19], [0.05, 0.45, 0.05], col);
    },
    stool(d, col = WOOD2) {
      (d.b.pole([0, 0.42, 0], [0, 0.48, 0], 0.18, 0.18, col, 10));
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3;
        d.b.pole([Math.sin(a) * 0.12, 0.44, Math.cos(a) * 0.12], [Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], 0.025, 0.025, WOOD, 4);
      }
    },
    armchair(d, col) {
      const dk = mix(col, `#000000`, 0.25);
      (d.b.box([0, 0.24, 0], [0.9, 0.44, 0.85], dk), d.b.box([0, 0.5, 0.05], [0.7, 0.14, 0.72], col), d.b.box([0, 0.85, -0.36], [0.9, 0.9, 0.16], dk));
      for (const a of [-1, 1]) (d.b.box([a * 0.4, 0.62, 0], [0.14, 0.34, 0.84], dk), d.b.oval([a * 0.4, 1.25, -0.3], [0.12, 0.14, 0.12], dk, void 0, 6));
    },
    sofa(d, w, col) {
      const dk = mix(col, `#000000`, 0.25);
      (d.b.box([0, 0.24, 0], [w, 0.4, 0.9], dk), d.b.box([0, 0.75, -0.36], [w, 0.7, 0.2], dk));
      const n = Math.max(2, Math.round(w / 0.75)),
        cw = (w - 0.4) / n;
      for (let k = 0; k < n; k++) {
        const x = -w / 2 + 0.2 + cw * (k + 0.5);
        (d.b.box([x, 0.5, 0.06], [cw - 0.04, 0.14, 0.72], col), d.b.box([x, 0.82, -0.22], [cw - 0.06, 0.5, 0.14], col));
      }
      for (const a of [-1, 1]) d.b.box([a * (w / 2 - 0.1), 0.56, 0.02], [0.2, 0.3, 0.86], dk);
      for (let k = 0; k < 2; k++) d.b.box([(k ? 1 : -1) * (w / 2 - 0.45), 0.76, -0.1], [0.36, 0.34, 0.1], pick(d, [`#e8c07a`, `#f2ead8`, `#b8573f`, `#9fc2b8`, d.accent]), [0.25, 0, 0]);
    },
    shelf(d, w, h, deep = 0.34, col = WOOD) {
      (d.b.box([0, h / 2, 0], [w, h, deep], col), d.b.box([0, h / 2, 0.03], [w - 0.08, h - 0.08, deep - 0.04], mix(col, `#000000`, 0.4)));
      const rows = [];
      for (let y = 0.3; y < h - 0.2; y += 0.42) (d.b.box([0, y, 0.04], [w - 0.08, 0.035, deep - 0.06], col), rows.push(y + 0.02));
      return rows;
    },
    books(d, x0, x1, y, z = 0.05) {
      for (let x = x0; x < x1;) {
        const t = 0.05 + d.rng() * 0.06,
          h = 0.22 + d.rng() * 0.15;
        (d.rng() > 0.12 && d.b.box([x + t / 2, y + h / 2, z], [t, h, 0.22], pick(d, [`#8a3f37`, `#3e5f86`, `#c58b2e`, `#2f5d58`, `#e0c9a0`, `#5d7d3f`, `#7b4f7d`, `#a6553a`]), [0, 0, d.rng() > 0.93 ? 0.3 : 0]), (x += t + 0.008));
      }
    },
    plates(d, x0, x1, y, z = 0.08) {
      for (let x = x0 + 0.14; x < x1 - 0.1; x += 0.27) (d.b.pole([x, y, z - 0.05], [x, y + 0.24, z + 0.02], 0.12, 0.12, `#f4f1ea`, 12), d.b.ring([x, y + 0.12, z + 0.035], 0.1, 0.012, `#3e5f86`, void 0, 12));
    },
    jars(d, x0, x1, y, z = 0.05) {
      for (let x = x0 + 0.1; x < x1 - 0.05; x += 0.2 + d.rng() * 0.08) {
        const h = 0.12 + d.rng() * 0.12;
        (d.b.pole([x, y, z], [x, y + h, z], 0.06, 0.06, pick(d, [`#c9d9cf`, `#e8c07a`, `#b8573f`, `#f2ead8`, `#d7a85a`]), 8), d.b.pole([x, y + h, z], [x, y + h + 0.03, z], 0.065, 0.065, pick(d, [`#b8301f`, `#3e5f86`, `#f4f1ea`]), 8));
      }
    },
    pot(d, x, y, z, s = 1, n = 5) {
      (d.b.pole([x, y, z], [x, y + 0.36 * s, z], 0.18 * s, 0.22 * s, `#b5653f`, n > 3 ? 9 : 6), d.b.effects(0.03, 0, 1));
      for (let k = 0; k < n; k++) d.b.oval([x + (d.rng() - 0.5) * 0.3 * s, y + (0.5 + d.rng() * 0.35) * s, z + (d.rng() - 0.5) * 0.3 * s], [0.2 * s, 0.24 * s, 0.2 * s], mix(`#3f7a45`, `#8fb35a`, d.rng()), void 0, 7);
      d.b.effects();
    },
    frame(d, x, y, w, h, col) {
      (d.b.box([x, y, 0], [w + 0.1, h + 0.1, 0.04], BRASS), d.b.box([x, y, 0.025], [w, h, 0.02], col ?? mix(`#5f8a8d`, `#e7c27c`, d.rng())));
      d.b.box([x + (d.rng() - 0.5) * w * 0.3, y - h * 0.15, 0.04], [w * 0.45, h * 0.35, 0.01], mix(`#2e4f45`, `#f4dba3`, d.rng()));
    },
    clock(d, y = 2.9) {
      (d.b.pole([0, y, 0], [0, y, 0.06], 0.26, 0.26, WOOD, 16), d.b.pole([0, y, 0.06], [0, y, 0.075], 0.21, 0.21, `#f6efe2`, 16), d.b.box([0, y + 0.06, 0.085], [0.02, 0.14, 0.01], IRON), d.b.box([0.05, y, 0.085], [0.11, 0.02, 0.01], IRON));
    },
    basket(d, x, z, s = 1, fill) {
      (d.b.pole([x, 0, z], [x, 0.32 * s, z], 0.22 * s, 0.28 * s, `#b98a52`, 10), d.b.ring([x, 0.32 * s, z], 0.28 * s, 0.025, `#8a6038`, [Math.PI / 2, 0, 0], 12));
      if (fill) for (let k = 0; k < 6; k++) d.b.oval([x + (d.rng() - 0.5) * 0.3 * s, 0.32 * s + 0.04, z + (d.rng() - 0.5) * 0.3 * s], [0.08 * s, 0.07 * s, 0.08 * s], fill, void 0, 6);
    },
    // axis: «z» tumbado hacia delante, «x» tumbado de lado, «y» de pie. len: largo.
    barrel(d, x, y, z, r = 0.42, axis = `z`, len = r * 2.1) {
      const h = len / 2,
        a = axis === `z` ? [x, y + r, z - h] : axis === `x` ? [x - h, y + r, z] : [x, y, z],
        b = axis === `z` ? [x, y + r, z + h] : axis === `x` ? [x + h, y + r, z] : [x, y + len, z];
      (d.b.pole(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r * 0.9, r, `#8a5a36`, 12), d.b.pole([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b, r, r * 0.9, `#8a5a36`, 12));
      const rot = axis === `z` ? void 0 : axis === `x` ? [0, Math.PI / 2, 0] : [Math.PI / 2, 0, 0];
      for (const t of [0.12, 0.5, 0.88]) {
        const p = a.map((v, i) => v + (b[i] - v) * t);
        d.b.ring(p, (t === 0.5 ? r : r * 0.93) + 0.012, 0.022, DARK, rot, 14);
      }
    },
    demijohn(d, x, z, col = `#3f6b45`) {
      (d.b.oval([x, 0.32, z], [0.27, 0.32, 0.27], col, void 0, 10), d.b.pole([x, 0.58, z], [x, 0.78, z], 0.06, 0.05, col, 8), d.b.pole([x, 0, z], [x, 0.36, z], 0.29, 0.29, `#b98a52`, 10));
    },
    bottle(d, x, y, z, col) {
      (d.b.pole([x, y, z], [x, y + 0.24, z], 0.04, 0.04, col, 6), d.b.pole([x, y + 0.24, z], [x, y + 0.34, z], 0.016, 0.016, col, 4));
    },
    lampFloor(d, x, z, shade = `#f2e2bb`) {
      (d.b.pole([x, 0, z], [x, 0.04, z], 0.18, 0.18, IRON, 10), d.b.pole([x, 0.04, z], [x, 1.5, z], 0.02, 0.02, IRON, 5), d.b.pole([x, 1.45, z], [x, 1.8, z], 0.26, 0.16, shade, 12), d.g.oval([x, 1.48, z], [0.12, 0.05, 0.12], `#ffd690`, void 0, 8));
    },
    tv(d, y = 0.62) {
      (d.b.box([0, y + 0.34, -0.02], [1.24, 0.72, 0.06], `#141414`), d.g.box([0, y + 0.34, 0.015], [1.14, 0.62, 0.01], mix(`#3f6a8a`, `#9fc8e8`, d.rng() * 0.6)), d.b.box([0, y, 0], [0.3, 0.05, 0.2], `#1e1e1e`));
    },
    rug(d, x, z, w, dp, cols) {
      (d.b.box([x, 0.006, z], [w + 0.08, 0.01, dp + 0.08], cols[0]), d.b.box([x, 0.014, z], [w - 0.25, 0.01, dp - 0.25], cols[1]), d.b.box([x, 0.02, z], [w - 0.7, 0.01, dp - 0.7], cols[2] ?? cols[0]));
    },
    hanging(d, x, z, y0, n, col, sz = 0.07) {
      d.b.pole([x, y0, z], [x, y0 - n * sz * 2.1, z], 0.008, 0.008, `#c9b48a`, 3);
      for (let k = 0; k < n; k++) d.b.oval([x + (d.rng() - 0.5) * 0.06, y0 - 0.05 - k * sz * 2, z + (d.rng() - 0.5) * 0.06], [sz, sz * 1.25, sz], col, void 0, 6);
    },
    hen(d, x, y, z, rot = 0) {
      const c = pick(d, [`#a65a2e`, `#f2ead8`, `#3a2c25`, `#c98a4a`]);
      (d.b.place([x, y, z], [0, rot, 0]), d.b.oval([0, 0.22, 0], [0.17, 0.15, 0.22], c, void 0, 8), d.b.oval([0, 0.4, 0.15], [0.08, 0.09, 0.08], c, void 0, 6), d.b.oval([0, 0.5, 0.16], [0.02, 0.04, 0.05], `#c8302a`, void 0, 4), d.b.box([0, 0.39, 0.24], [0.03, 0.02, 0.05], BRASS), d.b.oval([0, 0.3, -0.2], [0.08, 0.12, 0.06], c, [-0.5, 0, 0], 5));
      for (const a of [-1, 1]) d.b.pole([a * 0.05, 0.08, 0], [a * 0.05, 0, 0.02], 0.012, 0.012, BRASS, 3);
    },
  };

  // ---------- oficios nuevos ----------
  // Cocina de leña: la bilbaína negra al fondo, escaño, mesa grande, alacena con loza y ristras.
  const cocinaLena = {
    name: `la cocina de leña`,
    lvSolo: !0,
    lvFire: !0,
    draw(d) {
      const b = d.b;
      // azulejos detrás de la cocina
      for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) b.box([-1.6 + i * 0.4, 0.2 + j * 0.4, -4.72], [0.38, 0.38, 0.02], (i + j) % 2 ? `#f1ece0` : mix(d.accent, `#f1ece0`, 0.55));
      put(d, 0, -4.15, 0, 1.2, () => {
        (b.box([0, 0.45, 0], [1.9, 0.9, 0.95], IRON), b.box([0, 0.92, 0], [2.0, 0.05, 1.0], `#4a4442`), b.pole([-1.02, 0.85, 0.5], [1.02, 0.85, 0.5], 0.025, 0.025, `#d8d8d4`, 6));
        for (const x of [-0.55, 0, 0.55]) b.ring([x, 0.955, 0], 0.17, 0.018, `#5a5452`, [Math.PI / 2, 0, 0], 12);
        (b.box([-0.45, 0.45, 0.48], [0.5, 0.36, 0.02], `#3e3836`), b.box([0.45, 0.5, 0.48], [0.5, 0.45, 0.02], `#3e3836`), d.g.box([-0.45, 0.4, 0.49], [0.3, 0.12, 0.01], `#ff8a3a`));
        for (const x of [-0.45, 0.45]) b.box([x, 0.66, 0.5], [0.12, 0.03, 0.04], `#d8d8d4`);
        (b.pole([0.6, 0.96, -0.2], [0.6, 3.2, -0.2], 0.11, 0.11, `#262220`, 10), b.pole([0.6, 3.2, -0.2], [0.6, 5.6, -0.4], 0.11, 0.11, `#262220`, 10));
        // pote y cafetera
        (b.oval([-0.55, 1.1, 0], [0.2, 0.17, 0.2], `#2b2422`, void 0, 10), b.pole([0, 0.98, 0], [0, 1.2, 0], 0.08, 0.1, `#c9c9c4`, 8), b.pole([0.1, 1.15, 0], [0.2, 1.2, 0], 0.015, 0.012, `#c9c9c4`, 4));
      });
      // leña al lado
      at(d, 1.55, -4.3, 0, () => {
        for (let k = 0; k < 9; k++) b.pole([-0.25 + (k % 3) * 0.22, 0.1 + ((k / 3) | 0) * 0.2, -0.25], [-0.25 + (k % 3) * 0.22, 0.1 + ((k / 3) | 0) * 0.2, 0.25], 0.09, 0.09, mix(`#7a5236`, `#b98a5c`, d.rng()), 6);
      });
      // alacena con loza (pared del fondo, izquierda)
      put(d, -3.2, -4.45, 0, 0.8, () => {
        (b.box([0, 0.45, 0], [1.6, 0.9, 0.5], WOOD2), b.box([0, 0.92, 0], [1.66, 0.05, 0.54], WOOD));
        for (const x of [-0.4, 0.4]) (b.box([x, 0.45, 0.255], [0.7, 0.75, 0.02], mix(WOOD2, `#f3e6c8`, 0.15)), b.oval([x + (x < 0 ? 0.28 : -0.28), 0.5, 0.27], [0.025, 0.04, 0.02], BRASS, void 0, 5));
        (b.box([0, 1.85, -0.1], [1.6, 1.8, 0.28], WOOD2), b.box([0, 1.85, -0.06], [1.5, 1.7, 0.2], mix(WOOD2, `#000000`, 0.45)));
        for (const y of [1.25, 1.75, 2.25]) (b.box([0, y - 0.03, -0.05], [1.5, 0.03, 0.24], WOOD2), P.plates(d, -0.75, 0.75, y, -0.02));
        b.box([0, 2.78, -0.08], [1.72, 0.08, 0.34], WOOD);
      }, 2.8);
      // escaño junto a la lumbre
      put(d, 2.6, -2.6, -Math.PI / 2, 0.7, () => {
        (b.box([0, 0.45, 0], [1.9, 0.07, 0.5], WOOD), b.box([0, 1.05, -0.23], [1.9, 1.3, 0.07], WOOD), b.box([0, 0.2, 0.22], [1.9, 0.4, 0.04], WOOD2));
        for (const a of [-1, 1]) (b.box([a * 0.93, 0.7, 0], [0.07, 1.4, 0.52], WOOD), b.oval([a * 0.93, 1.42, -0.05], [0.06, 0.06, 0.2], WOOD, void 0, 6));
        b.box([0.4, 0.52, 0], [0.5, 0.08, 0.4], pick(d, [`#b8573f`, `#3e5f86`, d.accent]));
      });
      // mesa grande con mantel de cuadros, pan y jarra
      put(d, -0.7, -0.6, 0, 1.4, () => {
        P.table(d, 2.4, 1.1);
        P.cloth(d, 2.4, 1.1, pick(d, [`#c9463d`, `#3e5f86`, `#5d7d3f`]));
        for (let k = 0; k < 7; k++) b.box([-1.15 + k * 0.38, 0.832, 0], [0.16, 0.004, 1.2], `#f4f0e6`);
        (b.oval([-0.5, 0.92, 0], [0.24, 0.1, 0.16], `#c9894a`, void 0, 10), b.pole([0.5, 0.83, 0.1], [0.5, 1.1, 0.1], 0.09, 0.07, `#f2ead8`, 10), b.pole([0.62, 1.0, 0.1], [0.62, 0.9, 0.1], 0.02, 0.02, `#f2ead8`, 4));
        for (const x of [-0.8, 0, 0.8]) b.pole([x, 0.83, -0.3], [x, 0.86, -0.3], 0.13, 0.13, `#f4f1ea`, 12);
      }, 0.9);
      for (const [x, z, r] of [[-1.5, -1.3, 0], [0.1, -1.3, 0], [-1.5, 0.1, Math.PI], [0.1, 0.1, Math.PI]]) put(d, x, z, r, 0.3, () => P.chair(d));
      // ristras de ajos y pimientos colgando de la viga
      for (let k = 0; k < 5; k++) at(d, -2 + k * 0.5, -3.2, 0, () => P.hanging(d, 0, 0, 5.3, 6 + ((d.rng() * 4) | 0), k % 2 ? `#b8301f` : `#efe6d0`, k % 2 ? 0.06 : 0.07));
      // reloj de pared y calendario
      at(d, 3.4, -4.7, 0, () => P.clock(d, 2.6));
      at(d, 4.6, -4.7, 0, () => (b.box([0, 2.3, 0.02], [0.5, 0.7, 0.02], `#f4f1ea`), b.box([0, 2.5, 0.035], [0.44, 0.24, 0.01], mix(d.accent, `#e8c07a`, 0.4))));
      P.rug(d, -0.7, -0.6, 3.4, 2.4, [`#c9b48a`, mix(d.accent, `#e8dcc0`, 0.4), `#e8dcc0`]);
      // fregadero de piedra en la pared derecha (bajo, no tapa la ventana)
      put(d, 5.2, -3.4, -Math.PI / 2, 0.6, () => {
        (b.box([0, 0.42, 0], [1.3, 0.84, 0.6], STONE), b.box([0, 0.86, 0], [1.36, 0.06, 0.64], mix(STONE, `#ffffff`, 0.2)), b.box([0.15, 0.86, 0.02], [0.6, 0.04, 0.4], `#6f6a62`));
        (b.pole([0.15, 0.88, -0.25], [0.15, 1.2, -0.25], 0.02, 0.02, `#c9c9c4`, 5), b.pole([0.15, 1.2, -0.25], [0.15, 1.15, -0.05], 0.02, 0.02, `#c9c9c4`, 5));
      });
    },
  };

  // Casa labrega: lareira abierta con pote, maíz colgado, artesa, aperos y cestos de patacas.
  const labrega = {
    name: `la casa labriega`,
    lvSolo: !0,
    lvFire: !0,
    draw(d) {
      const b = d.b;
      put(d, 0, -4.2, 0, 1.6, () => {
        (b.box([0, 0.15, 0.1], [2.6, 0.3, 1.2], `#8f887d`), b.box([0, 2.6, -0.2], [2.8, 0.25, 1.2], `#7a7268`));
        for (const a of [-1, 1]) b.box([a * 1.3, 1.4, -0.2], [0.25, 2.5, 1.1], `#8f887d`);
        b.box([0, 4.1, -0.35], [1.8, 2.8, 0.7], `#857d72`);
        for (let k = 0; k < 7; k++) b.pole([-0.5 + k * 0.17, 0.34, 0.2], [-0.45 + k * 0.15, 0.4, -0.2], 0.06, 0.06, `#5a3a28`, 6);
        (d.g.oval([0, 0.4, 0.05], [0.5, 0.18, 0.35], `#ff9a3c`, void 0, 10), d.g.oval([0, 0.58, 0.05], [0.25, 0.25, 0.2], `#ffd27a`, void 0, 8));
        (b.pole([0, 2.5, 0.1], [0, 1.4, 0.1], 0.012, 0.012, IRON, 3), b.oval([0, 1.15, 0.1], [0.3, 0.26, 0.3], `#231e1c`, void 0, 12), b.ring([0, 1.35, 0.1], 0.28, 0.02, IRON, [Math.PI / 2, 0, 0], 12));
      }, 2.8);
      // bancos de piedra a los lados de la lumbre
      for (const a of [-1, 1]) put(d, a * 2.1, -3.9, 0, 0.5, () => b.box([0, 0.22, 0], [0.9, 0.44, 0.5], `#a39a8c`));
      // maíz colgado de la viga
      for (let k = 0; k < 8; k++) at(d, -3 + k * 0.85, -1.8, 0, () => {
        for (let j = 0; j < 4; j++) b.oval([(j - 1.5) * 0.09, 4.9 - j * 0.05, 0], [0.05, 0.16, 0.05], mix(`#e8b23a`, `#d0702a`, d.rng() * 0.5), [0, 0, (j - 1.5) * 0.25], 6);
        b.pole([0, 5.45, 0], [0, 5.05, 0], 0.006, 0.006, `#c9b48a`, 3);
      });
      // artesa (amasadera) y mesa con broa
      put(d, -1.4, -0.4, Math.PI / 2, 0.9, () => {
        (b.box([0, 0.55, 0], [1.6, 0.4, 0.6], WOOD2), b.box([0, 0.75, 0], [1.66, 0.05, 0.66], WOOD));
        for (const a of [-1, 1]) for (const c of [-1, 1]) b.box([a * 0.72, 0.18, c * 0.24], [0.08, 0.36, 0.08], WOOD);
        (b.oval([-0.3, 0.84, 0], [0.22, 0.1, 0.22], `#9a6a3a`, void 0, 10), b.oval([0.3, 0.84, 0], [0.18, 0.08, 0.18], `#e8d0a0`, void 0, 8));
      });
      put(d, 1.2, -0.6, 0, 1.0, () => {
        P.table(d, 1.6, 0.9, WOOD2);
        (b.oval([0, 0.9, 0], [0.22, 0.11, 0.22], `#8a5a2a`, void 0, 10), b.pole([0.45, 0.82, 0.15], [0.45, 0.98, 0.15], 0.07, 0.06, `#b5653f`, 8));
        for (const x of [-0.4, 0.2]) b.pole([x, 0.82, -0.25], [x, 0.88, -0.25], 0.1, 0.07, `#c9a26a`, 10);
      });
      for (const [x, z, r] of [[0.7, 0.2, Math.PI], [1.7, 0.2, Math.PI]]) put(d, x, z, r, 0.25, () => P.stool(d));
      // cestos de patacas y de castañas
      for (const [x, z, c] of [[3.6, -4.1, `#c9a26a`], [4.3, -3.6, `#6b3a1e`], [3.3, -3.4, `#d8c08a`]]) put(d, x, z, 0, 0.35, () => P.basket(d, 0, 0, 1.15, c), 0.6);
      // aperos en la pared
      at(d, -4.2, -4.7, 0, () => {
        for (let k = 0; k < 5; k++) {
          const x = -0.8 + k * 0.4;
          (b.pole([x, 0.3, 0.08], [x, 2.4, 0.06], 0.025, 0.025, mix(`#8a6038`, `#c9a26a`, d.rng()), 5), b.box([x, 0.35, 0.09], k % 2 ? [0.28, 0.25, 0.03] : [0.05, 0.3, 0.2], `#7a7a76`));
        }
      });
      // sacos y bancos
      for (const [x, z] of [[-4.8, -3.6], [-4.4, -3.2]]) put(d, x, z, d.rng(), 0.35, () => (b.oval([0, 0.35, 0], [0.32, 0.38, 0.28], `#d8c9a4`, void 0, 8), b.oval([0, 0.75, 0], [0.12, 0.08, 0.1], `#c9b48a`, void 0, 6)), 0.7);
      at(d, 4.2, -4.7, 0, () => P.clock(d, 2.8));
      P.rug(d, 0, -0.3, 4, 2.4, [`#c9b48a`, `#b8573f`, `#e8dcc0`]);
    },
  };

  // Salón: sofá, mesa baja, tele en su mueble, estantería y lámpara de pie.
  const salon = {
    name: `el salón`,
    lvSolo: !0,
    draw(d) {
      const b = d.b,
        sofa = pick(d, [`#8a9a8c`, `#b58b6a`, `#6f7f96`, `#c4a484`, `#9a6a6a`, mix(d.accent, `#e8dcc0`, 0.35)]);
      put(d, 0, 0.9, Math.PI, 1.3, () => P.sofa(d, 2.4, sofa), 1.1);
      put(d, 2.2, -0.6, -Math.PI / 2, 0.6, () => P.armchair(d, mix(sofa, `#ffffff`, 0.15)), 1.2);
      put(d, 0, -0.6, 0, 0.7, () => {
        (b.box([0, 0.38, 0], [1.3, 0.05, 0.7], WOOD2), b.box([0, 0.12, 0], [1.2, 0.03, 0.6], WOOD));
        for (const a of [-1, 1]) for (const c of [-1, 1]) b.box([a * 0.58, 0.2, c * 0.28], [0.05, 0.38, 0.05], WOOD);
        (b.box([-0.3, 0.42, 0.05], [0.32, 0.03, 0.24], pick(d, [`#3e5f86`, `#b8573f`, `#e8c07a`])), b.pole([0.3, 0.41, -0.1], [0.3, 0.5, -0.1], 0.05, 0.05, `#f4f1ea`, 8), b.oval([0.1, 0.45, 0.15], [0.14, 0.05, 0.14], `#d9b38c`, void 0, 8));
      }, 0.5);
      // mueble de la tele en la pared del fondo
      put(d, 0, -4.4, 0, 1.2, () => {
        (b.box([0, 0.28, 0], [2.4, 0.56, 0.45], pick(d, [WOOD2, `#e8e2d6`, `#5a4636`])), b.box([0, 0.57, 0], [2.44, 0.03, 0.47], WOOD));
        for (const x of [-0.8, 0, 0.8]) b.box([x, 0.28, 0.23], [0.74, 0.46, 0.02], mix(WOOD2, `#f3e6c8`, 0.2));
        P.tv(d, 0.6);
        (b.box([-0.95, 0.75, 0], [0.12, 0.34, 0.12], `#1e1e1e`), b.box([0.95, 0.75, 0], [0.12, 0.34, 0.12], `#1e1e1e`));
      });
      // estanterías a los lados del fondo
      for (const a of [-1, 1]) put(d, a * 2.6, -4.5, 0, 0.7, () => {
        const rows = P.shelf(d, 1.4, 2.4);
        for (const y of rows) d.rng() > 0.3 ? P.books(d, -0.65, 0.6, y) : P.jars(d, -0.6, 0.6, y);
      }, 2.4);
      P.lampFloor(d, -1.7, 1.3);
      solid(d, -1.7, 1.3, 0.25);
      P.pot(d, 3.3, 0, -1.8, 1.4);
      solid(d, 3.3, -1.8, 0.35);
      P.rug(d, 0, 0, 3.4, 2.6, [mix(d.accent, `#e8dcc0`, 0.5), `#efe6d2`, mix(sofa, `#e8dcc0`, 0.4)]);
      // fotos en la pared del fondo
      at(d, 0, -4.71, 0, () => {
        for (let k = 0; k < 4; k++) P.frame(d, -1.1 + k * 0.75, 2.1 + (k % 2) * 0.35, 0.5, 0.38);
      });
      // aparador bajo en la pared lateral (no tapa la ventana)
      put(d, -5.25, -3.4, Math.PI / 2, 0.6, () => {
        (b.box([0, 0.45, 0], [1.6, 0.9, 0.5], WOOD2), b.box([0, 0.92, 0], [1.66, 0.04, 0.54], WOOD));
        (b.oval([-0.4, 1.05, 0], [0.1, 0.12, 0.1], mix(d.accent, `#ffffff`, 0.3), void 0, 8), P.pot(d, 0.4, 0.94, 0, 0.6));
      });
    },
  };

  // Cocina moderna: encimera a lo largo del fondo, nevera, armarios altos y mesa redonda.
  const cocinaModerna = {
    name: `la cocina`,
    lvSolo: !0,
    draw(d) {
      const b = d.b,
        front = pick(d, [`#e8e2d6`, `#c9d6d2`, `#d6c4a8`, `#9fb2a0`, `#f2efe8`, mix(d.accent, `#f2efe8`, 0.6)]),
        top = pick(d, [`#3a3a38`, `#d9d4ca`, `#8a7a68`]);
      // azulejos
      for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) b.box([-3.2 + i * 0.4, 1.1 + j * 0.2, -4.72], [0.39, 0.19, 0.02], j % 2 ? `#f4f2ec` : mix(front, `#ffffff`, 0.5));
      put(d, -0.4, -4.4, 0, 1.6, () => {
        (b.box([0, 0.44, 0], [5.4, 0.88, 0.6], front), b.box([0, 0.91, 0], [5.44, 0.05, 0.64], top), b.box([0, 0.05, 0.27], [5.4, 0.1, 0.04], `#2b2b2b`));
        for (let k = 0; k < 9; k++) (b.box([-2.4 + k * 0.6, 0.48, 0.305], [0.56, 0.72, 0.02], mix(front, `#000000`, 0.06)), b.box([-2.4 + k * 0.6, 0.78, 0.32], [0.2, 0.02, 0.02], `#9a9a96`));
        // fregadero, grifo y placa
        (b.box([-1.2, 0.92, 0.02], [0.8, 0.02, 0.44], `#b8bcbf`), b.pole([-1.2, 0.93, -0.22], [-1.2, 1.25, -0.22], 0.02, 0.02, `#d8d8d4`, 5), b.pole([-1.2, 1.25, -0.22], [-1.2, 1.2, -0.02], 0.018, 0.018, `#d8d8d4`, 5));
        b.box([1.2, 0.94, 0], [0.7, 0.01, 0.5], `#141414`);
        for (const [x, z] of [[1.05, -0.1], [1.35, -0.1], [1.05, 0.12], [1.35, 0.12]]) b.ring([x, 0.95, z], 0.08, 0.006, `#6a6a66`, [Math.PI / 2, 0, 0], 10);
        (b.box([1.2, 0.45, 0.31], [0.58, 0.5, 0.02], `#1e1e1e`), b.box([1.2, 0.71, 0.33], [0.4, 0.02, 0.02], `#c9c9c4`));
        // armarios altos y campana
        b.box([0, 2.3, -0.12], [5.4, 0.8, 0.36], front);
        for (let k = 0; k < 9; k++) b.box([-2.4 + k * 0.6, 2.3, 0.065], [0.56, 0.74, 0.02], mix(front, `#000000`, 0.05));
        (b.box([1.2, 1.75, -0.05], [0.7, 0.25, 0.5], `#b8bcbf`));
        // tarros, frutero y cafetera
        (P.jars(d, -2.6, -1.8, 0.935, -0.12), b.pole([0.2, 0.935, -0.1], [0.2, 1.2, -0.1], 0.08, 0.1, `#2b2b2b`, 8), b.oval([-0.2, 0.98, -0.05], [0.14, 0.05, 0.14], `#c9c9c4`, void 0, 8));
      }, 1);
      // nevera
      put(d, 3.0, -4.35, 0, 0.6, () => {
        (b.box([0, 0.95, 0], [0.75, 1.9, 0.7], `#eeeeea`), b.box([0, 1.25, 0.355], [0.73, 0.02, 0.02], `#c9c9c4`), b.box([0.3, 1.6, 0.37], [0.03, 0.4, 0.03], `#9a9a96`), b.box([0.3, 0.8, 0.37], [0.03, 0.3, 0.03], `#9a9a96`));
        for (let k = 0; k < 3; k++) b.box([-0.2 + k * 0.15, 1.5 + (k % 2) * 0.15, 0.37], [0.08, 0.08, 0.01], pick(d, [`#b8301f`, `#3e5f86`, `#e8b23a`, `#5d9a4a`]));
      }, 1.9);
      // mesa redonda con cuatro sillas y frutero
      put(d, 0, -0.6, 0, 0.8, () => {
        P.roundTable(d, 0.65, pick(d, [`#e8e2d6`, WOOD2, `#d9b38c`]));
        (b.oval([0, 0.82, 0], [0.18, 0.06, 0.18], `#c9c9c4`, void 0, 10));
        for (let k = 0; k < 4; k++) b.oval([(d.rng() - 0.5) * 0.18, 0.88, (d.rng() - 0.5) * 0.18], [0.06, 0.06, 0.06], pick(d, [`#d8343a`, `#e8b23a`, `#7cb342`, `#f07a3a`]), void 0, 6);
        b.pole([0.35, 0.79, 0.2], [0.35, 0.9, 0.2], 0.04, 0.04, `#f4f1ea`, 8);
      });
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        put(d, Math.sin(a) * 0.95, -0.6 + Math.cos(a) * 0.95, a + Math.PI, 0.3, () => P.chair(d, pick(d, [WOOD, `#e8e2d6`, `#3a3a38`])));
      }
      at(d, -4.6, -4.7, 0, () => P.clock(d, 2.6));
      // calendario y corcho con dibujos de los nietos
      at(d, 5.66, -3.4, -Math.PI / 2, () => {
        (b.box([0, 2.2, 0.01], [1, 0.7, 0.03], `#c9a26a`));
        for (let k = 0; k < 5; k++) b.box([(d.rng() - 0.5) * 0.8, 2.2 + (d.rng() - 0.5) * 0.45, 0.03], [0.2, 0.16, 0.01], pick(d, [`#f4f1ea`, `#f2e27a`, `#a8d0e8`, `#f2b8c8`]), [0, 0, (d.rng() - 0.5) * 0.4]);
      });
      // cubo de basura y escoba
      put(d, -3.6, -3.6, 0, 0.25, () => (b.pole([0, 0, 0], [0, 0.6, 0], 0.18, 0.18, `#9a9a96`, 10), b.pole([0.4, 0, 0.1], [0.5, 1.3, 0.12], 0.015, 0.015, `#c9a26a`, 4)));
      P.rug(d, 0, -0.6, 2.8, 2.4, [`#d9cdb0`, mix(front, `#e8dcc0`, 0.3), `#efe6d2`]);
    },
  };

  // Despacho: escritorio con ordenador, archivadores, estanterías y corcho.
  const despacho = {
    name: `el despacho`,
    lvSolo: !0,
    draw(d) {
      const b = d.b;
      put(d, 0.4, -3.6, 0, 1.0, () => {
        P.table(d, 2.0, 0.9, pick(d, [WOOD2, `#d9d4ca`, `#8a6a4a`]));
        (b.box([0, 1.06, -0.22], [0.9, 0.5, 0.04], `#1a1a1a`), d.g.box([0, 1.07, -0.195], [0.84, 0.44, 0.01], mix(`#6a8aa8`, `#e8f0f4`, d.rng() * 0.5)), b.box([0, 0.85, -0.25], [0.2, 0.12, 0.08], `#1a1a1a`));
        (b.box([0, 0.83, 0.1], [0.55, 0.02, 0.18], `#2a2a2a`), b.oval([0.45, 0.83, 0.12], [0.05, 0.02, 0.07], `#2a2a2a`, void 0, 6));
        (b.pole([-0.75, 0.82, 0], [-0.75, 0.96, 0], 0.05, 0.05, `#f4f1ea`, 8), b.box([0.75, 0.88, -0.1], [0.3, 0.12, 0.25], `#e8e6e0`));
        for (let k = 0; k < 4; k++) b.box([-0.5 + (d.rng() - 0.5) * 0.2, 0.83 + k * 0.012, 0.25], [0.3, 0.01, 0.22], `#f4f1ea`, [0, d.rng() - 0.5, 0]);
        b.pole([0.8, 0.82, 0.2], [0.75, 1.25, 0.05], 0.015, 0.015, IRON, 4);
        (b.pole([0.75, 1.25, 0.05], [0.6, 1.25, 0.2], 0.015, 0.015, IRON, 4), b.pole([0.6, 1.25, 0.2], [0.6, 1.15, 0.2], 0.08, 0.05, d.accent, 8), d.g.oval([0.6, 1.14, 0.2], [0.04, 0.02, 0.04], `#ffd690`, void 0, 6));
      }, 1);
      // silla de oficina
      put(d, 0.4, -2.7, Math.PI, 0.35, () => {
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI * 2) / 5;
          (b.pole([0, 0.08, 0], [Math.sin(a) * 0.3, 0.05, Math.cos(a) * 0.3], 0.02, 0.02, `#2a2a2a`, 4), b.oval([Math.sin(a) * 0.3, 0.03, Math.cos(a) * 0.3], [0.03, 0.03, 0.03], `#1a1a1a`, void 0, 4));
        }
        (b.pole([0, 0.08, 0], [0, 0.45, 0], 0.03, 0.03, `#5a5a58`, 6), b.box([0, 0.5, 0], [0.5, 0.08, 0.48], `#2f3a48`), b.box([0, 0.9, -0.22], [0.46, 0.6, 0.07], `#2f3a48`));
      });
      // estanterías del fondo y archivadores
      for (const x of [-2.2, 2.9]) put(d, x, -4.5, 0, 0.7, () => {
        const rows = P.shelf(d, 1.5, 2.6, 0.34, pick(d, [WOOD, `#e8e2d6`]));
        for (const y of rows) {
          if (d.rng() > 0.4) P.books(d, -0.7, 0.65, y);
          else for (let k = 0; k < 4; k++) b.box([-0.5 + k * 0.32, y + 0.15, 0.05], [0.26, 0.3, 0.26], pick(d, [`#3e5f86`, `#b8573f`, `#e8c07a`, `#5d7d3f`]));
        }
      }, 2.6);
      put(d, -4.2, -4.3, 0, 0.5, () => {
        b.box([0, 0.65, 0], [0.55, 1.3, 0.6], `#8a9296`);
        for (let k = 0; k < 3; k++) (b.box([0, 0.25 + k * 0.42, 0.305], [0.5, 0.38, 0.02], `#9aa2a6`), b.box([0, 0.36 + k * 0.42, 0.32], [0.18, 0.03, 0.03], `#d8d8d4`));
        (b.box([0, 1.36, 0], [0.45, 0.12, 0.35], `#e8e6e0`), b.box([0, 1.43, 0.05], [0.3, 0.01, 0.2], `#f4f1ea`));
      }, 1.4);
      // corcho con notas y mapa del pueblo
      at(d, 0.4, -4.71, 0, () => {
        b.box([0, 2.2, 0.02], [1.8, 1.0, 0.03], `#c9a26a`);
        for (let k = 0; k < 9; k++) (b.box([(d.rng() - 0.5) * 1.5, 2.2 + (d.rng() - 0.5) * 0.7, 0.04], [0.18, 0.16, 0.01], pick(d, [`#f4f1ea`, `#f2e27a`, `#a8d0e8`, `#f2b8c8`]), [0, 0, (d.rng() - 0.5) * 0.3]));
        (b.box([0.55, 2.25, 0.04], [0.55, 0.42, 0.01], `#cfe0c4`), b.pole([0.35, 2.15, 0.05], [0.75, 2.35, 0.05], 0.008, 0.008, `#5a8ab0`, 3));
      });
      // sofá pequeño de leer y mesita
      put(d, -1.9, 0.9, Math.PI, 1, () => P.sofa(d, 1.7, pick(d, [`#6f7f96`, `#8a9a8c`, `#9a6a6a`])), 1.1);
      put(d, -1.9, -0.2, 0, 0.4, () => (P.roundTable(d, 0.32, WOOD2, 0.5), P.books(d, -0.15, 0.1, 0.5, 0)));
      P.lampFloor(d, 3.3, -1.4, `#e8eef2`);
      solid(d, 3.3, -1.4, 0.25);
      P.pot(d, -3.4, 0, -2.6, 1.3);
      solid(d, -3.4, -2.6, 0.35);
      P.rug(d, 0.4, -2.6, 2.6, 2.2, [`#5a6a78`, `#d9d4ca`, `#8a9aa8`]);
    },
  };

  // Salón noble: piano, aparador con loza, reloj de pie, lámpara de araña, retratos y sillones.
  const salonNoble = {
    name: `el salón noble`,
    lvSolo: !0,
    draw(d) {
      const b = d.b,
        velvet = pick(d, [`#7d2630`, `#2c4a7a`, `#3f6e5a`, `#8a5a3c`]);
      // zócalo de madera alrededor
      (b.box([0, 0.55, -4.72], [11.4, 1.1, 0.04], WOOD), b.box([0, 1.12, -4.71], [11.4, 0.06, 0.06], WOOD2));
      // piano vertical
      put(d, -3.0, -4.25, 0, 1.0, () => {
        (b.box([0, 0.75, 0], [1.5, 1.5, 0.6], `#1e1614`), b.box([0, 0.78, 0.38], [1.4, 0.06, 0.22], `#1e1614`), b.box([0, 0.82, 0.38], [1.32, 0.02, 0.18], `#f4f1ea`));
        for (let k = 0; k < 20; k++) b.box([-0.62 + k * 0.066, 0.84, 0.33], [0.028, 0.02, 0.09], `#141010`);
        for (const a of [-1, 1]) (b.box([a * 0.68, 0.4, 0.38], [0.08, 0.8, 0.08], `#1e1614`), b.pole([a * 0.5, 1.5, 0.1], [a * 0.5, 1.72, 0.1], 0.03, 0.03, `#f6efe2`, 6), d.g.oval([a * 0.5, 1.78, 0.1], [0.02, 0.05, 0.02], `#ffcf6a`, void 0, 5));
        (b.box([0, 1.45, 0.24], [0.6, 0.35, 0.02], `#f4f1ea`, [-0.2, 0, 0]), b.oval([0, 1.53, 0.05], [0.12, 0.1, 0.12], mix(d.accent, `#ffffff`, 0.3), void 0, 8));
      }, 1.5);
      put(d, -3.0, -3.3, Math.PI, 0.3, () => (b.box([0, 0.45, 0], [0.8, 0.1, 0.36], `#1e1614`), b.box([0, 0.5, 0], [0.76, 0.04, 0.32], velvet)));
      // aparador con loza y espejo
      put(d, 1.4, -4.45, 0, 1.0, () => {
        (b.box([0, 0.5, 0], [2.4, 1.0, 0.55], WOOD), b.box([0, 1.02, 0], [2.5, 0.05, 0.6], WOOD2));
        for (const x of [-0.8, 0, 0.8]) (b.box([x, 0.5, 0.28], [0.72, 0.8, 0.02], mix(WOOD, `#c9a26a`, 0.2)), b.oval([x, 0.55, 0.3], [0.03, 0.03, 0.02], BRASS, void 0, 5));
        (b.box([0, 1.9, -0.22], [1.6, 1.4, 0.05], BRASS), b.box([0, 1.9, -0.19], [1.45, 1.25, 0.02], `#a9bcbf`));
        for (const x of [-0.9, 0.9]) (b.pole([x, 1.05, 0], [x, 1.35, 0], 0.04, 0.03, BRASS, 6), d.g.oval([x, 1.42, 0], [0.02, 0.05, 0.02], `#ffcf6a`, void 0, 5));
        for (let k = 0; k < 5; k++) b.pole([-0.5 + k * 0.25, 1.05, 0.1], [-0.5 + k * 0.25, 1.08, 0.1], 0.09, 0.09, `#f4f1ea`, 10);
        b.oval([0, 1.15, 0.05], [0.2, 0.12, 0.2], `#e8e2d6`, void 0, 10);
      }, 2);
      // reloj de pie
      put(d, 4.1, -4.4, 0, 0.4, () => {
        (b.box([0, 0.9, 0], [0.5, 1.8, 0.35], WOOD), b.box([0, 2.05, 0], [0.6, 0.6, 0.4], WOOD), b.oval([0, 2.42, 0], [0.32, 0.12, 0.2], WOOD, void 0, 8));
        (b.pole([0, 2.05, 0.2], [0, 2.05, 0.22], 0.22, 0.22, `#f6efe2`, 14), b.box([0, 2.1, 0.23], [0.02, 0.14, 0.01], IRON), b.box([0.04, 2.05, 0.23], [0.1, 0.02, 0.01], IRON));
        (b.box([0, 1.0, 0.18], [0.32, 1.1, 0.02], `#a9bcbf`), b.pole([0, 1.5, 0.19], [0, 0.8, 0.19], 0.008, 0.008, BRASS, 3), b.pole([0, 0.78, 0.19], [0, 0.82, 0.19], 0.08, 0.08, BRASS, 10));
      }, 2.5);
      // sillones orejeros y mesa camilla con faldas
      for (const [x, z, r] of [[-1.3, 0.4, Math.PI * 0.8], [1.3, 0.4, -Math.PI * 0.8]]) put(d, x, z, r, 0.6, () => P.armchair(d, velvet), 1.2);
      put(d, 0, -0.5, 0, 0.6, () => {
        (b.pole([0, 0, 0], [0, 0.72, 0], 0.62, 0.62, mix(velvet, `#e8dcc0`, 0.25), 16), b.pole([0, 0.72, 0], [0, 0.76, 0], 0.64, 0.64, `#f3ead6`, 16));
        (b.pole([0.2, 0.76, 0.1], [0.2, 0.88, 0.1], 0.05, 0.05, `#f4f1ea`, 8), b.box([-0.2, 0.78, -0.1], [0.26, 0.04, 0.2], `#8a3f37`));
      });
      // lámpara de araña en el centro
      at(d, 0, -0.5, 0, () => {
        (b.pole([0, 5.6, 0], [0, 4.6, 0], 0.015, 0.015, BRASS, 4), b.oval([0, 4.55, 0], [0.12, 0.16, 0.12], BRASS, void 0, 8), b.ring([0, 4.4, 0], 0.55, 0.025, BRASS, [Math.PI / 2, 0, 0], 18));
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          (b.pole([Math.sin(a) * 0.55, 4.4, Math.cos(a) * 0.55], [Math.sin(a) * 0.55, 4.55, Math.cos(a) * 0.55], 0.02, 0.02, `#f6efe2`, 4), d.g.oval([Math.sin(a) * 0.55, 4.6, Math.cos(a) * 0.55], [0.025, 0.05, 0.025], `#ffd27a`, void 0, 5));
          b.oval([Math.sin(a) * 0.4, 4.25, Math.cos(a) * 0.4], [0.025, 0.06, 0.025], `#e8f4f8`, void 0, 4);
        }
      });
      // retratos de familia
      at(d, -5.66, -3.6, Math.PI / 2, () => {
        for (let k = 0; k < 2; k++) {
          const z = -0.45 + k * 0.9;
          (b.box([z, 2.5, 0.01], [0.7, 0.9, 0.05], BRASS), b.box([z, 2.5, 0.04], [0.58, 0.78, 0.02], `#4a4036`), b.oval([z, 2.62, 0.05], [0.13, 0.17, 0.01], `#d8b89a`, void 0, 8), b.oval([z, 2.3, 0.05], [0.22, 0.2, 0.01], pick(d, [`#2b2b2b`, `#3e3a5a`, `#5a2a2a`]), void 0, 8));
        }
      });
      // vitrina baja con figuritas en la pared lateral (bajo la ventana)
      put(d, 5.3, -3.6, -Math.PI / 2, 0.5, () => {
        (b.box([0, 0.55, 0], [1.4, 1.1, 0.45], WOOD), b.box([0, 0.6, 0.23], [1.3, 0.9, 0.01], `#cfe4e0`));
        for (let k = 0; k < 6; k++) b.oval([-0.5 + k * 0.2, 0.75, 0], [0.05, 0.09, 0.05], pick(d, [`#f4f1ea`, `#a8c8e8`, `#e8c07a`]), void 0, 6);
      });
      P.rug(d, 0, -0.3, 4.6, 3.4, [velvet, mix(velvet, `#e8dcc0`, 0.55), `#e8dcc0`]);
      P.pot(d, 3.8, 0, 1.6, 1.5);
      solid(d, 3.8, 1.6, 0.35);
    },
  };

  // Galería: muchas macetas, mecedoras, jaula, mesa de forja y regadera.
  const galeria = {
    name: `la galería de las plantas`,
    lvSolo: !0,
    draw(d) {
      const b = d.b;
      // estantes escalonados con macetas al fondo
      put(d, 0, -4.3, 0, 1.4, () => {
        for (let k = 0; k < 3; k++) {
          (b.box([0, 0.4 + k * 0.5, -k * 0.15], [4.4, 0.05, 0.4], `#e8e2d6`));
          for (let x = -2; x <= 2; x += 0.5) P.pot(d, x + (d.rng() - 0.5) * 0.1, 0.42 + k * 0.5, -k * 0.15, 0.55 + d.rng() * 0.25, 3);
        }
        for (const a of [-1, 1]) b.box([a * 2.18, 0.75, -0.15], [0.05, 1.5, 0.7], `#e8e2d6`);
      }, 1.5);
      // geranios en jardineras a los lados
      for (const a of [-1, 1]) put(d, a * 5.2, -3.2, a * -Math.PI / 2, 0.4, () => {
        (b.box([0, 0.2, 0], [1.4, 0.4, 0.4], `#b5643a`));
        for (let k = 0; k < 7; k++) {
          const x = -0.55 + k * 0.18;
          (b.oval([x, 0.5, 0], [0.12, 0.12, 0.12], `#4f7a35`, void 0, 6), b.oval([x, 0.64, 0], [0.06, 0.05, 0.06], pick(d, [`#d8343a`, `#e8508a`, `#f07a3a`, `#f4f0ea`]), void 0, 5));
        }
      });
      // mecedoras
      for (const [x, z, r] of [[-1.5, 0.2, Math.PI * 0.85], [1.4, 0.3, -Math.PI * 0.85]]) put(d, x, z, r, 0.55, () => {
        for (const a of [-1, 1]) (b.pole([a * 0.25, 0.05, -0.45], [a * 0.25, 0.05, 0.45], 0.025, 0.025, WOOD, 4), b.pole([a * 0.25, 0.05, 0.2], [a * 0.25, 0.45, 0.2], 0.025, 0.025, WOOD, 4), b.pole([a * 0.25, 0.05, -0.2], [a * 0.25, 1.1, -0.3], 0.025, 0.025, WOOD, 4));
        (b.box([0, 0.46, 0], [0.55, 0.05, 0.5], WOOD2), b.box([0, 0.85, -0.27], [0.55, 0.7, 0.04], WOOD2, [-0.2, 0, 0]), b.box([0, 0.5, 0], [0.5, 0.06, 0.45], pick(d, [`#e8c07a`, `#b8573f`, d.accent])));
      });
      // mesa de forja con té
      put(d, 0, -0.6, 0, 0.5, () => {
        (P.roundTable(d, 0.45, `#e8e2d6`, 0.72), b.pole([0, 0.73, 0], [0, 0.92, 0], 0.08, 0.09, `#f4f1ea`, 10), b.pole([0.1, 0.88, 0], [0.2, 0.92, 0], 0.012, 0.012, `#f4f1ea`, 4));
        for (const [x, z] of [[-0.25, 0.15], [0.25, -0.18]]) b.pole([x, 0.73, z], [x, 0.8, z], 0.05, 0.04, `#f4f1ea`, 8);
      });
      // jaula del canario colgada
      at(d, 3.2, -2.6, 0, () => {
        (b.pole([0, 5.6, 0], [0, 2.6, 0], 0.008, 0.008, `#c9b48a`, 3), b.oval([0, 2.6, 0], [0.04, 0.04, 0.04], BRASS, void 0, 5));
        for (let k = 0; k < 10; k++) {
          const a = (k * Math.PI) / 5;
          b.pole([Math.sin(a) * 0.22, 2.0, Math.cos(a) * 0.22], [Math.sin(a) * 0.05, 2.55, Math.cos(a) * 0.05], 0.006, 0.006, BRASS, 3);
        }
        (b.pole([0, 1.98, 0], [0, 2.02, 0], 0.24, 0.24, BRASS, 12), b.pole([-0.15, 2.2, 0], [0.15, 2.2, 0], 0.008, 0.008, WOOD, 3), b.oval([0, 2.27, 0], [0.05, 0.05, 0.08], `#f2d23a`, void 0, 6));
      });
      // macetones de suelo, regadera y helechos colgantes
      for (const [x, z, s] of [[-3.6, -3.0, 1.6], [3.7, -3.2, 1.3], [-3.4, 1.2, 1.2], [3.3, 1.3, 1.4]]) put(d, x, z, 0, 0.4, () => P.pot(d, 0, 0, 0, s), 1.2);
      at(d, 2.4, -3.6, 0, () => (b.pole([0, 0, 0], [0, 0.3, 0], 0.13, 0.15, `#5d8a6a`, 10), b.pole([0.1, 0.15, 0], [0.4, 0.35, 0], 0.02, 0.025, `#5d8a6a`, 5), b.ring([-0.1, 0.38, 0], 0.08, 0.012, `#5d8a6a`, [0, Math.PI / 2, 0], 8)));
      for (const x of [-2.4, 2.4]) at(d, x, -1.6, 0, () => {
        (b.pole([0, 5.6, 0], [0, 3.2, 0], 0.006, 0.006, `#c9b48a`, 3), b.pole([0, 3.0, 0], [0, 3.2, 0], 0.16, 0.2, `#b5653f`, 9));
        for (let k = 0; k < 7; k++) {
          const a = (k * Math.PI * 2) / 7;
          b.pole([0, 3.15, 0], [Math.sin(a) * 0.45, 2.6 + d.rng() * 0.3, Math.cos(a) * 0.45], 0.03, 0.01, `#5f8f45`, 4);
        }
      });
      P.rug(d, 0, -0.3, 3.6, 2.6, [`#c9b48a`, `#9fc2b8`, `#e8dcc0`]);
    },
  };

  // Viticultor (Belesar): cestos de vendimia, garrafones, botellero, mapa de los socalcos.
  const viticultor = {
    name: `la casa del viticultor`,
    lvSolo: !0,
    lvFire: !0,
    draw(d) {
      const b = d.b;
      // lumbre baja al fondo
      put(d, 0, -4.35, 0, 1.2, () => {
        (b.box([0, 0.12, 0.1], [2.2, 0.24, 0.9], `#8f887d`), b.box([0, 1.3, -0.15], [2.4, 2.4, 0.6], `#a39a8c`), b.box([0, 0.7, 0.18], [1.4, 1.1, 0.04], `#2b2420`), b.box([0, 1.4, 0.2], [2.6, 0.14, 0.5], WOOD2));
        (d.g.oval([0, 0.35, 0.2], [0.4, 0.15, 0.2], `#ff9a3c`, void 0, 8), d.g.oval([0, 0.5, 0.2], [0.2, 0.2, 0.12], `#ffd27a`, void 0, 6));
        for (let k = 0; k < 4; k++) P.bottle(d, -1 + k * 0.6, 1.48, 0.2, pick(d, [`#2f4a2a`, `#3a1e22`, `#4a2a1e`]));
      }, 2.6);
      // mapa de los socalcos en la pared (dibujo propio: bancales en curva sobre el río)
      at(d, -3.2, -4.71, 0, () => {
        (b.box([0, 2.3, 0.02], [1.8, 1.2, 0.04], WOOD), b.box([0, 2.3, 0.045], [1.66, 1.06, 0.01], `#efe6cf`));
        for (let k = 0; k < 6; k++) b.box([-0.2 + k * 0.05, 2.75 - k * 0.15, 0.055], [1.2 - k * 0.12, 0.06, 0.005], mix(`#6f8f45`, `#a8b86a`, k / 6), [0, 0, 0.15 - k * 0.04]);
        b.box([0.2, 1.85, 0.055], [1.4, 0.12, 0.005], `#5a8ab0`, [0, 0, 0.1]);
      });
      // cestos de vendimia apilados y tijeras
      for (const [x, z] of [[-4.4, -3.8], [-3.7, -3.9], [-4.1, -3.2]]) put(d, x, z, d.rng(), 0.35, () => {
        (b.pole([0, 0, 0], [0, 0.45, 0], 0.22, 0.3, `#c9a26a`, 10), b.ring([0, 0.45, 0], 0.3, 0.03, `#a07a4a`, [Math.PI / 2, 0, 0], 12));
        for (const a of [-1, 1]) b.ring([a * 0.28, 0.5, 0], 0.08, 0.015, `#a07a4a`, [0, Math.PI / 2, 0], 6);
        for (let k = 0; k < 7; k++) b.oval([(d.rng() - 0.5) * 0.3, 0.48, (d.rng() - 0.5) * 0.3], [0.05, 0.05, 0.05], `#3a1e3a`, void 0, 5);
      }, 0.6);
      // garrafones a la derecha
      for (const [x, z] of [[4.4, -3.9], [3.8, -4.1], [4.2, -3.2]]) put(d, x, z, 0, 0.3, () => P.demijohn(d, 0, 0, pick(d, [`#3f6b45`, `#5a7a3a`, `#7a3a3a`])), 0.8);
      // botellero de pared
      put(d, 5.35, -2.6, -Math.PI / 2, 0.4, () => {
        (b.box([0, 0.55, 0], [1.2, 1.1, 0.35], WOOD));
        for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) b.pole([-0.48 + i * 0.24, 0.18 + j * 0.25, 0.18], [-0.48 + i * 0.24, 0.18 + j * 0.25, -0.1], 0.04, 0.04, pick(d, [`#2f4a2a`, `#3a1e22`, `#4a2a1e`]), 6);
      });
      // mesa larga con copas, jarra de barro y queso
      put(d, 0, -0.9, 0, 1.4, () => {
        (P.table(d, 2.6, 1.0, WOOD2), b.box([0, 0.82, 0], [2.0, 0.01, 0.3], `#f3ead6`));
        (b.pole([0, 0.82, 0], [0, 1.08, 0], 0.11, 0.08, `#b5653f`, 10), b.pole([0, 1.08, 0], [0.05, 1.12, 0], 0.06, 0.05, `#b5653f`, 8));
        for (let k = 0; k < 6; k++) {
          const x = -1.1 + k * 0.44,
            z = k % 2 ? 0.32 : -0.32;
          (b.pole([x, 0.82, z], [x, 0.9, z], 0.035, 0.008, `#e8f0f2`, 6), b.pole([x, 0.9, z], [x, 0.98, z], 0.03, 0.045, d.rng() > 0.4 ? `#7a1e2e` : `#e8f0f2`, 8));
        }
        (b.pole([0.6, 0.82, 0.05], [0.6, 0.92, 0.05], 0.13, 0.13, `#f2e2a8`, 12), b.oval([-0.6, 0.86, 0], [0.18, 0.05, 0.12], `#c9894a`, void 0, 8));
      }, 0.9);
      for (const [x, z, r] of [[-0.8, -1.8, 0], [0.8, -1.8, 0], [-0.8, 0.0, Math.PI], [0.8, 0.0, Math.PI]]) put(d, x, z, r, 0.3, () => P.chair(d, WOOD));
      // bota de vino colgada y racimos
      at(d, 2.6, -4.71, 0, () => (b.pole([0, 2.6, 0.06], [0, 2.4, 0.08], 0.01, 0.01, `#c9b48a`, 3), b.oval([0, 2.1, 0.12], [0.2, 0.28, 0.08], `#5a3a24`, [0, 0, 0.3], 8), b.pole([0.15, 1.85, 0.12], [0.22, 1.75, 0.12], 0.025, 0.02, IRON, 5)));
      for (let k = 0; k < 3; k++) at(d, -1.6 + k * 1.6, -2.8, 0, () => {
        b.pole([0, 5.45, 0], [0, 4.8, 0], 0.006, 0.006, `#c9b48a`, 3);
        for (let j = 0; j < 10; j++) b.oval([(d.rng() - 0.5) * 0.14, 4.75 - (j / 10) * 0.35, (d.rng() - 0.5) * 0.14], [0.045, 0.045, 0.045], `#4a2048`, void 0, 5);
      });
      P.rug(d, 0, -0.9, 3.6, 2.6, [`#c9b48a`, `#7a2a3a`, `#e8dcc0`]);
    },
  };

  // Bodega (adegas y bajos de Belesar): bocoys, lagar de piedra, prensa y barricas.
  const bodega = {
    name: `la bodega`,
    lvSolo: !0,
    lvStone: !0,
    draw(d) {
      const b = d.b;
      // bocoys tumbados en dos filas al fondo
      for (let k = 0; k < 4; k++) put(d, -3.9 + k * 1.35, -3.75, 0, 0.65, () => {
        for (const a of [-1, 1]) b.box([a * 0.4, 0.08, 0], [0.16, 0.16, 1.3], WOOD);
        P.barrel(d, 0, 0.12, 0, 0.58, `z`, 1.5);
        (b.pole([0, 0.55, 0.75], [0, 0.55, 0.85], 0.05, 0.05, WOOD2, 6), b.box([0, 0.95, 0.77], [0.36, 0.22, 0.01], `#f3ead6`));
      }, 1.4);
      // barricas pequeñas apiladas de lado a la derecha
      for (let k = 0; k < 3; k++) at(d, 4.75, -3.9 + k * 0.82, 0, () => P.barrel(d, 0, 0, 0, 0.36, `x`, 0.9));
      for (let k = 0; k < 2; k++) at(d, 4.75, -3.5 + k * 0.82, 0, () => P.barrel(d, 0, 0.66, 0, 0.36, `x`, 0.9));
      solid(d, 4.75, -3.1, 1.1, 1.4);
      // lagar de piedra con prensa de husillo
      put(d, -2.4, 0.2, 0, 1.3, () => {
        (b.box([0, 0.35, 0], [2.0, 0.7, 1.4], `#a39a8c`), b.box([0, 0.66, 0], [1.7, 0.06, 1.1], `#5a2a34`));
        (b.box([0, 0.75, 0], [0.9, 0.15, 0.9], WOOD), b.pole([0, 0.8, 0], [0, 2.6, 0], 0.07, 0.07, IRON, 8), b.box([0, 2.6, 0], [2.2, 0.22, 0.25], WOOD));
        for (const a of [-1, 1]) b.box([a * 1.0, 1.5, 0], [0.22, 2.4, 0.25], WOOD);
        (b.pole([-0.6, 1.4, 0], [0.6, 1.4, 0], 0.025, 0.025, WOOD2, 4), b.box([0.9, 0.3, 0.75], [0.2, 0.05, 0.2], `#a39a8c`));
      }, 2.6);
      // tina para el mosto
      put(d, -1.0, 1.4, 0, 0.4, () => (b.pole([0, 0, 0], [0, 0.4, 0], 0.32, 0.38, WOOD2, 12), b.ring([0, 0.38, 0], 0.38, 0.02, DARK, [Math.PI / 2, 0, 0], 12), b.pole([0, 0.3, 0], [0, 0.32, 0], 0.33, 0.33, `#4a1a2a`, 12)));
      // mesa de cata con copas y botellas
      put(d, 1.5, 0.3, 0, 0.7, () => {
        (b.pole([0, 0, 0], [0, 1.0, 0], 0.4, 0.4, `#8a5a36`, 12), b.ring([0, 0.2, 0], 0.41, 0.025, DARK, [Math.PI / 2, 0, 0], 12), b.ring([0, 0.8, 0], 0.41, 0.025, DARK, [Math.PI / 2, 0, 0], 12), b.pole([0, 1.0, 0], [0, 1.04, 0], 0.48, 0.48, `#6b4a33`, 12));
        for (let k = 0; k < 3; k++) P.bottle(d, -0.2 + k * 0.2, 1.04, -0.15, pick(d, [`#2f4a2a`, `#3a1e22`]));
        for (const [x, z] of [[-0.25, 0.2], [0.1, 0.25], [0.3, 0.05]]) (b.pole([x, 1.04, z], [x, 1.12, z], 0.035, 0.008, `#e8f0f2`, 6), b.pole([x, 1.12, z], [x, 1.2, z], 0.03, 0.045, `#7a1e2e`, 8));
      }, 1.1);
      for (const [x, z] of [[2.3, 0.6], [0.8, 0.9]]) put(d, x, z, 0, 0.25, () => P.stool(d));
      // botellero alto en la pared izquierda (al fondo, sin tapar ventana)
      put(d, -5.3, -2.0, Math.PI / 2, 0.4, () => {
        (b.box([0, 0.9, 0], [1.0, 1.8, 0.4], WOOD));
        for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) d.rng() > 0.15 && b.pole([-0.36 + i * 0.24, 0.17 + j * 0.28, 0.2], [-0.36 + i * 0.24, 0.17 + j * 0.28, -0.12], 0.04, 0.04, pick(d, [`#2f4a2a`, `#3a1e22`, `#4a2a1e`]), 6);
      }, 1.8);
      // cestos de vendimia y garrafones
      for (const [x, z] of [[3.4, 1.6], [4.1, 1.2]]) put(d, x, z, 0, 0.35, () => P.basket(d, 0, 0, 1.2, `#3a1e3a`), 0.6);
      put(d, -4.5, 1.4, 0, 0.3, () => P.demijohn(d, 0, 0), 0.8);
      // racimos y faroles
      for (const x of [-1, 1]) at(d, x * 1.4, -2.2, 0, () => (b.pole([0, 5.6, 0], [0, 4.1, 0], 0.008, 0.008, IRON, 3), b.box([0, 4.0, 0], [0.22, 0.3, 0.22], IRON), d.g.box([0, 4.0, 0], [0.16, 0.22, 0.16], `#ffcf7a`)));
      // suelo de tierra apisonada bajo los bocoys
      b.box([0, 0.004, -3.6], [10, 0.006, 2.2], `#7a6a58`);
    },
  };

  // Pescador del Miño (As Eiras): nasas, redes, remos, boyas y mesa con el mapa del río.
  const pescador = {
    name: `la casa del pescador del Miño`,
    lvSolo: !0,
    draw(d) {
      const b = d.b;
      // redes colgadas en la pared del fondo
      at(d, -1.2, -4.66, 0, () => {
        for (let k = 0; k < 16; k++) b.pole([-1.5 + k * 0.2, 4.2, 0.05], [-1.3 + k * 0.17, 1.2 + d.rng() * 0.3, 0.12], 0.01, 0.01, `#c8b78e`, 3);
        for (let k = 0; k < 10; k++) b.pole([-1.5, 1.4 + k * 0.3, 0.1], [1.5, 1.5 + k * 0.3, 0.1], 0.008, 0.008, `#c8b78e`, 3);
        for (let k = 0; k < 6; k++) b.oval([-1.2 + k * 0.5, 1.3 + (k % 2) * 0.15, 0.15], [0.07, 0.07, 0.07], k % 2 ? `#e86a3a` : `#f2ead8`, void 0, 6);
        b.pole([-1.6, 4.25, 0.05], [1.6, 4.25, 0.05], 0.03, 0.03, WOOD, 5);
      });
      // nasas de mimbre (conos) apiladas
      for (const [x, z, r] of [[3.4, -4.0, 0.2], [4.3, -3.7, -0.4], [3.8, -3.1, 1.1]]) put(d, x, z, r, 0.45, () => {
        b.pole([0, 0.32, -0.6], [0, 0.32, 0.6], 0.3, 0.06, `#b98a52`, 10);
        for (const t of [-0.4, 0, 0.4]) b.ring([0, 0.32, t], 0.3 - (t + 0.6) * 0.19, 0.015, `#8a6038`, void 0, 10);
        b.ring([0, 0.32, -0.6], 0.3, 0.02, `#8a6038`, void 0, 10);
      }, 0.7);
      // remos y salabardo apoyados
      at(d, -4.9, -4.5, 0, () => {
        for (let k = 0; k < 2; k++) (b.pole([k * 0.3, 0, 0], [k * 0.3 + 0.2, 3.0, 0.1], 0.035, 0.035, mix(WOOD2, `#d9b38c`, 0.3), 5), b.box([k * 0.3 + 0.02, 0.35, 0.01], [0.16, 0.6, 0.03], mix(WOOD2, `#d9b38c`, 0.3)));
        (b.pole([0.8, 0, 0.05], [0.9, 2.4, 0.1], 0.025, 0.025, WOOD, 5), b.ring([0.92, 2.55, 0.1], 0.22, 0.015, IRON, [Math.PI / 2, 0, 0], 10));
      });
      solid(d, -4.6, -4.4, 0.5, 3);
      // mesa con mapa del río, farol y tabaco
      put(d, -0.4, -1.2, 0, 1.1, () => {
        (P.table(d, 2.0, 1.0, WOOD2), b.box([0, 0.82, 0], [1.2, 0.01, 0.8], `#efe6cf`), b.box([0.1, 0.83, 0], [0.18, 0.005, 0.78], `#5a8ab0`, [0, 0.4, 0]));
        (b.box([0.75, 0.82, 0.2], [0.2, 0.3, 0.2], IRON), d.g.box([0.75, 0.97, 0.2], [0.14, 0.18, 0.14], `#ffcf7a`), b.pole([-0.7, 0.82, -0.2], [-0.7, 0.92, -0.2], 0.06, 0.06, `#e8e2d6`, 8));
      }, 0.9);
      for (const [x, z, r] of [[-1.2, -0.3, Math.PI], [0.4, -0.3, Math.PI], [-0.4, -2.1, 0]]) put(d, x, z, r, 0.3, () => P.chair(d, WOOD));
      // botas de agua, impermeable y cubo
      at(d, 5.2, -4.0, 0, () => {
        for (const a of [-1, 1]) (b.pole([a * 0.12, 0, 0], [a * 0.12, 0.45, 0], 0.07, 0.065, `#2f4a2a`, 8), b.box([a * 0.12, 0.05, 0.08], [0.14, 0.1, 0.22], `#2f4a2a`));
        (b.pole([0, 2.5, -0.1], [0, 2.2, -0.05], 0.01, 0.01, IRON, 3), b.oval([0, 1.7, 0.05], [0.3, 0.55, 0.12], `#e8b23a`, void 0, 8));
      });
      solid(d, 5.2, -4.0, 0.4, 1);
      put(d, 4.6, -1.5, 0, 0.3, () => (b.pole([0, 0, 0], [0, 0.4, 0], 0.17, 0.2, `#9aa2a6`, 10), b.ring([0, 0.4, 0], 0.2, 0.015, `#7a8286`, [Math.PI / 2, 0, 0], 10)));
      // barquito de madera en una repisa y boyas colgadas
      at(d, 1.8, -4.66, 0, () => {
        (b.box([0, 2.0, 0.12], [1.4, 0.05, 0.28], WOOD), b.oval([0, 2.12, 0.12], [0.45, 0.1, 0.12], pick(d, [`#3e5f86`, `#b8301f`, `#f2ead8`]), void 0, 8), b.pole([0, 2.15, 0.12], [0, 2.6, 0.12], 0.01, 0.01, WOOD, 3), b.box([0.1, 2.4, 0.12], [0.2, 0.3, 0.005], `#f4f1ea`));
        P.frame(d, 0, 3.0, 0.7, 0.5, `#8ab0c8`);
      });
      for (let k = 0; k < 3; k++) at(d, 2.4 + k * 0.5, -2.6, 0, () => (b.pole([0, 5.5, 0], [0, 4.4, 0], 0.006, 0.006, `#c9b48a`, 3), b.oval([0, 4.3, 0], [0.13, 0.13, 0.13], [`#e86a3a`, `#f2ead8`, `#e8b23a`][k], void 0, 8)));
      P.rug(d, -0.4, -1.2, 3, 2.4, [`#3e5f86`, `#e8dcc0`, `#8ab0c8`]);
    },
  };

  // Casa de veraneo (As Eiras, cerca de la playa): tumbonas, sombrilla, toallas, flotador, cubo y pala.
  const veraneo = {
    name: `la casa de veraneo`,
    lvSolo: !0,
    draw(d) {
      const b = d.b,
        c1 = pick(d, [`#3e8fb0`, `#e8b23a`, `#e86a3a`, `#5db08a`]),
        c2 = pick(d, [`#f4f1ea`, `#f2c2c2`, `#a8d0e8`]);
      // sofá cama con funda de rayas
      put(d, 0, -3.9, 0, 1.3, () => {
        P.sofa(d, 2.4, c2);
        for (let k = 0; k < 6; k++) b.box([-1.0 + k * 0.4, 0.58, 0.08], [0.18, 0.01, 0.72], c1);
      }, 1.1);
      // tumbonas plegadas contra la pared
      for (let k = 0; k < 2; k++) at(d, -5.4, -4.2 + k * 0.35, Math.PI / 2, () => {
        (b.box([0, 0.85, 0], [0.6, 1.7, 0.04], k ? c1 : c2), b.box([0, 0.85, -0.03], [0.66, 1.76, 0.03], `#e8e6e0`));
      });
      solid(d, -5.3, -4.0, 0.45, 1.8);
      // sombrilla cerrada
      at(d, 5.0, -4.2, 0, () => (b.pole([0, 0, 0], [0.1, 2.2, 0.05], 0.025, 0.025, `#e8e6e0`, 5), b.pole([0.07, 1.3, 0.04], [0.1, 2.1, 0.05], 0.12, 0.03, c1, 8)));
      // mesa de terraza blanca con sillas
      put(d, 0.2, -0.8, 0, 0.6, () => {
        (P.roundTable(d, 0.5, `#f2f0ea`, 0.72), b.pole([0, 0.73, 0], [0, 0.95, 0], 0.07, 0.06, `#a8d0e8`, 8));
        (b.oval([0.2, 0.78, 0.1], [0.1, 0.05, 0.1], `#f2e27a`, void 0, 8), b.box([-0.2, 0.74, -0.1], [0.24, 0.02, 0.18], `#f4f1ea`));
      });
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3 + 0.4;
        put(d, 0.2 + Math.sin(a) * 0.85, -0.8 + Math.cos(a) * 0.85, a + Math.PI, 0.3, () => P.chair(d, `#f2f0ea`));
      }
      // toallas en un tendedero, flotador, cubo y pala
      put(d, 3.2, -1.8, Math.PI / 2, 0.6, () => {
        for (const a of [-1, 1]) (b.pole([a * 0.55, 0, -0.3], [a * 0.55, 1.2, 0], 0.015, 0.015, `#c9c9c4`, 4), b.pole([a * 0.55, 0, 0.3], [a * 0.55, 1.2, 0], 0.015, 0.015, `#c9c9c4`, 4));
        b.pole([-0.6, 1.2, 0], [0.6, 1.2, 0], 0.012, 0.012, `#c9c9c4`, 4);
        for (let k = 0; k < 2; k++) b.box([-0.25 + k * 0.5, 0.85, 0.02], [0.45, 0.7, 0.02], k ? c1 : pick(d, [`#e86a3a`, `#7b4f7d`, `#f2e27a`]));
      });
      at(d, 4.4, 0.4, 0, () => (b.ring([0, 0.1, 0], 0.3, 0.1, c1, [Math.PI / 2, 0, 0], 12), b.pole([0.5, 0, 0.3], [0.5, 0.2, 0.3], 0.1, 0.12, `#e86a3a`, 8), b.pole([0.65, 0, 0.3], [0.85, 0.45, 0.35], 0.012, 0.012, `#e8b23a`, 4)));
      solid(d, 4.5, 0.4, 0.5, 0.3);
      // nevera portátil y chanclas
      put(d, -3.6, -3.9, 0, 0.35, () => (b.box([0, 0.22, 0], [0.6, 0.44, 0.4], `#f4f1ea`), b.box([0, 0.46, 0], [0.62, 0.05, 0.42], c1)));
      at(d, -1.6, 1.6, 0, () => {
        for (const a of [-1, 1]) b.oval([a * 0.1, 0.015, 0], [0.06, 0.015, 0.14], c1, void 0, 6);
      });
      // estrellas de mar y caracolas en una repisa, cuadro del mar
      at(d, 0, -4.7, 0, () => {
        (b.box([0, 1.9, 0.12], [1.6, 0.04, 0.22], `#f2f0ea`));
        for (let k = 0; k < 5; k++) b.oval([-0.6 + k * 0.3, 1.96, 0.12], [0.07, 0.05, 0.07], pick(d, [`#f2c2a2`, `#e8d8c8`, `#e86a3a`]), void 0, 5);
        P.frame(d, 0, 2.8, 1.0, 0.6, `#8ac8e0`);
      });
      P.pot(d, 3.6, 0, -3.8, 1.2);
      solid(d, 3.6, -3.8, 0.35);
      P.rug(d, 0.2, -1.4, 3.6, 3, [`#e8dcc0`, c1, `#f4f1ea`]);
    },
  };

  // Casa rectoral (Abadía de Eiras): escritorio, librerías, crucifijo, reclinatorio y mesa larga.
  const rectoral = {
    name: `la casa rectoral`,
    lvSolo: !0,
    draw(d) {
      const b = d.b;
      for (const x of [-3.6, -1.9, 1.9, 3.6]) put(d, x, -4.5, 0, 0.7, () => {
        const rows = P.shelf(d, 1.6, 3.0, 0.36, WOOD);
        for (const y of rows) P.books(d, -0.72, 0.7, y);
      }, 3);
      // crucifijo sencillo en la pared del fondo
      at(d, 0, -4.71, 0, () => (b.box([0, 2.6, 0.03], [0.07, 0.9, 0.05], WOOD), b.box([0, 2.8, 0.03], [0.45, 0.07, 0.05], WOOD)));
      put(d, 0, -3.6, 0, 0.4, () => (b.box([0, 0.12, 0.15], [0.6, 0.24, 0.3], `#5a2a2a`), b.box([0, 0.5, -0.15], [0.6, 1.0, 0.12], WOOD), b.box([0, 1.0, -0.05], [0.65, 0.05, 0.3], WOOD)));
      // escritorio con candelabro y libro abierto
      put(d, 2.2, -2.0, -Math.PI / 2, 0.9, () => {
        (P.table(d, 1.8, 0.9, WOOD), b.box([0, 0.4, 0], [1.6, 0.6, 0.7], WOOD));
        (b.box([0.2, 0.83, 0], [0.5, 0.03, 0.35], `#f3ead6`), b.box([0.2, 0.84, 0], [0.01, 0.01, 0.35], WOOD2), b.pole([-0.6, 0.82, 0.2], [-0.6, 1.1, 0.2], 0.05, 0.03, BRASS, 6), d.g.oval([-0.6, 1.17, 0.2], [0.02, 0.05, 0.02], `#ffcf6a`, void 0, 5), b.pole([0.6, 0.82, -0.2], [0.6, 0.9, -0.2], 0.04, 0.04, IRON, 6));
      }, 0.9);
      put(d, 1.4, -2.0, Math.PI / 2, 0.35, () => P.chair(d, `#5a2a2a`));
      // mesa larga con bancos para las reuniones del pueblo
      put(d, -1.6, -0.6, Math.PI / 2, 1.3, () => {
        (P.table(d, 2.8, 0.9, WOOD2), b.box([0, 0.82, 0], [2.4, 0.01, 0.4], `#f3ead6`));
        for (const a of [-1, 1]) b.box([0, 0.44, a * 0.75], [2.6, 0.06, 0.3], WOOD);
        (b.pole([0.6, 0.82, 0], [0.6, 1.05, 0], 0.08, 0.06, `#b5653f`, 8), b.pole([-0.5, 0.82, 0.1], [-0.5, 0.95, 0.1], 0.05, 0.04, `#f4f1ea`, 6));
      }, 0.8);
      // candelabros de pie
      for (const x of [-4.6, 4.6]) put(d, x, -3.3, 0, 0.25, () => (b.pole([0, 0, 0], [0, 0.05, 0], 0.18, 0.18, BRASS, 8), b.pole([0, 0.05, 0], [0, 1.4, 0], 0.03, 0.02, BRASS, 5), b.pole([0, 1.4, 0], [0, 1.65, 0], 0.035, 0.035, `#f6efe2`, 6), d.g.oval([0, 1.72, 0], [0.025, 0.06, 0.025], `#ffcf6a`, void 0, 5)));
      // cuadro de la iglesia (dibujo sencillo)
      at(d, 5.66, -2.6, -Math.PI / 2, () => {
        (b.box([0, 2.6, 0.01], [1.2, 0.9, 0.05], BRASS), b.box([0, 2.6, 0.04], [1.06, 0.76, 0.02], `#a8c8d8`), b.box([0, 2.45, 0.05], [0.35, 0.4, 0.01], `#d8d0c0`), b.box([0.12, 2.75, 0.05], [0.12, 0.35, 0.01], `#d8d0c0`), b.box([0, 2.27, 0.05], [1.0, 0.06, 0.01], `#6f8f45`));
      });
      P.rug(d, -1.6, -0.6, 2.4, 3.6, [`#5a2a2a`, `#c9a26a`, `#5a2a2a`]);
    },
  };

  // ---------- cuadras y alpendres ----------
  // Pajar: balas de paja, carro del país, horcas, saco de pienso y alguna gallina suelta.
  const pajar = {
    name: `el pajar`,
    draw(d) {
      const b = d.b;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3 - (i > 2 ? 1 : 0); j++) b.box([-4.5 + i * 1.05, 0.33 + j * 0.62, -4.0 + (j % 2) * 0.1], [1.0, 0.6, 0.7], mix(`#d9b25a`, `#efd27e`, d.rng()));
      solid(d, -3.0, -3.9, 2.2, 1.9);
      for (let k = 0; k < 3; k++) b.box([-4.5 + k * 1.05, 0.33, -3.2], [1.0, 0.6, 0.7], mix(`#d9b25a`, `#efd27e`, d.rng()));
      // carro del país con dos ruedas grandes
      put(d, 2.0, -1.2, 0.3, 1.6, () => {
        (b.box([0, 0.85, 0], [1.4, 0.08, 2.4], WOOD2));
        for (const a of [-1, 1]) {
          b.box([a * 0.68, 1.05, 0], [0.06, 0.35, 2.4], WOOD2);
          (b.pole([a * 0.72, 0.6, -0.1], [a * 0.84, 0.6, -0.1], 0.6, 0.6, WOOD, 16), b.pole([a * 0.71, 0.6, -0.1], [a * 0.85, 0.6, -0.1], 0.14, 0.14, WOOD2, 8));
        }
        (b.pole([-0.9, 0.6, -0.1], [0.9, 0.6, -0.1], 0.05, 0.05, WOOD, 6), b.pole([0, 0.85, 1.2], [0, 0.6, 3.0], 0.06, 0.05, WOOD, 6));
        for (let k = 0; k < 6; k++) b.oval([(d.rng() - 0.5) * 1.0, 1.0, (d.rng() - 0.5) * 2], [0.25, 0.12, 0.25], `#e3c46b`, void 0, 6);
      }, 1.2);
      // horcas y rastrillo en la pared
      at(d, 5.6, -3.0, -Math.PI / 2, () => {
        for (let k = 0; k < 3; k++) {
          const x = -0.5 + k * 0.5;
          (b.pole([x, 0.2, 0.08], [x, 2.6, 0.06], 0.025, 0.025, `#c9a26a`, 4));
          for (let j = -1; j <= 1; j++) b.pole([x + j * 0.06, 2.6, 0.06], [x + j * 0.08, 2.95, 0.08], 0.008, 0.008, `#7a7a76`, 3);
        }
      });
      // paja por el suelo
      for (let k = 0; k < 50; k++) b.box([(d.rng() - 0.5) * 9, 0.02, (d.rng() - 0.5) * 7], [0.4, 0.02, 0.03], `#e3c46b`, [0, d.rng() * 3, 0]);
      // saco de pienso y gallinas
      put(d, -1.0, 0.4, 0.3, 0.35, () => (b.oval([0, 0.35, 0], [0.32, 0.38, 0.28], `#d8c9a4`, void 0, 8), b.oval([0, 0.75, 0], [0.12, 0.08, 0.1], `#c9b48a`, void 0, 6)), 0.7);
      for (let k = 0; k < 3; k++) at(d, -2.2 + k * 0.7, 1.2 + (k % 2) * 0.4, 0, () => P.hen(d, 0, 0, 0, d.rng() * 6));
    },
  };

  // Garaje del tractor: tractor pequeño, banco de trabajo, panel de herramientas, bidones y ruedas.
  const garaje = {
    name: `el garaje del tractor`,
    draw(d) {
      const b = d.b,
        col = pick(d, [`#b8301f`, `#3e7a3e`, `#2f5f9a`, `#d8a02a`]);
      put(d, 0.6, -1.4, 0.15, 1.7, () => {
        (b.box([0, 1.0, 0.6], [0.8, 0.6, 1.6], col), b.box([0, 1.32, 0.6], [0.82, 0.06, 1.62], mix(col, `#000000`, 0.2)), b.box([0, 1.0, -0.5], [1.0, 0.7, 0.8], col));
        (b.box([0, 1.45, -0.6], [0.5, 0.1, 0.45], `#1e1e1e`), b.box([0, 1.8, -0.85], [0.5, 0.6, 0.08], `#1e1e1e`), b.pole([0, 1.3, -0.1], [0, 1.75, -0.3], 0.02, 0.02, `#1e1e1e`, 4), b.ring([0, 1.78, -0.32], 0.16, 0.02, `#1e1e1e`, [Math.PI / 2.6, 0, 0], 10));
        (b.pole([0.25, 1.3, 1.2], [0.25, 2.1, 1.2], 0.05, 0.05, `#2b2b2b`, 6), b.box([0, 1.0, 1.42], [0.6, 0.45, 0.05], `#c9c9c4`));
        for (const a of [-1, 1]) {
          (b.pole([a * 0.55, 0.75, -0.5], [a * 0.8, 0.75, -0.5], 0.75, 0.75, `#1e1e1e`, 16), b.pole([a * 0.54, 0.75, -0.5], [a * 0.81, 0.75, -0.5], 0.38, 0.38, col, 10));
          (b.pole([a * 0.42, 0.42, 0.95], [a * 0.6, 0.42, 0.95], 0.42, 0.42, `#1e1e1e`, 14), b.pole([a * 0.41, 0.42, 0.95], [a * 0.61, 0.42, 0.95], 0.2, 0.2, col, 8));
          b.box([a * 0.68, 1.45, -0.5], [0.3, 0.05, 0.9], mix(col, `#000000`, 0.2));
        }
      }, 1.5);
      // banco de trabajo con tornillo y panel de herramientas
      put(d, -3.0, -4.3, 0, 1.2, () => {
        (P.table(d, 2.6, 0.8, `#8a6a4a`, 0.9), b.box([0, 0.3, 0], [2.4, 0.04, 0.7], `#8a6a4a`), b.box([1.0, 0.98, 0.3], [0.2, 0.16, 0.25], `#3e5f86`));
        (b.box([0, 2.0, -0.38], [2.6, 1.6, 0.04], `#c9a26a`));
        for (let k = 0; k < 10; k++) {
          const x = -1.1 + k * 0.24;
          b.box([x, 1.8 + (k % 3) * 0.4, -0.34], k % 2 ? [0.05, 0.35, 0.03] : [0.2, 0.05, 0.03], k % 3 ? `#7a7a76` : `#b8301f`);
        }
        for (let k = 0; k < 4; k++) b.box([-0.8 + k * 0.4, 0.98, 0], [0.25, 0.12, 0.18], pick(d, [`#b8301f`, `#e8b23a`, `#3e5f86`, `#5d9a4a`]));
      }, 1.2);
      // bidones y ruedas apiladas
      for (const [x, z, c] of [[4.4, -4.1, `#3e7a3e`], [4.4, -3.4, `#b8301f`], [3.7, -4.1, `#2f5f9a`]]) put(d, x, z, 0, 0.35, () => (b.pole([0, 0, 0], [0, 0.9, 0], 0.3, 0.3, c, 12), b.ring([0, 0.3, 0], 0.31, 0.02, mix(c, `#000000`, 0.3), [Math.PI / 2, 0, 0], 12), b.ring([0, 0.6, 0], 0.31, 0.02, mix(c, `#000000`, 0.3), [Math.PI / 2, 0, 0], 12)), 0.9);
      put(d, -4.4, 1.0, 0, 0.6, () => {
        for (let k = 0; k < 3; k++) b.ring([0, 0.13 + k * 0.24, 0], 0.4, 0.12, `#1e1e1e`, [Math.PI / 2, 0, 0], 14);
      }, 0.8);
      // arado y sacos de abono
      put(d, 3.8, 1.0, 0.6, 0.8, () => {
        (b.pole([0, 0.4, -0.7], [0, 0.4, 0.7], 0.06, 0.06, `#5a5a58`, 6), b.box([0, 0.2, 0.6], [0.5, 0.4, 0.1], `#7a7a76`, [0.4, 0, 0]));
        for (const a of [-1, 1]) b.box([a * 0.25, 0.25, 0], [0.04, 0.5, 1.2], `#5a5a58`);
      }, 0.6);
      for (const x of [-1.6, -0.9]) put(d, x, 1.6, d.rng(), 0.35, () => b.box([0, 0.2, 0], [0.5, 0.4, 0.8], `#e8e2d6`), 0.5);
      // mancha de aceite
      b.oval([0.6, 0.012, -1.4], [0.6, 0.005, 0.4], `#3a3634`, void 0, 10);
    },
  };

  // Gallinero: perchas, nidales con huevos, comedero, bebedero y gallinas.
  const gallinero = {
    name: `el gallinero`,
    draw(d) {
      const b = d.b;
      // nidales en la pared del fondo
      put(d, -1.5, -4.4, 0, 1.4, () => {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
          const x = -1.2 + i * 0.8,
            y = 0.5 + j * 0.6;
          (b.box([x, y - 0.25, 0], [0.75, 0.04, 0.5], WOOD2), b.box([x - 0.37, y, 0], [0.03, 0.5, 0.5], WOOD2), b.oval([x, y - 0.18, 0.05], [0.25, 0.06, 0.18], `#e3c46b`, void 0, 6));
          d.rng() > 0.35 && b.oval([x + 0.05, y - 0.1, 0.05], [0.04, 0.05, 0.04], pick(d, [`#f4efe4`, `#e8c9a0`]), void 0, 6);
          d.rng() > 0.6 && P.hen(d, x, y - 0.25, 0, 0);
        }
        b.box([0.4, 1.45, 0], [0.05, 1.3, 0.5], WOOD2);
      }, 1.4);
      // perchas en escalera
      put(d, 3.4, -3.4, 0, 1.2, () => {
        for (let k = 0; k < 4; k++) b.pole([-1, 0.4 + k * 0.45, -0.6 + k * 0.3], [1, 0.4 + k * 0.45, -0.6 + k * 0.3], 0.03, 0.03, WOOD, 5);
        for (const a of [-1, 1]) b.pole([a * 1.0, 0, -0.8], [a * 1.0, 1.9, 0.4], 0.04, 0.04, WOOD, 5);
        for (let k = 0; k < 4; k++) P.hen(d, -0.6 + k * 0.4, 0.42 + (k % 4) * 0.45, -0.6 + (k % 4) * 0.3, Math.PI / 2);
      }, 1.8);
      // comedero, bebedero y saco de maíz
      put(d, 0, -0.6, 0, 0.6, () => {
        (b.box([0, 0.12, 0], [1.2, 0.24, 0.3], `#9aa2a6`), b.box([0, 0.2, 0], [1.1, 0.06, 0.2], `#e3b23a`));
        (b.pole([0.9, 0, 0.6], [0.9, 0.35, 0.6], 0.2, 0.15, `#c9c9c4`, 10), b.pole([0.9, 0, 0.6], [0.9, 0.06, 0.6], 0.28, 0.28, `#9aa2a6`, 10));
      }, 0.4);
      put(d, -4.4, -1.0, 0, 0.35, () => (b.oval([0, 0.35, 0], [0.32, 0.38, 0.28], `#d8c9a4`, void 0, 8), b.oval([0.1, 0.75, 0], [0.18, 0.05, 0.14], `#e3b23a`, void 0, 6)), 0.7);
      for (let k = 0; k < 5; k++) at(d, -2.5 + d.rng() * 5, 0.4 + d.rng() * 1.6, 0, () => P.hen(d, 0, 0, 0, d.rng() * 6));
      for (let k = 0; k < 40; k++) b.oval([(d.rng() - 0.5) * 9, 0.01, (d.rng() - 0.5) * 7], [0.05, 0.005, 0.05], `#e3b23a`, void 0, 4);
      for (let k = 0; k < 40; k++) b.box([(d.rng() - 0.5) * 9, 0.02, (d.rng() - 0.5) * 7], [0.35, 0.02, 0.03], `#e3c46b`, [0, d.rng() * 3, 0]);
    },
  };

  // Cobertizo de la barca (orillas del Miño): barca sobre caballetes, redes, remos y nasas.
  const cobertizo = {
    name: `el cobertizo de la barca`,
    draw(d) {
      const b = d.b,
        hull = pick(d, [`#3e5f86`, `#b8301f`, `#3e7a5a`, `#e8e2d6`]);
      put(d, 0.3, -1.4, Math.PI / 2, 1.8, () => {
        for (const z of [-0.9, 0.9]) for (const a of [-1, 1]) b.pole([a * 0.5, 0, z], [0, 0.7, z], 0.04, 0.04, WOOD, 4);
        for (const z of [-0.9, 0.9]) b.box([0, 0.7, z], [0.9, 0.06, 0.1], WOOD);
        b.oval([0, 1.0, 0], [0.75, 0.42, 2.2], hull, void 0, 14);
        (b.oval([0, 1.41, 0], [0.64, 0.03, 2.02], mix(WOOD2, `#3a2a20`, 0.35), void 0, 14), b.oval([0, 1.39, 0], [0.76, 0.035, 2.22], mix(hull, `#ffffff`, 0.45), void 0, 14));
        for (const z of [-0.7, 0.1, 0.9]) b.box([0, 1.45, z], [1.1 - Math.abs(z) * 0.3, 0.05, 0.26], WOOD2);
        for (const a of [-1, 1]) (b.pole([a * 0.28, 1.5, 1.2], [a * 0.36, 1.5, -1.3], 0.03, 0.03, WOOD2, 4), b.box([a * 0.37, 1.5, -1.5], [0.14, 0.03, 0.45], WOOD2));
      }, 1.4);
      // redes y remos
      at(d, 1.5, -4.66, 0, () => {
        for (let k = 0; k < 14; k++) b.pole([-1.4 + k * 0.2, 3.8, 0.05], [-1.2 + k * 0.17, 1.2 + d.rng() * 0.3, 0.12], 0.01, 0.01, `#c8b78e`, 3);
        for (let k = 0; k < 8; k++) b.pole([-1.4, 1.4 + k * 0.3, 0.1], [1.4, 1.5 + k * 0.3, 0.1], 0.008, 0.008, `#c8b78e`, 3);
        b.pole([-1.5, 3.85, 0.05], [1.5, 3.85, 0.05], 0.03, 0.03, WOOD, 5);
      });
      at(d, -4.8, -4.5, 0, () => {
        for (let k = 0; k < 2; k++) (b.pole([k * 0.3, 0, 0], [k * 0.3 + 0.2, 3.0, 0.1], 0.035, 0.035, WOOD2, 5), b.box([k * 0.3 + 0.02, 0.35, 0.01], [0.16, 0.6, 0.03], WOOD2));
      });
      solid(d, -4.6, -4.4, 0.5, 3);
      for (const [x, z, r] of [[-3.6, -3.8, 0.2], [-2.8, -4.0, -0.4]]) put(d, x, z, r, 0.45, () => {
        b.pole([0, 0.32, -0.6], [0, 0.32, 0.6], 0.3, 0.06, `#b98a52`, 10);
        for (const t of [-0.4, 0, 0.4]) b.ring([0, 0.32, t], 0.3 - (t + 0.6) * 0.19, 0.015, `#8a6038`, void 0, 10);
      }, 0.7);
      for (let k = 0; k < 4; k++) put(d, 4.6, -3.8 + k * 0.6, 0, 0.3, () => b.oval([0, 0.2, 0], [0.2, 0.2, 0.2], k % 2 ? `#e86a3a` : `#f2ead8`, void 0, 8), 0.4);
      // cubos, cabos enrollados y ancla
      for (const [x, z] of [[-3.8, 1.2], [3.4, 1.4]]) put(d, x, z, 0, 0.4, () => {
        for (let k = 0; k < 4; k++) b.ring([0, 0.04 + k * 0.06, 0], 0.3 - k * 0.02, 0.03, `#d8c9a4`, [Math.PI / 2, 0, 0], 12);
      }, 0.3);
      at(d, 5.6, 0.0, -Math.PI / 2, () => (b.pole([0, 1.0, 0.1], [0, 2.0, 0.1], 0.03, 0.03, IRON, 5), b.ring([0, 2.08, 0.1], 0.08, 0.015, IRON, void 0, 8), b.pole([-0.3, 1.1, 0.1], [0.3, 1.1, 0.1], 0.03, 0.03, IRON, 5)));
    },
  };

  const NEW = { cocinaLena, labrega, salon, cocinaModerna, despacho, salonNoble, galeria, viticultor, bodega, pescador, veraneo, rectoral, pajar, garaje, gallinero, cobertizo };

  // ---------- qué cuarto toca en cada edificio ----------
  const TOWNS = [
    { id: `eiras`, x: 1400, z: 4830, r: 800 },
    { id: `acevedo`, x: -560, z: 4800, r: 480 },
    { id: `belesar`, x: 4470, z: 5240, r: 420 },
    { id: `burgueira`, x: 816, z: 2963, r: 900 },
  ];
  const town = (h) => TOWNS.find((t) => Math.hypot(h.x - t.x, h.z - t.z) < t.r)?.id ?? `costa`;
  const near = (h, x, z, r) => Math.hypot(h.x - x, h.z - z) < r;
  // Tipo de edificio a partir de lo que el juego sabe de él (fachada, plantas, superficie).
  function kindOf(h, info) {
    const L = info.look ?? {};
    if (/adega|bodega/i.test(L.shop ?? ``)) return `adega`;
    if (/abad|reitoral|rectoral/i.test(L.shop ?? ``)) return `rectoral`;
    if (info.barn) return `cuadra`;
    // Repaso: el portón ancho y una sola planta es una nave o un garaje, no una vivienda
    if (L.dt === `g` && (L.f ?? 1) < 2 && info.storeys !== 2) return `nave`;
    if (L.pil || (L.bal && L.f >= 2 && L.hip) || L.balAll || (h.area >= 150 && info.storeys === 2)) return `noble`;
    if (L.st) return `piedra`;
    // bajo de piedra y planta encalada: la casa vieja de labranza o de viña
    if (L.b && L.bh >= 2 && L.dt !== `m`) return `piedra`;
    if (L.blk || L.dt === `m` || L.dt === `g`) return `moderna`;
    if (L.w) return h.area >= 110 ? `noble` : `moderna`;
    // sin fachada conocida: casas pequeñas y viejas o casas de ahora, mitad y mitad
    return hash(h.id * 2654435761) % 100 < 55 ? `piedra` : `moderna`;
  }
  function hash(n) {
    n = Math.imul(n ^ (n >>> 15), 2246822519);
    n = Math.imul(n ^ (n >>> 13), 3266489917);
    return (n ^ (n >>> 16)) >>> 0;
  }
  const byName = (list, name) => list.find((t) => t.name === name);
  function pool(kind, where, info) {
    const H = (n) => byName(info.homes, n),
      B = (n) => byName(info.barns, n),
      seen = [];
    const add = (...xs) => xs.forEach((x) => x && seen.push(x));
    switch (kind) {
      case `adega`:
        add(bodega);
        break;
      case `rectoral`:
        add(rectoral);
        break;
      case `cuadra`:
        add(pajar, garaje, gallinero, B(`a corte do gando`), B(`o alpendre das ferramentas`));
        if (where === `belesar`) add(bodega, bodega, B(`a adega`), cobertizo);
        else if (where === `eiras`) add(cobertizo, cobertizo, B(`a adega`), gallinero);
        else add(pajar, B(`a adega`));
        break;
      case `nave`:
        add(garaje, garaje, cobertizo, B(`o alpendre das ferramentas`), H(`o obradoiro de carpintaría`));
        break;
      case `noble`:
        add(salonNoble, salonNoble, galeria, despacho, salon, H(`a biblioteca`), H(`a casa da música`));
        if (where === `eiras`) add(veraneo);
        if (where === `belesar`) add(viticultor);
        break;
      case `piedra`:
        add(cocinaLena, cocinaLena, labrega, H(`a lareira da familia`), H(`o tear da avoa`), H(`o forno de pan`), H(`o obradoiro de carpintaría`));
        if (where === `belesar`) add(viticultor, viticultor, bodega, bodega);
        else if (where === `eiras`) add(pescador, pescador, labrega);
        else add(labrega, H(`a casa do mariñeiro`), H(`a casa dos animais`));
        break;
      default:
        add(salon, salon, cocinaModerna, cocinaModerna, despacho, H(`o estudio de fotografía`), H(`o cuarto dos rapaces`), H(`a casa da música`), H(`o obradoiro de pintura`), H(`o invernadoiro`));
        if (where === `eiras`) add(veraneo, veraneo, veraneo, pescador);
        else if (where === `belesar`) add(viticultor, viticultor);
        else add(H(`a casa do mariñeiro`), galeria);
    }
    return seen;
  }
  const cache = new Map();
  function choose(h, info) {
    if (!h || typeof h.id !== `number`) return;
    const key = h.id;
    if (cache.has(key)) return cache.get(key);
    let out;
    try {
      const where = town(h),
        kind = kindOf(h, info),
        list = pool(kind, where, info);
      if (list.length) {
        // las casas de al lado no repiten: se mezcla el id y la posición
        const trade = list[hash(h.id * 7 + ((h.x * 3) | 0) + ((h.z * 5) | 0)) % list.length];
        // «barn» no se cambia: en una casa de dos plantas quitaría la escalera al piso de arriba.
        const shop = info.look?.shop;
        out = { trade, kind, town: where, title: shop ? `${shop} · ${trade.name}` : void 0 };
      }
    } catch (e) {
      console.warn(`[Evergrove] interiores`, e);
    }
    cache.set(key, out);
    return out;
  }

  E.use({
    id: `interiores`,
    setup(E) {
      E._interior = choose;
      // Para quien programa: qué tipo y qué cuarto le toca a una casa.
      E.interiores = { trades: NEW, choose, kindOf, town };
    },
  });
})();
