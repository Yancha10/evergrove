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
      // Presa en arco: curva por los tres puntos medidos en el satélite.
      const P = D.dam.map(([z, x]) => [X0 + x, Z0 + z]);
      const curve = (t) => {
        const [a, b, c] = P,
          u = 1 - t;
        // pasa por b en t = 0,5
        const m = [2 * b[0] - 0.5 * (a[0] + c[0]), 2 * b[1] - 0.5 * (a[1] + c[1])];
        return [u * u * a[0] + 2 * u * t * m[0] + t * t * c[0], u * u * a[1] + 2 * u * t * m[1] + t * t * c[1]];
      };
      const top = D.res + 3.2,
        base = D.riv - 8,
        N = 28,
        p = [],
        ix = [];
      for (let k = 0; k <= N; k++) {
        const t = k / N,
          [x, z] = curve(t),
          [x2, z2] = curve(Math.min(1, t + 0.01)),
          [x1, z1] = curve(Math.max(0, t - 0.01)),
          dx = x2 - x1,
          dz = z2 - z1,
          L = Math.hypot(dx, dz) || 1,
          // normal hacia aguas abajo (lejos del embalse, al sureste)
          nx = dz / L,
          nz = -dx / L,
          s = nx * 1 + nz * 1 > 0 ? 1 : -1;
        const up = 4.5,
          dn = 4.5 + 26;
        // arriba-dentro, arriba-fuera, abajo-dentro, abajo-fuera
        p.push(x - s * nx * up, top, z - s * nz * up, x + s * nx * 4.5, top, z + s * nz * 4.5, x - s * nx * up, base, z - s * nz * up, x + s * nx * dn, base, z + s * nz * dn);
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
      // Pretil y farolas de la coronación
      const rail = [],
        ri = [];
      for (let k = 0; k <= N; k++) {
        const [x, z] = curve(k / N);
        for (const h of [0, 1.05]) rail.push(x, top + h, z);
        if (k) {
          const a = (k - 1) * 2,
            b = k * 2;
          ri.push(a, b, a + 1, b, b + 1, a + 1, a, a + 1, b, b, a + 1, b + 1);
        }
      }
      group.add(new T.Mesh(geo(rail, ri), mat(`#e6e2d8`)));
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
        const g = lv.ground?.(5416, 1331);
        if (!Number.isFinite(g) || g === 0) return;
        built = !0;
        const y0 = Math.min(g, D.riv + 1) - 1;
        box(5416, 1331, 62, 24, 17, 0.42, `#d9d4c8`, y0);
        box(5416, 1331, 63, 25, 1.2, 0.42, `#8a857c`, y0 + 17);
        box(5390, 1372, 46, 30, 9, 0.42, `#b9b4aa`, Math.min(lv.ground?.(5390, 1372) ?? y0, y0 + 30) - 0.5);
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
            quad(at(0, o, -0.9), at(1, o, -0.9), at(1, o, 1.05), at(0, o, 1.05));
            quad(at(0, o * 0.96, 0), at(1, o * 0.96, 0), at(1, o * 0.96, 1.05), at(0, o * 0.96, 1.05));
          }
          const deck = new T.Mesh(geo(pp, ii), mat(`#d8d2c4`));
          deck.name = `Puente de Belesar`;
          group.add(deck);
          for (let k = 1; k < Math.floor(L / 24); k++) {
            const t = (k * 24) / L,
              [x, y, z] = at(t, 0, -0.9);
            box(x, z, 2.6, w * 1.6, y - (D.riv - 14), Math.atan2(dz, dx), `#c9c2b2`, D.riv - 14);
          }
        }
        // Embarcaderos y el catamarán de la Ribeira Sacra
        for (const [x, z, yaw, len] of [
          [4506, 5180, 0.12, 26],
          [4513, 5290, 0.1, 22],
          [4404, 5215, 0.1 + Math.PI, 18],
        ]) {
          const c = Math.cos(yaw),
            s = Math.sin(yaw);
          box(x - (c * len) / 2, z - (s * len) / 2, len, 2.6, 0.5, yaw, `#8a6a4a`, D.riv + 0.15);
        }
        const boat = box(4480, 5176, 22, 6.5, 2.2, 0.1, `#f4f2ec`, D.riv - 0.6);
        boat.name = `Catamarán`;
        box(4480, 5176, 13, 5.2, 2.4, 0.1, `#dfe6ea`, D.riv + 1.6);
        box(4480, 5176, 14, 5.8, 0.3, 0.1, `#2f5d8a`, D.riv + 4);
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
          const w = r.hw + 4;
          p.push(r.x + r.nx * w, r.wl + 0.05, r.z + r.nz * w, r.x - r.nx * w, r.wl + 0.05, r.z - r.nz * w);
          if (k) {
            const a = (k - 1) * 2,
              b = k * 2;
            ix.push(a, b, a + 1, b, b + 1, a + 1, a, a + 1, b, b, a + 1, b + 1);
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
