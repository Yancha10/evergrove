// Plugin: Ribeira Sacra (Belesar)
// ------------------------------------------------------------------------------
// Al este de Burgueira, el cañón del Miño en Belesar tiene su relieve real (lo pone el
// juego con src/ext/terreno-ribeira.js). Este plugin dibuja el agua del embalse y del río,
// la presa de Belesar en arco, la central al pie y el pretil de la coronación.
// Solo se ve en la Tierra y fuera de las casas.
// Coste: dos mallas de agua, una de la presa y unas pocas cajas.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `ribeira-sacra`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv,
        D = globalThis.__LV_RS;
      if (!T?.BufferGeometry || !lv || !D) return;
      const X0 = 3600,
        Z0 = 300,
        S = D.step;
      const group = new T.Group();
      group.name = `Ribeira Sacra`;
      group.visible = !1;
      E.world.add(group);
      const geo = (pos, idx) => {
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pos), 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };
      const mat = (c, o) => new T.MeshLambertMaterial({ color: new T.Color(c), ...(o ?? {}) });
      // Agua: una franja por cada tramo seguido de celdas mojadas.
      function water(runs, y, color) {
        const p = [],
          ix = [];
        for (let q = 0; q < runs.length; q += 3) {
          const i = runs[q],
            c = runs[q + 1],
            n = runs[q + 2],
            x0 = X0 + (c - 0.6) * S,
            x1 = X0 + (c + n - 0.4) * S,
            z0 = Z0 + (i - 0.6) * S,
            z1 = Z0 + (i + 0.6) * S,
            k = p.length / 3;
          p.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
          ix.push(k, k + 2, k + 1, k, k + 3, k + 2);
        }
        const m = new T.Mesh(geo(p, ix), mat(color, { transparent: !0, opacity: 0.9 }));
        m.name = `Agua`;
        return m;
      }
      group.add(water(D.resRuns, D.res + 0.05, `#2f5e63`), water(D.rivRuns, D.riv + 0.05, `#3a6b63`));
      // Presa de Belesar (1963): bóveda de hormigón trazada en el satélite de Google Maps, con la
      // carretera de la coronación, los pretiles, las compuertas del aliviadero en el estribo
      // izquierdo y su rápida bajando por la ladera, y la torre de toma en el embalse.
      const P = D.dam.map(([z, x]) => [X0 + x, Z0 + z]);
      const N = P.length - 1;
      const top = D.res + 3.2,
        base = D.riv - 8,
        p = [],
        ix = [];
      // normal hacia aguas abajo: lejos del embalse (el embalse queda al noroeste)
      const nrm = (k) => {
        const a = P[Math.max(0, k - 1)],
          b = P[Math.min(N, k + 1)],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          L = Math.hypot(dx, dz) || 1;
        let nx = dz / L,
          nz = -dx / L;
        if (nx * 1 + nz * 1 < 0) ((nx = -nx), (nz = -nz));
        return [nx, nz];
      };
      for (let k = 0; k <= N; k++) {
        const [x, z] = P[k],
          [nx, nz] = nrm(k),
          // la bóveda: 4 m arriba en cada lado de la carretera, y el talud de aguas abajo hasta
          // unos 34 m de espesor en el cauce; en los estribos se hace más delgada
          ab = k === 0 || k === N ? 0.45 : 1,
          dn = 4.6 + 30 * ab;
        p.push(x - nx * 4.6, top, z - nz * 4.6, x + nx * 4.6, top, z + nz * 4.6, x - nx * 4.6, base, z - nz * 4.6, x + nx * dn, base, z + nz * dn);
        if (k) {
          const a = (k - 1) * 4,
            b = k * 4;
          ix.push(a, b, a + 1, b, b + 1, a + 1); // coronación
          ix.push(a + 1, b + 1, a + 3, b + 1, b + 3, a + 3); // paramento de aguas abajo
          ix.push(a, a + 2, b, b, a + 2, b + 2); // paramento de aguas arriba
        }
      }
      const dam = new T.Mesh(geo(p, ix), mat(`#cfcabf`));
      dam.name = `Presa de Belesar`;
      group.add(dam);
      // Juntas verticales entre bloques en el paramento de aguas abajo (bandas más oscuras)
      {
        const jp = [],
          ji = [];
        for (let k = 1; k < N; k++) {
          const [x, z] = P[k],
            [nx, nz] = nrm(k);
          for (let s = 0; s < 6; s++) {
            const t0 = s / 6,
              t1 = (s + 1) / 6,
              o0 = 4.65 + 30 * t0,
              o1 = 4.65 + 30 * t1,
              y0 = top - (top - base) * t0,
              y1 = top - (top - base) * t1,
              tx = -nz * 0.35,
              tz = nx * 0.35,
              q = jp.length / 3;
            jp.push(x + nx * o0 - tx, y0, z + nz * o0 - tz, x + nx * o0 + tx, y0, z + nz * o0 + tz, x + nx * o1 + tx, y1, z + nz * o1 + tz, x + nx * o1 - tx, y1, z + nz * o1 - tz);
            ji.push(q, q + 1, q + 2, q, q + 2, q + 3, q, q + 2, q + 1, q, q + 3, q + 2);
          }
        }
        group.add(new T.Mesh(geo(jp, ji), mat(`#b3ada2`)));
      }
      // Carretera de la coronación (asfalto con raya), pretiles y farolas
      {
        const rp = [],
          ri = [],
          wp = [],
          wi = [];
        for (let k = 0; k <= N; k++) {
          const [x, z] = P[k],
            [nx, nz] = nrm(k);
          rp.push(x - nx * 3.3, top + 0.06, z - nz * 3.3, x + nx * 3.3, top + 0.06, z + nz * 3.3);
          if (k) {
            const a = (k - 1) * 2,
              b = k * 2;
            ri.push(a, b, a + 1, b, b + 1, a + 1);
          }
          for (const o of [-4.1, 4.1]) wp.push(x + nx * o, top, z + nz * o, x + nx * o, top + 1.1, z + nz * o);
          if (k) {
            const a = (k - 1) * 4,
              b = k * 4;
            for (const c of [0, 2]) wi.push(a + c, b + c, a + c + 1, b + c, b + c + 1, a + c + 1, a + c, a + c + 1, b + c, b + c, a + c + 1, b + c + 1);
          }
        }
        group.add(new T.Mesh(geo(rp, ri), mat(`#4d4d4f`)));
        group.add(new T.Mesh(geo(wp, wi), mat(`#e6e2d8`)));
        const lamp = new T.Group();
        for (let k = 1; k < N; k += 2) {
          const [x, z] = P[k],
            [nx, nz] = nrm(k),
            pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.12, 6, 6), mat(`#5f6468`)),
            head = new T.Mesh(new T.BoxGeometry(0.9, 0.22, 0.4), mat(`#f2e6c0`, { emissive: new T.Color(`#5a4a20`) }));
          pole.position.set(x + nx * 3.9, top + 3, z + nz * 3.9);
          head.position.set(x + nx * 3.5, top + 6, z + nz * 3.5);
          lamp.add(pole, head);
        }
        group.add(lamp);
      }
      // Central al pie de la presa y nave de transformadores
      const box = (cx, cz, w, d, h, yaw, color, y0) => {
        const c = Math.cos(yaw),
          s = Math.sin(yaw),
          pts = [];
        for (const [a, b] of [
          [-w / 2, -d / 2],
          [w / 2, -d / 2],
          [w / 2, d / 2],
          [-w / 2, d / 2],
        ])
          pts.push([cx + a * c - b * s, cz + a * s + b * c]);
        const pp = [],
          ii = [];
        for (const [x, z] of pts) pp.push(x, y0, z);
        for (const [x, z] of pts) pp.push(x, y0 + h, z);
        ii.push(4, 6, 5, 4, 7, 6);
        for (let k = 0; k < 4; k++) {
          const n = (k + 1) % 4;
          ii.push(k, n, n + 4, k, n + 4, k + 4);
        }
        const m = new T.Mesh(geo(pp, ii), mat(color));
        group.add(m);
        return m;
      };
      let built = !1;
      function late() {
        if (built) return;
        const X = D.damX ?? {},
          [px, pz] = X.ph ?? [5448, 1290];
        const g = lv.ground?.(px, pz);
        if (!Number.isFinite(g) || g === 0) return;
        built = !0;
        // Central de Belesar junto al estribo derecho (nave alargada en su explanada, como en el
        // satélite) y el parque de transformadores
        const y0 = g - 1.5;
        box(px, pz, 72, 26, 18, -0.1, `#d9d4c8`, y0);
        box(px, pz, 73, 27, 1.2, -0.1, `#8a857c`, y0 + 18);
        for (let k = -3; k <= 3; k++) box(px + k * 9.5, pz + 13.2 - k * 0.95, 4.5, 0.4, 9, -0.1, `#8fa0a8`, y0 + 5);
        const sx = px - 8,
          sz = pz + 78,
          gs = lv.ground?.(sx, sz) ?? y0;
        box(sx, sz, 96, 92, 0.6, -0.1, `#a9a59c`, gs - 0.3);
        for (let a = -3; a <= 3; a++)
          for (let b = -2; b <= 2; b++) {
            const x = sx + a * 13 + b * 1.3,
              z = sz + b * 16 - a * 1.3;
            box(x, z, 0.5, 0.5, 11, 0, `#7c8286`, gs);
            b < 2 && box(x, z + 8, 3, 2.2, 3.2, -0.1, `#6f7d72`, gs);
          }
        // Toma de agua: torre en el embalse junto al estribo derecho
        if (X.intake) {
          const [ix, iz] = X.intake;
          box(ix, iz, 14, 9, top - (D.res - 34) + 2.5, -0.5, `#cbc6bb`, D.res - 34);
          box(ix, iz, 9, 6, 3.2, -0.5, `#e2ded4`, top + 2.5);
        }
        // Aliviadero: cuatro compuertas de segmento entre pilas en el estribo izquierdo y la rápida
        // de hormigón que baja por la ladera hasta el río
        if (X.chute?.length > 1) {
          const C = X.chute,
            [ax, az] = C[0],
            [bx, bz] = C[1],
            L0 = Math.hypot(bx - ax, bz - az),
            ux = (bx - ax) / L0,
            uz = (bz - az) / L0,
            yaw = Math.atan2(uz, ux);
          for (let k = -2; k <= 2; k++) box(ax - uz * k * 4.6, az + ux * k * 4.6, 7, 2, 12, yaw, `#d6d1c6`, top - 9);
          for (let k = -1.5; k <= 1.5; k++) box(ax - uz * k * 4.6 - ux * 0.8, az + ux * k * 4.6 - uz * 0.8, 1.2, 2.6, 8, yaw, `#4f6a74`, top - 8.6);
          box(ax, az, 3.5, 21, 1.2, yaw, `#bdb7aa`, top + 3);
          const ends = C.map(([x, z]) => lv.ground?.(x, z) ?? D.riv),
            yEnd = Math.max(D.riv + 1.5, ends[ends.length - 1] + 0.3),
            S = [0];
          for (let k = 1; k < C.length; k++) S.push(S[k - 1] + Math.hypot(C[k][0] - C[k - 1][0], C[k][1] - C[k - 1][1]));
          const cp = [],
            ci = [];
          C.forEach(([x, z], k) => {
            const a = C[Math.max(0, k - 1)],
              b = C[Math.min(C.length - 1, k + 1)],
              dx = b[0] - a[0],
              dz = b[1] - a[1],
              L = Math.hypot(dx, dz) || 1,
              nx = -dz / L,
              nz = dx / L,
              y = top - 9 + (yEnd - (top - 9)) * (S[k] / S[S.length - 1]);
            for (const [o, h] of [[-9.6, 2.6], [-9, 0], [9, 0], [9.6, 2.6]]) cp.push(x + nx * o, y + h, z + nz * o);
            if (k) {
              const q = (k - 1) * 4,
                r = k * 4;
              for (let c = 0; c < 3; c++) ci.push(q + c, r + c, q + c + 1, r + c, r + c + 1, q + c + 1, q + c, q + c + 1, r + c, r + c, q + c + 1, r + c + 1);
            }
          });
          const ch = new T.Mesh(geo(cp, ci), mat(`#c9c4b8`, { side: T.DoubleSide }));
          ch.name = `Aliviadero de Belesar`;
          group.add(ch);
        }
        // Puente de Belesar: tablero, pretiles y pilas hasta el fondo del río
        for (const { a, b, w } of lv.bridges?.() ?? []) {
          const dx = b[0] - a[0],
            dz = b[2] - a[2],
            L = Math.hypot(dx, dz),
            nx = -dz / L,
            nz = dx / L,
            pp = [],
            ii = [];
          const quad = (p0, p1, p2, p3) => {
            const k = pp.length / 3;
            pp.push(...p0, ...p1, ...p2, ...p3);
            ii.push(k, k + 1, k + 2, k, k + 2, k + 3, k, k + 2, k + 1, k, k + 3, k + 2);
          };
          const at = (t, o, dy) => [a[0] + dx * t + nx * o, a[1] + (b[1] - a[1]) * t + dy, a[2] + dz * t + nz * o];
          quad(at(0, -w, 0), at(1, -w, 0), at(1, w, 0), at(0, w, 0));
          quad(at(0, -w, -0.9), at(1, -w, -0.9), at(1, w, -0.9), at(0, w, -0.9));
          for (const o of [-w, w]) {
            quad(at(0, o, -0.9), at(1, o, -0.9), at(1, o, 0.16), at(0, o, 0.16));
            quad(at(0, o * 0.92, 0), at(1, o * 0.92, 0), at(1, o * 0.92, 0.16), at(0, o * 0.92, 0.16));
            quad(at(0, o * 0.92, 0.16), at(1, o * 0.92, 0.16), at(1, o, 0.16), at(0, o, 0.16));
          }
          const dg = geo(pp, ii); // las caras van por los dos lados: la normal se pone a mano
          dg.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(pp.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
          const deck = new T.Mesh(dg, mat(`#8b867c`));
          deck.name = `Puente de Belesar`;
          group.add(deck);
          // Pueblos reales: puente estrecho de carretera, con poyos de granito y barandilla amarilla
          const yaw = Math.atan2(dz, dx),
            n = Math.round(L / 6);
          for (const o of [-w - 0.02, w + 0.02])
            for (let k = 0; k <= n; k++) {
              const [x, y, z] = at(k / n, o, 0);
              box(x, z, k % 3 ? 0.14 : 0.75, k % 3 ? 0.14 : 0.42, k % 3 ? 1.02 : 1.22, yaw, k % 3 ? `#c99a2e` : `#8d8678`, y - 0.05);
              if (k < n)
                for (const h of [0.45, 0.95]) {
                  const [mx, my, mz] = at((k + 0.5) / n, o, h);
                  box(mx, mz, L / n, 0.07, 0.07, yaw, `#c99a2e`, my);
                }
            }
          for (let k = 1; k < Math.round(L / 14); k++) {
            const t = k / Math.round(L / 14),
              [x, y, z] = at(t, 0, -0.9);
            box(x, z, 1.9, w * 2, y - (D.riv - 9), yaw, `#7f786b`, D.riv - 9);
            box(x, z, 2.7, w * 2 + 0.5, 0.45, yaw, `#8d8678`, y - 0.45);
          }
        }
        // Embarcaderos y el catamarán de la Ribeira Sacra
        // (con el plugin embarcadoiros los hace él: pasarela, pantalán y barcas)
        for (const [x, z, yaw, len] of E.embarcadoiros ? [] : [
          [4491, 5180, 0.12, 26],
          [4538, 5290, 0.1, 22],
          [4396, 5215, 0.1 + Math.PI, 18],
        ]) {
          const c = Math.cos(yaw),
            s = Math.sin(yaw);
          box(x - (c * len) / 2, z - (s * len) / 2, len, 2.6, 0.5, yaw, `#8a6a4a`, D.riv + 0.15);
        }
        const boat = box(4464, 5176, 22, 6.5, 2.2, 0.1, `#f4f2ec`, D.riv - 0.6);
        boat.name = `Catamarán`;
        const viejo = [boat, box(4464, 5176, 13, 5.2, 2.4, 0.1, `#dfe6ea`, D.riv + 1.6), box(4464, 5176, 14, 5.8, 0.3, 0.1, `#2f5d8a`, D.riv + 4)];
        E.embarcadoiros && viejo.forEach((o) => o && (o.visible = !1));
      }
      // El Miño que baja de Belesar hasta As Eiras: una cinta de agua a su nivel en cada tramo
      const mino = new T.Group();
      mino.name = `Baixo Miño`;
      mino.visible = !1;
      E.world.add(mino);
      let minoBuilt = !1;
      function buildMino() {
        if (minoBuilt) return;
        const R = lv.river?.();
        if (!R?.length) return;
        minoBuilt = !0;
        const p = [],
          ix = [];
        R.forEach((r, k) => {
          // normal suavizada: en las curvas las franjas no se pisan unas a otras
          let nx = 0,
            nz = 0;
          for (let j = Math.max(0, k - 14); j <= Math.min(R.length - 1, k + 14); j++) (nx += R[j].nx), (nz += R[j].nz);
          const l = Math.hypot(nx, nz) || 1,
            w = r.hw + 5;
          nx = (nx / l) * w;
          nz = (nz / l) * w;
          p.push(r.x + nx, r.wl + 0.05, r.z + nz, r.x - nx, r.wl + 0.05, r.z - nz);
          if (k) {
            const a = (k - 1) * 2,
              b = k * 2;
            ix.push(a, b, a + 1, b, b + 1, a + 1);
          }
        });
        const m = new T.Mesh(geo(p, ix), mat(`#3b6d6c`, { transparent: !0, opacity: 0.9 }));
        m.name = `Agua del Miño`;
        mino.add(m);
      }
      E.bus.on(`frame`, ({ player }) => {
        const p = player ?? E.player();
        const on = !!p && p.space === `earth` && !p.inside && p.x > 2400;
        group.visible = on;
        on && late();
        const onM = !!p && p.space === `earth` && !p.inside && p.z > 3200;
        mino.visible = onM;
        onM && buildMino();
      });
    },
  });
})();
