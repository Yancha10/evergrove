// Plugin: As Eiras (O Rosal)
// ------------------------------------------------------------------------------
// En la orilla norte del Baixo Miño. Las casas salen del satélite (las dibuja el juego);
// este plugin pone la iglesia de San Bartolomé de Eiras con su espadaña, el cruceiro del
// atrio, el embarcadero de la Praia das Eiras y unas barcas.
// Solo se ve en la Tierra, fuera de las casas y cerca del Miño.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `eiras`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.BufferGeometry || !lv?.eirasChurch) return;
      const group = new T.Group();
      group.name = `As Eiras`;
      group.visible = !1;
      E.world.add(group);
      const mats = new Map();
      const mat = (c) => mats.get(c) ?? (mats.set(c, new T.MeshLambertMaterial({ color: new T.Color(c) })), mats.get(c));
      // cubo unidad con normales por cara (el juego no expone BoxGeometry)
      const unit = (() => {
        const P = [],
          N = [],
          I = [];
        const F = [
          [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
          [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
          [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
          [[0, -1, 0], [0, 0, -1], [1, 0, 0]],
          [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
          [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
        ];
        for (const [n, u, v] of F) {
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
          I.push(k, k + 1, k + 2, k, k + 2, k + 3, k, k + 2, k + 1, k, k + 3, k + 2);
        }
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
        g.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(N), 3));
        g.setIndex(I);
        return g;
      })();
      // caja en el marco de la iglesia: a lo largo (l), a lo ancho (w), altura desde y0
      function box(cx, cz, yaw, l, w, h, y0, color, rx = 0) {
        const m = new T.Mesh(unit, mat(color));
        m.scale.set(l, h, w);
        m.position.set(cx, y0 + h / 2, cz);
        m.rotation.set(0, yaw, 0);
        rx && (m.rotation.z = rx);
        group.add(m);
        return m;
      }
      function gable(cx, cz, yaw, w, y, rise, color) {
        const g = new T.BufferGeometry(),
          s = w / 2;
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array([0, 0, -s, 0, 0, s, 0, rise, 0]), 3));
        g.setIndex([0, 1, 2, 1, 0, 2]);
        g.computeVertexNormals();
        const m = new T.Mesh(g, mat(color));
        m.position.set(cx, y, cz);
        m.rotation.y = yaw;
        group.add(m);
      }
      let built = !1;
      function build() {
        const C = lv.eirasChurch(),
          g0 = lv.ground?.(C.x, C.z);
        if (!Number.isFinite(g0) || g0 === 0) return;
        built = !0;
        // yaw para que el eje x local vaya a lo largo de la nave (ax, az)
        const yaw = -Math.atan2(C.az, C.ax),
          at = (a, b) => [C.x + C.ax * a - C.az * b, C.z + C.az * a + C.ax * b],
          gr = `#a49d90`,
          gl = `#c9c2b4`,
          tile = `#9d5a42`;
        let ys = [];
        for (const a of [-C.L / 2, C.L / 2]) for (const b of [-C.W / 2, C.W / 2]) ys.push(lv.ground(...at(a, b)));
        const y0 = Math.min(...ys) - 0.6,
          top = Math.max(...ys) + 6.4,
          [cx, cz] = at(0, 0);
        box(cx, cz, yaw, C.L, C.W, top - y0, y0, gr);
        box(cx, cz, yaw, C.L + 0.3, C.W + 0.3, Math.max(...ys) - y0 + 0.5, y0, `#8f887d`);
        // tejado a dos aguas de teja
        const rise = 2.6,
          sl = Math.hypot(C.W / 2, rise);
        for (const sgn of [-1, 1]) {
          const [x, z] = at(0, (sgn * C.W) / 4),
            m = box(x, z, yaw, C.L + 0.5, sl + 0.4, 0.22, top + rise / 2 - 0.11, tile);
          m.rotation.set(sgn * Math.atan2(rise, C.W / 2), yaw, 0, `YXZ`);
        }
        const [ex, ez] = at(C.L / 2 + 0.01, 0),
          [wx, wz] = at(-C.L / 2 - 0.01, 0);
        gable(ex, ez, yaw, C.W, top, rise, gr);
        gable(wx, wz, yaw, C.W, top, rise, gr);
        // ventanas altas y estrechas en los muros largos, con marco de granito
        for (const a of [-5.5, 0, 5.5])
          for (const sg of [-1, 1]) {
            const [x, z] = at(a, sg * (C.W / 2 + 0.03));
            box(x, z, yaw, 1.15, 0.1, 2.3, top - 3.9, gl);
            box(x, z, yaw, 0.75, 0.14, 1.9, top - 3.7, `#2f3a3d`);
          }
        // esquinas de sillería
        for (const a of [-C.L / 2, C.L / 2])
          for (const b of [-C.W / 2, C.W / 2]) {
            const [x, z] = at(a, b);
            box(x, z, yaw, 0.55, 0.55, top - y0 + 0.05, y0, gl);
          }
        // espadaña en la fachada oeste con dos campanas, y la puerta
        const [sx, sz] = at(-C.L / 2 - 0.35, 0);
        box(sx, sz, yaw, 1.1, 4.2, top + rise + 3.2 - y0, y0, gl);
        for (const b of [-0.95, 0.95]) {
          const [hx, hz] = at(-C.L / 2 - 0.35, b);
          box(hx, hz, yaw, 1.2, 0.9, 1.5, top + rise + 0.9, `#2a2a28`);
          box(hx, hz, yaw, 0.6, 0.6, 0.7, top + rise + 1.2, `#b08d3c`);
        }
        const [cx2, cz2] = at(-C.L / 2 - 0.35, 0);
        box(cx2, cz2, yaw, 0.25, 0.25, 1.4, top + rise + 3.2, gl);
        box(cx2, cz2, yaw, 0.25, 0.9, 0.25, top + rise + 3.9, gl);
        const [dx, dz] = at(-C.L / 2 - 0.92, 0),
          gy = lv.ground(dx, dz);
        box(dx, dz, yaw, 0.12, 1.6, 2.9, gy, `#5a3b28`);
        box(dx, dz, yaw, 0.18, 2.2, 0.35, gy + 2.9, gl);
        // cruceiro en el atrio
        const [kx, kz] = at(-C.L / 2 - 9, 2.5),
          ky = lv.ground(kx, kz);
        box(kx, kz, yaw, 1.6, 1.6, 0.5, ky - 0.2, gr);
        box(kx, kz, yaw, 1.1, 1.1, 0.4, ky + 0.3, gr);
        box(kx, kz, yaw, 0.32, 0.32, 3.4, ky + 0.7, gl);
        box(kx, kz, yaw, 0.26, 1.1, 0.26, ky + 3.5, gl);
        // embarcadero y barcas en la Praia das Eiras
        const R = lv.river?.() ?? [];
        let best = null;
        for (const r of R) {
          const d = Math.hypot(r.x - 1420, r.z - 5100);
          (!best || d < best.d) && (best = { r, d });
        }
        if (best) {
          const r = best.r,
            bx = r.x - r.nx * r.hw,
            bz = r.z - r.nz * r.hw,
            py = Math.atan2(r.nz, r.nx);
          // pasarela de madera desde la orilla hacia el agua
          box(bx + r.nx * 9, bz + r.nz * 9, -py, 22, 2.4, 0.35, r.wl + 0.45, `#8a6a4a`);
          for (const [o, c] of [
            [5, `#f2efe8`],
            [-6, `#3f6f8a`],
            [12, `#b8443a`],
          ]) {
            const x = bx + r.nx * (6 + Math.abs(o) * 0.4) - r.nz * o,
              z = bz + r.nz * (6 + Math.abs(o) * 0.4) + r.nx * o;
            box(x, z, -py + Math.PI / 2, 4.6, 1.6, 0.6, r.wl - 0.15, c);
            box(x, z, -py + Math.PI / 2, 4.2, 1.2, 0.12, r.wl + 0.45, `#8a6a4a`);
          }
        }
      }
      // Postes de camino entre pueblos, para que se encuentre el paso a pie
      const posts = new T.Group();
      posts.name = `Postes de camino`;
      E.world.add(posts);
      let postsBuilt = !1;
      function label(lines) {
        const c = document.createElement(`canvas`);
        (c.width = 512), (c.height = 96 * lines.length + 24);
        const g = c.getContext(`2d`);
        g.fillStyle = `#6b4a33`;
        g.fillRect(0, 0, c.width, c.height);
        g.strokeStyle = `#4a3222`;
        g.lineWidth = 10;
        g.strokeRect(5, 5, c.width - 10, c.height - 10);
        g.fillStyle = `#fff6e6`;
        g.font = `600 46px Georgia, serif`;
        g.textAlign = `center`;
        g.textBaseline = `middle`;
        lines.forEach((t, i) => g.fillText(t, c.width / 2, 60 + i * 96));
        const tx = new T.CanvasTexture(c);
        T.SRGB && (tx.colorSpace = T.SRGB);
        const sp = new T.Sprite(new T.SpriteMaterial({ map: tx }));
        sp.scale.set(3.2, (3.2 * c.height) / c.width, 1);
        return sp;
      }
      function buildPosts() {
        for (const [x, z, lines] of [
          [905, 3420, [`Al sur: As Eiras`, `y el Baixo Miño`]],
          [1500, 4700, [`Al norte: Burgueira`, `Al este: Belesar`]],
          [2440, 2000, [`Al este: Belesar`, `y la Ribeira Sacra`]],
          [4440, 5700, [`Al oeste: As Eiras`, `por la orilla`]],
        ]) {
          const y = lv.ground?.(x, z);
          if (!Number.isFinite(y)) continue;
          const post = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 2.6, 6), mat(`#5a3b28`));
          post.position.set(x, y + 1.3, z);
          const sign = label(lines);
          sign.position.set(x, y + 2.6 + sign.scale.y / 2, z);
          posts.add(post, sign);
        }
        postsBuilt = !0;
      }
      E.bus.on(`frame`, ({ player }) => {
        const p = player ?? E.player();
        const on = !!p && p.space === `earth` && !p.inside && p.z > 4200 && Math.abs(p.x - 1560) < 900;
        group.visible = on;
        on && !built && build();
        const onP = !!p && p.space === `earth` && !p.inside;
        posts.visible = onP;
        onP && !postsBuilt && lv.ground?.(905, 3420) && buildPosts();
      });
    },
  });
})();
