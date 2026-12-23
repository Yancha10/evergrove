// Presa de Belesar: geometría de la bóveda y retoque del terreno del cañón.
// ------------------------------------------------------------------------------
// Va en src/ext (y no en src/plugins) solo por el orden de carga: el juego lee el terreno de
// Belesar (src/ext/terreno-ribeira.js) al arrancar, antes de que se carguen los plugins, así que
// el retoque tiene que hacerse antes. Las mallas de la presa las dibuja src/plugins/presa-belesar.js
// con las funciones que este archivo deja en globalThis.__LV_PRESA. Ver allí la explicación.
// ------------------------------------------------------------------------------
(function () {
  const D = globalThis.__LV_RS;
  if (!D?.dam?.length || !D.data) return;
  const X0 = 3600,
    Z0 = 300,
    TOP = D.res + 3.2, // coronación (la carretera)
    RES = D.res, // nivel del embalse
    RIV = D.riv, // nivel del río al pie
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
    lerp = (a, b, t) => a + (b - a) * t;

  // ---------------------------------------------------------------- la bóveda en planta
  // La polilínea de la coronación (trazada en el satélite), suavizada para que el muro no salga
  // en facetas. Va del estribo norte (junto al aliviadero) al estribo sur (junto a la toma).
  const RAW = D.dam.map(([z, x]) => [X0 + x, Z0 + z]);
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t,
      t3 = t2 * t;
    return [0, 1].map((i) => 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
  };
  const ARC = [];
  for (let k = 0; k < RAW.length - 1; k++) {
    const p0 = RAW[Math.max(0, k - 1)],
      p1 = RAW[k],
      p2 = RAW[k + 1],
      p3 = RAW[Math.min(RAW.length - 1, k + 2)],
      n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 5));
    for (let j = 0; j < n; j++) ARC.push(cr(p0, p1, p2, p3, j / n));
  }
  ARC.push(RAW[RAW.length - 1]);
  const AL = [0];
  for (let k = 1; k < ARC.length; k++) AL.push(AL[k - 1] + Math.hypot(ARC[k][0] - ARC[k - 1][0], ARC[k][1] - ARC[k - 1][1]));
  const L = AL[AL.length - 1];
  // normal hacia aguas abajo (lejos del embalse, que queda al noroeste), como en ribeira-sacra.js
  const NRM = ARC.map((_, k) => {
    const a = ARC[Math.max(0, k - 1)],
      b = ARC[Math.min(ARC.length - 1, k + 1)],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 1;
    let nx = dz / l,
      nz = -dx / l;
    if (nx + nz < 0) ((nx = -nx), (nz = -nz));
    return [nx, nz];
  });
  // Punto y normal a una distancia «a» por la coronación (0 = estribo norte)
  function along(a) {
    a = clamp(a, 0, L);
    let k = 1;
    while (k < AL.length - 1 && AL[k] < a) k++;
    const t = (a - AL[k - 1]) / (AL[k] - AL[k - 1] || 1),
      n0 = NRM[k - 1],
      n1 = NRM[k],
      nx = lerp(n0[0], n1[0], t),
      nz = lerp(n0[1], n1[1], t),
      l = Math.hypot(nx, nz) || 1;
    return { x: lerp(ARC[k - 1][0], ARC[k][0], t), z: lerp(ARC[k - 1][1], ARC[k][1], t), nx: nx / l, nz: nz / l, tx: -nz / l, tz: nx / l };
  }
  // Lo más cercano de la coronación: distancia por la coronación (a, puede salirse de 0..L por
  // los extremos) y distancia con signo (s > 0 aguas abajo).
  function nearest(x, z) {
    let best = 1 / 0,
      ra = 0,
      rs = 0;
    for (let k = 0; k < ARC.length - 1; k++) {
      const [ax, az] = ARC[k],
        [bx, bz] = ARC[k + 1],
        dx = bx - ax,
        dz = bz - az,
        ll = dx * dx + dz * dz;
      let t = ((x - ax) * dx + (z - az) * dz) / ll;
      if (k > 0) t = Math.max(t, 0);
      if (k < ARC.length - 2) t = Math.min(t, 1);
      const qx = ax + dx * t,
        qz = az + dz * t,
        d = Math.hypot(x - qx, z - qz);
      if (d < best) {
        best = d;
        ra = AL[k] + t * Math.sqrt(ll);
        const nx = lerp(NRM[k][0], NRM[k + 1][0], clamp(t)),
          nz = lerp(NRM[k][1], NRM[k + 1][1], clamp(t));
        rs = (x - qx) * nx + (z - qz) * nz;
      }
    }
    return { a: ra, s: rs };
  }
  // Fondo del cañón bajo la presa: V algo abierta, con el cauce en el centro de la bóveda y los
  // estribos a la altura de la coronación.
  const CEN = L * 0.52,
    HALF = Math.max(CEN, L - CEN);
  const vee = (lat) => RIV - 2 + (TOP + 2 - (RIV - 2)) * Math.pow(clamp(Math.max(0, lat - 9) / (HALF - 9), 0, 1.6), 1.32);
  const found = (a) => vee(Math.abs(a - CEN));
  // espesor de la bóveda en la base (unos 37 m en el cauce, 6 m en los estribos)
  const thick = (a) => 4.6 + 0.27 * Math.max(0, TOP - found(a));
  // paramento de aguas abajo: distancia desde el eje de la coronación a la altura y
  const faceOff = (a, y) => {
    const f = found(a) - 14,
      t = clamp((TOP - y) / Math.max(1, TOP - f));
    return 4.6 + (thick(a) - 4.6) * Math.pow(t, 1.55);
  };
  const MID = along(CEN);
  // Eje del cañón aguas abajo: del pie de la presa al cauce del Miño (como en el satélite)
  const CL = [
    [MID.x, MID.z],
    [MID.x + MID.nx * 45, MID.z + MID.nz * 45],
    [5636, 1190],
    [5700, 1250],
    [5780, 1350],
    [5830, 1450],
  ];
  function onCL(x, z) {
    let best = 1 / 0,
      u = 0,
      acc = 0;
    for (let k = 0; k < CL.length - 1; k++) {
      const [ax, az] = CL[k],
        [bx, bz] = CL[k + 1],
        dx = bx - ax,
        dz = bz - az,
        ll = Math.hypot(dx, dz),
        t = clamp(((x - ax) * dx + (z - az) * dz) / (ll * ll)),
        d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < best) ((best = d), (u = acc + t * ll));
      acc += ll;
    }
    return { d: best, u };
  }
  // Rellano de la bajada a la aldea asolagada (plugin fondos-agua.js), a la altura de la coronación
  const LANDING = [5643, 1043.5];
  // Rápidas del aliviadero: del pie del paramento, bajo los vanos del estribo norte, ladera abajo
  // hasta el río. Aquí se abre su caja en el terreno; las dibuja el plugin.
  const SPA = 36,
    SPQ = along(SPA),
    CH0 = [SPQ.x + SPQ.nx * thick(SPA), found(SPA) + 2, SPQ.z + SPQ.nz * thick(SPA)],
    CH1 = [5673, RIV + 8, 1176];
  function onChute(x, z) {
    const dx = CH1[0] - CH0[0],
      dz = CH1[2] - CH0[2],
      ll = dx * dx + dz * dz,
      t = ((x - CH0[0]) * dx + (z - CH0[2]) * dz) / ll,
      tc = clamp(t);
    return { t, d: Math.hypot(x - CH0[0] - dx * tc, z - CH0[2] - dz * tc), y: lerp(CH0[1], CH1[1], tc) };
  }

  // ---------------------------------------------------------------- 1. el terreno
  // Se hace al cargar este archivo, antes de que el juego lea el terreno por primera vez.
  const cambiado = (function reshape() {
    const W = D.w,
      H = D.h,
      S = D.step;
    let bin;
    try {
      bin = atob(D.data);
    } catch {
      return !1;
    }
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const dv = new DataView(u8.buffer),
      g = new Float32Array(W * H);
    let p = 0;
    for (let i = 0; i < H; i++) {
      let w = dv.getInt16(p, !0);
      ((p += 2), (g[i * W] = w / 2));
      for (let j = 1; j < W; j++) {
        const k = dv.getInt8(p);
        ((p += 1), k === -128 ? ((w = dv.getInt16(p, !0)), (p += 2)) : (w += k), (g[i * W + j] = w / 2));
      }
    }
    const m = new Uint8Array(W * H);
    for (const [r, k] of [
      [D.resRuns, 1],
      [D.rivRuns, 2],
    ])
      for (let q = 0; q < r.length; q += 3) m.fill(k, r[q] * W + r[q + 1], r[q] * W + r[q + 1] + r[q + 2]);
    let n = 0;
    const set = (i, y, mk) => {
      y = Math.round(y * 2) / 2;
      if (y !== g[i] || (mk != null && mk !== m[i])) n++;
      g[i] = y;
      mk != null && (m[i] = mk);
    };
    const xs = Math.max(0, Math.floor((5300 - X0) / S)),
      xe = Math.min(W - 1, Math.ceil((6000 - X0) / S)),
      zs = Math.max(0, Math.floor((780 - Z0) / S)),
      ze = Math.min(H - 1, Math.ceil((1620 - Z0) / S));
    for (let i = zs; i <= ze; i++)
      for (let j = xs; j <= xe; j++) {
        const x = X0 + j * S,
          z = Z0 + i * S,
          k = i * W + j,
          old = g[k],
          { a, s } = nearest(x, z),
          inSpan = a > -6 && a < L + 6,
          lat = Math.abs(a - CEN) + Math.max(0, -a, a - L) * 2;
        if (Math.hypot(x - LANDING[0], z - LANDING[1]) < 13 && s > -16 && s < 10) {
          set(k, TOP, 0); // rellano de la aldea asolagada
          continue;
        }
        if (inSpan && Math.abs(s) <= 3) {
          set(k, Math.min(TOP, Math.max(old, TOP - 1)), 0); // dentro del cuerpo de la presa
          continue;
        }
        if (s > 3) {
          // aguas abajo: el cañón en V hasta el río
          const c = onCL(x, z),
            w = clamp((s - 40) / 70),
            latF = lerp(lat, c.d * 1.25, w);
          let y = vee(latF) + Math.max(0, c.u - 330) * 2.2;
          // caja de las rápidas
          const ch = onChute(x, z);
          if (ch.t > -0.05 && ch.t < 1.08 && ch.d < 24) y = Math.min(y, ch.y - 1.2 + Math.max(0, ch.d - 17) * 1.2);
          if (inSpan && s < 40) y = Math.min(y, faceY(a, s) - 4);
          if (y < old) {
            if (y <= RIV + 0.5) set(k, Math.min(y, RIV - 2.5), 2);
            else set(k, y, m[k] === 2 && y > RIV + 1.5 ? 0 : m[k] === 1 ? 0 : null);
          }
        } else if (s < -3 && s > -340) {
          // aguas arriba: el embalse llega hasta el muro
          // solo se inunda la meseta baja junto al muro (el agua llega al paramento); las
          // laderas de alrededor se quedan como están
          if (old > RES + 6 && !(inSpan && s > -45)) continue;
          const widen = 1 + -s / 140;
          // la meseta baja (el modelo de elevación tomó ahí la superficie del agua) pasa a ser embalse
          const y = old < RES + 6 ? Math.min(vee(lat / widen), RES - 4 - Math.min(20, -s * 0.15)) : vee(lat / widen);
          if (y < old || (old < RES + 1.2 && inSpan)) {
            const ny = Math.min(old, y, inSpan ? RES - 1.5 : old);
            if (ny < RES - 0.3) set(k, Math.min(ny, RES - 1.5), 1);
            else if (y < old) set(k, ny, null);
          }
        }
      }
    // altura del paramento de aguas abajo a una distancia s del eje
    function faceY(a, s) {
      if (s <= 4.6) return TOP;
      const f = found(a) - 14,
        th = thick(a);
      if (s >= th) return f;
      // faceOff es creciente con la profundidad: se invierte por bisección
      let lo = TOP,
        hi = f;
      for (let it = 0; it < 22; it++) {
        const mid = (lo + hi) / 2;
        faceOff(a, mid) < s ? (lo = mid) : (hi = mid);
      }
      return (lo + hi) / 2;
    }
    if (!n) return !1;
    // volver a guardar en el mismo formato (int16 al empezar cada fila; luego saltos int8, o -128 + int16)
    const out = [];
    const i16 = (v) => out.push(v & 255, (v >> 8) & 255);
    for (let i = 0; i < H; i++) {
      let w = Math.round(g[i * W] * 2);
      i16(w);
      for (let j = 1; j < W; j++) {
        const v = Math.round(g[i * W + j] * 2),
          dlt = v - w;
        if (dlt > -128 && dlt < 128) out.push(dlt & 255);
        else (out.push(128), i16(v));
        w = v;
      }
    }
    let s = ``;
    for (let i = 0; i < out.length; i += 4096) s += String.fromCharCode.apply(null, out.slice(i, i + 4096));
    const runs = (k) => {
      const r = [];
      for (let i = 0; i < H; i++)
        for (let j = 0; j < W; j++)
          if (m[i * W + j] === k) {
            let e = j;
            while (e + 1 < W && m[i * W + e + 1] === k) e++;
            r.push(i, j, e - j + 1);
            j = e;
          }
      return r;
    };
    D.data = btoa(s);
    D.resRuns = runs(1);
    D.rivRuns = runs(2);
    D.presa = { celdas: n };
    return !0;
  })();
  globalThis.__LV_PRESA = { TOP, RES, RIV, ARC, AL, L, CEN, MID, SPA, CH0, CH1, LANDING, along, nearest, found, thick, faceOff, cambiado, celdas: D.presa?.celdas ?? 0 };
})();

