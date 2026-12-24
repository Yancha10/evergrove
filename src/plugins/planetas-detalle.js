// Plugin: planetas al detalle
// ------------------------------------------------------------------------------
// Da a cada uno de los siete planetas caminables su propio cielo y su propio suelo:
//   Mercurio  cráteres alrededor de la llegada y un Sol enorme.
//   Venus     una bruma dorada espesa, nubes que giran y grietas de lava que brillan.
//   Marte     rocas rojas, el monte Olimpo en el horizonte, remolinos de polvo y un
//             pequeño explorador de ruedas (sin marcas).
//   Júpiter   bandas de nubes que corren en el cielo, la Gran Mancha Roja y óvalos blancos.
//   Saturno   bandas suaves y el hexágono del polo norte justo encima de la llegada.
//   Urano     bruma verdosa (las auroras las pone el plugin «auroras»).
//   Neptuno   bandas azules muy rápidas, la Gran Mancha Oscura, nubes blancas (auroras: plugin «auroras»).
// En todos: un Sol del tamaño que toca según la distancia, la Tierra pequeñita y azul
// en el cielo y un cartel con un dato real.
// Todo se construye la primera vez que se llega a cada planeta y solo se ve allí, fuera
// de los interiores. Coste: entre mil y tres mil triángulos por planeta, sin luces nuevas
// ni sombras; en cada fotograma solo se mueven unos pocos objetos del planeta en que estás.
// No repite las lunas ni los anillos del plugin «sistema-solar».
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `planetas-detalle`,
    setup(E) {
      const T = E.three();
      if (!T?.BufferGeometry || !T.Sprite || !T.Quaternion) return;
      const PL = {
        mercury: { R: 20, sun: 34, glow: 130 },
        venus: { R: 29, sun: 15, glow: 80 },
        mars: { R: 24, sun: 8, glow: 34 },
        jupiter: { R: 44, sun: 4.4, glow: 18 },
        saturn: { R: 40, sun: 3.4, glow: 13 },
        uranus: { R: 34, sun: 2.4, glow: 9 },
        neptune: { R: 33, sun: 2, glow: 7 },
        ceres: { R: 14, sun: 6, glow: 24 },
        pluto: { R: 16, sun: 1.2, glow: 4 },
        brio: { R: 12, sun: 9, glow: 30 },
        ocaso: { R: 9, sun: 16, glow: 60 },
      };
      const FACTS = {
        mercury: [`Mercurio da la vuelta`, `al Sol en solo 88 días.`],
        venus: [`Un día en Venus dura`, `más que su año.`],
        mars: [`El monte Olimpo es más del`, `doble de alto que el Everest.`],
        jupiter: [`Dentro de Júpiter cabrían`, `más de mil Tierras.`],
        saturn: [`Un día en Saturno dura`, `unas diez horas y media.`],
        uranus: [`Urano fue el primer planeta`, `descubierto con telescopio, en 1781.`],
        neptune: [`Desde 1846, Neptuno solo ha`, `dado una vuelta al Sol.`],
        ceres: [`Ceres es tan pequeño que`, `cabría dentro de España.`],
        pluto: [`Plutón tiene un corazón`, `de hielo de mil kilómetros.`],
        brio: [`Circuito de agilidad:`, `aros, cuestas y saltos.`],
        ocaso: [`Cada visita a Ocaso`, `enciende un farolillo.`],
      };
      const UP = new T.Vector3(0, 1, 0);
      const DOUBLE = 2,
        ADD = T.AdditiveBlending ?? 2,
        REPEAT = 1000;

      // ---------- utilidades ----------
      function rng(seed) {
        let a = seed >>> 0;
        return () => {
          a = (a + 0x6d2b79f5) >>> 0;
          let t = a;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }
      // Relieve del suelo de los planetas (el mismo que usa el juego para estos mundos).
      const relief = (x, y, z) =>
        0.41 * Math.sin(x * 6 + y * 2.31) * Math.cos(z * 4) + 0.214 * Math.sin(8 * z + y * 6.4) + 0.19 * Math.cos(9 * x - 5 * z);
      // Punto del suelo en la dirección d (unitaria), levantado «lift» metros.
      const surf = (R, d, lift = 0) => d.clone().multiplyScalar(R + relief(d.x, d.y, d.z) + lift);
      // Marco de la llegada: el juego deja al paseante cerca del polo norte (a unos 4 m en +z),
      // mirando hacia -z.
      function frame(R) {
        const n0 = new T.Vector3(0, R, 4.14).normalize();
        const right = new T.Vector3(1, 0, 0);
        const fwd = new T.Vector3().crossVectors(n0, right).normalize(); // hacia -z
        const at = (a, b) => n0.clone().multiplyScalar(R).addScaledVector(right, a).addScaledVector(fwd, b).normalize();
        return { n0, right, fwd, at };
      }
      function geo(pos, col, idx, normals) {
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pos), 3));
        col && g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(col), col.length / (pos.length / 3)));
        g.setIndex(idx);
        normals && g.computeVertexNormals();
        g.computeBoundingSphere();
        return g;
      }
      const basic = (o) => new T.MeshBasicMaterial({ fog: !1, ...o });
      const skyMat = (o) => basic({ vertexColors: !0, transparent: !0, depthWrite: !1, side: DOUBLE, ...o });
      const col = (c) => new T.Color(c);
      function canvas(w, h) {
        const c = document.createElement(`canvas`);
        c.width = w;
        c.height = h;
        return [c, c.getContext(`2d`)];
      }
      function tex(c, repeat) {
        const t = new T.CanvasTexture(c);
        T.SRGB && (t.colorSpace = T.SRGB);
        repeat && ((t.wrapS = t.wrapT = REPEAT), t.repeat?.set?.(repeat[0], repeat[1]));
        return t;
      }
      let glowTex = null;
      function glow() {
        if (glowTex) return glowTex;
        const [c, g] = canvas(128, 128);
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, `rgba(255,255,255,1)`);
        gr.addColorStop(0.25, `rgba(255,255,255,0.55)`);
        gr.addColorStop(0.6, `rgba(255,255,255,0.12)`);
        gr.addColorStop(1, `rgba(255,255,255,0)`);
        g.fillStyle = gr;
        g.fillRect(0, 0, 128, 128);
        return (glowTex = tex(c));
      }
      function glowSprite(color, size, opacity = 1, order = -4) {
        const s = new T.Sprite(
          new T.SpriteMaterial({ map: glow(), color: col(color), transparent: !0, opacity, depthWrite: !1, blending: ADD, fog: !1 }),
        );
        s.scale.set(size, size, 1);
        s.renderOrder = order;
        return s;
      }
      function label(lines, w, opts = {}) {
        const [c, g] = canvas(512, lines.length > 1 ? 176 : 96);
        if (opts.panel !== !1) {
          g.fillStyle = `rgba(20,24,44,0.78)`;
          g.beginPath?.();
          g.roundRect ? (g.roundRect(4, 4, 504, c.height - 8, 26), g.fill()) : g.fillRect(4, 4, 504, c.height - 8);
          g.strokeStyle = `rgba(255,236,196,0.7)`;
          g.lineWidth = 4;
          g.roundRect ? g.stroke() : g.strokeRect(4, 4, 504, c.height - 8);
        }
        g.fillStyle = opts.color ?? `#fff3dc`;
        g.font = `600 ${opts.size ?? 40}px system-ui, sans-serif`;
        g.textAlign = `center`;
        g.textBaseline = `middle`;
        lines.forEach((t, i) => g.fillText(t, 256, c.height / 2 + (i - (lines.length - 1) / 2) * 56));
        const s = new T.Sprite(new T.SpriteMaterial({ map: tex(c), transparent: !0, depthWrite: !1, fog: opts.fog ?? !0 }));
        s.scale.set(w, (w * c.height) / 512, 1);
        return s;
      }
      // Orienta un objeto para que su eje Y apunte según la normal n, con un giro «yaw».
      const qTmp = new T.Quaternion();
      function standOn(o, n, yaw = 0) {
        o.quaternion.setFromUnitVectors(UP, n);
        yaw && o.quaternion.multiply(qTmp.setFromAxisAngle(UP, yaw));
      }
      // Cubo unidad (el juego no expone BoxGeometry).
      let cubeGeo = null;
      function cube() {
        if (cubeGeo) return cubeGeo;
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
          for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            P.push(...[0, 1, 2].map((i) => n[i] * 0.5 + u[i] * a * 0.5 + v[i] * b * 0.5));
            N.push(...n);
          }
          I.push(k, k + 1, k + 2, k, k + 2, k + 3, k, k + 2, k + 1, k, k + 3, k + 2);
        }
        cubeGeo = new T.BufferGeometry();
        cubeGeo.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
        cubeGeo.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(N), 3));
        cubeGeo.setIndex(I);
        return cubeGeo;
      }
      const lamb = new Map();
      const lambert = (c) => lamb.get(c) ?? (lamb.set(c, new T.MeshLambertMaterial({ color: col(c) })), lamb.get(c));
      function box(parent, c, sx, sy, sz, x, y, z) {
        const m = new T.Mesh(cube(), lambert(c));
        m.scale.set(sx, sy, sz);
        m.position.set(x, y, z);
        parent.add(m);
        return m;
      }

      // ---------- piezas del cielo ----------
      // Cúpula de bruma alrededor de la cámara: color y opacidad por altura.
      function dome(r, stops) {
        const S = 28,
          rows = stops.length,
          p = [],
          c = [],
          ix = [];
        for (let j = 0; j < rows; j++) {
          const [el, color, a] = stops[j],
            ce = Math.cos(el),
            se = Math.sin(el),
            cc = col(color);
          for (let i = 0; i <= S; i++) {
            const t = (i / S) * Math.PI * 2;
            p.push(Math.cos(t) * ce * r, se * r, Math.sin(t) * ce * r);
            c.push(cc.r, cc.g, cc.b, a);
            j && i && ix.push((j - 1) * (S + 1) + i - 1, j * (S + 1) + i - 1, j * (S + 1) + i, (j - 1) * (S + 1) + i - 1, j * (S + 1) + i, (j - 1) * (S + 1) + i);
          }
        }
        const m = new T.Mesh(geo(p, c, ix), skyMat());
        m.renderOrder = -3;
        return m;
      }
      // Techo de nubes plano sobre la cámara, con bordes que se desvanecen.
      // Con «paint» pinta las bandas en una textura que se desliza; sin ella, nubes por vértice.
      function ceiling(size, height, opts) {
        const N = opts.grid ?? 12,
          p = [],
          c = [],
          ix = [],
          r = rng(opts.seed ?? 7),
          base = col(opts.color ?? `#ffffff`),
          uv = [];
        for (let j = 0; j <= N; j++)
          for (let i = 0; i <= N; i++) {
            const u = i / N,
              v = j / N,
              x = (u - 0.5) * size,
              z = (v - 0.5) * size,
              d = Math.hypot(u - 0.5, v - 0.5) * 2,
              fade = Math.max(0, Math.min(1, (1 - d) / 0.45));
            p.push(x, height, z);
            uv.push(u, v);
            const a = (opts.alpha ?? 0.6) * fade * (opts.noise ? 1 - opts.noise + opts.noise * r() : 1);
            c.push(base.r, base.g, base.b, a);
            i && j && ix.push((j - 1) * (N + 1) + i - 1, j * (N + 1) + i - 1, j * (N + 1) + i, (j - 1) * (N + 1) + i - 1, j * (N + 1) + i, (j - 1) * (N + 1) + i);
          }
        const g = geo(p, c, ix);
        g.setAttribute(`uv`, new T.BufferAttribute(new Float32Array(uv), 2));
        const mat = skyMat(opts.map ? { map: opts.map } : {});
        const m = new T.Mesh(g, mat);
        m.renderOrder = opts.order ?? -2;
        return m;
      }
      // Textura de bandas de un gigante gaseoso: franjas horizontales con bordes ondulados.
      function bands(colors, seed, wisps = `rgba(255,255,255,0.35)`) {
        const [c, g] = canvas(256, 512),
          r = rng(seed);
        const k = colors.length,
          h = 512 / k;
        for (let b = 0; b < k; b++) {
          g.fillStyle = colors[b];
          g.beginPath?.();
          g.moveTo?.(0, b * h);
          for (let x = 0; x <= 256; x += 16) g.lineTo?.(x, b * h + Math.sin(x * 0.05 + b) * 5);
          g.lineTo?.(256, (b + 1) * h + 6);
          g.lineTo?.(0, (b + 1) * h + 6);
          g.closePath?.();
          g.fill?.();
        }
        g.strokeStyle = wisps;
        g.lineWidth = 2;
        for (let i = 0; i < 40; i++) {
          const y = r() * 512,
            x = r() * 256,
            len = 30 + r() * 90;
          g.beginPath?.();
          g.moveTo?.(x, y);
          g.bezierCurveTo?.(x + len * 0.3, y - 4, x + len * 0.7, y + 4, x + len, y);
          g.stroke?.();
        }
        return tex(c, [1, 2]);
      }
      // Tormenta ovalada con brazos en espiral; el hijo gira y el padre la aplasta en óvalo.
      function storm(radius, colors, alpha = 0.92, seg = 40) {
        const rings = [0, 0.22, 0.45, 0.7, 0.9, 1.05, 1.3],
          p = [],
          c = [],
          ix = [],
          cs = colors.map(col),
          tmp = new T.Color();
        for (let j = 0; j < rings.length; j++)
          for (let i = 0; i <= seg; i++) {
            const t = (i / seg) * Math.PI * 2,
              rr = rings[j];
            p.push(Math.cos(t) * rr * radius, 0, Math.sin(t) * rr * radius);
            const s = 0.5 + 0.5 * Math.sin(2 * t + rr * 9);
            tmp.copy(cs[0]).lerp(cs[1], Math.min(1, rr * 1.1)).lerp(cs[2], s * 0.45 * Math.min(1, rr * 1.4));
            j === rings.length - 2 && tmp.lerp(cs[2], 0.55);
            const a = j === rings.length - 1 ? 0 : j === rings.length - 2 ? alpha * 0.75 : alpha;
            c.push(tmp.r, tmp.g, tmp.b, a);
            j && i && ix.push((j - 1) * (seg + 1) + i - 1, j * (seg + 1) + i - 1, j * (seg + 1) + i, (j - 1) * (seg + 1) + i - 1, j * (seg + 1) + i, (j - 1) * (seg + 1) + i);
          }
        const spin = new T.Mesh(geo(p, c, ix), skyMat());
        spin.renderOrder = -1;
        const holder = new T.Group();
        holder.add(spin);
        holder.userData.spin = spin;
        return holder;
      }
      // La Tierra: una canica azul con continentes, su halo y su nombre.
      function earth(dir, dist) {
        const grp = new T.Group();
        const sg = new T.SphereGeometry(1.8, 20, 14);
        const pos = sg.attributes.position,
          cc = [],
          blue = col(`#2f6fd6`),
          green = col(`#4f8f3e`),
          sand = col(`#b8a06a`),
          white = col(`#f4f8ff`),
          tmp = new T.Color();
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i) / 1.8,
            y = pos.getY(i) / 1.8,
            z = pos.getZ(i) / 1.8,
            n = Math.sin(x * 5.1 + z * 2.3) * Math.cos(y * 4.2 - x * 1.7) + 0.4 * Math.sin(z * 9 + y * 3);
          tmp.copy(blue);
          n > 0.42 && tmp.copy(n > 0.75 ? sand : green);
          Math.abs(y) > 0.84 && tmp.copy(white);
          Math.sin(x * 13 + y * 7 + z * 5) > 0.86 && tmp.lerp(white, 0.7);
          cc.push(tmp.r, tmp.g, tmp.b);
        }
        sg.setAttribute(`color`, new T.BufferAttribute(new Float32Array(cc), 3));
        const ball = new T.Mesh(sg, basic({ vertexColors: !0 }));
        ball.renderOrder = -4;
        const halo = glowSprite(`#7fb4ff`, 9, 0.8);
        const name = label([`La Tierra`], 7.5, { panel: !1, size: 46, color: `#cfe3ff`, fog: !1 });
        name.position.set(0, -4.2, 0);
        name.renderOrder = -4;
        grp.add(halo, ball, name);
        grp.position.copy(dir).normalize().multiplyScalar(dist);
        grp.userData.ball = ball;
        return grp;
      }
      // Cartel con un dato, sobre un poste plantado en el suelo.
      function sign(R, dir, lines) {
        const grp = new T.Group();
        const n = dir.clone().normalize();
        grp.position.copy(surf(R, n, -0.05));
        standOn(grp, n);
        const post = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 2.1, 8), lambert(`#5b4a3a`));
        post.position.y = 1.05;
        const card = label(lines, 3.6);
        card.position.y = 2.55;
        grp.add(post, card);
        return grp;
      }

      // ---------- planetas ----------
      function crater(R, F, a, b, rc, light, dark, out) {
        const seg = 22,
          rings = [
            [0, 0.05, dark, 1],
            [0.7, 0.07, dark, 1],
            [1, 0.2, light, 1],
            [1.45, 0.04, light, 0],
          ],
          c0 = F.at(a, b),
          tA = new T.Vector3().crossVectors(c0, F.right).normalize(),
          tB = new T.Vector3().crossVectors(c0, tA).normalize(),
          base = out.p.length / 3;
        for (let j = 0; j < rings.length; j++) {
          const [rr, lift, color, alpha] = rings[j],
            cc = col(color);
          for (let i = 0; i <= seg; i++) {
            const t = (i / seg) * Math.PI * 2,
              w = rr * rc * (1 + 0.08 * Math.sin(t * 3 + a));
            const d = c0.clone().multiplyScalar(R).addScaledVector(tA, Math.cos(t) * w).addScaledVector(tB, Math.sin(t) * w).normalize();
            const q = surf(R, d, lift * Math.min(1, rc / 1.4));
            out.p.push(q.x, q.y, q.z);
            out.c.push(cc.r, cc.g, cc.b, alpha);
            j && i && out.ix.push(base + (j - 1) * (seg + 1) + i - 1, base + j * (seg + 1) + i - 1, base + j * (seg + 1) + i, base + (j - 1) * (seg + 1) + i - 1, base + j * (seg + 1) + i, base + (j - 1) * (seg + 1) + i);
          }
        }
      }
      function groundMesh(out, mat) {
        const m = new T.Mesh(geo(out.p, out.c, out.ix, !0), mat);
        return m;
      }
      const decalMat = (o) =>
        new T.MeshLambertMaterial({ vertexColors: !0, transparent: !0, polygonOffset: !0, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o });

      function buildMercury(P, id = `mercury`) {
        const { R } = PL[id],
          F = frame(R),
          r = rng(101),
          out = { p: [], c: [], ix: [] };
        const spots = [[-4, 3, 1.2], [5, 8, 1.8], [-7, 12, 2.4], [2, 16, 1.1], [9, 2, 1.3], [-11, 5, 1.6], [-2, 23, 3.4], [12, 15, 2.6], [-15, 18, 2], [6, -6, 1.4], [-6, -8, 2.2], [16, -2, 1.7], [0, -14, 3]];
        const k = R / PL.mercury.R;
        const [light, dark] = id === `pluto` ? [`#f6ecdf`, `#8a6a58`] : id === `ceres` ? [`#d8d2c8`, `#4c4844`] : [`#c9c2b8`, `#55504c`];
        for (const [a, b, rc] of spots) crater(R, F, (a + r() - 0.5) * k, (b + r() - 0.5) * k, rc * k, light, dark, out);
        // Plutón: su gran corazón de hielo, a la vista desde la llegada
        if (id === `pluto`) for (const [a, b, rc] of [[-2.2, 7, 3.2], [2.2, 7, 3.2], [0, 9.6, 3.4], [0, 11.8, 2]]) crater(R, F, a, b, rc, `#fffaf2`, `#f3e9dc`, out);
        // Ceres: sus manchas brillantes de sal
        if (id === `ceres`) for (const [a, b, rc] of [[1, 6, 0.6], [1.8, 6.4, 0.35]]) crater(R, F, a, b, rc, `#ffffff`, `#fffdf4`, out);
        P.ground.add(groundMesh(out, decalMat()));
      }
      // ---------- planetitas inventados ----------
      const lam = (c) => new T.MeshLambertMaterial({ color: c });
      function plant(P, R, d, obj, turn = 0) {
        obj.position.copy(surf(R, d, -0.05));
        obj.quaternion.setFromUnitVectors(UP, d);
        obj.rotateY(turn);
        P.ground.add(obj);
        return obj;
      }
      const cyl = (r0, r1, h, c, seg = 10) => {
        const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, seg), lam(c));
        m.position.y = h / 2;
        return m;
      };
      function buildBrio(P) {
        const { R } = PL.brio,
          F = frame(R);
        const g = (...objs) => {
          const o = new T.Group();
          objs.length && o.add(...objs);
          return o;
        };
        // Arco de salida con banderines
        {
          const a = g();
          for (const x of [-1.6, 1.6]) {
            const post = cyl(0.09, 0.11, 2.6, `#f6f1e6`);
            post.position.x = x;
            a.add(post);
          }
          const banner = new T.Mesh(new T.PlaneGeometry(3.4, 0.6), lam(`#e8455a`));
          banner.position.y = 2.4;
          a.add(banner);
          const txt = label([`SALIDA`], 2.2, { panel: !1, color: `#fff8ec`, size: 64 });
          txt.position.set(0, 2.4, 0.02);
          a.add(txt);
          for (let i = 0; i < 9; i++) {
            const f = new T.Mesh(new T.CircleGeometry(0.16, 3), new T.MeshBasicMaterial({ color: [`#f6c331`, `#5a8ac0`, `#6aae6a`][i % 3], side: 2 }));
            f.position.set(-1.6 + i * 0.4, 2.05, 0.01);
            f.rotation.z = -Math.PI / 2;
            a.add(f);
          }
          plant(P, R, F.at(0, 2.2), a);
        }
        // Slalom: palos a rayas
        for (let i = 0; i < 6; i++) {
          const pole = g(cyl(0.05, 0.05, 1.1, i % 2 ? `#ffffff` : `#e8455a`, 8));
          plant(P, R, F.at(i % 2 ? 0.35 : -0.35, 4 + i * 0.9), pole);
        }
        // Aros
        for (let i = 0; i < 3; i++) {
          const hoop = new T.Mesh(new T.TorusGeometry(0.5, 0.06, 8, 24), lam([`#f6c331`, `#5a8ac0`, `#6aae6a`][i]));
          hoop.position.y = 0.85;
          const legs = [-0.55, 0.55].map((x) => {
            const l = cyl(0.04, 0.04, 0.9, `#6b4a33`, 6);
            l.position.x = x;
            return l;
          });
          plant(P, R, F.at(-3.2 + i * 0.4, 5 + i * 1.6), g(hoop, ...legs), 0.3);
        }
        // Rampa
        {
          const plank = new T.Mesh(new T.BoxGeometry(0.7, 0.08, 3.2), lam(`#c98f4a`));
          plank.position.set(0, 0.45, 0);
          plank.rotation.x = 0.28;
          const stand = cyl(0.12, 0.14, 0.9, `#6b4a33`, 8);
          stand.position.z = 1.4;
          plant(P, R, F.at(3.4, 6.5), g(plank, stand), -0.4);
        }
        // Túnel de tela
        {
          const tunnel = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 2.4, 16, 1, !0, 0, Math.PI), new T.MeshLambertMaterial({ color: `#5a8ac0`, side: 2 }));
          tunnel.rotation.z = Math.PI / 2;
          tunnel.rotation.y = Math.PI / 2;
          plant(P, R, F.at(1.2, 10.5), g(tunnel), 0.2);
        }
        // Podio de tres escalones y cuenco de agua
        {
          const steps = [
            [0, 0.5, `#f6c331`],
            [-0.7, 0.32, `#c8ccd4`],
            [0.7, 0.2, `#c98f4a`],
          ].map(([x, h, c]) => {
            const b = new T.Mesh(new T.BoxGeometry(0.66, h, 0.6), lam(c));
            b.position.set(x, h / 2, 0);
            return b;
          });
          plant(P, R, F.at(-2.6, 1.6), g(...steps), 0.5);
          const bowl = cyl(0.22, 0.16, 0.12, `#5a8ac0`, 14);
          plant(P, R, F.at(-1.4, 0.6), g(bowl));
        }
        // Esencial: la segunda parte del circuito, un sendero que sube y baja por tres
        // lomas, con vallas para saltar, y un refugio de montaña de madera al lado.
        {
          const HILLS = [
            [0.8, 13.2, 1.5, 0.8],
            [-1.3, 16.4, 1.6, 1.05],
            [1.3, 20.2, 1.5, 0.75],
          ];
          // Altura de la loma sobre el suelo en (a, b): corta la recta que sale del centro
          // del planeta con cada elipsoide, para que sendero y vallas se posen encima.
          const lomas = HILLS.map(([x, y, r, k]) => {
            const u = F.at(x, y);
            return { u, c: surf(R, u, -0.05), r, k };
          });
          const alto = (a, b) => {
            const d = F.at(a, b),
              suelo = surf(R, d, -0.05).length();
            let h = 0;
            for (const { u, c, r, k } of lomas) {
              const du = d.dot(u),
                cu = c.dot(u),
                A = (1 - du * du) / (r * r) + (du * du) / (k * k),
                B = (-2 * du * cu) / (k * k),
                C = (cu * cu) / (k * k) - 1,
                D = B * B - 4 * A * C;
              D > 0 && (h = Math.max(h, (-B + Math.sqrt(D)) / (2 * A) - suelo));
            }
            return h;
          };
          for (const [x, y, r, k] of HILLS) {
            const hill = new T.Mesh(new T.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), lam(`#8fbf62`));
            hill.scale.set(r, k, r);
            plant(P, R, F.at(x, y), g(hill));
            // matas y piedras en las faldas
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * Math.PI * 2 + x;
              const tuft = new T.Mesh(new T.CylinderGeometry(0, 0.12, 0.34, 5), lam(i % 2 ? `#5e9a4a` : `#76b05a`));
              tuft.position.y = 0.15;
              plant(P, R, F.at(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92), g(tuft));
            }
          }
          // El sendero: losetas de tierra que van haciendo eses (no da la vuelta al planeta).
          const paso = (b) => 2.2 * Math.sin((b - 11) * 0.55);
          for (let b = 10.6; b <= 21; b += 0.42) {
            const a = paso(b),
              da = 2.2 * 0.55 * Math.cos((b - 11) * 0.55),
              h = alto(a, b);
            const tile = new T.Mesh(new T.CylinderGeometry(0.42, 0.46, 0.08, 9), lam(Math.round(b * 2.4) % 3 ? `#c9a46a` : `#b8925c`));
            tile.position.y = h + 0.03;
            tile.scale.set(1.25, 1, 0.8);
            plant(P, R, F.at(a, b), g(tile), Math.atan(da));
          }
          // Vallas para saltar, cruzadas sobre el sendero
          for (const b of [12.1, 14.6, 17.3, 20.1]) {
            const a = paso(b),
              h = alto(a, b),
              da = 2.2 * 0.55 * Math.cos((b - 11) * 0.55);
            const v = g();
            for (const x of [-0.55, 0.55]) {
              const post = cyl(0.04, 0.05, 0.62, `#f6f1e6`, 6);
              post.position.set(x, h, 0);
              v.add(post);
            }
            for (const [y, c] of [[0.5, `#e8455a`], [0.3, `#ffffff`]]) {
              const bar = new T.Mesh(new T.BoxGeometry(1.15, 0.06, 0.06), lam(c));
              bar.position.set(0, h + y, 0);
              v.add(bar);
            }
            plant(P, R, F.at(a, b), v, Math.atan(da));
          }
          // Bandera de meta al final del sendero
          {
            const a = paso(21.2);
            const flag = g();
            const mast = cyl(0.04, 0.04, 1.7, `#f6f1e6`, 6);
            const cloth = new T.Mesh(new T.PlaneGeometry(0.7, 0.45), new T.MeshLambertMaterial({ color: `#f6c331`, side: 2 }));
            cloth.position.set(0.36, 1.45, 0);
            flag.add(mast, cloth);
            plant(P, R, F.at(a + 0.8, 21.2), flag);
          }
          // Refugio de montaña: troncos, tejado a dos aguas, chimenea, puerta y ventanas.
          {
            const c = g();
            const W = 2.4,
              D = 2,
              H = 1.5;
            for (let i = 0; i < 6; i++) {
              const y = 0.13 + i * 0.25;
              for (const z of [-D / 2, D / 2]) {
                const log = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, W + 0.3, 8), lam(i % 2 ? `#8a5a36` : `#9b6a40`));
                log.rotation.z = Math.PI / 2;
                log.position.set(0, y, z);
                c.add(log);
              }
              for (const x of [-W / 2, W / 2]) {
                const log = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, D + 0.3, 8), lam(i % 2 ? `#9b6a40` : `#8a5a36`));
                log.rotation.x = Math.PI / 2;
                log.position.set(x, y + 0.12, 0);
                c.add(log);
              }
            }
            const fill = new T.Mesh(new T.BoxGeometry(W - 0.1, H, D - 0.1), lam(`#7a4d2e`));
            fill.position.y = H / 2 + 0.05;
            c.add(fill);
            // hastiales: un prisma triangular (cilindro de tres caras) bajo el tejado a dos aguas
            {
              const prism = new T.Mesh(new T.CylinderGeometry(1, 1, W + 0.04, 3), lam(`#9b6a40`));
              prism.rotation.x = -Math.PI / 2;
              prism.scale.set((D / 2 + 0.05) / 0.866, 1, 0.95 / 1.5);
              const wrap = g(prism);
              wrap.rotation.y = Math.PI / 2;
              wrap.position.y = H + 0.08 + 0.5 * (0.95 / 1.5);
              c.add(wrap);
            }
            const slope = Math.atan2(0.95, D / 2),
              len = Math.hypot(0.95, D / 2) + 0.35;
            for (const sgn of [-1, 1]) {
              const roof = new T.Mesh(new T.BoxGeometry(W + 0.7, 0.1, len), lam(`#5d3b2a`));
              roof.position.set(0, H + 0.08 + 0.95 / 2 + 0.05, (sgn * (D / 2 + 0.05)) / 2);
              roof.rotation.x = sgn * slope;
              c.add(roof);
              const snow = new T.Mesh(new T.BoxGeometry(W + 0.72, 0.04, len * 0.55), lam(`#f4f1ea`));
              snow.position.set(0, H + 0.08 + 0.95 * 0.72 + 0.1, (sgn * (D / 2 + 0.05)) * 0.24);
              snow.rotation.x = sgn * slope;
              c.add(snow);
            }
            const chim = new T.Mesh(new T.BoxGeometry(0.34, 1.1, 0.34), lam(`#8c8780`));
            chim.position.set(W / 2 - 0.45, H + 0.75, -0.45);
            c.add(chim);
            const door = new T.Mesh(new T.PlaneGeometry(0.55, 0.95), lam(`#4a2e1e`));
            door.position.set(0, 0.5, D / 2 + 0.14);
            c.add(door);
            for (const x of [-0.75, 0.75]) {
              const win = new T.Mesh(new T.PlaneGeometry(0.42, 0.36), new T.MeshBasicMaterial({ color: `#ffd98a` }));
              win.position.set(x, 0.95, D / 2 + 0.14);
              c.add(win);
              const shutter = new T.Mesh(new T.PlaneGeometry(0.5, 0.06), lam(`#3d6b4a`));
              shutter.position.set(x, 1.17, D / 2 + 0.15);
              c.add(shutter);
            }
            const sign = label([`REFUGIO`], 1.1, { panel: !0, size: 56 });
            sign.position.set(0, 1.25, D / 2 + 0.16);
            c.add(sign);
            const porch = new T.Mesh(new T.BoxGeometry(1.2, 0.08, 0.34), lam(`#a46137`));
            porch.position.set(-0.75, 0.35, D / 2 + 0.45);
            c.add(porch);
            const warm = new T.PointLight(0xffc070, 1.4, 4);
            warm.position.set(0, 0.9, D / 2 + 0.6);
            c.add(warm);
            plant(P, R, F.at(-5.2, 12.6), c, 0.55);
            // humo de la chimenea
            const puffs = [];
            for (let i = 0; i < 4; i++) {
              const s = new T.Mesh(new T.SphereGeometry(0.16, 8, 6), new T.MeshBasicMaterial({ color: `#e8e4dc`, transparent: !0, opacity: 0.55, depthWrite: !1 }));
              c.add(s);
              puffs.push(s);
            }
            const base = [W / 2 - 0.45, H + 1.35, -0.45];
            P.tick = (dt, t) => {
              for (let i = 0; i < puffs.length; i++) {
                const k = (t * 0.25 + i / puffs.length) % 1;
                puffs[i].position.set(base[0] + Math.sin(k * 5 + i) * 0.12, base[1] + k * 1.6, base[2] + k * 0.25);
                puffs[i].scale.setScalar(0.6 + k * 1.6);
                puffs[i].material.opacity = 0.55 * (1 - k);
              }
            };
          }
        }
      }
      function buildOcaso(P) {
        const { R } = PL.ocaso,
          F = frame(R);
        // Un árbol de farolillos, con el tronco en espiral y un columpio
        {
          const t = new T.Group();
          for (let i = 0; i < 10; i++) {
            const s = new T.Mesh(new T.CylinderGeometry(0.16 - i * 0.008, 0.18 - i * 0.008, 0.36, 8), lam(`#6b4a3a`));
            s.position.set(Math.sin(i * 0.7) * 0.12, 0.18 + i * 0.34, Math.cos(i * 0.7) * 0.12);
            s.rotation.z = Math.sin(i * 0.7) * 0.25;
            t.add(s);
          }
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            const br = new T.Mesh(new T.CylinderGeometry(0.05, 0.07, 1.4, 6), lam(`#6b4a3a`));
            br.position.set(Math.cos(a) * 0.55, 3.3, Math.sin(a) * 0.55);
            br.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
            t.add(br);
            const leaf = new T.Mesh(new T.SphereGeometry(0.7, 12, 9), lam([`#b9d06a`, `#e8a0b0`, `#a0c070`, `#f0c070`][i]));
            leaf.position.set(Math.cos(a) * 1.05, 3.85, Math.sin(a) * 1.05);
            t.add(leaf);
            const lamp = new T.Mesh(new T.SphereGeometry(0.11, 10, 8), new T.MeshBasicMaterial({ color: `#ffd98a` }));
            lamp.position.set(Math.cos(a + 0.4) * 1.2, 3.1, Math.sin(a + 0.4) * 1.2);
            t.add(lamp);
          }
          const light = new T.PointLight(0xffc888, 2.2, 7);
          light.position.y = 3;
          t.add(light);
          // columpio
          for (const x of [-0.35, 0.35]) {
            const rope = cyl(0.015, 0.015, 1.9, `#d8c8a8`, 4);
            rope.position.set(1 + x, 1.15, 0);
            t.add(rope);
          }
          const seat = new T.Mesh(new T.BoxGeometry(0.9, 0.06, 0.3), lam(`#a46137`));
          seat.position.set(1, 1.15, 0);
          t.add(seat);
          plant(P, R, F.at(0.6, 4.2), t, 0.4);
        }
        // Banco mirando al atardecer, catalejo y un pozo
        {
          const bench = new T.Group();
          const top = new T.Mesh(new T.BoxGeometry(1.4, 0.08, 0.4), lam(`#a46137`));
          top.position.y = 0.45;
          const back = new T.Mesh(new T.BoxGeometry(1.4, 0.4, 0.06), lam(`#9c5732`));
          back.position.set(0, 0.7, -0.2);
          bench.add(top, back);
          for (const x of [-0.6, 0.6]) {
            const l = cyl(0.05, 0.05, 0.45, `#5a3a26`, 6);
            l.position.x = x;
            bench.add(l);
          }
          plant(P, R, F.at(-2, 2.6), bench, -0.6);
          // para sentarse (sentarse.js): el banco del ocaso; la postura está hecha para 58 cm de alto y este tiene 49
          (E.asientosPlaneta ??= {}).ocaso = [{ center: bench.position.clone().addScaledVector(bench.position.clone().normalize(), -0.09), rotation: bench.quaternion.clone() }];
          const scope = new T.Group();
          for (const a of [0, 2.1, 4.2]) {
            const leg = cyl(0.025, 0.025, 1.1, `#3a3a3a`, 5);
            leg.rotation.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3);
            scope.add(leg);
          }
          const tube = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 0.9, 12), lam(`#c9a24a`));
          tube.position.set(0, 1.15, 0.1);
          tube.rotation.x = -1.1;
          scope.add(tube);
          plant(P, R, F.at(2.4, 1.8), scope, 0.8);
          const well = new T.Group();
          well.add(cyl(0.45, 0.48, 0.55, `#b8b0a6`, 14));
          const water = new T.Mesh(new T.CircleGeometry(0.4, 16), new T.MeshBasicMaterial({ color: `#7fc0e0` }));
          water.rotation.x = -Math.PI / 2;
          water.position.y = 0.5;
          well.add(water);
          plant(P, R, F.at(-1.6, 6.4), well);
        }
        // Lavanda alrededor
        const rr = rng(77);
        for (let i = 0; i < 46; i++) {
          const a = rr() * 9 - 4.5,
            b = rr() * 12 - 2;
          if (Math.hypot(a - 0.6, b - 4.2) < 1.6 || Math.hypot(a, b) < 1.2) continue;
          const tuft = new T.Group();
          for (let k = 0; k < 4; k++) {
            const stem = new T.Mesh(new T.SphereGeometry(0.06, 6, 5), new T.MeshLambertMaterial({ color: k % 2 ? `#9a7ad0` : `#b89ae0` }));
            stem.scale.set(1, 2.6, 1);
            stem.position.set((rr() - 0.5) * 0.25, 0.22 + rr() * 0.1, (rr() - 0.5) * 0.25);
            tuft.add(stem);
          }
          plant(P, R, F.at(a, b), tuft);
        }
        // Esencial: cielo de atardecer de verdad (oro en el horizonte, rosa y violeta
        // arriba, con las primeras estrellas asomando en lo alto).
        P.sky.add(
          dome(205, [
            [-0.5, `#c46a3e`, 0.98],
            [0, `#ffb25e`, 0.98],
            [0.12, `#ff9a62`, 0.96],
            [0.3, `#f07a86`, 0.92],
            [0.6, `#a35d9a`, 0.86],
            [1.0, `#5b3f86`, 0.8],
            [Math.PI / 2, `#2e2856`, 0.72],
          ]),
        );
        // Nubes finas teñidas de naranja cerca del horizonte
        {
          const rr2 = rng(91);
          for (let i = 0; i < 9; i++) {
            const a = rr2() * Math.PI * 2,
              el = 0.06 + rr2() * 0.16,
              d = 190;
            const cl = new T.Mesh(new T.SphereGeometry(1, 10, 6), basic({ color: col(i % 3 ? `#ffb08a` : `#ff8f7a`), transparent: !0, opacity: 0.55, depthWrite: !1 }));
            cl.scale.set(26 + rr2() * 30, 2.2 + rr2() * 2, 7 + rr2() * 6);
            cl.position.set(Math.cos(a) * Math.cos(el) * d, Math.sin(el) * d, Math.sin(a) * Math.cos(el) * d);
            cl.lookAt(0, cl.position.y, 0);
            cl.renderOrder = -2;
            P.sky.add(cl);
          }
        }
        // Farolillos: cada visita enciende uno en el aire, alrededor del árbol, y una vez al
        // día se puede encender otro a mano. Se guardan en este navegador.
        {
          const KEY = `ocaso-farolillos`,
            MAX = 40;
          const leer = () => ({ visitas: 0, aMano: 0, dia: ``, ultima: 0, ...(E.storage.get(KEY) ?? {}) });
          const d = F.at(0.6, 4.2),
            pos = surf(R, d, 0),
            corro = new T.Group(),
            luces = [];
          plant(P, R, d, corro);
          const papel = [`#ffd98a`, `#ffb27a`, `#ff9aa8`, `#c9b0ff`, `#a8e0d0`];
          function encender(n) {
            n = Math.max(0, Math.min(MAX, n));
            while (luces.length < n) {
              const i = luces.length,
                a = i * 2.39996,
                r = 1.7 + (i % 5) * 0.32;
              const f = new T.Group();
              const cuerpo = new T.Mesh(new T.CylinderGeometry(0.1, 0.08, 0.2, 8), new T.MeshBasicMaterial({ color: papel[i % papel.length] }));
              const tapa = new T.Mesh(new T.CylinderGeometry(0.05, 0.11, 0.05, 8), lam(`#6b4a3a`));
              tapa.position.y = 0.12;
              f.add(cuerpo, tapa);
              f.position.set(Math.cos(a) * r, 2.1 + (i % 7) * 0.4, Math.sin(a) * r);
              f.userData.y = f.position.y;
              corro.add(f);
              luces.push(f);
            }
          }
          const total = () => {
            const o = leer();
            return o.visitas + o.aMano;
          };
          encender(total());
          let visto = -1e9;
          P.tick = (dt, t) => {
            const now = performance.now();
            if (now - visto > 4000) {
              const o = leer();
              if (Date.now() - o.ultima > 6e5) {
                o.visitas++;
                o.ultima = Date.now();
                E.storage.set(KEY, o);
                encender(total());
                E.ui?.notify?.(`Se enciende un farolillo por tu visita.`);
              }
            }
            visto = now;
            if (!E.api?.lv?.calm?.()) luces.forEach((f, i) => (f.position.y = f.userData.y + Math.sin(t * 0.8 + i) * 0.07));
          };
          const hoy = () => new Date().toDateString();
          E.actions.add({
            id: `ocaso-farolillo`,
            radius: 2.2,
            label: `Encender un farolillo`,
            distance: (pl) => (pl?.space === `ocaso` && !pl.inside && leer().dia !== hoy() ? Math.hypot(pl.x - pos.x, pl.y - pos.y, pl.z - pos.z) : 1 / 0),
            run: () => {
              const o = leer();
              o.aMano++;
              o.dia = hoy();
              E.storage.set(KEY, o);
              encender(total());
              E.ui?.notify?.(`Tu farolillo sube despacio y se queda junto al árbol.`);
            },
          });
        }
      }
      function buildVenus(P) {
        const { R } = PL.venus,
          F = frame(R),
          r = rng(202);
        P.sky.add(
          dome(210, [
            [Math.PI / 2, `#f4cf7a`, 0.3],
            [0.9, `#f1c06a`, 0.4],
            [0.35, `#eaa455`, 0.62],
            [0, `#e89a4c`, 0.78],
            [-0.55, `#d9873e`, 0.8],
          ]),
        );
        const c1 = ceiling(460, 36, { color: `#fff0c4`, alpha: 0.55, noise: 0.8, seed: 21, grid: 14 }),
          c2 = ceiling(520, 52, { color: `#f6d58a`, alpha: 0.5, noise: 0.7, seed: 22, grid: 12 });
        P.sky.add(c1, c2);
        // Grietas de lava: una línea viva y un resplandor ancho debajo.
        const core = { p: [], c: [], ix: [] },
          halo = { p: [], c: [], ix: [] },
          hot = col(`#ffd27a`),
          red = col(`#ff5a1a`);
        for (let k = 0; k < 10; k++) {
          let a = (r() - 0.5) * 36,
            b = 3 + r() * 24,
            h = r() * Math.PI * 2;
          if (Math.hypot(a, b) < 3.5) a += 4;
          const pts = [];
          for (let s = 0; s < 12; s++) {
            pts.push(F.at(a, b));
            h += (r() - 0.5) * 1.1;
            a += Math.cos(h) * 0.85;
            b += Math.sin(h) * 0.85;
          }
          ribbon(R, pts, 0.07, 0.05, [hot, hot], [1, 1], core);
          ribbon(R, pts, 0.55, 0.04, [red, red], [0, 0.5], halo);
        }
        const coreMesh = new T.Mesh(geo(core.p, core.c, core.ix), new T.MeshBasicMaterial({ vertexColors: !0, transparent: !0, polygonOffset: !0, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
        const haloMat = new T.MeshBasicMaterial({ vertexColors: !0, transparent: !0, depthWrite: !1, blending: ADD, polygonOffset: !0, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        const haloMesh = new T.Mesh(geo(halo.p, halo.c, halo.ix), haloMat);
        P.ground.add(haloMesh, coreMesh);
        P.tick = (dt, t) => {
          c1.rotation.y += dt * 0.012;
          c2.rotation.y -= dt * 0.007;
          haloMat.opacity = 0.65 + 0.35 * Math.sin(t * 1.3);
        };
      }
      // Cinta sobre el suelo a lo largo de unos puntos; centro y bordes con su color y alfa.
      function ribbon(R, dirs, w, lift, [cCenter, cEdge], [aEdge, aCenter], out) {
        const base = out.p.length / 3;
        for (let i = 0; i < dirs.length; i++) {
          const d = dirs[i],
            nxt = dirs[Math.min(dirs.length - 1, i + 1)],
            prv = dirs[Math.max(0, i - 1)],
            tan = nxt.clone().sub(prv).normalize(),
            side = new T.Vector3().crossVectors(d, tan).normalize(),
            taper = Math.sin((Math.PI * (i + 0.5)) / dirs.length) ** 0.6,
            ww = w * taper;
          for (const [s, cc, a] of [[-1, cEdge, aEdge], [0, cCenter, aCenter], [1, cEdge, aEdge]]) {
            const q = surf(R, d.clone().multiplyScalar(R).addScaledVector(side, s * ww).normalize(), lift);
            out.p.push(q.x, q.y, q.z);
            out.c.push(cc.r, cc.g, cc.b, a);
          }
          if (i) {
            const k = base + (i - 1) * 3,
              m = base + i * 3;
            out.ix.push(k, m, k + 1, k + 1, m, m + 1, k + 1, m + 1, k + 2, k + 2, m + 1, m + 2);
          }
        }
      }
      function buildMars(P, camR) {
        const { R } = PL.mars,
          F = frame(R),
          r = rng(303),
          lowQ = (E.api?.lv?.quality?.() ?? 1) === 0;
        // Rocas rojas: una sola malla repetida.
        const n = lowQ ? 28 : 54;
        const rocks = new T.InstancedMesh(new T.SphereGeometry(1, 6, 3), new T.MeshLambertMaterial({ color: 0xffffff, flatShading: !0 }), n);
        const M = new T.Matrix4(),
          q = new T.Quaternion(),
          s = new T.Vector3(),
          c = new T.Color(),
          keepOut = [[2.4, 4.6], [-4, 7]];
        let placed = 0;
        for (let k = 0; placed < n && k < n * 4; k++) {
          const ang = r() * Math.PI * 2,
            dist = 2.6 + r() ** 0.7 * 32,
            a = Math.cos(ang) * dist,
            b = Math.sin(ang) * dist;
          if (keepOut.some(([x, z]) => Math.hypot(a - x, b - z) < 2.6)) continue;
          const big = r() < 0.12,
            sc = big ? 0.9 + r() * 0.9 : 0.18 + r() * 0.5;
          const d = F.at(a, b);
          s.set(sc * (0.8 + r() * 0.6), sc * (0.45 + r() * 0.4), sc * (0.8 + r() * 0.6));
          q.setFromUnitVectors(UP, d).multiply(qTmp.setFromAxisAngle(UP, r() * 6.3));
          M.compose(surf(R, d, -0.3 * s.y), q, s);
          rocks.setMatrixAt(placed, M);
          rocks.setColorAt?.(placed, c.set(r() < 0.5 ? `#9c4428` : r() < 0.5 ? `#b85a34` : `#7e3a26`));
          placed++;
        }
        rocks.count = placed;
        rocks.instanceMatrix.needsUpdate = !0;
        rocks.instanceColor && (rocks.instanceColor.needsUpdate = !0);
        rocks.computeBoundingSphere?.();
        P.ground.add(rocks);
        // El monte Olimpo: un volcán escudo enorme asomando tras el horizonte.
        const D = 190,
          dip0 = Math.acos(R / camR);
        const prof = [
          [0, 0.9],
          [0.07, 0.9],
          [0.12, 1],
          [0.3, 0.86],
          [0.55, 0.6],
          [0.8, 0.28],
          [1, 0],
        ];
        const baseA = -dip0 - 0.1,
          topA = -dip0 + 0.13,
          baseY = D * Math.tan(baseA),
          H = D * Math.tan(topA) - baseY,
          W = D * Math.tan(0.58);
        const p = [],
          cc = [],
          ix = [],
          S = 36,
          lo = col(`#6a3324`),
          hi = col(`#b4673f`),
          tmp = new T.Color();
        for (let j = 0; j < prof.length; j++)
          for (let i = 0; i <= S; i++) {
            const t = (i / S) * Math.PI * 2,
              rr = prof[j][0] * W * (1 + 0.05 * Math.sin(t * 5)),
              hh = prof[j][1] * H;
            p.push(Math.cos(t) * rr, baseY + hh, -D + Math.sin(t) * rr * 0.6);
            tmp.copy(lo).lerp(hi, prof[j][1]);
            j < 2 && tmp.multiplyScalar(0.8);
            cc.push(tmp.r, tmp.g, tmp.b, 0.9);
            j && i && ix.push((j - 1) * (S + 1) + i - 1, j * (S + 1) + i, j * (S + 1) + i - 1, (j - 1) * (S + 1) + i - 1, (j - 1) * (S + 1) + i, j * (S + 1) + i);
          }
        const olimpo = new T.Mesh(geo(p, cc, ix), skyMat({ side: DOUBLE }));
        olimpo.renderOrder = -3;
        const pivot = new T.Group();
        pivot.rotation.order = `YXZ`;
        pivot.rotation.y = 0.75; // a la izquierda de la llegada
        pivot.add(olimpo);
        P.sky.add(pivot);
        // Remolinos de polvo que vagan cerca de la llegada.
        const devils = [];
        const dg = (() => {
          const rings = [
              [0, 0.22, 0],
              [1.2, 0.5, 0.32],
              [3.2, 0.95, 0.26],
              [5.6, 1.5, 0.12],
              [7.2, 1.9, 0],
            ],
            S2 = 14,
            pp = [],
            c2 = [],
            i2 = [],
            dust = col(`#d9a47c`);
          for (let j = 0; j < rings.length; j++)
            for (let i = 0; i <= S2; i++) {
              const t = (i / S2) * Math.PI * 2 + j * 0.7;
              pp.push(Math.cos(t) * rings[j][1], rings[j][0], Math.sin(t) * rings[j][1]);
              c2.push(dust.r, dust.g, dust.b, rings[j][2] * (0.45 + 0.55 * Math.max(0, Math.sin(3 * t))));
              j && i && i2.push((j - 1) * (S2 + 1) + i - 1, j * (S2 + 1) + i - 1, j * (S2 + 1) + i, (j - 1) * (S2 + 1) + i - 1, j * (S2 + 1) + i, (j - 1) * (S2 + 1) + i);
            }
          return geo(pp, c2, i2);
        })();
        const dm = new T.MeshBasicMaterial({ vertexColors: !0, transparent: !0, depthWrite: !1, side: DOUBLE });
        for (let k = 0; k < 3; k++) {
          const holder = new T.Group(),
            spin = new T.Mesh(dg, dm);
          holder.add(spin);
          holder.scale.setScalar(0.8 + 0.35 * k);
          P.ground.add(holder);
          const d = F.at((k - 1) * 12, 10 + k * 6);
          const heading = new T.Vector3().crossVectors(d, k % 2 ? F.right : F.fwd).normalize();
          devils.push({ holder, spin, d, heading, speed: 1.2 + 0.5 * k, turn: r() * 10 });
        }
        // Un explorador de seis ruedas, quieto, como si estuviera midiendo el suelo.
        const rover = new T.Group(),
          rd = F.at(-4, 7);
        rover.position.copy(surf(R, rd, -0.04));
        standOn(rover, rd, 0.9);
        box(rover, `#d8d2c4`, 1.5, 0.42, 1.05, 0, 0.78, 0);
        box(rover, `#2b3550`, 1.3, 0.05, 0.95, 0, 1.02, 0);
        box(rover, `#8a8478`, 1.7, 0.08, 0.12, 0, 0.55, 0.5);
        box(rover, `#8a8478`, 1.7, 0.08, 0.12, 0, 0.55, -0.5);
        const wheel = new T.CylinderGeometry(0.22, 0.22, 0.18, 12);
        for (const x of [-0.62, 0, 0.62])
          for (const z of [-0.62, 0.62]) {
            const w = new T.Mesh(wheel, lambert(`#34302c`));
            w.rotation.x = Math.PI / 2;
            w.position.set(x, 0.22, z);
            rover.add(w);
          }
        const mast = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 1, 8), lambert(`#cfc9bb`));
        mast.position.set(0.55, 1.5, 0.32);
        rover.add(mast);
        box(rover, `#e7e1d3`, 0.34, 0.18, 0.22, 0.55, 2.05, 0.32);
        box(rover, `#1d2230`, 0.06, 0.07, 0.07, 0.73, 2.06, 0.27);
        box(rover, `#1d2230`, 0.06, 0.07, 0.07, 0.73, 2.06, 0.38);
        const dish = new T.Mesh(new T.CircleGeometry(0.2, 12), new T.MeshLambertMaterial({ color: col(`#e9e4d8`), side: DOUBLE }));
        dish.position.set(-0.45, 1.25, -0.25);
        dish.rotation.set(-0.9, 0.4, 0);
        rover.add(dish);
        P.ground.add(rover);
        const tilt = new T.Vector3();
        P.tick = (dt, t, cam) => {
          // Si el paseante sube (vuela), el horizonte baja: el volcán baja con él.
          const cr = cam ? tilt.copy(cam).length() : camR;
          pivot.rotation.x = -(Math.acos(Math.min(1, R / Math.max(R + 0.1, cr))) - dip0);
          for (const v of devils) {
            v.turn += dt * 0.4;
            const back = v.d.angleTo(F.n0) * R > 26;
            const goal = back ? F.n0.clone().sub(v.d).projectOnPlane(v.d).normalize() : v.heading.clone().applyAxisAngle(v.d, Math.sin(v.turn) * dt * 0.8);
            v.heading.lerp(goal, back ? Math.min(1, dt * 0.8) : 1).projectOnPlane(v.d).normalize();
            v.d.addScaledVector(v.heading, (v.speed * dt) / R).normalize();
            v.holder.position.copy(surf(R, v.d, -0.1));
            standOn(v.holder, v.d);
            v.spin.rotation.y += dt * 5;
          }
        };
      }
      function buildGiant(P, id) {
        const cfg = {
          jupiter: { bands: [`#f4e6cc`, `#d9a670`, `#f6ead4`, `#b8743f`, `#efd9b4`, `#c98a52`, `#f8eedb`, `#a9683e`], alpha: 0.85, speed: 0.005, wisp: `rgba(255,248,232,0.45)` },
          saturn: { bands: [`#f3e3b8`, `#e4c98e`, `#f6ebc9`, `#d9b77a`, `#f1dfae`, `#e8cf98`], alpha: 0.6, speed: 0.003, wisp: `rgba(255,250,230,0.3)` },
          uranus: { bands: [`#c6f1ee`, `#b4e8e6`, `#d2f6f2`, `#aee2e2`], alpha: 0.28, speed: 0.002, wisp: `rgba(255,255,255,0.2)` },
          neptune: { bands: [`#3a63c4`, `#2c4fa8`, `#4a78d6`, `#2a479a`, `#3c6bcc`, `#24418f`], alpha: 0.55, speed: 0.02, wisp: `rgba(235,245,255,0.55)` },
        }[id];
        const ticks = [];
        if (cfg) {
          const t1 = bands(cfg.bands, id.length * 31, cfg.wisp),
            t2 = bands(cfg.bands.slice().reverse(), id.length * 47, cfg.wisp);
          const c1 = ceiling(560, 48, { map: t1, alpha: cfg.alpha, grid: 10 }),
            c2 = ceiling(460, 38, { map: t2, alpha: cfg.alpha * 0.45, grid: 10 });
          c2.rotation.y = 0.12;
          P.sky.add(c1, c2);
          ticks.push((dt) => {
            t1.offset.x += dt * cfg.speed;
            t2.offset.x -= dt * cfg.speed * 1.6;
          });
        }
        const spots = [];
        const addStorm = (radius, colors, x, y, z, squash, rate, alpha) => {
          const s = storm(radius, colors, alpha, radius > 10 ? 40 : 18);
          s.position.set(x, y, z);
          s.scale.set(1, 1, squash);
          P.sky.add(s);
          spots.push([s.userData.spin, rate]);
          return s;
        };
        if (id === `jupiter`) {
          // La Gran Mancha Roja delante y a la izquierda; la Tierra queda a la derecha.
          addStorm(30, [`#8f2e22`, `#c9563a`, `#f0c49a`], -20, 44, -82, 0.55, 0.05, 0.95);
          addStorm(5, [`#ffffff`, `#f3eadb`, `#e4d2b8`], -48, 45, -48, 0.6, 0.12, 0.85);
          addStorm(4, [`#ffffff`, `#f3eadb`, `#e4d2b8`], -58, 45, -18, 0.6, 0.12, 0.85);
          addStorm(4.5, [`#ffffff`, `#f3eadb`, `#e4d2b8`], -55, 45, 14, 0.6, 0.12, 0.85);
        }
        if (id === `neptune`) {
          addStorm(18, [`#0e1a4a`, `#1d2f78`, `#5d7fd8`], -30, 36, -70, 0.6, -0.07, 0.9);
          // nube blanca compañera y el «patinete», una nube que corre más que las demás
          addStorm(5, [`#ffffff`, `#eef4ff`, `#cddcff`], -14, 35, -58, 0.35, 0.3, 0.8);
          const scooter = addStorm(4, [`#ffffff`, `#f0f6ff`, `#d6e2ff`], 0, 37, -30, 0.3, 0.4, 0.75);
          ticks.push((dt) => {
            scooter.position.x += dt * 9;
            scooter.position.x > 160 && (scooter.position.x = -160);
          });
        }
        if (id === `saturn`) {
          // El hexágono del polo norte, encima de la llegada (en el mundo, no en el cielo móvil).
          const R = PL.saturn.R,
            p = [],
            c = [],
            ix = [],
            gold = col(`#d8b56f`),
            dark = col(`#8c7046`),
            mid = col(`#b9965c`);
          const ringR = [[0, dark, 0.55], [26, mid, 0.35], [33, gold, 0.85], [39, gold, 0.85], [44, gold, 0]];
          for (let j = 0; j < ringR.length; j++)
            for (let i = 0; i <= 6; i++) {
              const t = (i / 6) * Math.PI * 2;
              p.push(Math.cos(t) * ringR[j][0], 0, Math.sin(t) * ringR[j][0]);
              c.push(ringR[j][1].r, ringR[j][1].g, ringR[j][1].b, ringR[j][2]);
              j && i && ix.push((j - 1) * 7 + i - 1, j * 7 + i - 1, j * 7 + i, (j - 1) * 7 + i - 1, j * 7 + i, (j - 1) * 7 + i);
            }
          const hex = new T.Mesh(geo(p, c, ix), skyMat());
          hex.renderOrder = -1;
          hex.position.set(0, R + 58, 0);
          const eye = storm(7, [`#5a4528`, `#8c7046`, `#d8b56f`], 0.8, 18);
          eye.position.set(0, R + 57.5, 0);
          P.ground.add(hex, eye);
          spots.push([eye.userData.spin, 0.15]);
          ticks.push((dt) => (hex.rotation.y += dt * 0.01));
        }
        if (id === `uranus` || id === `neptune`) {
          id === `uranus` &&
            P.sky.add(
              dome(210, [
                [Math.PI / 2, `#bdf3ee`, 0.12],
                [0.6, `#a8e8e6`, 0.2],
                [0, `#94dcdc`, 0.42],
                [-0.55, `#86d0d4`, 0.45],
              ]),
            );
          // Las auroras polares las pone el plugin «auroras».
        }
        P.tick = (dt, t) => {
          for (const [s, rate] of spots) s.rotation.y += dt * rate;
          for (const f of ticks) f(dt, t);
        };
      }

      // ---------- montaje y bucle ----------
      const built = {};
      const sunDir = new T.Vector3();
      const up = new T.Vector3();
      const camPos = new T.Vector3();
      function build(id) {
        const cfg = PL[id];
        const P = { ground: new T.Group(), sky: new T.Group(), tick: null };
        P.ground.name = `Detalle de ${id}`;
        P.sky.name = `Cielo de ${id}`;
        const cam = E.api?.lv?.camera?.();
        const camR = Math.max(cfg.R + 2, Math.min(cfg.R + 6, cam ? cam.position.length() : cfg.R + 3.4));
        // Sol: núcleo y corona; se colocan cada fotograma en la dirección de la luz del juego.
        P.sun = glowSprite(`#fff1c8`, cfg.sun, 1);
        P.corona = glowSprite(id === `venus` ? `#ffc46a` : `#ffd98a`, cfg.glow, id === `mercury` ? 0.55 : 0.35);
        P.ground.add(P.sun, P.corona);
        // La Tierra, lejos y alta, a la derecha de la llegada.
        P.sky.add(earth(new T.Vector3(0.55, 0.52, -0.66), 170));
        const F = frame(cfg.R);
        P.ground.add(sign(cfg.R, F.at(2.4, 4.6), FACTS[id]));
        if (id === `mercury` || id === `ceres` || id === `pluto`) buildMercury(P, id);
        else if (id === `brio`) buildBrio(P);
        else if (id === `ocaso`) buildOcaso(P);
        else if (id === `venus`) buildVenus(P);
        else if (id === `mars`) buildMars(P, camR);
        else buildGiant(P, id);
        P.ground.visible = P.sky.visible = !1;
        E.world.add(P.ground);
        E.world.add(P.sky);
        return P;
      }
      let clock = 0;
      E.bus.on(`frame`, ({ dt, env, player }) => {
        const p = player ?? E.player();
        const id = p && !p.inside && Object.hasOwn(PL, p.space) ? p.space : null;
        for (const k in built) {
          const on = k === id;
          built[k].ground.visible !== on && (built[k].ground.visible = built[k].sky.visible = on);
        }
        if (!id) return;
        const P = built[id] ?? (built[id] = build(id));
        const d = Math.min(0.1, Math.max(0, dt ?? 0.016));
        clock += d;
        const cam = E.api?.lv?.camera?.();
        camPos.copy(cam ? cam.position : up.set(p.x, p.y, p.z));
        up.set(p.x, p.y, p.z);
        up.lengthSq() > 1e-6 ? up.normalize() : up.set(0, 1, 0);
        P.sky.position.copy(camPos);
        P.sky.quaternion.setFromUnitVectors(UP, up);
        // Misma dirección del Sol que usa la luz del juego (según la hora y la luz del día).
        const hour = env?.hour ?? 12,
          light = env?.light ?? 1;
        sunDir.set(Math.sin(((hour - 12) * Math.PI) / 12) * 0.66 + 0.77, 0.22 + light * 0.85, -0.34).normalize();
        id === `ocaso` && sunDir.set(0.15, 0.06, -1).normalize(); // en Ocaso el sol siempre está bajo, delante del banco
        P.sun.position.copy(camPos).addScaledVector(sunDir, 235);
        P.corona.position.copy(camPos).addScaledVector(sunDir, 240);
        P.tick?.(d, clock, camPos);
      });
    },
  });
})();
