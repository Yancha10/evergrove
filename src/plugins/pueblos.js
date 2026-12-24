// Plugin: Pueblos reales
// ------------------------------------------------------------------------------
// Lo que hace reconocibles los tres pueblos, además de sus casas y calles
// (src/ext/zona-pueblos.js): los carteles de carretera a la entrada de Burgueira,
// As Eiras y Belesar, la terraza del bar Chapiñas en el Camiño do Río y la arena de la
// Praia das Eiras. Diseño propio, sin marcas. Cuatro mallas fundidas por pueblo como mucho.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `pueblos`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv,
        P = globalThis.__LV_PUEBLOS;
      if (!T?.BufferGeometry || !lv?.ground || !P) return;
      const cols = new Map(),
        col = (h) => cols.get(h) ?? (cols.set(h, new T.Color(h)), cols.get(h));

      // Geometría fundida con color por vértice. at() fija el origen y el giro.
      function Builder() {
        const p = [],
          n = [],
          c = [],
          ix = [];
        let O = [0, 0, 0],
          C = 1,
          S = 0;
        const w = ([x, y, z]) => [O[0] + x * C + z * S, O[1] + y, O[2] - x * S + z * C];
        const quad = (q, color) => {
          const a = q.map(w),
            u = [0, 1, 2].map((i) => a[1][i] - a[0][i]),
            v = [0, 1, 2].map((i) => a[q.length - 1][i] - a[0][i]),
            m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
            l = Math.hypot(...m) || 1,
            k = p.length / 3,
            t = col(color);
          for (const e of a) p.push(...e), n.push(m[0] / l, m[1] / l, m[2] / l), c.push(t.r, t.g, t.b);
          for (let i = 2; i < a.length; i++) ix.push(k, k + i - 1, k + i);
        };
        const B = {
          at: (x, y, z, yaw = 0) => ((O = [x, y, z]), (C = Math.cos(yaw)), (S = Math.sin(yaw)), B),
          quad: (q, color) => (quad(q, color), B),
          box(x, y, z, a, h, b, color) {
            const X = [x - a / 2, x + a / 2],
              Y = [y, y + h],
              Z = [z - b / 2, z + b / 2],
              v = (i, j, k) => [X[i], Y[j], Z[k]];
            quad([v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)], color);
            quad([v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0)], color);
            quad([v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1)], color);
            quad([v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)], color);
            quad([v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0)], color);
            quad([v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)], color);
            return B;
          },
          // tronco de cono de k caras (cilindro, barril, sombrilla)
          cone(x, y, z, r0, r1, h, color, k = 10, both = !1) {
            for (let i = 0; i < k; i++) {
              const a = (i / k) * Math.PI * 2,
                b = ((i + 1) / k) * Math.PI * 2,
                q = [
                  [x + Math.sin(a) * r0, y, z + Math.cos(a) * r0],
                  [x + Math.sin(b) * r0, y, z + Math.cos(b) * r0],
                  [x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1],
                  [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1],
                ];
              quad(q, color);
              both && quad([...q].reverse(), color);
              r1 > 0.02 && quad([[x, y + h, z], q[3], q[2]], color);
            }
            return B;
          },
          // bola achatada para matas y farolas
          ball(x, y, z, r, ry, color, k = 7) {
            const R = [0, 0.75, 1, 0.75, 0],
              Y = [-1, -0.66, 0, 0.66, 1];
            for (let j = 0; j < 4; j++)
              for (let i = 0; i < k; i++) {
                const a = (i / k) * Math.PI * 2,
                  b = ((i + 1) / k) * Math.PI * 2,
                  v = (t, s) => [x + Math.sin(t) * R[s] * r, y + Y[s] * ry, z + Math.cos(t) * R[s] * r],
                  q = j === 0 ? [v(a, 0), v(b, 1), v(a, 1)] : j === 3 ? [v(a, 3), v(b, 3), v(a, 4)] : [v(a, j), v(b, j), v(b, j + 1), v(a, j + 1)];
                quad(q, color);
              }
            return B;
          },
          mesh(name, mat) {
            const g = new T.BufferGeometry();
            g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(p), 3));
            g.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(n), 3));
            g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(c), 3));
            g.setIndex(ix);
            const m = new T.Mesh(g, mat);
            m.name = name;
            return m;
          },
        };
        return B;
      }
      const solid = new T.MeshLambertMaterial({ vertexColors: !0 });

      // ---------- carteles de entrada a poblado ----------
      function letrero(name, w, h) {
        const c = document.createElement(`canvas`);
        c.width = 1024;
        c.height = Math.round((1024 * h) / w);
        const g = c.getContext(`2d`),
          H = c.height;
        g.fillStyle = `#f7f7f3`;
        g.fillRect(0, 0, 1024, H);
        g.lineWidth = 26;
        g.strokeStyle = `#c4281f`;
        g.strokeRect(30, 30, 964, H - 60);
        g.fillStyle = `#17181a`;
        g.textAlign = `center`;
        g.textBaseline = `middle`;
        let s = H * 0.5;
        do g.font = `600 ${(s -= 2)}px "Helvetica Neue", Arial, sans-serif`;
        while (g.measureText(name).width > 850);
        g.fillText(name, 512, H / 2 + s * 0.04);
        const t = new T.CanvasTexture(c);
        T.SRGBColorSpace && (t.colorSpace = T.SRGBColorSpace);
        t.anisotropy = 4;
        return t;
      }
      const root = new T.Group();
      root.name = `Pueblos reales`;
      E.world.add(root);
      const zonas = [
        // nombre, centro, radio al que está la entrada y tipos de carretera que cuentan
        { name: `Burgueira`, x: 816, z: 2963, rad: 250, kinds: [0] },
        { name: `Burgueira`, x: 816, z: 2963, rad: 235, kinds: [1], max: 1 },
        { name: `As Eiras`, x: 1400, z: 4830, rad: 620, kinds: [0, 1], max: 3 },
        { name: `Acevedo`, x: -430, z: 4720, rad: 270, kinds: [0], max: 2 },
        { name: `Belesar`, x: 4470, z: 5240, rad: 175, kinds: [1, 2], max: 3 },
      ];
      const carteles = [];
      function cartel(zona, x, z, yaw, k) {
        const w = zona.name.length > 8 ? 2.7 : 2.3,
          h = 0.8,
          g = new T.Group(),
          y = lv.ground(x, z),
          b = Builder().at(0, 0, 0);
        for (const s of [-1, 1]) b.box((s * w) / 2.9, -0.4, -0.06, 0.07, 2.95, 0.07, `#9a9da0`);
        b.box(0, 1.9, -0.015, w, h, 0.03, `#8d9093`);
        g.add(b.mesh(`postes`, solid));
        const q = new T.BufferGeometry(),
          a = w / 2;
        q.setAttribute(`position`, new T.BufferAttribute(new Float32Array([-a, 1.9, 0.006, a, 1.9, 0.006, a, 1.9 + h, 0.006, -a, 1.9 + h, 0.006]), 3));
        q.setAttribute(`normal`, new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
        q.setAttribute(`uv`, new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
        q.setIndex([0, 1, 2, 0, 2, 3]);
        const tx = letrero(zona.name, w, h),
          m = new T.MeshLambertMaterial({ map: tx, emissive: new T.Color(`#8c8c88`), emissiveMap: tx }); // reflectante
        g.add(new T.Mesh(q, m));
        g.position.set(x, y, z);
        g.rotation.y = yaw;
        g.name = `Cartel · ${zona.name}`;
        root.add(g);
        carteles.push({ name: zona.name, x, z, yaw, k, g });
      }
      function ponerCarteles() {
        const H = lv.houses().map((h) => [h[3], h[4], Math.hypot(h[5], h[6]) / 2 + 0.8]);
        for (const Z of zonas) {
          let n = 0;
          for (const r of lv.roadsNear(Z.x, Z.z, Z.rad + 120)) {
            if (!Z.kinds.includes(r.kind)) continue;
            for (let i = 1; i < r.path.length && n < (Z.max ?? 9); i++) {
              const a = r.path[i - 1],
                b = r.path[i],
                da = Math.hypot(a[0] - Z.x, a[1] - Z.z),
                db = Math.hypot(b[0] - Z.x, b[1] - Z.z);
              if (da > Z.rad === db > Z.rad) continue;
              // sentido de quien llega: de fuera hacia dentro
              const [o, d] = da > db ? [a, b] : [b, a],
                l = Math.hypot(d[0] - o[0], d[1] - o[1]) || 1,
                ux = (d[0] - o[0]) / l,
                uz = (d[1] - o[1]) / l,
                t = (Math.max(da, db) - Z.rad) / (Math.abs(da - db) || 1),
                off = [2.83, 1.993, 1.24][r.kind] + 1.5,
                x = o[0] + (d[0] - o[0]) * t - uz * off, // a la derecha de la calzada
                z = o[1] + (d[1] - o[1]) * t + ux * off;
              if (carteles.some((c) => Math.hypot(c.x - x, c.z - z) < 90) || H.some(([hx, hz, hr]) => Math.hypot(hx - x, hz - z) < hr)) continue;
              cartel(Z, x, z, Math.atan2(-ux, -uz), r.kind);
              n++;
            }
          }
        }
      }

      // ---------- terraza de Chapiñas ----------
      let bar = null,
        playa = null;
      function chapinas() {
        const e = lv.houses().find((h) => h[0] === P.chapinas);
        if (!e) return;
        // el Camiño do Río pasa por delante, al sur de la casa
        const [cx, cz] = [e[3], e[4]],
          [ox, oz] = lv.eirasQ(0, 0),
          [px, pz] = lv.eirasQ(0.945, 0.328),
          ux = px - ox,
          uz = pz - oz,
          yaw = Math.atan2(-uz, ux), // x a lo largo del camino, z hacia el camino
          y0 = lv.ground(cx - uz * 12, cz + ux * 12),
          b = Builder().at(cx, 0, cz, yaw),
          g = (a, o) => lv.ground(cx + a * ux - o * uz, cz + a * uz + o * ux);
        bar = { x: cx - uz * 13, z: cz + ux * 13 };
        const X0 = -11,
          X1 = 12,
          Z0 = 7.4,
          Z1 = 16.6,
          granito = `#a59c8c`;
        // suelo de gravilla clara, pegado al terreno
        for (let a = X0; a < X1; a += 1)
          for (let o = Z0; o < Z1 - 0.1; o += 1) {
            const f = (i, j) => [i, Math.max(g(i, j)) + 0.07, j];
            b.quad([f(a, o + 1), f(a + 1, o + 1), f(a + 1, o), f(a, o)], (a * 7 + o * 3) % 2 > 0.9 ? `#c9bfa9` : `#c4b9a2`);
          }
        // murete de granito con verja negra y paso en el centro
        const muro = (a0, o0, a1, o1) => {
          const L = Math.hypot(a1 - a0, o1 - o0),
            n = Math.max(1, Math.round(L / 2.4)),
            along = Math.abs(a1 - a0) > Math.abs(o1 - o0);
          for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n,
              a = a0 + (a1 - a0) * t,
              o = o0 + (o1 - o0) * t,
              y = g(a, o),
              l = L / n;
            b.box(a, y - 0.5, o, along ? l : 0.26, 1.02, along ? 0.26 : l, i % 2 ? granito : `#9b9282`);
            b.box(a, y + 1.12, o, along ? l : 0.04, 0.04, along ? 0.04 : l, `#26282a`);
            for (let k = 0; k < 11; k++) {
              const s = (k + 0.5) / 11 - 0.5;
              b.box(a + (along ? s * l : 0), y + 0.5, o + (along ? 0 : s * l), 0.025, 0.72, 0.025, `#26282a`);
            }
          }
          for (let i = 0; i <= n; i++) {
            const a = a0 + ((a1 - a0) * i) / n,
              o = o0 + ((o1 - o0) * i) / n;
            i % 2 === 0 && b.box(a, g(a, o) - 0.5, o, 0.36, 1.85, 0.36, `#b3aa99`);
          }
        };
        muro(X0, Z1, -1.6, Z1);
        muro(1.6, Z1, X1, Z1);
        muro(X1, Z1, X1, Z0);
        // hortensias por fuera del murete
        const flor = [`#8f9ed0`, `#c9a7c4`, `#e3dccb`, `#a9b5dd`, `#d8b7c6`];
        for (let i = 0; i < 17; i++) {
          const a = X0 + 0.7 + i * 1.36;
          if (Math.abs(a) < 2.3) continue;
          const y = g(a, Z1 + 0.75);
          b.ball(a, y + 0.42, Z1 + 0.72, 0.72, 0.52, i % 2 ? `#4f7a3a` : `#5a8641`);
          for (let k = 0; k < 6; k++) {
            const t = k * 1.05 + i;
            b.ball(a + Math.sin(t) * 0.55, y + 0.62 + 0.24 * Math.cos(t * 1.7), Z1 + 0.8 + Math.cos(t) * 0.42, 0.17, 0.14, flor[(i + k) % 5], 5);
          }
        }
        // sombrillas grandes, mesas de madera con bancos, y barriles junto a la entrada
        for (const [a, o] of [[-8, 9.8], [-3.9, 10.1], [4.2, 10.1], [8.6, 9.8], [-7.4, 14], [7.6, 14]]) {
          const y = g(a, o);
          b.cone(a, y, o, 0.36, 0.3, 0.12, `#6f7276`, 8).cone(a, y, o, 0.035, 0.035, 2.75, `#8a5f3c`, 6);
          b.cone(a, y + 2.32, o, 2.05, 0.05, 0.62, `#f3eee1`, 8, !0).cone(a, y + 2.14, o, 2.05, 2.05, 0.18, `#e9e2d2`, 8, !0);
          b.box(a, y + 0.7, o, 1.9, 0.06, 0.8, `#9a6b43`);
          for (const s of [-1, 1]) {
            b.box(a + s * 0.75, y, o, 0.08, 0.7, 0.6, `#6f4a2d`);
            (E.bancos ??= []).push([cx + a * ux - (o + s * 0.78) * uz, y + 0.47, cz + a * uz + (o + s * 0.78) * ux, Math.atan2(s * uz, -s * ux), 0, { fijo: 1, bar: 1 }]); // Sentarse: de cara a la mesa, en la terraza del bar
            b.box(a, y + 0.42, o + s * 0.78, 1.8, 0.05, 0.3, `#a87649`).box(a - 0.75, y, o + s * 0.78, 0.07, 0.42, 0.26, `#6f4a2d`).box(a + 0.75, y, o + s * 0.78, 0.07, 0.42, 0.26, `#6f4a2d`);
          }
        }
        for (const [a, o] of [[-2.6, 14.6], [2.7, 14.4]]) {
          const y = g(a, o);
          b.cone(a, y, o, 0.3, 0.4, 0.5, `#7a4f30`, 12).cone(a, y + 0.5, o, 0.4, 0.3, 0.5, `#7a4f30`, 12);
          for (const h of [0.14, 0.46, 0.8]) b.cone(a, y + h, o, h > 0.4 && h < 0.5 ? 0.41 : 0.365, h > 0.4 && h < 0.5 ? 0.41 : 0.365, 0.05, `#3c3c3c`, 12);
          b.cone(a, y + 1, o, 0.46, 0.46, 0.05, `#b98a55`, 12);
          for (const t of [0.6, 2.4, 4.3]) {
            const p = a + Math.sin(t) * 0.85,
              q = o + Math.cos(t) * 0.85;
            b.cone(p, g(p, q), q, 0.17, 0.15, 0.72, `#5a3d28`, 6);
          }
        }
        // emparrado en el lado oeste
        const fila = [X0 + 0.3, X0 + 2.4];
        for (const a of fila) for (const o of [Z0 + 0.4, Z0 + 3.4, Z0 + 6.4]) b.box(a, g(a, o), o, 0.14, 2.5, 0.14, `#9b9282`);
        for (let i = 0; i < 26; i++) {
          const a = X0 + ((i * 0.618) % 1) * 2.7,
            o = Z0 + ((i * 0.377) % 1) * 7;
          b.ball(a, g(X0 + 1.3, Z0 + 3.4) + 2.55 + (i % 3) * 0.07, o, 0.62, 0.16, [`#5c8a3a`, `#6b9a45`, `#4d7a33`][i % 3], 6);
        }
        // drácenas y farola de globo
        for (const [a, o, h] of [[X1 - 0.8, Z1 - 0.9, 3.4], [X1 - 1.9, Z1 - 0.8, 2.5], [X0 + 3.6, Z1 - 0.8, 3]]) {
          const y = g(a, o);
          b.cone(a, y, o, 0.13, 0.09, h, `#8a7a62`, 6);
          for (let k = 0; k < 16; k++) {
            const t = k * 2.4,
              r = 0.95,
              u = 0.75 - (k / 16) * 0.95,
              c = Math.cos(t),
              s = Math.sin(t),
              q = [
                [a - s * 0.06, y + h, o + c * 0.06],
                [a + s * 0.06, y + h, o - c * 0.06],
                [a + c * r, y + h + u, o + s * r],
              ];
            b.quad(q, k % 2 ? `#5f8a3c` : `#74a04a`).quad([...q].reverse(), `#567d36`);
          }
        }
        const fy = g(X0 + 4.9, Z1 - 0.7);
        b.cone(X0 + 4.9, fy, Z1 - 0.7, 0.06, 0.045, 2.5, `#232527`, 6);
        root.add(b.mesh(`Terraza de Chapiñas`, solid));
        const globo = Builder().at(cx, 0, cz, yaw);
        globo.ball(X0 + 4.9, fy + 2.68, Z1 - 0.7, 0.22, 0.22, `#fff3d6`, 10);
        for (let i = 0; i < 24; i++) {
          // tira de bombillas de lado a lado, sobre las mesas
          const t = (i + 0.5) / 24;
          globo.ball(X0 + 1 + t * (X1 - X0 - 2), y0 + 3.05 - 0.45 * Math.sin(Math.PI * ((t * 3) % 1)), 12, 0.06, 0.07, `#ffdf9a`, 5);
        }
        root.add(globo.mesh(`Luces de Chapiñas`, new T.MeshBasicMaterial({ vertexColors: !0 })));
        // rótulo de madera sobre la entrada
        const c = document.createElement(`canvas`);
        c.width = 768;
        c.height = 160;
        const k = c.getContext(`2d`);
        k.fillStyle = `#6a4326`;
        k.fillRect(0, 0, 768, 160);
        k.strokeStyle = `#4c2f1a`;
        k.lineWidth = 3;
        for (const i of [40, 80, 120]) k.beginPath(), k.moveTo(0, i), k.lineTo(768, i), k.stroke();
        k.fillStyle = `#fbf1d8`;
        k.font = `italic 600 104px Georgia, serif`;
        k.textAlign = `center`;
        k.textBaseline = `middle`;
        k.fillText(`Chapiñas`, 384, 84);
        const tx = new T.CanvasTexture(c);
        T.SRGBColorSpace && (tx.colorSpace = T.SRGBColorSpace);
        const m = new T.MeshLambertMaterial({ map: tx, emissive: new T.Color(`#7a7468`), emissiveMap: tx }),
          ey = g(0, Z1),
          pt = Builder().at(cx, 0, cz, yaw);
        for (const s of [-1.6, 1.6]) pt.box(s, ey - 0.4, Z1, 0.16, 3.3, 0.16, `#5a3a22`);
        root.add(pt.mesh(`Entrada de Chapiñas`, solid));
        for (const s of [1, -1]) {
          const q = new T.BufferGeometry(),
            w = 1.6 * s;
          q.setAttribute(`position`, new T.BufferAttribute(new Float32Array([-w, 0, 0.05 * s, w, 0, 0.05 * s, w, 0.66, 0.05 * s, -w, 0.66, 0.05 * s]), 3));
          q.setAttribute(`normal`, new T.BufferAttribute(new Float32Array([0, 0, s, 0, 0, s, 0, 0, s, 0, 0, s]), 3));
          q.setAttribute(`uv`, new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
          q.setIndex([0, 1, 2, 0, 2, 3]);
          const n = new T.Mesh(q, m);
          n.position.set(cx - uz * Z1, ey + 2.3, cz + ux * Z1);
          n.rotation.y = yaw;
          root.add(n);
        }
      }

      // ---------- arena de la Praia das Eiras ----------
      function praia() {
        // la arena la pinta el terreno (lvPraia en evergrove.js); aquí, lo que hay encima
        const L0 = lv.praia?.() ?? [],
          R = L0.map(([x, z, wl], i) => {
            const a = L0[Math.max(0, i - 4)],
              b = L0[Math.min(L0.length - 1, i + 4)],
              l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            return { x, z, wl, nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l }; // normal hacia el agua
          }),
          pt = (r, o) => {
            const x = r.x - r.nx * o,
              z = r.z - r.nz * o;
            return [x, lv.ground(x, z), z];
          };
        if (R.length < 8) return;
        // ---- ambiente de playa: sombrillas, toallas, tumbonas, flotadores, puesto de socorrista
        const m = Builder(),
          rnd = (i, k) => {
            const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
            return v - Math.floor(v);
          },
          // punto a «t» (0–1) a lo largo de la orilla y «o» metros tierra adentro
          en = (t, o) => {
            const r = R[Math.min(R.length - 1, Math.max(0, Math.round(t * (R.length - 1))))],
              [x, y, z] = pt(r, o);
            return { x, y, z, yaw: Math.atan2(r.nx, r.nz) };
          },
          pares = [[`#e2574c`, `#fbf4e6`], [`#2f8fb3`, `#fbf4e6`], [`#f2b134`, `#fbf4e6`], [`#3f9c74`, `#fbf4e6`], [`#e97fa0`, `#fbf4e6`], [`#f2b134`, `#2f8fb3`]],
          suelo = (x, z) => lv.ground(x, z) + 0.02;
        const toalla = (x, z, yaw, [c1, c2]) => {
          // siete franjas pegadas a la arena
          m.at(0, 0, 0);
          const C = Math.cos(yaw),
            S = Math.sin(yaw),
            q = (a, o) => [x + a * C + o * S, suelo(x + a * C + o * S, z - a * S + o * C) + 0.05, z - a * S + o * C];
          for (let k = 0; k < 7; k++) {
            const o = -0.95 + k * 0.272;
            m.quad([q(-0.5, o + 0.272), q(0.5, o + 0.272), q(0.5, o), q(-0.5, o)], k % 2 ? c2 : c1);
          }
        };
        const sombrilla = (x, z, [c1, c2], i) => {
          const y = suelo(x, z),
            k = 10,
            r = 1.35;
          m.at(x, y, z, i);
          m.cone(0, 0, 0, 0.16, 0.04, 0.12, `#e0cfa6`, 8).cone(0, 0, 0, 0.028, 0.028, 2.2, `#f0ece2`, 6);
          for (let j = 0; j < k; j++) {
            const a = (j / k) * Math.PI * 2,
              b2 = ((j + 1) / k) * Math.PI * 2,
              e = (t, h, f) => [Math.sin(t) * r * f, h, Math.cos(t) * r * f],
              c = j % 2 ? c1 : c2;
            for (const g of [
              [e(a, 1.78, 1), e(b2, 1.78, 1), e(b2, 2.12, 0.58), e(a, 2.12, 0.58)],
              [e(a, 2.12, 0.58), e(b2, 2.12, 0.58), [0, 2.3, 0]],
              [e(a, 1.66, 1), e(b2, 1.66, 1), e(b2, 1.78, 1), e(a, 1.78, 1)],
            ])
              m.quad(g, c).quad([...g].reverse(), c);
          }
          m.ball(0, 2.33, 0, 0.05, 0.06, `#f0ece2`, 6);
        };
        const tumbona = (x, z, yaw, c) => {
          m.at(x, suelo(x, z), z, yaw);
          for (const a of [-0.3, 0.3]) for (const o of [-0.75, 0.55]) m.box(a, 0, o, 0.05, 0.3, 0.05, `#8a6a4a`);
          m.box(0, 0.3, 0.1, 0.68, 0.06, 1.3, c);
          const q = [[-0.34, 0.36, -0.5], [0.34, 0.36, -0.5], [0.34, 0.92, -1.05], [-0.34, 0.92, -1.05]];
          m.quad(q, c).quad([...q].reverse(), c);
        };
        for (let i = 0; i < 13; i++) {
          const t = 0.13 + (i / 12) * 0.74 + (rnd(i, 1) - 0.5) * 0.02;
          if (Math.abs(t - 0.5) < 0.035) continue; // paso de la pasarela
          const o = 5 + rnd(i, 2) * 8,
            q = en(t, o),
            p2 = pares[i % pares.length],
            C = Math.cos(q.yaw),
            S = Math.sin(q.yaw),
            w = (a, b3) => [q.x + a * C + b3 * S, q.z - a * S + b3 * C];
          sombrilla(q.x, q.z, p2, i);
          if (i % 4 === 1) {
            tumbona(...w(-1, 0.3), q.yaw, p2[0]);
            tumbona(...w(1, 0.3), q.yaw, p2[0]);
          } else {
            toalla(...w(-1.05, 0.5), q.yaw + (rnd(i, 3) - 0.5) * 0.5, pares[(i + 2) % 6]);
            rnd(i, 4) > 0.3 && toalla(...w(0.95, 0.4), q.yaw + (rnd(i, 5) - 0.5) * 0.5, pares[(i + 3) % 6]);
          }
          // nevera, cubo o pelota al lado
          const [ox, oz] = w(rnd(i, 6) > 0.5 ? 1.9 : -2, 0.2);
          m.at(ox, suelo(ox, oz), oz, i);
          if (i % 3 === 0) m.box(0, 0, 0, 0.5, 0.32, 0.32, `#2f7fb0`).box(0, 0.32, 0, 0.52, 0.07, 0.34, `#f5f3ec`);
          else if (i % 3 === 1) m.ball(0, 0.2, 0, 0.2, 0.2, p2[0], 9);
          else m.cone(0, 0, 0, 0.11, 0.15, 0.24, `#f2b134`, 9).cone(0.35, 0, 0.1, 0.2, 0.04, 0.2, `#d8c594`, 8);
        }
        // toallas sueltas
        for (let i = 0; i < 7; i++) {
          const q = en(0.18 + rnd(i, 8) * 0.64, 14 + rnd(i, 9) * 3);
          toalla(q.x, q.z, q.yaw + rnd(i, 10) - 0.5, pares[(i * 5 + 1) % 6]);
        }
        // silla alta de socorrista
        const v = en(0.6, 4);
        m.at(v.x, v.y, v.z, v.yaw);
        for (const a of [-0.55, 0.55]) for (const o of [-0.5, 0.5]) m.box(a, -0.2, o, 0.09, 2.2, 0.09, `#f5f3ec`);
        m.box(0, 1.75, 0, 1.2, 0.08, 1.1, `#d8493c`).box(0, 1.8, -0.5, 1.2, 0.8, 0.08, `#d8493c`);
        for (const h of [0.4, 0.85, 1.3]) m.box(0, h, 0.52, 1.1, 0.07, 0.06, `#f5f3ec`);
        // pasarela de madera desde el Camiño do Río hasta la arena
        const fin = en(0.5, 6),
          ini = lv.eirasQ(1456, 5203),
          L = Math.hypot(fin.x - ini[0], fin.z - ini[1]),
          yw = Math.atan2(fin.x - ini[0], fin.z - ini[1]);
        for (let k = 0; k * 0.5 < L; k++) {
          const t = (k * 0.5) / L,
            x = ini[0] + (fin.x - ini[0]) * t,
            z = ini[1] + (fin.z - ini[1]) * t;
          m.at(x, lv.ground(x, z) + 0.1, z, yw).box(0, -0.04, 0, 1.9, 0.07, 0.42, k % 3 ? `#a57f58` : `#93704c`);
        }
        root.add(m.mesh(`Sombrillas e toallas da Praia das Eiras`, solid));
        playa = { x: fin.x, z: fin.z };
      }

      let hecho = !1,
        tic = 0,
        mojado = 0;
      E.map?.add?.(() => (bar ? [{ x: bar.x, z: bar.z, kind: `special`, label: `Bar Chapiñas` }, ...(playa ? [{ x: playa.x, z: playa.z, kind: `special`, label: `Praia das Eiras` }] : [])] : []));
      E.bus.on(`frame`, ({ player }) => {
        const p = player ?? E.player();
        root.visible = !!p && p.space === `earth` && !p.inside;
        if (!root.visible) return;
        if (!hecho) {
          hecho = !0;
          for (const f of [ponerCarteles, chapinas, praia])
            try {
              f();
            } catch (e) {
              console.warn(`pueblos`, e);
            }
        }
        // si por lo que sea se acaba dentro del río de Belesar (donde no se bucea), a la orilla
        if (!lv.agua && ++tic % 45 === 0 && !p.flying && !p.deck && !p.boat && lv.wet?.(p.x, p.z)) {
          if (++mojado > 1) {
            let d = null;
            for (let r = 4; r < 160 && !d; r += 4)
              for (let k = 0; k < 24 && !d; k++) {
                const x = p.x + Math.sin((k * Math.PI) / 12) * r,
                  z = p.z + Math.cos((k * Math.PI) / 12) * r;
                !lv.wet(x, z) && lv.ground(x, z) > lv.ground(p.x, p.z) && (d = [x, z]);
              }
            d && lv.teleport(d[0], d[1]) && E.ui?.notify?.(`Te sacamos del agua a la orilla.`);
            mojado = 0;
          }
        } else if (tic % 45 === 0) mojado = 0;
        for (const c of carteles) c.g.visible = Math.hypot(c.x - p.x, c.z - p.z) < 420;
      });
      E.pueblos = { carteles, bar: () => bar, playa: () => playa };
    },
  });
})();
