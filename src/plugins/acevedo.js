// Plugin: Acevedo (Loureza, Oia)
// ------------------------------------------------------------------------------
// Las casas, las calles y el relieve los pone el juego con los datos de src/ext/zona-zacevedo.js.
// Aquí va lo que hace reconocible el lugar: la fuente, el banco y el panel de la Ruta dos Muíños do
// Calán junto al muro de piedra, las parras, los muros con celosía, el invernadero, el poste con su
// farola en cada esquina, la parada de la PO-354, el agua del Tamuxe y el pontillón.
// Diseño propio, sin números de portal, matrículas ni nombres de nadie.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `acevedo`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv,
        A = globalThis.__LV_ACEVEDO,
        Shape = lv?.pet?.Shape;
      if (!T?.BufferGeometry || !lv?.ground || !A || !Shape || !lv.tamuxe) return;
      const [OX, OZ] = A.o,
        root = new T.Group();
      root.name = `Acevedo`;
      root.visible = !1;
      E.world.add(root);
      const P = (x, z) => {
        const X = x + OX,
          Z = z + OZ;
        return [X, lv.ground(X, Z), Z];
      };
      const azar = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0), s / 4294967296);
      let hecho = !1,
        agua = null;
      const lit = () => lv.uniforms().lit;

      // pieza suelta: se dibuja alrededor de su propio origen y se coloca en el suelo
      function pon(x, z, yaw, fn) {
        const s = new Shape();
        s.effects(0, 0, 0);
        fn(s);
        const m = s.build(lit()),
          [X, Y, Z] = P(x, z);
        (m.position.set(X, Y, Z), (m.rotation.y = yaw), (m.castShadow = m.receiveShadow = !0), root.add(m));
        return m;
      }
      const PI = Math.PI,
        G = [`#8f8571`, `#a1957f`, `#7f7664`, `#b0a48c`, `#968a72`];
      // muro de piedra siguiendo el terreno, con celosía de bloque encima si se pide
      function muro(pts, h, celosia) {
        const r = azar(Math.round(Math.abs(pts[0][0] * 31 + pts[0][1] * 17)) + 3);
        for (let i = 1; i < pts.length; i++) {
          const [ax, az] = pts[i - 1],
            [bx, bz] = pts[i],
            L = Math.hypot(bx - ax, bz - az),
            n = Math.max(1, Math.round(L / 2.4)),
            yaw = Math.atan2(-(bz - az), bx - ax);
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n,
              x = ax + (bx - ax) * t,
              z = az + (bz - az) * t,
              w = L / n;
            if (lv.houseAt?.(x + OX, z + OZ)) continue;
            pon(x, z, yaw, (s) => {
              s.box([0, h / 2 - 0.4, 0], [w + 0.06, h + 0.8, 0.42], G[Math.floor(r() * 5)]);
              for (let q = 0; q < 12; q++) {
                const e = q % 2 ? 1 : -1;
                s.box([(r() - 0.5) * w * 0.9, 0.12 + r() * (h - 0.25), e * 0.2], [0.3 + r() * 0.35, 0.16 + r() * 0.16, 0.08], G[Math.floor(r() * 5)], [0, 0, (r() - 0.5) * 0.2]);
              }
              s.box([0, h + 0.03, 0], [w + 0.08, 0.1, 0.5], `#b9b1a0`);
              if (celosia) {
                (s.box([0, h + 0.86, 0], [w + 0.06, 0.1, 0.16], `#a9a69e`), s.box([-w / 2, h + 0.5, 0], [0.16, 0.96, 0.18], `#a19e96`));
                for (let c = 0; c < Math.floor(w / 0.38); c++) for (let f = 0; f < 2; f++) s.ring([-w / 2 + 0.28 + c * 0.38, h + 0.26 + f * 0.37, 0], 0.15, 0.035, `#a9a69e`, [0, 0, 0], 10);
              }
            });
          }
        }
      }
      function poste(x, z, yaw, farola) {
        pon(x, z, yaw, (s) => {
          (s.pole([0, -0.3, 0], [0, 7.6, 0], 0.15, 0.1, `#8d8a80`, 7), s.box([0, 7.25, 0], [1.1, 0.09, 0.09], `#6f6c63`));
          for (const e of [-0.45, 0, 0.45]) s.pole([e, 7.3, 0], [e, 7.46, 0], 0.035, 0.03, `#d9d6cc`, 6);
          farola && (s.pole([0, 6.1, 0], [0, 6.5, 1.1], 0.03, 0.025, `#9a9890`, 5), s.box([0, 6.5, 1.25], [0.2, 0.09, 0.42], `#b9bbb8`));
        });
        const [X, Y, Z] = P(x, z);
        return [X, Y + 7.45, Z, yaw];
      }
      function cables(lista) {
        const p = [];
        for (let i = 1; i < lista.length; i++)
          for (const e of [-0.45, 0.45]) {
            const a = lista[i - 1],
              b = lista[i],
              q = (o) => [o[0] + Math.cos(o[3]) * e, o[1], o[2] - Math.sin(o[3]) * e],
              A0 = q(a),
              B0 = q(b);
            for (let k = 0; k < 10; k++) {
              const f = (t) => [A0[0] + (B0[0] - A0[0]) * t, A0[1] + (B0[1] - A0[1]) * t - Math.sin(t * PI) * 0.9, A0[2] + (B0[2] - A0[2]) * t],
                u = f(k / 10),
                v = f((k + 1) / 10);
              for (const [dy, dx] of [[0.018, 0], [0, 0.018]])
                p.push(u[0] - dx, u[1] - dy, u[2], v[0] - dx, v[1] - dy, v[2], v[0] + dx, v[1] + dy, v[2], u[0] - dx, u[1] - dy, u[2], v[0] + dx, v[1] + dy, v[2], u[0] + dx, u[1] + dy, u[2]);
            }
          }
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(p), 3));
        root.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(`#34352f`), side: 2 })));
      }
      // viña en parra baja: postes de granito, alambre y hojas
      const vides = [];
      function vina(x, z, yaw, filas, largo) {
        const c = Math.cos(yaw),
          n = Math.sin(yaw),
          r = azar(Math.round(x * 7 + z * 13 + 9999));
        for (let f = 0; f < filas; f++)
          for (let k = 0; k * 3.2 < largo; k++) {
            const a = k * 3.2 - largo / 2,
              b = (f - (filas - 1) / 2) * 2.7;
            pon(x + a * c + b * n, z - a * n + b * c, yaw, (s) => {
              (s.box([-1.6, 0.8, 0], [0.13, 2, 0.13], `#a9a292`), s.pole([-1.6, 1.62, 0], [1.6, 1.62, 0], 0.014, 0.014, `#7b7a72`, 4), s.pole([0.3, -0.1, 0], [0.1, 1.45, 0], 0.05, 0.035, `#5f4732`, 5), s.pole([0.1, 1.45, 0], [-1.3, 1.6, 0.04], 0.03, 0.012, `#5f4732`, 4), s.pole([0.1, 1.45, 0], [1.4, 1.6, -0.04], 0.03, 0.012, `#5f4732`, 4));
            });
            // las hojas, aparte: en invierno se caen
            const hoja = pon(x + a * c + b * n, z - a * n + b * c, yaw, (s) => {
              s.effects(0.35, 0, 0.3);
              for (let i = 0; i < 9; i++) s.oval([-1.5 + i * 0.38 + r() * 0.15, 1.5 + r() * 0.3, (r() - 0.5) * 0.9], [0.32, 0.2, 0.36], [`#6f9b45`, `#82ad50`, `#5f8b3e`, `#94b95c`][Math.floor(r() * 4)], [0, r() * 6, 0], 6, 0.2);
            });
            hoja.userData.hoja = !0;
          }
      }
      function cartel(w, h, lineas, fondo, tinta) {
        const c = document.createElement(`canvas`);
        ((c.width = 512), (c.height = Math.round((512 * h) / w)));
        const g = c.getContext(`2d`);
        if (g?.fillRect) {
          ((g.fillStyle = fondo), g.fillRect(0, 0, 512, c.height), (g.textAlign = `center`), (g.textBaseline = `middle`));
          for (const [t, y, tam, col] of lineas) ((g.fillStyle = col ?? tinta), (g.font = `700 ${tam}px Georgia, serif`), g.fillText(t, 256, y * c.height, 480));
        }
        const t = new T.CanvasTexture(c);
        T.SRGB && (t.colorSpace = T.SRGB);
        return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: t, side: 2 }));
      }

      function construir() {
        hecho = !0;
        // ---- el rincón de la fuente, contra el muro de piedra
        const fy = 0.32; // la calle mira un poco al sureste
        pon(33.6, 21.2, fy, (s) => {
          (s.box([0, 0.12, 0.25], [1.1, 0.24, 0.9], `#b3ab9a`), s.box([0, 0.75, -0.08], [0.5, 1.5, 0.34], `#c2bba9`), s.box([0, 1.52, -0.08], [0.64, 0.12, 0.46], `#b3ab9a`), s.oval([0, 1.72, -0.08], [0.17, 0.2, 0.15], `#c2bba9`, [0, 0, 0], 9), s.pole([0, 0.98, 0.08], [0, 0.93, 0.27], 0.03, 0.025, `#6f6a5c`, 6), s.pole([0, 0.92, 0.27], [0, 0.4, 0.3], 0.018, 0.024, `#bfe3ea`, 5), s.oval([0, 0.36, 0.3], [0.36, 0.14, 0.28], `#a59c8a`, [0, 0, 0], 12), s.oval([0, 0.44, 0.3], [0.28, 0.05, 0.2], `#8fc9d2`, [0, 0, 0], 12));
        });
        const [px, py, pz] = P(30.2, 22.3);
        pon(30.2, 22.3, fy, (s) => {
          for (const e of [-0.72, 0.72]) s.box([e, 1.05, 0], [0.11, 2.2, 0.11], `#6b4a30`);
          (s.box([0, 1.5, 0], [1.4, 1.02, 0.06], `#6b4a30`), s.box([0, 2.12, 0], [1.72, 0.09, 0.32], `#5a3d27`));
        });
        const pn = cartel(1.28, 0.9, [[`Acevedo`, 0.2, 74], [`Ruta dos Muíños do Calán`, 0.46, 38, `#3f6b4a`], [`Loureza · Oia`, 0.68, 32, `#6b5a44`], [`río Tamuxe`, 0.86, 28, `#3c7f8d`]], `#f3ecd9`, `#3a2f22`);
        (pn.position.set(px + Math.sin(fy) * 0.045, py + 1.5, pz + Math.cos(fy) * 0.045), (pn.rotation.y = fy), root.add(pn));
        {
          const [X, Y, Z] = P(26.8, 23.3);
          (E.bancos ??= []).push([X + Math.sin(fy) * 0.05, Y + 0.495, Z + Math.cos(fy) * 0.05, fy, 0, { fijo: 1 }]); // Sentarse
        }
        pon(26.8, 23.3, fy, (s) => {
          for (const z of [-0.12, 0.05, 0.22]) s.box([0, 0.47, z], [1.7, 0.05, 0.13], `#b98452`);
          for (const y of [0.7, 0.88]) s.box([0, y, -0.24], [1.7, 0.12, 0.04], `#b98452`, [-0.15, 0, 0]);
          for (const x of [-0.65, 0.65]) (s.box([x, 0.24, 0.05], [0.07, 0.48, 0.42], `#5b5e5c`), s.box([x, 0.7, -0.22], [0.06, 0.5, 0.05], `#5b5e5c`));
        });
        pon(31.9, 22.4, fy, (s) => (s.pole([0, 0, 0], [0, 0.85, 0], 0.2, 0.22, `#3b403d`, 10), s.pole([0, 0.85, 0], [0, 0.9, 0], 0.24, 0.24, `#2d312f`, 10)));
        pon(35.4, 21, fy, (s) => {
          s.pole([0, 0, 0], [0, 2.5, 0], 0.05, 0.05, `#6b4a30`, 6);
          (s.box([0.36, 2.25, 0], [0.8, 0.17, 0.04], `#5f8fae`, [0, 0, 0.05]), s.box([-0.34, 2.0, 0], [0.74, 0.17, 0.04], `#5f8fae`, [0, 0, -0.05]));
        });
        for (const [x, z] of [[25.6, 27], [28.4, 26], [31.2, 25]]) pon(x, z, 0, (s) => s.pole([0, 0, 0], [0, 0.95, 0], 0.07, 0.07, `#2f3331`, 8));

        // ---- la casa amarilla del cruce: portalón verde entre jambas de granito y ventana encima
        pon(-2.78, 33.28, 1.36, (s) => {
          (s.box([0, 2.62, 0.05], [2.5, 0.4, 0.16], `#b0a48c`), s.box([0, 1.2, 0.05], [1.62, 2.5, 0.1], `#1f3f2e`));
          for (const e of [-1, 1]) (s.box([e * 1, 1.1, 0.05], [0.42, 3, 0.18], [`#a1957f`, `#b0a48c`][(e + 1) / 2]), s.ring([e * 0.36, 1.25, 0.12], 0.07, 0.015, `#0f2219`, [0, 0, 0], 10));
          (s.box([0, 1.2, 0.11], [0.03, 2.4, 0.02], `#13291e`), s.box([0, 4.25, 0.04], [1.62, 1.5, 0.12], `#b0a48c`), s.box([0, 4.25, 0.08], [1.3, 1.2, 0.1], `#e6dcc0`));
          for (let i = 0; i < 9; i++) s.box([0, 3.74 + i * 0.13, 0.14], [1.28, 0.018, 0.02], `#c9bd9d`);
        });
        // ---- muros: el de la fuente, los de celosía del oeste y los de la cuesta del este
        muro([[25.4, 21.8], [30, 20.4], [36.5, 18.2]], 1.9, !1);
        muro([[-72.6, 34], [-71.4, 25.5], [-69.8, 17.5]], 1.7, !0);
        muro([[88, 0.2], [97, -1.2], [107, -1.6], [115, -1.2]], 1.6, !1);
        muro([[-122, 43.4], [-112, 43.6], [-104, 44.2]], 1.1, !1);
        muro([[206, 126], [214, 127.5], [226, 129.5]], 1.3, !1);
        muro([[299, 58], [304, 42], [307, 32]], 0.8, !1);

        // ---- flores que se ven desde la calle: rosal rojo y trompeta naranja
        const mata = (x, z, w, h, cols, n) => {
          const r = azar(Math.round(x * 3 + 500));
          pon(x, z, 0, (s) => {
            s.effects(0.3, 0, 0.3);
            for (let i = 0; i < n * 1.8; i++) s.oval([(r() - 0.5) * w, 0.25 + r() * h, (r() - 0.5) * 0.9], [0.24, 0.19, 0.22], [`#4f7f3e`, `#5f9149`, `#6b9d52`][i % 3], [0, r() * 6, 0], 6, 0.2);
            for (let i = 0; i < n * 3; i++) s.oval([(r() - 0.5) * w * 1.05, 0.35 + r() * h, (r() > 0.5 ? 1 : -1) * (0.38 + r() * 0.2)], [0.065, 0.055, 0.065], cols[i % cols.length], [0, 0, 0], 7);
          });
        };
        (mata(8.4, 31.2, 2.6, 1.7, [`#c8202c`, `#e0363c`], 26), mata(263, 131.6, 3, 2.2, [`#e8541f`, `#f0692c`, `#d9431c`], 30), mata(-18.5, 28.9, 2.2, 0.8, [`#d8456b`, `#f2c14e`, `#c8202c`], 14));

        // ---- viñas y emparrados del llano y de la ladera
        for (const v of [[95, 33, 0.35, 3, 19], [116, 22, 0.35, 3, 16], [-52, 27.5, 0.1, 2, 9], [150, 62, 0.7, 4, 22], [190, 22, 0.75, 4, 26], [181, -40, 0.68, 3, 22], [228, 82, 0.4, 3, 19], [120, 128, 0.2, 4, 22], [60, 92, 0.15, 3, 19], [262, 5, 1.32, 3, 22]]) vina(...v);

        // ---- invernadero y huerta con surcos
        pon(24, 118, 0.25, (s) => {
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * PI,
              b = ((i + 1) / 9) * PI,
              q = (t, z) => [Math.cos(t) * 3, Math.sin(t) * 2.5, z],
              c = [q(b, 6), q(a, 6), q(a, -6), q(b, -6)];
            (s.panel([...c].reverse(), i % 2 ? `#e3ebe8` : `#d3dfdc`), s.panel(c, `#c5d2cf`));
          }
          for (const z of [-6, -3, 0, 3, 6]) s.line(Array.from({ length: 10 }, (_, i) => [Math.cos((i / 9) * PI) * 3.03, Math.sin((i / 9) * PI) * 2.53, z]), 0.04, `#8f9a97`);
        });
        const surcos = (x, z, yaw, n, l, col) => {
          const c = Math.cos(yaw),
            k = Math.sin(yaw),
            r = azar(n * 77 + Math.round(l));
          for (let f = 0; f < n; f++)
            for (let q = 0; q * 4 < l; q++) {
              const a = q * 4 - l / 2,
                b = (f - n / 2) * 1.15;
              pon(x + a * c + b * k, z - a * k + b * c, yaw, (s) => {
                s.oval([0, 0, 0], [2.15, 0.16, 0.36], [`#6f5238`, `#7b5c40`][f % 2], [0, 0, 0], 10);
                if (col) for (let i = 0; i < 5; i++) s.oval([-1.7 + i * 0.85, 0.24, 0], [0.24, 0.17 + r() * 0.08, 0.24], col[Math.floor(r() * col.length)], [0, r() * 6, 0], 6, 0.2);
              });
            }
        };
        (surcos(172, 50, 0.72, 9, 24, null), surcos(140, 84, 0.6, 8, 20, [`#6fa04a`, `#8cb95a`]), surcos(196, 66, 0.72, 7, 20, [`#7fae55`, `#a9c56a`]), surcos(88, 66, 0.2, 7, 20, [`#5f9149`, `#88b05a`]), surcos(76, 128, 0.1, 6, 20, null), surcos(282, 100, 1.28, 6, 16, [`#6fa04a`, `#8cb95a`]));

        // ---- postes de la luz con farola y sus cables
        cables([[-74, 40, 0.2], [-44, 42.6, 0.1], [-6, 41.2, -0.3], [21, 29.4, -0.2], [52, 14.4, -0.4], [84, 8.4, -0.2], [120, 6.8, 0], [158, 7.4, -0.3], [196, -19, -0.8], [232, -52, -0.8], [259, -84, -1.2]].map(([x, z, y]) => poste(x, z, y, !0)));
        cables([[392.5, -295], [373, -210], [352, -120], [332, -40], [313, 24], [296, 72], [270, 146], [243, 226], [205, 312], [163, 362]].map(([x, z]) => poste(x, z, 1.3, !1)));

        // ---- parada del autobús y señal de la PO-354
        pon(318.6, 6, -PI / 2 + 0.24, (s) => {
          (s.box([0, 0.06, 0], [3.2, 0.14, 1.6], `#b9b5aa`), s.box([0, 1.25, -0.72], [3, 2.3, 0.08], `#9fb9bd`), s.box([0, 2.45, 0], [3.3, 0.1, 1.75], `#4f7f6d`), s.box([0, 0.5, -0.45], [2.4, 0.07, 0.4], `#b98452`));
          for (const e of [-1.5, 1.5]) (s.box([e, 1.25, 0.6], [0.08, 2.4, 0.08], `#5b5e5c`), s.box([e, 1.25, -0.7], [0.08, 2.4, 0.08], `#5b5e5c`));
        });
        const sen = cartel(1, 0.42, [[`PO-354`, 0.54, 118]], `#f5b81f`, `#1c1c1c`),
          [sx, sy, sz] = P(364.5, -190);
        (pon(364.5, -190, 0, (s) => s.pole([0, 0, 0], [0, 2.3, 0], 0.035, 0.035, `#a9adab`, 6)), sen.position.set(sx, sy + 2.2, sz + 0.05), root.add(sen));

        // ---- pretiles del pontillón
        const [q0, q1] = [A.ponte[1], A.ponte[2]].map(([x, z]) => [x - OX, z - OZ]),
          pa = Math.atan2(-(q1[1] - q0[1]), q1[0] - q0[0]);
        for (const e of [-1, 1])
          for (let k = -4; k <= 4; k++) {
            const x = q0[0] + Math.cos(pa) * k * 2 + Math.sin(pa) * e * 3.5,
              z = q0[1] - Math.sin(pa) * k * 2 + Math.cos(pa) * e * 3.5,
              [X, , Z] = P(x, z),
              yy = lv.ground(q0[0] + Math.cos(pa) * k * 2 + OX, q0[1] - Math.sin(pa) * k * 2 + OZ),
              s = new Shape();
            s.box([0, -0.9, 0], [2.04, 3.1, 0.36], G[(k + 4) % 5]);
            s.box([0, 0.7, 0], [2.06, 0.14, 0.48], `#b9b1a0`);
            const m = s.build(lit());
            (m.position.set(X, yy, Z), (m.rotation.y = pa), (m.castShadow = !0), root.add(m));
          }
        fundir();
        colgante();
        rio();
      }
      // cientos de piezas pequeñas se funden en una malla por celda de 90 m
      function fundir() {
        const C = new Map();
        for (const m of [...root.children]) {
          if (!m.geometry?.attributes?.color || m.material?.map) continue;
          const k = Math.floor(m.position.x / 90) + `,` + Math.floor(m.position.z / 90) + `,` + m.material.uuid + !!m.userData.hoja;
          (C.has(k) || C.set(k, []), C.get(k).push(m), root.remove(m));
        }
        for (const l of C.values()) {
          const names = Object.keys(l[0].geometry.attributes),
            out = new T.BufferGeometry(),
            o = l[0].position.clone(),
            I = [];
          let base = 0;
          const D = Object.fromEntries(names.map((n) => [n, []]));
          for (const m of l) {
            const c = Math.cos(m.rotation.y),
              n = Math.sin(m.rotation.y),
              g = m.geometry,
              cnt = g.attributes.position.count;
            for (const a of names) {
              const v = g.attributes[a].array,
                giro = a === `position` || a === `normal`,
                q = D[a];
              if (!giro) for (let i = 0; i < v.length; i++) q.push(v[i]);
              else {
                const t = a === `position` ? [m.position.x - o.x, m.position.y - o.y, m.position.z - o.z] : [0, 0, 0];
                for (let i = 0; i < v.length; i += 3) q.push(v[i] * c + v[i + 2] * n + t[0], v[i + 1] + t[1], -v[i] * n + v[i + 2] * c + t[2]);
              }
            }
            if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.array[i] + base);
            else for (let i = 0; i < cnt; i++) I.push(i + base);
            base += cnt;
          }
          for (const a of names) {
            const at = l[0].geometry.attributes[a];
            out.setAttribute(a, new T.BufferAttribute(new at.array.constructor(D[a]), at.itemSize, at.normalized));
          }
          out.setIndex(base > 65535 ? new T.BufferAttribute(new Uint32Array(I), 1) : new T.BufferAttribute(new Uint16Array(I), 1));
          for (const m of l) m.geometry.dispose?.();
          const M = new T.Mesh(out, l[0].material);
          (M.position.copy(o), (M.castShadow = M.receiveShadow = !0), root.add(M), l[0].userData.hoja && vides.push(M));
        }
      }

      // ---- Pasarela Colgante de Acevedo: pórticos de acero óxido, tablas de madera, cables y malla negra
      function colgante() {
        const C = lv.colgante?.();
        if (!C) return;
        const dx = C.b[0] - C.a[0],
          dz = C.b[2] - C.a[2],
          L = Math.hypot(dx, dz),
          h1 = C.b[1] - C.a[1],
          s = new Shape(),
          OXI = `#8a4a30`,
          ACE = `#6f3b27`,
          GRI = `#b9bdbc`,
          CAB = `#3a3c3b`,
          Y = (t) => h1 * t - C.comba * 4 * t * (1 - t),
          alto = 3.1,
          K = (t) => h1 * t + 0.95 + (alto - 0.95) * (2 * t - 1) ** 2 - C.comba * 4 * t * (1 - t) * 0.55; // cable principal
        s.effects(0, 0, 0);
        // tablas
        const n = Math.round(L / 0.24);
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          s.box([t * L, Y(t) - 0.035, 0], [0.215, 0.05, 1.3], [`#9a6844`, `#a5714b`, `#8f5f3e`, `#ab7a52`][(i * 7) % 4], [0, 0, Math.atan2(Y(t + 0.01) - Y(t - 0.01), 0.02 * L)]);
        }
        const N = 26;
        for (const e of [-1, 1])
          for (let i = 0; i < N; i++) {
            const a = i / N,
              b = (i + 1) / N,
              p = (t, f, w) => [t * L, f(t), e * w],
              pas = (t) => Y(t) + 1.08;
            (s.pole(p(a, K, 0.86), p(b, K, 0.86), 0.034, 0.034, CAB, 5), s.pole(p(a, pas, 0.76), p(b, pas, 0.76), 0.02, 0.02, CAB, 4), s.pole(p(a, (t) => Y(t) - 0.08, 0.68), p(b, (t) => Y(t) - 0.08, 0.68), 0.04, 0.04, ACE, 5));
            i && s.pole(p(a, K, 0.86), p(a, (t) => Y(t) - 0.08, 0.7), 0.014, 0.014, `#8f9492`, 4);
            // malla en rombos
            for (let q = 0; q < 4; q++) {
              const u = a + ((b - a) * q) / 4,
                v = u + (b - a) / 4,
                lo = (t) => [t * L, Y(t), e * 0.7],
                hi = (t) => [t * L, Y(t) + 1.06, e * 0.76],
                me = (P0, P1, k) => P0.map((x, c) => x + (P1[c] - x) * k);
              for (let k = 0; k < 4; k++) (s.pole(me(lo(u), hi(u), k / 4), me(lo(v), hi(v), (k + 1) / 4), 0.006, 0.006, CAB, 3), s.pole(me(lo(v), hi(v), k / 4), me(lo(u), hi(u), (k + 1) / 4), 0.006, 0.006, CAB, 3));
            }
          }
        // pórticos con su zapata, y los tirantes que van al suelo
        for (const [x, y, sg] of [[0, 0, -1], [L, h1, 1]]) {
          for (const e of [-0.86, 0.86]) {
            (s.box([x, y + alto / 2, e], [0.26, alto + 0.1, 0.26], OXI), s.box([x, y - 0.9, e], [0.62, 1.7, 0.62], `#a9a69c`));
            s.pole([x, y + alto, e], [x + sg * 5.2, y + 0.15, e * 2.1], 0.03, 0.03, CAB, 5);
            s.box([x + sg * 5.2, y - 0.1, e * 2.1], [0.6, 0.7, 0.6], `#a9a69c`);
          }
          (s.box([x, y + alto + 0.02, 0], [0.3, 0.3, 2.2], OXI), s.box([x, y + alto - 0.36, 0], [0.12, 0.12, 1.6], ACE));
        }
        // rampa de acceso del lado del pueblo, con barandilla gris, y el aviso de cinco personas
        const R = (k) => (lv.colganteAlto?.(k) ?? C.a[1]) - C.a[1];
        for (const [x0, sg] of [[0, -1], [L, 1]]) {
          for (let i = 0; i < 19; i++) {
            const x = x0 + sg * (0.13 + i * 0.26);
            s.box([x, R(x) - 0.035, 0], [0.24, 0.05, 1.5], [`#9a6844`, `#a5714b`, `#8f5f3e`][i % 3], [0, 0, Math.atan2(R(x + 0.1) - R(x - 0.1), 0.2)]);
          }
          for (const e of [-1, 1]) {
            const q = (k, h) => { const x = x0 + sg * (0.35 + k * 1.1); return [x, R(x) + h, e * (0.84 + k * 0.1)]; };
            for (let k = 0; k <= 4; k++) s.pole(q(k, -0.3), q(k, 1), 0.028, 0.028, GRI, 6);
            for (let k = 0; k < 4; k++) for (const h of [0.35, 0.68, 1]) s.pole(q(k, h), q(k + 1, h), h === 1 ? 0.034 : 0.022, h === 1 ? 0.034 : 0.022, GRI, 6);
          }
        }
        s.pole([-5.9, -0.9, 2], [-5.9, 1.7, 2], 0.05, 0.05, `#6b4a30`, 6);
        const yaw = Math.atan2(-dz, dx),
          m = s.build(lit());
        (m.position.set(C.a[0], C.a[1], C.a[2]), (m.rotation.y = yaw), (m.castShadow = m.receiveShadow = !0), root.add(m));
        const c = cartel(0.95, 0.62, [[`Ponte colgante`, 0.22, 62], [`de Acevedo`, 0.42, 62], [`río Tamuxe`, 0.62, 40, `#3c7f8d`], [`Máximo 5 persoas`, 0.84, 44, `#a5361f`]], `#f3ecd9`, `#3a2f22`),
          g = new T.Group();
        (g.position.copy(m.position), (g.rotation.y = yaw), c.position.set(-5.96, 1.35, 2), (c.rotation.y = -PI / 2), g.add(c), root.add(g));
      }

      // ---- el Tamuxe: lámina de agua que corre
      function rio() {
        const p = lv.tamuxe(),
          pos = [],
          uv = [],
          ix = [];
        let s = 0;
        p.forEach(([x, z, h], i) => {
          const a = p[Math.max(0, i - 1)],
            b = p[Math.min(p.length - 1, i + 1)],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
            nx = -(b[1] - a[1]) / l,
            nz = (b[0] - a[0]) / l;
          i && (s += Math.hypot(x - a[0], z - a[1]));
          for (const e of [-1, 0, 1]) (pos.push(x + nx * e * 4.6, h + 0.5, z + nz * e * 4.6), uv.push(e, s));
          if (i) {
            const k = i * 3;
            for (const q of [0, 1]) ix.push(k - 3 + q, k - 2 + q, k + q, k - 2 + q, k + 1 + q, k + q);
          }
        });
        const g = new T.BufferGeometry();
        (g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pos), 3)), g.setAttribute(`uv`, new T.BufferAttribute(new Float32Array(uv), 2)), g.setIndex(ix));
        const mat = new T.ShaderMaterial({
          transparent: !0,
          depthWrite: !1,
          side: 2,
          uniforms: { t: { value: 0 }, l: { value: 1 } },
          vertexShader: `varying vec2 u;varying float f;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);f=-p.z;gl_Position=projectionMatrix*p;}`,
          fragmentShader: `varying vec2 u;varying float f;uniform float t,l;
float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.55);}
float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}
void main(){float e=abs(u.x);vec2 p=vec2(u.x*3.2,u.y*.42-t*.85);float a=n(p*1.3)*.6+n(p*3.1+vec2(3.,-t*.5))*.4;
vec3 c=mix(vec3(.16,.36,.36),vec3(.4,.62,.58),smoothstep(.2,1.,e)*.6+a*.35);
float w=smoothstep(.66,.8,a)*.55+smoothstep(.82,.97,e+a*.12)*.35;c=mix(c,vec3(.93,.97,.96),w);
gl_FragColor=vec4(c*l,mix(.86,.5,e)*smoothstep(1.02,.9,e));
#include <colorspace_fragment>
}`,
        });
        agua = new T.Mesh(g, mat);
        agua.renderOrder = 1;
        root.add(agua);
      }

      E.bus.on(`frame`, ({ dt = 0.016, player: p }) => {
        const cerca = p && p.space === `earth` && !p.inside && !p.deck && p.x > -1700 && p.x < 500 && p.z > 3600 && p.z < 6100;
        root.visible = !!cerca;
        if (!cerca) return;
        hecho || construir();
        const verde = lv.hojas?.() !== 2;
        if (vides[0] && vides[0].visible !== verde) for (const m of vides) m.visible = verde;
        if (agua) {
          lv.calm?.() || (agua.material.uniforms.t.value += Math.min(0.1, dt));
          const n = E.night?.() ?? lv.night?.();
          typeof n === `number` && (agua.material.uniforms.l.value = 1 - 0.7 * n);
        }
      });
      E.acevedo = { root };
    },
  });
})();
