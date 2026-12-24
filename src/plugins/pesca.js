// Plugin: pesca por zonas
// ------------------------------------------------------------------------------
// En cada agua vive lo suyo: el estanque del jardín, la laguna helada, el encoro y el río en
// Belesar, el Tamuxe en Acevedo, el Miño, la desembocadura de As Eiras y la ría. Se lanza el
// sedal con «Pescar», la boya se hunde y sale algo, según la zona, el mes y si es de noche.
// Todo se devuelve al agua. Lo que se ha visto queda en el cuaderno de pesca, en este navegador.
// Sin prisa ni castigo: no hace falta acertar el momento, y nada caduca.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  // forma: p pez, l largo (anguía), a plano (solla), c cangrejo, u pulpo, r rana, t tortuga, h caballito
  // [id, nombre con artículo, forma, color, color 2, cm mínimo, cm máximo, peso, {m: meses, n: 1 noche / -1 día}]
  const A = {
    carpa: [`una carpa dorada`, `p`, `#e08a3a`, `#f6e6cc`, 18, 60],
    tenca: [`una tenca`, `p`, `#5f6b34`, `#a39a4e`, 15, 45],
    ra: [`una rana verde`, `r`, `#5f9a3f`, `#d9d9a0`, 5, 9],
    sapoconcho: [`un sapoconcho`, `t`, `#4c5a34`, `#c9b04a`, 10, 19],
    salvelino: [`un salvelino`, `p`, `#4d6a78`, `#e58a5a`, 20, 55],
    espinoso: [`un espinoso`, `p`, `#8a9a94`, `#d0533c`, 3, 7],
    timalo: [`un tímalo`, `p`, `#8a8fa6`, `#7a5aa0`, 22, 48],
    blackbass: [`una perca negra`, `p`, `#5d7044`, `#d6d3ad`, 20, 55],
    lucioperca: [`una lucioperca`, `p`, `#8b8a5c`, `#e3dfc0`, 30, 80],
    carpacomun: [`una carpa grande`, `p`, `#8c7140`, `#d9bd7a`, 30, 85],
    troita: [`una troita`, `p`, `#8a7f4a`, `#e6d9a6`, 14, 48],
    boga: [`una boga`, `p`, `#a7a99a`, `#e8e6da`, 10, 28],
    escalo: [`un escalo`, `p`, `#7f8f86`, `#dfe0d2`, 8, 22],
    anguia: [`una anguía`, `l`, `#4d4a32`, `#b9a75e`, 30, 90],
    cangrexorio: [`un cangrejo de río`, `c`, `#8a3a2a`, `#c9674a`, 6, 13],
    reo: [`un reo`, `p`, `#9fa7ad`, `#eceff0`, 25, 70],
    salmon: [`un salmón`, `p`, `#7d8b96`, `#f0c9b4`, 50, 98],
    lamprea: [`una lamprea`, `l`, `#5f5a4c`, `#a8996e`, 50, 90],
    sabel: [`un sabel`, `p`, `#b7c2ca`, `#f1f4f4`, 30, 62],
    muxo: [`un muxo`, `p`, `#8b949b`, `#e4e7e6`, 20, 58],
    solla: [`una solla`, `a`, `#8a7452`, `#d98a3c`, 15, 45],
    robaliza: [`una robaliza`, `p`, `#93a0a8`, `#f2f4f2`, 28, 85],
    choco: [`un choco`, `u`, `#a8876a`, `#e9d9c0`, 10, 30],
    necora: [`una nécora`, `c`, `#5a4a44`, `#a33f2c`, 5, 9],
    polbo: [`un polbo`, `u`, `#9a5040`, `#e0a58c`, 30, 90],
    xurelo: [`un xurelo`, `p`, `#5f8a8a`, `#eaf0ee`, 14, 38],
    cabaliño: [`un cabaliño de mar`, `h`, `#d9a441`, `#f3d98f`, 6, 15],
    centola: [`una centola`, `c`, `#a8502f`, `#d98a5a`, 10, 20],
  };
  const Z = {
    estanque: { n: `Estanque del jardín`, w: `al estanque`, l: { carpa: 30, tenca: 18, ra: 20, sapoconcho: 10 } },
    hielo: { n: `Laguna helada`, w: `por el agujero del hielo`, l: { salvelino: 26, espinoso: 24, timalo: 12 } },
    encoro: { n: `Encoro de Belesar`, w: `al encoro`, l: { blackbass: 26, carpacomun: 20, lucioperca: 9, boga: 16 } },
    canon: { n: `Miño en Belesar`, w: `al Miño`, l: { troita: 26, boga: 20, escalo: 20, anguia: [12, { n: 1 }], cangrexorio: 14 } },
    tamuxe: { n: `Río Tamuxe`, w: `al Tamuxe`, l: { troita: 28, reo: 18, espinoso: 14, anguia: [12, { n: 1 }], salmon: [7, { m: [3, 4, 5, 6, 9, 10] }] } },
    baixo: { n: `Baixo Miño`, w: `al Miño`, l: { reo: 18, anguia: [16, { n: 1 }], muxo: 20, lamprea: [16, { m: [0, 1, 2, 3] }], sabel: [16, { m: [2, 3, 4, 5] }], salmon: [6, { m: [3, 4, 5, 6] }] } },
    foz: { n: `Desembocadura en As Eiras`, w: `donde el río se hace mar`, l: { solla: 24, muxo: 22, robaliza: 12, necora: 16, choco: 9 } },
    ria: { n: `Ría do Miño`, w: `a la ría`, l: { xurelo: 24, robaliza: 16, polbo: [12, { n: 1 }], centola: 10, choco: 14, cabaliño: 4 } },
  };
  E?.use({
    id: `pesca`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!lv?.agua || !T?.Group || !T.SphereGeometry) return;
      const say = (t) => E.ui?.notify?.(t);
      const TAM = lv.tamuxe?.() ?? [];

      // ---------- qué agua hay en un punto: { wl, z } o null ----------
      function agua(x, z) {
        const h = lv.hielo?.(x, z);
        if (h != null) return { wl: h, z: `hielo` };
        const a = lv.agua(x, z);
        if (a != null) return { wl: a, z: z < 200 ? `estanque` : a < -390 ? `ria` : a > -300 ? `encoro` : `canon` };
        if (x < 200 && x > -1100 && z > 4200)
          for (const q of TAM) if (Math.abs(q[0] - x) < 9 && Math.abs(q[1] - z) < 9 && Math.hypot(q[0] - x, q[1] - z) < 5) return { wl: q[2] + 0.5, z: `tamuxe` };
        if (z > 3600) {
          const w = E.rioVida?.water?.(x, z);
          if (w && w.d < w.hw + 25 && lv.ground(x, z) < w.wl - 0.1) return { wl: w.wl, z: x > 2700 ? `canon` : x > 1500 ? `baixo` : `foz` };
        }
        return null;
      }
      const cerca = (() => {
        let c = { t: 0, x: 0, z: 0, r: null };
        return (p) => {
          const now = performance.now();
          if (now - c.t < 450 && Math.abs(c.x - p.x) + Math.abs(c.z - p.z) < 0.6) return c.r;
          c = { t: now, x: p.x, z: p.z, r: null };
          const y = p.y ?? lv.ground(p.x, p.z),
            aqui = agua(p.x, p.z);
          if (aqui && aqui.z !== `hielo` && y < aqui.wl - 0.3) return null; // nadando no se pesca
          let best = null;
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2,
              ux = Math.cos(a),
              uz = Math.sin(a);
            for (const r of [1.5, 3, 4.5, 6, 7.5]) {
              if (best && r >= best.r) break;
              const w = agua(p.x + ux * r, p.z + uz * r);
              if (w && y > w.wl - 0.3 && y < w.wl + 7.5) {
                best = { r, ux, uz, wl: w.wl, z: w.z };
                break;
              }
            }
          }
          return (c.r = best);
        };
      })();

      // ---------- cuaderno ----------
      const load = () => {
        const s = E.storage.get(`pesca`, { total: 0, by: {} }) ?? {};
        return { total: s.total ?? 0, by: s.by ?? {}, cm: s.cm ?? {}, z: s.z ?? {} };
      };
      let luz;
      const noche = () => {
        if (typeof luz === `number`) return luz < 0.3;
        const h = new Date().getHours();
        return h < 7 || h > 20;
      };
      const esc = (o) => (typeof o === `number` ? [o, {}] : o);
      function elegir(zona) {
        const mo = new Date().getMonth(),
          n = noche(),
          L = Object.entries(Z[zona].l)
            .map(([id, o]) => {
              const [w, c] = esc(o);
              return [id, c.m && !c.m.includes(mo) ? 0 : c.n ? w * (n ? 1.8 : 0.5) : w];
            })
            .filter((e) => e[1] > 0),
          tot = L.reduce((a, e) => a + e[1], 0);
        let r = Math.random() * tot * 1.16; // de vez en cuando, nada
        for (const e of L) if ((r -= e[1]) <= 0) return e[0];
        return null;
      }

      // ---------- figuras ----------
      const sph = new T.SphereGeometry(1, 10, 8),
        cyl = new T.CylinderGeometry(1, 1, 1, 5),
        UP = new T.Vector3(0, 1, 0),
        mat = (c) => new T.MeshLambertMaterial({ color: c });
      const mats = { rod: mat(`#3b2d22`), line: new T.MeshBasicMaterial({ color: `#e8e8e8` }), float: mat(`#d8452f`), eye: mat(`#1c1a18`), hole: mat(`#1f3f4c`), white: mat(`#f6f4ec`) };
      const bola = (g, m, p, s, r) => {
        const o = new T.Mesh(sph, m);
        (o.position.set(...p), o.scale.set(...s), r && o.rotation.set(...r), g.add(o));
        return o;
      };
      function palo(a, b, r, m) {
        const o = new T.Mesh(cyl, m),
          d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
          L = d.length() || 0.01;
        (o.scale.set(r, L, r), o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), o.quaternion.setFromUnitVectors(UP, d.normalize()));
        return o;
      }
      // mide 1 de largo; mira hacia +x
      function figura(id) {
        const [, f, c1, c2] = A[id],
          g = new T.Group(),
          a = mat(c1),
          b = mat(c2),
          ojos = (x, y, z, r = 0.028) => [-1, 1].forEach((e) => (bola(g, mats.white, [x, y, z * e], [r, r, r * 0.6]), bola(g, mats.eye, [x + r * 0.35, y, (z + r * 0.35) * e], [r * 0.6, r * 0.6, r * 0.5])));
        g.name = `Pez`;
        if (f === `p`) {
          (bola(g, a, [0, 0.015, 0], [0.4, 0.13, 0.075]), bola(g, b, [0.02, -0.03, 0], [0.36, 0.1, 0.07]), bola(g, a, [0.02, 0.13, 0], [0.13, 0.06, 0.012], [0, 0, 0.25]));
          for (const e of [-1, 1]) (bola(g, a, [-0.45, 0.06 * e, 0], [0.1, 0.045, 0.012], [0, 0, -0.7 * e]), bola(g, b, [0.12, -0.05, 0.075 * e], [0.07, 0.03, 0.01], [0, 0.5 * e, -0.5]));
          if (id === `troita` || id === `salmon` || id === `salvelino`) for (let k = 0; k < 7; k++) for (const e of [-1, 1]) bola(g, k % 2 ? mats.float : mats.eye, [-0.24 + k * 0.075, 0.05 + 0.03 * Math.sin(k * 2.1), 0.069 * e], [0.012, 0.012, 0.008]);
          id === `blackbass` && [-1, 1].forEach((e) => bola(g, mats.eye, [0, 0.02, 0.071 * e], [0.3, 0.018, 0.008]));
          ojos(0.29, 0.035, 0.05);
        } else if (f === `l`) {
          for (let k = 0; k < 9; k++) bola(g, k % 2 ? a : mat(c1), [0.42 - k * 0.105, 0.035 * Math.sin(k * 0.9), 0.05 * Math.sin(k * 0.8)], [0.075, 0.038 - k * 0.0022, 0.036 - k * 0.0025]);
          (bola(g, b, [0.36, -0.02, 0], [0.1, 0.02, 0.026]), ojos(0.45, 0.02, 0.028, 0.012));
        } else if (f === `a`) {
          (bola(g, a, [0, 0, 0], [0.36, 0.035, 0.24]), bola(g, a, [-0.4, 0, 0], [0.1, 0.02, 0.09]), bola(g, a, [0, -0.005, 0], [0.4, 0.015, 0.29]));
          for (let k = 0; k < 8; k++) bola(g, b, [Math.sin(k * 2.4) * 0.22, 0.03, Math.cos(k * 1.7) * 0.14], [0.02, 0.01, 0.02]);
          for (const e of [0, 1]) (bola(g, mats.white, [0.24 + e * 0.02, 0.045, 0.02 + e * 0.07], [0.022, 0.022, 0.022]), bola(g, mats.eye, [0.25 + e * 0.02, 0.06, 0.02 + e * 0.07], [0.012, 0.012, 0.012]));
        } else if (f === `c`) {
          bola(g, a, [0, 0, 0], [0.22, 0.1, id === `cangrexorio` ? 0.1 : 0.27]);
          id === `cangrexorio` && [0, 1, 2, 3].forEach((k) => bola(g, k % 2 ? a : b, [-0.22 - k * 0.075, -0.01 * k, 0], [0.06, 0.06 - k * 0.008, 0.08 - k * 0.012]));
          for (const e of [-1, 1]) {
            (g.add(palo([0.12, 0, 0.12 * e], [0.34, 0.03, 0.26 * e], 0.022, a)), bola(g, b, [0.42, 0.04, 0.24 * e], [0.1, 0.05, 0.045], [0, 0.4 * e, 0]));
            for (let k = 0; k < 3; k++) g.add(palo([0.05 - k * 0.09, 0, 0.12 * e], [0.04 - k * 0.13, -0.09, 0.42 * e], 0.014, a));
          }
          ojos(0.2, 0.1, 0.06, 0.026);
          id === `centola` && [0, 1, 2, 3, 4].forEach((k) => bola(g, b, [-0.12 + k * 0.06, 0.09, 0.09 * Math.sin(k * 2.2)], [0.02, 0.03, 0.02]));
        } else if (f === `u`) {
          bola(g, a, [0.16, 0.08, 0], [0.2, 0.15, 0.14]);
          for (let k = 0; k < 8; k++) {
            const q = (k / 8) * Math.PI * 2,
              y = Math.cos(q) * 0.09,
              z = Math.sin(q) * 0.13;
            (g.add(palo([-0.02, y * 0.6, z * 0.6], [-0.24, y - 0.02, z * 1.5], 0.028, k % 2 ? a : b)), g.add(palo([-0.24, y - 0.02, z * 1.5], [-0.46, y + 0.05 * Math.sin(k), z * 1.2], 0.018, k % 2 ? a : b)));
          }
          ojos(0.06, 0.12, 0.11, 0.035);
        } else if (f === `r`) {
          (bola(g, a, [0, 0, 0], [0.28, 0.16, 0.2]), bola(g, b, [0.05, -0.05, 0], [0.24, 0.12, 0.17]), bola(g, a, [0.22, 0.07, 0], [0.16, 0.1, 0.16]));
          for (const e of [-1, 1]) (bola(g, a, [-0.16, -0.05, 0.2 * e], [0.18, 0.05, 0.06], [0, 0.5 * e, 0]), bola(g, a, [0.16, -0.12, 0.17 * e], [0.04, 0.1, 0.04]), bola(g, a, [0.22, 0.16, 0.09 * e], [0.06, 0.06, 0.05]));
          ojos(0.26, 0.17, 0.11, 0.04);
        } else if (f === `t`) {
          (bola(g, a, [0, 0.04, 0], [0.34, 0.19, 0.28]), bola(g, b, [0, -0.04, 0], [0.32, 0.07, 0.26]), bola(g, a, [0.42, 0.04, 0], [0.11, 0.075, 0.075]));
          for (const e of [-1, 1]) for (const x of [0.2, -0.22]) bola(g, a, [x, -0.08, 0.26 * e], [0.09, 0.04, 0.07]);
          for (let k = 0; k < 9; k++) bola(g, b, [Math.sin(k * 2.4) * 0.2, 0.2 - 0.03 * (k % 3), Math.cos(k * 2.4) * 0.15], [0.02, 0.012, 0.02]);
          ojos(0.46, 0.07, 0.06, 0.022);
        } else {
          // cabaliño de mar, de pie
          for (let k = 0; k < 10; k++) {
            const y = 0.3 - k * 0.085;
            bola(g, k % 2 ? b : a, [0.07 * Math.sin(k * 0.55) + (k > 7 ? 0.05 * (k - 7) : 0), y, 0], [0.085 - k * 0.006, 0.055, 0.06 - k * 0.004]);
          }
          (bola(g, a, [0.05, 0.4, 0], [0.09, 0.08, 0.065]), g.add(palo([0.1, 0.4, 0], [0.24, 0.37, 0], 0.022, b)), bola(g, b, [-0.1, 0.12, 0], [0.05, 0.08, 0.01]), bola(g, b, [0.01, 0.49, 0], [0.03, 0.05, 0.02]));
          ojos(0.08, 0.42, 0.055, 0.022);
        }
        return g;
      }

      // ---------- lanzar, picar y soltar ----------
      let P = null;
      function limpiar() {
        P?.g && E.world.remove(P.g);
        P?.g?.traverse?.((o) => o.material && !Object.values(mats).includes(o.material) && o.material.dispose?.());
        P = null;
      }
      function lanzar(fuerza) {
        const p = E.player(),
          n = p && cerca(p);
        if (!n || P) return;
        const mano = [p.x + n.ux * 0.35, p.y + 1.15, p.z + n.uz * 0.35],
          punta = [p.x + n.ux * 2.4, p.y + 2.3, p.z + n.uz * 2.4],
          lejos = n.z === `hielo` ? 0.4 : 2.3,
          fx = p.x + n.ux * (n.r + lejos),
          fz = p.z + n.uz * (n.r + lejos),
          g = new T.Group();
        ((g.name = `Caña de pescar`), g.add(palo(mano, punta, 0.022, mats.rod)));
        const sedal = palo(punta, [fx, n.wl, fz], 0.006, mats.line);
        n.z === `hielo` && bola(g, mats.hole, [fx, n.wl + 0.01, fz], [0.34, 0.012, 0.34]);
        const boya = bola(g, mats.float, [fx, n.wl + 0.04, fz], [0.075, 0.075, 0.075]);
        (g.add(sedal), E.world.add(g));
        P = { x: p.x, z: p.z, t: 0, fin: 3.5 + Math.random() * 5, g, boya, sedal, n, fx, fz, mano, fase: 0, fuerza };
        say(`Lanzas el sedal ${Z[n.z].w}. A ver qué pica…`);
      }
      function saca() {
        const id = P.fuerza ?? elegir(P.n.z);
        ((P.fase = 1), (P.boya.visible = P.sedal.visible = !1), (P.id = id));
        if (!id) return (say(`Nada esta vez. El agua está tranquila; puedes volver a probar.`), void (P.fin = P.t + 0.8));
        const [nom, , , , m, M] = A[id],
          cm = Math.round(m + (M - m) * Math.pow(Math.random(), 1.7)),
          s = load(),
          nueva = !s.by[id],
          mejor = cm > (s.cm[id] ?? 0);
        (s.total++, (s.by[id] = (s.by[id] ?? 0) + 1), mejor && (s.cm[id] = cm), ((s.z[P.n.z] ??= []).includes(id) || s.z[P.n.z].push(id)), E.storage.set(`pesca`, s));
        const f = figura(id),
          k = Math.min(2, Math.max(0.95, cm / 30));
        (f.scale.setScalar(k), P.g.add(f), (P.pez = f), (P.fin = P.t + 4.6));
        E.bus?.emit?.(`pesca`, { id, cm, zona: P.n.z, nueva });
        ultima = performance.now();
        say(`¡${nom[0].toUpperCase() + nom.slice(1)} de ${cm} cm!${nueva ? ` Es la primera: va a tu cuaderno.` : mejor ? ` La más grande que has visto.` : ``} Vuelve al agua con cuidado.`);
      }
      let ultima = -1e9;
      E.bus.on(`frame`, ({ dt, env }) => {
        luz = env?.light;
        if (!P) return;
        const p = E.player(),
          d = Math.min(0.1, Math.max(0, (dt ?? 16) > 1 ? (dt ?? 16) / 1000 : (dt ?? 0.016))),
          quieto = lv.calm?.();
        if (!p || p.space !== `earth` || p.inside || p.flying || Math.hypot(p.x - P.x, p.z - P.z) > 2) return (P.fase || say(`Recoges el sedal.`), limpiar());
        P.t += d;
        if (!P.fase) {
          const pica = P.fin - P.t < 1.2;
          P.boya.position.y = P.n.wl + 0.04 + (quieto ? 0 : pica ? -0.06 + 0.05 * Math.sin(P.t * 18) : 0.02 * Math.sin(P.t * 2.4));
          P.t >= P.fin && saca();
          return;
        }
        if (P.pez) {
          // sale del agua en arco, se enseña un momento y vuelve con un salto
          const T0 = P.fin - 4.6,
            u = P.t - T0,
            a = [P.fx, P.n.wl, P.fz],
            b = [P.x + P.n.ux * 0.9 - P.n.uz * 1.15, P.mano[1] + 0.75, P.z + P.n.uz * 0.9 + P.n.ux * 1.15], // a un lado, que se vea
            k = u < 0.8 ? u / 0.8 : u > 3.7 ? Math.max(0, 1 - (u - 3.7) / 0.8) : 1,
            e = k * k * (3 - 2 * k);
          P.pez.position.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e + Math.sin(e * Math.PI) * 0.9, a[2] + (b[2] - a[2]) * e);
          P.pez.rotation.set(0, Math.atan2(-P.n.uz, P.n.ux) + Math.PI / 2 + (quieto ? 0 : 0.35 * Math.sin(u * 1.6)), quieto ? 0 : 0.16 * Math.sin(u * 9) * (u > 1.6 ? 0.4 : 1));
        }
        P.t >= P.fin && limpiar();
      });

      // ---------- cuaderno de pesca ----------
      function cuaderno() {
        const ui = E.ui,
          caja = ui?.show?.(`Cuaderno de pesca`);
        if (!caja) return;
        const s = load(),
          todos = Object.keys(A).length,
          vistos = Object.keys(A).filter((i) => s.by[i]).length,
          raiz = ui.el(`div`, ``, `lv-pesca`);
        raiz.append(ui.el(`p`, vistos ? `${vistos} de ${todos} animales. Todos han vuelto al agua.` : `Acércate a cualquier orilla y toca «Pescar». En cada agua vive lo suyo.`));
        for (const [z, q] of Object.entries(Z)) {
          const ids = Object.keys(q.l),
            v = ids.filter((i) => s.by[i]);
          raiz.append(ui.el(`h3`, `${q.n} · ${v.length} de ${ids.length}`));
          const ul = ui.el(`ul`);
          for (const i of ids) {
            const li = ui.el(`li`),
              [nom, , c1, c2] = A[i],
              dot = ui.el(`i`),
              si = s.by[i],
              t = nom.replace(/^una? /, ``);
            (dot.style.background = si ? `linear-gradient(120deg, ${c1} 55%, ${c2} 56%)` : `currentColor`), si || li.classList.add(`no`);
            li.append(dot, ui.el(`strong`, si ? t[0].toUpperCase() + t.slice(1) : `Aún sin ver`), ui.el(`span`, si ? (s.cm[i] ? `hasta ${s.cm[i]} cm · ` : ``) + (si === 1 ? `una vez` : `${si} veces`) : pista(q.l[i])));
            ul.append(li);
          }
          raiz.append(ul);
        }
        caja.append(raiz);
      }
      function pista(o) {
        const [, c] = esc(o),
          M = [`enero`, `febrero`, `marzo`, `abril`, `mayo`, `junio`, `julio`, `agosto`, `septiembre`, `octubre`, `noviembre`, `diciembre`];
        return c.m ? `sale en ${c.m.slice(0, -1).map((m) => M[m]).join(`, `)} y ${M[c.m[c.m.length - 1]]}` : c.n ? `más fácil de noche` : ``;
      }
      const css = document.createElement(`style`);
      css.textContent = `
.lv-pesca h3{margin:18px 0 6px;font-size:1rem}
.lv-pesca ul{list-style:none;margin:0;padding:0}
.lv-pesca li{display:flex;align-items:center;gap:10px;min-height:40px;border-top:1px solid color-mix(in srgb,currentColor 12%,transparent)}
.lv-pesca li i{flex:none;width:26px;height:14px;border-radius:50%}
.lv-pesca li span{margin-left:auto;opacity:.72;font-size:.86rem;text-align:right}
.lv-pesca li.no{opacity:.62}.lv-pesca li.no i{opacity:.22}`;
      document.head.append(css);

      E.actions?.add({
        id: `pesca-lanzar`,
        radius: 7.6,
        label: `Pescar`,
        distance: (p) => {
          if (P || !p || p.space !== `earth` || p.inside || p.deck || p.flying || p.boat) return 1 / 0;
          const n = cerca(p);
          return n ? Math.max(2, n.r) : 1 / 0;
        },
        run: () => lanzar(),
      });
      // justo después de una captura, el botón enseña el cuaderno unos segundos
      E.actions?.add({
        id: `pesca-cuaderno`,
        radius: 4,
        label: `Ver el cuaderno de pesca`,
        distance: () => (P?.fase === 1 && P.id ? 0.4 : 1 / 0),
        run: cuaderno,
      });
      E.settings?.add?.(() => {
        const b = E.ui?.el?.(`button`, `Cuaderno de pesca`);
        if (!b) return [];
        ((b.type = `button`), (b.onclick = cuaderno));
        return [b];
      });
      E.pesca = { lanzar, cuaderno, cerca: (x, z, y) => cerca({ x, z, y }), estado: () => P && { t: P.t, fase: P.fase, id: P.id, zona: P.n.z }, capturas: load, animales: A, zonas: Z, figura };
    },
  });
})();
