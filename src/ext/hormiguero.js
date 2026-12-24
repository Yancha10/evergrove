// El hormiguero: una cueva excavada de verdad
// ------------------------------------------------------------------------------
// Once salas y casi 300 m de galerías que bajan desde la entrada hasta la reina. La tierra se
// saca de una función de distancia (SDF): cada sala es un huevo de aire y cada galería un tubo,
// se unen con suavidad y el suelo se aplana. De esa misma función salen el dibujo (surface nets,
// una malla por trozos de 24 m), el suelo que se pisa, las paredes y por dónde cabe la cámara, así
// que lo que se ve es exactamente lo que hay.
// Lo usa el motor (ES en evergrove.js) al entrar: __LV_HORMIGUERO.crear(c) con las piezas del juego.
// Luces: cuatro, que se mueven a las salas más cercanas (más luces encarecen todo lo que se dibuja).
// ------------------------------------------------------------------------------
globalThis.__LV_HORMIGUERO = (() => {
  // salas: x, z, suelo, radio, alto
  const SALAS = [
    { id: `entrada`, n: `Entrada`, x: 0, z: 9, y: 0, r: 6.5, h: 7 },
    { id: `praza`, n: `A praza das obreiras`, x: 0, z: -21, y: -2.2, r: 9.5, h: 8.5 },
    { id: `setas`, n: `O xardín das setas`, x: -33, z: -31, y: -5, r: 10, h: 8.5 },
    { id: `ambar`, n: `A sala do ámbar`, x: 31, z: -26, y: -4.6, r: 9, h: 8 },
    { id: `arroyo`, n: `O regato`, x: -29, z: -63, y: -9.2, r: 11, h: 8 },
    { id: `graneiro`, n: `O graneiro`, x: 29, z: -59, y: -8.6, r: 9.5, h: 9 },
    { id: `recuerdos`, n: `A sala dos recordos`, x: 0, z: -82, y: -12, r: 11, h: 10 },
    { id: `criadeiro`, n: `O criadeiro`, x: 37, z: -104, y: -15.4, r: 9.5, h: 7.5 },
    { id: `cuartel`, n: `O cuartel`, x: -10, z: -126, y: -19, r: 9, h: 8 },
    { id: `galeria`, n: `A gran galería`, x: -27, z: -157, y: -23.4, r: 6.5, h: 9 },
    { id: `reina`, n: `O trono da raíña`, x: 27, z: -164, y: -27.4, r: 18, h: 17 },
  ];
  const S = Object.fromEntries(SALAS.map((s) => [s.id, s]));
  const p = (id) => [S[id].x, S[id].z, S[id].y];
  // galerías: puntos [x, z, suelo] y radio
  const TUB = [
    { r: 2.5, p: [p(`entrada`), [1.5, -6, -0.9], p(`praza`)] },
    { r: 2.4, p: [p(`praza`), [-17, -22, -3.4], p(`setas`)] },
    { r: 2.4, p: [p(`praza`), [16, -28, -3.2], p(`ambar`)] },
    { r: 2.4, p: [p(`setas`), [-41, -46, -7.2], p(`arroyo`)] },
    { r: 2.4, p: [p(`ambar`), [39, -43, -6.6], p(`graneiro`)] },
    { r: 2.4, p: [p(`arroyo`), [-14, -77, -11], p(`recuerdos`)] },
    { r: 2.4, p: [p(`graneiro`), [15, -73, -10.6], p(`recuerdos`)] },
    { r: 2.5, p: [p(`recuerdos`), [14, -98, -13.4], [26, -93, -14.4], p(`criadeiro`)] },
    { r: 2.4, p: [p(`criadeiro`), [31, -122, -17.2], [12, -118, -18.4], p(`cuartel`)] },
    { r: 2.5, p: [p(`cuartel`), [-31, -127, -20.6], [-40, -142, -22.2], p(`galeria`)] },
    { r: 3.6, p: [p(`galeria`), [-11, -164, -25], [6, -161, -26.6], p(`reina`)] },
  ];
  const SEG = [];
  TUB.forEach((t, k) => {
    for (let i = 1; i < t.p.length; i++) SEG.push({ a: t.p[i - 1], b: t.p[i], r: t.r, k });
  });
  const C = 0.95, // lado de la celda
    X0 = -58,
    Y0 = -33,
    Z0 = -190,
    NX = 124,
    NY = 46,
    NZ = 224;
  const mezcla = (a, b, t) => a + (b - a) * t;
  const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  };
  const hash = (x, y, z) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const ruido = (x, y, z) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      k = Math.floor(z);
    let u = x - i,
      v = y - j,
      w = z - k;
    ((u = u * u * (3 - 2 * u)), (v = v * v * (3 - 2 * v)), (w = w * w * (3 - 2 * w)));
    const f = (a, b, c) => hash(i + a, j + b, k + c);
    return mezcla(mezcla(mezcla(f(0, 0, 0), f(1, 0, 0), u), mezcla(f(0, 1, 0), f(1, 1, 0), u), v), mezcla(mezcla(f(0, 0, 1), f(1, 0, 1), u), mezcla(f(0, 1, 1), f(1, 1, 1), u), v), w);
  };
  // parámetro del punto más cercano de un tramo
  const enSeg = (s, x, z) => {
    const dx = s.b[0] - s.a[0],
      dz = s.b[1] - s.a[1],
      t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (dx * dx + dz * dz)));
    return [t, Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t)];
  };
  // altura del suelo: la de la sala o galería donde se está, mezclada en las uniones
  function suelo(x, z) {
    let w = 0,
      y = 0;
    for (const s of SALAS) {
      const d = Math.hypot(x - s.x, z - s.z) - s.r * 0.72;
      if (d > 9) continue;
      const k = 1 / (0.05 + Math.max(0, d) ** 2 * 0.6);
      ((w += k), (y += k * s.y));
    }
    for (const s of SEG) {
      const [t, d0] = enSeg(s, x, z);
      if (d0 > s.r + 8) continue;
      const d = d0 - s.r * 0.55,
        k = 0.55 / (0.05 + Math.max(0, d) ** 2 * 0.6);
      ((w += k), (y += k * mezcla(s.a[2], s.b[2], t)));
    }
    return w ? y / w : 0;
  }
  // distancia a la tierra: negativa en el aire
  function aire(x, y, z, sal = SALAS, seg = SEG) {
    let d = 1e3;
    for (const s of sal) {
      const H = s.h * 0.56,
        yc = s.y + s.h - H,
        q = Math.sqrt(((x - s.x) ** 2 + (z - s.z) ** 2) / (s.r * s.r) + (((y < yc ? 0.4 : 1) * (y - yc)) / H) ** 2);
      d = smin(d, (q - 1) * Math.min(s.r, H), 1.6);
    }
    for (const s of seg) {
      const [t, h] = enSeg(s, x, z);
      const v = y - mezcla(s.a[2], s.b[2], t) - s.r * 0.72;
      d = smin(d, Math.hypot(h, v * (v < 0 ? 0.45 : 0.92)) - s.r, 1.6);
    }
    return d;
  }
  function sdf(x, y, z, sal, seg) {
    const d = aire(x, y, z, sal, seg);
    if (d > 4) return d;
    const f = suelo(x, z) - y;
    return Math.max(d + (ruido(x * 0.45, y * 0.45, z * 0.45) - 0.5) * 0.9 + (ruido(x * 1.1, y * 1.1, z * 1.1) - 0.5) * 0.3, f);
  }

  let cueva = null; // la tierra se calcula una vez y se guarda entre visitas
  function excavar() {
    const t0 = performance.now(),
      B = 8,
      val = new Float32Array(NX * NY * NZ).fill(NaN),
      idx = (i, j, k) => i + NX * (j + NY * k),
      act = [];
    for (let k = 0; k < NZ - 1; k += B)
      for (let j = 0; j < NY - 1; j += B)
        for (let i = 0; i < NX - 1; i += B) {
          const x = X0 + (i + B / 2) * C,
            y = Y0 + (j + B / 2) * C,
            z = Z0 + (k + B / 2) * C,
            R = B * C * 0.87 + 1.6;
          const sal = SALAS.filter((s) => Math.hypot(x - s.x, z - s.z) < s.r + R + 2),
            seg = SEG.filter((s) => enSeg(s, x, z)[1] < s.r + R + 2);
          if (!sal.length && !seg.length) continue;
          const d = aire(x, y, z, sal, seg);
          if (d > R) continue;
          if (d < -R && suelo(x, z) - y < -R) continue;
          act.push([i, j, k]);
          for (let c = k; c <= Math.min(NZ - 1, k + B); c++)
            for (let b = j; b <= Math.min(NY - 1, j + B); b++)
              for (let a = i; a <= Math.min(NX - 1, i + B); a++) {
                const n = idx(a, b, c);
                val[n] === val[n] || (val[n] = sdf(X0 + a * C, Y0 + b * C, Z0 + c * C, sal, seg));
              }
        }
    // un vértice por celda que corta la superficie, en el centro de los cortes de sus aristas
    const vert = new Int32Array(NX * NY * NZ).fill(-1),
      pos = [],
      ARI = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]],
      q = new Float32Array(8);
    const celdas = [];
    for (const [i0, j0, k0] of act)
      for (let k = k0; k < Math.min(NZ - 1, k0 + B); k++)
        for (let j = j0; j < Math.min(NY - 1, j0 + B); j++)
          for (let i = i0; i < Math.min(NX - 1, i0 + B); i++) {
            let m = 0,
              malo = !1;
            for (let e = 0; e < 8; e++) {
              const v = val[idx(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2))];
              if (v !== v) {
                malo = !0;
                break;
              }
              ((q[e] = v), v < 0 && (m |= 1 << e));
            }
            if (malo || m === 0 || m === 255) continue;
            let n = 0,
              x = 0,
              y = 0,
              z = 0;
            for (const [a, b] of ARI) {
              if (((m >> a) & 1) === ((m >> b) & 1)) continue;
              const t = q[a] / (q[a] - q[b]);
              ((x += mezcla(a & 1, b & 1, t)), (y += mezcla((a >> 1) & 1, (b >> 1) & 1, t)), (z += mezcla(a >> 2, b >> 2, t)), n++);
            }
            const c = idx(i, j, k);
            vert[c] = pos.length / 3;
            pos.push(X0 + (i + x / n) * C, Y0 + (j + y / n) * C, Z0 + (k + z / n) * C);
            celdas.push(i, j, k);
          }
    // normales y color de cada vértice
    const N = pos.length / 3,
      nor = new Float32Array(N * 3),
      rgb = new Float32Array(N * 3);
    const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)].map((v) => ((v / 255 + 0.055) / 1.055) ** 2.4);
    const CAPA = [`#7d5c42`, `#977152`, `#66483a`, `#a98a68`, `#805a45`, `#6d5148`, `#94705a`].map(hex),
      HONDO = [`#5f4650`, `#74545c`, `#4d3a50`, `#8a6a62`, `#473850`, `#6b4c50`, `#7a5a62`].map(hex),
      PISO = hex(`#b98a58`),
      SENDA = hex(`#d6ae7c`),
      REAL = hex(`#c98a3e`);
    for (let v = 0; v < N; v++) {
      const x = pos[v * 3],
        y = pos[v * 3 + 1],
        z = pos[v * 3 + 2],
        e = 0.35;
      let a = aire(x + e, y, z) - aire(x - e, y, z),
        b = aire(x, y + e, z) - aire(x, y - e, z),
        c = aire(x, y, z + e) - aire(x, y, z - e);
      const f = suelo(x, z);
      if (y < f + 0.3) {
        const m = Math.max(0, Math.min(1, (f + 0.3 - y) / 0.3)),
          l = Math.hypot(a, b, c) || 1;
        ((a = mezcla(a / l, (suelo(x + e, z) - suelo(x - e, z)) / (2 * e), m)), (b = mezcla(b / l, -1, m)), (c = mezcla(c / l, (suelo(x, z + e) - suelo(x, z - e)) / (2 * e), m)));
      }
      const g = ruido(x * 0.9, y * 0.9, z * 0.9) - 0.5;
      ((a += g * 0.25 * Math.hypot(a, b, c)), (c += (ruido(z, x, y) - 0.5) * 0.25 * Math.hypot(a, b, c)));
      const l = -(Math.hypot(a, b, c) || 1);
      ((nor[v * 3] = a / l), (nor[v * 3 + 1] = b / l), (nor[v * 3 + 2] = c / l));
      // vetas de tierra por alturas, más rojizas cuanto más abajo
      const hondo = Math.max(0, Math.min(1, (-y - 6) / 18)),
        t = y * 0.62 + ruido(x * 0.16, y * 0.16, z * 0.16) * 4 + 40,
        i = Math.floor(t),
        u = Math.min(1, Math.max(0, (t - i - 0.78) / 0.22)),
        P = [0, 1, 2].map((k) => mezcla(mezcla(CAPA[i % 7][k], CAPA[(i + 1) % 7][k], u), mezcla(HONDO[i % 7][k], HONDO[(i + 1) % 7][k], u), hondo));
      const piso = Math.max(0, Math.min(1, (nor[v * 3 + 1] - 0.45) / 0.3)) * (y < f + 1 ? 1 : 0);
      if (piso) {
        let d = 9;
        for (const s of SEG) d = Math.min(d, enSeg(s, x, z)[1]);
        const senda = Math.max(0, 1 - Math.max(0, d - 0.6) / 1.1);
        for (let k = 0; k < 3; k++) P[k] = mezcla(P[k], mezcla(PISO[k] * mezcla(1, 0.72, hondo), SENDA[k], senda), piso);
      }
      const dr = Math.hypot(x - S.reina.x, z - S.reina.z);
      if (dr < 24) for (let k = 0; k < 3; k++) P[k] = mezcla(P[k], REAL[k], 0.45 * Math.min(1, (24 - dr) / 6));
      const som = 0.82 + 0.36 * ruido(x * 0.7, y * 0.7, z * 0.7);
      for (let k = 0; k < 3; k++) rgb[v * 3 + k] = P[k] * som;
    }
    // caras: una por arista de la rejilla que cambia de signo, repartidas en trozos de 24 m
    const trozos = new Map(),
      SAL = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let v = 0; v < N; v++) {
      const i = celdas[v * 3],
        j = celdas[v * 3 + 1],
        k = celdas[v * 3 + 2],
        a = val[idx(i, j, k)] < 0;
      for (let e = 0; e < 3; e++) {
        const b = val[idx(i + SAL[e][0], j + SAL[e][1], k + SAL[e][2])] < 0;
        if (a === b) continue;
        const u = (e + 1) % 3,
          w = (e + 2) % 3,
          at = (du, dw) => vert[idx(i - (u === 0 ? du : w === 0 ? dw : 0), j - (u === 1 ? du : w === 1 ? dw : 0), k - (u === 2 ? du : w === 2 ? dw : 0))] ?? -1,
          c = [v, at(1, 0), at(1, 1), at(0, 1)];
        if (c.some((q) => q < 0)) continue;
        // la cara mira al aire
        a || c.reverse();
        const key = Math.floor(pos[v * 3] / 24) + `_` + Math.floor(pos[v * 3 + 2] / 24);
        trozos.has(key) || trozos.set(key, []);
        trozos.get(key).push(c[0], c[2], c[1], c[0], c[3], c[2]);
      }
    }
    const piezas = [...trozos.values()].map((I) => {
      const m = new Map(),
        P = [],
        Q = [],
        R = [],
        J = I.map((v) => {
          let k = m.get(v);
          if (k === void 0) {
            m.set(v, (k = m.size));
            for (let e = 0; e < 3; e++) (P.push(pos[v * 3 + e]), Q.push(nor[v * 3 + e]), R.push(rgb[v * 3 + e]));
          }
          return k;
        });
      return { P: new Float32Array(P), Q: new Float32Array(Q), R: new Float32Array(R), J };
    });
    return { piezas, N, pos, nor, ms: Math.round(performance.now() - t0) };
  }

  // ================= Hormigas =================
  // Una hormiga de cuento: cabeza grande con ojos, antenas, tórax y barriga a rayas. Mira a +z.
  // cuerpo y patas van aparte para poder mover las patas (dos trípodes que se alternan).
  function cuerpo(s, tono, claro, o = {}) {
    const k = o.k ?? 1,
      cab = o.cab ?? 1;
    s.effects();
    s.oval([0, 0.5 * k, 0.05], [0.17 * k, 0.16 * k, 0.24 * k], tono, void 0, 12);
    s.oval([0, 0.46 * k, -0.2 * k], [0.08 * k, 0.08 * k, 0.1 * k], tono, void 0, 8);
    // barriga con anillos claros
    s.oval([0, 0.55 * k, -0.55 * k], [0.27 * k, 0.25 * k, 0.38 * k], tono, [0.18, 0, 0], 14);
    for (const [z, r] of [[-0.4, 0.262], [-0.58, 0.262], [-0.75, 0.2]]) s.ring([0, (0.52 - (z + 0.4) * 0.12) * k, z * k], r * k, 0.02 * k, claro, [0.18, 0, 0], 18);
    if (o.sinCabeza) return;
    cabeza(s, tono, claro, [0, 0.66 * k, 0.42 * k], k * cab, o);
  }
  function cabeza(s, tono, claro, [x, y, z], k, o = {}) {
    s.oval([x, y, z], [0.25 * k, 0.23 * k, 0.24 * k], tono, void 0, 14);
    for (const e of [-1, 1]) {
      s.oval([x + e * 0.115 * k, y + 0.06 * k, z + 0.175 * k], [0.085 * k, 0.105 * k, 0.06 * k], `#fffdf6`, [0, e * 0.35, 0], 12);
      s.oval([x + e * 0.118 * k, y + 0.055 * k, z + 0.228 * k], [0.042 * k, 0.056 * k, 0.022 * k], `#17110f`, [0, e * 0.35, 0], 8);
      s.oval([x + e * 0.105 * k, y + 0.082 * k, z + 0.246 * k], [0.014 * k, 0.017 * k, 0.008 * k], `#ffffff`, void 0, 5);
      s.oval([x + e * 0.16 * k, y - 0.05 * k, z + 0.17 * k], [0.045 * k, 0.028 * k, 0.02 * k], `#e88a7a`, [0, e * 0.6, 0], 6);
      // antenas con codo y mandíbulas
      s.line([[x + e * 0.08 * k, y + 0.19 * k, z + 0.08 * k], [x + e * 0.17 * k, y + 0.42 * k, z + 0.1 * k], [x + e * 0.27 * k, y + 0.5 * k, z + 0.28 * k]], 0.021 * k, tono, 0.7, 5);
      s.oval([x + e * 0.27 * k, y + 0.5 * k, z + 0.29 * k], [0.036 * k, 0.036 * k, 0.036 * k], claro, void 0, 6);
      s.line([[x + e * 0.1 * k, y - 0.13 * k, z + 0.16 * k], [x + e * 0.1 * k, y - 0.17 * k, z + 0.27 * k], [x + e * 0.03 * k, y - 0.165 * k, z + 0.31 * k]], 0.024 * k, `#3a231a`, 0.6, 5);
    }
    s.line([[x - 0.05 * k, y - 0.07 * k, z + 0.232 * k], [x, y - 0.092 * k, z + 0.238 * k], [x + 0.05 * k, y - 0.07 * k, z + 0.232 * k]], 0.008 * k, `#2a1713`, 1, 4);
    if (o.casco) {
      s.oval([x, y + 0.15 * k, z - 0.03 * k], [0.27 * k, 0.17 * k, 0.27 * k], `#8a6a3c`, void 0, 12);
      s.pole([x, y + 0.3 * k, z - 0.03 * k], [x, y + 0.42 * k, z - 0.05 * k], 0.03 * k, 0.02 * k, `#6b4d2a`, 6);
    }
  }
  // patas de un trípode (0 o 1)
  function patas(s, tono, tr, k = 1) {
    s.effects();
    for (const [lado, i] of tr ? [[1, 0], [-1, 1], [1, 2]] : [[-1, 0], [1, 1], [-1, 2]]) {
      const z = (0.17 - i * 0.14) * k,
        fz = (0.42 - i * 0.42) * k;
      s.line([[lado * 0.12 * k, 0.45 * k, z], [lado * 0.36 * k, 0.6 * k, (z + fz) / 2], [lado * 0.5 * k, 0.22 * k, fz], [lado * 0.58 * k, 0.02 * k, fz * 1.12]], 0.032 * k, tono, 0.55, 5);
    }
  }

  // ================= Montaje =================
  function crear(c) {
    const { Shape, u, T, objetos, recuerdo, ayer } = c;
    cueva ??= excavar();
    const root = new T.Group(),
      tareas = [],
      rnd = (() => {
        let s = 7331;
        return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0), s / 4294967296);
      })();
    root.name = `El hormiguero`;
    // --- tierra
    const cerca = [];
    for (const q of cueva.piezas) {
      const g = new T.BufferGeometry();
      g.setAttribute(`position`, new T.BufferAttribute(q.P, 3));
      g.setAttribute(`normal`, new T.BufferAttribute(q.Q, 3));
      g.setAttribute(`color`, new T.BufferAttribute(q.R, 3));
      g.setAttribute(`brush`, new T.BufferAttribute(new Float32Array(q.P.length), 3));
      g.setIndex(q.J);
      g.computeBoundingSphere();
      const m = new T.Mesh(g, u.lit);
      ((m.receiveShadow = !1), (m.name = `Tierra`), root.add(m));
      cerca.push([m, g.boundingSphere.center.x, g.boundingSphere.center.z, g.boundingSphere.radius]);
    }
    // cada sala con sus cosas: dos mallas (normal y luminosa) por sala, que se apagan de lejos
    const zona = (x, z, r, fn) => {
      const a = new Shape(),
        b = new Shape();
      fn(a, b);
      const g = new T.Group();
      a.pos.length && g.add(a.build(u.lit, !1));
      b.pos.length && g.add(b.build(u.glow, !1, !1));
      root.add(g);
      cerca.push([g, x, z, r]);
      return g;
    };
    const Y = suelo;
    const solido = (x, z, r, h = 1.5, mas) => objetos.push({ x, z, r, h, y0: Y(x, z), ...mas });
    const anillo = (s, r0, r1) => {
      const a = rnd() * Math.PI * 2,
        r = s.r * (r0 + rnd() * (r1 - r0));
      return [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r];
    };
    // no poner cosas en mitad de una galería
    const paso = (x, z, m = 1.9) => SEG.some((s) => enSeg(s, x, z)[1] < m);
    const libre = (s, r0, r1, m) => {
      for (let i = 0; i < 24; i++) {
        const q = anillo(s, r0, r1);
        if (!paso(...q, m)) return q;
      }
      return null;
    };
    const NEON = [`#6fe3ff`, `#ff93dd`, `#b4ff94`, `#ffd98a`, `#c3a2ff`];
    const seta = (a, b, x, y, z, k, col, inc = 0) => {
      a.line([[x, y - 0.05, z], [x + inc * k * 0.3, y + 0.34 * k, z], [x + inc * k * 0.36, y + 0.64 * k, z]], 0.085 * k, `#f2e6cf`, 0.75, 8);
      const X = x + inc * k * 0.36,
        q = y + 0.66 * k;
      a.oval([X, q + 0.07 * k, z], [0.36 * k, 0.2 * k, 0.36 * k], col, void 0, 14);
      b.oval([X, q - 0.005, z], [0.31 * k, 0.045 * k, 0.31 * k], col, void 0, 12);
      for (let i = 0; i < 5; i++) {
        const t = i * 1.26 + x;
        b.oval([X + Math.cos(t) * 0.2 * k, q + 0.2 * k, z + Math.sin(t) * 0.2 * k], [0.045 * k, 0.03 * k, 0.045 * k], `#fffbe8`, void 0, 5);
      }
    };
    const farol = (a, b, x, z, alto) => {
      // tarro colgado con luciérnagas
      const y = Y(x, z) + alto;
      a.line([[x, y + 2.2, z], [x + 0.05, y + 1.1, z], [x, y + 0.34, z]], 0.02, `#b08d5e`, 0.9, 4);
      a.pole([x, y + 0.24, z], [x, y + 0.34, z], 0.12, 0.12, `#7a5a38`, 8);
      b.oval([x, y + 0.06, z], [0.15, 0.2, 0.15], `#ffd884`, void 0, 10);
    };
    // --- detalles de pared: piedras, raíces, fósiles y brillos salidos de la propia superficie
    {
      const lotes = new Map(),
        en = (x, z) => {
          const k = Math.floor(x / 24) + `_` + Math.floor(z / 24);
          lotes.has(k) || lotes.set(k, { a: new Shape(), b: new Shape(), x: (Math.floor(x / 24) + 0.5) * 24, z: (Math.floor(z / 24) + 0.5) * 24 });
          return lotes.get(k);
        };
      const { pos, nor, N } = cueva;
      for (let i = 0; i < 1500; i++) {
        const v = Math.floor(rnd() * N),
          x = pos[v * 3],
          y = pos[v * 3 + 1],
          z = pos[v * 3 + 2],
          nx = nor[v * 3],
          ny = nor[v * 3 + 1],
          nz = nor[v * 3 + 2],
          { a, b } = en(x, z),
          alto = y - Y(x, z),
          t = rnd();
        if (ny < -0.45 && alto > 2.6) {
          // raíces que cuelgan del techo
          if (t < 0.62) {
            const l = Math.min(alto - 2.3, 0.7 + rnd() * 2.6);
            a.effects(0.12);
            a.line([[x, y + 0.2, z], [x + (rnd() - 0.5) * 0.5, y - l * 0.45, z + (rnd() - 0.5) * 0.5], [x + (rnd() - 0.5) * 0.7, y - l, z + (rnd() - 0.5) * 0.7]], 0.05 + rnd() * 0.07, [`#c49a6c`, `#a87d52`, `#d8b88c`][i % 3], 0.25, 5);
            a.effects();
          }
        } else if (ny > 0.7) {
          if (paso(x, z, 1.2)) continue;
          if (t < 0.5) a.oval([x, y + 0.02, z], [0.1 + rnd() * 0.25, 0.07 + rnd() * 0.12, 0.1 + rnd() * 0.2], [`#b9a68c`, `#8f8172`, `#d2bd9c`][i % 3], [0, rnd() * 3, 0], 7, 0.2);
          else if (t < 0.72) seta(a, b, x, y, z, 0.35 + rnd() * 0.5, NEON[i % 5], rnd() - 0.5);
        } else if (Math.abs(ny) < 0.55) {
          if (t < 0.55) a.oval([x - nx * 0.05, y, z - nz * 0.05], [0.16 + rnd() * 0.34, 0.14 + rnd() * 0.24, 0.16 + rnd() * 0.34], [`#b7a184`, `#86796c`, `#cdb491`, `#9c6a52`][i % 4], [rnd() * 3, rnd() * 3, 0], 7, 0.2);
          else if (t < 0.63) {
            // amonita fósil
            const r = Math.atan2(nx, nz);
            for (let k = 0; k < 4; k++) a.ring([x + nx * 0.08, y, z + nz * 0.08], 0.32 - k * 0.075, 0.045 - k * 0.006, k % 2 ? `#e6d5b4` : `#cdb58c`, [0, r, 0], 16);
          } else if (t < 0.78) b.oval([x + nx * 0.06, y, z + nz * 0.06], [0.05 + rnd() * 0.06, 0.09 + rnd() * 0.12, 0.05 + rnd() * 0.05], NEON[i % 5], [rnd() - 0.5, rnd() * 3, rnd() - 0.5], 5);
        }
      }
      // farolillos por las galerías, alternando lados
      for (const t of TUB)
        for (let i = 1; i < t.p.length; i++) {
          const [A, B] = [t.p[i - 1], t.p[i]],
            L = Math.hypot(B[0] - A[0], B[1] - A[1]),
            n = Math.max(1, Math.round(L / 9));
          for (let k = 0; k < n; k++) {
            const f = (k + 0.5) / n,
              l = k % 2 ? 1 : -1,
              x = mezcla(A[0], B[0], f) + ((B[1] - A[1]) / L) * l * t.r * 0.5,
              z = mezcla(A[1], B[1], f) - ((B[0] - A[0]) / L) * l * t.r * 0.5,
              q = en(x, z);
            farol(q.a, q.b, x, z, t.r > 3 ? 4 : 2.75);
          }
        }
      for (const q of lotes.values()) {
        const g = new T.Group();
        q.a.pos.length && g.add(q.a.build(u.lit, !1));
        q.b.pos.length && g.add(q.b.build(u.glow, !1, !1));
        (root.add(g), cerca.push([g, q.x, q.z, 17]));
      }
    }
    const lona = (w, h, fn) => {
      const k = document.createElement(`canvas`);
      ((k.width = w), (k.height = h));
      const g = k.getContext?.(`2d`);
      g && fn(g);
      const t = new T.CanvasTexture(k);
      return ((t.colorSpace = T.SRGB), new T.MeshLambertMaterial({ map: t, side: 2 }));
    };
    // postes con flechas en los cruces
    const poste = (x, z, dest) => {
      const y = Y(x, z),
        s = new Shape();
      (s.pole([x, y - 0.2, z], [x, y + 0.55 + dest.length * 0.5, z], 0.07, 0.055, `#6e4c30`, 7), s.oval([x, y + 0.6 + dest.length * 0.5, z], [0.11, 0.09, 0.11], `#c8553d`, void 0, 8));
      root.add(s.build(u.lit, !1));
      dest.forEach(([txt, id], i) => {
        const o = typeof id === `string` ? S[id] : id,
          ang = Math.atan2(o.x - x, o.z - z), // hacia dónde apunta
          m = new T.Mesh(
            new T.PlaneGeometry(1.75, 0.4),
            lona(420, 96, (g) => {
              ((g.fillStyle = `#a77446`), g.beginPath(), g.moveTo(4, 8), g.lineTo(368, 8), g.lineTo(416, 48), g.lineTo(368, 88), g.lineTo(4, 88), g.closePath(), g.fill());
              ((g.strokeStyle = `#6e4a2a`), (g.lineWidth = 5), g.stroke());
              ((g.fillStyle = `#fff4d8`), (g.font = `600 36px Georgia, serif`), (g.textBaseline = `middle`), g.fillText(E?.t?.(txt) ?? txt, 22, 50, 338));
            }),
          );
        const dorso = m.clone();
        // el dorso lleva el texto al derecho y la flecha en el mismo sentido
        dorso.material = lona(420, 96, (g) => {
          ((g.fillStyle = `#a77446`), g.beginPath(), g.moveTo(416, 8), g.lineTo(52, 8), g.lineTo(4, 48), g.lineTo(52, 88), g.lineTo(416, 88), g.closePath(), g.fill());
          ((g.strokeStyle = `#6e4a2a`), (g.lineWidth = 5), g.stroke());
          ((g.fillStyle = `#fff4d8`), (g.font = `600 36px Georgia, serif`), (g.textBaseline = `middle`), g.fillText(E?.t?.(txt) ?? txt, 62, 50, 338));
        });
        ((m.material.side = 0), (m.material.alphaTest = 0.5), (dorso.material.side = 0), (dorso.material.alphaTest = 0.5));
        m.position.set(x + Math.sin(ang) * 0.55, y + 0.62 + (dest.length - 1 - i) * 0.46, z + Math.cos(ang) * 0.55);
        dorso.position.copy(m.position);
        ((m.rotation.y = ang - Math.PI / 2), (dorso.rotation.y = ang + Math.PI / 2));
        root.add(m, dorso);
      });
      solido(x, z, 0.12, 2);
    };
    const E = globalThis.Evergrove;
    poste(2.6, 4.4, [[`Raíña`, `praza`], [`Praza`, `praza`]]);
    poste(-1.2, -28.2, [[`Setas`, `setas`], [`Ámbar`, `ambar`], [`Saída`, `entrada`]]);
    poste(4.4, -88, [[`Raíña`, { x: 14, z: -98 }], [`Regato`, `arroyo`], [`Graneiro`, `graneiro`]]);
    poste(39.5, -109.5, [[`Raíña`, { x: 31, z: -122 }], [`Recordos`, { x: 26, z: -93 }]]);
    poste(-15.5, -121, [[`Raíña`, { x: -31, z: -127 }]]);

    // --- entrada: montón de tierra, hojas caídas y luz de fuera
    zona(0, 9, 8, (a, b) => {
      for (let i = 0; i < 16; i++) {
        const q = libre(S.entrada, 0.55, 0.85, 2);
        if (!q) continue;
        const y = Y(...q);
        a.effects(0.05).oval([q[0], y + 0.05, q[1]], [0.4 + rnd() * 0.4, 0.03, 0.25 + rnd() * 0.2], [`#c9803a`, `#8fae4a`, `#d9a544`][i % 3], [0.2 * rnd(), rnd() * 6, 0.2], 8).effects();
      }
      for (const [x, z, k] of [[-4.2, 6.4, 1.3], [4.6, 8, 1.1], [-3.6, 11.6, 0.9]]) seta(a, b, x, Y(x, z), z, k, NEON[Math.round(Math.abs(x)) % 5], 0.3);
    });
    // --- praza das obreiras: fuente de rocío, bancos de bellota y puestos
    zona(S.praza.x, S.praza.z, 11, (a, b) => {
      const { x, z, y } = S.praza;
      a.pole([x, y - 0.1, z], [x, y + 0.5, z], 2.1, 1.95, `#9c8a72`, 22);
      a.ring([x, y + 0.52, z], 1.9, 0.16, `#c4b296`, [Math.PI / 2, 0, 0], 26);
      b.pole([x, y + 0.42, z], [x, y + 0.46, z], 1.8, 1.8, `#69b8cf`, 22);
      a.pole([x, y + 0.4, z], [x, y + 1.3, z], 0.3, 0.16, `#b8a686`, 10);
      a.oval([x, y + 1.36, z], [0.75, 0.14, 0.75], `#7fae52`, void 0, 14);
      b.oval([x, y + 1.62, z], [0.3, 0.28, 0.3], `#bff0ff`, void 0, 12);
      solido(x, z, 2.05, 0.6);
      for (let i = 0; i < 6; i++) {
        const t = i * 1.047 + 0.5,
          X = x + Math.cos(t) * 4.4,
          Z = z + Math.sin(t) * 4.4;
        if (paso(X, Z, 1.6)) continue;
        // taburete de bellota
        (a.oval([X, Y(X, Z) + 0.22, Z], [0.3, 0.3, 0.3], `#b9803f`, void 0, 12), a.pole([X, Y(X, Z) + 0.3, Z], [X, Y(X, Z) + 0.44, Z], 0.34, 0.31, `#7d5a34`, 12));
        asientos.push([X, Y(X, Z) + 0.44, Z, Math.atan2(x - X, z - Z)]);
      }
      // puestos con toldo de hoja
      for (const t of [0.95, 2.35, 4.1]) {
        const X = x + Math.cos(t) * 7.1,
          Z = z + Math.sin(t) * 7.1;
        if (paso(X, Z, 2.4)) continue;
        const Q = Y(X, Z),
          w = Math.atan2(x - X, z - Z);
        a.place([X, Q, Z], [0, w, 0]);
        b.place([X, Q, Z], [0, w, 0]);
        a.box([0, 0.45, 0.3], [2, 0.9, 0.6], `#94683f`).box([0, 0.93, 0.32], [2.16, 0.07, 0.74], `#c29462`);
        for (const e of [-1, 1]) a.pole([e * 0.95, 0, -0.3], [e * 0.95, 2.2, -0.3], 0.05, 0.05, `#7a5533`, 6).pole([e * 0.95, 0.9, 0.55], [e * 0.95, 1.95, 0.7], 0.035, 0.035, `#7a5533`, 6);
        a.effects(0.03).oval([0, 2.18, 0.15], [1.5, 0.1, 0.85], t < 2 ? `#e0b04a` : t < 3 ? `#c8553d` : `#6fae56`, [0.16, 0, 0], 16).effects();
        for (let i = 0; i < 9; i++) a.oval([-0.8 + (i % 5) * 0.4, 1.02 + (i > 4 ? 0.12 : 0), 0.22 + (i > 4 ? 0.12 : 0) + (i % 2) * 0.12], [0.11, 0.1, 0.11], [`#d8343a`, `#e8b23a`, `#7fae3a`, `#8a5fb0`][(i + Math.round(t)) % 4], void 0, 7);
        a.place([0, 0, 0]);
        b.place([0, 0, 0]);
        solido(X, Z, 1.25, 2.7);
      }
    });
    // --- xardín das setas: hileras cultivadas y setas gigantes
    zona(S.setas.x, S.setas.z, 13, (a, b) => {
      const s = S.setas;
      for (let i = 0; i < 9; i++) {
        const q = libre(s, 0.45, 0.85, 2.6);
        if (!q) continue;
        const k = 2.6 + rnd() * 3.4;
        seta(a, b, q[0], Y(...q), q[1], k, NEON[i % 5], (rnd() - 0.5) * 0.8);
        solido(q[0], q[1], 0.12 * k, 0.75 * k, { crown: 0.4 * k, canopy: 0.55 * k });
      }
      for (let f = -2; f <= 2; f++)
        for (let i = -4; i <= 4; i++) {
          const x = s.x + i * 0.85,
            z = s.z + f * 1.5 + 0.6;
          if (Math.hypot(x - s.x, z - s.z) > 5.4 || paso(x, z, 1.2)) continue;
          a.oval([x, Y(x, z) + 0.02, z], [0.5, 0.14, 0.4], `#5f3a26`, void 0, 8);
          seta(a, b, x + (rnd() - 0.5) * 0.2, Y(x, z) + 0.1, z, 0.55 + rnd() * 0.35, NEON[(f + 7) % 5], (rnd() - 0.5) * 0.5);
        }
    });
    // --- ámbar: grandes gotas con bichitos dentro
    zona(S.ambar.x, S.ambar.z, 12, (a, b) => {
      const s = S.ambar;
      for (let i = 0; i < 26; i++) {
        const q = libre(s, 0.4, 0.95, 2.3);
        if (!q) continue;
        const k = 0.6 + rnd() * 1.6,
          y = Y(...q);
        a.oval([q[0], y + k * 0.62, q[1]], [k * 0.42, k * 0.78, k * 0.42], [`#ffb03e`, `#ffc866`, `#f58f2a`][i % 3], [(rnd() - 0.5) * 0.6, rnd() * 3, (rnd() - 0.5) * 0.6], 7);
        b.oval([q[0], y + 0.03, q[1]], [k * 0.6, 0.02, k * 0.6], `#ffcf7a`, void 0, 12);
        if (k > 1.1) {
          for (const e of [-0.12, 0.06, 0.22]) a.oval([q[0], y + k * 0.7 + e, q[1] + k * 0.43], [0.08, 0.08, 0.05], `#5a2f14`, void 0, 6);
          solido(q[0], q[1], k * 0.46, k * 1.55);
        }
      }
      // corazón de ámbar en el centro
      const y = Y(s.x, s.z);
      a.pole([s.x, y, s.z], [s.x, y + 0.7, s.z], 0.8, 0.55, `#8a6b4e`, 12);
      b.oval([s.x, y + 1.75, s.z], [0.8, 1.1, 0.8], `#ffbe52`, [0, 0.4, 0.12], 9);
      solido(s.x, s.z, 0.85, 2);
    });
    // --- regato: agua que cruza la sala, con puente de hoja y piedras
    zona(S.arroyo.x, S.arroyo.z, 15, (a, b) => {
      const s = S.arroyo,
        R = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        R.push([s.x - 11 + t * 22, s.z + 3.4 + Math.sin(t * 5) * 1.3]);
      }
      for (let i = 1; i < R.length; i++) {
        const [x0, z0] = R[i - 1],
          [x1, z1] = R[i],
          l = Math.hypot(x1 - x0, z1 - z0),
          nx = -(z1 - z0) / l,
          nz = (x1 - x0) / l,
          y = s.y + 0.09;
        for (const [w, c, h] of [[1.35, `#2f7fa0`, 0], [0.95, `#4aa3c4`, 0.02], [0.4, `#a9e4f2`, 0.04]]) b.panel([[x0 + nx * w, y + h, z0 + nz * w], [x1 + nx * w, y + h, z1 + nz * w], [x1 - nx * w, y + h, z1 - nz * w], [x0 - nx * w, y + h, z0 - nz * w]], c);
        for (const e of [-1, 1]) a.oval([x0 + nx * e * 1.5, s.y + 0.08, z0 + nz * e * 1.5], [0.32, 0.2, 0.28], i % 2 ? `#a39a8c` : `#857b70`, [0, i, 0], 8, 0.2);
      }
      // puentes de hoja donde cruza el camino
      for (const m of SEG) {
        for (let i = 0; i < R.length; i++) {
          const [t, d] = enSeg(m, ...R[i]);
          if (d > 0.9 || Math.hypot(R[i][0] - s.x, R[i][1] - s.z) > 10.5) continue;
          const w = Math.atan2(m.b[0] - m.a[0], m.b[1] - m.a[1]);
          a.oval([R[i][0], s.y + 0.16, R[i][1]], [1.15, 0.09, 2.5], `#7cb342`, [0, w, 0], 16).pole([R[i][0] - Math.sin(w) * 2.6, s.y + 0.27, R[i][1] - Math.cos(w) * 2.6], [R[i][0] + Math.sin(w) * 2.7, s.y + 0.27, R[i][1] + Math.cos(w) * 2.7], 0.05, 0.03, `#5d8f2e`, 6);
          break;
        }
      }
      // cascada en la pared y barquitos de cáscara de nuez
      for (let i = 0; i < 7; i++) b.pole([s.x - 10.4 + (i % 3) * 0.12, s.y + 0.1, s.z + 2.6 + i * 0.22], [s.x - 10.9, s.y + 4.6, s.z + 2.7 + i * 0.2], 0.09, 0.07, i % 2 ? `#8fd4e8` : `#c9f2fb`, 5);
      for (const i of [4, 9]) (a.oval([R[i][0], s.y + 0.2, R[i][1]], [0.42, 0.2, 0.3], `#9a6b3f`, void 0, 12), a.pole([R[i][0], s.y + 0.2, R[i][1]], [R[i][0], s.y + 1, R[i][1]], 0.02, 0.02, `#d8c49a`, 4), a.panel([[R[i][0], s.y + 0.95, R[i][1]], [R[i][0], s.y + 0.4, R[i][1]], [R[i][0] + 0.45, s.y + 0.5, R[i][1]]], `#f2ead6`));
      for (let i = 0; i < 12; i++) {
        const q = libre(s, 0.5, 0.92, 2);
        q && Math.abs(q[1] - s.z - 3.4) > 2.4 && seta(a, b, q[0], Y(...q), q[1], 0.7 + rnd() * 1.4, NEON[(i * 2) % 5], rnd() - 0.5);
      }
    });
    // --- graneiro: montañas de semillas, sacos y estantes
    zona(S.graneiro.x, S.graneiro.z, 12, (a, b) => {
      const s = S.graneiro;
      const monte = (x, z, R, H, cols) => {
        for (let i = 0; i < R * 60; i++) {
          const r = R * Math.sqrt(rnd()),
            t = rnd() * 6.28;
          a.oval([x + Math.cos(t) * r, Y(x, z) + (1 - r / R) * H + rnd() * 0.15, z + Math.sin(t) * r], [0.2, 0.13, 0.32], cols[i % cols.length], [rnd(), rnd() * 6, rnd()], 6);
        }
        a.pole([x, Y(x, z) - 0.1, z], [x, Y(x, z) + H * 0.9, z], R * 0.92, 0.2, cols[0], 14);
        solido(x, z, R * 0.9, H);
      };
      const huecos = [];
      for (let t = 0; t < 6.2 && huecos.length < 4; t += 0.35) {
        const x = s.x + Math.cos(t) * 5.6,
          z = s.z + Math.sin(t) * 5.6;
        !paso(x, z, 3.6) && huecos.every(([a2, b2]) => Math.hypot(a2 - x, b2 - z) > 4) && huecos.push([x, z]);
      }
      const C2 = [[`#e8c37a`, `#d9ad5c`, `#f2deb0`], [`#9b5a34`, `#b8743f`, `#7d4628`], [`#d8d2b0`, `#8fae5a`, `#b7c97a`], [`#e8b23a`, `#f0c85a`, `#d0902a`]];
      huecos.forEach(([x, z], i) => monte(x, z, 1.7, 1.7, C2[i % 4]));
      const y = Y(s.x, s.z);
      for (let i = 0; i < 5; i++) {
        const t = i * 1.25,
          x = s.x + Math.cos(t) * 1.3,
          z = s.z + Math.sin(t) * 1.3;
        (a.oval([x, y + 0.42, z], [0.42, 0.5, 0.36], i % 2 ? `#cbb58a` : `#b99f72`, [0, t, 0], 12), a.pole([x, y + 0.86, z], [x, y + 1.05, z], 0.1, 0.17, `#b99f72`, 8), a.ring([x, y + 0.87, z], 0.11, 0.025, `#8a4a34`, [Math.PI / 2, 0, 0], 10));
      }
      solido(s.x, s.z, 1.6, 1);
    });
    // --- recuerdos: estanque de luz y nueve recuerdos alrededor
    zona(S.recuerdos.x, S.recuerdos.z, 14, (a, b) => {
      const { x, z, y } = S.recuerdos;
      for (const [r, c, h] of [[2.1, `#5fa8e0`, 0.05], [1.5, `#8fd0ff`, 0.07], [0.7, `#e6f8ff`, 0.09]]) b.pole([x, y + h - 0.03, z], [x, y + h, z], r, r, c, 28);
      for (let i = 0; i < 18; i++) {
        const t = (i / 18) * 6.283;
        a.oval([x + Math.cos(t) * 2.3, y + 0.14, z + Math.sin(t) * 2.3], [0.3, 0.2, 0.24], i % 2 ? `#d6c4a4` : `#b9a588`, [0, t, 0], 8, 0.2);
      }
      solido(x, z, 2.45, 0.3);
      for (let i = 0; i < 40; i++) {
        const q = libre(S.recuerdos, 0.25, 0.9, 1.7);
        if (!q) continue;
        const Q = Y(...q);
        (a.effects(0.1).pole([q[0], Q, q[1]], [q[0], Q + 0.3, q[1]], 0.014, 0.012, `#5f8a45`, 4).effects(), b.oval([q[0], Q + 0.34, q[1]], [0.07, 0.05, 0.07], [`#fff0c4`, `#ffd1e2`, `#cfe6ff`][i % 3], void 0, 6));
      }
      // estrellas de luciérnaga en la bóveda
      for (let i = 0; i < 60; i++) {
        const t = rnd() * 6.283,
          r = Math.sqrt(rnd()) * 8;
        b.oval([x + Math.cos(t) * r, y + 8.6 * Math.sqrt(Math.max(0.08, 1 - (r / 10.6) ** 2)), z + Math.sin(t) * r], [0.05, 0.05, 0.05], i % 4 ? `#fff3c9` : `#a8e2ff`, void 0, 5);
      }
    });
    {
      const { x, z } = S.recuerdos;
      let n = 0;
      for (let i = 0; i < 12 && n < 8; i++) {
        const t = (i / 12) * 6.283 + 0.26,
          X = x + Math.cos(t) * 6,
          Z = z + Math.sin(t) * 6;
        if (paso(X, Z, 1.9)) continue;
        recuerdo(n++, X, Z, x, z, Y(X, Z));
      }
    }
    // --- criadeiro: cunas de hoja con larvas y huevos
    zona(S.criadeiro.x, S.criadeiro.z, 12, (a, b) => {
      const s = S.criadeiro;
      for (let i = 0; i < 11; i++) {
        const t = i * 0.571,
          x = s.x + Math.cos(t) * 6.1,
          z = s.z + Math.sin(t) * 6.1;
        if (paso(x, z, 3.1)) continue;
        const y = Y(x, z),
          w = Math.atan2(s.x - x, s.z - z);
        a.place([x, y, z], [0, w, 0]);
        a.oval([0, 0.3, 0], [0.62, 0.3, 0.92], [`#8fc063`, `#f2b8c6`, `#a9cfe8`][i % 3], void 0, 14).oval([0, 0.43, 0], [0.52, 0.22, 0.8], `#fbf4e4`, void 0, 12);
        // larva gordita dormida, arropada
        for (let k = 0; k < 5; k++) a.oval([0, 0.6 - Math.abs(k - 1.5) * 0.02, -0.42 + k * 0.2], [0.24 - Math.abs(k - 2) * 0.025, 0.2, 0.16], k % 2 ? `#f6e7cf` : `#fdf3e0`, void 0, 10);
        a.oval([0, 0.66, 0.56], [0.23, 0.22, 0.2], `#fdf3e0`, void 0, 12);
        for (const e of [-1, 1]) (a.line([[e * 0.14, 0.7, 0.72], [e * 0.09, 0.675, 0.745], [e * 0.04, 0.7, 0.745]], 0.012, `#4a3226`, 1, 4), a.oval([e * 0.15, 0.61, 0.71], [0.04, 0.025, 0.02], `#f0a090`, void 0, 5));
        a.oval([0, 0.58, -0.2], [0.42, 0.2, 0.5], [`#e8c07a`, `#c98aa0`, `#7fae8c`][i % 3], void 0, 12);
        a.place([0, 0, 0]);
        solido(x, z, 0.8, 0.8);
      }
      for (let i = 0; i < 26; i++) {
        const t = rnd() * 6.283,
          r = Math.sqrt(rnd()) * 1.5;
        b.oval([s.x + Math.cos(t) * r, Y(s.x, s.z) + 0.24 + (1.5 - r) * 0.36, s.z + Math.sin(t) * r], [0.2, 0.27, 0.2], i % 3 ? `#fdf0d2` : `#ffe3ae`, [rnd() * 0.5, 0, rnd() * 0.5], 10);
      }
      a.pole([s.x, Y(s.x, s.z), s.z], [s.x, Y(s.x, s.z) + 0.22, s.z], 1.95, 1.8, `#7aa84e`, 20);
      solido(s.x, s.z, 1.8, 0.9);
    });
    // --- cuartel: estandartes, escudos de bellota y lanzas
    zona(S.cuartel.x, S.cuartel.z, 11, (a) => {
      const s = S.cuartel;
      for (let i = 0; i < 12; i++) {
        const t = i * 0.5236,
          x = s.x + Math.cos(t) * 7.2,
          z = s.z + Math.sin(t) * 7.2;
        if (paso(x, z, 2.2)) continue;
        const y = Y(x, z);
        a.place([x, y, z], [0, Math.atan2(s.x - x, s.z - z), 0]);
        if (i % 2) {
          a.pole([0, 0, 0], [0, 3.1, 0], 0.05, 0.04, `#7a5533`, 6).effects(0.05).box([0, 2.3, 0.03], [0.95, 1.3, 0.03], i % 4 === 1 ? `#a8322f` : `#2f5f7a`).effects();
          a.oval([0, 2.4, 0.06], [0.2, 0.24, 0.02], `#f0c85a`, void 0, 12).box([0, 2.96, 0.02], [1.1, 0.07, 0.07], `#d8a63a`);
        } else {
          for (const e of [-0.4, 0, 0.4]) a.pole([e, 0, 0.1], [e * 0.8, 2.3, -0.2], 0.03, 0.025, `#a97e52`, 5).pole([e * 0.8, 2.3, -0.2], [e * 0.78, 2.6, -0.24], 0.06, 0.004, `#d6d9dc`, 5);
          a.oval([0, 0.62, 0.34], [0.5, 0.55, 0.12], `#8a6a3c`, [-0.2, 0, 0], 14).oval([0, 0.62, 0.45], [0.14, 0.15, 0.06], `#e0b04a`, void 0, 8);
        }
        a.place([0, 0, 0]);
        solido(x, z, 0.62, 3.2);
      }
    });
    // --- gran galería: arcos dorados y alfombra hasta el trono
    {
      const t = TUB[10].p;
      zona(-2, -162, 24, (a, b) => {
        let ant = null;
        for (let i = 1; i < t.length; i++) {
          const [A, B] = [t[i - 1], t[i]],
            L = Math.hypot(B[0] - A[0], B[1] - A[1]),
            n = Math.round(L / 1.1);
          for (let k = 0; k <= n; k++) {
            const f = k / n,
              x = mezcla(A[0], B[0], f),
              z = mezcla(A[1], B[1], f),
              ux = (B[0] - A[0]) / L,
              uz = (B[1] - A[1]) / L,
              y = Y(x, z) + 0.05;
            if (Math.hypot(x - S.reina.x, z - S.reina.z) < 6.6) break;
            const q = [x - uz * 1.1, z + ux * 1.1, x + uz * 1.1, z - ux * 1.1, y];
            ant && (a.panel([[ant[0], ant[4], ant[1]], [q[0], y, q[1]], [q[2], y, q[3]], [ant[2], ant[4], ant[3]]], `#a8322f`), [0, 2].forEach((e) => b.pole([ant[e], ant[4] + 0.02, ant[e + 1]], [q[e], y + 0.02, q[e + 1]], 0.045, 0.045, `#e8b84a`, 4)));
            ant = q;
          }
          // arcos
          for (let k = 0; k < Math.round(L / 7.5); k++) {
            const f = (k + 0.5) / Math.round(L / 7.5),
              x = mezcla(A[0], B[0], f),
              z = mezcla(A[1], B[1], f);
            if (Math.hypot(x - S.reina.x, z - S.reina.z) < 16) continue;
            const ux = (B[0] - A[0]) / L,
              uz = (B[1] - A[1]) / L,
              y = Y(x, z),
              arco = [];
            for (let j = 0; j <= 12; j++) {
              const g = (j / 12) * Math.PI;
              arco.push([x - uz * Math.cos(g) * 2.9, y + Math.max(0, Math.sin(g)) * 4.6, z + ux * Math.cos(g) * 2.9]);
            }
            a.line(arco, 0.17, `#d9a441`, 1, 8);
            for (const e of [0, 12]) (a.pole([arco[e][0], y - 0.1, arco[e][2]], [arco[e][0], y + 0.45, arco[e][2]], 0.34, 0.24, `#f0d9a8`, 10), solido(arco[e][0], arco[e][2], 0.25, 2));
            b.oval([x, y + 4.75, z], [0.24, 0.34, 0.24], `#ffdf94`, void 0, 8);
          }
        }
      });
    }
    // --- el trono
    const R0 = S.reina;
    zona(R0.x, R0.z, 22, (a, b) => {
      const { x, z, y } = R0;
      // estrado de pétalos en tres peldaños
      for (const [r, h, c] of [[6.2, 0.18, `#c9786a`], [5.4, 0.36, `#e09a86`], [4.7, 0.55, `#f2c2a8`]]) a.pole([x + 3, y - 0.05, z - 2], [x + 3, y + h, z - 2], r, r - 0.12, c, 34);
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * 6.283;
        a.effects(0.03).oval([x + 3 + Math.cos(t) * 6.1, y + 0.32, z - 2 + Math.sin(t) * 6.1], [1.25, 0.16, 0.72], i % 2 ? `#f2a0b4` : `#f7c1cc`, [0, -t, 0.32], 14).effects();
      }
      // columnas con capitel de flor y guirnaldas de luz
      const col = [];
      for (let i = 0; i < 10; i++) {
        const t = (i / 10) * 6.283 + 0.2,
          X = x + Math.cos(t) * 13.2,
          Z = z + Math.sin(t) * 13.2;
        if (paso(X, Z, 3.4)) {
          col.push(null);
          continue;
        }
        const Q = Y(X, Z);
        a.pole([X, Q - 0.2, Z], [X, Q + 0.5, Z], 0.85, 0.62, `#f0d9a8`, 14).pole([X, Q + 0.4, Z], [X, Q + 7.2, Z], 0.46, 0.4, `#dba95a`, 14);
        for (let k = 0; k < 4; k++) a.ring([X, Q + 1.5 + k * 1.6, Z], 0.45, 0.07, `#fbe6b4`, [Math.PI / 2, 0, 0], 16);
        for (let k = 0; k < 7; k++) a.oval([X + Math.cos(k * 0.9) * 0.55, Q + 7.4, Z + Math.sin(k * 0.9) * 0.55], [0.42, 0.24, 0.24], `#f2a0b4`, [0, -k * 0.9, 0.5], 8);
        b.oval([X, Q + 7.7, Z], [0.42, 0.42, 0.42], `#ffe39c`, void 0, 10);
        solido(X, Z, 0.75, 6);
        col.push([X, Q + 7.2, Z]);
      }
      for (let i = 0; i < 10; i++) {
        const p0 = col[i],
          p1 = col[(i + 1) % 10];
        if (!p0 || !p1) continue;
        let q = p0;
        for (let k = 1; k <= 12; k++) {
          const f = k / 12,
            n = [mezcla(p0[0], p1[0], f), mezcla(p0[1], p1[1], f) - Math.sin(f * Math.PI) * 1.5, mezcla(p0[2], p1[2], f)];
          (a.pole(q, n, 0.025, 0.025, `#7a9a4a`, 4), b.oval([n[0], n[1] - 0.14, n[2]], [0.1, 0.14, 0.1], [`#ffe08a`, `#ff9fc4`, `#9fe4ff`][k % 3], void 0, 6), (q = n));
        }
      }
      // ofrendas al pie: frutas, miel y tesoros
      for (let i = 0; i < 26; i++) {
        const t = 1.2 + (i / 26) * 3.4 + rnd() * 0.1,
          r = 7.4 + rnd() * 1.6,
          X = x + 3 + Math.cos(t + 1.4) * r,
          Z = z - 2 + Math.sin(t + 1.4) * r;
        if (paso(X, Z, 2.2)) continue;
        const Q = Y(X, Z),
          k = i % 5;
        if (k === 0) a.oval([X, Q + 0.42, Z], [0.45, 0.42, 0.45], `#d8343a`, void 0, 14).pole([X, Q + 0.8, Z], [X + 0.05, Q + 1.05, Z], 0.03, 0.02, `#5a3a24`, 5);
        else if (k === 1) for (let j = 0; j < 9; j++) a.oval([X + Math.cos(j * 2.4) * 0.22, Q + 0.2 + j * 0.055, Z + Math.sin(j * 2.4) * 0.22], [0.15, 0.15, 0.15], `#7a4fa0`, void 0, 8);
        else if (k === 2) (a.pole([X, Q, Z], [X, Q + 0.7, Z], 0.3, 0.34, `#c98a4a`, 12), b.pole([X, Q + 0.68, Z], [X, Q + 0.72, Z], 0.3, 0.3, `#ffc23e`, 12));
        else if (k === 3) for (let j = 0; j < 12; j++) b.oval([X + (rnd() - 0.5) * 0.8, Q + 0.08 + rnd() * 0.2, Z + (rnd() - 0.5) * 0.8], [0.13, 0.05, 0.13], `#ffcf52`, [rnd(), 0, rnd()], 8);
        else a.oval([X, Q + 0.3, Z], [0.36, 0.3, 0.36], `#f0a03a`, void 0, 12);
      }
      // lámpara de cristal en lo alto
      const L = y + 12.6;
      a.pole([x + 1, L + 3.4, z - 1], [x + 1, L, z - 1], 0.05, 0.05, `#d8a63a`, 6);
      for (const [r, h] of [[2.6, 0], [1.7, 0.7], [0.8, 1.3]]) {
        a.ring([x + 1, L + h - 0.4, z - 1], r, 0.07, `#e8b84a`, [Math.PI / 2, 0, 0], 30);
        for (let k = 0; k < r * 7; k++) {
          const t = (k / (r * 7)) * 6.283;
          b.oval([x + 1 + Math.cos(t) * r, L + h - 0.72, z - 1 + Math.sin(t) * r], [0.09, 0.26, 0.09], k % 2 ? `#fff0c0` : `#bfe9ff`, void 0, 5);
        }
      }
    });
    solido(R0.x + 3, R0.z - 2, 4.6, 5);
    // la salida rápida: un tubo de raíces que sube desde el trono
    const SUBE = { x: R0.x + 13.6, z: R0.z + 5.2 };
    zona(SUBE.x, SUBE.z, 6, (a, b) => {
      const y = Y(SUBE.x, SUBE.z);
      for (let i = 0; i < 9; i++) {
        const t = i * 0.698,
          f = (h, r) => [SUBE.x + Math.cos(t + h * 0.35) * r, y + h, SUBE.z + Math.sin(t + h * 0.35) * r];
        a.line([f(-0.2, 1.7), f(1.6, 1.25), f(4, 1.1), f(7.5, 1.3), f(11, 1.9)], 0.17, i % 2 ? `#8a6540` : `#a67d52`, 0.8, 6);
      }
      b.pole([SUBE.x, y + 0.03, SUBE.z], [SUBE.x, y + 0.06, SUBE.z], 0.95, 0.95, `#fff0c0`, 20);
    });

    // --- la reina
    const reina = new T.Group();
    {
      const T1 = `#7a2f2a`,
        T2 = `#f0b85a`,
        fijo = new Shape(),
        pan = new Shape(),
        cab = new Shape(),
        oro = new Shape();
      // tórax grande con collar, capa y brazos cruzados
      fijo.oval([0, 2.1, 0.7], [1.0, 1.05, 0.95], T1, void 0, 20);
      fijo.effects(0.03).oval([0, 2.35, -0.05], [1.3, 1.25, 0.6], `#a8322f`, [0.25, 0, 0], 18).effects();
      for (let i = 0; i < 26; i++) {
        const t = (i / 26) * 6.283;
        fijo.oval([Math.cos(t) * 0.86, 2.86 + Math.sin(t * 13) * 0.02 - Math.max(0, Math.sin(t)) * 0.25, 0.7 + Math.sin(t) * 0.8], [0.2, 0.18, 0.2], i % 4 ? `#fdf6ea` : `#2b2422`, void 0, 8);
      }
      for (let i = 0; i < 9; i++) fijo.oval([-0.52 + i * 0.13, 2.38 - Math.sin((i / 8) * Math.PI) * 0.28, 1.56 + Math.sin((i / 8) * Math.PI) * 0.08], [0.075, 0.075, 0.075], `#fff8ec`, void 0, 8);
      fijo.oval([0, 2.0, 1.7], [0.13, 0.16, 0.07], `#58c4d8`, void 0, 8);
      for (const e of [-1, 1]) {
        // bracitos sobre la barriga y patas recogidas
        fijo.line([[e * 0.85, 2.3, 1.05], [e * 1.25, 1.75, 1.6], [e * 0.45, 1.6, 1.95]], 0.15, T1, 0.7, 8).oval([e * 0.42, 1.6, 1.97], [0.13, 0.12, 0.13], T2, void 0, 8);
        for (const [z, l] of [[0.5, 1.75], [-0.2, 1.95]]) fijo.line([[e * 0.8, 1.7, z], [e * l, 1.5, z + 0.35], [e * (l + 0.25), 0.62, z + 0.75]], 0.15, T1, 0.6, 8).oval([e * (l + 0.27), 0.6, z + 0.82], [0.2, 0.1, 0.28], T2, void 0, 8);
        // alitas de encaje
        fijo.effects(0.06).oval([e * 1.5, 3.1, -0.75], [0.95, 0.04, 0.42], `#d8eef2`, [0.5, e * 0.5, e * 0.55], 14).effects();
      }
      // barriga enorme: anillos de color y piel tensa entre ellos
      const G = [0, 1.9, -2.5];
      pan.oval([0, 0, 0], [2.35, 1.95, 2.95], `#e9c089`, void 0, 30);
      for (const [q, w] of [[-0.78, 0.3], [-0.42, 0.42], [0, 0.48], [0.42, 0.42], [0.78, 0.3]]) {
        const r = Math.sqrt(1 - q * q) * 1.012;
        for (let i = 0; i < 5; i++) {
          const z = q * 2.95 + ((i - 2) / 5) * w,
            k = Math.sqrt(Math.max(0, 1 - (z / 2.95) ** 2)) * 1.015;
          pan.place([0, 0, z]).skirt([[0, 2.35 * k, 1.95 * k], [0.001, 2.35 * k, 1.95 * k]], T1);
        }
      }
      // cabeza con corona, pestañas y colorete
      cabeza(cab, T1, T2, [0, 0, 0], 3.9);
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) cab.line([[e * (0.33 + i * 0.13), 0.6 - i * 0.03, 0.86 - i * 0.07], [e * (0.36 + i * 0.19), 0.79 - i * 0.05, 1.02 - i * 0.08]], 0.03, `#17110f`, 0.4, 4);
      cab.oval([0, -0.4, 0.95], [0.17, 0.09, 0.05], `#d8425a`, void 0, 10);
      oro.pole([0, 0.78, -0.12], [0, 1.08, -0.16], 0.62, 0.68, `#ffcb4a`, 18);
      for (let i = 0; i < 8; i++) {
        const t = (i / 8) * 6.283;
        (oro.pole([Math.cos(t) * 0.64, 1.05, -0.16 + Math.sin(t) * 0.64], [Math.cos(t) * 0.76, 1.55, -0.18 + Math.sin(t) * 0.76], 0.13, 0.02, `#ffcb4a`, 6), oro.oval([Math.cos(t) * 0.77, 1.58, -0.18 + Math.sin(t) * 0.77], [0.085, 0.085, 0.085], [`#ff6f8a`, `#7fe3ff`, `#fff6da`][i % 3], void 0, 8), oro.oval([Math.cos(t + 0.39) * 0.67, 0.93, -0.14 + Math.sin(t + 0.39) * 0.67], [0.075, 0.09, 0.075], i % 2 ? `#58d0a0` : `#ff6f8a`, void 0, 8));
      }
      const m1 = fijo.build(u.lit, !1),
        m2 = pan.build(u.lit, !1),
        gc = new T.Group();
      (m2.position.set(...G), gc.add(cab.build(u.lit, !1), oro.build(u.glow, !1, !1)), gc.position.set(0, 3.85, 1.15));
      // cojín
      const co = new Shape();
      (co.oval([0, 0.25, -1.6], [2.9, 0.42, 3.6], `#7a3a6a`, void 0, 26), co.ring([0, 0.25, -1.6], 1, 0.001, `#7a3a6a`), co.oval([0, 0.62, 0.9], [1.5, 0.3, 1.2], `#8f4a7c`, void 0, 18));
      reina.add(m1, m2, gc, co.build(u.lit, !1));
      reina.name = `A raíña`;
      reina.position.set(R0.x + 3, R0.y + 0.55, R0.z - 2);
      const mira0 = Math.atan2(6 - R0.x - 3, -161 - R0.z + 2);
      reina.rotation.y = mira0;
      root.add(reina);
      cerca.push([reina, R0.x, R0.z, 26]);
      let giro = 0;
      tareas.push((t, dt, q) => {
        const r = Math.sin(t * 1.15);
        (m2.scale.set(1 + r * 0.022, 1 + r * 0.03, 1 + r * 0.012), (m1.position.y = r * 0.03), (gc.position.y = 3.85 + r * 0.05));
        // sigue con la cabeza a quien entra
        let g = Math.atan2(q.x - reina.position.x, q.z - reina.position.z) - reina.rotation.y;
        g = Math.atan2(Math.sin(g), Math.cos(g));
        const quiere = Math.hypot(q.x - reina.position.x, q.z - reina.position.z) < 24 ? Math.max(-0.85, Math.min(0.85, g)) : 0;
        giro += (quiere - giro) * Math.min(1, dt * 2.2);
        gc.rotation.set(0.04 * Math.sin(t * 0.7) + (reina.habla > t ? 0.06 * Math.sin(t * 11) : 0), giro, 0.05 * Math.sin(t * 0.9));
      });
    }

    // --- hormigas que van y vienen
    const obreras = [];
    const malla = (fn, n, mat = u.lit) => {
      const s = new Shape();
      fn(s);
      const m = new T.InstancedMesh(s.build(mat, !1).geometry, mat, n);
      ((m.frustumCulled = !1), (m.castShadow = !1), (m.receiveShadow = !0), root.add(m));
      return m;
    };
    const TONOS = [[`#6a3324`, `#e09a5a`], [`#3a2622`, `#c98a62`], [`#8a4a22`, `#f2c07a`]];
    const POR = 22,
      grupos = TONOS.map(([a, b]) => ({ c: malla((s) => cuerpo(s, a, b), POR), p: [0, 1].map((k) => malla((s) => patas(s, a, k), POR)) }));
    // lo que llevan a la espalda
    const carga = [
      malla((s) => (s.effects(0.04), s.oval([0, 1.02, -0.25], [0.5, 0.035, 0.34], `#7cb342`, [0.12, 0, 0.1], 14), s.pole([0, 0.76, -0.12], [0, 1.02, -0.3], 0.02, 0.015, `#5d8f2e`, 4)), 24),
      malla((s) => s.oval([0, 1.0, -0.2], [0.19, 0.17, 0.27], `#e8c37a`, void 0, 10), 24),
      malla((s) => (s.oval([0, 1.04, -0.2], [0.22, 0.22, 0.22], `#c8553d`, void 0, 12), s.pole([0, 1.2, -0.2], [0.03, 1.34, -0.2], 0.015, 0.01, `#5a3a24`, 4)), 24),
    ];
    const largo = TUB.map((t) => {
      const L = [0];
      for (let i = 1; i < t.p.length; i++) L.push(L[i - 1] + Math.hypot(t.p[i][0] - t.p[i - 1][0], t.p[i][1] - t.p[i - 1][1]));
      return L;
    });
    const punto = (k, d, o) => {
      const t = TUB[k].p,
        L = largo[k];
      let i = 1;
      while (i < L.length - 1 && L[i] < d) i++;
      const f = Math.max(0, Math.min(1, (d - L[i - 1]) / (L[i] - L[i - 1]))),
        l = L[i] - L[i - 1],
        ux = (t[i][0] - t[i - 1][0]) / l,
        uz = (t[i][1] - t[i - 1][1]) / l;
      return [mezcla(t[i - 1][0], t[i][0], f) + uz * o, mezcla(t[i - 1][1], t[i][1], f) - ux * o];
    };
    for (let i = 0; i < POR * 3; i++) {
      const k = i % TUB.length;
      obreras.push({ k, g: i % 3, n: Math.floor(i / 3), d: rnd() * largo[k].at(-1), s: rnd() < 0.5 ? 1 : -1, v: 0.9 + rnd() * 0.7, e: 0.8 + rnd() * 0.35, f: rnd() * 9, c: i % 4, x: 0, z: 0, a: 0, listo: !1 });
    }
    // soldados quietos en el cuartel y a los lados del trono, y niñeras en el criadeiro
    const quietas = [];
    for (const [x, z, a, k] of [[-14.2, -128.8, 0.9, 1.5], [-7.2, -121.6, -2.3, 1.5], [-6.4, -130.2, -0.8, 1.5]]) quietas.push({ x, z, a, k, tipo: 0 });
    for (const b of [-1, 1]) {
      const w = reina.rotation.y;
      for (const d of [6.8, 9.6]) quietas.push({ x: reina.position.x + Math.sin(w) * d + Math.cos(w) * b * 3.4, z: reina.position.z + Math.cos(w) * d - Math.sin(w) * b * 3.4, a: w - (b * Math.PI) / 2, k: 1.55, tipo: 0 });
    }
    for (const t of [0.6, 2.4, 4.4]) quietas.push({ x: S.criadeiro.x + Math.cos(t) * 3.9, z: S.criadeiro.z + Math.sin(t) * 3.9, a: Math.PI / 2 - t, k: 1.1, tipo: 1 });
    for (const [b, d] of [[-1, -1.2], [1, -1.6]]) quietas.push({ x: reina.position.x + Math.cos(reina.rotation.y) * b * 3.9 + Math.sin(reina.rotation.y) * d, z: reina.position.z - Math.sin(reina.rotation.y) * b * 3.9 + Math.cos(reina.rotation.y) * d, a: Math.atan2(-b * Math.cos(reina.rotation.y), b * Math.sin(reina.rotation.y)), k: 1.15, tipo: 2, y: 0.5 });
    for (const q of quietas) {
      const s = new Shape(),
        [a, b] = q.tipo === 0 ? [`#4a2320`, `#d8a63a`] : q.tipo === 1 ? [`#a8653a`, `#f6d8a4`] : [`#6a3324`, `#f2c07a`];
      (cuerpo(s, a, b, { casco: q.tipo === 0 }), patas(s, a, 0), patas(s, a, 1));
      if (q.tipo === 0) s.pole([0.42, 0, 0.42], [0.42, 1.5, 0.42], 0.022, 0.02, `#a97e52`, 5).pole([0.42, 1.5, 0.42], [0.42, 1.74, 0.42], 0.05, 0.004, `#e2e5e8`, 5);
      if (q.tipo === 1) s.oval([0, 0.95, 0.5], [0.1, 0.02, 0.1], `#fffdf6`, void 0, 8).oval([0, 0.92, 0.45], [0.23, 0.05, 0.2], `#fffdf6`, void 0, 10);
      if (q.tipo === 2) s.pole([0.2, 0.5, 0.5], [0.35, 1.5, 0.75], 0.02, 0.018, `#5d8f2e`, 5).effects(0.16).oval([0.42, 1.85, 0.9], [0.34, 0.5, 0.04], `#8fc063`, [0.3, 0, -0.2], 12).effects();
      const m = s.build(u.lit, !1);
      (m.scale.setScalar(q.k), m.position.set(q.x, Y(q.x, q.z) + (q.y ?? 0), q.z), (m.rotation.y = q.a), root.add(m), cerca.push([m, q.x, q.z, 2]), solido(q.x, q.z, 0.55 * q.k, 1.35 * q.k));
      const y0 = m.position.y,
        f = rnd() * 6;
      tareas.push((t) => m.visible && ((m.position.y = y0 + Math.abs(Math.sin(t * 1.4 + f)) * 0.03), (m.rotation.z = q.tipo === 2 ? Math.sin(t * 2.2 + f) * 0.05 : 0)));
    }

    // --- polvo dorado en el aire, alrededor de quien pasea
    // --- luces: cuatro que saltan a los sitios más cercanos
    const SITIOS = SALAS.map((s) => ({ x: s.x, z: s.z, y: s.y + Math.min(5, s.h * 0.55), c: { setas: 0x9fd0ff, ambar: 0xffb04a, arroyo: 0x9fe4ff, recuerdos: 0xbfdcff, criadeiro: 0xffd0b8, reina: 0xffd070 }[s.id] ?? 0xffc27a, i: s.id === `reina` ? 95 : 40, d: s.r * 3.2 }));
    SITIOS.push({ x: R0.x + 3, z: R0.z + 5, y: R0.y + 7, c: 0xffc0a0, i: 60, d: 30 });
    for (const t of TUB) for (let i = 1; i < t.p.length - 1; i++) SITIOS.push({ x: t.p[i][0], z: t.p[i][1], y: t.p[i][2] + 2.6, c: 0xffb765, i: 22, d: 17 });
    const luces = [0, 1, 2, 3].map(() => {
      const l = new T.PointLight(0xffc27a, 0, 30);
      return (root.add(l), (l.userData.s = null), l);
    });
    root.add(new T.HemisphereLight(0xd8d4ec, 0x6a5058, 0.85));

    const M = new T.Matrix4(),
      Q = new T.Quaternion(),
      P = new T.Vector3(),
      K = new T.Vector3(),
      EJE = new T.Vector3(0, 1, 0),
      Q2 = new T.Quaternion();
    let ant = null,
      tz = -1;
    const cero = M.clone().makeScale(0, 0, 0),
      m2 = M.clone();
    return {
      root,
      reina,
      fondo: 0x1c0f0c,
      sube: SUBE,
      asientos,
      tick(t) {
        const dt = ant == null ? 0.016 : Math.min(0.1, Math.max(0, t - ant));
        ant = t;
        const q = E?.player?.() ?? { x: 0, z: 0 };
        if (t - tz > 0.3 || tz < 0) {
          tz = t;
          for (const [m, x, z, r] of cerca) m.visible = Math.hypot(x - q.x, z - q.z) < 46 + r;
          const L = SITIOS.map((s) => [Math.hypot(s.x - q.x, s.z - q.z) - s.d * 0.3, s]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((e) => e[1]);
          for (const l of luces) L.includes(l.userData.s) || (l.userData.s = null);
          for (const s of L) {
            if (luces.some((l) => l.userData.s === s)) continue;
            const l = luces.find((e) => !e.userData.s);
            ((l.userData.s = s), l.position.set(s.x, s.y, s.z), l.color.setHex(s.c), (l.distance = s.d), (l.intensity = 0));
          }
        }
        for (const l of luces) l.userData.s && (l.intensity += (l.userData.s.i - l.intensity) * Math.min(1, dt * 2.5));
        for (const f of tareas) f(t, dt, q);
        const nc = [0, 0, 0];
        for (const o of obreras) {
          const L = largo[o.k].at(-1);
          o.d += o.s * o.v * dt;
          if (o.d < 3 || o.d > L - 3) ((o.d = Math.max(3, Math.min(L - 3, o.d))), (o.s = -o.s));
          // cada una por su derecha; si se cruza con el paseante se aparta
          let [x, z] = punto(o.k, o.d, o.s * 0.95);
          const dx = x - q.x,
            dz = z - q.z,
            d = Math.hypot(dx, dz);
          if (d > 48) {
            grupos[o.g].c.setMatrixAt(o.n, cero);
            for (const e of grupos[o.g].p) e.setMatrixAt(o.n, cero);
            continue;
          }
          if (d < 1.2) ((x += (dx / (d || 1)) * (1.2 - d)), (z += (dz / (d || 1)) * (1.2 - d)));
          const [ax, az] = punto(o.k, Math.max(0, Math.min(L, o.d + o.s * 0.6)), o.s * 0.95),
            [bx, bz] = punto(o.k, Math.max(0, Math.min(L, o.d - o.s * 0.6)), o.s * 0.95),
            quiere = Math.atan2(ax - bx, az - bz);
          o.a = o.listo ? o.a + Math.atan2(Math.sin(quiere - o.a), Math.cos(quiere - o.a)) * Math.min(1, dt * 5) : quiere;
          o.listo = !0;
          const paseo = t * o.v * 9 + o.f;
          Q.setFromAxisAngle(EJE, o.a);
          P.set(x, Y(x, z) + 0.02 + Math.abs(Math.sin(paseo)) * 0.025, z);
          K.setScalar(o.e);
          M.compose(P, Q, K);
          grupos[o.g].c.setMatrixAt(o.n, M);
          o.c < 3 && nc[o.c] < 24 && carga[o.c].setMatrixAt(nc[o.c]++, M);
          for (const e of [0, 1]) {
            Q2.setFromAxisAngle(EJE, o.a + Math.sin(paseo + e * Math.PI) * 0.24);
            grupos[o.g].p[e].setMatrixAt(o.n, m2.compose(P, Q2, K));
          }
        }
        carga.forEach((m, i) => ((m.count = nc[i]), (m.instanceMatrix.needsUpdate = !0)));
        for (const g of grupos) for (const m of [g.c, ...g.p]) m.instanceMatrix.needsUpdate = !0;
      },
    };
  }
  let asientos = [];
  return {
    SALAS,
    S,
    suelo,
    sdf,
    crear: (c) => ((asientos = []), crear(c)),
    ms: () => cueva?.ms,
    // lo que el juego consulta para andar y para la cámara
    piso: {
      H: 0,
      sdf: !0,
      at: (x, z) => suelo(x, z),
      level: () => 0,
      blocked: (x, z) => aire(x, suelo(x, z) + 1, z) > -0.62,
      solid: (x, y, z) => y < suelo(x, z) + 0.2 || aire(x, y, z) + (ruido(x * 0.45, y * 0.45, z * 0.45) - 0.5) * 0.9 > -0.3,
    },
  };
})();
