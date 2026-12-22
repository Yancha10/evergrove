// Plugin: fondo del río
// ------------------------------------------------------------------------------
// El lecho del Miño se puede andar por debajo del agua (activa __LV_BUCEO, que el motor
// mira antes de tratar el río como pared). Con la cabeza bajo el agua se tiñe la pantalla
// de verde azulado y, en el lecho cercano, aparecen cantos rodados, algas que se mecen,
// ondas de arena, bancos de reos y truchas que dan vueltas y una vieja barca hundida
// cerca de As Eiras. Solo en la Tierra, fuera de las casas y con z > 4500. Se construye
// por tramos de río la primera vez que el paseante se acerca; geometría fusionada.
// Dentro del agua la corriente del Miño empuja suave río abajo (hacia el oeste, ~0,6 m/s
// en el centro y más floja cerca de las orillas, con lv.push, que respeta paredes y
// desniveles). Bajo el agua suben burbujas desde la cabeza (una nube de 28 puntos) y la
// cámara se mece un poco como nadando (no con «Reducir movimiento»; la corriente sí).
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `fondo-rio`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.BufferGeometry || !T.MeshLambertMaterial || !T.InstancedMesh || !lv?.river || !lv.ground) return;
      globalThis.__LV_BUCEO = !0;
      const root = new T.Group();
      root.name = `Fondo del río`;
      root.visible = !1;
      E.world.add(root);

      const hash = (a, b) => {
        const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
        return s - Math.floor(s);
      };
      const col = (h) => {
        const c = new T.Color(h);
        return [c.r, c.g, c.b];
      };
      const mat = new T.MeshLambertMaterial({ vertexColors: !0, side: 2 });

      function geoOf(P, C) {
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
        g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(C), 3));
        g.computeVertexNormals();
        return g;
      }
      // triángulo suelto con su color (caras planas)
      const tri = (P, C, a, b, c, rgb) => {
        P.push(...a, ...b, ...c);
        for (let i = 0; i < 3; i++) C.push(...rgb);
      };

      let R = null,
        chunks = [],
        CH = 5; // muestras por tramo (~75 m)
      const near = (x, z) => {
        let best = null,
          bd = 1 / 0;
        for (const r of R) {
          const d = (r.x - x) ** 2 + (r.z - z) ** 2;
          d < bd && ((bd = d), (best = r));
        }
        return best ? { r: best, d: Math.sqrt(bd) } : null;
      };
      const g = (x, z) => lv.ground(x, z);

      const STONE = [`#6f6a5f`, `#8a8476`, `#5b5850`, `#9a9283`, `#746b5c`].map(col),
        SAND = col(`#a89a74`),
        SAND2 = col(`#8c7f5e`),
        WEED = [`#3f6b3a`, `#55803f`, `#2f5a3a`, `#6b8a3e`].map(col);

      // piedra: octaedro achatado y deformado
      function stone(P, C, x, y, z, s, k) {
        const j = (i) => 0.75 + 0.5 * hash(k * 7 + i, i * 3.1);
        const top = [x, y + s * 0.55 * j(1), z],
          bot = [x, y - s * 0.25, z],
          ring = [];
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + k;
          ring.push([x + Math.cos(a) * s * j(i + 2), y + s * 0.1, z + Math.sin(a) * s * 0.8 * j(i + 6)]);
        }
        const c = STONE[Math.floor(hash(k, 9.3) * STONE.length)];
        for (let i = 0; i < 5; i++) {
          const a = ring[i],
            b = ring[(i + 1) % 5];
          tri(P, C, top, a, b, c);
          tri(P, C, bot, b, a, c.map((v) => v * 0.8));
        }
      }

      const weeds = []; // { geo, base:[...], phase }
      function buildChunk(ci) {
        const P = [],
          C = [],
          WP = [],
          WC = [],
          base = [];
        const i0 = ci * CH,
          i1 = Math.min(R.length, i0 + CH + 1);
        for (let i = i0; i < i1 - 1; i++) {
          const r = R[i],
            q = R[i + 1];
          if (r.z < 4500) continue;
          const dx = q.x - r.x,
            dz = q.z - r.z;
          // piedras
          for (let k = 0; k < 9; k++) {
            const t = hash(i, k),
              u = (hash(k, i + 0.5) * 2 - 1) * r.hw * 0.9;
            const x = r.x + dx * t + r.nx * u,
              z = r.z + dz * t + r.nz * u,
              y = g(x, z);
            if (y > r.wl - 0.6) continue;
            stone(P, C, x, y, z, 0.25 + hash(k * 3, i) * (k < 2 ? 1.3 : 0.5), i * 13 + k);
          }
          // ondas de arena: tiras finas cruzadas a la corriente
          const L = Math.hypot(dx, dz) || 1,
            fx = dx / L,
            fz = dz / L;
          for (let k = 0; k < 6; k++) {
            const t = (k + hash(i, k + 40)) / 6,
              u = (hash(k + 40, i) * 2 - 1) * r.hw * 0.6,
              x = r.x + dx * t + r.nx * u,
              z = r.z + dz * t + r.nz * u,
              y = g(x, z) + 0.04,
              w = 3 + hash(i, k) * 4,
              h = 0.25;
            if (y > r.wl - 0.6) continue;
            const a = [x - r.nx * w - fx * h, y, z - r.nz * w - fz * h],
              b = [x + r.nx * w - fx * h, y, z + r.nz * w - fz * h],
              c = [x + r.nx * w + fx * h, y + 0.05, z + r.nz * w + fz * h],
              d = [x - r.nx * w + fx * h, y + 0.05, z - r.nz * w + fz * h];
            const cc = k % 2 ? SAND : SAND2;
            tri(P, C, a, b, c, cc);
            tri(P, C, a, c, d, cc);
          }
          // algas: hojas de dos triángulos; los vértices de arriba se mecen
          for (let k = 0; k < 14; k++) {
            const t = hash(i + 0.3, k),
              u = (hash(k, i + 0.7) * 2 - 1) * r.hw * 0.85,
              x = r.x + dx * t + r.nx * u,
              z = r.z + dz * t + r.nz * u,
              y = g(x, z);
            if (y > r.wl - 1.2) continue;
            const hgt = Math.min(r.wl - y - 0.4, 0.8 + hash(k, i) * 1.6),
              a = hash(i, k * 2) * Math.PI,
              w = 0.12,
              ox = Math.cos(a) * w,
              oz = Math.sin(a) * w,
              cc = WEED[(i + k) % WEED.length],
              tip = cc.map((v) => Math.min(1, v * 1.35)),
              ph = hash(k, i * 2) * 6.28;
            // base izq, base der, punta (el último vértice de cada tri se mueve)
            const v = [
              [x - ox, y, z - oz],
              [x + ox, y, z + oz],
              [x, y + hgt, z],
            ];
            WP.push(...v[0], ...v[1], ...v[2]);
            WC.push(...cc, ...cc, ...tip);
            base.push([x, y + hgt, z, ph, hgt]);
          }
        }
        const grp = new T.Group();
        if (P.length) grp.add(new T.Mesh(geoOf(P, C), mat));
        if (WP.length) {
          const wg = geoOf(WP, WC),
            m = new T.Mesh(wg, mat);
          m.frustumCulled = !1;
          grp.add(m);
          weeds.push({ geo: wg, base, grp });
        }
        root.add(grp);
        return grp;
      }

      // barca hundida cerca de As Eiras
      function buildBoat() {
        const n = near(2090, 5180);
        if (!n) return;
        const r = n.r,
          x = r.x + r.nx * r.hw * 0.3,
          z = r.z + r.nz * r.hw * 0.3,
          y = g(x, z) - 0.15;
        if (y > r.wl - 1.5) return;
        const P = [],
          C = [],
          wood = col(`#4a3b2a`),
          wood2 = col(`#3a2e22`),
          L = 2.8,
          W = 0.85,
          H = 0.55,
          ang = Math.atan2(r.nz, r.nx) + 0.5,
          ca = Math.cos(ang),
          sa = Math.sin(ang),
          tilt = 0.25;
        const pt = (lx, ly, lz) => [x + lx * ca - lz * sa, y + ly + lz * tilt * 0.3, z + lx * sa + lz * ca];
        // casco: proa y popa en punta, cuatro costados
        const prof = [-L, -L * 0.6, 0, L * 0.6, L];
        const half = [0, W * 0.8, W, W * 0.8, 0.05];
        for (let i = 0; i < 4; i++) {
          for (const s of [-1, 1]) {
            const a = pt(prof[i], H, half[i] * s),
              b = pt(prof[i + 1], H, half[i + 1] * s),
              c = pt(prof[i + 1], 0, half[i + 1] * s * 0.4),
              d = pt(prof[i], 0, half[i] * s * 0.4);
            tri(P, C, a, b, c, i % 2 ? wood : wood2);
            tri(P, C, a, c, d, i % 2 ? wood : wood2);
          }
          // fondo
          const a = pt(prof[i], 0, half[i] * 0.4),
            b = pt(prof[i + 1], 0, half[i + 1] * 0.4),
            c = pt(prof[i + 1], 0, -half[i + 1] * 0.4),
            d = pt(prof[i], 0, -half[i] * 0.4);
          tri(P, C, a, b, c, wood2);
          tri(P, C, a, c, d, wood2);
        }
        // bancadas y un remo
        for (const bx of [-0.9, 0.7]) {
          const a = pt(bx - 0.12, H * 0.7, -W * 0.85),
            b = pt(bx + 0.12, H * 0.7, -W * 0.85),
            c = pt(bx + 0.12, H * 0.7, W * 0.85),
            d = pt(bx - 0.12, H * 0.7, W * 0.85);
          tri(P, C, a, b, c, wood);
          tri(P, C, a, c, d, wood);
        }
        const o1 = pt(-0.5, 0.05, 1.4),
          o2 = pt(1.9, 0.08, 1.7),
          o3 = pt(1.9, 0.1, 1.85);
        tri(P, C, o1, o2, o3, wood);
        const m = new T.Mesh(geoOf(P, C), mat);
        m.name = `Barca hundida`;
        root.add(m);
      }

      // peces: dos bancos que dan vueltas alrededor del paseante
      function fishGeo() {
        const P = [],
          C = [],
          w = [1, 1, 1];
        tri(P, C, [0.18, 0, 0], [0, 0.05, 0], [-0.12, 0, 0], w);
        tri(P, C, [0.18, 0, 0], [-0.12, 0, 0], [0, -0.045, 0], w);
        tri(P, C, [-0.12, 0, 0], [-0.22, 0.06, 0], [-0.22, -0.06, 0], w);
        return geoOf(P, C);
      }
      const schools = [];
      function buildFish() {
        const fg = fishGeo();
        for (const [hex, n, rad, sp] of [
          [`#c3c9c6`, 16, 4, 0.5], // reo, plateado
          [`#7d7a4e`, 10, 6, -0.35], // troita, oliva
        ]) {
          const m = new T.InstancedMesh(fg, new T.MeshLambertMaterial({ color: new T.Color(hex), side: 2 }), n);
          m.frustumCulled = !1;
          root.add(m);
          schools.push({ m, n, rad, sp, cx: 0, cz: 0, cy: 0, ok: !1 });
        }
      }
      const M = new T.Matrix4(),
        Q = new T.Quaternion(),
        V = new T.Vector3(),
        S1 = new T.Vector3(1, 1, 1),
        UP = new T.Vector3(0, 1, 0);

      // tinte bajo el agua
      let veil = null;
      function setVeil(on, depth) {
        if (!veil) {
          if (typeof document === `undefined` || !document.body) return;
          veil = document.createElement(`div`);
          veil.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:5;transition:opacity .4s;opacity:0;background:radial-gradient(ellipse at 50% 20%,rgba(70,150,140,.28),rgba(10,55,60,.62))`;
          document.body.appendChild(veil);
        }
        veil.style.opacity = on ? String(Math.min(1, 0.6 + depth * 0.08)) : `0`;
      }

      // burbujas: 28 puntos que suben desde la cabeza hasta la superficie
      const NB = 28,
        bSeed = new Float32Array(NB),
        bLife = new Float32Array(NB).fill(-1);
      for (let i = 0; i < NB; i++) bSeed[i] = hash(i, 3.7);
      const bGeo = new T.BufferGeometry();
      bGeo.setAttribute(`position`, new T.BufferAttribute(new Float32Array(NB * 3).fill(-1e4), 3));
      bGeo.setAttribute(`seed`, new T.BufferAttribute(bSeed, 1));
      const bPos = bGeo.attributes.position.array; // se escribe en el propio búfer del atributo
      const bubbles =
        T.Points && T.ShaderMaterial
          ? new T.Points(
              bGeo,
              new T.ShaderMaterial({
                transparent: !0,
                depthWrite: !1,
                vertexShader: `attribute float seed;varying float s;void main(){s=seed;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((26.+22.*seed)/-mv.z,1.5,18.);}`,
                fragmentShader: `varying float s;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float ring=smoothstep(.32,.46,d)*smoothstep(.5,.44,d);float glint=smoothstep(.14,.0,length(gl_PointCoord-vec2(.36,.34)));float a=ring*.75+glint*.8+.08;gl_FragColor=vec4(.86,.97,1.,a);
   #include <colorspace_fragment>
  }`,
              }),
            )
          : null;
      if (bubbles) {
        bubbles.frustumCulled = !1;
        bubbles.renderOrder = 8;
        bubbles.visible = !1;
        bubbles.name = `Burbujas`;
        E.world.add(bubbles);
      }
      let bSpawn = 0;
      function stepBubbles(dt, p, wl) {
        if (!bubbles) return;
        bubbles.visible = !0;
        bSpawn -= dt;
        const fx = Math.sin(p.yaw ?? 0) * 0.22,
          fz = Math.cos(p.yaw ?? 0) * 0.22;
        for (let i = 0; i < NB; i++) {
          if (bLife[i] < 0) {
            if (bSpawn > 0) continue;
            // salen en ráfagas pequeñas, como al soltar aire
            bSpawn = bSeed[i] < 0.25 ? 0.9 + bSeed[i] * 2 : 0.06;
            bLife[i] = 0;
            bPos[i * 3] = p.x + fx + (bSeed[i] - 0.5) * 0.12;
            bPos[i * 3 + 1] = p.y + 1.62;
            bPos[i * 3 + 2] = p.z + fz + (hash(i, bSeed[i]) - 0.5) * 0.12;
            continue;
          }
          bLife[i] += dt;
          const k = i * 3,
            rise = 0.55 + bSeed[i] * 0.6;
          bPos[k + 1] += rise * dt;
          bPos[k] += Math.sin(bLife[i] * 7 + i) * 0.12 * dt;
          bPos[k + 2] += Math.cos(bLife[i] * 6 + i * 2) * 0.12 * dt;
          if (bPos[k + 1] > wl - 0.04 || bLife[i] > 12) bLife[i] = -1;
        }
        // las que esperan se esconden bajo el lecho
        for (let i = 0; i < NB; i++) bLife[i] < 0 && (bPos[i * 3 + 1] = -1e4);
        bGeo.attributes.position.needsUpdate = !0;
      }
      function hideBubbles() {
        if (!bubbles || !bubbles.visible) return;
        bubbles.visible = !1;
        bLife.fill(-1);
      }
      // mecerse al nadar: se aplica a la cámara justo antes de dibujar (el juego la coloca
      // cada fotograma después de los plugins, así que no se acumula)
      let bob = 0,
        bobT = 0,
        bobFrame = 0,
        bobDone = -1;
      const scene = lv.scene?.(),
        cam = lv.camera?.();
      if (scene && cam) {
        const prev = scene.onBeforeRender;
        scene.onBeforeRender = function (...a) {
          typeof prev === `function` && prev.apply(this, a);
          if (bob < 0.002 || bobDone === bobFrame || a[2] !== cam) return;
          bobDone = bobFrame;
          cam.position.y += Math.sin(bobT * 1.7) * 0.07 * bob;
          cam.position.x += Math.sin(bobT * 0.85) * 0.03 * bob;
          cam.updateMatrixWorld();
        };
      }
      // corriente: m/s a lo largo del río (hacia aguas abajo)
      const CURRENT = 0.6;

      let built = !1,
        boatBuilt = !1,
        lastCheck = 0,
        wasUnder = !1;
      E.bus.on(`frame`, ({ dt, player }) => {
        const p = player ?? E.player();
        const on = !!p && p.space === `earth` && !p.inside && p.z > 4500;
        root.visible = on;
        bobFrame++;
        dt = Number.isFinite(dt) ? Math.min(dt, 0.1) : 0.016;
        if (!on) {
          wasUnder && (setVeil(!1, 0), (wasUnder = !1));
          hideBubbles();
          bob = 0;
          return;
        }
        if (!built) {
          R = lv.river?.();
          if (!R?.length) return;
          built = !0;
          chunks = new Array(Math.ceil(R.length / CH)).fill(null);
          buildFish();
        }
        const t = performance.now() / 1000;
        const n = near(p.x, p.z);
        if (!n) return;
        // tramos cercanos (cada medio segundo)
        if (t - lastCheck > 0.5) {
          lastCheck = t;
          const idx = R.indexOf(n.r),
            ci = Math.floor(idx / CH);
          for (let c = 0; c < chunks.length; c++) {
            const want = Math.abs(c - ci) <= 1 && n.d < n.r.hw + 80;
            if (want && !chunks[c]) chunks[c] = buildChunk(c);
            chunks[c] && (chunks[c].visible = want);
          }
          if (!boatBuilt && Math.hypot(p.x - 1580, p.z - 5090) < 400) ((boatBuilt = !0), buildBoat());
        }
        const inRiver = n.d < n.r.hw,
          head = p.y + 1.6,
          under = inRiver && head < n.r.wl;
        if (under !== wasUnder || under) setVeil(under, n.r.wl - head);
        wasUnder = under;
        // corriente río abajo: más fuerte en el centro y con más agua encima
        const depth = n.r.wl - p.y;
        if (inRiver && depth > 0.4 && !p.deck && !p.flying) {
          const edge = Math.max(0.15, 1 - (n.d / n.r.hw) ** 2),
            deep = Math.min(1, (depth - 0.4) / 1.4),
            v = CURRENT * edge * deep * dt;
          // la dirección del río en esa muestra: (nz, −nx) va aguas abajo
          v > 1e-4 && lv.push?.(n.r.nz * v, -n.r.nx * v);
        }
        if (under) stepBubbles(dt, p, n.r.wl);
        else hideBubbles();
        const wantBob = under && !lv.calm?.() ? 1 : 0;
        bob += (wantBob - bob) * Math.min(1, dt * 2.5);
        bobT += dt;
        // algas
        for (const w of weeds) {
          if (!w.grp.visible) continue;
          const a = w.geo.attributes.position;
          for (let k = 0; k < w.base.length; k++) {
            const [x, y, z, ph, h] = w.base[k],
              s = Math.sin(t * 1.3 + ph) * 0.25 * h,
              s2 = Math.cos(t * 0.9 + ph) * 0.15 * h;
            a.setXYZ(k * 3 + 2, x + s, y, z + s2);
          }
          a.needsUpdate = !0;
        }
        // peces: siguen al paseante si está en el río, a media agua
        // (Auditoría: lejos del agua no se dibujan ni se animan; al volver se recolocan)
        const nearWater = n.d < n.r.hw + 90;
        for (const sc of schools) {
          sc.m.visible = nearWater;
          if (!nearWater) {
            sc.ok = !1;
            continue;
          }
          const bed = g(p.x, p.z);
          const tx = inRiver ? p.x : n.r.x,
            tz = inRiver ? p.z : n.r.z;
          sc.cx += (tx - sc.cx) * (sc.ok ? 0.01 : 1);
          sc.cz += (tz - sc.cz) * (sc.ok ? 0.01 : 1);
          sc.ok = !0;
          const midY = Math.min(n.r.wl - 0.6, Math.max(bed, g(sc.cx, sc.cz)) + 1.2);
          for (let k = 0; k < sc.n; k++) {
            const a = t * sc.sp + (k / sc.n) * Math.PI * 2 + Math.sin(k * 1.7) * 0.4,
              rr = sc.rad + Math.sin(k * 2.3 + t * 0.7) * 1.2;
            V.set(sc.cx + Math.cos(a) * rr, midY + Math.sin(k + t * 1.5) * 0.4, sc.cz + Math.sin(a) * rr);
            const heading = Math.atan2(-Math.cos(a) * sc.sp, -Math.sin(a) * sc.sp);
            Q.setFromAxisAngle(UP, heading);
            M.compose(V, Q, S1);
            sc.m.setMatrixAt(k, M);
          }
          sc.m.instanceMatrix.needsUpdate = !0;
        }
      });
    },
  });
})();
