// Evergrove · tres lápidas talladas
// ------------------------------------------------------------------------------
// antigua:  piedra envejecida, con la mascota dormida al lado
// amor:     corazón tallado de una pieza, con la mascota a sus pies
// guardian: su estatua sentada sobre un pedestal con guirnalda
// Las tres llevan el nombre grabado en dorado sobre la propia piedra, sin cartel. El motor
// (`pS` en evergrove.js) las llama con `E.lapidas.talla(T, ...)` y pone el retrato, las flores, los
// adornos y las ofrendas igual que en las demás. Todo va en la misma malla: no cuestan más.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E || typeof document === `undefined`) return;
  const ORO = `#d9a441`,
    MUSGO = [`#5f7a3c`, `#7b9450`, `#4c6a38`],
    TAU = Math.PI * 2;
  const azar = (n) => {
    let s = (n * 2654435761) >>> 0 || 1;
    return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
  };
  const semilla = (t) => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  // Ruido suave, de -1 a 1
  const ruido = (x, y, k) => (Math.sin(x * 3.1 + k) * Math.cos(y * 2.7 - k * 1.3) + Math.sin(x * 7.3 - y * 5.9 + k * 2.1) * 0.5 + Math.sin(x * 17.1 + y * 13.7 + k) * 0.28) / 1.78;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const mezcla = (a, b, k) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, k)));

  // Una pieza maciza a partir de su silueta: frente (plano o abombado), canto gastado y espalda
  function pieza(s, T, silueta, { cx, cy, fondo, bombeo = 0, bisel = 0.05, claro, oscuro, musgo = 1, k }) {
    const N = silueta.length,
      anillos = [0, 0.3, 0.55, 0.75, 0.88, 0.95, 1],
      filas = [];
    const alto = (t) => (bombeo ? fondo / 2 + bombeo * Math.sqrt(Math.max(0, 1 - t ** 4)) - bombeo * 0.1 : fondo / 2) - (t > 0.94 ? (bisel * (t - 0.94)) / 0.06 : 0);
    for (const t of anillos) filas.push([t, alto(t)]);
    filas.push([1.012, 0], [1, -alto(1)], [0.94, -alto(0.94)], [0, -alto(0)]);
    const P = [],
      I = [],
      base = s.pos.length / 3;
    for (const [t, z] of filas)
      silueta.forEach(([x, y]) => {
        // el borde, un poco mordido por los años
        const g = t > 0.9 ? 1 - Math.max(0, ruido(x * 4, y * 4, k)) * 0.035 : 1;
        P.push([cx + (x - cx) * t * g, cy + (y - cy) * t * g, z + (t < 0.94 ? ruido(x * t * 3, y * t * 3, k) * 0.004 : 0)]);
      });
    for (let f = 0; f < filas.length - 1; f++)
      for (let i = 0; i < N; i++) {
        const a = f * N + i,
          b = f * N + ((i + 1) % N);
        I.push(a, a + N, b, b, a + N, b + N);
      }
    const n = P.map(() => [0, 0, 0]);
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [P[I[i]], P[I[i + 1]], P[I[i + 2]]],
        u = b.map((v, j) => v - a[j]),
        w = c.map((v, j) => v - a[j]),
        q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const j of [I[i], I[i + 1], I[i + 2]]) for (let e = 0; e < 3; e++) n[j][e] += q[e];
    }
    const A = rgb(claro),
      B = rgb(oscuro),
      yMin = Math.min(...silueta.map((p) => p[1]));
    P.forEach(([x, y, z], i) => {
      const f = Math.floor(i / N),
        t = filas[f][0],
        l = Math.hypot(...n[i]) || 1,
        m = f === 0 ? [0, 0, 1] : f === filas.length - 1 ? [0, 0, -1] : n[i].map((v) => v / l),
        r = ruido(x * 1.6, y * 1.6 + z, k);
      let c = mezcla(A, B, 0.22 + r * 0.42 + (t > 0.93 ? 0.3 : 0));
      // churretes y musgo: abajo, y arriba donde cae el agua
      const verde = Math.max(0, ruido(x * 2.6, y * 2.2, k + 4) + 0.35) * (Math.max(0, 1 - (y - yMin) / 0.42) + (t > 0.9 && m[1] > 0.25 ? 0.75 : 0));
      ((c = mezcla(c, rgb(MUSGO[(i + f) % 3]), Math.min(0.8, verde * musgo))), s.vertex(x, y, z, { r: 1, g: 1, b: 1 }, ...m, 1, 1));
      // los colores del juego van en lineal
      const q = new T.Color(`#` + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, `0`)).join(``)),
        j = s.rgb.length - 3;
      ((s.rgb[j] = q.r), (s.rgb[j + 1] = q.g), (s.rgb[j + 2] = q.b));
    });
    for (const i of I) s.idx.push(base + i);
  }
  const arco = () => {
    const p = [];
    for (let i = 0; i <= 6; i++) p.push([-0.6 + i * 0.2, 0.2]);
    for (let i = 1; i <= 7; i++) p.push([0.62 - i * 0.002, 0.2 + i * 0.13]);
    for (let i = 1; i < 26; i++) p.push([Math.cos((i / 26) * Math.PI) * 0.61, 1.11 + Math.sin((i / 26) * Math.PI) * 0.5]);
    for (let i = 7; i >= 1; i--) p.push([-0.62 + i * 0.002, 0.2 + i * 0.13]);
    return p;
  };
  const corazon = () => {
    const p = [];
    for (let i = 0; i < 60; i++) {
      const t = -(i / 60) * TAU;
      p.push([16 * Math.sin(t) ** 3 * 0.053, 1.03 + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.05]);
    }
    return p;
  };
  function musgo(s, r, puntos) {
    for (const [x, y, z, t] of puntos) for (let i = 0; i < 3; i++) s.oval([x + (r() - 0.5) * t, y + r() * 0.012, z + (r() - 0.5) * t * 0.6], [t * (0.2 + r() * 0.18), 0.026, t * (0.18 + r() * 0.14)], MUSGO[i], [0, r() * 3, 0], 7, 0.12);
  }
  function grieta(s, r, x, y, z, dir) {
    let a = [x, y, z];
    for (let i = 0; i < 6; i++) {
      const b = [a[0] + dir * (0.02 + r() * 0.05), a[1] - 0.045 - r() * 0.05, z];
      (s.pole(a, b, 0.007 - i * 0.0009, 0.006 - i * 0.0009, `#4a4038`, 4), (a = b));
    }
  }
  // hojas de laurel en curva
  function laurel(s, x0, y0, z, dir, n, radio, desde, hasta, tono = ORO) {
    for (let i = 0; i < n; i++) {
      const a = desde + ((hasta - desde) * i) / (n - 1),
        x = x0 + dir * Math.sin(a) * radio,
        y = y0 - Math.cos(a) * radio;
      for (const e of [-1, 1]) s.oval([x + dir * Math.sin(a) * e * 0.022, y - Math.cos(a) * e * 0.022, z], [0.016, 0.042, 0.009], tono, [0, 0, dir * (a - 1.57 - e * 0.55) + (dir > 0 ? 0 : 0)], 6);
    }
  }

  // ---------- las figuras ----------
  const tipoDe = (especie, tipo) => (tipo === `other` && /caball|yegua|pon[iy]|potr|burr/i.test(especie) ? `horse` : tipo);
  function cara(s, x, y, z, ancho, r, osc) {
    // ojos cerrados: dos rayitas en curva
    for (const e of [-1, 1]) for (let i = -1; i <= 1; i++) s.oval([x + e * ancho + i * 0.016 * r, y - (1 - i * i) * 0.008 * r, z - Math.abs(i) * 0.004], [0.011 * r, 0.006 * r, 0.006 * r], osc, [0, 0, 0], 5);
  }
  function collar(s, c, radio, inc) {
    (s.ring(c, radio, radio * 0.13, ORO, [Math.PI / 2 + inc, 0, 0], 20), s.oval([c[0], c[1] - radio * 0.5, c[2] + radio * 1.02], [radio * 0.2, radio * 0.24, radio * 0.1], `#f0c96a`, [0, 0, 0], 8));
  }
  // Sentada, mirando al frente. Mide más o menos 1
  function sentada(s, t, c, m, osc) {
    if (t === `bird`) {
      (s.pole([-0.34, 0.1, 0], [0.34, 0.13, 0], 0.05, 0.04, m, 8), s.oval([0, 0.4, -0.02], [0.19, 0.25, 0.2], c, [0.28, 0, 0], 16), s.oval([0, 0.7, 0.07], [0.145, 0.14, 0.145], c, void 0, 14));
      (s.pole([0, 0.69, 0.2], [0, 0.655, 0.3], 0.036, 0.004, ORO, 7), s.oval([0, 0.17, -0.27], [0.075, 0.03, 0.22], m, [0.55, 0, 0], 8), cara(s, 0, 0.72, 0.2, 0.07, 1.1, osc));
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) s.oval([e * (0.18 - i * 0.008), 0.44 - i * 0.055, -0.05 - i * 0.035], [0.035, 0.12, 0.075], i % 2 ? m : c, [0.5, 0, e * 0.12], 9);
      for (const e of [-1, 1]) for (let i = -1; i <= 1; i++) s.oval([e * 0.08 + i * 0.022, 0.155, 0.045], [0.012, 0.018, 0.035], ORO, [0, 0, 0], 5);
      return;
    }
    if (t === `fish`) {
      for (let i = 0; i < 5; i++) s.ring([-0.26 + i * 0.13, 0.03, 0.02 + (i % 2) * 0.05], 0.11, 0.035, i % 2 ? c : m, [0, 0, 0], 16);
      // la ola de la que salta
      s.line([[0.12, 0, 0], [0.02, 0.16, -0.01], [-0.12, 0.28, 0], [-0.2, 0.4, 0]], 0.13, m, 0.45, 10);
      (s.oval([0, 0.52, 0], [0.34, 0.2, 0.12], c, [0, 0, 0.42], 18), s.oval([0.2, 0.61, 0], [0.15, 0.13, 0.105], c, [0, 0, 0.4], 12));
      for (const e of [-1, 1]) (s.oval([-0.38, 0.33 + e * 0.1, 0], [0.17, 0.06, 0.02], m, [0, 0, 0.42 + e * 0.75], 9), s.oval([0.02, 0.48, e * 0.12], [0.1, 0.05, 0.02], m, [0.4 * e, 0, -0.5], 8));
      for (let i = 0; i < 6; i++) s.oval([-0.16 + i * 0.055, 0.64 + i * 0.022 - Math.abs(i - 2) * 0.012, 0], [0.02, 0.085, 0.012], m, [0, 0, 0.7], 6);
      for (let i = 0; i < 9; i++) s.oval([-0.16 + (i % 3) * 0.1, 0.42 + Math.floor(i / 3) * 0.075 + (i % 3) * 0.045, 0.112 - Math.abs(Math.floor(i / 3) - 1) * 0.02], [0.034, 0.03, 0.01], m, [0, 0, 0.4], 6);
      s.oval([0.24, 0.65, 0.1], [0.018, 0.018, 0.012], osc, void 0, 7);
      return;
    }
    if (t === `turtle`) {
      s.oval([0, 0.26, -0.04], [0.36, 0.23, 0.4], c, void 0, 20);
      s.ring([0, 0.2, -0.04], 0.365, 0.035, m, [Math.PI / 2, 0, 0], 26);
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * TAU,
          q = i === 6 ? 0 : 0.2;
        s.oval([Math.sin(a) * q, 0.455 - q * q * 2.1, -0.04 + Math.cos(a) * q * 1.1], [0.082, 0.03, 0.088], m, [Math.cos(a) * q * 3, 0, -Math.sin(a) * q * 3], 6);
      }
      for (const e of [-1, 1]) for (const f of [-1, 1]) s.oval([e * 0.3, 0.09, -0.04 + f * 0.27], [0.1, 0.085, 0.12], m, [0, e * f * 0.5, 0], 10);
      (s.pole([0, 0.2, 0.28], [0, 0.36, 0.44], 0.075, 0.07, m, 10), s.oval([0, 0.4, 0.49], [0.1, 0.09, 0.12], m, void 0, 12), cara(s, 0, 0.42, 0.595, 0.05, 0.9, osc));
      return;
    }
    if (t === `horse`) {
      (s.oval([0, 0.42, -0.12], [0.2, 0.2, 0.32], c, void 0, 16), s.pole([0, 0.46, 0.1], [0, 0.88, 0.26], 0.13, 0.085, c, 12), s.oval([0, 0.9, 0.34], [0.085, 0.1, 0.19], c, [0.55, 0, 0], 12), s.oval([0, 0.82, 0.45], [0.062, 0.06, 0.07], m, void 0, 9));
      for (const e of [-1, 1]) {
        (s.pole([e * 0.05, 0.98, 0.25], [e * 0.06, 1.1, 0.24], 0.032, 0.004, c, 6), s.pole([e * 0.11, 0.36, 0.08], [e * 0.11, 0.03, 0.1], 0.052, 0.038, c, 9), s.pole([e * 0.12, 0.38, -0.34], [e * 0.12, 0.03, -0.34], 0.07, 0.038, c, 9));
        for (const z of [0.1, -0.34]) s.pole([e * 0.115, 0, z], [e * 0.115, 0.06, z], 0.055, 0.045, osc, 9);
      }
      for (let i = 0; i < 7; i++) s.oval([0.035, 0.56 + i * 0.07, -0.0 + i * 0.03], [0.05, 0.075, 0.045], m, [0.4, 0, 0.2], 7);
      s.line([[0, 0.5, -0.42], [0.04, 0.36, -0.52], [0.05, 0.12, -0.52]], 0.06, m, 0.4, 8);
      collar(s, [0, 0.62, 0.16], 0.135, 0.4);
      return;
    }
    if (t === `other`) {
      // sin especie conocida: su huella, esculpida
      s.oval([0, 0.36, 0], [0.24, 0.2, 0.09], c, void 0, 18);
      for (const [x, y, q] of [[-0.27, 0.56, 0.5], [-0.1, 0.72, 0.15], [0.1, 0.72, -0.15], [0.27, 0.56, -0.5]]) s.oval([x, y, 0], [0.078, 0.11, 0.07], c, [0, 0, q], 12);
      s.pole([0, 0, 0], [0, 0.24, 0], 0.13, 0.1, m, 12);
      return;
    }
    const gato = t === `cat`,
      conejo = t === `rabbit`,
      raton = t === `mouse`,
      gordo = conejo || raton ? 1.12 : gato ? 0.9 : 1;
    // cuerpo, pecho, ancas y patas
    (s.oval([0, 0.25, -0.12], [0.225 * gordo, 0.24, 0.24], c, void 0, 16), s.oval([0, 0.42, -0.01], [0.165 * gordo, 0.27, 0.165], c, [-0.24, 0, 0], 16));
    for (const e of [-1, 1]) {
      s.oval([e * 0.185 * gordo, 0.17, -0.07], [0.095, 0.155, 0.17], c, [0, e * 0.15, 0], 13);
      s.oval([e * 0.205 * gordo, 0.045, 0.1], [0.06, 0.042, 0.11], c, [0, e * 0.25, 0], 10);
      raton || s.pole([e * 0.085, 0.36, 0.1], [e * 0.08, 0.05, 0.155], 0.058, 0.044, c, 10);
      s.oval([e * 0.08, raton ? 0.33 : 0.036, raton ? 0.15 : 0.185], [0.05, 0.036, 0.066], c, void 0, 9);
      if (!raton) for (let i = -1; i <= 1; i++) s.oval([e * 0.08 + i * 0.024, 0.036, 0.245], [0.004, 0.018, 0.008], osc, void 0, 4);
    }
    const y = 0.76;
    if (conejo || raton) (s.oval([0, y - 0.06, 0.06], [0.155, 0.145, 0.155], c, void 0, 15), s.oval([0, y - 0.1, 0.18], [0.085, 0.065, 0.06], m, void 0, 10), s.oval([0, y - 0.075, 0.235], [0.018, 0.014, 0.012], osc, void 0, 6), cara(s, 0, y - 0.03, 0.208, 0.075, 1, osc));
    else if (gato) (s.oval([0, y, 0.07], [0.158, 0.138, 0.14], c, void 0, 16), s.oval([-0.03, y - 0.05, 0.19], [0.042, 0.034, 0.034], m, void 0, 9), s.oval([0.03, y - 0.05, 0.19], [0.042, 0.034, 0.034], m, void 0, 9), s.oval([0, y - 0.024, 0.212], [0.016, 0.012, 0.012], osc, void 0, 6), cara(s, 0, y + 0.01, 0.203, 0.068, 1, osc));
    else (s.oval([0, y, 0.07], [0.15, 0.145, 0.145], c, void 0, 16), s.oval([0, y - 0.05, 0.215], [0.076, 0.064, 0.105], c, void 0, 12), s.oval([0, y - 0.018, 0.312], [0.03, 0.022, 0.02], osc, void 0, 8), cara(s, 0, y + 0.03, 0.205, 0.072, 1.05, osc));
    for (const e of [-1, 1]) {
      if (gato) (s.pole([e * 0.095, y + 0.08, 0.05], [e * 0.118, y + 0.235, 0.035], 0.068, 0.004, c, 5), s.pole([e * 0.096, y + 0.09, 0.075], [e * 0.115, y + 0.2, 0.05], 0.04, 0.003, m, 5));
      else if (conejo) (s.oval([e * 0.062, y + 0.22, 0.02], [0.044, 0.2, 0.034], c, [-0.12, 0, -e * 0.13], 11), s.oval([e * 0.063, y + 0.22, 0.05], [0.024, 0.15, 0.012], m, [-0.12, 0, -e * 0.13], 9));
      else if (raton) (s.oval([e * 0.13, y + 0.075, 0.03], [0.078, 0.078, 0.024], c, [0, e * 0.3, 0], 12), s.oval([e * 0.132, y + 0.075, 0.052], [0.05, 0.05, 0.012], m, [0, e * 0.3, 0], 10));
      else s.oval([e * 0.15, y - 0.015, 0.05], [0.042, 0.13, 0.078], m, [0.12, 0, e * 0.2], 11);
    }
    if (conejo) s.oval([0, 0.16, -0.36], [0.075, 0.075, 0.07], m, void 0, 9);
    else
      s.line(gato ? [[0.05, 0.07, -0.32], [0.27, 0.05, -0.24], [0.33, 0.045, 0.02], [0.24, 0.045, 0.2], [0.1, 0.05, 0.27]] : raton ? [[0, 0.06, -0.32], [0.2, 0.03, -0.38], [0.4, 0.03, -0.25]] : [[0, 0.1, -0.32], [0.18, 0.07, -0.36], [0.34, 0.1, -0.2], [0.36, 0.17, -0.06]], raton ? 0.018 : 0.045, c, 0.6, 9);
    raton || collar(s, [0, y - 0.165, 0.03], 0.118 * (conejo ? 1.1 : 1), 0.18);
  }
  // Dormida, hecha un ovillo, con la cabeza sobre las patas. Mide 0,9 de largo
  function dormida(s, t, c, m, osc) {
    if ([`bird`, `fish`, `turtle`, `horse`, `other`].includes(t)) return sentada(s, t, c, m, osc);
    const gato = t === `cat`,
      conejo = t === `rabbit`,
      raton = t === `mouse`;
    (s.oval([-0.06, 0.17, -0.06], [0.34, 0.175, 0.225], c, [0, 0, 0.04], 18), s.oval([-0.22, 0.17, -0.02], [0.19, 0.17, 0.2], c, void 0, 14));
    // las patas de delante, donde apoya la cabeza
    (s.oval([0.27, 0.05, 0.16], [0.16, 0.045, 0.055], c, [0, 0.35, 0], 10), s.oval([0.2, 0.05, 0.24], [0.16, 0.045, 0.055], c, [0, 0.2, 0], 10), s.oval([-0.2, 0.055, 0.18], [0.13, 0.05, 0.065], c, [0, -0.1, 0], 10));
    // la cabeza, hacia quien visita
    const x = 0.27,
      y = 0.2,
      z = 0.13;
    s.oval([x, y, z], [0.148, 0.125, 0.135], c, void 0, 16);
    if (gato || conejo || raton) (s.oval([x - 0.028, y - 0.04, z + 0.115], [0.04, 0.032, 0.03], m, void 0, 8), s.oval([x + 0.028, y - 0.04, z + 0.115], [0.04, 0.032, 0.03], m, void 0, 8), s.oval([x, y - 0.018, z + 0.134], [0.015, 0.012, 0.012], osc, void 0, 6));
    else (s.oval([x, y - 0.045, z + 0.125], [0.07, 0.055, 0.095], c, void 0, 11), s.oval([x, y - 0.018, z + 0.213], [0.028, 0.02, 0.018], osc, void 0, 7));
    cara(s, x, y + 0.012, z + (gato || conejo || raton ? 0.128 : 0.122), 0.068, 1.05, osc);
    for (const e of [-1, 1]) {
      if (gato) (s.pole([x + e * 0.09, y + 0.07, z - 0.02], [x + e * 0.115, y + 0.2, z - 0.035], 0.062, 0.004, c, 5), s.pole([x + e * 0.09, y + 0.075, z + 0.005], [x + e * 0.112, y + 0.17, z - 0.02], 0.036, 0.003, m, 5));
      else if (conejo) s.oval([x + e * 0.07, y + 0.1, z - 0.13], [0.045, 0.04, 0.18], c, [0.3, e * 0.2, 0], 10);
      else if (raton) s.oval([x + e * 0.115, y + 0.095, z - 0.03], [0.066, 0.066, 0.022], c, void 0, 11);
      else s.oval([x + e * 0.142, y - 0.025, z - 0.005], [0.038, 0.105, 0.07], m, [0.1, 0, e * 0.28], 10);
    }
    conejo ? s.oval([-0.42, 0.16, -0.05], [0.07, 0.07, 0.07], m, void 0, 9) : s.line([[-0.38, 0.1, -0.08], [-0.46, 0.06, 0.08], [-0.34, 0.05, 0.24], [-0.12, 0.05, 0.29]], raton ? 0.018 : 0.045, c, 0.6, 9);
    raton || s.ring([x - 0.075, y - 0.03, z - 0.06], 0.115, 0.016, ORO, [0.2, 1.0, 0], 18);
  }

  // Las palabras, oscuras en piedra clara y claras en piedra oscura
  const tenue = (h) => {
    const [a, b, c] = rgb(h);
    return a * 0.3 + b * 0.59 + c * 0.11 < 0.52 ? `#f3e4c2` : `#3a2f28`;
  };

  // ---------- los tres modelos ----------
  function talla(T, modelo, s, b, paleta, especie, tipo, nombre) {
    // `T` lo da el motor: al arrancar se levantan memoriales antes de que exista E.api
    if (!(modelo in MODELOS)) return null;
    const k = (semilla(nombre) % 97) / 7,
      r = azar(semilla(nombre) + 11),
      [claro, medio, oscuro] = paleta,
      figura = tipoDe(especie, tipo),
      osc = `#3c332e`,
      farol = (x, z) => {
        // un farolito de vela, encendido
        (s.pole([x, 0, z], [x, 0.05, z], 0.1, 0.095, osc, 8), s.pole([x, 0.3, z], [x, 0.38, z], 0.105, 0.03, osc, 8), s.ring([x, 0.41, z], 0.032, 0.008, ORO, void 0, 10));
        for (let i = 0; i < 4; i++) s.pole([x + Math.sin(i * 1.571 + 0.785) * 0.08, 0.05, z + Math.cos(i * 1.571 + 0.785) * 0.08], [x + Math.sin(i * 1.571 + 0.785) * 0.08, 0.3, z + Math.cos(i * 1.571 + 0.785) * 0.08], 0.008, 0.008, osc, 4);
        (s.pole([x, 0.05, z], [x, 0.15, z], 0.034, 0.032, `#fbf0d4`, 8), b.oval([x, 0.2, z], [0.022, 0.05, 0.022], `#ffce4b`, void 0, 7));
      };
    s.place([0, 0, 0]);
    const res = MODELOS[modelo]({ s, b, T, k, r, claro, medio, oscuro, figura, osc, farol });
    (s.place([0, 0, 0]), b.place([0, 0, 0]));
    return { ...res, oro: !0 };
  }
  const MODELOS = {
    antigua({ s, T, k, r, claro, medio, oscuro, figura, osc, farol }) {
      s.box([0, 0.06, 0], [1.62, 0.16, 0.74], oscuro, [0, 0, 0.012]).box([0, 0.17, 0], [1.42, 0.12, 0.56], medio);
      pieza(s, T, arco(), { cx: 0, cy: 0.86, fondo: 0.3, claro, oscuro, k });
      // marco rehundido y laurel dorado bajo el nombre
      const p = arco().map(([x, y]) => [x * 0.87, 0.86 + (y - 0.86) * 0.87]);
      for (let i = 0; i < p.length; i++) {
        const q = p[(i + 1) % p.length];
        s.pole([...p[i], 0.151], [...q, 0.151], 0.009, 0.009, oscuro, 4);
      }
      (laurel(s, 0, 0.53, 0.156, 1, 6, 0.21, 0.25, 1.2), laurel(s, 0, 0.53, 0.156, -1, 6, 0.21, 0.25, 1.2));
      grieta(s, r, -0.5, 1.36, 0.15, 1);
      musgo(s, r, [[-0.62, 0.23, 0.2, 0.2], [0.2, 0.23, 0.24, 0.16], [-0.7, 0.14, 0.3, 0.18], [0.66, 0.14, -0.2, 0.2]]);
      // la mascota, dormida a su lado sobre una losa
      const sola = [`bird`, `fish`, `turtle`, `horse`, `other`].includes(figura);
      s.pole([0.86, -0.02, 0.5], [0.86, 0.07, 0.5], 0.46, 0.43, medio, 14);
      s.place([0.87, 0.07, 0.48], [0, -0.28, 0], sola ? 0.72 : 0.94);
      dormida(s, figura, claro, medio, osc);
      s.place([0, 0, 0]);
      farol(-0.86, 0.44);
      return { label: [0, 0.79, 0.164], width: 1.0, medal: [0, 1.2, 0.21, 0.25], frase: tenue(claro), grueso: 0.3 };
    },
    amor({ s, T, k, r, claro, medio, oscuro, figura, osc, farol }) {
      s.box([0, 0.06, 0], [1.3, 0.16, 0.72], oscuro).box([0, 0.17, 0], [0.98, 0.12, 0.54], medio);
      const c = corazon();
      pieza(s, T, c, { cx: 0, cy: 1.0, fondo: 0.16, bombeo: 0.12, bisel: 0.03, claro, oscuro, musgo: 0.55, k });
      // un hilo de oro alrededor
      for (let i = 0; i < c.length; i++) {
        const a = c[i],
          q = c[(i + 1) % c.length],
          f = 0.86;
        s.pole([a[0] * f, 1 + (a[1] - 1) * f, 0.147], [q[0] * f, 1 + (q[1] - 1) * f, 0.147], 0.011, 0.011, ORO, 5);
      }
      musgo(s, r, [[-0.4, 0.23, 0.2, 0.18], [0.5, 0.14, 0.26, 0.2], [-0.58, 0.14, -0.1, 0.18]]);
      // rosas de piedra al pie
      for (const [x, z, t] of [[-0.42, 0.33, 0.1], [-0.27, 0.38, 0.08], [-0.53, 0.42, 0.075]]) {
        for (let i = 0; i < 7; i++) s.oval([x + Math.sin(i * 2.4) * t * 0.09 * i, 0.2 + t * 0.55 - i * 0.004, z + Math.cos(i * 2.4) * t * 0.09 * i], [t * 0.42, t * 0.5, t * 0.16], i % 2 ? claro : medio, [0.25, i * 2.4, 0], 7);
        s.oval([x + t, 0.18, z + 0.03], [t * 0.8, 0.012, t * 0.35], MUSGO[0], [0, 0.5, 0.2], 7);
      }
      const sola = [`bird`, `fish`, `turtle`, `horse`, `other`].includes(figura);
      s.pole([0.74, -0.02, 0.52], [0.74, 0.07, 0.52], 0.44, 0.41, medio, 14);
      s.place([0.75, 0.07, 0.5], [0, -0.25, 0], sola ? 0.7 : 0.88);
      dormida(s, figura, claro, medio, osc);
      s.place([0, 0, 0]);
      farol(-0.8, 0.5);
      return { label: [0, 0.93, 0.203], width: 0.98, medal: [0, 1.31, 0.22, 0.2], frase: tenue(claro), grueso: 0.28 };
    },
    guardian({ s, T, k, r, claro, medio, oscuro, figura, osc, farol }) {
      s.box([0, 0.06, 0], [1.5, 0.16, 1.16], oscuro).box([0, 0.18, 0], [1.28, 0.12, 0.96], medio);
      const p = [];
      for (const [x, y] of [[-0.54, 0.22], [0.54, 0.22], [0.5, 0.86], [-0.5, 0.86]]) p.push([x, y]);
      const f = [];
      p.forEach((a, i) => {
        const q = p[(i + 1) % 4];
        for (let j = 0; j < 9; j++) f.push([a[0] + ((q[0] - a[0]) * j) / 9, a[1] + ((q[1] - a[1]) * j) / 9]);
      });
      pieza(s, T, f, { cx: 0, cy: 0.54, fondo: 0.8, bisel: 0.03, claro, oscuro, k });
      (s.box([0, 0.9, 0], [1.16, 0.08, 0.94], medio), s.box([0, 0.96, 0], [1.06, 0.06, 0.84], claro));
      // guirnalda de hojas y flores colgando de la cornisa
      for (let i = 0; i <= 22; i++) {
        const t = i / 22,
          x = -0.48 + t * 0.96,
          y = 0.85 - Math.sin(t * Math.PI) * 0.1;
        s.oval([x, y, 0.445], [0.05, 0.028, 0.024], MUSGO[i % 3], [0, 0, (i % 2 ? 0.8 : -0.6) + (t - 0.5)], 7);
        i % 4 === 2 && (s.oval([x, y + 0.01, 0.468], [0.034, 0.034, 0.018], [`#f3dfe0`, `#f0c0c8`, `#fff3d8`][(i >> 2) % 3], void 0, 7), s.oval([x, y + 0.01, 0.487], [0.012, 0.012, 0.008], ORO, void 0, 5));
      }
      musgo(s, r, [[-0.6, 0.25, 0.42, 0.18], [0.52, 0.25, 0.44, 0.2], [0.66, 0.14, 0.5, 0.2], [-0.42, 1.0, 0.3, 0.12], [0.44, 1.0, -0.2, 0.16]]);
      s.place([0, 0.99, 0], [0, -0.16, 0], figura === `horse` ? 0.98 : 1.06);
      sentada(s, figura, claro, medio, osc);
      s.place([0, 0, 0]);
      (farol(-0.86, 0.52), farol(0.86, 0.52));
      return { label: [0.16, 0.6, 0.412], width: 0.7, medal: [-0.335, 0.54, 0.44, 0.135], frase: tenue(claro), grueso: 0.24 };
    },
  };

  // El nombre, grabado en la piedra y dorado. Con otra tinta elegida, se graba en ese color
  function grabado(T, nombre, ancho, alto, tinta) {
    const c = document.createElement(`canvas`);
    ((c.width = 1024), (c.height = Math.round((1024 * alto) / ancho)));
    const g = c.getContext(`2d`),
      h = c.height,
      trozos = (v) => (typeof Intl.Segmenter === `function` ? Array.from(new Intl.Segmenter(`es`, { granularity: `grapheme` }).segment(v), (e) => e.segment) : [...v]),
      corta = (v) => (trozos(v).length > 16 ? trozos(v).slice(0, 15).join(``).trimEnd() + `…` : v),
      partes = nombre.trim().split(/\s+/);
    // los nombres largos de varias palabras, en dos líneas
    let lineas = [corta(nombre)];
    if (partes.length > 1 && trozos(nombre).length > 13) {
      const m = Math.ceil(partes.length / 2);
      lineas = [partes.slice(0, m).join(` `), partes.slice(m).join(` `)].map(corta);
    }
    let t = h * (lineas.length > 1 ? 0.48 : 0.78);
    const fuente = () => (g.font = `bold ${Math.round(t)}px Georgia, "Times New Roman", serif`);
    fuente();
    const w = Math.max(...lineas.map((v) => g.measureText(v).width));
    w > 960 && ((t *= 960 / w), fuente());
    ((g.textAlign = `center`), (g.textBaseline = `middle`), (g.lineJoin = `round`));
    const u = t / 100;
    lineas.forEach((texto, i) => {
      const y = h * 0.53 + (i - (lineas.length - 1) / 2) * t * 1.02;
      // el surco: sombra arriba a la izquierda, luz abajo a la derecha
      ((g.fillStyle = `rgba(255,250,235,.75)`), g.fillText(texto, 512 + 3.4 * u, y + 4 * u));
      ((g.strokeStyle = `rgba(52,32,14,.9)`), (g.lineWidth = 9 * u), g.strokeText(texto, 512 - 1.2 * u, y - 1.4 * u));
      const d = g.createLinearGradient(0, y - t * 0.42, 0, y + t * 0.42);
      if (tinta) (d.addColorStop(0, tinta), d.addColorStop(1, tinta));
      else (d.addColorStop(0, `#a8701c`), d.addColorStop(0.42, `#ffe39a`), d.addColorStop(0.55, `#f0bd55`), d.addColorStop(1, `#b5761d`));
      ((g.fillStyle = d), g.fillText(texto, 512, y));
    });
    const m = new T.CanvasTexture(c);
    ((m.colorSpace = `srgb`), (m.anisotropy = 4));
    const mat = new T.MeshBasicMaterial({ map: m, transparent: !0, depthWrite: !1, polygonOffset: !0, polygonOffsetFactor: -2 });
    mat.userData.owned = !0;
    return new T.Mesh(new T.PlaneGeometry(ancho, alto), mat);
  }
  E.lapidas = { talla, grabado, modelos: Object.keys(MODELOS) };
})();
