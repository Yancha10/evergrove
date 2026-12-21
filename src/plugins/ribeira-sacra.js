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
      }
      E.bus.on(`frame`, ({ player }) => {
        const p = player ?? E.player();
        const on = !!p && p.space === `earth` && !p.inside && p.x > 2400;
        group.visible = on;
        on && late();
      });
    },
  });
})();
