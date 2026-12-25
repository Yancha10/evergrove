// Evergrove · el panteón redondo
// ------------------------------------------------------------------------------
// Otra forma de los pisos infinitos: los nichos rodean un patio, un árbol sube por el centro de
// todos los pisos y desde la barandilla se ven los de arriba y los de abajo. Es de noche y la luz
// la dan los nichos.
// El motor (evergrove.js, busca «lvGal») pone lo demás: buscador, subir, bajar, velas y huecos.
//
// Para que aguante con cualquier número de mascotas:
//  * Solo existe el piso en el que se está: 588 nichos en UNA malla con una sola textura.
//  * Los otros pisos que se ven son un anillo con las luces pintadas: una llamada de dibujo.
//  * Retrato grande, mascota dormida y vela, solo en los nichos que se tienen delante (21).
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E || typeof document === `undefined`) return;
  const R = 11.5, // pared
    R0 = 5.5, // borde del patio
    ALTO = 6, // de un piso a otro
    COLS = 90,
    HUECO = 6, // columnas que ocupa la puerta
    FILAS = 7,
    POR_PISO = (COLS - HUECO) * FILAS, // 588, más que el de siempre (532): nadie pierde su hueco
    PASO = (Math.PI * 2) / COLS,
    Y0 = 0.62,
    DY = 0.695,
    LADO = 96, // casilla de la textura
    TIRA = 25;
  const TEMAS = [
    { n: `Bosque`, fondo: 0x0c1a1c, piedra: `#7f8a78`, piedra2: `#5f6b5e`, suelo: `#59634f`, suelo2: `#4c5645`, hoja: [`#4f7a45`, `#6f9a50`, `#3f6a42`], cielo: [`#0a1424`, `#1d3f4a`], luz: 0xffc27a },
    { n: `Mar`, fondo: 0x0a1826, piedra: `#8a9aa4`, piedra2: `#667884`, suelo: `#5d7280`, suelo2: `#4f6472`, hoja: [`#4f9a92`, `#6fb8a8`, `#3f7f86`], cielo: [`#081226`, `#1b4a68`], luz: 0xffd09a },
    { n: `Nieve`, fondo: 0x141c2c, piedra: `#a4adba`, piedra2: `#7f8a9c`, suelo: `#8b95a6`, suelo2: `#7a8598`, hoja: [`#cfdcea`, `#e8f0f8`, `#aebfd4`], cielo: [`#0c1226`, `#3a4f78`], luz: 0xffc888 },
    { n: `Atardecer`, fondo: 0x24141c, piedra: `#a58a7c`, piedra2: `#836a60`, suelo: `#7d645a`, suelo2: `#6d564e`, hoja: [`#e8a0a8`, `#f2bcae`, `#cf7f92`], cielo: [`#2a1838`, `#c8604a`], luz: 0xffb878 },
    { n: `Estrellas`, fondo: 0x0b0c20, piedra: `#8582a6`, piedra2: `#625f86`, suelo: `#5a587c`, suelo2: `#4d4b6e`, hoja: [`#8f86d8`, `#b0a4ee`, `#6d68b4`], cielo: [`#05061a`, `#2a2464`], luz: 0xffd8a0 },
    { n: `Viñedo`, fondo: 0x1e1320, piedra: `#9a8c80`, piedra2: `#776a62`, suelo: `#6f5f58`, suelo2: `#60524c`, hoja: [`#a8743a`, `#7d8f42`, `#8a4a5c`], cielo: [`#180f26`, `#6a3a58`], luz: 0xffc080 },
    { n: `Niebla`, fondo: 0x10201e, piedra: `#949c92`, piedra2: `#70796f`, suelo: `#66706a`, suelo2: `#57615b`, hoja: [`#5f8f6a`, `#86ad7c`, `#4a7a66`], cielo: [`#0c1c22`, `#3f6a66`], luz: 0xffcc8c },
  ];
  // Cada zona empieza por su color; luego, cada tres pisos cambia
  const PRIMERO = { oak: 0, eiras: 1, ice: 2, pool: 3, burg: 6, belesar: 5, acevedo: 4 };
  // La piedra, en penumbra: aquí la luz la ponen los nichos
  const sombra = (h, k) => `#` + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, `0`)).join(``);
  for (const t of TEMAS) for (const k of [`piedra`, `piedra2`, `suelo`, `suelo2`]) t[k] = sombra(t[k], 0.62);
  const tema = (nivel, land) => TEMAS[(Math.floor((nivel - 1) / 3) + (PRIMERO[land] ?? 0)) % TEMAS.length];
  const azar = (n) => {
    let s = (n * 2654435761) >>> 0 || 1;
    return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
  };
  // La puerta queda en +z; las columnas se cuentan desde su lado izquierdo
  const angulo = (c) => (HUECO / 2 + c + 0.5) * PASO; // desde +z
  const en = (r, a) => [Math.sin(a) * r, Math.cos(a) * r];

  function puede(x, z) {
    const d = Math.hypot(x, z);
    if (d > R0 + 0.35 && d < R - 0.62) return !0;
    return z > 2.95 && d <= R0 + 0.4 && Math.abs(x) < 1.0; // la plataforma
  }
  function tapa(x, y, z) {
    const d = Math.hypot(x, z);
    if (y < 0.22 && d > R0 - 0.2) return !0;
    if (d > R - 0.28) return !0;
    if (d > R0 - 0.25) return y > ALTO - 0.95;
    return d < 1.25 || y < -4;
  }

  let P = null; // el piso que hay puesto
  const CLAVE = `panteon:redondo`;
  const G = (E.galeria = {
    activa: E.storage?.get?.(CLAVE, !0) !== !1, // el principal; el de siempre, para quien lo elija
    // Cambia entre el panteón de siempre y este, y si se está dentro lo monta en el mismo piso
    cambia(v = !G.activa) {
      ((G.activa = v), E.storage?.set?.(CLAVE, v));
      const s = E.api?.pantheon?.state?.();
      s && E.api.pantheon.go(s.level);
      v || setTimeout(() => G.activa || suelta(), 400);
    },
    entra() {
      G.cambia(!0);
      E.api.pantheon.state?.() || E.api.pantheon.enter({ land: `oak`, level: 1 });
    },
    porPiso: POR_PISO,
    sala: { x: R, z0: -R, z1: R, top: ALTO - 0.8, puede, tapa },
    llegada: [
      [0, 0, 3.75],
      [-0.5, 0, -0.87],
    ],
    puntos: { sube: [0.62, 3.6], diez: [0, 4.9], baja: [-0.62, 3.6] },
    crea,
    datos,
    get piso() {
      return P;
    },
    tema,
  });

  // ---------- la textura de los nichos ----------
  function atlas(T) {
    const c = document.createElement(`canvas`);
    c.width = c.height = LADO * TIRA;
    const g = c.getContext(`2d`),
      t = new T.CanvasTexture(c);
    ((t.colorSpace = `srgb`), (t.anisotropy = 4));
    return { c, g, t };
  }
  function arco(g, x, y, w, h) {
    (g.beginPath(), g.moveTo(x, y + h), g.lineTo(x, y + w / 2), g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0), g.lineTo(x + w, y + h), g.closePath());
  }
  // El hueco sin nadie, con su luz: se pinta una vez por tema, tamaño y brillo, y luego se copia
  const FONDOS = new Map();
  function hueco(L, o, vacio, viva, letra = `libre`) {
    const K = [L, o.piedra, vacio, viva, letra].join();
    if (FONDOS.has(K)) return FONDOS.get(K);
    const c = document.createElement(`canvas`);
    c.width = c.height = L;
    const g = c.getContext(`2d`);
    g.scale(L / 96, L / 96);
    ((g.fillStyle = o.piedra), g.fillRect(0, 0, 96, 96), (g.fillStyle = `rgba(14,10,22,.62)`), g.fillRect(0, 0, 96, 96));
    const hz = g.createRadialGradient(48, 44, 30, 48, 48, 66);
    (hz.addColorStop(0, `rgba(255,176,90,${0.55 * viva})`), hz.addColorStop(1, `rgba(255,150,70,0)`), (g.fillStyle = hz), g.fillRect(0, 0, 96, 96));
    // dentro del arco: oscuro arriba, cálido abajo, donde está la vela
    arco(g, 11, 5, 74, 68);
    g.save();
    g.clip();
    const d = g.createLinearGradient(0, 5, 0, 74);
    (d.addColorStop(0, `rgb(${40 + 60 * viva},${30 + 38 * viva},${34 + 18 * viva})`), d.addColorStop(1, `rgb(${70 + 160 * viva},${50 + 100 * viva},${40 + 40 * viva})`), (g.fillStyle = d), g.fillRect(8, 0, 80, 80));
    const h = g.createRadialGradient(48, 60, 3, 48, 52, 46);
    (h.addColorStop(0, `rgba(255,222,150,${Math.min(1, 0.75 * viva)})`), h.addColorStop(1, `rgba(255,190,110,0)`), (g.fillStyle = h), g.fillRect(8, 0, 80, 80));
    g.restore();
    ((g.lineWidth = 2.2), (g.strokeStyle = o.borde), arco(g, 11, 5, 74, 68), g.stroke());
    if (vacio) ((g.fillStyle = `rgba(255,236,205,.42)`), (g.font = `italic 600 9.5px Georgia,serif`), (g.textAlign = `center`), g.fillText(letra, 48, 48, 66));
    else {
      const p = g.createLinearGradient(0, 74, 0, 93);
      (p.addColorStop(0, `#f1d9a4`), p.addColorStop(1, `#c99f58`), (g.fillStyle = p), g.beginPath(), g.roundRect ? g.roundRect(9, 74, 78, 19, 4) : g.rect(9, 74, 78, 19), g.fill());
    }
    if (FONDOS.size > 40) FONDOS.delete(FONDOS.keys().next().value);
    FONDOS.set(K, c);
    return c;
  }
  // Un nicho a cualquier tamaño: 96 en la pared, 256 de cerca
  function nicho(g, X, Y, L, n, o) {
    const u = L / 96,
      r = azar(n.i * 31 + o.nivel * 977 + 7),
      viva = n.empty ? 0.2 : o.vela ? 1.3 : [0.8, 0.9, 1, 1.1][Math.floor(r() * 4)];
    g.drawImage(hueco(L, o, n.empty, viva, n.reservado ? `reservado` : void 0), X, Y);
    if (n.empty) return;
    (g.save(), g.translate(X, Y), g.scale(u, u));
    (g.save(), g.beginPath(), g.arc(48, 40, 25, 0, 7), g.clip(), (g.fillStyle = `hsl(${Math.floor(r() * 360)},28%,74%)`), g.fillRect(20, 12, 56, 56));
    const img = o.imagen;
    if (img?.complete && img.naturalWidth) {
      const k = Math.min(img.naturalWidth, img.naturalHeight);
      g.drawImage(img, (img.naturalWidth - k) / 2, (img.naturalHeight - k) / 2, k, k, 23, 15, 50, 50);
    }
    // la luz del hueco también cae sobre la foto
    ((g.fillStyle = `rgba(${o.vela ? `255,200,120,.10` : `60,34,40,.16`})`), g.fillRect(20, 12, 56, 56), g.restore());
    ((g.lineWidth = 2.6), (g.strokeStyle = n.claim || n.familia ? `#f0c873` : `#c79a58`), g.beginPath(), g.arc(48, 40, 25.4, 0, 7), g.stroke());
    ((g.fillStyle = `#38240f`), (g.textAlign = `center`), (g.font = `700 12.5px Georgia,serif`));
    (g.fillText(String(n.name).slice(0, 14), 48, n.years ? 84 : 87.5, 74), n.years && ((g.font = `7px Georgia,serif`), g.fillText(n.years, 48, 91, 74)));
    g.restore();
  }
  // Un disco con hueco, tumbado
  function aro(T, r0, r1, n) {
    const p = [],
      i = [];
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      p.push(Math.cos(a) * r0, Math.sin(a) * r0, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0);
      k < n && i.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2);
    }
    const g = new T.BufferGeometry();
    (g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(p), 3)), g.setIndex(i));
    return g;
  }

  // Al cambiar de piso o al salir se suelta todo: texturas y mallas
  function suelta() {
    if (!P) return;
    P.det?.traverse((o) => (o.geometry?.dispose(), o.userData.suyo && (o.material.map?.dispose(), o.material.dispose())));
    P.tira.forEach((o) => o.dispose?.());
    P = null;
  }

  // ---------- un piso ----------
  function crea(c) {
    suelta();
    const T = E.three(),
      lv = E.api.lv,
      Shape = lv.pet.Shape,
      Te = tema(c.nivel, c.land),
      root = new T.Group(),
      tira = []; // lo que hay que soltar al salir
    root.name = `Panteón redondo · piso ` + c.nivel;
    const propio = (o) => (tira.push(o), o);

    // Los nichos, con lo que ya sabe el motor (muestra, reclamados, propios), en su sitio del círculo
    const l = c.nichos.slice(0, POR_PISO).map((n, i) => {
      const a = angulo(Math.floor(i / FILAS)),
        [x, z] = en(R - 0.02, a);
      return Object.assign(n, { i, x, z, y: Y0 + (i % FILAS) * DY, nx: -Math.sin(a), nz: -Math.cos(a), a, face: 1 });
    });
    const imgs = new Map(),
      sucios = new Set();
    const foto = (n) => {
      const src = n.claim?.image ?? n.record?.image ?? c.mascota(n.species);
      let m = imgs.get(src);
      if (!m) {
        (imgs.set(src, (m = new Image())), (m.src = src), m.addEventListener(`load`, () => l.forEach((q) => !q.empty && foto(q) === m && sucios.add(q.i))));
      }
      return m;
    };
    const A = atlas(T);
    propio(A.t);
    const opc = (n) => ({ nivel: c.nivel, piedra: Te.piedra, borde: Te.piedra2, vela: c.encendidas.has(c.clave(c.land, c.nivel, n.i)), imagen: n.empty ? null : foto(n) });
    const pinta = (i) => nicho(A.g, (i % TIRA) * LADO, Math.floor(i / TIRA) * LADO, LADO, l[i], opc(l[i]));
    l.forEach((n) => pinta(n.i));

    // Una malla para todos
    const pos = [],
      uv = [],
      idx = [];
    for (const n of l) {
      const w = 0.345,
        h = 0.335,
        [tx, tz] = [n.nz, -n.nx], // hacia la derecha mirando al nicho
        k = pos.length / 3,
        q = LADO / A.c.width,
        U = (n.i % TIRA) * q,
        V = 1 - (Math.floor(n.i / TIRA) + 1) * q,
        e = 0.7 / A.c.width;
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) (pos.push(n.x - tx * w * s, n.y + h * t, n.z - tz * w * s), uv.push(s > 0 ? U + e : U + q - e, t < 0 ? V + e : V + q - e));
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const gn = propio(new T.BufferGeometry());
    (gn.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pos), 3)), gn.setAttribute(`uv`, new T.BufferAttribute(new Float32Array(uv), 2)), gn.setIndex(idx));
    const mn = propio(new T.MeshBasicMaterial({ map: A.t, side: 2, fog: !0 })),
      malla = new T.Mesh(gn, mn);
    ((malla.name = `Nichos`), root.add(malla));

    // ---------- la obra ----------
    const s = new Shape(),
      b = new Shape(); // lo que brilla
    const seg = 60;
    for (let i = 0; i < COLS; i++) {
      const puerta = i < HUECO / 2 || i >= COLS - HUECO / 2,
        a = (i + 0.5) * PASO,
        yaw = a;
      if (!puerta) {
        const [x, z] = en(R + 0.13, a);
        s.box([x, 2.65, z], [0.86, 5.5, 0.24], i % 2 ? Te.piedra2 : Te.piedra, [0, yaw, 0]);
      }
      // pilastras entre columnas: dan el fondo a los huecos
      const [px, pz] = en(R - 0.075, i * PASO);
      if (i >= HUECO / 2 && i <= COLS - HUECO / 2) s.box([px, 2.7, pz], [0.1, 4.95, 0.16], i % 7 === 3 ? Te.piedra2 : Te.piedra, [0, i * PASO, 0]);
      if (!puerta) for (let k = 0; k <= FILAS; k++) {
        const [x, z] = en(R - 0.075, a);
        s.box([x, Y0 - DY / 2 + k * DY, z], [0.78, k === 0 || k === FILAS ? 0.12 : 0.055, 0.17], Te.piedra2, [0, yaw, 0]);
      }
    }
    // suelo en anillo, con dos tonos y una cenefa junto al patio
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      for (const [r0, r1, c0] of [[R0, R0 + 0.5, Te.piedra], [R0 + 0.5, 7.6, i % 2 ? Te.suelo : Te.suelo2], [7.6, 9.6, i % 2 ? Te.suelo2 : Te.suelo], [9.6, R + 0.2, i % 2 ? Te.suelo : Te.suelo2]]) {
        const m = (r0 + r1) / 2,
          [x, z] = en(m, a0);
        s.box([x, -0.1, z], [(m * Math.PI * 2) / seg + 0.06, 0.2, r1 - r0], c0, [0, a0, 0]);
      }
      // techo del pasillo
      const [x, z] = en((R + R0) / 2 + 0.1, a0);
      s.box([x, ALTO - 0.55, z], [((R + 0.3) * Math.PI * 2) / seg + 0.05, 0.3, R - R0 + 0.3], Te.piedra2, [0, a0, 0]);
      // barandilla, con hueco para la plataforma
      const [bx, bz] = en(R0 + 0.12, a0);
      if (!(Math.abs(bx) < 1.25 && bz > 0)) {
        const w = (R0 * Math.PI * 2) / seg;
        s.box([bx, 0.95, bz], [w + 0.05, 0.1, 0.2], Te.piedra, [0, a0, 0]).box([bx, 0.5, bz], [0.1, 0.9, 0.1], Te.piedra2, [0, a0, 0]);
        if (i % 5 === 0) s.pole([bx, 1, bz], [bx, 1.13, bz], 0.07, 0.06, `#8a5a30`, 8), b.oval([bx, 1.2, bz], [0.06, 0.085, 0.06], `#ffd27a`, [0, 0, 0], 8);
      }
    }
    // columnas y arcos hacia el patio
    for (let i = 1; i < 11; i++) {
      const [x, z] = en(R0 + 0.35, ((i + 0.5) / 12) * Math.PI * 2);
      s.pole([x, 0, z], [x, ALTO - 0.7, z], 0.2, 0.17, Te.piedra, 10).box([x, 0.12, z], [0.55, 0.24, 0.55], Te.piedra2).box([x, ALTO - 0.8, z], [0.6, 0.22, 0.6], Te.piedra2);
    }
    // la puerta: un arco con luz de fuera
    for (const e of [-1, 1]) s.box([e * 2.25, 2.1, R - 0.05], [0.5, 4.2, 0.5], Te.piedra);
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI;
      s.box([Math.cos(a) * 2.2, 3.1 + Math.sin(a) * 1.75, R - 0.05], [0.55, 0.62, 0.5], k % 2 ? Te.piedra : Te.piedra2, [0, 0, a]);
    }
    s.box([0, 2.6, R + 0.35], [5.4, 5.6, 0.2], Te.piedra2);
