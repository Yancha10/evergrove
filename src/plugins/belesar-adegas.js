// Plugin: adegas de Belesar
// ------------------------------------------------------------------------------
// El carácter vinícola de la Ribeira Sacra en Belesar: pequeñas adegas de piedra metidas
// en la ladera de los socalcos (fachada de granito, puerta de madera y tejado de teja),
// bocoys de castaño apilados junto a algunas, lagares de piedra con su viga, cestos de
// vendimia al borde de los bancales y un monorraíl con su vagoneta que sube y baja
// despacio por el socalco más empinado, como los que se usan en la vendimia del Miño.
// Los sitios se buscaron sobre el relieve real del juego (rellano delante de la puerta,
// la parte de atrás enterrada en la ladera, lejos de casas, del agua, del puente y del
// miradoiro) y aquí solo se comprueban otra vez contra el suelo antes de construir.
// Coste: todo va fundido en trozos de 160 m (una malla por trozo) más la vagoneta; se
// construye la primera vez que alguien se acerca y solo se ve a menos de unos 350 m.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `belesar-adegas`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.BufferGeometry || !T.CylinderGeometry || !lv?.ground) return;
      // Adegas: x, z (centro), rumbo de la fachada (cuesta abajo), y qué lleva al lado:
      // b bocoys, l lagar, c cestos
      const ADEGAS = [
        [4620, 5272, -1.26, `bc`],
        [4566, 5136, -1.144, `c`],
        [4610, 5230, -1.158, `lc`],
        [4606, 5198, -1.098, `b`],
        [4330, 5378, 1.632, `bc`],
        [4314, 5322, 1.994, `lc`],
        [4302, 5280, 2.126, `b`],
        [4648, 5288, -1.126, `c`],
        [4642, 5248, -1.181, `bc`],
        [4720, 5244, -1.064, `lc`],
        [4676, 5244, -1.107, `b`],
        [4716, 5156, -0.862, `bc`],
      ];
      // Monorraíl: pie (x, z), rumbo cuesta arriba y largo
      const RAIL = { x: 4596, z: 5144, yaw: 2.003, L: 44 };
      const CX = 4540,
        CZ = 5230,
        CELL = 160,
        SEE = 350;
      const W = 4.4, // ancho de la adega (a lo largo de la curva de nivel)
        D = 5.2, // fondo (cuesta arriba)
        HW = 2.6; // altura del muro en la fachada

      const root = new T.Group();
      root.name = `Adegas de Belesar`;
      root.visible = !1;
      E.world.add(root);

      // ---------- geometría fundida con colores por vértice ----------
      const col = new Map();
      const color = (h) => col.get(h) ?? (col.set(h, new T.Color(h)), col.get(h));
      // Cubo hecho a mano (el juego no da BoxGeometry a los plugins)
      const CUBE = (() => {
        const P = [],
          N = [],
          I = [];
        for (const [n, u, v] of [
          [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
          [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
          [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
          [[0, -1, 0], [0, 0, -1], [1, 0, 0]],
          [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
          [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
        ]) {
          const k = P.length / 3;
          for (const [a, b] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ]) {
            P.push(...[0, 1, 2].map((i) => n[i] * 0.5 + u[i] * a * 0.5 + v[i] * b * 0.5));
            N.push(...n);
          }
          I.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
        return { P, N, I };
      })();
      const fromGeo = (g) => ({ P: [...g.attributes.position.array], N: [...g.attributes.normal.array], I: g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()] });
      const CYL10 = fromGeo(new T.CylinderGeometry(0.5, 0.5, 1, 10)),
        CYL6O = fromGeo(new T.CylinderGeometry(0.5, 0.5, 1, 6, 1, !0)),
        CYL8 = fromGeo(new T.CylinderGeometry(0.5, 0.5, 1, 8)),
        PRISM = fromGeo(new T.CylinderGeometry(0.5, 0.5, 1, 3)),
        BASKET = fromGeo(new T.CylinderGeometry(0.5, 0.38, 1, 8, 1, !0)),
        GRAPES = fromGeo(new T.SphereGeometry(0.5, 6, 3));
      const Builder = () => ({ P: [], N: [], C: [], I: [], tris: 0 });
      // Pone una pieza: escala (sx,sy,sz), giro sobre z local (roll), inclinación sobre x
      // local (tilt) y rumbo (yaw), con la base de la pieza en (x,y,z).
      function put(b, src, x, y, z, sx, sy, sz, yaw, hex, tilt = 0, roll = 0) {
        const c = color(hex),
          cy = Math.cos(yaw),
          sy_ = Math.sin(yaw),
          ct = Math.cos(tilt),
          st = Math.sin(tilt),
          cr = Math.cos(roll),
          sr = Math.sin(roll),
          k = b.P.length / 3;
        const tr = (vx, vy, vz) => {
          const ax = vx * cr - vy * sr,
            ay = vx * sr + vy * cr,
            by = ay * ct - vz * st,
            bz = ay * st + vz * ct;
          return [ax * cy + bz * sy_, by, -ax * sy_ + bz * cy];
        };
        for (let i = 0; i < src.P.length; i += 3) {
          const [px, py, pz] = tr(src.P[i] * sx, (src.P[i + 1] + 0.5) * sy, src.P[i + 2] * sz);
          b.P.push(px + x, py + y, pz + z);
          const [nx, ny, nz] = tr(src.N[i] / (sx || 1), src.N[i + 1] / (sy || 1), src.N[i + 2] / (sz || 1)),
            l = Math.hypot(nx, ny, nz) || 1;
          b.N.push(nx / l, ny / l, nz / l);
          b.C.push(c.r, c.g, c.b);
        }
        for (const i of src.I) b.I.push(i + k);
        b.tris += src.I.length / 3;
      }
      const box = (b, x, y, z, sx, sy, sz, yaw, hex, tilt, roll) => put(b, CUBE, x, y, z, sx, sy, sz, yaw, hex, tilt, roll);
      function mesh(b, material) {
        if (!b.I.length) return null;
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(b.P), 3));
        g.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(b.N), 3));
        g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(b.C), 3));
        g.setIndex(new T.BufferAttribute(b.P.length / 3 > 65535 ? new Uint32Array(b.I) : new Uint16Array(b.I), 1));
        g.computeBoundingSphere?.();
        return new T.Mesh(g, material);
      }
      const mat = new T.MeshLambertMaterial({ vertexColors: !0 });

      // ---------- lo que no se pisa: casas, agua, puente, miradoiro y lo ya puesto ----------
      let H = null;
      const poly = new Map();
      const houses = () => (H ??= (lv.houses?.() ?? []).map(([id, , , x, z, w, d]) => ({ id, x, z, r: Math.hypot(w, d) / 2 })).filter((h) => Math.hypot(h.x - CX, h.z - CZ) < 600));
      // Distancia (negativa si está dentro) a la casa más cercana
      function houseGap(x, z, reach = 30) {
        let best = 1e9;
        for (const h of houses()) {
          if (Math.abs(h.x - x) > h.r + reach || Math.abs(h.z - z) > h.r + reach) continue;
          if (!poly.has(h.id)) poly.set(h.id, lv.edges?.(h.id) ?? []);
          const e = poly.get(h.id);
          if (!e.length) {
            best = Math.min(best, Math.hypot(h.x - x, h.z - z) - h.r);
            continue;
          }
          let inside = !1,
            m = 1e9;
          for (const [ex, ez, dx, dz] of e) {
            const L = dx * dx + dz * dz || 1,
              t = Math.max(0, Math.min(1, ((x - ex) * dx + (z - ez) * dz) / L));
            m = Math.min(m, Math.hypot(x - ex - t * dx, z - ez - t * dz));
            ez > z != ez + dz > z && x < ((z - ez) * dx) / dz + ex && (inside = !inside);
          }
          best = Math.min(best, inside ? -m : m);
        }
        return best;
      }
      // Agua del cañón (encoro y río) en celdas de 10 m, como en fauna-monte
      const RS = globalThis.__LV_RS,
        RSX = 3600,
        RSZ = 300;
      let rsRows = null;
      function wetNear(x, z, m) {
        if (!RS?.step) return !1;
        if (!rsRows) {
          rsRows = new Map();
          for (const runs of [RS.resRuns ?? [], RS.rivRuns ?? []])
            for (let k = 0; k + 2 < runs.length; k += 3) (rsRows.get(runs[k]) ?? (rsRows.set(runs[k], []), rsRows.get(runs[k]))).push([runs[k + 1], runs[k + 1] + runs[k + 2] - 1]);
        }
        const st = RS.step,
          i = Math.floor((z - RSZ) / st),
          j = Math.floor((x - RSX) / st),
          r = Math.ceil(m / st);
        for (let a = i - r; a <= i + r; a++) for (const [c0, c1] of rsRows.get(a) ?? []) if (c1 >= j - r && c0 <= j + r) return !0;
        return !1;
      }
      function bridgeGap(x, z) {
        let m = 1e9;
        for (const { a, b } of lv.bridges?.() ?? []) {
          const dx = b[0] - a[0],
            dz = b[2] - a[2],
            t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)));
          m = Math.min(m, Math.hypot(x - a[0] - t * dx, z - a[2] - t * dz));
        }
        return m;
      }
      // Miradoiro de Belesar (rio-vida), embarcaderos (ribeira-sacra) y la fuente, el cruceiro
      // y los bancos que pone aldea-detalle en Belesar
      const AVOID = [
        [4340, 5300, 9],
        [4493, 5181, 14],
        [4502, 5288, 12],
        [4395, 5214, 10],
        [4524, 5208, 4],
        [4580, 5192, 2],
        [4521, 5237, 1.5],
        [4520, 5145, 1.5],
        [4525, 5182, 1.5],
        [4544, 5237, 1.5],
        [4579, 5280, 1.5],
        [4545, 5222, 1.5],
      ];
      const placed = [];
      function clear(x, z, r, gap = 1.5) {
        if (houseGap(x, z) < r + gap || wetNear(x, z, r + 6) || bridgeGap(x, z) < r + 8) return !1;
        if (AVOID.some(([ax, az, ar]) => Math.hypot(ax - x, az - z) < ar + r + 1)) return !1;
        return !placed.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr + r);
      }
      // Suelo bajo un círculo de radio r: mínimo y máximo
      function footing(x, z, r) {
        const ys = [lv.ground(x, z)];
        for (let a = 0; a < 6; a++) ys.push(lv.ground(x + Math.sin(a * 1.047) * r, z + Math.cos(a * 1.047) * r));
        return ys.every(Number.isFinite) ? { lo: Math.min(...ys), hi: Math.max(...ys) } : null;
      }

      // Suelo bajo un rectángulo orientado (hu a lo largo de u, hv a lo largo de v)
      function footRect(x, z, yaw, hu, hv) {
        const c = Math.cos(yaw),
          s = Math.sin(yaw),
          ys = [];
        for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, 0, 1]) ys.push(lv.ground(x + a * hu * c + b * hv * s, z - a * hu * s + b * hv * c));
        return ys.every(Number.isFinite) ? { lo: Math.min(...ys), hi: Math.max(...ys) } : null;
      }

      // ---------- piezas ----------
      const GRAN = [`#8d877c`, `#948d80`, `#857f75`],
        GL = `#a59f93`,
        GD = `#6c675f`,
        TILE = `#9a5640`,
        TILED = `#7d4634`,
        DOOR = `#6b4a2f`,
        DOORD = `#4c3422`,
        OAK = `#7a5236`,
        HOOP = `#3a3430`,
        WICK = `#b08850`,
        GRAPE = `#4b2a4a`,
        MOST = `#3d1d2c`;
      const stats = { adegas: [], bocoys: 0, lagares: 0, cestos: 0, carril: null, cosas: [] };

      // Adega: (x,z) centro, yaw con +z local cuesta abajo (la fachada)
      function adega(b, x, z, yaw, k) {
        const cy = Math.cos(yaw),
          sy = Math.sin(yaw),
          at = (u, v) => [x + u * cy + v * sy, z - u * sy + v * cy];
        const front = [-W / 2, -W / 4, 0, W / 4, W / 2].map((u) => lv.ground(...at(u, D / 2)));
        if (!front.every(Number.isFinite)) return null;
        const lo = Math.min(...front),
          hi = Math.max(...front);
        if (hi - lo > 0.45) return null;
        const y0 = lo - 0.12;
        let back = -9,
          under = 9;
        for (const u of [-W / 2, 0, W / 2])
          for (const v of [-D / 2, -D / 4, 0, D / 4]) {
            const g = lv.ground(...at(u, v));
            back = Math.max(back, g - y0);
            under = Math.min(under, g - y0);
          }
        // la parte de atrás puede ir enterrada, pero el tejado tiene que quedar fuera
        if (back > 2.55 || under < -0.4) return null;
        const g = GRAN[k % 3],
          sink = 0.7;
        // cuerpo de piedra, hundido en el suelo para que no flote en ningún punto
        box(b, x, y0 - sink, z, W, HW + sink, D, yaw, g);
        // esquinas de sillería algo más claras
        for (const su of [-1, 1])
          for (const sv of [-1, 1]) {
            const [px, pz] = at(su * (W / 2 - 0.22), sv * (D / 2 - 0.22));
            box(b, px, y0 - 0.2, pz, 0.48, HW + 0.2, 0.48, yaw, GL);
          }
        // hiladas de piedra en la fachada
        for (const h of [0.75, 1.5, 2.2]) {
          const [px, pz] = at(0, D / 2 + 0.01);
          box(b, px, y0 + h, pz, W - 0.9, 0.035, 0.04, yaw, GD);
        }
        // hastial de piedra (prisma triangular a lo largo del fondo)
        const pitch = 0.5,
          rise = (W / 2) * Math.tan(pitch),
          [gx, gz] = at(0, D / 2);
        put(b, PRISM, gx, y0 + HW + rise * 0.25 / 0.75 - 0.005, gz, W / 0.866, D, rise / 0.75, yaw, g, -Math.PI / 2);
        // tejado de teja a dos aguas, con la cumbrera cuesta abajo
        const span = W / 2 + 0.32,
          slabW = span / Math.cos(pitch);
        for (const su of [-1, 1]) {
          const uc = (su * span) / 2,
            yy = y0 + HW + (W / 2 - Math.abs(uc)) * Math.tan(pitch) + 0.02,
            [px, pz] = at(uc, 0.25);
          box(b, px, yy, pz, slabW, 0.14, D + 0.9, yaw, TILE, 0, -su * pitch);
        }
        const [rx, rz] = at(0, 0.25);
        box(b, rx, y0 + HW + rise + 0.06, rz, 0.3, 0.14, D + 0.95, yaw, TILED);
        // puerta de madera con su marco y dintel de granito
        const du = k % 2 ? 0.55 : -0.35,
          [dx, dz] = at(du, D / 2 + 0.03);
        box(b, dx, y0, dz, 1.05, 1.95, 0.08, yaw, DOOR);
        for (const s of [-0.24, 0.24]) {
          const [lx, lz] = at(du + s, D / 2 + 0.075);
          box(b, lx, y0 + 0.12, lz, 0.03, 1.75, 0.02, yaw, DOORD);
        }
        for (const s of [-0.66, 0.66]) {
          const [jx, jz] = at(du + s, D / 2 + 0.05);
          box(b, jx, y0, jz, 0.26, 2.12, 0.12, yaw, GL);
        }
        const [lx, lz] = at(du, D / 2 + 0.06);
        box(b, lx, y0 + 1.95, lz, 1.6, 0.28, 0.14, yaw, GL);
        // respiradero en el hastial y peldaño de piedra ante la puerta
        const [vx, vz] = at(0, D / 2 + 0.02);
        box(b, vx, y0 + HW + rise * 0.3, vz, 0.32, 0.22, 0.04, yaw, `#2c2824`);
        const [sx, sz] = at(du, D / 2 + 0.52),
          sg = lv.ground(sx, sz),
          sb = Math.min(sg, y0) - 0.3;
        box(b, sx, sb, sz, 1.4, Math.max(y0 + 0.02, sg + 0.06) - sb, 0.8, yaw, GD);
        return { y0, back: +back.toFixed(2), front: +(hi - y0).toFixed(2), at, du };
      }

      // Bocoys de castaño tumbados: dos abajo y uno encima, sobre calzos
      function bocoys(b, x, z, yaw) {
        const f = footRect(x, z, yaw, 1.15, 0.62);
        if (!f || f.hi - f.lo > 0.45) return !1;
        const y = f.hi,
          cy = Math.cos(yaw),
          sy = Math.sin(yaw),
          R = 0.48,
          Lb = 1.15;
        const barrel = (u, h) => {
          // el eje del barril va a lo largo de v (z local); se tumba con tilt
          const px = x + u * cy,
            pz = z - u * sy;
          const bx = px - sy * (Lb / 2),
            bz = pz - cy * (Lb / 2);
          put(b, CYL10, bx, h, bz, R * 2, Lb, R * 2, yaw, OAK, Math.PI / 2);
          for (const s of [0.2, 0.8]) {
            const hx = px - sy * (Lb * (0.5 - s)) - sy * 0.04,
              hz = pz - cy * (Lb * (0.5 - s)) - cy * 0.04;
            put(b, CYL6O, hx, h, hz, R * 2 + 0.05, 0.08, R * 2 + 0.05, yaw, HOOP, Math.PI / 2);
          }
          stats.bocoys++;
        };
        // calzos de madera, hundidos un poco
        for (const s of [-0.38, 0.38]) box(b, x + s * sy, f.lo - 0.15, z + s * cy, 2.3, y - f.lo + 0.27, 0.16, yaw, `#5a3f2a`);
        stats.cosas.push([`bocoys`, +x.toFixed(1), +z.toFixed(1), +(y + 0.12).toFixed(2)]);
        barrel(-0.5, y + 0.12 + R);
        barrel(0.5, y + 0.12 + R);
        barrel(0, y + 0.12 + R + R * 1.6);
        return !0;
      }

      // Lagar de viga: pila de granito con mosto, husillo de madera, viga y piedra de contrapeso
      function lagar(b, x, z, yaw) {
        const f = footRect(x - Math.cos(yaw) * 0.3, z + Math.sin(yaw) * 0.3, yaw, 1.65, 0.8);
        if (!f || f.hi - f.lo > 0.5) return !1;
        const cy = Math.cos(yaw),
          sy = Math.sin(yaw),
          at = (u, v) => [x + u * cy + v * sy, z - u * sy + v * cy],
          y = f.lo - 0.3,
          t = f.hi + 0.55;
        box(b, x, y, z, 2.2, t - y, 1.5, yaw, GD);
        for (const [u, v, l, w] of [
          [0, 0.62, 2.2, 0.26],
          [0, -0.62, 2.2, 0.26],
          [0.97, 0, 0.26, 1.0],
          [-0.97, 0, 0.26, 1.0],
        ]) {
          const [px, pz] = at(u, v);
          box(b, px, t, pz, l, 0.18, w, yaw, GL);
        }
        box(b, x, t + 0.06, z, 1.7, 0.06, 1.0, yaw, MOST);
        // bica por donde sale el mosto
        const [bx, bz] = at(1.25, 0);
        box(b, bx, t - 0.1, bz, 0.4, 0.08, 0.16, yaw, GL);
        // husillo y viga
        const [hx, hz] = at(-1.5, 0);
        put(b, CYL8, hx, f.lo - 0.2, hz, 0.22, t - f.lo + 1.7, 0.22, yaw, `#6e4c33`);
        put(b, CYL8, hx, f.lo - 0.2, hz, 0.75, f.hi - f.lo + 0.65, 0.75, yaw, `#8a847a`);
        const [mx, mz] = at(-0.4, 0),
          beamY = t + 1.05;
        box(b, mx, beamY, mz, 3.4, 0.32, 0.32, yaw, `#5f4330`, 0, -0.04);
        const [px, pz] = at(0.95, 0);
        for (const s of [-0.35, 0.35]) {
          const [qx, qz] = at(0.95, s);
          box(b, qx, t, qz, 0.18, beamY - t + 0.32, 0.18, yaw, `#5f4330`);
        }
        box(b, px, beamY + 0.32, pz, 0.24, 0.12, 0.9, yaw, `#5f4330`);
        stats.lagares++;
        stats.cosas.push([`lagar`, +x.toFixed(1), +z.toFixed(1), +(f.lo - 0.3).toFixed(2)]);
        return !0;
      }

      // Cesto de vendimia con uvas
      function cesto(b, x, z) {
        const y = lv.ground(x, z);
        if (!Number.isFinite(y)) return !1;
        const yaw = x * 1.7 + z;
        put(b, BASKET, x, y - 0.06, z, 0.62, 0.5, 0.62, yaw, WICK);
        put(b, GRAPES, x, y + 0.26, z, 0.52, 0.3, 0.52, yaw, GRAPE);
        box(b, x, y + 0.42, z, 0.04, 0.32, 0.6, yaw, `#8c6a3c`, 0, 0);
        stats.cestos++;
        stats.cosas.push([`cesto`, +x.toFixed(1), +z.toFixed(1), +(y - 0.06).toFixed(2)]);
        return !0;
      }

      // Busca dónde poner algo de radio r cerca de la adega (u a lo largo de la curva, v cuesta abajo)
      function spotNear(A, yaw, tries, r, hu, hv, flat) {
        for (const [u, v] of tries) {
          const [x, z] = A.at(u, v);
          if (!clear(x, z, r, 0.8)) continue;
          const f = footRect(x, z, yaw, hu, hv);
          if (!f || f.hi - f.lo > flat || Math.abs(f.lo - A.y0) > 0.9) continue;
          return [x, z, u];
        }
        return null;
      }
      // Borde del bancal: rellano aquí y caída justo delante
      function edgeSpots(A, n) {
        const out = [];
        for (let v = D / 2 + 0.8; v < D / 2 + 6 && out.length < n; v += 0.4)
          for (const u of [-2.4, -1.2, 1.4, 2.6]) {
            if (out.length >= n) break;
            const [x, z] = A.at(u, v),
              [nx, nz] = A.at(u, v + 1.0),
              g = lv.ground(x, z),
              gn = lv.ground(nx, nz);
            if (!(g - gn > 0.7) || Math.abs(g - A.y0) > 1.2) continue;
            const [ix, iz] = A.at(u, v - 0.45);
            if (Math.abs(lv.ground(ix, iz) - g) > 0.15) continue;
            if (!clear(ix, iz, 0.45, 0.8) || out.some(([a, c]) => Math.hypot(a - ix, c - iz) < 0.9)) continue;
            out.push([ix, iz]);
          }
        return out;
      }

      // ---------- montaje ----------
      let built = null;
      function build() {
        const cells = new Map();
        const cell = (x, z) => {
          const key = Math.floor(x / CELL) + `,` + Math.floor(z / CELL);
          if (!cells.has(key)) cells.set(key, { b: Builder(), x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL });
          return cells.get(key).b;
        };
        let k = 0;
        for (const [x, z, yaw, extra] of ADEGAS) {
          if (!clear(x, z, 3.6, 1.5)) continue;
          const b = cell(x, z),
            A = adega(b, x, z, yaw, k);
          if (!A) continue;
          stats.adegas.push([x, z, +A.y0.toFixed(2), A.front, A.back, +houseGap(x, z).toFixed(1)]);
          const side = A.du > 0 ? -1 : 1;
          if (extra.includes(`b`)) {
            const tries = [];
            for (const v of [1.3, 1.7, 2.2]) tries.push([side * 1.3, D / 2 + v], [0, D / 2 + v + 0.3]);
            for (const v of [0.4, -0.6, 1.2]) tries.push([side * (W / 2 + 1.4), D / 2 + v], [-side * (W / 2 + 1.4), D / 2 + v]);
            const s = spotNear(A, yaw, tries, 1.25, 1.15, 0.62, 0.45);
            s && bocoys(b, s[0], s[1], yaw) && placed.push([s[0], s[1], 1.3]);
          }
          if (extra.includes(`l`)) {
            const tries = [];
            for (const v of [-0.3, 0.6, -1.0]) tries.push([-side * (W / 2 + 2.0), D / 2 + v], [side * (W / 2 + 2.0), D / 2 + v]);
            for (const v of [1.9, 2.4]) tries.push([-side * 1.2, D / 2 + v], [0, D / 2 + v]);
            // el husillo y la piedra, siempre hacia fuera de la adega
            const s = spotNear(A, yaw, tries, 1.7, 1.65, 0.8, 0.5),
              ly = s && s[2] > 0 ? yaw + Math.PI : yaw;
            s && lagar(b, s[0], s[1], ly) && placed.push([s[0], s[1], 2.0]);
          }
          if (extra.includes(`c`)) for (const [cx, cz] of edgeSpots(A, 3)) cesto(b, cx, cz) && placed.push([cx, cz, 0.45]);
          placed.push([x, z, 3.8]);
          k++;
        }
        const rail = buildRail(cell);
        let tris = 0;
        const out = [];
        for (const c of cells.values()) {
          const m = mesh(c.b, mat);
          if (!m) continue;
          m.name = `Adegas de Belesar`;
          m.visible = !1;
          root.add(m);
          tris += c.b.tris;
          out.push({ m, x: c.x, z: c.z });
        }
        stats.tris = tris + (rail?.tris ?? 0);
        return { cells: out, rail };
      }

      // Monorraíl: postes cada 3 m, un carril y la vagoneta que sube y baja despacio
      function buildRail(cell) {
        const { x, z, yaw, L } = RAIL,
          ux = Math.sin(yaw),
          uz = Math.cos(yaw);
        // perfil del suelo cada 25 cm y su envolvente convexa por arriba: el carril pasa
        // 75 cm sobre los cantos de los muretes y salva los rellanos en línea recta
        const prof = [];
        for (let s = 0; s <= L + 0.001; s += 0.25) {
          const px = x + ux * s,
            pz = z + uz * s,
            g = lv.ground(px, pz);
          if (!Number.isFinite(g) || houseGap(px, pz) < 3 || wetNear(px, pz, 6)) return null;
          prof.push([s, g]);
        }
        const hull = [];
        for (const q of prof) {
          while (hull.length > 1) {
            const [a, b2] = [hull[hull.length - 2], hull[hull.length - 1]];
            if ((b2[0] - a[0]) * (q[1] - a[1]) - (b2[1] - a[1]) * (q[0] - a[0]) >= 0) hull.pop();
            else break;
          }
          hull.push(q);
        }
        const hullY = (s) => {
          let i = 0;
          while (i < hull.length - 2 && hull[i + 1][0] < s) i++;
          const [s0, y0] = hull[i],
            [s1, y1] = hull[i + 1];
          return y0 + ((y1 - y0) * (s - s0)) / (s1 - s0 || 1);
        };
        const pts = [];
        for (let s = 0; s <= L + 0.001; s += 3) pts.push([x + ux * s, hullY(s) + 0.75, z + uz * s, s]);
        // entre poste y poste el carril va recto: se suben los dos postes si el tramo queda
        // por debajo de la envolvente
        for (let pass = 0; pass < 3; pass++)
          for (let i = 0; i + 1 < pts.length; i++) {
            const [, ya, , sa] = pts[i],
              [, yb, , sb] = pts[i + 1];
            let need = 0;
            for (let s = sa; s <= sb; s += 0.25) need = Math.max(need, hullY(s) + 0.75 - (ya + ((yb - ya) * (s - sa)) / (sb - sa)));
            need > 0 && ((pts[i][1] += need), (pts[i + 1][1] += need));
          }
        const b = cell(x + ux * L * 0.5, z + uz * L * 0.5),
          t0 = b.tris;
        for (const [px, py, pz] of pts) {
          const g = lv.ground(px, pz);
          box(b, px, g - 0.3, pz, 0.12, py - g + 0.2, 0.12, yaw, `#5c6266`);
          box(b, px, g - 0.1, pz, 0.34, 0.2, 0.34, yaw, GD);
        }
        for (let i = 0; i + 1 < pts.length; i++) {
          const [ax, ay, az] = pts[i],
            [bx, by, bz] = pts[i + 1],
            run = Math.hypot(bx - ax, bz - az),
            th = Math.atan2(by - ay, run),
            len = Math.hypot(run, by - ay);
          // carril: tubo cuadrado con la base en el punto de abajo, inclinado hacia arriba
          box(b, (ax + bx) / 2, (ay + by) / 2 - 0.08, (az + bz) / 2, 0.09, 0.12, len + 0.05, yaw, `#7b8186`, -th);
        }
        // topes en los dos extremos
        for (const [px, py, pz] of [pts[0], pts[pts.length - 1]]) box(b, px, py - 0.2, pz, 0.3, 0.3, 0.3, yaw, `#b5462e`);
        for (const [px, py, pz] of pts) placed.push([px, pz, 0.8]);
        // la vagoneta, aparte, para moverla
        const v = Builder();
        box(v, 0, -0.32, 0, 0.32, 0.42, 0.7, 0, `#2f3437`);
        box(v, 0, 0.1, 0, 0.95, 0.07, 1.2, 0, `#59606a`);
        box(v, 0, 0.17, 0.05, 0.85, 0.42, 0.9, 0, `#8a6a44`);
        box(v, 0, 0.17, -0.5, 0.6, 0.5, 0.36, 0, `#c9a53a`);
        box(v, 0, 0.67, -0.5, 0.3, 0.12, 0.2, 0, `#2f3437`);
        for (const [cu, cv] of [
          [-0.22, -0.08],
          [0.2, 0.14],
          [0.02, 0.32],
        ])
          put(v, GRAPES, cu, 0.5, cv, 0.38, 0.24, 0.38, 0, GRAPE);
        const cart = mesh(v, mat);
        cart.name = `Vagoneta del monorraíl`;
        cart.rotation.order = `YXZ`;
        cart.visible = !1;
        root.add(cart);
        stats.carril = { from: [Math.round(x), Math.round(z)], to: [Math.round(x + ux * L), Math.round(z + uz * L)], postes: pts.length, sube: +(pts[pts.length - 1][1] - pts[0][1]).toFixed(1) };
        // letrero al pie del carril
        if (T.Sprite && T.CanvasTexture && typeof document !== `undefined`) {
          const c = document.createElement(`canvas`);
          ((c.width = 512), (c.height = 150));
          const g = c.getContext?.(`2d`);
          if (g) {
            g.fillStyle = `#6b4a33`;
            g.fillRect(0, 0, 512, 150);
            g.strokeStyle = `#4a3222`;
            g.lineWidth = 10;
            g.strokeRect(5, 5, 502, 140);
            g.fillStyle = `#fff6e6`;
            g.textAlign = `center`;
            g.textBaseline = `middle`;
            g.font = `600 44px Georgia, serif`;
            g.fillText(`Ribeira Sacra`, 256, 54);
            g.font = `italic 400 32px Georgia, serif`;
            g.fillText(`viño de socalco`, 256, 106);
            const tx = new T.CanvasTexture(c);
            T.SRGB && (tx.colorSpace = T.SRGB);
            const sp = new T.Sprite(new T.SpriteMaterial({ map: tx }));
            const sx = x - uz * 1.6 - ux * 1.2,
              sz = z + ux * 1.6 - uz * 1.2,
              sg = lv.ground(sx, sz);
            box(b, sx, sg - 0.3, sz, 0.14, 2.3, 0.14, yaw, `#5d4129`);
            sp.scale.set(1.7, (1.7 * 150) / 512, 1);
            sp.position.set(sx, sg + 2.35, sz);
            sp.name = `Letrero de los socalcos`;
            sp.visible = !1;
            root.add(sp);
            stats.letrero = [+sx.toFixed(1), +sz.toFixed(1)];
            return { pts, cart, sign: sp, tris: v.tris, own: b.tris - t0, x: x + ux * L * 0.5, z: z + uz * L * 0.5 };
          }
        }
        return { pts, cart, sign: null, tris: v.tris, own: b.tris - t0, x: x + ux * L * 0.5, z: z + uz * L * 0.5 };
      }

      // Posición de la vagoneta: sube, para un rato arriba, baja y para abajo (unos 2 minutos)
      function railAt(R, time) {
        const P = R.pts,
          Ltot = P[P.length - 1][3],
          go = Ltot / 0.45,
          stop = 14,
          cyc = 2 * (go + stop),
          t = time % cyc;
        let s = t < go ? t / go : t < go + stop ? 1 : t < 2 * go + stop ? 1 - (t - go - stop) / go : 0;
        // el carro no pasa de los topes: queda a 1 m de cada extremo
        s = 1 + s * s * (3 - 2 * s) * (Ltot - 2);
        const i = Math.min(P.length - 2, Math.floor(s / 3)),
          f = (s - P[i][3]) / (P[i + 1][3] - P[i][3]),
          [ax, ay, az] = P[i],
          [bx, by, bz] = P[i + 1];
        return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, z: az + (bz - az) * f, th: Math.atan2(by - ay, Math.hypot(bx - ax, bz - az)) };
      }

      // Para el panel y las pruebas
      E.belesarAdegas = { stats, railAt: (t) => built?.rail && railAt(built.rail, t), built: () => built };

      let clock = 0;
      E.bus.on(`frame`, ({ dt, player }) => {
        const p = player ?? E.player?.();
        const on = !!p && p.space === `earth` && !p.inside && Math.hypot(p.x - CX, p.z - CZ) < SEE + 300;
        root.visible = on;
        if (!on) return;
        if (!built) {
          if (!Number.isFinite(lv.ground(p.x, p.z))) return;
          built = build();
        }
        // un trozo se ve si su borde más cercano queda a menos de SEE
        for (const c of built.cells) c.m.visible = Math.hypot(Math.max(Math.abs(c.x - p.x) - CELL / 2, 0), Math.max(Math.abs(c.z - p.z) - CELL / 2, 0)) < SEE;
        const R = built.rail;
        if (!R) return;
        const see = Math.hypot(R.x - p.x, R.z - p.z) < SEE + 22;
        R.cart.visible = see;
        R.sign && (R.sign.visible = see);
        if (!see) return;
        // dt puede venir en segundos o en milisegundos
        const d = Number(dt) || 0.016;
        clock += Math.min(0.1, Math.max(0, d > 1 ? d / 1000 : d));
        const q = railAt(R, clock);
        R.cart.position.set(q.x, q.y + 0.08, q.z);
        R.cart.rotation.set(-q.th, RAIL.yaw, 0);
      });
    },
  });
})();
