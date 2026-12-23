// Plugin: fondos bajo el agua
// ------------------------------------------------------------------------------
// Fondos para pasear despacio por debajo del agua (usa el motor de cuevas.js, E.lugares;
// sin él no hace nada). A aldea asolagada está en su propio archivo, fondos-aldea.js.
//   · O bosque somerxido, delante de la Praia das Eiras: un souto de castaños y robles que
//     se quedó bajo el agua, con muros de finca, algas que cuelgan de las ramas, una
//     anguila dormida en un tronco y un claro de arena con mejillones de río.
// La luz viene de arriba: la superficie brilla y ondula, bajan haces de sol que se mecen y
// el fondo tiene cáusticas; todo depende de la hora (de noche, más oscuro y con el
// farolillo del paseante más fuerte). Bancos de peces dan vueltas, cae «nieve» del agua y
// suben burbujas. Sonido: rumor grave que respira, burbujas, piedras y crujidos lejanos.
// Las paredes son la propia niebla del agua; se camina por calles y sendas (rectángulos
// pisables como en las cuevas) y lo de los lados no se pisa.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `fondos-agua`,
    setup(E) {
      const T = E.three(),
        Lg = E.lugares;
      if (!T?.InstancedMesh || !Lg?.add) return;
      const { Geo, rnd, lin, mixc, mulc } = Lg;
      const TAU = Math.PI * 2;
      const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
      const sstep = (a, b, x) => {
        const k = clamp((x - a) / (b - a));
        return k * k * (3 - 2 * k);
      };

      // ---------------------------------------------------------------- piezas comunes
      // distancia a lo pisable (0 dentro), para que el fondo sea llano donde se camina
      function walkDist(rects, x, z) {
        let d = 1e9;
        for (const R of rects) {
          if (R.sala?.sinSuelo) continue; // el puente: debajo sigue el cauce
          const ux = x - R.cx,
            uz = z - R.cz,
            c = Math.cos(R.yaw),
            s = Math.sin(R.yaw),
            a = Math.abs(ux * c - uz * s) - R.hx,
            b = Math.abs(uz * c + ux * s) - R.hz;
          d = Math.min(d, Math.hypot(Math.max(a, 0), Math.max(b, 0)));
        }
        return d;
      }
      // fondo: rejilla con relieve fuera de lo pisable y colores de limo, arena y piedra
      function bottom(ctx, box, height, colorAt) {
        const { geo, rects, q } = ctx,
          S = q === 0 ? 2.6 : q === 1 ? 1.8 : 1.4,
          [x0, z0, x1, z1] = box,
          nx = Math.ceil((x1 - x0) / S),
          nz = Math.ceil((z1 - z0) / S),
          H = [];
        for (let j = 0; j <= nz; j++)
          for (let i = 0; i <= nx; i++) {
            const x = x0 + i * S,
              z = z0 + j * S,
              d = walkDist(rects, x, z);
            H.push([x, height(x, z) * sstep(0.3, 3.2, d) - 0.02, z]);
          }
        const at = (i, j) => H[j * (nx + 1) + i];
        for (let j = 0; j < nz; j++)
          for (let i = 0; i < nx; i++) {
            const a = at(i, j),
              b = at(i + 1, j),
              c = at(i + 1, j + 1),
              d = at(i, j + 1);
            const cx = (a[0] + c[0]) / 2,
              cz = (a[2] + c[2]) / 2,
              cy = (a[1] + b[1] + c[1] + d[1]) / 4;
            geo.quad(a, d, c, b, colorAt(cx, cy, cz));
          }
      }
      // la superficie vista desde abajo: brillante y con ondas
      function surface(ctx, y, box, tint) {
        const { T: TT, U, root } = ctx;
        const m = new TT.ShaderMaterial({
          side: 2,
          uniforms: { uClock: U.uClock, uFog: U.uFog, uFogD: U.uFogD, uTop: { value: new TT.Color(tint) }, uDay: { value: 1 } },
          vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
          fragmentShader: `uniform vec3 uTop,uFog;uniform float uClock,uFogD,uDay;varying vec3 vW;
            float cz(vec2 q){vec2 a=q;float c=0.;for(int i=0;i<3;i++){float t=uClock*(.3+.12*float(i));a=q*(1.+float(i)*.6)+vec2(sin(t+a.y*.9),cos(t*.8+a.x*.7));c+=1./(1.+abs(sin(a.x)+sin(a.y))*6.);}return c/3.;}
            void main(){float p=pow(cz(vW.xz*.22),1.6)*1.8;
              vec3 c=mix(uFog*1.6,uTop,clamp(.25+p,0.,1.))*uDay;
              float d=distance(vW,cameraPosition);float f=1.-exp(-uFogD*.55*d);
              gl_FragColor=vec4(mix(c,uFog,f),1.);
              #include <colorspace_fragment>
            }`,
        });
        m.userData.owned = !0;
        const [x0, z0, x1, z1] = box,
          mesh = new TT.Mesh(new TT.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2), m);
        mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
        mesh.frustumCulled = !1;
        root.add(mesh);
        return m;
      }
      // haces de sol que bajan desde la superficie y se mecen
      function shafts(ctx, list, y, color) {
        const { T: TT, root } = ctx,
          out = [];
        for (const [x, z, r0, r1, tilt, k] of list) {
          const m = new TT.Mesh(new TT.CylinderGeometry(r0, r1, y, 12, 1, !0), ctx.shaft(color, 0.12 * (k ?? 1)));
          m.position.set(x, y / 2, z);
          m.rotation.set(tilt, 0, tilt * 0.6);
          m.userData.base = [tilt, Math.random() * 10, k ?? 1];
          root.add(m);
          out.push(m);
        }
        ctx.ticks.push((t, dt, s) => {
          for (const m of out) {
            const [tilt, ph, k] = m.userData.base,
              w = s.calm ? 0.01 : 0.04;
            m.rotation.x = tilt + Math.sin(t * 0.21 + ph) * w;
            m.rotation.z = tilt * 0.6 + Math.cos(t * 0.17 + ph) * w;
            m.material.uniforms.uPow.value = (0.02 + 0.13 * s.light) * k;
          }
        });
      }
      // cuerda con boya arriba y piedra de ancla abajo
      function rope(ctx, x, z, top) {
        const { geo, lin: L0 } = ctx;
        geo.rock(x, 0, z, 0.45, 0.35, 3, L0(`#5e625a`));
        let prev = [x, 0.3, z];
        for (let i = 1; i <= 10; i++) {
          const t = i / 10,
            nxt = [x + Math.sin(t * 3) * 0.25, 0.3 + t * (top - 0.6), z + Math.cos(t * 2.4) * 0.2 - 0.2];
          geo.tube(prev, nxt, 0.035, 0.035, 4, L0(`#d8c9a0`), L0(`#c8b88f`), 0.15, i > 1 ? [0, 0] : 0);
          prev = nxt;
        }
        geo.rock(prev[0], top - 0.55, prev[2], 0.42, 0.38, 9, L0(`#f2a93b`), 0.6);
      }
      // bancos de peces (una malla con instancias)
      function fish(ctx, shoals) {
        const { T: TT, root, matI } = ctx,
          g = new Geo(),
          W = [1, 1, 1];
        // cuerpo de rombo alargado mirando a +z, con aleta de cola
        const n = [0, 0, 0.5],
          t0 = [0, 0, -0.32],
          up = [0, 0.16, 0.02],
          dn = [0, -0.13, 0.02],
          l = [-0.09, 0, 0.04],
          r = [0.09, 0, 0.04],
          ta = [0, 0.17, -0.55],
          tb = [0, -0.17, -0.55];
        const back = mulc(W, 0.62),
          belly = mulc(W, 1.05);
        g.tri(n, up, l, back);
        g.tri(n, r, up, back);
        g.tri(n, l, dn, belly);
        g.tri(n, dn, r, belly);
        g.tri(t0, l, up, back);
        g.tri(t0, up, r, back);
        g.tri(t0, dn, l, belly);
        g.tri(t0, r, dn, belly);
        g.tri(t0, ta, tb, mulc(W, 0.8), 0, [0, 0.12, 0.12]);
        g.tri(t0, tb, ta, mulc(W, 0.8), 0, [0, 0.12, 0.12]);
        const total = shoals.reduce((a, s) => a + s.n, 0),
          im = new TT.InstancedMesh(g.geometry(), matI, total);
        im.frustumCulled = !1;
        const r0 = rnd(77),
          members = [];
        let k = 0;
        for (const s of shoals) {
          const c = new TT.Color(s.color);
          for (let i = 0; i < s.n; i++, k++) {
            im.setColorAt(k, c.clone().multiplyScalar(0.8 + r0() * 0.4));
            members.push({ s, k, o: [r0() - 0.5, r0() - 0.5, r0() - 0.5], ph: r0() * 10, sc: s.size * (0.8 + r0() * 0.4) });
          }
        }
        root.add(im);
        const m4 = new TT.Matrix4(),
          pos = new TT.Vector3(),
          qt = new TT.Quaternion(),
          sc = new TT.Vector3(),
          Y = new TT.Vector3(0, 1, 0);
        ctx.ticks.push((t, dt, st) => {
          const sp = st.calm ? 0.6 : 1;
          for (const m of members) {
            const s = m.s,
              a = s.ph + t * s.speed * sp + m.o[0] * s.spread * 0.12,
              rad = s.r + m.o[2] * s.spread;
            pos.set(s.x + Math.cos(a) * rad, s.y + m.o[1] * s.spread * 0.6 + Math.sin(t * 0.8 + m.ph) * 0.15, s.z + Math.sin(a) * rad * (s.oval ?? 1));
            // rumbo: la tangente del círculo, con un poco de vaivén
            const dx = -Math.sin(a) * Math.sign(s.speed),
              dz = Math.cos(a) * (s.oval ?? 1) * Math.sign(s.speed);
            qt.setFromAxisAngle(Y, Math.atan2(dx, dz) + Math.sin(t * 5 + m.ph) * 0.12);
            sc.setScalar(m.sc);
            m4.compose(pos, qt, sc);
            im.setMatrixAt(m.k, m4);
          }
          im.instanceMatrix.needsUpdate = !0;
        });
        ctx.extraTris = (ctx.extraTris ?? 0) + total * 10;
      }
      // burbujas que suben desde el paseante y «nieve» del agua alrededor
      function life(ctx, box, top) {
        const { T: TT, root, q } = ctx,
          r = rnd(5),
          [x0, z0, x1, z1] = box,
          snow = [];
        for (let i = 0; i < (q === 0 ? 260 : q === 1 ? 520 : 800); i++) snow.push([x0 + r() * (x1 - x0), top * (0.2 + r() * 0.8), z0 + r() * (z1 - z0), r()]);
        root.add(ctx.points(snow, 4, `#b9d8d0`, 9, top));
        const bub = [];
        for (let i = 0; i < 22; i++) bub.push([(r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25, r()]);
        const b = ctx.points(bub, 3, `#e6fbff`, 12, top - 1);
        const holder = new TT.Group();
        holder.add(b);
        root.add(holder);
        ctx.ticks.push((t, dt, s) => holder.position.set(s.x, s.y + 1.75, s.z));
      }
      // la luz del día de arriba también mueve el ambiente y la superficie
      function daylight(ctx, surf, amb, sky) {
        const { U, T: TT } = ctx,
          A = new TT.Color(amb),
          S = new TT.Color(sky),
          F = U.uFog.value.clone(),
          Fn = F.clone().multiplyScalar(0.28);
        ctx.ticks.push((t, dt, s) => {
          const k = 0.18 + 0.82 * s.light;
          U.uAmb.value.copy(A).multiplyScalar(0.35 + 0.65 * k);
          U.uSky.value.copy(S).multiplyScalar(k);
          U.uFog.value.copy(Fn).lerp(F, clamp(s.light * 1.3));
          ctx.root.parent?.background?.copy?.(U.uFog.value);
          U.uCaus.value = 0.18 * k;
          surf.uniforms.uDay.value = 0.25 + 0.75 * k;
        });
      }
      // salvavidas naranja y blanco colgado de un poste (para encontrar la bajada desde lejos)
      function lifeRing(g, x, y, z, yaw, L0) {
        const c = Math.cos(yaw),
          sn = Math.sin(yaw),
          P = (a, r) => [x + Math.cos(a) * r * c, y + Math.sin(a) * r, z - Math.cos(a) * r * sn];
        for (let i = 0; i < 12; i++) {
          const a0 = (i / 12) * TAU,
            a1 = ((i + 1) / 12) * TAU;
          g.tube(P(a0, 0.32), P(a1, 0.32), 0.07, 0.07, 5, L0(i % 3 === 0 ? `#f4f1ea` : `#f07a2a`));
        }
      }
      // algas: matas de hojas que se mecen
      function weeds(geo, r, x, z, y, n, h, cols) {
        for (let i = 0; i < n; i++) {
          const a = r() * TAU,
            d = r() * 0.35;
          geo.blade(x + Math.cos(a) * d, y, z + Math.sin(a) * d, h * (0.6 + r() * 0.7), 0.06, r() * TAU, 0.2, cols[i % cols.length], cols[(i + 1) % cols.length], 0, 1);
        }
      }

      // La aldea asolagada (plugin fondos-aldea.js) usa estas mismas piezas.
      E.fondos = { surface, shafts, rope, fish, life, daylight, lifeRing, weeds, sstep };

      // ================================================================ O bosque somerxido
      {
        const Pr = [1898.3, 5171.1],
          nW = [0.72, 0.69], // hacia el agua
          EX = Pr[0] - nW[0] * 1.5,
          EZ = Pr[1] - nW[1] * 1.5,
          WL = -398.5,
          TOP = 11;
        const seg = (id, nombre, a, b, hw) => {
          const dx = b[0] - a[0],
            dz = b[1] - a[1],
            L = Math.hypot(dx, dz);
          return { id, nombre, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, rx: L / 2 + 2, rz: 4, h: TOP, pisable: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, hw, Math.atan2(-dz, dx)] };
        };
        const salas = [
          { id: `boia`, nombre: `Junto a la boya`, x: 0, z: 0, rx: 4, rz: 4, h: TOP, pisable: [0, 0, 2.5, 2.5, 0] },
          seg(`camino`, `El camino viejo`, [0, 1.5], [12, 22], 1.5),
          { id: `souto`, nombre: `El souto`, x: 14, z: 26, rx: 7, rz: 7, h: TOP, pisable: [14, 26, 5, 5, 0] },
          seg(`carreiro`, `El sendero de los robles`, [14, 30], [3.6, 49], 1.4),
          { id: `clareira`, nombre: `El claro de arena`, x: 3, z: 53, rx: 7, rz: 7, h: TOP, pisable: [3, 53, 5.5, 5, 0] },
        ];
        Lg.add({
          id: `bosque`,
          nombre: `O bosque somerxido`,
          abierto: !0,
          origen: { x: -2400, y: 1200, z: -2400 },
          salas,
          tuneles: [],
          luces: [],
          ambiente: { niebla: `#2d4f3c`, densidad: 0.06, ambiente: `#30462f`, cielo: `#6d8f5a`, farol: [0.75, 0.75, 0.6, 4], luzPaseante: `#e4ecd0`, fuerzaPaseante: 1.2, relleno: `#4d6f52` },
          sinVolar: `Bajo el agua no se vuela: se camina despacio por el fondo.`,
          sonido: { rumor: [260, 0.1], respira: !0, eco: 0.3, burbujas: !0, crujidos: !0 },
          entrada: {
            x: EX,
            z: EZ,
            radio: 5,
            puesto: [Pr[0] - nW[0] * 4.5, Pr[1] - nW[1] * 4.5],
            etiqueta: `Bucear hacia el bosque somerxido`,
            dibujar(g, k) {
              const { ground, lin: L0 } = k,
                y = ground(EX, EZ);
              g.tube([EX, y - 0.3, EZ], [EX, y + 1.9, EZ], 0.11, 0.1, 6, L0(`#6b5038`));
              lifeRing(g, EX - nW[0] * 0.14, y + 1.35, EZ - nW[1] * 0.14, Math.atan2(-nW[1], nW[0]), L0);
              const bx = Pr[0] + nW[0] * 12,
                bz = Pr[1] + nW[1] * 12;
              g.rock(bx, WL - 0.25, bz, 0.55, 0.55, 4, L0(`#f2a93b`));
              g.tube([bx, WL + 0.3, bz], [bx, WL + 1.2, bz], 0.04, 0.03, 4, L0(`#f2a93b`));
              g.tube([bx, WL + 0.1, bz], [EX, y + 1.1, EZ], 0.025, 0.025, 3, L0(`#c9b68a`));
              const sx = EX - nW[1] * 1.6,
                sz = EZ + nW[0] * 1.6,
                sy = ground(sx, sz);
              g.tube([sx, sy - 0.2, sz], [sx, sy + 1.1, sz], 0.06, 0.05, 6, L0(`#5d3d24`));
              const lb = k.label(`O bosque somerxido`, `Bajo el agua · a pie`, 1.25);
              lb.position.set(sx, sy + 1.3, sz);
              lb.rotation.y = Math.atan2(-nW[0], -nW[1]);
              k.group.add(lb);
            },
          },
          llegada: { rect: `boia`, at: [0, -1], cara: 0.5 },
          salida: { x: -2.6, z: 0, radio: 2.3, etiqueta: `Volver a la superficie` },
          bienvenida: `Bajo la Praia das Eiras quedó un souto cuando subió el agua. Sigue el camino viejo entre los muros.`,
          vuelta: `De nuevo en el bosque somerxido.`,
          despedida: `Vuelves a la superficie, en la Praia das Eiras.`,
          acciones: [
            {
              id: `castano`,
              x: 18.6,
              z: 29.4,
              radio: 2.2,
              etiqueta: `Tocar el castaño viejo`,
              hacer(ctx, { lv, say: s, snd: S }) {
                lv?.gesture?.(`flower`);
                S.thump({ f: 160, q: 7, dur: 1.1, vol: 0.04 });
                s(`Un castaño de más de trescientos años. Ya era viejo cuando llegó el agua.`);
              },
            },
            {
              id: `roca`,
              x: 8.1,
              z: 55.8,
              radio: 2.2,
              etiqueta: `Sentarse a mirar la anguila`,
              hacer(ctx, { lv, say: s }) {
                lv?.gesture?.(`sit`);
                s(`La anguila duerme en el tronco. Las anguilas suben ríos enteros desde el mar.`);
              },
            },
          ],
          construir(ctx) {
            const { geo, lin: L0, q } = ctx,
              r = rnd(53),
              bark = [`#8d8a7e`, `#7b786d`, `#9c998b`, `#6e6b62`].map(L0),
              alga = [`#5a8a3c`, `#6a9a44`, `#4b7a34`, `#7aa850`].map(L0),
              stone = [`#77796c`, `#6a6d62`, `#85877a`].map(L0);
            const BOX = [-26, -16, 40, 76];
            const height = (x, z) => 0.5 * Math.sin(x * 0.27 + z * 0.13) + 0.35 * Math.sin(z * 0.41 - x * 0.19) + 0.3 + 0.03 * Math.max(0, x - 22) ** 1.5;
            bottom(ctx, BOX, height, (x, y, z) => {
              const sand = sstep(9, 3, Math.hypot(x - 3, z - 53)),
                k = 0.5 + 0.5 * Math.sin(x * 0.6 + z * 0.35) * Math.sin(z * 0.45 - x * 0.25);
              return mixc(mixc(L0(`#5f6a48`), L0(`#717a52`), k), mixc(L0(`#b5a77c`), L0(`#c4b78c`), k), sand);
            });
            const gy = (x, z) => height(x, z) * sstep(0.3, 3.2, walkDist(ctx.rects, x, z));
            // árbol muerto: tronco gris plateado con ramas que se abren, y algas colgando
            const tree = (x, z, h, rad, seed) => {
              const rr = rnd(seed),
                y0 = gy(x, z) - 0.2,
                lean = [(rr() - 0.5) * 0.6, (rr() - 0.5) * 0.6];
              const top = [x + lean[0], y0 + h * 0.6, z + lean[1]];
              geo.tube([x, y0, z], top, rad, rad * 0.7, 7, bark[0], bark[1]);
              // raíces
              for (let i = 0; i < 4; i++) {
                const a = (i / 4) * TAU + rr();
                let k = rad * 2.4;
                while (k > rad && !ctx.free(x + Math.cos(a) * k, z + Math.sin(a) * k, 0.3)) k *= 0.8;
                geo.tube([x, y0 + 0.4, z], [x + Math.cos(a) * k, y0 - 0.1, z + Math.sin(a) * k], rad * 0.35, rad * 0.15, 5, bark[2]);
              }
              const branch = (p, dir, len, rr0, depth) => {
                const e = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
                geo.tube(p, e, rr0, rr0 * 0.6, 5, bark[depth % 4], bark[(depth + 1) % 4]);
                // algas que cuelgan
                if (depth >= 1 && rr() < 0.7)
                  for (let k = 0; k < 2; k++) {
                    const t = 0.3 + rr() * 0.6,
                      hx = p[0] + (e[0] - p[0]) * t,
                      hy = p[1] + (e[1] - p[1]) * t,
                      hz = p[2] + (e[2] - p[2]) * t;
                    geo.blade(hx, hy, hz, -(0.6 + rr() * 1.2), 0.05, rr() * TAU, 0.1, alga[k % 4], alga[(k + 2) % 4], 0, 1);
                  }
                if (depth < 2)
                  for (let k = 0; k < 2 + (depth === 0 ? 1 : 0); k++) {
                    const a = rr() * TAU,
                      nd = [dir[0] * 0.5 + Math.cos(a) * 0.6, 0.45 + rr() * 0.35, dir[2] * 0.5 + Math.sin(a) * 0.6],
                      l = Math.hypot(...nd);
                    branch(e, nd.map((v) => v / l), len * (0.55 + rr() * 0.2), rr0 * 0.6, depth + 1);
                  }
              };
              for (let k = 0; k < 3; k++) {
                const a = (k / 3) * TAU + rr(),
                  d = [Math.cos(a) * 0.6, 0.75, Math.sin(a) * 0.6],
                  l = Math.hypot(...d);
                branch(top, d.map((v) => v / l), h * 0.3, rad * 0.55, 0);
              }
              // tronco roto en algunos
              rr() < 0.3 && geo.cone(top[0], top[1], top[2], top[1] + 0.6, rad * 0.7, 6, bark[3], bark[2]);
            };
            // castaños grandes alrededor del souto y robles a los lados de los caminos
            const S = salas[2];
            for (let i = 0; i < 9; i++) {
              const a = (i / 9) * TAU + r() * 0.3,
                d = 6.6 + r() * 1.5,
                x = S.x + Math.cos(a) * d,
                z = S.z + Math.sin(a) * d;
              if (!ctx.free(x, z, 1)) continue;
              tree(x, z, 7 + r() * 3, 0.5 + r() * 0.35, i * 7 + 1);
            }
            // el castaño viejo, enorme y hueco
            tree(20.2, 31.2, 9, 1.1, 501);
            geo.disk(20.2 - 0.6, 0.6, 31.2 - 0.7, 0.4, 0.5, 8, L0(`#2a261f`), L0(`#2a261f`));
            for (let i = 0; i < (q ? 46 : 26); i++) {
              const x = BOX[0] + r() * (BOX[2] - BOX[0]),
                z = BOX[1] + r() * (BOX[3] - BOX[1]);
              if (!ctx.free(x, z, 1.4) || Math.hypot(x - S.x, z - S.z) < 9) continue;
              tree(x, z, 4.5 + r() * 3, 0.25 + r() * 0.25, i * 11 + 50);
            }
            // muros de finca a los lados del camino viejo, con huecos
            const wallAlong = (a, b, off, seed) => {
              const rr = rnd(seed),
                dx = b[0] - a[0],
                dz = b[1] - a[1],
                L = Math.hypot(dx, dz),
                nx = -dz / L,
                nz = dx / L,
                n = Math.round(L / 0.7),
                yaw = Math.atan2(-dz, dx);
              for (let i = 0; i < n; i++) {
                if (rr() < 0.1) continue;
                const t = (i + 0.5) / n,
                  x = a[0] + dx * t + nx * off,
                  z = a[1] + dz * t + nz * off;
                geo.box(x, gy(x, z) + 0.32, z, 0.37, 0.32 + rr() * 0.22, 0.24, yaw + (rr() - 0.5) * 0.1, stone[i % 3]);
                rr() < 0.25 && weeds(geo, rr, x, z, gy(x, z) + 0.5, 3, 0.5, alga);
              }
            };
            wallAlong([1.5, 5], [10.4, 20.3], 2.3, 3);
            wallAlong([1.5, 5], [10.4, 20.3], -2.3, 4);
            wallAlong([12.6, 33.5], [4.4, 47.5], 2.2, 5);
            // el claro: arena, mejillones de río, un carro viejo y el tronco de la anguila
            const C = salas[4];
            for (let i = 0; i < (q ? 60 : 30); i++) {
              const a = r() * TAU,
                d = Math.sqrt(r()) * 7,
                x = C.x + Math.cos(a) * d,
                z = C.z + Math.sin(a) * d;
              geo.rock(x, gy(x, z) + 0.02, z, 0.08, 0.04, i, L0(r() < 0.5 ? `#2e3135` : `#3a3a40`));
            }
            {
              // carro de bois medio enterrado
              const x = -3.8,
                z = 55.5;
              geo.box(x, 0.35, z, 0.9, 0.06, 1.6, 0.4, L0(`#5b4632`));
              geo.tube([x + 0.3, 0.3, z - 1.5], [x + 1.2, 0.15, z - 3.6], 0.07, 0.06, 5, L0(`#5b4632`));
              for (const sd of [-1, 1]) {
                const cx = x + Math.cos(0.4) * sd * 1.05,
                  cz = z - Math.sin(0.4) * sd * 1.05;
                for (let i = 0; i < 10; i++) {
                  const a0 = (i / 10) * TAU,
                    a1 = ((i + 1) / 10) * TAU,
                    p = (a) => [cx, 0.35 + Math.sin(a) * 0.55, cz + Math.cos(a) * 0.55];
                  geo.tube(p(a0), p(a1), 0.05, 0.05, 4, L0(`#4c3a29`));
                }
              }
              // el tronco caído con la anguila dormida
              const lx = 11.3,
                lz = 57;
              geo.tube([lx - 2.4, 0.3, lz - 0.6], [lx + 2.4, 0.4, lz + 0.8], 0.42, 0.36, 8, bark[1], bark[3]);
              let prev = null;
              for (let i = 0; i <= 12; i++) {
                const t = i / 12,
                  p = [lx - 1.6 + t * 2.6, 0.86 + Math.sin(t * 9) * 0.04, lz - 0.35 + t * 0.75 + Math.sin(t * 7) * 0.18];
                prev && geo.tube(prev, p, 0.07 - t * 0.02, 0.07 - t * 0.025, 5, L0(`#4e4a2c`), L0(`#5c5734`), 0, [0, 0]);
                prev = p;
              }
              // matas de algas y una roca para sentarse
              geo.rock(9.5, gy(9.5, 55.4), 55.4, 0.6, 0.5, 9, stone[2]);
            }
            for (let i = 0; i < (q ? 80 : 40); i++) {
              const x = BOX[0] + r() * (BOX[2] - BOX[0]),
                z = BOX[1] + r() * (BOX[3] - BOX[1]);
              if (!ctx.free(x, z, 0.9)) continue;
              weeds(geo, r, x, z, gy(x, z), 4 + ((r() * 4) | 0), 0.6 + r(), alga);
            }
            rope(ctx, -2.9, 0, TOP);
            const surf = surface(ctx, TOP, [-60, -50, 70, 110], `#e5f2c4`);
            daylight(ctx, surf, `#30462f`, `#6d8f5a`);
            shafts(
              ctx,
              [
                [1, 5, 1.4, 2.5, 0.1],
                [7, 14, 1.6, 2.8, -0.08, 1.2],
                [14, 26, 2.2, 3.6, 0.05, 1.4],
                [9, 40, 1.4, 2.4, 0.12],
                [3, 53, 2, 3.2, -0.05, 1.3],
              ],
              TOP,
              `#f2ffd6`,
            );
            fish(ctx, [
              { x: 8, y: 2.6, z: 14, r: 6, spread: 1.8, speed: 0.22, n: q ? 22 : 12, color: `#c7cbb0`, size: 0.45, ph: 1, oval: 1.6 },
              { x: 14, y: 4.5, z: 26, r: 4, spread: 1.4, speed: -0.17, n: q ? 12 : 7, color: `#b5a476`, size: 0.7, ph: 3 },
              { x: 3, y: 1.8, z: 53, r: 3.5, spread: 1.2, speed: 0.3, n: q ? 16 : 9, color: `#d8dccb`, size: 0.4, ph: 5 },
            ]);
            life(ctx, [-16, -8, 30, 66], TOP);
          },
        });
      }
    },
  });
})();
