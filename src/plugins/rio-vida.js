// Plugin: vida en el río
// ------------------------------------------------------------------------------
// El Miño, desde el cañón de Belesar hasta As Eiras y más allá, con algo de vida: un
// catamarán de paseo que sube y baja despacio al sur del puente de Belesar, barcas
// amarradas en las orillas, juncos y nenúfares, patos que nadan en corro, garzas en la
// orilla, dos pescadores sentados en sus piedras, destellos sobre el agua al atardecer y
// un miradoiro con barandilla y banco sobre el cañón, frente a Belesar.
// Solo se ve en la Tierra, fuera de las casas y en el valle (z > 3200). Se construye la
// primera vez que hace falta. Las mallas fijas van fusionadas por tramos para que el
// navegador descarte las que no se ven; por fotograma solo se mueven el barco, los patos
// y un poco las barcas.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `rio-vida`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv,
        D = globalThis.__LV_RS;
      if (!T?.BufferGeometry || !T.MeshLambertMaterial || !lv?.river || !lv.ground || !D) return;
      const root = new T.Group();
      root.name = `Vida en el río`;
      root.visible = !1;
      E.world.add(root);

      // azar repetible: cada partida pone las cosas en el mismo sitio
      const hash = (a, b) => {
        const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
        return s - Math.floor(s);
      };
      const col = (h) => {
        const c = new T.Color(h);
        return [c.r, c.g, c.b];
      };

      // Constructor de mallas con color por vértice
      function Builder() {
        const P = [],
          N = [],
          C = [],
          I = [];
        const b = { P, N, C, I, tris: 0 };
        // cara de cuatro vértices con normal plana, girada hacia fuera de «cen»
        b.quad = (a, c, d, e, rgb, cen) => {
          const ux = c[0] - a[0],
            uy = c[1] - a[1],
            uz = c[2] - a[2],
            vx = e[0] - a[0],
            vy = e[1] - a[1],
            vz = e[2] - a[2];
          let nx = uy * vz - uz * vy,
            ny = uz * vx - ux * vz,
            nz = ux * vy - uy * vx;
          const L = Math.hypot(nx, ny, nz) || 1;
          ((nx /= L), (ny /= L), (nz /= L));
          let flip = !1;
          if (cen) {
            const fx = (a[0] + d[0]) / 2 - cen[0],
              fy = (a[1] + d[1]) / 2 - cen[1],
              fz = (a[2] + d[2]) / 2 - cen[2];
            if (fx * nx + fy * ny + fz * nz < 0) ((flip = !0), (nx = -nx), (ny = -ny), (nz = -nz));
          }
          const k = P.length / 3;
          for (const v of [a, c, d, e]) (P.push(v[0], v[1], v[2]), N.push(nx, ny, nz), C.push(...rgb));
          flip ? I.push(k, k + 2, k + 1, k, k + 3, k + 2) : I.push(k, k + 1, k + 2, k, k + 2, k + 3);
          b.tris += 2;
        };
        // triángulo suelto con normal dada (para juncos y hojas, material de dos caras)
        b.tri = (a, c, d, ca, cc, cd, n) => {
          const k = P.length / 3;
          P.push(...a, ...c, ...d);
          N.push(...n, ...n, ...n);
          C.push(...ca, ...cc, ...cd);
          I.push(k, k + 1, k + 2);
          b.tris += 1;
        };
        // caja: largo l en el eje propio x, ancho w, alto h desde y0; ang gira el eje x
        // hacia (cos, sin) en el plano x z; tf y tb estrechan la punta delantera y la
        // trasera; tilt inclina la caja hacia arriba (radianes) alrededor de su ancho.
        b.box = (cx, y0, cz, l, w, h, ang, rgb, o = {}) => {
          const tf = o.tf ?? 1,
            tb = o.tb ?? 1,
            tilt = o.tilt ?? 0,
            ca = Math.cos(ang),
            sa = Math.sin(ang),
            ct = Math.cos(tilt),
            st = Math.sin(tilt);
          const pt = (x, y, z) => {
            const xx = x * ct - y * st,
              yy = x * st + y * ct;
            return [cx + xx * ca - z * sa, y0 + yy, cz + xx * sa + z * ca];
          };
          const v = [];
          for (const y of [0, h])
            for (const [x, z] of [
              [-l / 2, -w / 2],
              [l / 2, -w / 2],
              [l / 2, w / 2],
              [-l / 2, w / 2],
            ])
              v.push(pt(x, y, z * (x > 0 ? tf : tb)));
          const cen = pt(0, h / 2, 0);
          b.quad(v[4], v[5], v[6], v[7], rgb, cen);
          b.quad(v[0], v[3], v[2], v[1], rgb, cen);
          for (let k = 0; k < 4; k++) {
            const n = (k + 1) % 4;
            b.quad(v[k], v[n], v[n + 4], v[k + 4], rgb, cen);
          }
        };
        // elipsoide a partir de una esfera de pocos lados
        b.blob = (sph, cx, cy, cz, sx, sy, sz, ang, rgb) => {
          const p = sph.attributes.position.array,
            n = sph.attributes.normal.array,
            idx = sph.index.array,
            ca = Math.cos(ang),
            sa = Math.sin(ang),
            k = P.length / 3;
          for (let i = 0; i < p.length; i += 3) {
            const x = p[i] * sx,
              y = p[i + 1] * sy,
              z = p[i + 2] * sz;
            P.push(cx + x * ca - z * sa, cy + y, cz + x * sa + z * ca);
            let nx = n[i] / sx,
              ny = n[i + 1] / sy,
              nz = n[i + 2] / sz;
            const L = Math.hypot(nx, ny, nz) || 1;
            ((nx /= L), (ny /= L), (nz /= L));
            N.push(nx * ca - nz * sa, ny, nx * sa + nz * ca);
            C.push(...rgb);
          }
          for (let i = 0; i < idx.length; i++) I.push(k + idx[i]);
          b.tris += idx.length / 3;
        };
        b.geo = () => {
          const g = new T.BufferGeometry();
          g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
          g.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(N), 3));
          g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(C), 3));
          g.setIndex(I);
          g.computeBoundingSphere?.();
          return g;
        };
        return b;
      }
      const matSolid = new T.MeshLambertMaterial({ vertexColors: !0 });
      const matLeaf = new T.MeshLambertMaterial({ vertexColors: !0, side: 2 });
      let TRIS = 0;
      const mesh = (b, m = matSolid, name = ``) => {
        const o = new T.Mesh(b.geo(), m);
        o.name = name;
        TRIS += b.tris;
        return o;
      };

      // ---------- El cauce: cañón de Belesar (celdas del relieve real) + Baixo Miño ----------
      function canyonSamples() {
        const R = D.rivRuns,
          rows = new Map();
        for (let q = 0; q < R.length; q += 3) {
          const i = R[q],
            c = R[q + 1],
            n = R[q + 2],
            z = 300 + i * D.step;
          if (z < 4700 || z > 5800) continue;
          const o = rows.get(i);
          (!o || n > o[1]) && rows.set(i, [c, n]);
        }
        const L = [...rows.keys()].sort((a, b) => a - b).map((i) => {
          const [c, n] = rows.get(i);
          return { z: 300 + i * D.step, x: 3600 + (c + (n - 1) / 2) * D.step, hw: (n * D.step) / 2 };
        });
        // centro suavizado y dirección por los vecinos
        const S = L.map((r, k) => {
          let sx = 0,
            m = 0;
          for (let j = Math.max(0, k - 3); j <= Math.min(L.length - 1, k + 3); j++) ((sx += L[j].x), m++);
          return { x: sx / m, z: r.z, hw: r.hw, wl: D.riv };
        });
        S.forEach((r, k) => {
          const a = S[Math.max(0, k - 1)],
            b = S[Math.min(S.length - 1, k + 1)],
            dx = b.x - a.x,
            dz = b.z - a.z,
            l = Math.hypot(dx, dz) || 1;
          ((r.nx = -dz / l), (r.nz = dx / l), (r.canyon = !0));
        });
        return S;
      }

      let built = !1,
        SAMPLES = null;
      // Para otros plugins (paseos en catamarán, pesca): el barco y el agua del Miño.
      E.rioVida = {
        boat: () => (built ? B : null),
        // muestra del río más cercana a (x, z): nivel del agua, semiancho y distancia al eje
        water(x, z) {
          if (!SAMPLES) return null;
          let best = null,
            bd = 1 / 0;
          for (const r of SAMPLES) {
            const d = Math.abs(r.x - x) + Math.abs(r.z - z);
            d < bd && ((bd = d), (best = r));
          }
          return best && { wl: best.wl, hw: best.hw, d: Math.hypot(best.x - x, best.z - z), x: best.x, z: best.z };
        },
      };
      let boat = null,
        path = null,
        ducks = [],
        barcas = [],
        glintUni = null;
      function build() {
        const g0 = lv.ground(4555, 5812);
        if (!Number.isFinite(g0) || g0 === 0) return;
        const V = lv.river() ?? [];
        if (!V.length) return;
        built = !0;
        const CY = canyonSamples();
        const ALL = [...CY, ...V];
        SAMPLES = ALL;
        const H = (lv.houses?.() ?? []).filter((h) => h[4] > 3900).map((h) => [h[3], h[4], Math.hypot(h[5], h[6]) / 2 + 3]);
        const BR = lv.bridges?.() ?? [];
        const AVOID = [
          [4464, 5176, 32],
          [4491, 5180, 22],
          [4538, 5290, 20],
          [4396, 5215, 18],
          [1895, 5195, 45],
        ];
        const free = (x, z, pad = 0) => {
          for (const [hx, hz, r] of H) if (Math.abs(hx - x) < 40 && Math.hypot(hx - x, hz - z) < r + pad) return !1;
          for (const [ax, az, r] of AVOID) if (Math.hypot(ax - x, az - z) < r + pad) return !1;
          for (const { a, b } of BR) {
            const dx = b[0] - a[0],
              dz = b[2] - a[2],
              t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
            if (Math.hypot(x - a[0] - t * dx, z - a[2] - t * dz) < 14 + pad) return !1;
          }
          return !0;
        };
        const sph = new T.SphereGeometry(1, 6, 4);
        const sphR = new T.SphereGeometry(1, 7, 5);
        // punto de la orilla: lado s (+1 / -1) a distancia o del eje
        const bank = (r, s, o) => [r.x + r.nx * s * o, r.z + r.nz * s * o];
        const nearest = (x, z, max = 500) => {
          let best = null,
            bd = max;
          for (const r of ALL) {
            const d = Math.hypot(r.x - x, r.z - z);
            d < bd && ((bd = d), (best = r));
          }
          return best;
        };
        // busca, cerca de (x, z), una orilla que cumpla ok(g, wl)
        function findBank(x, z, o0, ok, pad = 2) {
          let best = null,
            bd = 1 / 0;
          for (const r of ALL) {
            if (Math.abs(r.x - x) > 450 || Math.abs(r.z - z) > 450) continue;
            for (const s of [1, -1]) {
              const [bx, bz] = bank(r, s, r.hw + o0),
                d = Math.hypot(bx - x, bz - z);
              if (d >= bd) continue;
              const g = lv.ground(bx, bz);
              if (!ok(g, r.wl) || !free(bx, bz, pad)) continue;
              ((bd = d), (best = { r, s, x: bx, z: bz, g }));
            }
          }
          return best;
        }

        // ---------- Juncos y nenúfares, por tramos ----------
        const reedBase = [col(`#3e5a2a`), col(`#4a6630`), col(`#55642e`)],
          reedTip = [col(`#a9a457`), col(`#8f9a4c`), col(`#c2ad6a`)],
          padC = [col(`#3f6b34`), col(`#4f7a3a`), col(`#5b7f3c`)],
          flowerC = [col(`#f4f1ea`), col(`#efc3cf`), col(`#f7e9a0`)],
          UP = [0, 1, 0];
        const CH = 36;
        for (let c0 = 0; c0 < ALL.length; c0 += CH) {
          const b = Builder();
          for (let k = c0; k < Math.min(ALL.length, c0 + CH); k++) {
            const r = ALL[k];
            for (const s of [1, -1]) {
              const h1 = hash(k, s * 3.1);
              if (h1 > (r.canyon ? 0.22 : 0.42)) continue;
              const o = r.hw - 2 + hash(k, s * 7.3) * 5,
                along = (hash(k, s * 5.7) - 0.5) * 12,
                dx = r.nz,
                dz = -r.nx,
                [bx0, bz0] = bank(r, s, o),
                bx = bx0 + dx * along,
                bz = bz0 + dz * along,
                g = lv.ground(bx, bz);
              if (!Number.isFinite(g) || g < r.wl - 1.7 || g > r.wl + 1.7 || !free(bx, bz)) continue;
              const blades = 6 + Math.floor(hash(k, s) * 5),
                tall = 1.3 + hash(s, k) * 1.1,
                tone = Math.floor(hash(k * 2, s) * 3);
              for (let q = 0; q < blades; q++) {
                const a = hash(k + q * 0.37, s * 9.1) * Math.PI * 2,
                  rr = 0.15 + hash(q, k) * 0.55,
                  px = bx + Math.cos(a) * rr,
                  pz = bz + Math.sin(a) * rr,
                  py = Math.max(g, r.wl - 0.6) - 0.1,
                  ht = tall * (0.7 + 0.5 * hash(q * 3, k)),
                  la = a + (hash(q, s) - 0.5) * 0.8,
                  lean = 0.15 + 0.35 * hash(k, q),
                  wa = a + Math.PI / 2,
                  wx = Math.cos(wa) * 0.07,
                  wz = Math.sin(wa) * 0.07;
                b.tri([px - wx, py, pz - wz], [px + wx, py, pz + wz], [px + Math.cos(la) * lean, py + ht, pz + Math.sin(la) * lean], reedBase[tone], reedBase[tone], reedTip[tone], UP);
              }
              // alguna espadaña con su mazorca parda
              if (hash(s, k * 1.7) < 0.35) b.box(bx, Math.max(g, r.wl - 0.6) + tall * 0.95, bz, 0.09, 0.09, 0.32, 0, col(`#5a3e26`));
            }
            // nenúfares en los remansos anchos del valle
            if (!r.canyon && r.hw > 55 && hash(k, 0.77) < 0.16) {
              const s = hash(k, 1.9) < 0.5 ? 1 : -1,
                o = r.hw - 5 - hash(k, 2.3) * 9,
                [cx, cz] = bank(r, s, o);
              const gc = lv.ground(cx, cz);
              if (Number.isFinite(gc) && gc < r.wl - 0.6 && free(cx, cz)) {
                const y = r.wl + 0.1,
                  n = 8 + Math.floor(hash(k, 4.4) * 7);
                for (let q = 0; q < n; q++) {
                  const a = hash(q, k * 1.3) * Math.PI * 2,
                    d = Math.sqrt(hash(k, q * 1.7)) * 3.6,
                    px = cx + Math.cos(a) * d,
                    pz = cz + Math.sin(a) * d,
                    R = 0.32 + 0.3 * hash(q * 2, k),
                    rot = hash(q, k) * Math.PI * 2,
                    pc = padC[Math.floor(hash(q, k * 3) * 3)];
                  // hoja redonda con su muesca: seis cuñas de siete
                  for (let w = 0; w < 6; w++) {
                    const a0 = rot + (w / 7) * Math.PI * 2,
                      a1 = rot + ((w + 1) / 7) * Math.PI * 2;
                    b.tri([px, y, pz], [px + Math.cos(a1) * R, y, pz + Math.sin(a1) * R], [px + Math.cos(a0) * R, y, pz + Math.sin(a0) * R], pc, pc, pc, UP);
                  }
                  if (hash(k, q * 2.9) < 0.3) {
                    const fc = flowerC[Math.floor(hash(q, k * 5) * 3)];
                    for (let w = 0; w < 3; w++) {
                      const a0 = (w / 3) * Math.PI * 2,
                        a1 = ((w + 1) / 3) * Math.PI * 2;
                      b.tri([px + Math.cos(a0) * 0.16, y + 0.02, pz + Math.sin(a0) * 0.16], [px + Math.cos(a1) * 0.16, y + 0.02, pz + Math.sin(a1) * 0.16], [px, y + 0.16, pz], fc, fc, fc, UP);
                    }
                  }
                }
              }
            }
          }
          b.tris && root.add(mesh(b, matLeaf, `Juncos y nenúfares`));
        }

        // ---------- Barcas amarradas ----------
        const barcaCols = [`#f1eee6`, `#3f6f8a`, `#b8443a`, `#2f6b4f`, `#e2c45a`, `#5c7fa3`];
        function barca(color) {
          const b = Builder(),
            c = col(color),
            wood = col(`#7a5a3a`),
            dark = col(`#5d4129`);
          b.box(0, -0.25, 0, 4.4, 1.5, 0.62, 0, c, { tf: 0.14, tb: 0.55 });
          b.box(0, 0.3, 0, 4.42, 1.52, 0.1, 0, col(`#2b2b2b`), { tf: 0.14, tb: 0.55 });
          b.box(-0.1, 0.15, 0, 3.3, 1.05, 0.06, 0, wood);
          b.box(0.5, 0.15, 0, 0.26, 1.2, 0.28, 0, dark);
          b.box(-0.9, 0.15, 0, 0.26, 1.25, 0.28, 0, dark);
          b.box(-0.2, 0.42, 0.25, 2.9, 0.08, 0.05, 0.05, wood);
          b.box(-0.2, 0.42, -0.25, 2.9, 0.08, 0.05, -0.05, wood);
          return b;
        }
        const posts = Builder();
        for (const [tx, tz] of [
          [2015, 4995],
          [2830, 5300],
          [2850, 5560],
          [3050, 5960],
          [3750, 6150],
          [4540, 5460],
          [4410, 5620],
          [620, 6010],
          [-320, 6010],
          [-1250, 6000],
        ]) {
          const f = findBank(tx, tz, -3.2, (g, wl) => g < wl - 0.5, 3);
          if (!f) continue;
          const { r, s } = f,
            dx = r.nz,
            dz = r.nx * -1,
            ang = Math.atan2(dz, dx) + (hash(tx, tz) - 0.5) * 0.5,
            b = barca(barcaCols[Math.floor(hash(tz, tx) * barcaCols.length)]),
            m = mesh(b, matSolid, `Barca`);
          m.position.set(f.x, r.wl, f.z);
          m.rotation.y = -ang;
          root.add(m);
          barcas.push({ m, y: r.wl, ph: hash(tx, 3) * 6.28 });
          // estaca en la orilla con su cabo
          const [sx, sz] = bank(r, s, r.hw + 1.2),
            gs = lv.ground(sx + dx * 1.5, sz + dz * 1.5);
          if (Number.isFinite(gs)) {
            posts.box(sx + dx * 1.5, gs - 0.3, sz + dz * 1.5, 0.16, 0.16, 1.5, 0, col(`#6b5033`));
            const ex = f.x + Math.cos(ang) * 2,
              ez = f.z + Math.sin(ang) * 2,
              px = sx + dx * 1.5,
              pz = sz + dz * 1.5,
              L = Math.hypot(px - ex, pz - ez),
              ry = r.wl + 0.4,
              py = gs + 0.9;
            posts.box((ex + px) / 2, (ry + py) / 2, (ez + pz) / 2, Math.hypot(L, py - ry), 0.04, 0.04, Math.atan2(pz - ez, px - ex), col(`#c9b98f`), {
              tilt: Math.atan2(py - ry, L),
            });
          }
        }
        posts.tris && root.add(mesh(posts, matSolid, `Estacas`));

        // ---------- Garzas en la orilla ----------
        const heron = Builder(),
          grey = col(`#9ea5aa`),
          pale = col(`#dfe1de`),
          black = col(`#2a2c2e`),
          beak = col(`#d9a63c`),
          legs = col(`#7b6a3d`);
        const HERONS = [];
        for (const [tx, tz] of [
          [2053, 4949],
          [3300, 6040],
          [4560, 5660],
          [200, 6010],
          [-900, 6000],
        ]) {
          const f = findBank(tx, tz, 1.4, (g, wl) => g > wl + 0.2 && g < wl + 2.2, 2);
          if (!f) continue;
          const face = Math.atan2(-f.r.nz * f.s, -f.r.nx * f.s) + (hash(tx, 1) - 0.5) * 1.2,
            ca = Math.cos(face),
            sa = Math.sin(face),
            at = (fw, side) => [f.x + ca * fw - sa * side, f.z + sa * fw + ca * side],
            y = f.g;
          for (const sd of [-0.09, 0.09]) {
            const [lx, lz] = at(-0.05, sd);
            heron.box(lx, y - 0.1, lz, 0.04, 0.04, 0.85, face, legs);
          }
          const [bx, bz] = at(0, 0);
          heron.blob(sph, bx, y + 0.95, bz, 0.42, 0.19, 0.18, face, grey);
          const [tx2, tz2] = at(-0.42, 0);
          heron.box(tx2, y + 0.86, tz2, 0.3, 0.2, 0.06, face, black, { tilt: -0.35 });
          const [nx, nz] = at(0.38, 0);
          heron.box(nx, y + 1.2, nz, 0.6, 0.07, 0.07, face, pale, { tilt: 1.15 });
          const [hx, hz] = at(0.5, 0);
          heron.blob(sph, hx, y + 1.5, hz, 0.1, 0.07, 0.065, face, pale);
          heron.box(hx + ca * 0.03, y + 1.53, hz + sa * 0.03, 0.12, 0.03, 0.02, face + Math.PI, black, { tilt: 0.25 });
          const [kx, kz] = at(0.68, 0);
          heron.box(kx, y + 1.47, kz, 0.24, 0.035, 0.03, face, beak, { tf: 0.2 });
          HERONS.push([Math.round(f.x), Math.round(f.z), +(y - f.r.wl).toFixed(2)]);
        }
        heron.tris && root.add(mesh(heron, matSolid, `Garzas`));

        // ---------- Pescadores sentados en su piedra ----------
        const fish = Builder(),
          FISHERS = [];
        for (const [tx, tz] of [
          [1779, 5319],
          [4560, 5540],
        ]) {
          const f = findBank(tx, tz, -0.8, (g, wl) => g < wl - 0.3, 3);
          if (!f) continue;
          const r = f.r,
            face = Math.atan2(-r.nz * f.s, -r.nx * f.s),
            ca = Math.cos(face),
            sa = Math.sin(face),
            top = r.wl + 0.75,
            at = (fw, side) => [f.x + ca * fw - sa * side, f.z + sa * fw + ca * side];
          fish.blob(sphR, f.x, r.wl - 0.25, f.z, 1.5, 1.0, 1.2, face + 0.4, col(`#7d7a74`));
          fish.blob(sphR, ...(([a, b]) => [a, r.wl - 0.4, b])(at(-1.2, 1.0)), 0.9, 0.7, 0.8, face, col(`#6f6c66`));
          const jacket = col(`#4a5d3a`),
            trousers = col(`#2e3a52`),
            skin = col(`#d9b08c`);
          for (const sd of [-0.12, 0.12]) {
            const [lx, lz] = at(0.2, sd);
            fish.box(lx, top, lz, 0.45, 0.15, 0.15, face, trousers);
            const [kx, kz] = at(0.42, sd);
            fish.box(kx, top - 0.45, kz, 0.14, 0.14, 0.5, face, trousers);
          }
          const [bx, bz] = at(-0.02, 0);
          fish.box(bx, top, bz, 0.28, 0.44, 0.62, face, jacket, { tilt: -0.12 });
          const [hx, hz] = at(0.0, 0);
          fish.blob(sph, hx, top + 0.78, hz, 0.12, 0.13, 0.12, face, skin);
          fish.blob(sph, hx, top + 0.88, hz, 0.15, 0.05, 0.15, face, col(`#2d2d2d`));
          const [ax, az] = at(0.22, 0);
          fish.box(ax, top + 0.38, az, 0.4, 0.5, 0.1, face, jacket);
          // caña y sedal
          const rodL = 3.4,
            tilt = 0.5,
            [rx, rz] = at(0.35, 0.05);
          fish.box(rx + ca * (rodL / 2) * Math.cos(tilt), top + 0.4 + (rodL / 2) * Math.sin(tilt), rz + sa * (rodL / 2) * Math.cos(tilt), rodL, 0.035, 0.035, face, col(`#3b2d22`), { tilt });
          const tipX = rx + ca * rodL * Math.cos(tilt),
            tipZ = rz + sa * rodL * Math.cos(tilt),
            tipY = top + 0.4 + rodL * Math.sin(tilt);
          fish.box(tipX, r.wl, tipZ, 0.012, 0.012, tipY - r.wl, 0, col(`#e8e8e8`));
          fish.blob(sph, tipX, r.wl + 0.05, tipZ, 0.05, 0.05, 0.05, 0, col(`#d8452f`));
          FISHERS.push([Math.round(f.x), Math.round(f.z), +(top - r.wl).toFixed(2)]);
        }
        fish.tris && root.add(mesh(fish, matSolid, `Pescadores`));

        // ---------- Patos que nadan en corro ----------
        const duckGeo = (male) => {
          const b = Builder(),
            body = col(male ? `#8d8476` : `#8b6b4a`),
            head = col(male ? `#1f5b3a` : `#7a5c3e`),
            bill = col(male ? `#d8b33a` : `#c08a3a`);
          b.blob(sph, 0, 0.07, 0, 0.3, 0.13, 0.17, 0, body);
          b.box(-0.27, 0.08, 0, 0.14, 0.12, 0.08, 0, col(male ? `#2b2b2b` : `#6b4e33`), { tb: 0.3, tilt: 0.3 });
          male && b.box(0.17, 0.16, 0, 0.06, 0.13, 0.04, 0, col(`#f2f2ee`));
          b.blob(sph, 0.2, 0.25, 0, 0.09, 0.08, 0.075, 0, head);
          b.box(0.31, 0.22, 0, 0.1, 0.06, 0.025, 0, bill, { tf: 0.6 });
          return b;
        };
        const dm = mesh(duckGeo(!0), matSolid),
          df = mesh(duckGeo(!1), matSolid);
        for (const [tx, tz, n] of [
          [1985, 5160, 4],
          [2960, 5600, 3],
          [4470, 5520, 4],
          [820, 6010, 3],
          [3600, 6120, 3],
        ]) {
          const f = findBank(tx, tz, -9, (g, wl) => g < wl - 0.6, 4);
          if (!f) continue;
          for (let q = 0; q < n; q++) {
            const m = new T.Mesh((q % 2 ? df : dm).geometry, matSolid);
            m.name = `Pato`;
            root.add(m);
            ducks.push({ m, cx: f.x, cz: f.z, y: f.r.wl, R: 1.5 + q * 0.9 + hash(tx, q) * 1.2, w: (0.06 + 0.04 * hash(q, tz)) * (hash(tx, tz) < 0.5 ? 1 : -1), ph: q * 1.4 + hash(q, tx) * 2 });
          }
          TRIS += (dm.geometry.index.count / 3) * n;
        }

        // ---------- Catamarán de paseo, al sur del puente de Belesar ----------
        {
          const b = Builder(),
            white = col(`#f2f0ea`),
            blue = col(`#2c5f8a`),
            glass = col(`#2b3a44`),
            deck = col(`#d8d2c4`),
            canvas = col(`#e9e2cf`),
            rail = col(`#c9ccce`);
          for (const z of [-2.5, 2.5]) {
            b.box(0, -0.9, z, 21, 1.7, 2.0, 0, white, { tf: 0.3 });
            b.box(0.1, 0.55, z, 21.05, 1.75, 0.28, 0, blue, { tf: 0.3 });
          }
          b.box(-0.3, 1.1, 0, 19.5, 6.6, 0.3, 0, deck);
          b.box(-1, 1.4, 0, 12.5, 5.6, 2.3, 0, white);
          b.box(-1, 2.25, 0, 12.6, 5.7, 0.95, 0, glass);
          b.box(-1.2, 3.7, 0, 14, 6.3, 0.25, 0, white);
          b.box(4.4, 3.95, 0, 3, 3.2, 1.7, 0, white);
          b.box(4.4, 4.55, 0, 3.05, 3.25, 0.75, 0, glass);
          b.box(4.4, 5.65, 0, 3.4, 3.6, 0.15, 0, white);
          for (const z of [-3.05, 3.05]) {
            b.box(-2.4, 4.85, z, 11.5, 0.07, 0.07, 0, rail);
            for (let x = -8; x <= 3; x += 2.75) b.box(x, 3.95, z, 0.07, 0.07, 0.95, 0, rail);
          }
          b.box(-8.15, 4.85, 0, 0.07, 6.1, 0.07, 0, rail);
          b.box(-5, 6.25, 0, 6.4, 5.6, 0.12, 0, canvas);
          for (const [x, z] of [
            [-7.8, -2.6],
            [-7.8, 2.6],
            [-2.2, -2.6],
            [-2.2, 2.6],
          ])
            b.box(x, 3.95, z, 0.09, 0.09, 2.3, 0, rail);
          // bancos en la cubierta de arriba
          for (let x = -7; x <= -3; x += 1.6) b.box(x, 3.95, 0, 0.5, 4.2, 0.45, 0, col(`#9a7a55`));
          boat = mesh(b, matSolid, `Catamarán de paseo`);
          root.add(boat);
          // camino: el cañón desde el sur del puente y el Miño hasta el oeste de la curva
          const nodes = [];
          for (const r of CY) r.z >= 5345 && nodes.push([r.x, r.z, r.wl]);
          for (let k = 0; k < V.length && k < 110; k++) nodes.push([V[k].x, V[k].z, V[k].wl]);
          const S = [0];
          for (let k = 1; k < nodes.length; k++) S.push(S[k - 1] + Math.hypot(nodes[k][0] - nodes[k - 1][0], nodes[k][1] - nodes[k - 1][1]));
          path = { nodes, S, L: S[S.length - 1], yaw: null };
          // Embarcadoiros: en cada extremo el barco se arrima a la orilla más llana, de costado,
          // donde hay fondo bajo los dos cascos, y deja a la gente en tierra firme.
          const RAMP = 170;
          const deepOk = (cx, cz, ux, uz, nx, nz, wl) => {
            for (let a = -11; a <= 11; a += 5.5)
              for (const w of [-3.7, 0, 3.7]) {
                const g = lv.ground(cx + ux * a + nx * w, cz + uz * a + nz * w);
                if (!Number.isFinite(g) || g > wl - 0.9) return !1;
              }
            return !0;
          };
          const stop = (k0, k1, name) => {
            const [x, z, wl] = nodes[k0],
              [x2, z2] = nodes[k1],
              l = Math.hypot(x2 - x, z2 - z) || 1,
              ux = (x2 - x) / l,
              uz = (z2 - z) / l;
            let best = null;
            for (const sd of [1, -1]) {
              const nx = -uz * sd,
                nz = ux * sd;
              let bank = 0;
              for (let o = 1; o < 260; o += 1) {
                const g = lv.ground(x + nx * o, z + nz * o);
                if (Number.isFinite(g) && g > wl + 0.3) {
                  bank = o;
                  break;
                }
              }
              if (!bank) continue;
              const g2 = lv.ground(x + nx * (bank + 2), z + nz * (bank + 2)),
                g8 = lv.ground(x + nx * (bank + 9), z + nz * (bank + 9)),
                steep = Math.abs(g8 - g2) / 7 + (g2 > wl + 3 ? 1 : 0);
              let off = 0;
              for (let o = bank - 5; o > 0; o -= 1)
                if (deepOk(x + nx * o, z + nz * o, ux, uz, nx, nz, wl)) {
                  off = o;
                  break;
                }
              if (!off) continue;
              (!best || steep < best.steep) && (best = { nx, nz, bank, off, steep });
            }
            if (!best) return null;
            const { nx, nz, bank, off } = best,
              lx = x + nx * (bank + 3.5),
              lz = z + nz * (bank + 3.5);
            return {
              name,
              k0,
              x,
              z,
              wl,
              ux,
              uz,
              nx,
              nz,
              off,
              bank,
              land: [lx, lz, lv.ground(lx, lz)],
              berth: [x + nx * off, z + nz * off],
              // rumbo (0 norte, 90 este) mirando tierra adentro, para bajar
              inland: ((Math.atan2(nx, -nz) * 180) / Math.PI + 360) % 360,
            };
          };
          const N = nodes.length;
          path.stops = [stop(0, Math.min(N - 1, 4), `Belesar`), stop(N - 1, Math.max(0, N - 5), `a curva do Miño`)];
          // desvío lateral de cada nodo hacia su embarcadoiro, que crece al acercarse
          path.off = nodes.map(() => [0, 0]);
          path.stops.forEach((st, e) => {
            if (!st) return;
            for (let k = 0; k < N; k++) {
              const d = e ? path.L - S[k] : S[k];
              if (d > RAMP) continue;
              const u = 1 - d / RAMP,
                w = u * u * (3 - 2 * u),
                [x, z, wl] = nodes[k],
                k2 = Math.min(N - 1, k + 1),
                k1 = Math.max(0, k - 1),
                l = Math.hypot(nodes[k2][0] - nodes[k1][0], nodes[k2][1] - nodes[k1][1]) || 1,
                ux = (nodes[k2][0] - nodes[k1][0]) / l,
                uz = (nodes[k2][1] - nodes[k1][1]) / l;
              let o = st.off * w;
              while (o > 0 && !deepOk(x + st.nx * o, z + st.nz * o, ux, uz, -uz, ux, wl)) o -= 1;
              path.off[k] = [st.nx * Math.max(0, o), st.nz * Math.max(0, o)];
            }
          });
          // pantalán de madera en cada embarcadoiro
          const pier = Builder(),
            plank = col(`#8a6a4a`),
            postC = col(`#5d4129`);
          for (const st of path.stops) {
            if (!st) continue;
            const ang = Math.atan2(st.nz, st.nx),
              y = st.wl + 0.55,
              a0 = st.off + 4.2,
              a1 = st.bank + 2.5,
              len = a1 - a0,
              mid = (a0 + a1) / 2;
            if (len < 1 || E.embarcadoiros) continue; // los hace el plugin embarcadoiros
            pier.box(st.x + st.nx * mid, y, st.z + st.nz * mid, len, 2.6, 0.18, ang, plank);
            for (let a = a0 + 0.3; a <= a1; a += 2.4)
              for (const sd of [-1.2, 1.2]) {
                const px = st.x + st.nx * a - st.nz * sd,
                  pz = st.z + st.nz * a + st.nx * sd,
                  g = lv.ground(px, pz);
                pier.box(px, Math.min(g, st.wl) - 1.5, pz, 0.2, 0.2, y - Math.min(g, st.wl) + 1.5 + 0.6, 0, postC);
              }
            // bolardo y letrero
            const bx = st.x + st.nx * (a0 + 0.6),
              bz = st.z + st.nz * (a0 + 0.6);
            pier.box(bx, y + 0.18, bz, 0.3, 0.3, 0.45, 0, col(`#3b3f42`));
            const sx = st.land[0] + st.nz * 2.2,
              sz = st.land[1] - st.nx * 2.2,
              sg = lv.ground(sx, sz);
            pier.box(sx, sg - 0.2, sz, 0.16, 0.16, 2.6, 0, postC);
            st.sign = [sx, sg, sz];
            if (T.Sprite && T.CanvasTexture && typeof document !== `undefined`) {
              const c = document.createElement(`canvas`);
              ((c.width = 512), (c.height = 168));
              const g = c.getContext(`2d`);
              if (g) {
                g.fillStyle = `#2c5f8a`;
                g.fillRect(0, 0, 512, 168);
                g.strokeStyle = `#f2f0ea`;
                g.lineWidth = 8;
                g.strokeRect(6, 6, 500, 156);
                g.fillStyle = `#f2f0ea`;
                g.textAlign = `center`;
                g.textBaseline = `middle`;
                g.font = `600 44px Georgia, serif`;
                g.fillText(`Catamarán do Miño`, 256, 62);
                g.font = `400 30px Georgia, serif`;
                g.fillText(`embarcadoiro · ${st.name}`, 256, 120);
                const tx = new T.CanvasTexture(c);
                T.SRGB && (tx.colorSpace = T.SRGB);
                const sp = new T.Sprite(new T.SpriteMaterial({ map: tx }));
                sp.scale.set(2.4, (2.4 * 168) / 512, 1);
                sp.position.set(sx, sg + 2.8, sz);
                sp.name = `Letrero del embarcadoiro`;
                root.add(sp);
              }
            }
          }
          pier.tris && root.add(mesh(pier, matSolid, `Embarcadoiros`));
        }

        // ---------- Destellos de sol sobre el agua ----------
        if (T.Points && T.ShaderMaterial) {
          const N = Math.min(2400, ALL.length * 5),
            pos = new Float32Array(N * 3),
            seed = new Float32Array(N);
          for (let i = 0; i < N; i++) {
            const r = ALL[Math.floor(hash(i, 0.3) * ALL.length)],
              o = (hash(i, 1.7) * 2 - 1) * r.hw * 0.85,
              a = (hash(i, 2.9) - 0.5) * 15;
            pos[i * 3] = r.x + r.nx * o + r.nz * a;
            pos[i * 3 + 1] = r.wl + 0.15;
            pos[i * 3 + 2] = r.z + r.nz * o - r.nx * a;
            seed[i] = hash(i, 4.1);
          }
          const geo = new T.BufferGeometry();
          geo.setAttribute(`position`, new T.BufferAttribute(pos, 3));
          geo.setAttribute(`seed`, new T.BufferAttribute(seed, 1));
          glintUni = { clock: { value: 0 }, amount: { value: 0 } };
          const mat = new T.ShaderMaterial({
            transparent: !0,
            depthWrite: !1,
            blending: T.AdditiveBlending ?? 2,
            uniforms: glintUni,
            vertexShader: `attribute float seed;uniform float clock;varying float tw;
  void main(){
   vec4 mv=viewMatrix*modelMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*mv;
   float d=-mv.z;
   gl_PointSize=clamp(140./d,1.,5.)*step(d,900.);
   float s=sin(clock*(1.3+seed*2.2)+seed*80.);
   tw=pow(max(0.,s),6.);
  }`,
            fragmentShader: `uniform float amount;varying float tw;
  void main(){
   float d=length(gl_PointCoord-.5);
   float a=smoothstep(.5,.05,d)*amount*tw;
   if(a<.01)discard;
   gl_FragColor=vec4(1.,.86,.6,a);
   #include <colorspace_fragment>
  }`,
          });
          const pts = new T.Points(geo, mat);
          pts.frustumCulled = !1;
          pts.renderOrder = 6;
          pts.name = `Destellos del Miño`;
          root.add(pts);
        }

        // ---------- Miradoiro sobre el cañón, frente a Belesar ----------
        {
          const mx = 4340,
            mz = 5300,
            face = Math.atan2(5262 - mz, 4490 - mx),
            ca = Math.cos(face),
            sa = Math.sin(face),
            at = (fw, side) => [mx + ca * fw - sa * side, mz + sa * fw + ca * side];
          // la tarima va a la altura del suelo donde se pisa; cuesta abajo la sostiene el murete
          const y = lv.ground(...at(-0.6, 0)) + 0.15,
            b = Builder(),
            wood = col(`#8a6a4a`),
            dark = col(`#5d4129`),
            stone = col(`#9b968c`),
            iron = col(`#3b3f42`);
          // tarima de madera sobre un murete de piedra
          b.box(mx, y - 4, mz, 6.4, 8.4, 4, face, stone);
          b.box(mx, y - 0.02, mz, 6.6, 8.6, 0.22, face, wood);
          // barandilla en tres lados, la del frente hacia el río
          for (const [fw, side, len, ang] of [
            [3.2, 0, 8.4, face + Math.PI / 2],
            [0, 4.2, 6.4, face],
            [0, -4.2, 6.4, face],
          ]) {
            const [rx, rz] = at(fw, side);
            b.box(rx, y + 1.0, rz, len, 0.09, 0.09, ang, iron);
            b.box(rx, y + 0.55, rz, len, 0.05, 0.05, ang, iron);
            const n = Math.round(len / 1.4);
            for (let q = 0; q <= n; q++) {
              const t = q / n - 0.5,
                px = rx + Math.cos(ang) * len * t,
                pz = rz + Math.sin(ang) * len * t;
              b.box(px, y, pz, 0.07, 0.07, 1.05, ang, iron);
            }
          }
          // banco mirando al cañón
          const [bx, bz] = at(-0.6, 0);
          b.box(bx, y + 0.42, bz, 0.5, 2.2, 0.08, face, wood);
          (E.bancos ??= []).push([bx, y + 0.5, bz, Math.atan2(ca, sa), 0, { fijo: 1 }]); // Sentarse
          b.box(bx - ca * 0.24, y + 0.52, bz - sa * 0.24, 0.07, 2.2, 0.45, face, wood, { tilt: 0 });
          for (const sd of [-0.9, 0.9]) {
            const [lx, lz] = at(-0.6, sd);
            b.box(lx, y, lz, 0.45, 0.08, 0.42, face, dark);
          }
          // poste del letrero
          const [px, pz] = at(-2.6, 3.4);
          b.box(px, y, pz, 0.16, 0.16, 2.3, face, dark);
          root.add(mesh(b, matSolid, `Miradoiro de Belesar`));
          if (T.Sprite && T.CanvasTexture && typeof document !== `undefined`) {
            const c = document.createElement(`canvas`);
            ((c.width = 512), (c.height = 168));
            const g = c.getContext(`2d`);
            if (g) {
              g.fillStyle = `#6b4a33`;
              g.fillRect(0, 0, 512, 168);
              g.strokeStyle = `#4a3222`;
              g.lineWidth = 10;
              g.strokeRect(5, 5, 502, 158);
              g.fillStyle = `#fff6e6`;
              g.textAlign = `center`;
              g.textBaseline = `middle`;
              g.font = `600 46px Georgia, serif`;
              g.fillText(`Miradoiro de Belesar`, 256, 62);
              g.font = `400 30px Georgia, serif`;
              g.fillText(`el cañón del Miño`, 256, 120);
              const tx = new T.CanvasTexture(c);
              T.SRGB && (tx.colorSpace = T.SRGB);
              const sp = new T.Sprite(new T.SpriteMaterial({ map: tx }));
              sp.scale.set(2.6, (2.6 * 168) / 512, 1);
              sp.position.set(px, y + 2.6, pz);
              sp.name = `Letrero del miradoiro`;
              root.add(sp);
            }
          }
          mirador = { x: bx, z: bz, y, face, ax: at(-0.6, 0), plat: [mx, mz] };
        }
        globalThis.__rioVida = {
          tris: TRIS,
          barcas: barcas.map(({ m, y }) => [Math.round(m.position.x), Math.round(m.position.z), +(lv.ground(m.position.x, m.position.z) - y).toFixed(2)]),
          ducks: ducks.length,
          herons: HERONS,
          fishers: FISHERS,
          path: path && {
            n: path.nodes.length,
            L: Math.round(path.L),
            minDepth: +Math.min(...path.nodes.map(([x, z, w]) => w - Math.max(lv.ground(x + 3, z), lv.ground(x - 3, z), lv.ground(x, z + 3), lv.ground(x, z - 3)))).toFixed(1),
          },
          mirador,
          stops: path?.stops?.map((st) => st && { name: st.name, off: st.off, bank: st.bank, land: st.land.map((v) => +v.toFixed(2)), berth: st.berth.map(Math.round), wl: +st.wl.toFixed(2) }),
          warp: (sec) => (boatWarp += sec),
          boat: () => B,
        };
      }
      let mirador = null;

      // sentarse en el banco del miradoiro
      E.actions?.add({
        id: `rio-vida-banco`,
        label: `Sentarse en el banco`,
        radius: 1.6,
        distance: (p) => (mirador && p?.space === `earth` && !p.inside ? Math.hypot(p.x - mirador.x, p.z - mirador.z) : 1 / 0),
        run: () => lv.gesture?.(`sit`),
      });

      // Horario del catamarán: sale de un embarcadoiro, recorre el río despacio (arranca y llega
      // suave) y espera un rato en el otro antes de volver. Va por la hora real, así que
      // siempre está en el mismo punto del viaje para todo el mundo.
      const VMAX = 5.5,
        DWELL = 45,
        TURN = 75;
      let boatWarp = 0,
        B = null;
      const legT = () => (Math.PI * path.L) / (2 * VMAX);
      function pos(s) {
        const { nodes, S, off } = path;
        let lo = 0,
          hi = S.length - 1;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          S[mid] <= s ? (lo = mid) : (hi = mid);
        }
        const a = nodes[lo],
          b = nodes[hi],
          u = Math.max(0, Math.min(1, (s - S[lo]) / (S[hi] - S[lo] || 1))),
          oa = off?.[lo] ?? [0, 0],
          ob = off?.[hi] ?? [0, 0];
        return [a[0] + oa[0] + (b[0] + ob[0] - a[0] - oa[0]) * u, a[1] + oa[1] + (b[1] + ob[1] - a[1] - oa[1]) * u, a[2] + (b[2] - a[2]) * u];
      }
      function boatAt(t) {
        const L = path.L,
          lt = legT(),
          cyc = 2 * (lt + DWELL);
        let c = ((t % cyc) + cyc) % cyc,
          s,
          state,
          end,
          wait,
          dir;
        // 0: espera en Belesar · 1: baja · 2: espera en la curva · 3: sube
        if (c < DWELL) ((s = 0), (state = `docked`), (end = 0), (wait = DWELL - c), (dir = 1));
        else if (c < DWELL + lt) {
          const u = (c - DWELL) / lt;
          ((s = (L * (1 - Math.cos(Math.PI * u))) / 2), (state = `moving`), (end = 1), (wait = lt - (c - DWELL)), (dir = 1));
        } else if (c < 2 * DWELL + lt) ((s = L), (state = `docked`), (end = 1), (wait = 2 * DWELL + lt - c), (dir = -1));
        else {
          const u = (c - 2 * DWELL - lt) / lt;
          ((s = L - (L * (1 - Math.cos(Math.PI * u))) / 2), (state = `moving`), (end = 0), (wait = cyc - c), (dir = -1));
        }
        const [x, z, y] = pos(s),
          [x2, z2] = pos(Math.max(0, Math.min(L, s + dir * 2))),
          [x3, z3] = pos(Math.max(0, Math.min(L, s - dir * 2)));
        let dx = x2 - x3,
          dz = z2 - z3;
        // al llegar y mientras espera, ya mira hacia la salida
        const rem = state === `docked` ? 0 : end ? L - s : s;
        if (state === `docked` || rem < TURN) {
          const [a, b] = end ? [pos(L - 4), pos(L)] : [pos(4), pos(0)];
          ((dx = a[0] - b[0]), (dz = a[1] - b[1]));
        }
        return { x, z, y, dx, dz, s, state, end, wait, dir };
      }
      let clock = 0;
      E.bus.on(`frame`, ({ dt, env, player }) => {
        const p = player ?? E.player();
        const on = !!p && p.space === `earth` && !p.inside && p.z > 3200;
        root.visible = on;
        if (!on) return;
        built || build();
        if (!built) return;
        const d = Math.min(0.1, Math.max(0, (dt ?? 16) > 1 ? (dt ?? 16) / 1000 : dt ?? 0.016));
        clock += d;
        const calm = lv.calm?.();
        if (boat && path) {
          const now = Date.now() / 1000 + boatWarp,
            jump = path.lastT == null ? 0 : now - path.lastT,
            q = boatAt(now);
          path.lastT = now;
          boat.position.set(q.x, q.y + (calm ? 0 : 0.06 * Math.sin(clock * 1.2)), q.z);
          const want = Math.atan2(-q.dz, q.dx);
          if (path.yaw == null || jump > 3 || jump < 0) path.yaw = want;
          let dy = want - path.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          path.yaw += Math.sign(dy) * Math.min(Math.abs(dy), 0.35 * Math.max(d, jump));
          boat.rotation.y = path.yaw;
          boat.rotation.x = calm ? 0 : 0.012 * Math.sin(clock * 0.8);
          // la cubierta de arriba (con bancos y toldo) es donde va la gente
          B = {
            x: q.x,
            z: q.z,
            y: boat.position.y,
            wl: q.y,
            yaw: path.yaw,
            deckY: boat.position.y + 3.95,
            state: q.state,
            end: q.end,
            wait: q.wait,
            s: q.s,
            L: path.L,
            stops: path.stops,
          };
          E.bus.emit(`rio-barco`, B);
        }
        // solo se animan los patos y las barcas cercanos
        for (const k of ducks) {
          const far = Math.abs(k.cx - p.x) + Math.abs(k.cz - p.z) > 260;
          if (far && k.m.userData.ok) continue;
          k.m.userData.ok = !0;
          const a = k.ph + clock * k.w;
          k.m.position.set(k.cx + Math.cos(a) * k.R, k.y + (calm ? 0 : 0.03 * Math.sin(clock * 2 + k.ph)), k.cz + Math.sin(a) * k.R);
          k.m.rotation.y = -(a + (k.w > 0 ? Math.PI / 2 : -Math.PI / 2));
        }
        if (!calm)
          for (const k of barcas) {
            if (Math.abs(k.m.position.x - p.x) + Math.abs(k.m.position.z - p.z) > 200) continue;
            k.m.position.y = k.y + 0.05 * Math.sin(clock * 1.1 + k.ph);
            k.m.rotation.z = 0.025 * Math.sin(clock * 0.9 + k.ph);
          }
        if (glintUni) {
          glintUni.clock.value = clock;
          const want = (env?.golden ?? 0) * 0.95 + Math.max(0, (env?.light ?? 0) - 0.5) * 0.35;
          glintUni.amount.value += (want - glintUni.amount.value) * 0.03;
        }
      });
    },
  });
})();
