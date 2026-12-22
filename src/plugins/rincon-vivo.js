// Plugin: su rincón, vivo
// ------------------------------------------------------------------------------
// Dos cosas pequeñas alrededor de su recuerdo, elegidas en la ficha por quien lo cuida:
//  * Lo que se planta: hasta cuatro. Cada una atrae su propia vida (la lavanda, mariposas; la
//    fuente, pájaros; el romero, abejas; el jazmín, luciérnagas de noche; los girasoles,
//    mariquitas; las semillas, un petirrojo).
//  * Lo que le gustaba: hasta cuatro objetos y unas palabras. Si paseas con su figura y te
//    paras cerca, se va a uno de ellos y se sienta allí.
// No hay niveles, esperas ni tareas, y nada se marchita aunque pase mucho tiempo sin volver.
// Se guarda dentro del recuerdo (campo «rincon»), así que lo ve quien lo visita.
// Gancho del juego (src/evergrove.js, marcado con «Rincón:»): Evergrove._petGoal(id, posición).
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;
  const MAX = 4;
  const PLANTAS = {
    lavanda: [`Lavanda`, `mariposas`],
    fuente: [`Una fuente pequeña`, `pájaros que beben`],
    romero: [`Romero`, `abejas`],
    jazmin: [`Jazmín de noche`, `luciérnagas al anochecer`],
    girasol: [`Girasoles`, `mariquitas`],
    semillas: [`Un comedero`, `un petirrojo`],
  };
  const GUSTOS = {
    manta: `Su manta`,
    pelota: `Su pelota`,
    cama: `Su cama`,
    cuenco: `Su cuenco`,
    palo: `Un buen palo`,
    caja: `Una caja de cartón`,
    ovillo: `Un ovillo de lana`,
    rascador: `Su rascador`,
    heno: `Un montón de heno`,
    percha: `Su percha`,
    roca: `Una piedra al sol`,
    peluche: `Su peluche`,
  };
  const claves = (v, de) => (Array.isArray(v) ? [...new Set(v)].filter((k) => typeof k === `string` && Object.hasOwn(de, k)).slice(0, MAX) : []);
  const leer = (m) => ({
    plantas: claves(m?.rincon?.plantas, PLANTAS),
    gustos: claves(m?.rincon?.gustos, GUSTOS),
    texto: typeof m?.rincon?.texto === `string` ? m.rincon.texto.slice(0, 160) : ``,
  });
  // Huecos alrededor de la lápida, en su propio eje: +z es el frente, que queda libre para acercarse.
  const HUECO_PLANTA = [[-1.75, 0.15], [1.75, 0.15], [-1.35, -1.25], [1.35, -1.25]];
  const HUECO_GUSTO = [[1.35, 1.35], [-1.35, 1.35], [2.35, 1.0], [-2.35, 1.0]];
  const sitio = (s, [a, b], k) => {
    const n = Math.sin(s.yaw),
      c = Math.cos(s.yaw);
    return [s.x + (a * c + b * n) * k, s.z + (-a * n + b * c) * k];
  };

  E.use({
    id: `rincon-vivo`,
    setup(E, ui = E.ui) {
      const api = E.api,
        lv = api?.lv,
        T = E.three?.();
      if (!T?.InstancedMesh || !lv?.ground || !api.memorials?.spots || !ui?.button) return;
      const clean = (t, n) => (E.textoSeguro?.clean ? E.textoSeguro.clean(t, n) : String(t ?? ``).slice(0, n));

      // ---------- Piezas: varias formas en una sola malla con colores ----------
      const matV = new T.MeshLambertMaterial({ vertexColors: !0, side: 2 });
      const M4 = new T.Matrix4(),
        Q = new T.Quaternion(),
        V = new T.Vector3(),
        S = new T.Vector3(),
        AX = new T.Vector3(1, 0, 0),
        AY = new T.Vector3(0, 1, 0),
        AZ = new T.Vector3(0, 0, 1),
        q2 = new T.Quaternion();
      function hacer(piezas) {
        const P = [], N = [], C = [], I = [];
        for (const [geo, color, [x, y, z], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0]] of piezas) {
          const base = P.length / 3,
            pos = geo.attributes.position,
            nor = geo.attributes.normal,
            col = new T.Color(color);
          Q.setFromAxisAngle(AY, ry).multiply(q2.setFromAxisAngle(AX, rx)).multiply(q2.setFromAxisAngle(AZ, rz));
          for (let i = 0; i < pos.count; i++) {
            V.set(pos.getX(i) * sx, pos.getY(i) * sy, pos.getZ(i) * sz).applyQuaternion(Q);
            P.push(V.x + x, V.y + y, V.z + z);
            V.set(nor.getX(i) / sx, nor.getY(i) / sy, nor.getZ(i) / sz).applyQuaternion(Q).normalize();
            N.push(V.x, V.y, V.z);
            C.push(col.r, col.g, col.b);
          }
          if (geo.index) for (let i = 0; i < geo.index.count; i++) I.push(base + geo.index.getX(i));
          else for (let i = 0; i < pos.count; i++) I.push(base + i);
        }
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
        g.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(N), 3));
        g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(C), 3));
        g.setIndex(new T.BufferAttribute(new Uint16Array(I), 1));
        return g;
      }
      const bola = new T.SphereGeometry(1, 12, 9),
        bolita = new T.SphereGeometry(1, 7, 5),
        tubo = new T.CylinderGeometry(1, 1, 1, 12),
        tallo = new T.CylinderGeometry(0.6, 1, 1, 5),
        cubo = new T.BoxGeometry(1, 1, 1),
        aro = new T.TorusGeometry(1, 0.22, 7, 18);
      const azar = (s) => () => ((s = (s * 16807) % 2147483647), s / 2147483647);
      const mata = (n, radio, fn, seed) => {
        const r = azar(seed),
          out = [];
        for (let i = 0; i < n; i++) {
          const a = r() * 6.283,
            d = Math.sqrt(r()) * radio;
          fn(out, Math.cos(a) * d, Math.sin(a) * d, r, a, d);
        }
        return out;
      };
      const FORMAS = {
        lavanda: () =>
          mata(26, 0.42, (o, x, z, r, a, d) => {
            const h = 0.42 + r() * 0.2,
              t = d * 0.5;
            o.push([tallo, `#6f9463`, [x, h / 2, z], [0.012, h, 0.012], [Math.sin(a) * t, 0, -Math.cos(a) * t]]);
            o.push([bolita, r() > 0.5 ? `#8d74c9` : `#a58be0`, [x + Math.cos(a) * t * h * 0.5, h + 0.03, z + Math.sin(a) * t * h * 0.5], [0.034, 0.1, 0.034]]);
          }, 71),
        romero: () =>
          mata(30, 0.4, (o, x, z, r, a, d) => {
            const h = 0.3 + r() * 0.3;
            o.push([tallo, r() > 0.5 ? `#4f7a56` : `#648f66`, [x, h / 2, z], [0.03, h, 0.03], [Math.sin(a) * d * 0.6, 0, -Math.cos(a) * d * 0.6]]);
            r() > 0.35 && o.push([bolita, `#9db4e6`, [x * 1.1, h * 0.95, z * 1.1], [0.026, 0.026, 0.026]]);
          }, 193),
        jazmin: () => [
          [tubo, `#8b6446`, [-0.36, 0.55, 0], [0.025, 1.1, 0.025]],
          [tubo, `#8b6446`, [0.36, 0.55, 0], [0.025, 1.1, 0.025]],
          ...[0.3, 0.6, 0.9].map((y) => [tubo, `#a07a55`, [0, y, 0], [0.017, 0.78, 0.017], [0, 0, 1.571]]),
          ...mata(34, 1, (o, x, z, r) => {
            const px = x * 0.42,
              py = 0.12 + r() * 1.02;
            o.push([bolita, r() > 0.5 ? `#4d8157` : `#5f9862`, [px, py, z * 0.09], [0.09, 0.07, 0.06], [r(), r() * 6, r()]]);
            r() > 0.25 && o.push([bolita, `#fffaf0`, [px + 0.03, py + 0.04, (r() > 0.5 ? 1 : -1) * 0.1], [0.032, 0.032, 0.018]]);
          }, 517),
        ],
        girasol: () =>
          [[-0.24, 0.05, 1.0, 0.1], [0.06, -0.16, 1.22, -0.05], [0.28, 0.12, 0.84, -0.15]].flatMap(([x, z, h, g]) => [
            [tallo, `#5c8a4a`, [x, h / 2, z], [0.024, h, 0.024]],
            [bolita, `#6d9c54`, [x + 0.09, h * 0.45, z], [0.12, 0.02, 0.06], [0, 0, 0.5]],
            [bolita, `#6d9c54`, [x - 0.09, h * 0.62, z], [0.12, 0.02, 0.06], [0, 0, -0.5]],
            ...Array.from({ length: 12 }, (_, i) => [bolita, i % 2 ? `#f5c542` : `#eeb12d`, [x + Math.cos(i * 0.5236) * 0.13, h + Math.sin(i * 0.5236) * 0.13, z + 0.03], [0.07, 0.03, 0.014], [0, 0, i * 0.5236]]),
            [bola, `#6b4326`, [x, h, z + 0.035], [0.085, 0.085, 0.035], [g, 0, 0]],
          ]),
        fuente: () => [
          [tubo, `#a9a196`, [0, 0.05, 0], [0.24, 0.1, 0.24]],
          [tallo, `#b9b1a4`, [0, 0.29, 0], [0.12, 0.42, 0.12]],
          [bola, `#c4bcae`, [0, 0.54, 0], [0.4, 0.1, 0.4]],
          [aro, `#d2cabb`, [0, 0.6, 0], [0.35, 0.35, 0.18], [1.571, 0, 0]],
          [tubo, `#7fbccb`, [0, 0.605, 0], [0.33, 0.012, 0.33]],
        ],
        semillas: () => [
          [tubo, `#87613f`, [0, 0.5, 0], [0.032, 1, 0.032]],
          [cubo, `#a87b50`, [0, 1.0, 0], [0.44, 0.03, 0.34]],
          ...[[-0.18, -0.13], [0.18, -0.13], [-0.18, 0.13], [0.18, 0.13]].map(([x, z]) => [tubo, `#87613f`, [x, 1.13, z], [0.012, 0.26, 0.012]]),
          [cubo, `#a34c39`, [-0.13, 1.31, 0], [0.32, 0.025, 0.44], [0, 0, 0.5]],
          [cubo, `#b65743`, [0.13, 1.31, 0], [0.32, 0.025, 0.44], [0, 0, -0.5]],
          ...mata(12, 0.12, (o, x, z, r) => o.push([bolita, r() > 0.5 ? `#d9b26a` : `#5b4630`, [x, 1.025, z], [0.018, 0.012, 0.012]]), 33),
        ],
        manta: () => [
          [cubo, `#c65f4a`, [0, 0.03, 0], [0.92, 0.05, 0.7]],
          ...[-0.3, 0, 0.3].map((x) => [cubo, `#f0dcb4`, [x, 0.032, 0], [0.07, 0.054, 0.702]]),
          ...[-0.2, 0.2].map((z) => [cubo, `#2f7d78`, [0, 0.033, z], [0.922, 0.055, 0.06]]),
          [bola, `#c65f4a`, [0.32, 0.07, 0.22], [0.2, 0.06, 0.14]],
        ],
        pelota: () => [
          [bola, `#d8584a`, [0, 0.13, 0], [0.13, 0.13, 0.13]],
          [aro, `#fff3d6`, [0, 0.13, 0], [0.118, 0.118, 0.09], [1.2, 0, 0]],
        ],
        cama: () => [
          [aro, `#5d8f9c`, [0, 0.12, 0], [0.4, 0.4, 0.62], [1.571, 0, 0]],
          [tubo, `#f1e3c6`, [0, 0.07, 0], [0.38, 0.1, 0.38]],
          [bola, `#fbf1da`, [0, 0.11, 0], [0.33, 0.06, 0.33]],
        ],
        cuenco: () => [
          [tallo, `#3f8f88`, [0, 0.055, 0], [0.2, 0.11, 0.2], [3.1416, 0, 0]],
          [aro, `#58aaa1`, [0, 0.11, 0], [0.13, 0.13, 0.1], [1.571, 0, 0]],
          [tubo, `#8fcbd8`, [0, 0.1, 0], [0.12, 0.01, 0.12]],
        ],
        palo: () => [
          [tallo, `#8a6242`, [0, 0.05, 0], [0.035, 0.85, 0.035], [0, 0.3, 1.571]],
          [tallo, `#9a7150`, [0.12, 0.09, 0.05], [0.022, 0.24, 0.022], [0.7, 0.3, 1.0]],
        ],
        caja: () => [
          [cubo, `#c89a63`, [0, 0.02, 0], [0.6, 0.03, 0.46]],
          [cubo, `#d2a670`, [0, 0.17, 0.225], [0.6, 0.3, 0.02]],
          [cubo, `#d2a670`, [0, 0.17, -0.225], [0.6, 0.3, 0.02]],
          [cubo, `#c0915b`, [0.295, 0.17, 0], [0.02, 0.3, 0.46]],
          [cubo, `#c0915b`, [-0.295, 0.17, 0], [0.02, 0.3, 0.46]],
          [cubo, `#ddb47f`, [0, 0.29, 0.31], [0.58, 0.015, 0.2], [0.5, 0, 0]],
          [cubo, `#ddb47f`, [0, 0.29, -0.31], [0.58, 0.015, 0.2], [-0.5, 0, 0]],
        ],
        ovillo: () => [
          [bola, `#b978a5`, [0, 0.12, 0], [0.12, 0.12, 0.12]],
          ...[0, 1, 2].map((i) => [aro, i % 2 ? `#cf94bd` : `#a5648f`, [0, 0.12, 0], [0.108, 0.108, 0.09], [i * 1.05, i * 0.7, 0]]),
          [tubo, `#b978a5`, [0.24, 0.015, 0.05], [0.009, 0.32, 0.009], [0, 0.4, 1.571]],
        ],
        rascador: () => [
          [cubo, `#9c7a56`, [0, 0.03, 0], [0.46, 0.06, 0.46]],
          [tubo, `#dcc08c`, [0, 0.38, 0], [0.07, 0.66, 0.07]],
          ...[0.14, 0.26, 0.38, 0.5, 0.62].map((y) => [aro, `#c9a96f`, [0, y, 0], [0.066, 0.066, 0.06], [1.571, 0, 0]]),
          [tubo, `#6f93a8`, [0, 0.73, 0], [0.21, 0.05, 0.21]],
        ],
        heno: () => [
          [bola, `#dcb861`, [0, 0.1, 0], [0.42, 0.2, 0.36]],
          [bola, `#e8c975`, [0.08, 0.2, 0.02], [0.26, 0.14, 0.22]],
          ...mata(20, 0.4, (o, x, z, r) => o.push([tallo, r() > 0.5 ? `#f0d78c` : `#cda64e`, [x, 0.2 - Math.hypot(x, z) * 0.35, z], [0.008, 0.24, 0.008], [r() * 3, r() * 6, r() * 3]]), 91),
        ],
        percha: () => [
          [tubo, `#8a6242`, [0, 0.03, 0], [0.2, 0.06, 0.2]],
          [tubo, `#9a7150`, [0, 0.42, 0], [0.025, 0.8, 0.025]],
          [tubo, `#b1855e`, [0, 0.8, 0], [0.028, 0.6, 0.028], [0, 0, 1.571]],
          [bolita, `#d8584a`, [0.24, 0.7, 0], [0.03, 0.05, 0.03]],
        ],
        roca: () => [
          [bola, `#a39c91`, [0, 0.08, 0], [0.5, 0.16, 0.38]],
          [bola, `#b6afa2`, [-0.1, 0.13, 0.04], [0.3, 0.12, 0.25]],
        ],
        peluche: () => [
          [bola, `#c79a6b`, [0, 0.14, 0], [0.12, 0.14, 0.1]],
          [bola, `#d2a878`, [0, 0.33, 0.01], [0.1, 0.095, 0.09]],
          [bolita, `#c79a6b`, [-0.08, 0.41, 0], [0.04, 0.04, 0.025]],
          [bolita, `#c79a6b`, [0.08, 0.41, 0], [0.04, 0.04, 0.025]],
          [bolita, `#f0dcb8`, [0, 0.31, 0.09], [0.045, 0.035, 0.03]],
          [bolita, `#33261f`, [0, 0.325, 0.12], [0.014, 0.011, 0.01]],
          [bolita, `#33261f`, [-0.038, 0.36, 0.085], [0.011, 0.011, 0.011]],
          [bolita, `#33261f`, [0.038, 0.36, 0.085], [0.011, 0.011, 0.011]],
          [bolita, `#c79a6b`, [-0.13, 0.17, 0.05], [0.045, 0.075, 0.04], [0, 0, -0.6]],
          [bolita, `#c79a6b`, [0.13, 0.17, 0.05], [0.045, 0.075, 0.04], [0, 0, 0.6]],
          [bolita, `#c79a6b`, [-0.08, 0.04, 0.1], [0.05, 0.045, 0.085]],
          [bolita, `#c79a6b`, [0.08, 0.04, 0.1], [0.05, 0.045, 0.085]],
        ],
      };
      const geos = new Map();
      const forma = (k) => (geos.has(k) || geos.set(k, hacer(FORMAS[k]())), geos.get(k));

      // ---------- Animalillos: una malla instanciada por especie, compartida por todos los rincones ----------
      const ala = (pts) => {
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pts), 3));
        g.computeVertexNormals();
        return g;
      };
      const bichos = (nombre, geo, max, mat) => {
        const m = new T.InstancedMesh(geo, mat, max);
        ((m.count = 0), (m.frustumCulled = !1), (m.name = `Rincón · ` + nombre), E.world.add(m));
        return m;
      };
      // Alas en uve: al escalar en vertical se abren y se cierran
      const matAla = new T.MeshLambertMaterial({ color: new T.Color(`#ffffff`), side: 2 });
      const mariposas = bichos(`mariposas`, ala([0, 0, 0.07, 0, 0, -0.06, -0.13, 0.1, 0.07, 0, 0, -0.06, -0.1, 0.07, -0.1, -0.13, 0.1, 0.07, 0, 0, 0.07, 0.13, 0.1, 0.07, 0, 0, -0.06, 0, 0, -0.06, 0.13, 0.1, 0.07, 0.1, 0.07, -0.1]), 24, matAla);
      const abejas = bichos(`abejas`, hacer([[bolita, `#f0b429`, [0, 0, 0], [0.026, 0.024, 0.04]], [bolita, `#3a2b1c`, [0, 0, 0.004], [0.028, 0.026, 0.01]], [bolita, `#3a2b1c`, [0, 0, 0.037], [0.018, 0.018, 0.016]], [bolita, `#f4f8ff`, [-0.03, 0.028, -0.004], [0.03, 0.004, 0.015]], [bolita, `#f4f8ff`, [0.03, 0.028, -0.004], [0.03, 0.004, 0.015]]]), 20, matV);
      const mariquitas = bichos(`mariquitas`, hacer([[bolita, `#d43c2f`, [0, 0.012, 0], [0.03, 0.024, 0.036]], [bolita, `#2a1f1c`, [0, 0.01, 0.034], [0.017, 0.015, 0.014]], [bolita, `#2a1f1c`, [-0.013, 0.031, 0], [0.007, 0.005, 0.007]], [bolita, `#2a1f1c`, [0.013, 0.031, -0.01], [0.007, 0.005, 0.007]]]), 16, matV);
      const ave = (lomo, pecho) => hacer([[bolita, lomo, [0, 0.075, 0], [0.055, 0.052, 0.085]], [bolita, pecho, [0, 0.068, 0.034], [0.046, 0.046, 0.055]], [bolita, lomo, [0, 0.13, 0.055], [0.04, 0.038, 0.04]], [bolita, `#e0a24a`, [0, 0.126, 0.1], [0.01, 0.009, 0.022]], [bolita, `#1f1a18`, [-0.029, 0.138, 0.078], [0.007, 0.007, 0.007]], [bolita, `#1f1a18`, [0.029, 0.138, 0.078], [0.007, 0.007, 0.007]], [cubo, lomo, [0, 0.085, -0.115], [0.035, 0.012, 0.09], [0.25, 0, 0]], [tubo, `#7a5a3c`, [-0.018, 0.015, 0], [0.004, 0.05, 0.004]], [tubo, `#7a5a3c`, [0.018, 0.015, 0], [0.004, 0.05, 0.004]]]);
      const pajaros = bichos(`pájaros`, ave(`#6f8fa6`, `#f2e2b8`), 12, matV);
      const petirrojos = bichos(`petirrojos`, ave(`#8b7355`, `#e0703c`), 6, matV);
      const lucesMat = new T.MeshBasicMaterial({ color: new T.Color(`#ffe9a0`), transparent: !0, opacity: 0.95, blending: T.AdditiveBlending ?? 2, depthWrite: !1 });
      const luces = bichos(`luciérnagas`, bolita, 30, lucesMat);
      const especies = [mariposas, abejas, mariquitas, pajaros, petirrojos, luces];
      const COLORES = [`#f7c64f`, `#f3f0ff`, `#8fb8f0`, `#f09a5c`].map((c) => new T.Color(c));
      const pon = (malla, x, y, z, giro, sx, sy = sx, sz = sx) => {
        if (malla.count >= malla.instanceMatrix.count) return;
        (Q.setFromAxisAngle(AY, giro), M4.compose(V.set(x, y, z), Q, S.set(sx, sy, sz)), malla.setMatrixAt(malla.count++, M4));
      };

      // ---------- Los rincones que hay cerca ----------
      const vivos = new Map(); // id -> { firma, grupo, plantas, gustos, s }
      function quitar(id) {
        const v = vivos.get(id);
        v && (E.world.remove(v.grupo), vivos.delete(id));
      }
      function montar(s, m) {
        const r = leer(m),
          k = Math.max(1, Math.min(1.6, m.look?.size ?? 1)),
          firma = JSON.stringify([r.plantas, r.gustos, s.x, s.z, s.yaw, k]),
          ya = vivos.get(s.id);
        if (ya?.firma === firma) return;
        const antes = ya ? new Set([...ya.plantas, ...ya.gustos].map((p) => p.k)) : null;
        quitar(s.id);
        if (!r.plantas.length && !r.gustos.length) return;
        const grupo = new T.Group();
        grupo.name = `Rincón de ` + (m.name ?? ``);
        const coloca = (lista, huecos) =>
          lista.map((c, i) => {
            const [x, z] = sitio(s, huecos[i], k),
              y = lv.ground(x, z),
              malla = new T.Mesh(forma(c), matV);
            (malla.position.set(x, y, z), (malla.rotation.y = s.yaw + (i % 2 ? -0.35 : 0.35)), (malla.castShadow = !0), (malla.receiveShadow = !0), grupo.add(malla));
            // Lo recién puesto brota con suavidad; lo que ya estaba, no
            return { k: c, x, y, z, malla, brota: antes && !antes.has(c) && !lv.calm?.() ? 0 : 1 };
          });
        const v = { firma, grupo, s, plantas: coloca(r.plantas, HUECO_PLANTA), gustos: coloca(r.gustos, HUECO_GUSTO) };
        for (const p of [...v.plantas, ...v.gustos]) p.brota < 1 && p.malla.scale.setScalar(0.01);
        (E.world.add(grupo), vivos.set(s.id, v));
      }

      let acc = 9,
        t = 0,
        quieto = 0;
      E.bus.on(`frame`, ({ dt = 0.016, env, player: pl }) => {
        const fuera = pl.space === `earth` && !pl.inside;
        for (const m of especies) m.count = 0;
        if (!fuera) return;
        quieto = (pl.speed ?? 0) > 0.16 ? 0 : quieto + dt;
        if ((acc += dt) > 0.7) {
          acc = 0;
          const hay = new Set();
          for (const s of api.memorials.spots()) {
            if (Math.hypot(s.x - pl.x, s.z - pl.z) > 70) continue;
            const m = api.memorials.get(s.id);
            m && (hay.add(s.id), montar(s, m));
          }
          for (const id of vivos.keys()) hay.has(id) || quitar(id);
        }
        if (!vivos.size) return;
        const calma = !!lv.calm?.();
        calma || (t += dt);
        const h = env?.hour ?? 12,
          noche = h < 6.2 || h > 20.3,
          lluvia = env?.weather === 2 || env?.weather === 3;
        for (const v of vivos.values()) {
          for (const p of [...v.plantas, ...v.gustos])
            if (p.brota < 1) {
              p.brota = Math.min(1, p.brota + dt * 0.8);
              const e = 1 - (1 - p.brota) ** 3;
              p.malla.scale.setScalar(Math.max(0.01, e));
            }
          if (Math.hypot(v.s.x - pl.x, v.s.z - pl.z) > 26) continue;
          const semilla = Math.abs(v.s.x * 13.1 + v.s.z * 7.7) % 6.28;
          for (const p of v.plantas) {
            if (p.brota < 1) continue;
            const lejos = Math.hypot(p.x - pl.x, p.z - pl.z);
            if (p.k === `lavanda` && !noche && !lluvia)
              for (let i = 0; i < 3; i++) {
                const f = semilla + i * 2.1,
                  a = t * (0.35 + i * 0.07) + f,
                  r = 0.35 + 0.25 * Math.sin(t * 0.5 + f),
                  posada = Math.sin(t * 0.23 + f) > 0.55,
                  n = mariposas.count;
                pon(mariposas, p.x + Math.cos(a) * r, p.y + (posada ? 0.6 : 0.72 + 0.16 * Math.sin(t * 1.3 + f)), p.z + Math.sin(a) * r, -a, 1, calma ? 0.7 : 0.25 + 0.95 * Math.abs(Math.sin(t * (posada ? 1.6 : 9) + f)), 1);
                mariposas.count > n && mariposas.setColorAt?.(n, COLORES[(i + Math.floor(semilla * 3)) % 4]);
              }
            else if (p.k === `romero` && !noche && !lluvia)
              for (let i = 0; i < 4; i++) {
                const f = semilla + i * 1.7,
                  a = t * 0.9 + f;
                pon(abejas, p.x + Math.sin(a) * 0.36 + Math.sin(t * 3.1 + f) * 0.05, p.y + 0.55 + 0.12 * Math.sin(t * 1.9 + f), p.z + Math.sin(a * 0.7 + f) * 0.34, a, 1);
              }
            else if (p.k === `girasol` && !noche)
              for (let i = 0; i < 2; i++) {
                const f = (t * 0.045 + i * 0.5 + semilla) % 1,
                  u = f < 0.5 ? f * 2 : 2 - f * 2,
                  [bx, bz] = i ? [0.06, -0.16] : [-0.24, 0.05],
                  g = p.malla.rotation.y,
                  a = t * 0.5 + i * 3;
                pon(mariquitas, p.x + bx * Math.cos(g) + bz * Math.sin(g) + Math.cos(a) * 0.03, p.y + 0.12 + u * 0.7, p.z - bx * Math.sin(g) + bz * Math.cos(g) + Math.sin(a) * 0.03, a, 1);
              }
            else if (p.k === `jazmin` && noche)
              for (let i = 0; i < 7; i++) {
                const f = semilla + i * 0.9,
                  a = t * 0.22 + f,
                  luz = calma ? 0.7 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.1 + f * 2));
                pon(luces, p.x + Math.cos(a) * (0.4 + (i % 3) * 0.22), p.y + 0.4 + (i % 4) * 0.24 + 0.1 * Math.sin(t * 0.7 + f), p.z + Math.sin(a * 1.2) * (0.4 + (i % 2) * 0.3), 0, 0.022 * luz + 0.006);
              }
            else if ((p.k === `fuente` || p.k === `semillas`) && !noche && !lluvia) {
              // Los pájaros se posan cuando estás tranquilo y levantan el vuelo, sin prisa, si te echas encima
              const n = p.k === `fuente` ? 2 : 1;
              p.cerca ??= 0;
              p.cerca = Math.max(0, Math.min(1, p.cerca + (lejos < 1.1 && quieto < 1.5 ? dt * 1.4 : -dt * 0.35)));
              const e = p.cerca * p.cerca * (3 - 2 * p.cerca);
              for (let i = 0; i < n; i++) {
                const f = semilla + i * 2.6,
                  salto = calma ? 0 : Math.max(0, Math.sin(t * 2.2 + f)) ** 12 * 0.05,
                  bebe = Math.sin(t * 0.8 + f) > 0.7,
                  [ox, oy, oz] = p.k === `fuente` ? [Math.cos(f) * 0.34, 0.62, Math.sin(f) * 0.34] : [0.1, 1.02, 0.09],
                  giro = Math.atan2(-ox, -oz) + Math.sin(Math.floor(t * 0.5 + f) * 2.3) * 0.5;
                e < 0.98 && pon(n === 2 ? pajaros : petirrojos, p.x + ox + e * Math.cos(f) * 4, p.y + oy + salto + e * 3.4, p.z + oz + e * Math.sin(f) * 4, giro, 1, bebe ? 0.88 : 1, 1);
              }
            }
          }
        }
        for (const m of especies) {
          m.visible = m.count > 0;
          m.instanceMatrix.needsUpdate = !0;
          m.instanceColor && (m.instanceColor.needsUpdate = !0);
        }
      });

      // ---------- Su figura se va a lo que le gustaba cuando te paras cerca ----------
      let meta = null;
      E._petGoal = (id, pos) => {
        const v = vivos.get(id);
        if (!v?.gustos.length || quieto < 1.6) return (meta = null);
        if (meta?.id !== id || !v.gustos.includes(meta.g)) {
          const cerca = v.gustos.filter((g) => Math.hypot(g.x - pos.x, g.z - pos.z) < 4.4);
          if (!cerca.length) return null;
          meta = { id, g: cerca[Math.floor(Math.random() * cerca.length)] };
        }
        const g = meta.g,
          encima = [`manta`, `cama`, `roca`, `heno`].includes(g.k),
          dx = g.x - v.s.x,
          dz = g.z - v.s.z,
          d = Math.hypot(dx, dz) || 1,
          a = encima ? 0 : 0.42;
        return { x: g.x + (dx / d) * a, z: g.z + (dz / d) * a, y: { manta: 0.05, cama: 0.1, roca: 0.2, heno: 0.2 }[g.k] ?? 0 };
      };

      // ---------- En la ficha ----------
      const lista = (ks, de) => ks.map((k) => (Array.isArray(de[k]) ? de[k][0] : de[k])).join(`, `).toLowerCase();
      function editar(m) {
        const r = leer(m),
          box = ui.show(`El rincón de ${m.name ?? `tu mascota`}`);
        const grupo = (titulo, nota, de, sel) => {
          const f = ui.el(`fieldset`, ``, `lv-rincon`);
          (f.append(ui.el(`legend`, titulo)), f.append(ui.el(`p`, nota, `muted`)));
          const d = ui.el(`div`, ``, `lv-rincon-op`);
          for (const [k, v] of Object.entries(de)) {
            const l = ui.el(`label`),
              i = ui.el(`input`);
            ((i.type = `checkbox`), (i.checked = sel.includes(k)));
            i.onchange = () => {
              if (!i.checked) return void sel.splice(sel.indexOf(k), 1);
              if (sel.length >= MAX) return ((i.checked = !1), ui.notify(`Caben cuatro. Quita uno para poner otro.`));
              sel.push(k);
            };
            const t = ui.el(`span`, Array.isArray(v) ? v[0] : v);
            Array.isArray(v) && t.append(ui.el(`small`, `Vienen ${v[1]}`.replace(`Vienen un `, `Viene un `)));
            (l.append(i, t), d.append(l));
          }
          return (f.append(d), f);
        };
        const l = ui.el(`label`, `¿Algo más que le gustara?`),
          texto = ui.el(`input`);
        ((texto.maxLength = 160), (texto.value = r.texto), (texto.placeholder = `Dormir al sol en la ventana`), l.append(texto));
        box.append(
          grupo(`Lo que le gustaba`, `Hasta cuatro. Si paseas con su figura, se irá a su lado cuando te pares cerca.`, GUSTOS, r.gustos),
          grupo(`Plantar a su alrededor`, `Hasta cuatro. Cada planta trae su propia vida. Nunca se marchitan.`, PLANTAS, r.plantas),
          l,
          ui.button(`Guardar su rincón`, () => {
            const cur = api.memorials.get(m.id);
            if (!cur) return ui.close();
            api.memorials.restyle({ ...cur, rincon: { plantas: r.plantas, gustos: r.gustos, texto: clean(texto.value.trim(), 160) } });
            ((acc = 9), ui.close(), api.memorials.focus?.(m.id), ui.notify(`Su rincón ya está listo.`));
          }, `leaf`, `primary`),
        );
      }
      const css = document.createElement(`style`);
      css.textContent = `.lv-rincon{border:0;margin:0 0 14px;padding:0;min-width:0}.lv-rincon legend{font-weight:700;padding:0}.lv-rincon p{margin:2px 0 8px}
.lv-rincon-op{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:8px}
.lv-rincon-op label{display:flex;align-items:center;gap:8px;min-height:46px;margin:0;padding:6px 10px;border:1px solid rgba(47,42,38,.2);border-radius:14px;cursor:pointer;font-size:.94rem;line-height:1.2}
.lv-rincon-op label:has(input:checked){border-color:#2f6b5f;background:rgba(47,107,95,.12)}
.lv-rincon-op input{width:20px;height:20px;margin:0;flex:none;accent-color:#2f6b5f}.lv-rincon-op small{display:block;opacity:.72;font-size:.8rem}`;
      document.head.append(css);
      E.bus.on(`card`, ({ memorial: m, mine, content }) => {
        const r = leer(m),
          hay = r.plantas.length || r.gustos.length || r.texto;
        if (!mine && !hay) return;
        const box = ui.el(`section`, ``, `lv-rc`);
        box.append(ui.el(`h3`, `Su rincón`));
        r.gustos.length && box.append(ui.el(`p`, `Le gustaba: ${lista(r.gustos, GUSTOS)}.`));
        r.texto && box.append(ui.el(`p`, r.texto));
        r.plantas.length && box.append(ui.el(`p`, `A su alrededor crecen: ${lista(r.plantas, PLANTAS)}.`));
        hay || box.append(ui.el(`p`, `Pon a su lado las cosas que le gustaban y planta algo que traiga mariposas o pájaros.`, `muted`));
        mine && box.append(ui.button(hay ? `Cambiar su rincón` : `Preparar su rincón`, () => editar(m), `leaf`, `line`));
        content.append(box);
      });
      E.rincon = { editar, vivos, PLANTAS, GUSTOS, forma, material: matV }; // para pruebas
    },
  });
})();
