// Plugin: fauna del monte
// ------------------------------------------------------------------------------
// En las laderas abiertas entre la Burgueira, As Eiras y Belesar pastan manadas de
// bestas galegas: caballos pequeños, castaños y negros, de crin corta. Caminan
// despacio, bajan la cabeza a la hierba y se apartan con calma si alguien se les
// acerca a menos de unos ocho metros.
// En los bordes del monte, al amanecer y al atardecer, salen algunos corzos que
// ramonean con la cabeza baja, levantan la vista al oír pasos y se van a saltos.
// Las mariposas de día y las luciérnagas de noche ya las pone el juego alrededor del
// paseante, así que aquí no se repiten.
// Los sitios se buscan solos la primera vez que el paseante se acerca: se miden la
// pendiente, la distancia a las casas, al río y al cementerio, y se elige el claro
// más llano cerca del punto pensado para cada manada.
// Coste: ocho mallas instanciadas (cuerpo, cuello, cabeza y patas de cada especie)
// con colores por vértice; solo se mueven y se dibujan los animales a menos de 250 m.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `fauna-monte`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.InstancedMesh || !T.Matrix4 || !T.CylinderGeometry || !T.SphereGeometry || !lv?.ground || !lv.houses) return;
      const R = Math.random,
        VIEW = 250,
        CEM = { x0: 547, x1: 620, z0: 3008, z1: 3070 };

      // Puntos pensados para cada grupo; el sitio exacto se busca alrededor.
      const SITES = [
        { kind: `horse`, name: `Monte entre a Burgueira e As Eiras`, x: 1000, z: 3700, n: 6 },
        { kind: `horse`, name: `Ladeira sobre As Eiras`, x: 1350, z: 4250, n: 5 },
        { kind: `horse`, name: `Monte de Belesar`, x: 4350, z: 4950, n: 4, search: 360 },
        { kind: `deer`, name: `Borde do monte, leste da Burgueira`, x: 700, z: 3450, n: 2 },
        { kind: `deer`, name: `Borde do monte, camiño de As Eiras`, x: 1550, z: 3450, n: 1 },
        { kind: `deer`, name: `Souto sobre As Eiras`, x: 1150, z: 4050, n: 2 },
        { kind: `deer`, name: `Souto de Belesar`, x: 4250, z: 5100, n: 2, search: 320 },
      ];

      // ---------- geometría: piezas fusionadas con color por vértice ----------
      const m4 = () => new T.Matrix4();
      const tA = m4(),
        tB = m4();
      // matriz: traslada, gira en x (y luego en y) y escala
      function M(px = 0, py = 0, pz = 0, rx = 0, sx = 1, sy = 1, sz = 1, ry = 0) {
        const m = m4().makeTranslation(px, py, pz);
        ry && m.multiply(tA.makeRotationY(ry));
        rx && m.multiply(tA.makeRotationX(rx));
        return m.multiply(tA.makeScale(sx, sy, sz));
      }
      const sph = (w, h) => new T.SphereGeometry(1, w, h);
      // cilindro con la base en el origen y la punta hacia +y (o hacia -y si down)
      const cyl = (rt, rb, h, seg, open, down) => {
        const g = new T.CylinderGeometry(rt, rb, h, seg, 1, !!open);
        g.translate(0, down ? -h / 2 : h / 2, 0);
        return g;
      };
      function merge(parts) {
        const P = [],
          N = [],
          C = [],
          I = [];
        for (const [g, m, c] of parts) {
          m && g.applyMatrix4(m);
          const p = g.attributes.position,
            n = g.attributes.normal,
            k = P.length / 3;
          for (let i = 0; i < p.count; i++) {
            P.push(p.getX(i), p.getY(i), p.getZ(i));
            N.push(n.getX(i), n.getY(i), n.getZ(i));
            C.push(c[0], c[1], c[2]);
          }
          if (g.index) for (const i of g.index.array) I.push(i + k);
          else for (let i = 0; i < p.count; i++) I.push(i + k);
          g.dispose?.();
        }
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
        g.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(N), 3));
        g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(C), 3));
        g.setIndex(I);
        return g;
      }

      // colores en sRGB, pasados al espacio de trabajo del juego como hace Color
      const rgb = (hex) => {
        const c = new T.Color(hex);
        return [c.r, c.g, c.b];
      };
      // Proporciones de cada especie (en metros, de pie, el morro hacia +z).
      const W = [1, 1, 1],
        DARK = rgb(`#2a211b`);
      const SPEC = {
        horse: {
          // la capa sale del color de cada animal: aquí la capa es blanca y la crin oscura
          shoulder: [0, 1.04, 0.46],
          neckL: 0.62,
          rest: 0.55,
          graze: 2.3,
          headRest: 2.4,
          headGraze: 2.95,
          hips: [
            [0.15, 0.82, 0.42],
            [-0.15, 0.82, 0.42],
            [0.15, 0.84, -0.46],
            [-0.15, 0.84, -0.46],
          ],
          walk: 4.2,
          body: () =>
            merge([
              [sph(8, 6), M(0, 0.98, -0.02, 0, 0.3, 0.33, 0.66), W],
              [sph(6, 4), M(0, 1.0, -0.46, 0, 0.27, 0.3, 0.26), W],
              [sph(6, 4), M(0, 1.0, 0.4, 0, 0.25, 0.3, 0.26), W],
              [cyl(0.07, 0.035, 0.58, 5, !0, !0), M(0, 1.1, -0.68, 0.35), DARK],
            ]),
          neck: () =>
            merge([
              [cyl(0.11, 0.16, 0.62, 6, !0), null, W],
              [cyl(0.045, 0.07, 0.6, 4, !0), M(0, 0.03, -0.12, 0, 0.5, 1, 1), DARK],
            ]),
          head: () =>
            merge([
              [cyl(0.065, 0.11, 0.5, 6), null, W],
              [sph(5, 4), M(0, 0.5, 0, 0, 0.075, 0.06, 0.08), rgb(`#6e6058`)],
              [cyl(0, 0.035, 0.13, 4), M(0.055, 0.05, -0.08, -2.65), W],
              [cyl(0, 0.035, 0.13, 4), M(-0.055, 0.05, -0.08, -2.65), W],
              [cyl(0.03, 0.05, 0.14, 4, !0), M(0, 0.02, -0.07, -1.9, 0.6, 1, 1), DARK],
            ]),
          leg: () =>
            merge([
              [cyl(0.045, 0.065, 0.7, 5, !0, !0), null, W],
              [cyl(0.055, 0.05, 0.12, 5, !0, !0), M(0, -0.7, 0), DARK],
            ]),
        },
        deer: {
          // corzo: colores reales en los vértices (pardo rojizo, culera blanca, morro negro)
          shoulder: [0, 0.78, 0.28],
          neckL: 0.42,
          rest: 0.38,
          graze: 2.5,
          headRest: 2.45,
          headGraze: 3.1,
          hips: [
            [0.08, 0.58, 0.27],
            [-0.08, 0.58, 0.27],
            [0.08, 0.6, -0.3],
            [-0.08, 0.6, -0.3],
          ],
          walk: 6.5,
          body: () => {
            const c = rgb(`#8a5530`);
            return merge([
              [sph(8, 6), M(0, 0.7, 0, 0, 0.17, 0.2, 0.4), c],
              [sph(6, 4), M(0, 0.72, -0.28, 0, 0.16, 0.19, 0.17), c],
              [sph(5, 4), M(0, 0.74, -0.41, 0, 0.11, 0.13, 0.06), rgb(`#efe9dc`)],
            ]);
          },
          neck: () => merge([[cyl(0.05, 0.08, 0.42, 6, !0), null, rgb(`#84512e`)]]),
          head: () => {
            const c = rgb(`#8c5732`);
            return merge([
              [cyl(0.034, 0.07, 0.26, 6), null, c],
              [sph(4, 3), M(0, 0.26, 0, 0, 0.036, 0.03, 0.04), rgb(`#1a1514`)],
              [cyl(0, 0.045, 0.14, 4), M(0.05, 0.04, -0.05, -2.5, 1, 1, 0.6, -0.5), c],
              [cyl(0, 0.045, 0.14, 4), M(-0.05, 0.04, -0.05, -2.5, 1, 1, 0.6, 0.5), c],
            ]);
          },
          // cuernas cortas solo para los machos (malla aparte con la misma matriz que la cabeza)
          antler: () => {
            const c = rgb(`#5e4a36`),
              P = [];
            for (const s of [1, -1]) {
              P.push([cyl(0.01, 0.015, 0.2, 3, !0), M(s * 0.03, 0.03, -0.06, -2.7, 1, 1, 1, s * -0.25), c]);
              P.push([cyl(0.006, 0.01, 0.08, 3, !0), M(s * 0.035, -0.01, -0.13, -1.9), c]);
            }
            return merge(P);
          },
          leg: () =>
            merge([
              [cyl(0.022, 0.032, 0.5, 5, !0, !0), null, rgb(`#7a4a2a`)],
              [cyl(0.026, 0.022, 0.06, 4, !0, !0), M(0, -0.5, 0), DARK],
            ]),
        },
      };

      // ---------- mallas instanciadas (se crean al primer uso) ----------
      const MAXH = 20,
        MAXD = 10,
        mesh = {};
      let built = !1,
        tris = 0;
      function build() {
        built = !0;
        const mat = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: !0 });
        const mk = (name, geo, n, shadow) => {
          const m = new T.InstancedMesh(geo, mat, n);
          m.count = 0;
          m.frustumCulled = !1;
          m.castShadow = !!shadow;
          m.receiveShadow = !1;
          m.name = name;
          m.visible = !1;
          tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
          E.world.add(m);
          return m;
        };
        for (const [k, s] of Object.entries(SPEC)) {
          const n = k === `horse` ? MAXH : MAXD;
          mesh[k] = {
            body: mk(`Fauna ${k} cuerpo`, s.body(), n, !0),
            neck: mk(`Fauna ${k} cuello`, s.neck(), n, !0),
            head: mk(`Fauna ${k} cabeza`, s.head(), n),
            leg: mk(`Fauna ${k} patas`, s.leg(), n * 4),
          };
          s.antler && (mesh[k].antler = mk(`Fauna ${k} cuernas`, s.antler(), n));
        }
      }
      // triángulos de un animal completo (para el informe del panel)
      const perAnimal = () => {
        const out = {};
        for (const [k, g] of Object.entries(mesh)) {
          const t = (m) => (m ? (m.geometry.index ? m.geometry.index.count : 0) / 3 : 0);
          out[k] = t(g.body) + t(g.neck) + t(g.head) + 4 * t(g.leg) + t(g.antler);
        }
        return out;
      };

      // ---------- terreno: casas, río y cementerio ----------
      let houseGrid = null,
        riverS = null;
      const CELL = 40;
      function prepTerrain() {
        houseGrid = new Map();
        for (const h of lv.houses() ?? []) {
          const [, , , x, z, w, d] = h,
            key = Math.floor(x / CELL) + `,` + Math.floor(z / CELL);
          (houseGrid.get(key) ?? (houseGrid.set(key, []), houseGrid.get(key))).push([x, z, Math.max(w || 6, d || 6) * 0.6]);
        }
        riverS = (lv.river?.() ?? []).map((s) => [s.x, s.z, s.hw]);
      }
      // distancia al borde de la casa más cercana (hasta ~60 m; más allá devuelve 99)
      function houseGap(x, z) {
        const cx = Math.floor(x / CELL),
          cz = Math.floor(z / CELL);
        let m = 99;
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++)
            for (const [hx, hz, r] of houseGrid.get(cx + i + `,` + (cz + j)) ?? []) m = Math.min(m, Math.hypot(hx - x, hz - z) - r);
        return m;
      }
      function houseFar(x, z, lim, list) {
        let m = lim;
        for (const [hx, hz, r] of list) m = Math.min(m, Math.hypot(hx - x, hz - z) - r);
        return m;
      }
      function riverGap(x, z, list = riverS) {
        let m = 1e9;
        for (const [sx, sz, hw] of list) m = Math.min(m, Math.hypot(sx - x, sz - z) - hw);
        return m;
      }
      // Agua del cañón de Belesar (encoro y río): viene en celdas de 10 m en __LV_RS.
      const RS = globalThis.__LV_RS,
        RSX = 3600,
        RSZ = 300;
      let rsRows = null;
      function rsWater(x, z, m) {
        if (!RS?.step) return !1;
        if (!rsRows) {
          rsRows = new Map();
          for (const runs of [RS.resRuns ?? [], RS.rivRuns ?? []])
            for (let k = 0; k + 2 < runs.length; k += 3)
              (rsRows.get(runs[k]) ?? (rsRows.set(runs[k], []), rsRows.get(runs[k]))).push([runs[k + 1], runs[k + 1] + runs[k + 2] - 1]);
        }
        const st = RS.step,
          i = Math.floor((z - RSZ) / st),
          j = Math.floor((x - RSX) / st),
          r = Math.ceil(m / st);
        if (i < -r || j < -r || i > RS.h + r || j > RS.w + r) return !1;
        for (let a = i - r; a <= i + r; a++) for (const [c0, c1] of rsRows.get(a) ?? []) if (c1 >= j - r && c0 <= j + r) return !0;
        return !1;
      }
      const inCem = (x, z, mg = 10) => x > CEM.x0 - mg && x < CEM.x1 + mg && z > CEM.z0 - mg && z < CEM.z1 + mg;
      const slope = (x, z) =>
        Math.hypot(lv.ground(x + 3, z) - lv.ground(x - 3, z), lv.ground(x, z + 3) - lv.ground(x, z - 3)) / 6;
      // ¿puede pisar aquí un animal?
      function free(x, z, kind, site) {
        if (inCem(x, z, 6)) return !1;
        if (Math.hypot(x - site.x, z - site.z) > site.roam) return !1;
        if (houseGap(x, z) < (kind === `horse` ? 18 : 14)) return !1;
        if (riverGap(x, z, site.river) < 14 || rsWater(x, z, 12)) return !1;
        return slope(x, z) < (kind === `horse` ? 0.45 : 0.7);
      }

      // Busca el claro para un grupo alrededor de su punto pensado. Va por columnas, una
      // por fotograma, para que la búsqueda no dé tirones al acercarse.
      function resolve(site) {
        const g = resolveGen(site);
        while (!g.next().done);
      }
      function* resolveGen(site) {
        site.tried = !0;
        houseGrid || prepTerrain();
        const near = [];
        for (const l of houseGrid.values()) for (const h of l) Math.hypot(h[0] - site.px, h[1] - site.pz) < 520 && near.push(h);
        site.river = riverS.filter((s) => Math.hypot(s[0] - site.px, s[1] - site.pz) < 900 + s[2]);
        const horse = site.kind === `horse`;
        let best = null;
        for (let dx = -site.search; dx <= site.search; dx += 20) {
          yield;
          for (let dz = -site.search; dz <= site.search; dz += 20) {
            const x = site.px + dx,
              z = site.pz + dz,
              off = Math.hypot(dx, dz);
            if (off > site.search || inCem(x, z, 40)) continue;
            // primero lo barato (casas y agua) y después el terreno
            const hg = houseFar(x, z, 200, near);
            if (hg < (horse ? 70 : 55)) continue;
            const rg = riverGap(x, z, site.river);
            if (rg < (horse ? 60 : 40) || rsWater(x, z, horse ? 50 : 35)) continue;
            const g = lv.ground(x, z);
            if (!Number.isFinite(g) || g === 0) continue;
            const s = slope(x, z);
            if (horse ? s > 0.22 : s < 0.1 || s > 0.42) continue;
            // alrededor también tiene que ser pisable
            let ok = !0,
              rough = 0;
            for (let k = 0; k < 6 && ok; k++) {
              const a = (k / 6) * Math.PI * 2,
                rr = horse ? 22 : 14,
                sx = x + Math.cos(a) * rr,
                sz = z + Math.sin(a) * rr,
                ss = slope(sx, sz);
              rough += ss;
              ok = ss < (horse ? 0.35 : 0.6) && houseFar(sx, sz, 200, near) > 30 && !inCem(sx, sz, 8) && !rsWater(sx, sz, 15);
            }
            if (!ok) continue;
            const score = horse ? s * 60 + rough * 12 + Math.abs(Math.min(hg, 200) - 150) * 0.03 + off * 0.012 : Math.abs(s - 0.25) * 30 + off * 0.015 + Math.abs(Math.min(hg, 200) - 90) * 0.02;
            if (!best || score < best.score) best = { x, z, score };
          }
        }
        if (!best) return void (site.dead = !0);
        site.x = best.x;
        site.z = best.z;
        site.roam = horse ? 45 : 26;
        site.animals = [];
        for (let i = 0; i < site.n; i++) {
          let x = best.x,
            z = best.z;
          for (let k = 0; k < 12; k++) {
            const tx = best.x + (R() - 0.5) * (horse ? 26 : 12),
              tz = best.z + (R() - 0.5) * (horse ? 26 : 12);
            if (free(tx, tz, site.kind, site)) {
              x = tx;
              z = tz;
              break;
            }
          }
          const s = SPEC[site.kind];
          site.animals.push({
            kind: site.kind,
            x,
            z,
            y: lv.ground(x, z),
            yaw: R() * Math.PI * 2,
            v: 0,
            tx: x,
            tz: z,
            state: `graze`,
            timer: 2 + R() * 8,
            neck: s.graze,
            ph: R() * 6.28,
            seed: R() * 100,
            hop: 0,
            pitch: 0,
            // un potro pequeño en cada manada; corzos de tamaño parejo
            size: horse ? (i === site.n - 1 ? 0.66 : 0.92 + R() * 0.14) : 0.94 + R() * 0.12,
            coat: horse ? COATS[Math.floor(R() * COATS.length)] : null,
            buck: !horse && i === 0,
          });
        }
        site.shown = null;
      }
      const COATS = [`#4b2f1d`, `#3a2416`, `#2a1b13`, `#1d1917`, `#5a3820`, `#3f2a1c`].map((c) => new T.Color(c));
      const sites = SITES.map((s) => ({ search: 240, ...s, px: s.x, pz: s.z, roam: 45, tried: !1, dead: !1, animals: null }));

      // ---------- comportamiento ----------
      function pickNear(a, site, r) {
        for (let k = 0; k < 8; k++) {
          const out = Math.hypot(a.x - site.x, a.z - site.z) > site.roam * 0.8,
            k0 = out ? 0 : 0.5,
            tx = site.x + (a.x - site.x) * k0 + (R() - 0.5) * 2 * r,
            tz = site.z + (a.z - site.z) * k0 + (R() - 0.5) * 2 * r;
          if (free(tx, tz, a.kind, site)) return ((a.tx = tx), (a.tz = tz), !0);
        }
        return !1;
      }
      function pickAway(a, site, pl, dist) {
        const base = Math.atan2(a.x - pl.x, a.z - pl.z);
        for (const da of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
          const ang = base + da + (R() - 0.5) * 0.3,
            tx = a.x + Math.sin(ang) * dist,
            tz = a.z + Math.cos(ang) * dist;
          if (free(tx, tz, a.kind, { ...site, roam: site.roam + dist + 20 })) return ((a.tx = tx), (a.tz = tz), !0);
        }
        return !1;
      }
      const wrap = (d) => Math.atan2(Math.sin(d), Math.cos(d));
      // gira hacia el objetivo y avanza; devuelve true al llegar
      function steer(a, site, want, dt, turn, roamExtra) {
        const dx = a.tx - a.x,
          dz = a.tz - a.z,
          d = Math.hypot(dx, dz);
        if (d < 0.6) return ((a.v += (0 - a.v) * Math.min(1, dt * 3)), !0);
        const diff = wrap(Math.atan2(dx, dz) - a.yaw);
        a.yaw += Math.sign(diff) * Math.min(Math.abs(diff), turn * dt);
        const go = Math.abs(diff) < 1.3 ? want * (1 - Math.abs(diff) / 1.6) * Math.min(1, d / 1.5 + 0.3) : 0;
        a.v += (go - a.v) * Math.min(1, dt * (want > 3 ? 4 : 1.6));
        const nx = a.x + Math.sin(a.yaw) * a.v * dt,
          nz = a.z + Math.cos(a.yaw) * a.v * dt;
        // hacia el centro del claro siempre se puede volver, aunque se haya alejado
        const inward = Math.hypot(nx - site.x, nz - site.z) < Math.hypot(a.x - site.x, a.z - site.z),
          extra = inward ? 1e4 : roamExtra;
        if (free(nx, nz, a.kind, extra ? { ...site, roam: site.roam + extra } : site)) {
          a.x = nx;
          a.z = nz;
        } else {
          a.v = 0;
          a.tx = a.x;
          a.tz = a.z;
          return !0;
        }
        return !1;
      }
      function horse(a, site, pl, dt) {
        const d = Math.hypot(a.x - pl.x, a.z - pl.z);
        if (d < 8 && a.state !== `flee`) {
          a.state = `flee`;
          pickAway(a, site, pl, 9 + R() * 5) || pickNear(a, site, 20);
        }
        a.timer -= dt;
        let want = 0,
          neckT = SPEC.horse.graze;
        if (a.state === `flee`) {
          // se aparta al paso, sin trotar: solo una bestia asustada de cerca acelera un poco
          want = d < 5 ? 2.2 : 1.5;
          neckT = SPEC.horse.rest - 0.05;
          if (steer(a, site, want, dt, 1.8, 30)) {
            if (d < 9) pickAway(a, site, pl, 7 + R() * 4);
            else ((a.state = `look`), (a.timer = 2 + R() * 3));
          }
        } else if (a.state === `look`) {
          neckT = SPEC.horse.rest;
          steer(a, site, 0, dt, 0.6);
          a.timer < 0 && ((a.state = `graze`), (a.timer = 6 + R() * 12));
        } else if (a.state === `walk`) {
          want = 0.85;
          neckT = SPEC.horse.rest + 0.35;
          (steer(a, site, want, dt, 1.0) || a.timer < -20) && ((a.state = `graze`), (a.timer = 6 + R() * 14));
        } else {
          // pasta y de vez en cuando da un paso corto con la cabeza baja
          neckT = SPEC.horse.graze + Math.sin(pl.t * 1.7 + a.seed) * 0.05;
          if (a.tx !== a.x || a.tz !== a.z) steer(a, site, 0.35, dt, 0.8);
          if (a.timer < 0) {
            const r = R();
            if (r < 0.45) ((a.state = `walk`), (a.timer = 0), pickNear(a, site, 18));
            else if (r < 0.7) ((a.state = `look`), (a.timer = 2 + R() * 3));
            else ((a.timer = 4 + R() * 8), pickNear(a, site, 2.5));
          }
        }
        a.neck += Math.sign(neckT - a.neck) * Math.min(Math.abs(neckT - a.neck), dt * 1.4);
        a.ph += dt * a.v * SPEC.horse.walk;
        a.hop = 0;
      }
      function deer(a, site, pl, dt) {
        const d = Math.hypot(a.x - pl.x, a.z - pl.z),
          S = SPEC.deer;
        if (d < 22 && a.state !== `bound`) {
          a.state = `bound`;
          a.timer = 7;
          pickAway(a, site, pl, 40 + R() * 15) || pickAway(a, site, pl, 22);
        } else if (d < 40 && (a.state === `graze` || a.state === `walk`)) {
          a.state = `alert`;
          a.timer = 2.5 + R() * 2;
        }
        a.timer -= dt;
        let neckT = S.graze;
        if (a.state === `bound`) {
          neckT = S.rest - 0.15;
          const done = steer(a, site, 7, dt, 3.5, 70);
          if (done || a.timer < 0) {
            if (d < 26) pickAway(a, site, pl, 25 + R() * 10), (a.timer = 4);
            else ((a.state = `alert`), (a.timer = 3 + R() * 3));
          }
        } else if (a.state === `alert`) {
          // mira hacia los pasos, quieto
          neckT = S.rest - 0.1;
          const diff = wrap(Math.atan2(pl.x - a.x, pl.z - a.z) - a.yaw);
          d < 45 && (a.yaw += Math.sign(diff) * Math.min(Math.abs(diff), dt * 1.5));
          a.v += (0 - a.v) * Math.min(1, dt * 4);
          if (a.timer < 0) {
            if (d < 40) ((a.state = `walk`), (a.timer = 0), pickAway(a, site, pl, 12) || pickNear(a, site, 10));
            else ((a.state = `graze`), (a.timer = 4 + R() * 8));
          }
        } else if (a.state === `walk`) {
          neckT = S.rest + 0.3;
          (steer(a, site, 0.7, dt, 1.4) || a.timer < -15) && ((a.state = `graze`), (a.timer = 4 + R() * 8));
        } else {
          neckT = S.graze + Math.sin(pl.t * 2.3 + a.seed) * 0.06;
          a.v += (0 - a.v) * Math.min(1, dt * 3);
          a.timer < 0 && (R() < 0.6 ? ((a.state = `walk`), (a.timer = 0), pickNear(a, site, 9)) : (a.timer = 3 + R() * 6));
        }
        a.neck += Math.sign(neckT - a.neck) * Math.min(Math.abs(neckT - a.neck), dt * 2.2);
        a.ph += dt * a.v * (a.v > 3 ? 1.6 : S.walk);
        // a saltos: el cuerpo sube y baja con cada brinco
        const run = Math.min(1, Math.max(0, (a.v - 2) / 3));
        a.hop = Math.abs(Math.sin(a.ph * 0.5)) * 0.38 * run;
      }

      // ---------- dibujo de cada animal ----------
      const B = m4(),
        X = m4(),
        Y = m4(),
        L = [m4(), m4(), m4(), m4()],
        q = new T.Quaternion(),
        vp = new T.Vector3(),
        vs = new T.Vector3(),
        up = new T.Vector3(0, 1, 0);
      const counts = { horse: { b: 0, l: 0, a: 0 }, deer: { b: 0, l: 0, a: 0 } };
      function place(a) {
        const s = SPEC[a.kind],
          g = mesh[a.kind],
          c = counts[a.kind],
          len = (a.kind === `horse` ? 0.7 : 0.4) * a.size,
          sy = Math.sin(a.yaw),
          cy = Math.cos(a.yaw);
        // sigue la ladera: el morro sube o baja con el terreno
        const gf = lv.ground(a.x + sy * len, a.z + cy * len),
          gb = lv.ground(a.x - sy * len, a.z - cy * len);
        a.y = (gf + gb) * 0.5;
        const pitchT = -Math.atan2(gf - gb, len * 2) * 0.8 + (a.hop > 0 ? Math.sin(a.ph * 0.5) * -0.12 : 0);
        a.pitch += (pitchT - a.pitch) * 0.2;
        vp.set(a.x, a.y + a.hop, a.z);
        q.setFromAxisAngle(up, a.yaw);
        vs.set(a.size, a.size, a.size);
        B.compose(vp, q, vs).multiply(X.makeRotationX(a.pitch));
        const i = c.b++;
        g.body.setMatrixAt(i, B);
        // cuello desde la cruz
        const [sx0, sy0, sz0] = s.shoulder,
          bob = a.v > 0.2 && a.hop === 0 ? Math.sin(a.ph * 2) * 0.05 : 0,
          na = a.neck + bob;
        Y.copy(B).multiply(X.makeTranslation(sx0, sy0, sz0)).multiply(X.makeRotationX(na));
        g.neck.setMatrixAt(i, Y);
        // la cabeza se va inclinando hacia abajo al pastar
        const u = Math.min(1, Math.max(0, (a.neck - s.rest) / (s.graze - s.rest))),
          ha = s.headRest + (s.headGraze - s.headRest) * u;
        Y.copy(B)
          .multiply(X.makeTranslation(sx0, sy0 + s.neckL * Math.cos(na), sz0 + s.neckL * Math.sin(na)))
          .multiply(X.makeRotationX(ha));
        g.head.setMatrixAt(i, Y);
        if (g.antler && a.buck) g.antler.setMatrixAt(c.a++, Y);
        // patas: en diagonal al paso; delanteras y traseras juntas al saltar
        const amp = a.hop > 0 ? 0.85 : Math.min(1, a.v / 1.2) * 0.5;
        for (let k = 0; k < 4; k++) {
          const [hx, hy, hz] = s.hips[k],
            ph = a.hop > 0 ? a.ph * 0.5 + (k < 2 ? 0 : Math.PI) : a.ph + (k === 0 || k === 3 ? 0 : Math.PI),
            sw = Math.sin(ph) * amp + (a.hop > 0 ? (k < 2 ? -0.25 : 0.3) : 0);
          L[k].copy(B).multiply(X.makeTranslation(hx, hy, hz)).multiply(X.makeRotationX(sw));
          g.leg.setMatrixAt(c.l++, L[k]);
        }
        a.coat && g.body.setColorAt(i, a.coat);
        a.coat && g.neck.setColorAt(i, a.coat);
        a.coat && g.head.setColorAt(i, a.coat);
        if (a.coat) for (let k = 0; k < 4; k++) g.leg.setColorAt(c.l - 4 + k, a.coat);
      }

      // ---------- bucle ----------
      let resolvedThisFrame = !1;
      function hideAll() {
        if (!built) return;
        for (const g of Object.values(mesh)) for (const m of Object.values(g)) ((m.count = 0), (m.visible = !1));
      }
      E.bus.on(`frame`, ({ dt, t, env, player: pl }) => {
        if (!pl || pl.space !== `earth` || pl.inside) return hideAll();
        dt = Math.min(0.1, Math.max(0, dt || 0.016));
        const P = { x: pl.x, z: pl.z, t: t ?? 0 };
        // los corzos solo salen con la luz dorada del amanecer y del atardecer
        const dusk = E.fauna?.forceDusk ?? (env ? (env.golden ?? 0) > 0.3 && (env.light ?? 1) > 0.08 : !0);
        resolvedThisFrame = !1;
        for (const site of sites) {
          if (site.dead) continue;
          const dp = Math.hypot(site.px - P.x, site.pz - P.z);
          if (!site.animals) {
            // se prepara al acercarse, uno por fotograma
            if (dp < 700 && !resolvedThisFrame) {
              resolvedThisFrame = !0;
              built || build();
              site.gen ??= resolveGen(site);
              site.gen.next().done && (site.gen = null);
            }
            continue;
          }
          const dc = Math.hypot(site.x - P.x, site.z - P.z);
          if (dc > VIEW + site.roam + 60) {
            site.kind === `deer` && site.shown !== dusk && (site.shown = dusk);
            continue;
          }
          if (site.kind === `deer`) {
            // aparecen o se van solo cuando no se les ve de cerca
            if (site.shown === null || (site.shown !== dusk && dc > 90)) site.shown = dusk;
            if (!site.shown) continue;
          }
          for (const a of site.animals) {
            if (Math.hypot(a.x - P.x, a.z - P.z) > VIEW) continue;
            a.kind === `horse` ? horse(a, site, P, dt) : deer(a, site, P, dt);
            counts[a.kind].b < (a.kind === `horse` ? MAXH : MAXD) && place(a);
          }
        }
        if (!built) return;
        for (const [k, g] of Object.entries(mesh)) {
          const c = counts[k];
          g.body.count = g.neck.count = g.head.count = c.b;
          g.leg.count = c.l;
          g.antler && (g.antler.count = c.a);
          for (const m of Object.values(g)) {
            m.visible = m.count > 0;
            if (m.visible) {
              m.instanceMatrix.needsUpdate = !0;
              m.instanceColor && (m.instanceColor.needsUpdate = !0);
            }
          }
          c.b = c.l = c.a = 0;
        }
      });
      E.bus.on(`scene`, () => hideAll());

      // Para pruebas y para el panel de desarrollo.
      E.fauna = {
        forceDusk: null,
        sites,
        get built() {
          return built;
        },
        tris: () => ({ meshes: tris, perAnimal: built ? perAnimal() : null }),
        visible: () => (built ? Object.fromEntries(Object.entries(mesh).map(([k, g]) => [k, g.body.count])) : null),
        resolveAll: () => (sites.forEach((s) => s.animals || s.dead || (built || build(), (s.gen = null), resolve(s))), sites.map((s) => [s.name, s.dead ? null : [s.x, s.z]])),
      };
    },
  });
})();
