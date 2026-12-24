// El tren de estrellas y su estación
// ------------------------------------------------------------------------------
// Locomotora de vapor con su caldera de latón, ruedas de radios con bielas que giran, ténder cargado
// de estrellas y tres coches con ventanas encendidas donde viajan mascotas. Se usa parado en la
// estación y en el viaje a Vega. Lo llama el motor (vC y yC en evergrove.js) con sus propias piezas.
// Todo va fundido en pocas mallas: cuerpo, luces, ejes, bielas y chispas.
// ------------------------------------------------------------------------------
globalThis.__LV_TREN = (() => {
  const AZUL = `#24406e`,
    AZUL2 = `#1a2f54`,
    LATON = `#e0ac3e`,
    NEGRO = `#20232b`,
    HIERRO = `#3a3f4a`,
    ROJO = `#b8362c`,
    CREMA = `#f3e6c8`,
    LUZ = `#ffe3a0`;
  const PI = Math.PI;
  // rectángulo de línea fina (filete dorado) en un costado
  const filete = (s, x, y, z, h, l, c = LATON, g = 0.022) => {
    for (const e of [-1, 1]) (s.box([x, y + (e * h) / 2, z], [g, g, l], c), s.box([x, y, z + (e * l) / 2], [g, h, g], c));
  };
  // rueda de radios en el plano yz, vista desde fuera
  const rueda = (s, x, r, radios, c = ROJO) => {
    s.ring([x, 0, 0], r * 0.9, r * 0.1, HIERRO, [0, PI / 2, 0], 26).ring([x, 0, 0], r * 0.78, r * 0.06, c, [0, PI / 2, 0], 26);
    s.pole([x - 0.05, 0, 0], [x + 0.05, 0, 0], r * 0.2, r * 0.2, c, 12).pole([x - 0.065, 0, 0], [x + 0.065, 0, 0], r * 0.09, r * 0.09, LATON, 10);
    for (let i = 0; i < radios; i++) {
      const a = (i / radios) * PI * 2;
      s.pole([x, 0, 0], [x, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8], r * 0.055, r * 0.04, c, 5);
    }
  };
  // pasajeros en la ventana: perro, gato, conejo, pájaro
  const viajero = (s, i, x, y, z, l) => {
    const C = [`#c98f55`, `#6f7480`, `#efe3cf`, `#e0a24a`, `#4c3a34`, `#f4f0e6`][i % 6],
      t = i % 4;
    s.oval([x, y, z], [0.13, 0.13, 0.13], C, void 0, 10).oval([x, y - 0.2, z], [0.15, 0.15, 0.14], C, void 0, 8);
    s.oval([x + l * 0.1, y - 0.035, z], [0.06, 0.05, 0.065], `#fff3df`, void 0, 7).oval([x + l * 0.155, y - 0.015, z], [0.02, 0.018, 0.024], `#231815`, void 0, 5);
    for (const e of [-1, 1]) {
      s.oval([x + l * 0.108, y + 0.045, z + e * 0.05], [0.018, 0.024, 0.02], `#1a1210`, void 0, 5);
      if (t === 0) s.oval([x, y + 0.01, z + e * 0.13], [0.05, 0.1, 0.035], C, [e * 0.25, 0, 0], 7);
      else if (t === 1) s.pole([x, y + 0.08, z + e * 0.07], [x, y + 0.2, z + e * 0.09], 0.055, 0.004, C, 5);
      else if (t === 2) s.oval([x, y + 0.2, z + e * 0.05], [0.03, 0.13, 0.035], C, [e * 0.12, 0, 0], 7);
      else s.oval([x, y - 0.12, z + e * 0.13], [0.09, 0.09, 0.03], C, [e * 0.3, 0, 0], 7);
    }
  };
  function tren({ Shape, T }) {
    const root = new T.Group();
    root.name = `Tren de estrellas`;
    const lit = new T.MeshLambertMaterial({ vertexColors: !0 }),
      // el metal se ilumina un poco solo para que no se quede negro en el espacio
      glow = new T.MeshBasicMaterial({ vertexColors: !0 });
    lit.emissive?.setHex?.(0x10131c);
    const s = new Shape(),
      g = new Shape(),
      ejes = [],
      malla = (sh, m) => new T.Mesh(sh.build(m, !1).geometry, m),
      eje = (z, y, r, fn) => {
        const q = new Shape();
        fn(q);
        const m = malla(q, lit);
        (m.position.set(0, y, z), root.add(m), ejes.push({ m, r }));
      };
    // ================= locomotora (mira a +z)
    // bastidor, estribos y topes
    s.box([0, 0.74, 0.55], [0.95, 0.2, 4.9], NEGRO).box([0, 0.98, 1.35], [1.66, 0.07, 3.3], ROJO);
    for (const e of [-1, 1]) s.box([e * 0.83, 1.0, 1.35], [0.03, 0.1, 3.3], LATON);
    // caldera con sus aros, caja de humos y puerta con estrella
    s.pole([0, 1.66, -0.35], [0, 1.66, 2.35], 0.64, 0.62, AZUL, 26).pole([0, 1.66, 2.33], [0, 1.66, 3.0], 0.655, 0.655, NEGRO, 26);
    for (const z of [-0.2, 0.42, 1.06, 1.7, 2.32]) s.ring([0, 1.66, z], 0.632, 0.028, LATON, void 0, 30);
    s.oval([0, 1.66, 3.0], [0.6, 0.6, 0.13], HIERRO, void 0, 24).ring([0, 1.66, 3.03], 0.5, 0.03, LATON, void 0, 28);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2;
      s.pole([0, 1.66, 3.13], [Math.sin(a) * 0.3, 1.66 + Math.cos(a) * 0.3, 3.09], 0.09, 0.012, LATON, 5);
    }
    s.oval([0, 1.66, 3.13], [0.11, 0.11, 0.05], LATON, void 0, 10);
    // chimenea acampanada, domos, campana y silbato
    s.pole([0, 2.2, 2.7], [0, 2.42, 2.7], 0.24, 0.18, NEGRO, 18).pole([0, 2.4, 2.7], [0, 2.95, 2.7], 0.17, 0.24, NEGRO, 18).pole([0, 2.93, 2.7], [0, 3.05, 2.7], 0.3, 0.27, LATON, 20);
    s.ring([0, 2.42, 2.7], 0.18, 0.03, LATON, [PI / 2, 0, 0], 18);
    s.pole([0, 2.2, 1.38], [0, 2.42, 1.38], 0.27, 0.25, LATON, 18).oval([0, 2.42, 1.38], [0.25, 0.2, 0.25], LATON, void 0, 16);
    s.pole([0, 2.2, 0.5], [0, 2.38, 0.5], 0.2, 0.19, AZUL2, 16).oval([0, 2.38, 0.5], [0.19, 0.14, 0.19], LATON, void 0, 14);
    for (const e of [-1, 1]) s.pole([e * 0.17, 2.2, 2.02], [e * 0.17, 2.56, 2.02], 0.025, 0.02, LATON, 6);
    s.pole([-0.18, 2.56, 2.02], [0.18, 2.56, 2.02], 0.02, 0.02, LATON, 6).pole([0, 2.52, 2.02], [0, 2.34, 2.02], 0.06, 0.13, LATON, 12);
    s.pole([0.2, 2.2, 0.02], [0.2, 2.56, 0.02], 0.03, 0.04, LATON, 8);
    // farol de cabeza
    s.box([0, 2.42, 3.06], [0.34, 0.36, 0.26], AZUL2).pole([0, 2.6, 3.06], [0, 2.72, 3.06], 0.15, 0.03, LATON, 10).ring([0, 2.42, 3.2], 0.135, 0.028, LATON, void 0, 18);
    g.oval([0, 2.42, 3.19], [0.13, 0.13, 0.06], `#fffbe2`, void 0, 14);
    for (const e of [-1, 1]) {
      // pasamanos, tuberías, cilindros y mandos
      s.line([[e * 0.67, 1.92, -0.3], [e * 0.67, 1.92, 2.95]], 0.02, LATON, 1, 5);
      for (const z of [0.1, 1.05, 2]) s.pole([e * 0.58, 1.9, z], [e * 0.68, 1.92, z], 0.018, 0.018, LATON, 5);
      s.line([[e * 0.62, 1.4, 0.2], [e * 0.72, 1.24, 0.9], [e * 0.72, 1.2, 2.3]], 0.035, `#b8703a`, 1, 6);
      s.box([e * 0.72, 1.18, 0.35], [0.28, 0.32, 0.8], AZUL2);
      filete(s, e * 0.865, 1.18, 0.35, 0.22, 0.66);
      s.pole([e * 0.78, 0.68, 2.35], [e * 0.78, 0.68, 2.98], 0.2, 0.2, NEGRO, 16).ring([e * 0.78, 0.68, 2.36], 0.19, 0.025, LATON, void 0, 18).ring([e * 0.78, 0.68, 2.97], 0.19, 0.025, LATON, void 0, 18);
      s.box([e * 0.78, 0.95, 2.66], [0.2, 0.14, 0.5], NEGRO);
      // farolillos de posición
      s.box([e * 0.62, 1.12, 3.12], [0.13, 0.18, 0.13], LATON);
      g.oval([e * 0.62, 1.12, 3.2], [0.05, 0.06, 0.03], e > 0 ? `#9dffb8` : `#ff9a86`, void 0, 8);
      // topes
      s.pole([e * 0.45, 0.74, 3.0], [e * 0.45, 0.74, 3.28], 0.05, 0.05, HIERRO, 8);
    }
    // quitapiedras
    s.box([0, 0.72, 3.04], [1.6, 0.2, 0.1], ROJO);
    for (let i = -4; i <= 4; i++) s.pole([i * 0.17, 0.66, 3.08], [i * 0.1, 0.2, 3.72 - Math.abs(i) * 0.085], 0.032, 0.026, ROJO, 5);
    s.line([[-0.42, 0.2, 3.38], [0, 0.2, 3.76], [0.42, 0.2, 3.38]], 0.034, LATON, 1, 5);
    // cabina: medio cuerpo cerrado, ventanas de verdad y techo curvo con alero
    s.box([0, 1.0, -1.05], [1.66, 0.1, 1.6], NEGRO).box([0, 1.72, -0.3], [1.62, 1.4, 0.07], AZUL);
    for (const e of [-1, 1]) {
      s.box([e * 0.8, 1.42, -1.0], [0.07, 0.8, 1.46], AZUL);
      filete(s, e * 0.845, 1.42, -1.0, 0.58, 1.22);
      for (const z of [-0.32, -1.0, -1.7]) s.box([e * 0.8, 2.12, z], [0.07, 0.62, 0.08], AZUL);
      s.box([e * 0.8, 1.84, -1.0], [0.1, 0.05, 1.46], LATON).box([e * 0.8, 2.42, -1.0], [0.08, 0.08, 1.5], AZUL);
      s.oval([e * 0.848, 1.42, -1.0], [0.015, 0.17, 0.17], LATON, void 0, 14);
      s.box([e * 0.8, 0.7, -1.5], [0.2, 0.04, 0.34], HIERRO).box([e * 0.8, 0.42, -1.5], [0.2, 0.04, 0.34], HIERRO).pole([e * 0.84, 0.9, -1.72], [e * 0.84, 2.2, -1.72], 0.022, 0.022, LATON, 6);
    }
    for (let i = 0; i < 9; i++) {
      const a = -0.72 + i * 0.18;
      s.box([Math.sin(a) * 1.36, 2.46 + (Math.cos(a) - Math.cos(0.72)) * 1.36 * 0.72, -1.03], [0.27, 0.06, 1.86], NEGRO, [0, 0, -a * 0.72]);
    }
    s.box([0, 2.8, -1.03], [0.5, 0.08, 0.7], AZUL2);
    // dentro: la caldera encendida y el maquinista (un oso con gorra)
    g.oval([0, 1.42, -0.37], [0.3, 0.24, 0.03], `#ff9d3c`, void 0, 14).oval([0, 1.38, -0.39], [0.17, 0.12, 0.02], `#fff0a8`, void 0, 10);
    s.ring([0, 1.42, -0.38], 0.3, 0.035, LATON, void 0, 16);
    s.oval([0.36, 1.5, -1.05], [0.25, 0.36, 0.22], `#38507c`, void 0, 12).oval([0.36, 2.0, -1.02], [0.21, 0.2, 0.2], `#8a5a38`, void 0, 14).oval([0.36, 1.95, -0.85], [0.09, 0.075, 0.08], `#e0bd92`, void 0, 9).oval([0.36, 1.98, -0.775], [0.035, 0.028, 0.02], `#1d1310`, void 0, 6);
    s.pole([0.36, 2.12, -1.02], [0.36, 2.24, -1.04], 0.2, 0.23, AZUL2, 14).box([0.36, 2.13, -0.82], [0.26, 0.025, 0.16], NEGRO);
    for (const e of [-1, 1]) s.oval([0.36 + e * 0.17, 2.13, -1.05], [0.07, 0.07, 0.04], `#8a5a38`, void 0, 8).oval([0.36 + e * 0.075, 2.03, -0.835], [0.02, 0.026, 0.015], `#120b09`, void 0, 5);
    // ruedas motrices y bogie delantero
    for (const z of [-0.35, 0.72, 1.62]) eje(z, 0.5, 0.48, (q) => (q.pole([-0.6, 0, 0], [0.6, 0, 0], 0.05, 0.05, HIERRO, 8), rueda(q, -0.64, 0.48, 12), rueda(q, 0.64, 0.48, 12), q.box([-0.64, -0.24, 0], [0.09, 0.2, 0.34], HIERRO), q.box([0.64, -0.24, 0], [0.09, 0.2, 0.34], HIERRO)));
    for (const z of [2.32, 2.95]) eje(z, 0.29, 0.27, (q) => (q.pole([-0.6, 0, 0], [0.6, 0, 0], 0.04, 0.04, HIERRO, 6), rueda(q, -0.6, 0.27, 8), rueda(q, 0.6, 0.27, 8)));
    // bielas: dan la vuelta sin girar, unidas a las tres ruedas grandes
    const qb = new Shape();
    for (const e of [-1, 1]) {
      qb.box([e * 0.755, 0, 0.63], [0.05, 0.085, 2.05], `#cfd4da`);
      for (const z of [-0.35, 0.72, 1.62]) qb.pole([e * 0.7, 0, z], [e * 0.8, 0, z], 0.085, 0.085, LATON, 10);
    }
    const bielas = malla(qb, lit);
    root.add(bielas);
    const qp = new Shape();
    for (const e of [-1, 1]) qp.box([e * 0.815, 0, 0.1], [0.045, 0.075, 1.7], `#e4e8ec`).pole([e * 0.78, 0, 0.85], [e * 0.78, 0, 1.9], 0.035, 0.035, `#e4e8ec`, 6);
    const piston = malla(qp, lit);
    root.add(piston);
    // ================= ténder con su carga de estrellas
    s.box([0, 0.72, -2.95], [1.2, 0.16, 2.1], NEGRO).box([0, 1.36, -2.95], [1.62, 1.08, 2.0], AZUL).box([0, 1.92, -2.95], [1.72, 0.07, 2.1], LATON);
    for (const e of [-1, 1]) {
      filete(s, e * 0.822, 1.36, -2.95, 0.84, 1.76);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        s.pole([e * 0.82, 1.36, -2.95], [e * 0.825, 1.36 + Math.cos(a) * 0.3, -2.95 + Math.sin(a) * 0.3], 0.1, 0.01, LATON, 5);
      }
      s.pole([e * 0.7, 0.9, -1.72], [e * 0.7, 0.9, -1.98], 0.05, 0.05, HIERRO, 6);
    }
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4,
        r = Math.sqrt((i + 0.5) / 34),
        x = Math.cos(a) * r * 0.68,
        z = -2.95 + Math.sin(a) * r * 0.86,
        y = 1.98 + (1 - r) * 0.42,
        k = 0.13 + (i % 3) * 0.03,
        c = [`#fff2b8`, `#ffd876`, `#cfeaff`, `#ffe9f2`][i % 4];
      // estrella de tres dobles puntas
      for (const [dx, dy, dz] of [[1, 0.3, 0], [0, 1, 0.2], [0.2, 0, 1]]) {
        const l = Math.hypot(dx, dy, dz) / k;
        (g.pole([x, y, z], [x + dx / l, y + dy / l, z + dz / l], k * 0.42, 0.005, c, 4), g.pole([x, y, z], [x - dx / l, y - dy / l, z - dz / l], k * 0.42, 0.005, c, 4));
      }
    }
    for (const z of [-2.3, -3.55]) eje(z, 0.33, 0.31, (q) => (q.pole([-0.6, 0, 0], [0.6, 0, 0], 0.04, 0.04, HIERRO, 6), rueda(q, -0.6, 0.31, 9), rueda(q, 0.6, 0.31, 9)));
    // ================= coches
    const COCHES = [[-6.0, `#7a2632`, 0], [-10.0, `#1f5a4c`, 1], [-14.0, AZUL, 2]];
    let n = 0;
    for (const [z0, col, k] of COCHES) {
      const L = 3.05;
      s.box([0, 0.72, z0], [1.1, 0.16, 3.7], NEGRO).box([0, 0.86, z0], [1.62, 0.09, 3.75], LATON);
      // faldón de color, ventanas con marco crema y friso
      s.box([0, 1.2, z0], [1.6, 0.62, L], col).box([0, 2.36, z0], [1.6, 0.22, L], CREMA).box([0, 2.23, z0], [1.64, 0.04, L + 0.04], LATON).box([0, 1.53, z0], [1.66, 0.05, L + 0.06], LATON);
      for (const e of [-1, 1]) {
        for (let i = 0; i < 3; i++) filete(s, e * 0.808, 1.19, z0 - 0.98 + i * 0.98, 0.42, 0.8);
        for (let i = 0; i < 4; i++) s.box([e * 0.77, 1.88, z0 - 1.47 + i * 0.98], [0.07, 0.68, 0.13], CREMA);
        for (let i = 0; i < 3; i++) {
          const z = z0 - 0.98 + i * 0.98;
          // cristal cálido al fondo, visillos, lamparita y quien viaja
          s.box([e * 0.66, 2.16, z], [0.03, 0.1, 0.84], `#a83a34`);
          for (const q of [-1, 1]) s.box([e * 0.7, 1.9, z + q * 0.36], [0.035, 0.6, 0.11], `#c24a40`, [0, 0, 0]);
          (n + i) % 4 !== 3 && viajero(s, n + i * 2 + (e > 0 ? 3 : 0), e * 0.52, 1.8, z + ((n + i) % 2 ? 0.06 : -0.08), e);
        }
        n += 3;
      }
      g.box([0, 1.88, z0], [0.5, 0.7, L - 0.1], LUZ);
      s.box([0, 1.88, z0 - L / 2], [1.6, 0.8, 0.06], col).box([0, 1.88, z0 + L / 2], [1.6, 0.8, 0.06], col);
      // techo en dos alturas (con tragaluces)
      for (let i = 0; i < 9; i++) {
        const a = -0.8 + i * 0.2;
        s.box([Math.sin(a) * 1.22, 2.5 + (Math.cos(a) - Math.cos(0.8)) * 1.22 * 0.55, z0], [0.27, 0.06, 3.72], `#39404e`, [0, 0, -a * 0.55]);
      }
      s.box([0, 2.78, z0], [0.72, 0.16, 3.0], CREMA).box([0, 2.89, z0], [0.86, 0.06, 3.2], `#39404e`);
      for (let i = 0; i < 6; i++) for (const e of [-1, 1]) g.box([e * 0.365, 2.79, z0 - 1.2 + i * 0.48], [0.012, 0.09, 0.32], `#fff0c0`);
      // balconcillos con barandilla de latón, escalones y puerta
      for (const e of [-1, 1]) {
        const z = z0 + e * 1.84;
        for (const q of [-1, 1]) {
          (s.pole([q * 0.76, 0.9, z], [q * 0.76, 2.5, z], 0.028, 0.028, LATON, 6), s.line([[q * 0.3, 1.42, z], [q * 0.76, 1.42, z]], 0.02, LATON, 1, 5));
          for (let i = 0; i < 3; i++) s.pole([q * (0.36 + i * 0.14), 0.9, z], [q * (0.36 + i * 0.14), 1.42, z], 0.013, 0.013, LATON, 4);
          s.box([q * 0.76, 0.62, z0 + e * 1.7], [0.2, 0.04, 0.32], HIERRO);
        }
        s.box([0, 1.66, z0 + e * (L / 2 + 0.035)], [0.6, 1.35, 0.03], CREMA).oval([0.2, 1.6, z0 + e * (L / 2 + 0.06)], [0.03, 0.03, 0.03], LATON, void 0, 6);
        g.box([0, 1.98, z0 + e * (L / 2 + 0.055)], [0.36, 0.46, 0.012], LUZ);
      }
      s.pole([0, 0.74, z0 + 1.86], [0, 0.74, z0 + 2.16], 0.05, 0.05, HIERRO, 6);
      for (const z of [-1.35, -0.8, 0.8, 1.35]) eje(z0 + z, 0.29, 0.27, (q) => (q.pole([-0.6, 0, 0], [0.6, 0, 0], 0.035, 0.035, HIERRO, 6), rueda(q, -0.6, 0.27, 6, `#8a5a34`), rueda(q, 0.6, 0.27, 6, `#8a5a34`)));
      for (const e of [-1, 1]) s.box([e * 0.6, 0.46, z0 - 1.07], [0.07, 0.16, 0.95], HIERRO).box([e * 0.6, 0.46, z0 + 1.07], [0.07, 0.16, 0.95], HIERRO);
      // farol de cola y corona en el último
      if (k === 2) {
        for (const e of [-1, 1]) (s.box([e * 0.6, 2.3, z0 - 1.9], [0.16, 0.2, 0.14], LATON), g.oval([e * 0.6, 2.3, z0 - 1.98], [0.06, 0.07, 0.03], `#ff6a52`, void 0, 8));
        s.oval([0, 1.42, z0 - 1.9], [0.28, 0.28, 0.03], AZUL2, void 0, 18).ring([0, 1.42, z0 - 1.92], 0.27, 0.025, LATON, void 0, 20);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * PI * 2;
          g.pole([0, 1.42, z0 - 1.94], [Math.sin(a) * 0.19, 1.42 + Math.cos(a) * 0.19, z0 - 1.94], 0.055, 0.006, `#ffe08a`, 4);
        }
      }
    }
    root.add(malla(s, lit), malla(g, glow));
    // estrella que abre camino delante del farol
    const qe = new Shape();
    for (const [x, y, z] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) for (const e of [-1, 1]) qe.pole([0, 0, 0], [x * e * 0.24, y * e * 0.3, z * e * 0.24], 0.07, 0.004, `#fff8d6`, 4);
    const star = malla(qe, glow);
    (star.position.set(0, 3.3, 3.2), root.add(star));
    // humo de chispas por la chimenea
    const qh = new Shape();
    qh.oval([0, 0, 0], [0.1, 0.1, 0.1], `#fff0bd`, void 0, 6);
    const hm = qh.build(glow, !1).geometry,
      humo = [];
    for (let i = 0; i < 12; i++) {
      const m = new T.Mesh(hm, glow);
      (root.add(m), humo.push(m));
    }
    let ang = 0,
      t = 0;
    const spin = (e) => {
      ang += e / 0.48;
      t += Math.min(0.05, Math.abs(e) * 0.05 + 0.004);
      for (const q of ejes) q.m.rotation.x += e / q.r;
      const y = Math.cos(ang) * 0.24,
        z = Math.sin(ang) * 0.24;
      (bielas.position.set(0, 0.5 + y, z), piston.position.set(0, 0.6 + y * 0.45, 0.65 + z));
      humo.forEach((m, i) => {
        const f = (t * 0.9 + i / 12 + ((i * 5) % 7) * 0.02) % 1;
        (m.position.set(Math.sin(i * 7.3 + t) * 0.28 * f, 3.05 + f * 1.15, 2.7 - f * f * (2.2 + Math.min(4, Math.abs(e) * 8))), m.scale.setScalar((0.2 + f * (1 - f) * 2.4) * (0.55 + ((i * 7) % 5) * 0.16)));
      });
    };
    spin(0);
    return { root, star, spin };
  }

  // ================= La estación =================
  // Andén con marquesina, reloj, taquilla, bancos y señal. «suelo(x, z)» da la altura del terreno en
  // el mundo; devuelve también las tablas pisables, los sitios para sentarse y lo que no se atraviesa.
  function estacion({ Shape, T, x: X, z: Z, yaw, suelo, t = (e) => e }) {
    const root = new T.Group(),
      y0 = suelo(X, Z) + 0.12,
      c = Math.cos(yaw),
      n = Math.sin(yaw),
      M = (x, z) => [X + x * c + z * n, Z - x * n + z * c],
      h = (x, z) => suelo(...M(x, z)) - y0;
    root.name = `Estación del tren de estrellas`;
    (root.position.set(X, y0, Z), (root.rotation.y = yaw));
    const lit = new T.MeshLambertMaterial({ vertexColors: !0 }),
      glow = new T.MeshBasicMaterial({ vertexColors: !0 }),
      s = new Shape(),
      g = new Shape(),
      tl = new Shape(),
      tg = new Shape(),
      A = { x0: -5.6, x1: -1.18, z0: -13, z1: 4.6, y: 0.62 },
      AX = (A.x0 + A.x1) / 2,
      AW = A.x1 - A.x0,
      P = `#cfc2a8`,
      VE = `#2f5d58`;
    // andén: cimiento hasta el terreno, losas y borde con línea amarilla
    s.box([AX, A.y - 1.5, (A.z0 + A.z1) / 2], [AW, 2.8, A.z1 - A.z0], `#9b8f7c`);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 4; j++) s.box([A.x0 + (j + 0.5) * (AW / 4), A.y - 0.05, A.z0 + 0.55 + i * 1.1], [AW / 4 - 0.035, 0.1, 1.065], [P, `#c6b89c`, `#d6cab1`, `#bfb196`][(i * 3 + j * 5 + ((i * j) % 3)) % 4]);
    s.box([A.x1 - 0.02, A.y - 0.03, (A.z0 + A.z1) / 2], [0.16, 0.13, A.z1 - A.z0], `#e9e0cc`).box([A.x1 - 0.42, A.y + 0.006, (A.z0 + A.z1) / 2], [0.1, 0.012, A.z1 - A.z0], `#e8b93c`);
    // rampas en los dos cabos y escalinata al medio
    const tablas = [{ a: [AX, A.y, A.z0], b: [AX, A.y, A.z1], w: AW / 2 }];
    for (const e of [-1, 1]) {
      const z = e < 0 ? A.z0 : A.z1,
        z2 = z + e * 3.4,
        q = h(AX, z2);
      s.panel(e < 0 ? [[A.x0, q, z2], [A.x0, A.y, z], [A.x1, A.y, z], [A.x1, q, z2]] : [[A.x0, A.y, z], [A.x0, q, z2], [A.x1, q, z2], [A.x1, A.y, z]], `#b8ab92`);
      for (const x of [A.x0, A.x1]) s.panel([[x, q - 0.6, z2], [x, q, z2], [x, A.y, z], [x, A.y - 1.4, z]], `#9b8f7c`).panel([[x, A.y - 1.4, z], [x, A.y, z], [x, q, z2], [x, q - 0.6, z2]], `#9b8f7c`);
      tablas.push({ a: [AX, A.y, z], b: [AX, q, z2], w: AW / 2 });
    }
    {
      const q = h(A.x0 - 1.6, -2.6),
        N = Math.max(2, Math.ceil((A.y - q) / 0.17));
      for (let i = 0; i < N; i++) s.box([A.x0 - 0.2 - i * (1.6 / N), A.y - ((i + 1) * (A.y - q)) / N - 0.55, -2.6], [1.6 / N + 0.4, 1.1, 3.4], i % 2 ? `#d2c5aa` : `#c4b699`);
      tablas.push({ a: [A.x0, A.y, -2.6], b: [A.x0 - 1.6, q, -2.6], w: 1.7 });
    }
    // marquesina: columnas de hierro con ménsulas, techo a dos aguas de cristal y festón
    const solidos = [];
    for (const z of [-11.4, -7.6, -3.8, 0, 3.4]) {
      const x = -4.3;
      s.pole([x, A.y, z], [x, A.y + 0.45, z], 0.17, 0.12, VE, 12).pole([x, A.y + 0.4, z], [x, 3.75, z], 0.075, 0.065, VE, 10).ring([x, A.y + 0.5, z], 0.1, 0.03, `#e0ac3e`, [PI / 2, 0, 0], 12).ring([x, 3.0, z], 0.085, 0.03, `#e0ac3e`, [PI / 2, 0, 0], 12);
      for (const e of [-1, 1]) {
        const pt = [];
        for (let i = 0; i <= 7; i++) pt.push([x + e * 1.35 * Math.sin((i / 7) * 1.57), 3.0 + 0.78 * (1 - Math.cos((i / 7) * 1.57)), z]);
        s.line(pt, 0.045, VE, 0.7, 6).ring([x + e * 0.42, 3.5, z], 0.17, 0.022, VE, void 0, 16);
      }
      s.box([x, 3.82, z], [3.9, 0.1, 0.1], VE);
      solidos.push({ x, z, r: 0.17, h: 4 });
    }
    for (const e of [-1, 1]) {
      const x = -4.3 + e * 0.98;
      tl.box([x, 4.06, -4], [2.02, 0.05, 17], e > 0 ? `#4b7c74` : `#417068`, [0, 0, -e * 0.24]);
      for (let i = 0; i < 18; i++) tl.box([x, 4.095, -12.45 + i * 0.995], [2.04, 0.05, 0.05], VE, [0, 0, -e * 0.24]);
      for (let i = 0; i < 9; i++) tg.box([x, 4.105, -11.96 + i * 1.99], [1.5, 0.02, 0.8], `#bfe3e0`, [0, 0, -e * 0.24]);
      tl.box([-4.3 + e * 1.98, 3.8, -4], [0.05, 0.16, 17.1], `#e0ac3e`);
      for (let i = 0; i < 48; i++) tl.oval([-4.3 + e * 1.98, 3.7, -12.3 + i * 0.353], [0.02, 0.13, 0.15], i % 2 ? CREMA : `#b8362c`, void 0, 8);
    }
    tl.box([-4.3, 4.32, -4], [0.12, 0.1, 17.2], `#e0ac3e`);
    // faroles colgados
    for (const z of [-9.5, -5.7, -1.9, 1.8]) {
      s.pole([-4.3, 4.2, z], [-4.3, 3.5, z], 0.018, 0.018, VE, 5).pole([-4.3, 3.36, z], [-4.3, 3.52, z], 0.22, 0.06, VE, 12);
      g.oval([-4.3, 3.27, z], [0.15, 0.17, 0.15], `#ffedb8`, void 0, 12);
    }
    // reloj de dos caras
    s.line([[-4.3, 3.1, 0], [-3.2, 3.18, 0], [-2.75, 3.1, 0]], 0.04, VE, 1, 6).pole([-2.75, 3.1, 0], [-2.75, 2.98, 0], 0.03, 0.03, VE, 6);
    s.pole([-2.75, 2.62, -0.1], [-2.75, 2.62, 0.1], 0.38, 0.38, VE, 26);
    for (const e of [-1, 1]) {
      g.pole([-2.75, 2.62, e * 0.1], [-2.75, 2.62, e * 0.112], 0.32, 0.32, `#fffaea`, 26);
      s.ring([-2.75, 2.62, e * 0.11], 0.335, 0.03, `#e0ac3e`, void 0, 28);
      for (let i = 0; i < 12; i++) s.box([-2.75 + Math.sin((i / 6) * PI) * 0.265, 2.62 + Math.cos((i / 6) * PI) * 0.265, e * 0.118], [0.018, i % 3 ? 0.035 : 0.07, 0.012], NEGRO, [0, 0, (-i / 6) * PI]);
      s.pole([-2.75, 2.62, e * 0.125], [-2.75 + e * 0.1, 2.76, e * 0.125], 0.018, 0.01, NEGRO, 4).pole([-2.75, 2.62, e * 0.125], [-2.75, 2.86, e * 0.125], 0.014, 0.008, NEGRO, 4).oval([-2.75, 2.62, e * 0.13], [0.025, 0.025, 0.012], `#e0ac3e`, void 0, 6);
    }
    // taquilla al sur, con luz dentro y tejadillo
    {
      const x = -4.5,
        z = -11.2 + 1.7;
      s.place([x, A.y, z - 1.1]);
      g.place([x, A.y, z - 1.1]);
      s.box([0, 0.5, 0], [1.7, 1.0, 1.5], `#7a2632`).box([0, 1.02, 0], [1.86, 0.07, 1.66], `#e0ac3e`).box([0, 2.32, 0], [1.72, 0.26, 1.52], `#7a2632`).box([0, 2.47, 0], [2.0, 0.08, 1.8], VE);
      for (const e of [-1, 1]) for (const q of [-1, 1]) s.box([e * 0.8, 1.6, q * 0.7], [0.1, 1.2, 0.1], CREMA);
      for (let i = 0; i < 4; i++) s.pole([0, 2.5 + i * 0.12, 0], [0, 2.62 + i * 0.12, 0], 0.95 - i * 0.24, 0.72 - i * 0.24, i % 2 ? CREMA : `#b8362c`, 4);
      s.oval([0, 3.08, 0], [0.09, 0.11, 0.09], `#e0ac3e`, void 0, 8);
      g.box([0, 1.6, 0], [1.3, 1.1, 1.1], LUZ);
      s.box([0, 1.07, 0.84], [0.9, 0.05, 0.3], `#94683f`);
      // el gato taquillero
      s.oval([0, 1.34, 0.6], [0.2, 0.26, 0.16], `#38507c`, void 0, 10).oval([0, 1.72, 0.62], [0.2, 0.18, 0.18], `#e0a24a`, void 0, 14).oval([0, 1.67, 0.79], [0.08, 0.055, 0.04], `#fff3df`, void 0, 8).oval([0, 1.69, 0.83], [0.022, 0.016, 0.01], `#c86a5a`, void 0, 5);
      for (const e of [-1, 1]) s.pole([e * 0.11, 1.84, 0.62], [e * 0.14, 1.99, 0.62], 0.065, 0.004, `#e0a24a`, 5).oval([e * 0.08, 1.75, 0.785], [0.024, 0.032, 0.014], `#1a1210`, void 0, 6);
      s.pole([0, 1.86, 0.6], [0, 1.94, 0.58], 0.15, 0.17, AZUL2, 12).box([0, 1.86, 0.76], [0.2, 0.02, 0.12], NEGRO);
      s.place([0, 0, 0]);
      g.place([0, 0, 0]);
      solidos.push({ x, z: z - 1.1, r: 1.05, h: 3 });
    }
    // bancos de hierro y listones, mirando a la vía
    const asientos = [];
    for (const z of [-6.6, -2.9, 1.0]) {
      const x = -5.05;
      for (let i = 0; i < 4; i++) s.box([x + 0.05 + i * 0.13, A.y + 0.47, z], [0.1, 0.045, 1.9], `#a46137`);
      for (let i = 0; i < 4; i++) s.box([x - 0.07 - i * 0.03, A.y + 0.62 + i * 0.14, z], [0.045, 0.1, 1.9], `#a46137`, [0, 0, 0.2]);
      for (const e of [-1, 1]) (s.line([[x + 0.45, A.y, z + e * 0.8], [x + 0.42, A.y + 0.44, z + e * 0.8], [x, A.y + 0.44, z + e * 0.8], [x - 0.2, A.y + 1.12, z + e * 0.8]], 0.032, VE, 1, 6), s.line([[x, A.y + 0.44, z + e * 0.8], [x - 0.12, A.y, z + e * 0.8]], 0.032, VE, 1, 6), s.line([[x + 0.42, A.y + 0.44, z + e * 0.92], [x + 0.42, A.y + 0.7, z + e * 0.92], [x - 0.1, A.y + 0.74, z + e * 0.92]], 0.028, VE, 1, 6));
      for (const e of [-0.45, 0.45]) {
        const [wx, wz] = M(x + 0.24, z + e);
        asientos.push({ x: wx, y: y0 + A.y + 0.49, z: wz, yaw: yaw + PI / 2, kind: `banco` });
      }
      solidos.push({ x: x + 0.1, z: z - 0.55, r: 0.2, h: 0.5 }, { x: x + 0.1, z: z + 0.55, r: 0.2, h: 0.5 });
    }
    // maletas, tiestos y carrito
    for (const [x, z, w, a, b, k] of [[-4.7, -5.2, 0.6, `#8a5a34`, `#c98f55`, 0.42], [-4.75, -5.15, 0.45, `#2f5d58`, `#e0ac3e`, 0.3], [-4.95, 2.6, 0.55, `#7a2632`, `#e0ac3e`, 0.4]]) {
      const y = A.y + (k === 0.3 ? 0.44 : 0);
      s.box([x, y + k / 2, z], [0.28, k, w], a, [0, 0.2, 0]).box([x, y + k / 2, z + w * 0.28], [0.295, k + 0.01, 0.04], b, [0, 0.2, 0]).box([x, y + k / 2, z - w * 0.28], [0.295, k + 0.01, 0.04], b, [0, 0.2, 0]).ring([x, y + k + 0.02, z], 0.07, 0.014, b, [0, PI / 2, 0], 10);
    }
    for (const z of [-12.6, 4.2]) for (const x of [-5.2, -1.9]) {
      s.pole([x, A.y, z], [x, A.y + 0.45, z], 0.2, 0.28, `#b5653e`, 14).ring([x, A.y + 0.45, z], 0.28, 0.03, `#c97a50`, [PI / 2, 0, 0], 16);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          r = 0.05 + (i % 3) * 0.08;
        s.oval([x + Math.cos(a) * r, A.y + 0.56 + (i % 4) * 0.05, z + Math.sin(a) * r], [0.12, 0.1, 0.12], i % 2 ? `#e86a8a` : `#5f9a4f`, void 0, 7);
      }
    }
    // señal de brazo, en verde
    s.pole([1.7, -0.3, 6.2], [1.7, 3.6, 6.2], 0.09, 0.06, `#e8e2d4`, 10).box([1.35, 3.2, 6.2], [0.8, 0.17, 0.05], `#b8362c`, [0, 0, 0.55]).box([1.12, 3.05, 6.2], [0.08, 0.18, 0.055], CREMA, [0, 0, 0.55]).oval([1.7, 3.66, 6.2], [0.1, 0.13, 0.1], `#e0ac3e`, void 0, 8);
    g.oval([1.86, 3.12, 6.14], [0.09, 0.09, 0.06], `#7dffab`, void 0, 10);
    // balasto y traviesas; los raíles salen de la estación y suben al cielo
    const via = [];
    for (let i = 0; i <= 90; i++) {
      const z = -19 + (i / 90) * 75,
        q = Math.max(0, z - 7);
      via.push([q * 0.25, q ** 1.6 * 0.16, z]);
    }
    for (let i = 1; i < via.length; i++) {
      const [x, y, z] = via[i - 1],
        [x2, y2, z2] = via[i];
      if (y2 > 0.35) continue;
      const q = Math.min(0, h(0, z)) - 0.3;
      s.box([x, (0.02 + q) / 2, (z + z2) / 2], [2.3, 0.04 - q, z2 - z + 0.02], i % 2 ? `#8f877a` : `#857d71`);
      for (let k = 0; k < 5; k++) s.oval([x + (((i * 37 + k * 53) % 100) / 100 - 0.5) * 2.1, 0.05, z + (((i * 71 + k * 29) % 100) / 100) * 0.8], [0.13, 0.07, 0.11], [`#a39b8d`, `#776f64`, `#b3ab9c`][k % 3], [0, k, 0], 5);
    }
    for (let i = 1; i < 150; i++) {
      const f = (i / 150) * 90,
        k = Math.floor(f),
        a = via[k],
        b = via[Math.min(90, k + 1)],
        x = a[0] + (b[0] - a[0]) * (f - k),
        y = a[1] + (b[1] - a[1]) * (f - k),
        z = a[2] + (b[2] - a[2]) * (f - k),
        inc = -Math.atan2(b[1] - a[1], b[2] - a[2]);
      y > 0.35 ? g.box([x, y + 0.03, z], [1.7, 0.06, 0.2], [`#fff1c4`, `#cfeaff`, `#ffd98a`][i % 3], [inc, 0.24, 0]) : s.box([x, 0.07, z], [1.8, 0.1, 0.24], `#5d4433`);
    }
    for (const e of [-0.6, 0.6])
      for (let i = 1; i < via.length; i++) {
        const [x, y, z] = via[i - 1],
          [x2, y2, z2] = via[i];
        (y2 > 0.35 ? g : s).pole([x + e, y + 0.15, z], [x2 + e, y2 + 0.15, z2], 0.045, 0.045, y2 > 0.35 ? `#bfe6ff` : `#c4c9d0`, 5);
      }
    s.box([0, 0.55, -18.6], [1.8, 0.24, 0.3], `#b8362c`).box([-0.6, 0.3, -18.7], [0.2, 0.7, 0.3], NEGRO).box([0.6, 0.3, -18.7], [0.2, 0.7, 0.3], NEGRO);
    const ms = s.build(lit, !0),
      mg = g.build(glow, !1, !1);
    const tejado = new T.Group();
    tejado.add(tl.build(lit, !0), tg.build(glow, !1, !1));
    root.add(ms, mg, tejado);
    // letrero colgado con el nombre, por las dos caras
    const k = document.createElement(`canvas`);
    ((k.width = 768), (k.height = 128));
    const x = k.getContext?.(`2d`);
    if (x) {
      ((x.fillStyle = `#24406e`), x.fillRect(0, 0, 768, 128), (x.strokeStyle = `#e0ac3e`), (x.lineWidth = 8), x.strokeRect(12, 12, 744, 104));
      ((x.fillStyle = `#fff4d2`), (x.textAlign = `center`), (x.textBaseline = `middle`), (x.font = `600 58px Fraunces, Georgia, serif`), x.fillText(`★ ` + t(`Estación das Estrelas`) + ` ★`, 384, 68, 700));
    }
    const tx = new T.CanvasTexture(k);
    tx.colorSpace = T.SRGB;
    for (const e of [0, PI]) {
      const m = new T.Mesh(new T.PlaneGeometry(3.6, 0.6), new T.MeshLambertMaterial({ map: tx }));
      (m.position.set(-4.3 + (e ? -2.03 : 2.03), 3.98 + 0.42, -4), (m.rotation.y = PI / 2 + e), tejado.add(m));
    }
    const q = tren({ Shape, T });
    (q.root.position.set(0, 0.2, 1.5), root.add(q.root));
    const W = (e) => {
      const [x, z] = M(e[0], e[2]);
      return [x, y0 + e[1], z];
    };
    return {
      root,
      spin: q.spin,
      star: q.star,
      // con la cámara por encima de la marquesina y uno debajo, el tejado se quita de en medio
      techo(cam, p) {
        const X1 = p.x - X,
          Z1 = p.z - Z,
          u = X1 * c - Z1 * n,
          v = X1 * n + Z1 * c;
        tejado.visible = !(cam.y > y0 + 3.5 && p.y < y0 + 3 && u > -7.2 && u < -1 && v > -13.8 && v < 5.8);
      },
      asientos,
      tablas: tablas.map((e) => ({ a: W(e.a), b: W(e.b), w: e.w })),
      solidos: [...solidos, ...[-13, -11.5, -10, -8.5, -7, -5.5, -4, -2.5, -1, 0.5, 2, 3.5].map((z) => ({ x: 0, z, r: 0.95, h: 3 }))].map((e) => {
        const [x, z] = M(e.x, e.z);
        return { ...e, x, z };
      }),
      sube: M(-1.7, -2.6),
    };
  }
  return { tren, estacion };
})();
