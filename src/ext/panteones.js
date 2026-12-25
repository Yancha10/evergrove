// Panteones redondos de cada zona: una rotonda de piedra junto al cementerio o al santuario de
// cada lugar, con su puerta directa a los pisos infinitos. Por dentro el edificio es el mismo
// (src/ext/galeria.js) y guarda los mismos recuerdos, se entre por donde se entre: así una familia
// encuentra al suyo desde cualquier sitio. Cada zona lo ve con sus propios colores.
// Coste: una malla de piedra y otra de luz por zona, hechas una vez con el mundo.
(() => {
  const E = globalThis.Evergrove;
  if (!E) return;
  const R = 2.35; // radio del muro
  // zona, nombre, x, z, hacia dónde mira la puerta (radianes), piedra, tejado, luz
  const SITIOS = [
    [`oak`, `Valle del Roble`, -16.1, 6.9, 2.73, `#a9a493`, `#5c7a5a`, `#ffcf86`],
    [`ice`, `Altos de la Aurora`, -96.8, -76.2, 3.12, `#c3cbd6`, `#6d86a8`, `#ffdca0`],
    [`pool`, `Oasis del Ocre`, 84.7, 58.8, 2.73, `#dcc39a`, `#2f7f7c`, `#ffd08a`],
    [`burg`, `Burgueira`, 541.3, 2994.5, 0.78, `#a8a294`, `#8f5140`, `#ffcf86`],
    [`eiras`, `As Eiras`, 1942.5, 4040.2, 2.17, `#b3ab9b`, `#7c5a4a`, `#ffcf86`],
    [`belesar`, `Belesar`, 4298.3, 5054.5, -3.11, `#8f897d`, `#4d535c`, `#ffc67c`],
    [`acevedo`, `Acevedo`, -650.8, 4719.8, -1, `#a59f90`, `#9a5a45`, `#ffcf86`],
  ];
  const lista = SITIOS.map(([land, nome, x, z, yaw, piedra, teja, luz]) => {
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    return { land, nome, x, z, yaw, piedra, teja, luz, puerta: [x + s * 2.9, z + c * 2.9], sale: [x + s * 4.4, z + c * 4.4] };
  });
  const TAU = Math.PI * 2;

  function uno(p, { g, u, objects, Shape, alto, cartel, W }) {
    // el suelo es el de la puerta; por el lado bajo de la cuesta, el zócalo baja hasta la tierra
    const y = alto(...p.puerta) + 0.12;
    let bajo = y;
    for (let a = 0; a < TAU; a += 0.5) bajo = Math.min(bajo, alto(p.x + Math.cos(a) * 2.9, p.z + Math.sin(a) * 2.9));
    const s = new Shape(),
      b = new Shape(),
      G = new W(),
      cu = (r, y0, y1, col, n = 28, r1 = r) => s.pole([0, y0, 0], [0, y1, 0], r, r1, col, n);
    const claro = `#e4ddcd`;
    // zócalo y dos escalones
    (cu(R + 0.5, bajo - y - 0.6, -0.02, p.piedra), cu(R + 0.36, -0.03, 0.14, claro));
    s.box([0, -0.08, R + 0.5], [1.7, 0.16, 0.7], claro).box([0, 0.02, R + 0.32], [1.5, 0.18, 0.5], p.piedra);
    // el muro, sus nichos encendidos y las columnas
    cu(R - 0.22, 0.1, 2.75, p.piedra);
    for (let i = 0; i < 14; i++) {
      const a = ((i + 0.5) / 14) * TAU,
        x = Math.sin(a),
        z = Math.cos(a);
      if (z > 0.86) continue; // la puerta
      s.pole([x * R, 0.14, z * R], [x * R, 0.3, z * R], 0.17, 0.15, claro, 8);
      s.pole([x * R, 0.3, z * R], [x * R, 2.42, z * R], 0.115, 0.095, claro, 8);
      s.pole([x * R, 2.42, z * R], [x * R, 2.62, z * R], 0.11, 0.18, claro, 8);
      // entre columna y columna, tres nichos: se ve de fuera lo que hay dentro
      const m = a + TAU / 28;
      if (Math.cos(m) > 0.8) continue;
      for (let k = 0; k < 3; k++) {
        const r = R - 0.225,
          h = 0.72 + k * 0.62;
        s.box([Math.sin(m) * r, h, Math.cos(m) * r], [0.5, 0.52, 0.08], claro, [0, m, 0]);
        ((i * 5 + k * 3) % 7 ? b : s).box([Math.sin(m) * (r + 0.035), h, Math.cos(m) * (r + 0.035)], [0.34, 0.36, 0.05], (i * 5 + k * 3) % 7 ? p.luz : `#4a463f`, [0, m, 0]);
      }
    }
    // cornisa, cúpula y linterna
    (cu(R + 0.22, 2.6, 2.78, claro), cu(R + 0.34, 2.78, 2.9, p.piedra));
    const N = 7,
      cr = (t) => (R + 0.12) * Math.cos(t * 1.36),
      cy = (t) => 2.9 + 1.75 * Math.sin(t * 1.36);
    for (let i = 0; i < N; i++) cu(cr(i / N), cy(i / N), cy((i + 1) / N), p.teja, 28, cr((i + 1) / N));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      for (let k = 0; k < N; k++) {
        const q = k / N,
          w = (k + 1) / N;
        s.pole([Math.sin(a) * (cr(q) + 0.01), cy(q), Math.cos(a) * (cr(q) + 0.01)], [Math.sin(a) * (cr(w) + 0.01), cy(w), Math.cos(a) * (cr(w) + 0.01)], 0.035, 0.035, claro, 4);
      }
    }
    const L = cy(1);
    (cu(0.62, L - 0.06, L + 0.1, claro, 14), b.pole([0, L + 0.1, 0], [0, L + 0.62, 0], 0.3, 0.3, p.luz, 12));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      s.pole([Math.sin(a) * 0.45, L + 0.1, Math.cos(a) * 0.45], [Math.sin(a) * 0.45, L + 0.62, Math.cos(a) * 0.45], 0.045, 0.045, claro, 6);
    }
    (cu(0.58, L + 0.62, L + 0.7, claro, 14), cu(0.52, L + 0.7, L + 1.05, p.teja, 14, 0.05), s.oval([0, L + 1.12, 0], [0.09, 0.09, 0.09], `#e0b45a`, void 0, 8));
    // la puerta: arco de dovelas y la luz de dentro
    for (const e of [-1, 1]) s.box([e * 0.74, 1.05, R - 0.02], [0.3, 1.95, 0.55], claro);
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      s.box([Math.cos(a) * 0.74, 2.02 + Math.sin(a) * 0.6, R - 0.02], [0.3, 0.27, 0.55], i % 2 ? p.piedra : claro, [0, 0, a]);
    }
    (b.box([0, 1.05, R - 0.17], [1.2, 1.95, 0.05], p.luz), b.oval([0, 2.02, R - 0.17], [0.6, 0.46, 0.03], p.luz, void 0, 14));
    // dos macetas a los lados
    for (const e of [-1, 1]) {
      s.pole([e * 1.32, -0.05, R + 0.42], [e * 1.32, 0.42, R + 0.42], 0.17, 0.24, p.teja, 10);
      for (let i = 0; i < 6; i++) s.oval([e * 1.32 + Math.sin(i * 2.4) * 0.13, 0.55 + (i % 3) * 0.11, R + 0.42 + Math.cos(i * 2.4) * 0.13], [0.15, 0.14, 0.15], [`#4f7f3e`, `#5f9149`, `#6b9d52`][i % 3], [0, i, 0], 7, 0.16);
      for (let i = 0; i < 4; i++) s.oval([e * 1.32 + Math.sin(i * 1.7) * 0.2, 0.68 + (i % 2) * 0.12, R + 0.42 + Math.cos(i * 1.7) * 0.2], [0.05, 0.045, 0.05], [`#f6f2ea`, `#e86a8a`, `#f2c94c`][i % 3], void 0, 6);
    }
    const m = s.build(u.lit);
    ((m.castShadow = m.receiveShadow = !0), (m.name = `Panteón de ` + p.nome));
    const c = cartel(`Panteón`, 1.5, 0.37);
    c.position.set(0, 2.98, R + 0.4);
    (G.add(m, b.build(u.glow, !1), c), G.position.set(p.x, y, p.z), (G.rotation.y = p.yaw), g.add(G));
    // el círculo de piedra no se atraviesa; la puerta se abre desde el escalón
    objects.push({ x: p.x, z: p.z, r: R + 0.1, h: 5 });
  }

  E.panteones = {
    lista,
    zona: (land) => lista.find((p) => p.land === land),
    // aquí no crece hierba
    pisa: (x, z) => lista.some((p) => Math.abs(p.x - x) < 4 && Math.abs(p.z - z) < 4 && (Math.hypot(p.x - x, p.z - z) < R + 0.7 || Math.hypot(p.puerta[0] - x, p.puerta[1] - z) < 1.3)),
    monta: (k) => lista.forEach((p) => uno(p, k)),
  };
})();
