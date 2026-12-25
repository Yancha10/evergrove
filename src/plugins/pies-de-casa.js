// Plugin: el pie de las casas y la ropa tendida
// ------------------------------------------------------------------------------
// Dos detalles que asientan los pueblos en el suelo:
//  1. Sombra de contacto: una franja suave que oscurece el suelo pegado a cada casa y el arranque
//     de la pared, para que no parezcan apoyadas encima del mapa.
//  2. Tendales: algunas casas tienen ropa al sol, que se mueve con el viento y se recoge si
//     llueve, si nieva o al hacerse de noche.
// Coste: todo va fundido por celdas de 120 m (una malla de sombra y una de ropa por celda) y solo
// se ve lo que está a menos de 200 m. En calidad baja no se dibujan las sombras.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `pies-de-casa`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.BufferGeometry || !T.MeshBasicMaterial || !lv?.houses || !lv.edges || !lv.pet?.Shape) return;
      const C = 120,
        LEJOS = 200;
      const root = new T.Group();
      root.name = `Pies de casa`;
      E.world.add(root);
      const mat = new T.MeshBasicMaterial({
        vertexColors: !0,
        transparent: !0,
        depthWrite: !1,
        side: 2,
        polygonOffset: !0,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const azar = (n) => {
        const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
        return s - Math.floor(s);
      };
      // casas por celda, y una lista de vecinas para no tender dentro de otra casa
      let celdas = null;
      const indice = () => {
        const H = lv.houses();
        celdas = new Map();
        for (const h of H) {
          const k = Math.floor(h[3] / C) + `_` + Math.floor(h[4] / C);
          celdas.has(k) || celdas.set(k, { x: (Math.floor(h[3] / C) + 0.5) * C, z: (Math.floor(h[4] / C) + 0.5) * C, casas: [], g: null });
          celdas.get(k).casas.push(h);
        }
        celdas.todas = H;
        celdas.parras = lv.parras?.() ?? [];
        celdas.n = H.length;
      };

      function sombra(casas) {
        const pos = [],
          col = [],
          ix = [];
        const v = (x, y, z, a) => (pos.push(x, y, z), col.push(0.035, 0.045, 0.075, a), pos.length / 3 - 1);
        for (const h of casas) {
          const ed = lv.edges(h[0]);
          if (!ed?.length) continue;
          const cx = h[3],
            cz = h[4],
            ancho = h[1] === 1 ? 0.9 : 1.5;
          for (const [x, z, dx, dz] of ed) {
            const l = Math.hypot(dx, dz);
            if (l < 0.6) continue;
            let nx = dz / l,
              nz = -dx / l;
            if ((x + dx / 2 - cx) * nx + (z + dz / 2 - cz) * nz < 0) ((nx = -nx), (nz = -nz));
            const n = Math.max(1, Math.min(8, Math.round(l / 3)));
            let prev = null;
            for (let i = 0; i <= n; i++) {
              const px = x + (dx * i) / n,
                pz = z + (dz * i) / n,
                g = lv.ground(px + nx * 0.12, pz + nz * 0.12);
              const q = [
                v(px + nx * 0.03, g + 0.62, pz + nz * 0.03, 0), // pared arriba
                v(px + nx * 0.03, g + 0.02, pz + nz * 0.03, 0.42), // pared abajo
                v(px + nx * 0.02, g + 0.045, pz + nz * 0.02, 0.56), // suelo pegado
                v(px + nx * ancho * 0.4, lv.ground(px + nx * ancho * 0.4, pz + nz * ancho * 0.4) + 0.045, pz + nz * ancho * 0.4, 0.22),
                v(px + nx * ancho, lv.ground(px + nx * ancho, pz + nz * ancho) + 0.045, pz + nz * ancho, 0),
              ];
              if (prev) for (const a of [0, 2, 3]) ix.push(prev[a], q[a], prev[a + 1], q[a], q[a + 1], prev[a + 1]);
              prev = q;
            }
          }
        }
        if (!ix.length) return null;
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(col), 4));
        g.setIndex(ix);
        g.computeBoundingSphere();
        const m = new T.Mesh(g, mat);
        m.name = `Sombra de casa`;
        m.renderOrder = 1;
        return m;
      }

      const TELAS = [`#f4f1ea`, `#e9eef2`, `#d9674f`, `#5d8fb0`, `#f0c96a`, `#7fae8c`, `#c98aa0`, `#33506e`, `#f7f4ee`, `#b9cfe0`];
      function tender(casas) {
        const s = new lv.pet.Shape();
        let hay = 0;
        const en = [];
        for (const h of casas) {
          if (h[1] === 1 || h[2] < 45 || azar(h[0]) > 0.34) continue;
          const ed = lv.edges(h[0]);
          if (!ed?.length) continue;
          const d = lv.door(h[0]);
          const orden = ed.map((e, i) => [azar(h[0] * 7 + i), e]).sort((a, b) => a[0] - b[0]);
          for (const [, [x, z, dx, dz]] of orden) {
            const l = Math.hypot(dx, dz);
            if (l < 4.5) continue;
            let nx = dz / l,
              nz = -dx / l;
            const mx = x + dx / 2,
              mz = z + dz / 2;
            if ((mx - h[3]) * nx + (mz - h[4]) * nz < 0) ((nx = -nx), (nz = -nz));
            const L = Math.min(5, l - 1),
              ux = dx / l,
              uz = dz / l,
              px = mx + nx * 2.1,
              pz = mz + nz * 2.1,
              A = [px - (ux * L) / 2, pz - (uz * L) / 2],
              B = [px + (ux * L) / 2, pz + (uz * L) / 2],
              ga = lv.ground(...A),
              gb = lv.ground(...B);
            if (Math.abs(ga - gb) > 0.7 || (d && Math.hypot(d[0] - px, d[1] - pz) < L / 2 + 1.8)) continue;
            if (lv.sagrado?.(px, pz, L / 2)) continue; // en el atrio de una iglesia o un cementerio, no
            if (lv.agua?.(px, pz) != null || lv.roadsNear(px, pz, 4.5).length) continue;
            if (celdas.todas.some((o) => o[0] !== h[0] && Math.hypot(o[3] - px, o[4] - pz) < Math.hypot(o[5], o[6]) / 2 + L / 2)) continue;
            if (celdas.parras.some((q) => Math.hypot(q[0] - px, q[1] - pz) < 7)) continue;
            // postes y cuerda
            const y = Math.max(ga, gb) + 2.02;
            s.place([0, 0, 0]);
            s.effects();
            for (const [q, g] of [
              [A, ga],
              [B, gb],
            ]) {
              s.pole([q[0], g - 0.2, q[1]], [q[0], y + 0.08, q[1]], 0.045, 0.04, `#7a6a55`, 6);
              s.pole([q[0] - nx * 0.32, y, q[1] - nz * 0.32], [q[0] + nx * 0.32, y, q[1] + nz * 0.32], 0.03, 0.03, `#7a6a55`, 5);
            }
            for (const o of [-0.27, 0.27]) s.pole([A[0] + nx * o, y, A[1] + nz * o], [B[0] + nx * o, y, B[1] + nz * o], 0.009, 0.009, `#e8e6df`, 4);
            // prendas: sábanas, camisetas, pantalones y calcetines
            const P = (o, a, b) => [A[0] + ux * a + nx * o, y - b, A[1] + uz * a + nz * o];
            let k = 0;
            for (const o of [-0.27, 0.27]) {
              let a = 0.3;
              while (a < L - 0.5) {
                const r = azar(h[0] * 31 + k++ * 3.7),
                  c = TELAS[Math.floor(azar(h[0] * 13 + k * 5.1) * TELAS.length)],
                  cae = (w, x0, x1, y0, y1, c2 = c) => {
                    // tela en tres tramos: arriba quieta, abajo suelta
                    s.effects(w);
                    for (let i = 0; i < 3; i++) {
                      const t0 = i / 3,
                        t1 = (i + 1) / 3,
                        ya = y0 + (y1 - y0) * t0,
                        yb = y0 + (y1 - y0) * t1;
                      s.panel([P(o, a + x0, ya), P(o, a + x1, ya), P(o, a + x1, yb), P(o, a + x0, yb)], c2, [t0 * t0, t0 * t0, t1 * t1, t1 * t1]);
                    }
                  };
                let w = 0.5;
                if (r < 0.25 && L - a > 1.7) (cae(0.3, 0, 1.45, 0.01, 1.35), (w = 1.6));
                else if (r < 0.6) (cae(0.18, 0.12, 0.56, 0.01, 0.62), cae(0.12, 0, 0.13, 0.03, 0.26), cae(0.12, 0.55, 0.68, 0.03, 0.26), (w = 0.84));
                else if (r < 0.85) (cae(0.2, 0, 0.2, 0.01, 0.92), cae(0.2, 0.2, 0.4, 0.01, 0.9), (w = 0.55));
                else (cae(0.1, 0, 0.1, 0.01, 0.3), cae(0.1, 0.18, 0.28, 0.01, 0.3), (w = 0.42));
                a += w;
              }
            }
            (hay++, en.push([px, pz]));
            break;
          }
        }
        if (!hay) return null;
        const m = s.build(lv.uniforms().lit);
        m.name = `Ropa tendida`;
        ((m.userData.n = hay), (m.userData.en = en));
        return m;
      }

      let env = null,
        t0 = 0;
      const cola = [];
      E.bus.on(`frame`, (e) => {
        env = e?.env ?? env;
        const p = E.player();
        root.visible = !!p && p.space === `earth` && !p.inside;
        if (!root.visible) return;
        const t = performance.now();
        // construir de una en una, para no dar tirones
        if (cola.length && !(lv.paisaje?.() > 0 && t < 6e4)) {
          const c = cola.shift(),
            g = new T.Group();
          c.paso ??= 0;
          if (c.paso === 0) {
            c.g = g;
            root.add(g);
            c.sombra = sombra(c.casas);
            c.sombra && g.add(c.sombra);
            c.paso = 1;
            cola.unshift(c);
          } else {
            c.ropa = tender(c.casas);
            c.ropa && c.g.add(c.ropa);
            c.paso = 2;
          }
        }
        if (t - t0 < 500) return;
        t0 = t;
        celdas || indice();
        const seca = !env || (env.weather !== 2 && env.weather !== 4 && (env.light ?? 1) > 0.18),
          q = lv.quality?.() ?? 1;
        for (const c of celdas.values()) {
          const d = Math.hypot(c.x - p.x, c.z - p.z);
          if (d < LEJOS && !c.g && !cola.includes(c)) cola.push(c);
          if (!c.g) continue;
          c.g.visible = d < LEJOS + 40;
          c.sombra && (c.sombra.visible = q > 0);
          c.ropa && (c.ropa.visible = seca);
        }
        cola.sort((a, b) => (a.paso === 1 ? -1 : 0) - (b.paso === 1 ? -1 : 0) || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      });
      E.piesDeCasa = { root, sitios: () => [...(celdas?.values() ?? [])].flatMap((c) => c.ropa?.userData.en ?? []), tendales: () => [...(celdas?.values() ?? [])].reduce((a, c) => a + (c.ropa?.userData.n ?? 0), 0) };
    },
  });
})();