// por el arco se ve el valle de noche, con el camino que vuelve al santuario
    const cp = document.createElement(`canvas`);
    ((cp.width = 256), (cp.height = 320));
    const gv = cp.getContext(`2d`),
      rv = azar(c.nivel + 99);
    arco(gv, 0, 0, 256, 320);
    gv.clip();
    const cv = gv.createLinearGradient(0, 0, 0, 220);
    (cv.addColorStop(0, Te.cielo[0]), cv.addColorStop(0.75, Te.cielo[1]), cv.addColorStop(1, `#e8b070`), (gv.fillStyle = cv), gv.fillRect(0, 0, 256, 320));
    for (let i = 0; i < 60; i++) ((gv.fillStyle = `rgba(255,248,225,${0.3 + rv() * 0.7})`), gv.fillRect(rv() * 256, rv() * 150, rv() < 0.2 ? 2.4 : 1.4, 1.6));
    ((gv.fillStyle = `#fff3cf`), gv.beginPath(), gv.arc(182, 70, 15, 0, 7), gv.fill());
    [[205, 0.55, 0.021], [228, 0.38, 0.03], [250, 0.24, 0.017]].forEach(([y, k, w], n) => {
      ((gv.fillStyle = sombra(Te.hoja[0], k + 0.12)), gv.beginPath(), gv.moveTo(0, 320));
      for (let x = 0; x <= 256; x += 8) gv.lineTo(x, y + Math.sin(x * w + n * 2) * 13);
      (gv.lineTo(256, 320), gv.fill());
    });
    ((gv.fillStyle = `#c9a878`), gv.beginPath(), gv.moveTo(70, 320), gv.quadraticCurveTo(150, 285, 122, 248), gv.lineTo(130, 248), gv.quadraticCurveTo(190, 285, 186, 320), gv.fill());
    for (const [x, y, t] of [[78, 292, 3.4], [186, 290, 3.2], [116, 262, 2], [160, 262, 2]]) {
      const h = gv.createRadialGradient(x, y, 0, x, y, t * 6);
      (h.addColorStop(0, `rgba(255,225,150,1)`), h.addColorStop(0.2, `rgba(255,200,110,.7)`), h.addColorStop(1, `rgba(255,180,80,0)`), (gv.fillStyle = h), gv.fillRect(x - t * 6, y - t * 6, t * 12, t * 12));
    }
    const tv = propio(new T.CanvasTexture(cp));
    tv.colorSpace = `srgb`;
    const vista = new T.Mesh(propio(new T.PlaneGeometry(3.9, 4.75)), propio(new T.MeshBasicMaterial({ map: tv, transparent: !0, fog: !1 })));
    (vista.position.set(0, 2.38, R + 0.22), (vista.rotation.y = Math.PI), root.add(vista));
    // bancos mirando al patio
    for (const a of [1.2, 2.5, 3.8, 5.1]) {
      const [x, z] = en(8.6, a);
      (s.place([x, 0, z], [0, a + Math.PI, 0]), s.box([0, 0.44, 0], [1.7, 0.1, 0.5], `#8a6040`).box([-0.65, 0.2, 0], [0.12, 0.42, 0.42], Te.piedra2).box([0.65, 0.2, 0], [0.12, 0.42, 0.42], Te.piedra2), s.place([0, 0, 0]));
    }
    // ---------- el árbol ----------
    const r = azar(c.nivel * 131 + 5),
      giro = (y) => Math.sin(y * 0.21) * 0.35;
    for (let y = -20; y < 26; y += 2) s.pole([giro(y), y, giro(y + 9)], [giro(y + 2), y + 2.05, giro(y + 11)], 0.95 - y * 0.012, 0.93 - y * 0.012, y % 4 ? `#5a4436` : `#644c3c`, 11);
    const hojas = [];
    for (let k = -3; k <= 3; k++)
      for (let j = 0; j < 5; j++) {
        const y = k * ALTO + 3.1 + r() * 1.7,
          a = j * 1.257 + k * 0.7 + r() * 0.5,
          d = 2.3 + r() * 1.1;
        if (k === 0 && Math.cos(a) > 0.45) continue; // que no tape la plataforma
        const [x, z] = en(d, a);
        s.pole([giro(y) + Math.sin(a) * 0.6, y - 0.9, giro(y + 9) + Math.cos(a) * 0.6], [x, y, z], 0.2, 0.07, `#5a4436`, 6);
        for (let q = 0; q < 5; q++) hojas.push([x + (r() - 0.5) * 1.5, y + (r() - 0.3) * 0.9, z + (r() - 0.5) * 1.5, 0.45 + r() * 0.5]);
        s.pole([x, y, z], [x, y - 0.75, z], 0.012, 0.012, `#3a2a20`, 4);
        b.oval([x, y - 0.88, z], [0.1, 0.14, 0.1], `#ffd890`, [0, 0, 0], 8);
      }
    for (const [x, y, z, t] of hojas) s.oval([x, y, z], [t, t * 0.62, t], Te.hoja[Math.floor(r() * 3)], [0, r() * 3, 0], 7);
    // la plataforma
    s.pole([0, -0.16, 4.05], [0, 0, 4.05], 1.05, 1.15, `#8a6040`, 24).box([0, -0.1, 5.05], [1.8, 0.16, 1.1], `#8a6040`);
    b.ring([0, 0.02, 4.05], 1.08, 0.03, `#ffd27a`, [Math.PI / 2, 0, 0], 36);
    for (const e of [-1, 1]) s.pole([e * 1.05, 0, 4.2], [e * 1.05, 0.95, 4.2], 0.05, 0.05, `#8a5a30`, 7), b.oval([e * 1.05, 1.05, 4.2], [0.08, 0.1, 0.08], `#ffd27a`, [0, 0, 0], 8);
    // en el primer piso, abajo hay un jardín
    if (c.nivel === 1)
      for (let i = 0; i < 110; i++) {
        const [x, z] = en(1.3 + r() * 4, r() * 6.3),
          t = 0.12 + r() * 0.16;
        i % 3 ? s.oval([x, -0.55, z], [t * 1.6, t, t * 1.6], Te.hoja[i % 3], [0, 0, 0], 6) : b.oval([x, -0.38 + r() * 0.12, z], [0.055, 0.045, 0.055], [`#ffd890`, `#ffb0c0`, `#fff2d8`, `#c8b0ff`][i % 4], [0, 0, 0], 6);
      }
    const lit = lv.uniforms().lit,
      glow = lv.uniforms().glow;
    for (const m of [s.build(lit), b.build(glow, !1)]) ((m.castShadow = !1), propio(m.geometry), root.add(m));

    // ---------- los otros pisos ----------
    const tx = document.createElement(`canvas`);
    ((tx.width = 1024), (tx.height = 128));
    const g2 = tx.getContext(`2d`);
    ((g2.fillStyle = Te.piedra2), g2.fillRect(0, 0, 1024, 128));
    ((g2.fillStyle = `rgba(0,0,0,.45)`), g2.fillRect(0, 0, 1024, 128));
    for (let x = 0; x < COLS; x++)
      for (let y = 0; y < FILAS; y++) {
        const v = r();
        if (v < 0.14) continue;
        ((g2.fillStyle = `rgba(255,${140 + v * 50},${50 + v * 50},${0.45 + v * 0.55})`), g2.beginPath(), g2.roundRect?.((x * 1024) / COLS + 2.4, 128 - (y + 1) * 14.6 - 8, 6.6, 9.4, 3), g2.fill());
      }
    const t2 = propio(new T.CanvasTexture(tx));
    ((t2.colorSpace = `srgb`), (t2.wrapS = 1000));
    const anillo = propio(new T.CylinderGeometry(R, R, ALTO - 0.7, 48, 1, !0)),
      matA = propio(new T.MeshBasicMaterial({ map: t2, side: 1 })),
      otros = new T.InstancedMesh(anillo, matA, 6),
      losa = propio(aro(T, R0, R, 48)),
      matL = propio(new T.MeshBasicMaterial({ color: new T.Color(Te.piedra2).multiplyScalar(0.42), side: 2 })),
      losas = new T.InstancedMesh(losa, matL, 6),
      canto = propio(new T.CylinderGeometry(R0, R0, 0.7, 48, 1, !0)),
      matC = propio(new T.MeshBasicMaterial({ color: new T.Color(Te.piedra).multiplyScalar(0.62), side: 2 })),
      cantos = new T.InstancedMesh(canto, matC, 7),
      M = new T.Matrix4(),
      Q = new T.Quaternion(),
      e1 = new T.Vector3(1, 1, 1);
    [-3, -2, -1, 1, 2, 3].forEach((k, i) => {
      const hay = c.nivel + k >= 1 || k > 0;
      (otros.setMatrixAt(i, M.compose(new T.Vector3(0, k * ALTO + 2.45, 0), Q.setFromAxisAngle(new T.Vector3(0, 1, 0), k * 1.3), hay ? e1 : new T.Vector3())),
        losas.setMatrixAt(i, M.compose(new T.Vector3(0, k * ALTO - 0.02, 0), Q.setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2), hay ? e1 : new T.Vector3())));
    });
    for (let k = -3; k <= 3; k++) cantos.setMatrixAt(k + 3, M.makeTranslation(0, k * ALTO + ALTO - 0.4, 0));
    for (const m of [otros, losas, cantos]) ((m.frustumCulled = !1), propio(m), root.add(m));
    // arriba, el cielo; abajo, un jardín con luz
    const cc = document.createElement(`canvas`);
    cc.width = cc.height = 256;
    const gc = cc.getContext(`2d`),
      gr = gc.createRadialGradient(128, 128, 10, 128, 128, 128);
    (gr.addColorStop(0, Te.cielo[1]), gr.addColorStop(1, Te.cielo[0]), (gc.fillStyle = gr), gc.fillRect(0, 0, 256, 256));
    for (let i = 0; i < 170; i++) ((gc.fillStyle = `rgba(255,250,230,${0.3 + r() * 0.7})`), gc.fillRect(r() * 256, r() * 256, r() < 0.12 ? 2 : 1, 1));
    const tc = propio(new T.CanvasTexture(cc));
    tc.colorSpace = `srgb`;
    const cielo = new T.Mesh(propio(new T.CircleGeometry(R + 1, 40)), propio(new T.MeshBasicMaterial({ map: tc, side: 2, fog: !1 })));
    (cielo.position.set(0, ALTO * 3.9, 0), (cielo.rotation.x = Math.PI / 2), root.add(cielo));
    const fondo = new T.Mesh(propio(new T.CircleGeometry(R0 + 0.3, 40)), propio(new T.MeshBasicMaterial({ color: new T.Color(Te.hoja[0]).lerp(new T.Color(0xffc070), 0.3).multiplyScalar(0.55) })));
    (fondo.position.set(0, -ALTO * Math.min(3, c.nivel - 1) - (c.nivel === 1 ? 0.6 : 0.4), 0), (fondo.rotation.x = -Math.PI / 2), root.add(fondo));

    // luciérnagas que suben despacio
    const N = 90,
      pp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const [x, z] = en(1.4 + r() * 3.6, r() * 6.3);
      pp.set([x, -8 + r() * 20, z], i * 3);
    }
    const gp = propio(new T.BufferGeometry());
    gp.setAttribute(`position`, new T.BufferAttribute(pp, 3));
    const cl = document.createElement(`canvas`);
    cl.width = cl.height = 32;
    const gl = cl.getContext(`2d`),
      gg = gl.createRadialGradient(16, 16, 1, 16, 16, 16);
    (gg.addColorStop(0, `#fff`), gg.addColorStop(0.35, `rgba(255,255,255,.55)`), gg.addColorStop(1, `rgba(255,255,255,0)`), (gl.fillStyle = gg), gl.fillRect(0, 0, 32, 32));
    const tl = propio(new T.CanvasTexture(cl));
    const luces = new T.Points(gp, propio(new T.PointsMaterial({ color: 0xffdf9a, size: 0.13, map: tl, transparent: !0, opacity: 0.9, depthWrite: !1, blending: T.AdditiveBlending })));
    ((luces.frustumCulled = !1), root.add(luces));

    // luz: una cálida que sigue al paseante y dos fijas
    const flame = new T.PointLight(Te.luz, 7, 9, 1.6);
    flame.position.set(0, 2.6, 6);
    const l1 = new T.PointLight(Te.luz, 26, 16, 1.4),
      l2 = new T.PointLight(Te.luz, 20, 16, 1.4);
    (l1.position.set(3.2, 3.4, -2.5), l2.position.set(-3.6, 2.6, -3), root.add(flame, l1, l2));

    // la flecha y las velas encendidas
    const flecha = new T.Mesh(propio(new T.CylinderGeometry(0, 0.08, 0.17, 4)), propio(new T.MeshBasicMaterial({ color: 0xffd76a })));
    ((flecha.rotation.x = Math.PI), (flecha.visible = !1), root.add(flecha));
    let foco = null,
      filtro = null;

    P = {
      root,
      nivel: c.nivel,
      niches: l,
      flame,
      views: [],
      puntos: G.puntos,
      fondo: Te.fondo,
      niebla: 0.028,
      luzBase: 6,
      alcance: 2.7,
      salida: [0, 10.6],
      luces,
      sucios,
      pinta,
      A,
      opc,
      tira,
      lit,
      glow,
      T,
      Shape,
      Te,
      cerca: null,
      desliza: c.desde && c.desde !== c.nivel && !lv.calm?.() ? ALTO * Math.sign(c.nivel - c.desde) : 0,
      nearest(x, z) {
        if (foco && Math.hypot(foco.x - x, foco.z - z) < 2) return foco;
        const d = Math.hypot(x, z);
        if (d < R - 2.3) return;
        let a = Math.atan2(x, z);
        a < 0 && (a += Math.PI * 2);
        const col = Math.floor(a / PASO - HUECO / 2);
        if (col < 0 || col >= COLS - HUECO) return;
        const f = l.slice(col * FILAS, col * FILAS + FILAS).sort((p, q) => Math.abs(p.y - 1.5) - Math.abs(q.y - 1.5));
        return f.find((n) => n.empty || !c.encendidas.has(c.clave(c.land, c.nivel, n.i))) ?? f[0];
      },
      filter(f) {
        filtro = f;
        l.forEach((n) => {
          pinta(n.i);
          if (f && !f(n)) ((A.g.fillStyle = `rgba(10,10,18,.74)`), A.g.fillRect((n.i % TIRA) * LADO, Math.floor(n.i / TIRA) * LADO, LADO, LADO));
        });
        A.t.needsUpdate = !0;
      },
      focus(n) {
        ((foco = n ?? null), (flecha.visible = !!n), n && flecha.position.set(n.x + n.nx * 0.2, n.y + 0.42, n.z + n.nz * 0.2));
      },
      light(n) {
        const k = c.clave(c.land, c.nivel, n.i);
        if (c.encendidas.has(k)) return !1;
        (c.encendidas.add(k), pinta(n.i), (A.t.needsUpdate = !0), P && (P.cerca = null));
        return !0;
      },
    };
    void filtro;
    P.desliza && (root.position.y = P.desliza);
    return P;
  }

  // Llegan familias de verdad para este piso: cada una a su hueco, sin rehacer nada más
  function datos(nivel, lista) {
    if (!P || P.nivel !== nivel) return;
    let algo = !1;
    for (const r of lista) {
      const n = P.niches[r.hueco];
      if (!n || n.claim || (n.record === r && n.conFoto === !!r.image)) continue;
      Object.assign(n, { record: r, familia: !0, conFoto: !!r.image, name: r.name, years: [r.born?.slice(0, 4), r.died?.slice(0, 4)].filter(Boolean).join(` – `), words: r.epitaph ?? ``, species: r.species, empty: !1, reservado: !1 });
      (P.sucios.add(n.i), (algo = !0));
    }
    algo && (P.cerca = null);
  }

  // ---------- de cerca: retrato grande, la mascota dormida y su vela ----------
  const PELO = [`#c8874a`, `#8a5a3a`, `#e8d2b0`, `#5a4a44`, `#f2ece0`, `#a8a29a`, `#d8a860`, `#3c3836`];
  function dormida(s, n, r) {
    const c = PELO[Math.floor(r() * PELO.length)],
      c2 = PELO[(Math.floor(r() * 3) + 4) % PELO.length],
      t = String(n.species);
    s.oval([0, 0.018, 0], [0.15, 0.03, 0.085], [`#8a4a4a`, `#4a6a7a`, `#6a5a86`, `#5a7a56`][n.i % 4], [0, 0, 0], 10);
    if (/P[aá]jaro|Canari|Periquit/.test(t)) s.oval([0, 0.075, 0], [0.05, 0.045, 0.045], c2, [0, 0, 0], 8).oval([0.035, 0.115, 0.01], [0.028, 0.028, 0.028], c2, [0, 0, 0], 7).pole([0.06, 0.112, 0.012], [0.082, 0.106, 0.016], 0.008, 0.001, `#e89a3a`, 5);
    else if (/Tortuga/.test(t)) s.oval([0, 0.06, 0], [0.085, 0.05, 0.065], `#5f7a48`, [0, 0, 0], 9).oval([0.09, 0.048, 0.01], [0.026, 0.02, 0.02], `#9aa868`, [0, 0, 0], 7);
    else if (/Pez/.test(t)) s.oval([0, 0.08, 0], [0.075, 0.042, 0.022], `#f08a4a`, [0, 0, 0], 8).pole([-0.06, 0.08, 0], [-0.115, 0.08, 0], 0.008, 0.04, `#f6a86a`, 5);
    else {
      const gato = /Gat/.test(t),
        conejo = /Conej|Hámster|Hur/.test(t);
      s.oval([-0.02, 0.068, 0], [0.1, 0.052, 0.066], c, [0, 0, 0.05], 10);
      s.oval([0.07, 0.066, 0.03], [0.044, 0.038, 0.038], c, [0, 0, 0], 8).oval([0.098, 0.056, 0.046], [0.02, 0.014, 0.018], c2, [0, 0, 0], 6);
      if (gato) for (const e of [-1, 1]) s.pole([0.062 + e * 0.02, 0.092, 0.03 - e * 0.016], [0.06 + e * 0.026, 0.122, 0.03 - e * 0.02], 0.015, 0.001, c, 4);
      else if (conejo) for (const e of [-1, 1]) s.oval([0.035, 0.108, 0.03 + e * 0.016], [0.042, 0.011, 0.012], c, [0, 0, -0.2], 6);
      else for (const e of [-1, 1]) s.oval([0.066, 0.066, 0.03 + e * 0.038], [0.02, 0.03, 0.009], c2, [0.3 * e, 0, 0.3], 6);
      s.pole([-0.105, 0.05, 0.02], [-0.03, 0.045, 0.074], 0.016, 0.009, c, 6); // la cola, enroscada
    }
  }
  function acerca(p) {
    const d = Math.hypot(p.x, p.z);
    let a = Math.atan2(p.x, p.z);
    a < 0 && (a += Math.PI * 2);
    const col = d < R - 3.4 ? null : Math.max(1, Math.min(COLS - HUECO - 2, Math.round(a / PASO - HUECO / 2 - 0.5)));
    if (P.cerca === col) return;
    P.cerca = col;
    if (P.det) (P.root.remove(P.det), P.det.traverse((o) => (o.geometry?.dispose(), o.userData.suyo && (o.material.map?.dispose(), o.material.dispose()))), (P.det = null));
    if (col === null) return;
    const { T, Shape } = P,
      g = new T.Group(),
      s = new Shape(),
      b = new Shape(),
      L = 256,
      c = document.createElement(`canvas`);
    ((c.width = L * 3), (c.height = L * FILAS));
    const x = c.getContext(`2d`),
      pos = [],
      uv = [],
      idx = [];
    for (let k = -1; k <= 1; k++)
      for (let f = 0; f < FILAS; f++) {
        const n = P.niches[(col + k) * FILAS + f];
        if (!n) continue;
        const o = P.opc(n);
        nicho(x, (k + 1) * L, f * L, L, n, o);
        const [tx, tz] = [n.nz, -n.nx],
          q = pos.length / 3,
          m = 0.012;
        for (const [u, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) (pos.push(n.x + n.nx * m - tx * 0.345 * u, n.y + 0.335 * t, n.z + n.nz * m - tz * 0.345 * u), uv.push((k + 1 + (u > 0 ? 0.004 : 0.996)) / 3, 1 - (f + (t < 0 ? 0.996 : 0.004)) / FILAS));
        idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        if (n.empty) continue;
        const r = azar(n.i * 17 + 3),
          e = [n.x + n.nx * 0.13, n.y - 0.135, n.z + n.nz * 0.13],
          giro = Math.atan2(n.nx, n.nz);
        // la mascota, sobre la repisa del hueco, y la vela al lado
        (s.place([e[0] + tx * 0.07, e[1], e[2] + tz * 0.07], [0, giro + (r() < 0.5 ? 0 : 0.25), 0], 0.92), dormida(s, n, r));
        (s.place([e[0] - tx * 0.22, e[1], e[2] - tz * 0.22], [0, giro, 0]), b.place([e[0] - tx * 0.22, e[1], e[2] - tz * 0.22], [0, giro, 0]));
        s.pole([0, 0, 0], [0, o.vela ? 0.1 : 0.06, 0], 0.024, 0.022, `#fbf0d4`, 8);
        (o.vela || r() < 0.55) && b.oval([0, o.vela ? 0.135 : 0.09, 0], [0.013, o.vela ? 0.032 : 0.022, 0.013], `#ffce4b`, [0, 0, 0], 6);
      }
    const geo = new T.BufferGeometry();
    (geo.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pos), 3)), geo.setAttribute(`uv`, new T.BufferAttribute(new Float32Array(uv), 2)), geo.setIndex(idx));
    const t = new T.CanvasTexture(c);
    ((t.colorSpace = `srgb`), (t.anisotropy = 4));
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: t, side: 2 }));
    ((m.userData.suyo = !0), g.add(m));
    s.idx.length && g.add(s.build(P.lit, !1));
    b.idx.length && g.add(b.build(P.glow, !1));
    (P.root.add(g), (P.det = g));
  }

  let acc = 0,
    ti = 0;
  E.bus.on(`frame`, ({ dt = 0.016, player: p }) => {
    if (!P) return;
    if (!G.activa || !p?.inside || p.interior !== `columbario`) {
      if ((P.fuera = (P.fuera ?? 0) + dt) > 0.6) suelta();
      return;
    }
    P.fuera = 0;
    ti += dt;
    // la subida: el piso llega despacio mientras la plataforma se queda quieta
    if (P.desliza) {
      const paso = Math.max(0.35, Math.abs(P.desliza) * 2.1) * dt;
      P.desliza = Math.abs(P.desliza) <= paso ? 0 : P.desliza - Math.sign(P.desliza) * paso;
      P.root.position.y = P.desliza;
    }
    const v = P.luces.geometry.attributes.position;
    for (let i = 0; i < v.count; i++) {
      let y = v.getY(i) + dt * (0.12 + (i % 7) * 0.02);
      (y > 13 && (y = -8), v.setY(i, y));
    }
    v.needsUpdate = !0;
    P.flame.position.set(p.x * 0.9, 2.5, p.z * 0.9);
    if ((acc += dt) > 0.2) {
      acc = 0;
      if (P.sucios.size) {
        // de cuarenta en cuarenta, para que no dé tirones
        let k = 0;
        for (const i of P.sucios) {
          if (k++ >= 40) break;
          (P.sucios.delete(i), P.pinta(i));
        }
        ((P.A.t.needsUpdate = !0), P.sucios.size || (P.cerca = null));
      }
      acerca(p);
    }
  });
})();
