// Plugin: embarcadoiros
// ------------------------------------------------------------------------------
// Los embarcaderos del Miño (Belesar, el catamarán y la Praia das Eiras) hechos como los de
// verdad: una pasarela que baja en rampa desde la orilla, con barandillas, y un pantalán flotante
// de tablas en forma de T con norays, farolas, un banco y barcas amarradas. Se anda por todo
// (lv.tabla pone el suelo) y nadando se sube al pantalán.
// La orilla se busca sobre el terreno: cada uno arranca donde acaba la tierra firme.
// Coste: una malla por embarcadero, otra de barcas y un cartel; solo se ven de cerca.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `embarcadoiros`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.Group || !lv?.tabla || !lv.pet?.Shape || !lv.ground) return;
      E.embarcadoiros = { lista: [] };
      const hechos = E.embarcadoiros.lista;
      const azar = (n) => {
        const s = Math.sin(n * 91.7 + 47.3) * 43758.5453;
        return s - Math.floor(s);
      };
      const TABLA = [`#a98561`, `#9c7a58`, `#b08d69`, `#94724f`, `#a37f5b`],
        VIGA = `#5f452f`,
        PILOTE = `#6b5038`,
        HIERRO = `#34393c`,
        BLANCO = `#f1ede3`;

      // Barca de remos: casco de cuadernas, regala, bancos y remos. En ejes propios: x hacia proa.
      function barca(s, x, y, z, yaw, color, n, base) {
        const L = 4.3,
          EST = 9,
          sec = (i) => {
            const t = i / (EST - 1), // 0 popa, 1 proa
              w = 0.8 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.35) / 0.65, 2.3)), 0.75) * (0.82 + 0.18 * Math.min(1, t * 4)),
              alto = 0.42 + 0.26 * Math.pow(Math.abs(t - 0.42) / 0.58, 2);
            return [(t - 0.5) * L, w, alto, -0.2 + 0.16 * Math.pow(Math.max(0, t - 0.6) / 0.4, 2)];
          };
        s.place([...base(x, z, y)], [0, yaw, 0]);
        s.effects();
        for (let i = 0; i < EST - 1; i++) {
          const [xa, wa, ha, ka] = sec(i),
            [xb, wb, hb, kb] = sec(i + 1);
          for (const d of [1, -1]) {
            const q = [
              [[xa, ka, 0], [xb, kb, 0], [xb, kb + 0.1, d * wb * 0.68], [xa, ka + 0.1, d * wa * 0.68]],
              [[xa, ka + 0.1, d * wa * 0.68], [xb, kb + 0.1, d * wb * 0.68], [xb, hb, d * wb], [xa, ha, d * wa]],
            ];
            for (const [k, p] of q.entries()) s.panel(d > 0 ? p : p.reverse(), k ? color : `#6e5440`);
            s.pole([xa, ha, d * wa], [xb, hb, d * wb], 0.032, 0.032, BLANCO, 5);
          }
        }
        const [xp, wp, hp, kp] = sec(0);
        s.panel([[xp, kp, 0], [xp, kp + 0.1, wp * 0.68], [xp, hp, wp], [xp, hp, -wp], [xp, kp + 0.1, -wp * 0.68]], color);
        for (const [bx, bw] of [[-1.35, 1.24], [-0.2, 1.46], [0.85, 1.16]]) s.box([bx, 0.27, 0], [0.26, 0.045, bw], TABLA[n % 5]);
        s.box([-0.2, -0.02, 0], [2.9, 0.03, 0.62], `#8a6b4c`);
        for (const d of [1, -1]) {
          s.pole([-1.5, 0.33, d * 0.3], [1.15, 0.4, d * 0.42], 0.022, 0.022, `#c9a573`, 5);
          s.box([-1.62, 0.33, d * 0.29], [0.5, 0.02, 0.13], `#c9a573`);
        }
      }

      function cartel(texto) {
        if (typeof document === `undefined` || !T.CanvasTexture) return null;
        const c = document.createElement(`canvas`);
        ((c.width = 720), (c.height = 128));
        const g = c.getContext(`2d`);
        if (!g) return null;
        ((g.fillStyle = `#214f48`), g.fillRect(0, 0, 720, 128));
        ((g.strokeStyle = `#f1ede3`), (g.lineWidth = 5), g.strokeRect(9, 9, 702, 110));
        ((g.fillStyle = `#f7f3e8`), (g.textAlign = `center`), (g.textBaseline = `middle`), (g.font = `600 52px Georgia, serif`));
        g.fillText(texto, 360, 67, 664);
        const tx = new T.CanvasTexture(c);
        T.SRGB && (tx.colorSpace = T.SRGB);
        return new T.MeshLambertMaterial({ map: tx });
      }

      // o: { x, z, dx, dz (hacia el agua), wl, nombre, largo (pantalán), te (ancho de la T), barcas, tope (hasta dónde) }
      function hacer(o) {
        const l = Math.hypot(o.dx, o.dz) || 1,
          ux = o.dx / l,
          uz = o.dz / l,
          suelo = (a, b = 0) => lv.ground(o.x + ux * a - uz * b, o.z + uz * a + ux * b);
        // dónde acaba la tierra
        let d0 = null;
        for (let a = -30; a < 60; a += 0.5)
          if (suelo(a) < o.wl - 0.15 && suelo(a + 2) < o.wl - 0.3) {
            d0 = a;
            break;
          }
        if (d0 == null) return null;
        // arranque: tierra adentro, donde el terreno ya está arriba y casi llano
        let a0 = d0 - 1,
          alto = -1 / 0;
        for (let a = d0; a > d0 - 11; a -= 0.5) alto = Math.max(alto, suelo(a));
        alto = Math.min(alto, o.wl + 4);
        for (let a = d0 - 0.5; a > d0 - 11; a -= 0.5)
          if (Math.abs(suelo(a) - suelo(a - 1.5)) < 0.45 && suelo(a) > o.wl + (alto - o.wl) * 0.7) {
            a0 = a - 0.4;
            break;
          }
        const y0 = suelo(a0) + 0.1,
          yP = o.wl + 0.48, // tablero del pantalán
          caida = Math.max(0, y0 - yP),
          LR = Math.max(2.5, caida / 0.27),
          a1 = a0 + LR,
          fin = o.tope != null ? Math.max(a1 + 3, o.tope) : a1 + (o.largo ?? 9),
          TE = o.te ?? 11,
          AN = 1.15, // medio ancho de la pasarela
          AP = 1.45, // medio ancho del pantalán
          TW = 1.35; // medio fondo de la T
        const yaw = Math.atan2(-uz, ux);
        const base = (a, b, y) => [o.x + ux * a - uz * b, y, o.z + uz * a + ux * b];
        const g = new T.Group(),
          s = new lv.pet.Shape();
        g.name = `Embarcadoiro · ` + o.nombre;
        let n = Math.round(o.x);
        s.place(base(0, 0, 0), [0, yaw, 0]);
        s.effects();
        // --- pasarela en rampa: largueros, tablas y barandilla
        const pend = (yP - y0) / LR,
          inc = Math.atan(pend),
          yR = (a) => y0 + (a - a0) * pend;
        for (const b of [-AN + 0.12, AN - 0.12]) s.box([(a0 + a1) / 2, (y0 + yP) / 2 - 0.2, b], [LR / Math.cos(inc), 0.24, 0.13], VIGA, [0, 0, inc]);
        for (let a = a0 + 0.12; a < a1; a += 0.27) s.box([a, yR(a) - 0.035, 0], [0.235, 0.06, AN * 2 + (azar(n++) - 0.5) * 0.06], TABLA[Math.floor(azar(n) * 5)], [0, 0, inc]);
        for (const b of [-AN, AN]) {
          const N = Math.max(2, Math.round(LR / 1.7));
          for (let k = 0; k <= N; k++) {
            const a = a0 + 0.1 + ((LR - 0.2) * k) / N;
            s.pole([a, yR(a) - 0.25, b], [a, yR(a) + 1.02, b], 0.05, 0.045, PILOTE, 7);
            s.oval([a, yR(a) + 1.05, b], [0.066, 0.05, 0.066], BLANCO, void 0, 7);
          }
          s.pole([a0 + 0.1, yR(a0 + 0.1) + 0.97, b], [a1 - 0.1, yR(a1 - 0.1) + 0.97, b], 0.042, 0.042, `#8a694a`, 6);
          s.pole([a0 + 0.1, yR(a0 + 0.1) + 0.52, b], [a1 - 0.1, yR(a1 - 0.1) + 0.52, b], 0.022, 0.022, `#d8cdb4`, 5);
        }
        // apoyos de la pasarela
        for (let a = d0 + 1; a < a1 - 1; a += 3.4)
          for (const b of [-AN + 0.15, AN - 0.15]) s.pole([a, suelo(a, b) - 0.4, b], [a, yR(a) - 0.1, b], 0.09, 0.08, PILOTE, 7);
        // bordillo de piedra en tierra
        s.box([a0 - 0.32, y0 - 0.2, 0], [0.62, 0.36, AN * 2 + 0.7], `#a9a293`);
        // --- pantalán: flotadores, marco y tablas
        const losa = (x0, x1, z0, z1, aLoLargo) => {
          s.box([(x0 + x1) / 2, yP - 0.2, (z0 + z1) / 2], [x1 - x0, 0.2, z1 - z0], VIGA);
          for (const zz of [z0 + 0.35, z1 - 0.35]) for (let x = x0 + 0.8; x < x1 - 0.3; x += 2.4) s.box([x, yP - 0.42, zz], [1.7, 0.34, 0.5], `#3f5d66`);
          if (aLoLargo) for (let z = z0 + 0.13; z < z1; z += 0.27) s.box([(x0 + x1) / 2, yP - 0.035, z], [x1 - x0 + (azar(n++) - 0.5) * 0.05, 0.07, 0.235], TABLA[Math.floor(azar(n) * 5)]);
          else for (let x = x0 + 0.13; x < x1; x += 0.27) s.box([x, yP - 0.035, (z0 + z1) / 2], [0.235, 0.07, z1 - z0 + (azar(n++) - 0.5) * 0.05], TABLA[Math.floor(azar(n) * 5)]);
        };
        losa(a1, fin, -AP, AP, !1);
        losa(fin, fin + TW * 2, -TE / 2, TE / 2, !0);
        // pilotes con sombrerete, que sujetan el pantalán
        const pilote = (a, b) => {
          const y = Math.min(suelo(a, b), o.wl) - 0.8;
          s.pole([a, y, b], [a, yP + 1.05, b], 0.13, 0.12, PILOTE, 9);
          s.pole([a, yP + 1.05, b], [a, yP + 1.26, b], 0.15, 0.03, BLANCO, 9);
          s.pole([a, yP + 0.02, b], [a, yP + 0.1, b], 0.17, 0.17, HIERRO, 9);
        };
        for (const b of [-AP - 0.16, AP + 0.16]) (pilote(a1 + 0.5, b), fin - a1 > 6 && pilote((a1 + fin) / 2 + 0.4, b));
        for (const b of [-TE / 2 - 0.16, TE / 2 + 0.16]) pilote(fin + TW, b);
        // norays y defensas en el borde de fuera
        const F = fin + TW * 2;
        for (const b of [-TE * 0.36, 0, TE * 0.36]) {
          s.pole([F - 0.3, yP, b], [F - 0.3, yP + 0.24, b], 0.07, 0.07, HIERRO, 8);
          s.pole([F - 0.3, yP + 0.24, b], [F - 0.3, yP + 0.31, b], 0.12, 0.12, HIERRO, 8);
          s.pole([F + 0.07, yP - 0.42, b + 0.8], [F + 0.07, yP + 0.02, b + 0.8], 0.1, 0.1, `#22282a`, 8);
        }
        // farolas: se encienden solas al anochecer
        for (const [a, b, y] of [
          [a0 + 0.3, AN + 0.28, y0],
          [fin + 0.3, -AP - 0.35, yP],
          [fin + TW, TE / 2 - 0.35, yP],
        ]) {
          s.pole([a, y - 0.1, b], [a, y + 2.35, b], 0.05, 0.04, HIERRO, 7);
          s.box([a, y + 2.38, b], [0.26, 0.04, 0.26], HIERRO);
          s.effects(0, -2.6).box([a, y + 2.54, b], [0.18, 0.27, 0.18], `#f6e3b0`).effects();
          s.pole([a, y + 2.68, b], [a, y + 2.84, b], 0.19, 0.03, HIERRO, 6);
        }
        // banco mirando al agua, aro salvavidas y macetas
        const bz = -TE / 2 + 1.7;
        for (const k of [0, 1, 2]) s.box([fin + 0.42 + k * 0.15, yP + 0.44, bz], [0.12, 0.05, 1.7], `#8d6c4b`);
        for (const k of [0, 1]) s.box([fin + 0.3, yP + 0.64 + k * 0.17, bz], [0.05, 0.12, 1.7], `#8d6c4b`);
        for (const d of [-0.7, 0.7]) s.box([fin + 0.52, yP + 0.21, bz + d], [0.5, 0.42, 0.07], HIERRO);
        const [qx, qy, qz] = base(fin + 0.57, bz, yP + 0.465);
        (E.bancos ??= []).push([qx, qy, qz, Math.atan2(ux, uz), 0, { fijo: 1 }]); // Sentarse: mirando al río
        s.pole([a1 + 0.5, yP, -AP + 0.12], [a1 + 0.5, yP + 1.2, -AP + 0.12], 0.045, 0.045, BLANCO, 6);
        s.ring([a1 + 0.5, yP + 0.98, -AP + 0.2], 0.27, 0.065, `#d9482f`, [0, 0, 0], 16);
        for (const k of [0, 1.57, 3.14, 4.71]) s.box([a1 + 0.5 + Math.cos(k) * 0.27, yP + 0.98 + Math.sin(k) * 0.27, -AP + 0.2], [0.15, 0.15, 0.145], BLANCO, [0, 0, k]);
        for (const b of [-AN - 0.42, AN + 0.75]) {
          const y = suelo(a0 - 0.3, b);
          s.pole([a0 - 0.3, y - 0.05, b], [a0 - 0.3, y + 0.42, b], 0.2, 0.26, `#b4603f`, 9);
          for (let k = 0; k < 7; k++) s.oval([a0 - 0.3 + Math.cos(k * 0.9) * 0.16, y + 0.52 + (k % 3) * 0.05, b + Math.sin(k * 0.9) * 0.16], [0.11, 0.09, 0.11], k % 2 ? `#d8475a` : `#4f8a4a`, void 0, 6);
        }
        // cartel en la entrada
        const m = cartel(o.nombre),
          cb = -AN - 1.45;
        const yc = suelo(a0 - 0.2, cb);
        for (const d of [-1, 1]) s.pole([a0 - 0.2, yc - 0.3, cb + d], [a0 - 0.2, yc + 1.75, cb + d], 0.05, 0.05, PILOTE, 6);
        const cuerpo = s.build(lv.uniforms().lit);
        cuerpo.name = g.name;
        g.add(cuerpo);
        if (m) {
          for (const d of [0, 1]) {
            const p = new T.Mesh(new T.PlaneGeometry(2.4, 0.43), m);
            p.position.set(...base(a0 - 0.2 + (d ? 0.035 : -0.035), cb, yc + 1.5));
            p.rotation.y = yaw + (d ? Math.PI / 2 : -Math.PI / 2);
            g.add(p);
          }
        }
        // barcas amarradas, que cabecean con el agua
        const bs = new lv.pet.Shape(),
          col = [`#2f7f86`, `#c8553d`, `#3d5f8f`, `#e0b04a`, `#5b8f57`];
        const huecos = [
          [a1 + 3.4, AP + 1.15, 0],
          [a1 + 3.6, -AP - 1.15, Math.PI],
          [fin - 0.2 + TW, TE / 2 + 1.35, Math.PI / 2],
        ].filter(([a, b], i) => i < (o.barcas ?? 3) && suelo(a, b) < o.wl - 0.5 && (i === 2 || fin - a1 > 5.5));
        huecos.forEach(([a, b, r], i) => {
          barca(bs, a, o.wl + 0.12, b, yaw + r, col[(i + Math.round(Math.abs(o.x))) % 5], i, (x, z, y) => base(x, z, y));
          bs.place(base(0, 0, 0), [0, yaw, 0]);
          const lado = Math.sign(b);
          bs.line([[a + 1.7, o.wl + 0.65, b - lado * 0.2], [a + 2, o.wl + 0.42, b - lado * 0.75], [a + 2.2, yP + 0.05, b - lado * 1.25]], 0.02, `#e6dcc0`, 1, 5);
        });
        let bm = null;
        if (huecos.length) ((bm = bs.build(lv.uniforms().lit)), (bm.name = `Barcas · ` + o.nombre), g.add(bm));
        // suelo que se pisa: la entrada, la rampa, el pantalán y la T
        const P = (a, b, y) => base(a, b, y);
        lv.tabla(P(a0 - 0.9, 0, suelo(a0 - 0.9)), P(a0, 0, y0), AN + 0.2);
        lv.tabla(P(a0, 0, y0), P(a1, 0, yP), AN - 0.12, !0);
        lv.tabla(P(a1 - 0.05, 0, yP), P(fin + 0.05, 0, yP), AP);
        lv.tabla(P(fin + TW, -TE / 2, yP), P(fin + TW, TE / 2, yP), TW);
        const r = { nombre: o.nombre, g, bm, x: o.x + ux * fin, z: o.z + uz * fin, wl: o.wl, entrada: P(a0 - 1.5, 0, 0), punta: P(fin + TW, 0, yP), fuera: P(F, 0, o.wl), ux, uz, pendiente: pend };
        (E.world.add(g), hechos.push(r));
        return r;
      }

      let etapa = 0,
        cat = null;
      const pasos = [
        () => {
          const w = lv.agua(4488, 5180);
          if (w == null) return !1;
          // tres en Belesar, en los mismos sitios de siempre
          const b1 = hacer({ x: 4491, z: 5180, dx: -Math.cos(0.12), dz: -Math.sin(0.12), wl: w, nombre: `Belesar`, largo: 13, te: 15 });
          E.embarcadoiros.principal = b1;
          return !0;
        },
        () => (hacer({ x: 4538, z: 5290, dx: -Math.cos(0.1), dz: -Math.sin(0.1), wl: lv.agua(4530, 5289) ?? -326, nombre: `Belesar · A Ponte`, largo: 9, te: 10 }), !0),
        () => (hacer({ x: 4396, z: 5215, dx: Math.cos(0.1), dz: Math.sin(0.1), wl: lv.agua(4406, 5216) ?? -326, nombre: `Belesar · A Outra Banda`, largo: 8, te: 9 }), !0),
        () => {
          const R = lv.river?.() ?? [];
          let best = null;
          for (const r of R) {
            const d = Math.hypot(r.x - 2018, r.z - 5295);
            (!best || d < best.d) && (best = { r, d });
          }
          if (!best) return !1;
          const r = best.r;
          hacer({ x: r.x + r.nx * r.hw, z: r.z + r.nz * r.hw, dx: -r.nx, dz: -r.nz, wl: r.wl, nombre: `Praia das Eiras`, largo: 9, te: 10 });
          return !0;
        },
        () => {
          // los dos del catamarán de paseo: el pantalán llega justo hasta su costado
          const st = E.rioVida?.boat?.()?.stops;
          if (!st) return !1;
          for (const q of st) {
            if (!q) continue;
            const X = q.x + q.nx * q.bank,
              Z = q.z + q.nz * q.bank,
              r = hacer({ x: X, z: Z, dx: -q.nx, dz: -q.nz, wl: q.wl, nombre: `Catamarán · ${q.name}`, tope: q.bank - q.off - 4.3 - 2.7, te: 9, barcas: 2 });
            r && (q.punta = [r.punta[0], r.punta[2]]);
          }
          return !0;
        },
      ];
      let t0 = 0,
        reloj = 0;
      E.bus.on(`frame`, (e) => {
        const p = E.player(),
          on = !!p && p.space === `earth` && !p.inside && p.x > 1200 && p.z > 3600;
        for (const r of hechos) r.g.visible = on && Math.hypot(r.x - p.x, r.z - p.z) < 420;
        if (!on) return;
        const t = performance.now();
        if (t - t0 > 250 && pasos.length) {
          t0 = t;
          // uno cada vez; si a alguno aún le falta algo, prueba el siguiente
          const f = pasos.shift();
          f() || pasos.push(f);
        }
        // el catamarán grande, amarrado por fuera del embarcadero principal de Belesar
        if (!cat && E.embarcadoiros.principal) {
          const o = lv.scene().getObjectByName(`Catamarán de paseo`);
          if (o?.geometry) {
            const q = E.embarcadoiros.principal;
            cat = new T.Mesh(o.geometry, o.material);
            cat.name = `Catamarán amarrado`;
            cat.position.set(q.fuera[0] + q.ux * 4 - q.uz * 13, q.wl, q.fuera[2] + q.uz * 4 + q.ux * 13); // a un lado, para no tapar la vista
            cat.rotation.y = Math.atan2(-q.uz, q.ux) + Math.PI / 2;
            cat.castShadow = cat.receiveShadow = !0;
            q.g.add(cat);
          }
        }
        if (lv.calm?.()) return;
        reloj += Math.min(0.1, e?.dt ?? 0.016);
        hechos.forEach((r, i) => {
          if (r.g.visible && r.bm) r.bm.position.y = Math.sin(reloj * 1.1 + i) * 0.035;
        });
        cat && (cat.position.y = E.embarcadoiros.principal.wl + Math.sin(reloj * 0.8) * 0.04);
      });
    },
  });
})();
