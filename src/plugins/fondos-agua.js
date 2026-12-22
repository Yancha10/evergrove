// Plugin: fondos bajo el agua
// ------------------------------------------------------------------------------
// Dos fondos para pasear despacio por debajo del agua (usa el motor de cuevas.js,
// E.lugares; sin él no hace nada):
//   · A aldea asolagada, en el fondo del encoro de Belesar: se baja por una cuerda desde la
//     presa a una aldea inventada que quedó bajo el agua al llenarse el embalse. La calle
//     con sus casas sin tejado, la plaza con el cruceiro y el lavadero, el atrio y la iglesia
//     con su campanario, y el puente viejo sobre el cauce del río de antes. A veces se oye,
//     muy lejos, una campana.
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

      // ================================================================ A aldea asolagada
      {
        const D = globalThis.__LV_RS,
          RES = D?.res ?? -210,
          // en el escalón de la coronación, a unos pasos de donde se llega con «Embalse de Belesar»
          EX = 5643,
          EZ = 1043.5,
          TOP = 15;
        const salas = [
          { id: `cuerda`, nombre: `Al pie de la cuerda`, x: 0, z: 0, rx: 4, rz: 4, h: TOP, pisable: [0, 0, 2.5, 2.5, 0] },
          { id: `rua`, nombre: `Rúa da Fonte`, x: 0, z: 21, rx: 3, rz: 21, h: TOP, pisable: [0, 21, 1.7, 20.5, 0] },
          { id: `praza`, nombre: `La plaza`, x: 0, z: 46.5, rx: 8, rz: 8, h: TOP, pisable: [0, 46.5, 5.5, 5.5, 0] },
          { id: `adro`, nombre: `El atrio`, x: 0, z: 56, rx: 3, rz: 6, h: TOP, pisable: [0, 56, 1.55, 5.6, 0] },
          { id: `igrexa`, nombre: `La iglesia`, x: 0, z: 68, rx: 4, rz: 8, h: TOP, pisable: [0, 68, 2.6, 6.7, 0] },
          { id: `ponte`, nombre: `El puente viejo`, x: 20, z: 46.5, rx: 16, rz: 3, h: TOP, pisable: [20, 46.5, 15, 1.25, 0], sinSuelo: !0 },
        ];
        Lg.add({
          id: `aldea`,
          nombre: `A aldea asolagada`,
          abierto: !0,
          origen: { x: -2400, y: 1200, z: -1800 },
          salas,
          tuneles: [],
          luces: [],
          ambiente: { niebla: `#1d4a52`, densidad: 0.05, ambiente: `#2b4a4c`, cielo: `#4f8d8c`, farol: [0.7, 0.75, 0.7, 4], luzPaseante: `#cfe9e4`, fuerzaPaseante: 1.2, relleno: `#3d6f7a` },
          sinVolar: `Bajo el agua no se vuela: se camina despacio por el fondo.`,
          pasadizo: null,
          sonido: { rumor: [300, 0.11], respira: !0, eco: 0.35, burbujas: !0, piedras: !0, campana: [28, 55, 0.014] },
          entrada: {
            x: EX,
            z: EZ,
            radio: 5.5,
            puesto: [5644, 1046],
            etiqueta: `Bajar a la aldea asolagada`,
            dibujar(g, k) {
              const { ground, lin: L0 } = k;
              // poste con argolla, cartel y una boya amarilla en el agua delante de la presa
              const y = ground(EX, EZ);
              g.tube([EX, y - 0.2, EZ], [EX, y + 1.1, EZ], 0.09, 0.08, 6, L0(`#6a6e70`));
              g.tube([EX, y + 1.05, EZ], [EX + 0.2, y + 1.05, EZ - 0.1], 0.03, 0.03, 4, L0(`#c9b68a`));
              g.tube([EX, y + 1.1, EZ], [EX, y + 1.9, EZ], 0.07, 0.06, 6, L0(`#6a6e70`));
              lifeRing(g, EX, y + 1.45, EZ + 0.12, 0, L0);
              let bx = EX,
                bz = EZ;
              for (let d = 4; d < 80; d += 2)
                if (k.wet?.(EX, EZ - d) || ground(EX, EZ - d) < RES - 0.4) {
                  bz = EZ - d - 7;
                  break;
                }
              g.rock(bx, RES - 0.25, bz, 0.55, 0.55, 4, L0(`#f2a93b`));
              g.tube([bx, RES + 0.3, bz], [bx, RES + 1.2, bz], 0.04, 0.03, 4, L0(`#f2a93b`));
              // la cuerda de la boya hasta el poste
              g.tube([bx, RES + 0.1, bz], [EX + 0.2, y + 1.05, EZ - 0.1], 0.025, 0.025, 3, L0(`#c9b68a`));
              const sx = EX + 3.2,
                sz = EZ + 2.4,
                sy = ground(sx, sz);
              const lb = k.label(`A aldea asolagada`, `Bajo el agua · a pie`, 1.25);
              lb.position.set(sx, sy + 1.3, sz);
              g.tube([sx, sy - 0.2, sz], [sx, sy + 1.1, sz], 0.06, 0.05, 6, L0(`#5d3d24`));
              k.group.add(lb);
            },
          },
          llegada: { rect: `cuerda`, at: [0, -1], cara: 0 },
          salida: { x: 2.4, z: 0, radio: 2.3, etiqueta: `Subir a la superficie` },
          bienvenida: `Bajas por la cuerda al fondo del encoro. Aquí había una aldea antes de que llegara el agua. Camina despacio por su calle.`,
          vuelta: `De nuevo en la aldea asolagada.`,
          despedida: `Subes por la cuerda y sales a la presa.`,
          acciones: [
            {
              id: `campana`,
              x: 0,
              z: 73.6,
              radio: 2.4,
              etiqueta: `Escuchar la campana`,
              hacer(ctx, { snd: S, say: s }) {
                S.bell(0.035, 180);
                s(`Dicen que en las noches tranquilas la campana todavía suena bajo el agua.`);
              },
            },
            {
              id: `cauce`,
              x: 34,
              z: 46.5,
              radio: 2.2,
              etiqueta: `Mirar el cauce viejo`,
              hacer(ctx, { say: s }) {
                s(`Por aquí abajo corría el río antes de la presa. El puente lo cruzaba de orilla a orilla.`);
              },
            },
            {
              id: `fonte`,
              x: 4.6,
              z: 49.5,
              radio: 2,
              etiqueta: `Sentarse junto al lavadero`,
              hacer(ctx, { lv }) {
                lv?.gesture?.(`sit`);
              },
            },
          ],
          construir(ctx) {
            const { geo, lin: L0, q } = ctx,
              r = rnd(31),
              gran = [`#7d8277`, `#6f746b`, `#8a8f83`, `#646a63`, `#777c70`].map(L0),
              limo = [`#5f7a5a`, `#6b8560`, `#53704f`].map(L0),
              alga = [`#4f7a3e`, `#5d8c44`, `#3f6a38`, `#6c9a4a`].map(L0),
              wood = L0(`#4b3b2c`);
            const BOX = [-30, -14, 52, 92];
            // el fondo: limo y arena, el cauce viejo bajo el puente y cuestas hacia los lados
            const height = (x, z) => {
              const cauce = -6 * sstep(12, 0, Math.abs(x - 20)) * sstep(-8, 4, z) * sstep(100, 70, z);
              // limo casi llano en la aldea y cuesta arriba hacia el oeste
              const lados = 0.25 * Math.sin(x * 0.21 + z * 0.11) + 0.18 * Math.sin(z * 0.37 - x * 0.13) + (x < -14 ? (-x - 14) * 0.35 : 0) + (z < -6 ? (-z - 6) * 0.3 : 0);
              return cauce + lados * sstep(3, 8, Math.abs(x - 20)) + 0.12;
            };
            bottom(ctx, BOX, height, (x, y, z) => {
              const k = 0.5 + 0.5 * Math.sin(x * 0.7 + z * 0.4) * Math.sin(z * 0.5 - x * 0.3);
              return y < -2 ? mixc(L0(`#4b5a4e`), L0(`#5d6b5c`), k) : mixc(L0(`#6d7a63`), L0(`#7f8a70`), k);
            });
            // cantos rodados en el cauce
            for (let i = 0; i < 40; i++) {
              const x = 12 + r() * 16,
                z = 20 + r() * 56;
              if (Math.abs(z - 46.5) < 2) continue;
              geo.rock(x, height(x, z) - 0.1, z, 0.3 + r() * 0.6, 0.25, i + 7, gran[i % 5]);
            }
            // empedrado de la calle y de la plaza
            for (let i = 0; i < (q ? 160 : 80); i++) {
              const x = (r() - 0.5) * 3.2,
                z = 1 + r() * 40;
              geo.disk(x, 0.012, z, 0.22, 0.18, 5, gran[i % 5], gran[(i + 2) % 5], 0.3, i);
            }
            // casa en ruinas: muros de granito por columnas de distinta altura, puerta a la calle,
            // ventanas, vigas caídas y lajas de pizarra por el suelo
            const house = (cx, cz, w, d, yaw, hh, seed) => {
              const rr = rnd(seed),
                c = Math.cos(yaw),
                s = Math.sin(yaw),
                P = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
              const walls = [
                [-w / 2, -d / 2, w / 2, -d / 2, !0], // la fachada (con la puerta) mira a -z propio
                [w / 2, -d / 2, w / 2, d / 2],
                [w / 2, d / 2, -w / 2, d / 2],
                [-w / 2, d / 2, -w / 2, -d / 2],
              ];
              for (const [ax, az, bx, bz, front] of walls) {
                const L = Math.hypot(bx - ax, bz - az),
                  n = Math.max(2, Math.round(L / 0.55)),
                  wy = Math.atan2(-(bz - az), bx - ax),
                  gable = !front && Math.abs(ax - bx) < 0.01;
                for (let i = 0; i < n; i++) {
                  const t = (i + 0.5) / n,
                    lx = ax + (bx - ax) * t,
                    lz = az + (bz - az) * t,
                    along = (t - 0.5) * L;
                  // muro que se va desmoronando poco a poco (alturas que cambian suave), con algún hueco
                  let h = hh * clamp(0.66 + 0.24 * Math.sin(along * 0.8 + seed) + 0.12 * Math.sin(along * 2.3 + seed * 1.7), 0.25, 1);
                  rr() < 0.1 && (h *= 0.45);
                  gable && (h = Math.max(h, hh * (1.35 - Math.abs(t - 0.5) * 1.3) * (rr() < 0.7 ? 1 : 0.5)));
                  // puerta y ventanas
                  const door = front && Math.abs(along) < 0.6,
                    win = !door && Math.abs(along) > 1.2 && Math.abs(along) < 2 && rr() < 0.8;
                  const [wx, wz] = P(lx, lz),
                    col = gran[Math.floor(rr() * 5)];
                  if (door) {
                    geo.box(wx, 2.25 + 0.15, wz, L / n / 2 + 0.01, 0.15, 0.24, wy + yaw, gran[1]);
                    continue;
                  }
                  if (win && h > 1.9) {
                    geo.box(wx, 0.55, wz, L / n / 2 + 0.01, 0.55, 0.22, wy + yaw, col);
                    geo.box(wx, (h + 1.75) / 2, wz, L / n / 2 + 0.01, (h - 1.75) / 2, 0.22, wy + yaw, col);
                  } else geo.box(wx, h / 2, wz, L / n / 2 + 0.01, h / 2, 0.22 + rr() * 0.04, wy + yaw, col);
                  // limo en lo alto del muro
                  rr() < 0.4 && geo.box(wx, h + 0.04, wz, L / n / 2, 0.05, 0.25, wy + yaw, limo[i % 3]);
                }
              }
              // jambas de la puerta
              for (const sx of [-0.62, 0.62]) {
                const [x, z] = P(sx, -d / 2);
                geo.box(x, 1.2, z, 0.12, 1.2, 0.26, yaw, gran[3]);
              }
              // vigas del tejado caídas dentro
              for (let i = 0; i < 3; i++) {
                const [x0, z0] = P(-w / 2 + 0.6 + rr() * 0.8, -d / 2 + 0.8 + i * 1.3),
                  [x1, z1] = P(w / 2 - 0.4 - rr() * 0.8, -d / 2 + 0.6 + i * 1.4 + rr());
                geo.tube([x0, 0.15 + rr() * 0.5, z0], [x1, 1 + rr() * 1.4, z1], 0.09, 0.08, 5, wood);
              }
              for (let i = 0; i < 7; i++) {
                const [x, z] = P((rr() - 0.5) * (w - 1), (rr() - 0.5) * (d - 1));
                geo.box(x, 0.04, z, 0.3, 0.025, 0.2, rr() * 3, L0(`#3f4a4c`));
              }
              // algas dentro y en las esquinas
              for (let i = 0; i < 4; i++) {
                const [x, z] = P((rr() - 0.5) * w * 1.1, (rr() - 0.5) * d * 1.1);
                weeds(geo, rr, x, z, 0, 5, 0.9, alga);
              }
            };
            // casas a los dos lados de la calle, con la puerta hacia ella
            const lots = [
              [-5.2, 7, 6, 5],
              [5.4, 9, 6.5, 5.5],
              [-5.4, 15.5, 6.5, 5],
              [5.3, 18.5, 5.5, 5],
              [-5.6, 25, 7, 5.5],
              [5.6, 28, 7, 5.5],
              [-5.2, 33.5, 6, 5],
              [5.2, 36.5, 5.5, 4.5],
            ];
            lots.forEach(([x, z, w, d], i) => house(x, z, w, d, x < 0 ? -Math.PI / 2 : Math.PI / 2, 3 + r() * 1.2, i * 13 + 5));
            // hórreo sobre pegollos en un hueco de la calle
            {
              const hx = -7.8,
                hz = 38.3;
              for (const [a, b] of [
                [-1.4, -0.6],
                [1.4, -0.6],
                [-1.4, 0.6],
                [1.4, 0.6],
              ]) {
                geo.box(hx + a, 0.55, hz + b, 0.16, 0.55, 0.16, 0, gran[2]);
                geo.disk(hx + a, 1.12, hz + b, 0.32, 0.32, 8, gran[0]);
              }
              geo.box(hx, 1.7, hz, 1.8, 0.55, 0.75, 0, mixc(gran[1], limo[0], 0.3));
              geo.box(hx, 2.35, hz, 1.9, 0.1, 0.85, 0, gran[3]);
              geo.box(hx - 1.85, 2.65, hz, 0.06, 0.3, 0.06, 0, gran[0]);
              weeds(geo, r, hx + 1.6, hz + 1.2, 0, 6, 1, alga);
            }
            // la plaza: cruceiro sobre gradas, lavadero con su pila y un banco
            {
              const cx = -7,
                cz = 46.5;
              for (let i = 0; i < 3; i++) geo.box(cx, 0.15 + i * 0.3, cz, 1.2 - i * 0.32, 0.15, 1.2 - i * 0.32, 0.2, gran[i % 5]);
              geo.box(cx, 2.4, cz, 0.13, 1.5, 0.13, 0.2, gran[2]);
              geo.box(cx, 3.6, cz, 0.55, 0.11, 0.11, 0.2, gran[2]);
              geo.box(cx, 4.05, cz, 0.11, 0.35, 0.11, 0.2, gran[2]);
              weeds(geo, r, cx + 0.9, cz - 0.8, 0.9, 4, 0.6, alga);
              const lx = 7.6,
                lz = 49.5;
              geo.box(lx, 0.35, lz - 1.3, 1.5, 0.35, 0.15, 0, gran[0]);
              geo.box(lx, 0.35, lz + 1.3, 1.5, 0.35, 0.15, 0, gran[0]);
              geo.box(lx + 1.45, 0.35, lz, 0.15, 0.35, 1.3, 0, gran[0]);
              geo.box(lx - 1.45, 0.35, lz, 0.15, 0.35, 1.3, 0, gran[0]);
              geo.box(lx, 0.06, lz, 1.35, 0.05, 1.2, 0, L0(`#55665c`));
              geo.box(lx + 2.2, 1.1, lz, 0.25, 1.1, 0.6, 0, gran[3]);
              geo.box(6.4, 0.25, 43, 0.9, 0.25, 0.3, Math.PI / 2, gran[4]);
            }
            // la iglesia: nave con muros altos rotos, puerta al atrio, altar y campanario con su campana
            {
              const zs = 60.8,
                ze = 76,
                hx = 3.55;
              const wall = (ax, az, bx, bz, hmax, seed, gap) => {
                const rr = rnd(seed),
                  L = Math.hypot(bx - ax, bz - az),
                  n = Math.round(L / 0.6),
                  wy = Math.atan2(-(bz - az), bx - ax);
                for (let i = 0; i < n; i++) {
                  const t = (i + 0.5) / n,
                    x = ax + (bx - ax) * t,
                    z = az + (bz - az) * t;
                  if (gap && Math.abs(x) < 1.9) {
                    geo.box(x, 3.1, z, L / n / 2 + 0.01, 0.35, 0.3, wy, gran[1]);
                    continue;
                  }
                  const h = hmax * (0.55 + 0.45 * rr()) * (0.85 + 0.15 * Math.sin(t * 9));
                  const win = !gap && i % 6 === 3 && h > 3.6;
                  if (win) {
                    geo.box(x, 1.1, z, L / n / 2 + 0.01, 1.1, 0.3, wy, gran[i % 5]);
                    geo.box(x, (h + 3.4) / 2, z, L / n / 2 + 0.01, (h - 3.4) / 2, 0.3, wy, gran[i % 5]);
                  } else geo.box(x, h / 2, z, L / n / 2 + 0.01, h / 2, 0.3, wy, gran[i % 5]);
                  rr() < 0.35 && weeds(geo, rr, x, z + (gap ? -0.5 : 0), 0, 3, 0.8, alga);
                }
              };
              wall(-hx, zs, hx, zs, 5.5, 3, !0);
              wall(hx, zs, hx, ze, 5.8, 4);
              wall(-hx, ze, -hx, zs, 5.8, 5);
              wall(hx, ze, -hx, ze, 6.2, 6);
              // altar
              geo.box(0, 0.5, 75.1, 1.2, 0.5, 0.45, 0, gran[0]);
              geo.box(0, 1.05, 75.1, 1.35, 0.06, 0.55, 0, gran[2]);
              // bancos caídos
              for (let i = 0; i < 4; i++) geo.tube([-3, 0.2, 63 + i * 2.6], [-2.85, 0.55 + r() * 0.3, 64.2 + i * 2.6], 0.1, 0.1, 4, wood);
              // campanario detrás del altar
              const tz = 78.2,
                th = 12.5;
              for (const [ax, az, bx, bz] of [
                [-1.8, tz - 1.8, 1.8, tz - 1.8],
                [1.8, tz - 1.8, 1.8, tz + 1.8],
                [1.8, tz + 1.8, -1.8, tz + 1.8],
                [-1.8, tz + 1.8, -1.8, tz - 1.8],
              ]) {
                const wy = Math.atan2(-(bz - az), bx - ax),
                  mx = (ax + bx) / 2,
                  mz = (az + bz) / 2;
                geo.box(mx, 4.5, mz, 1.85, 4.5, 0.3, wy, gran[2]);
                // pilares del cuerpo de campanas, con hueco en medio
                for (const sd of [-1.4, 1.4]) {
                  const ox = Math.cos(wy) * sd,
                    oz = -Math.sin(wy) * sd;
                  geo.box(mx + ox, 10.2, mz + oz, 0.42, 1.2, 0.3, wy, gran[3]);
                }
                geo.box(mx, 11.65, mz, 1.85, 0.25, 0.32, wy, gran[1]);
              }
              geo.box(0, th - 0.4, tz, 2.1, 0.12, 2.1, 0, gran[0]);
              geo.cone(0, th - 0.3, tz, th + 1.2, 1.6, 4, gran[4], gran[0]);
              // la campana
              geo.tube([0, 11.1, tz], [0, 9.6, tz], 0.3, 0.55, 10, L0(`#7d6a43`), L0(`#6e5c3a`), 0.15);
              geo.tube([0, 11.1, tz], [0, 11.4, tz], 0.3, 0.05, 8, L0(`#7d6a43`));
              geo.tube([0, 11.4, tz], [0, 9.5, tz], 0.02, 0.02, 3, L0(`#3b342c`));
              geo.rock(0, 9.4, tz, 0.08, 0.08, 3, L0(`#3b342c`));
              ctx.lights.push({ x: 0, y: 12, z: tz, color: `#bfe8d8`, r: 6, k: 0.45, dia: (l) => 0.2 + 0.8 * l });
              // muro del atrio con la cancela abierta
              for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) geo.box(sx * 2.6, 0.45, 53.5 + i * 1.5, 0.2, 0.45 + r() * 0.15, 0.75, 0, gran[(i + 1) % 5]);
              // cruces del atrio
              for (const [x, z] of [
                [-4.2, 55],
                [4.4, 57.5],
                [-4.6, 58.6],
              ]) {
                geo.box(x, 0.6, z, 0.08, 0.6, 0.08, 0.3, gran[2]);
                geo.box(x, 0.9, z, 0.3, 0.06, 0.06, 0.3, gran[2]);
              }
            }
            // el puente viejo: tablero, pretiles bajos, pilas y arcos sobre el cauce
            {
              const z = 46.5;
              for (let i = 0; i < 26; i++) {
                const x = 5.4 + i * 1.15;
                geo.box(x, -0.3, z, 0.6, 0.3, 1.45, 0, gran[i % 5]);
                if (i > 0) for (const sd of [-1, 1]) geo.box(x, 0.3, z + sd * 1.55, 0.58, 0.3 + (i % 4 === 1 ? 0 : 0.08), 0.13, 0, gran[(i + 2) % 5]);
              }
              for (const px of [13.3, 20, 26.7]) {
                geo.box(px, -3.4, z, 0.8, 3.2, 1.6, 0, gran[3]);
                geo.box(px, -1.4, z - 1.85, 0.55, 1.2, 0.3, 0, gran[1]);
              }
              // arcos: dovelas en semicírculo entre las pilas y los estribos
              const spans = [
                [7, 13.3],
                [13.3, 20],
                [20, 26.7],
                [26.7, 33],
              ];
              for (const [a, b] of spans) {
                const c = (a + b) / 2,
                  rr = (b - a) / 2 - 0.7;
                for (let i = 0; i <= 10; i++) {
                  const t = (i / 10) * Math.PI,
                    x = c + Math.cos(t) * rr,
                    y = -0.75 - (rr - Math.sin(t) * rr) * 0.9;
                  for (const sd of [-1, 1]) geo.box(x, y, z + sd * 1.35, 0.32, 0.28, 0.22, -t + Math.PI / 2, gran[(i + 1) % 5]);
                }
              }
              for (let i = 0; i < 12; i++) weeds(geo, r, 9 + r() * 22, z + (r() < 0.5 ? -2.1 : 2.1), -0.2 - r() * 0.3, 3, 0.6, alga);
              // en la otra orilla, el muiño en ruinas
              house(38.5, 47.5, 4.5, 4, -Math.PI / 2, 2.4, 99);
            }
            // muros de finca y algas sueltas por todas partes (lejos de lo pisable)
            for (let i = 0; i < (q ? 90 : 45); i++) {
              const x = BOX[0] + r() * (BOX[2] - BOX[0]),
                z = BOX[1] + r() * (BOX[3] - BOX[1]);
              if (!ctx.free(x, z, 1)) continue;
              weeds(geo, r, x, z, height(x, z) * sstep(0.3, 3.2, walkDist(ctx.rects, x, z)), 4 + ((r() * 4) | 0), 0.7 + r() * 1.2, alga);
            }
            for (const [x0, z0, x1, z1] of [
              [-10, 2, -10, 40],
              [10.5, 3, 10.5, 38],
              [-14, 52, -6, 64],
            ]) {
              const L = Math.hypot(x1 - x0, z1 - z0),
                n = Math.round(L / 0.8);
              for (let i = 0; i < n; i++) {
                if (r() < 0.12) continue;
                const t = (i + 0.5) / n;
                geo.box(x0 + (x1 - x0) * t, 0.35, z0 + (z1 - z0) * t, 0.42, 0.35 + r() * 0.2, 0.25, Math.atan2(-(z1 - z0), x1 - x0), gran[i % 5]);
              }
            }
            rope(ctx, 2.9, 0, TOP);
            const surf = surface(ctx, TOP, [-60, -40, 80, 120], `#cdeee4`);
            daylight(ctx, surf, `#2b4a4c`, `#4f8d8c`);
            shafts(
              ctx,
              [
                [0, 6, 1.4, 2.6, 0.12],
                [-3, 22, 1.8, 3, 0.08, 1.2],
                [4, 34, 1.4, 2.4, -0.1],
                [0, 47, 2.2, 3.4, 0.05, 1.3],
                [18, 46, 1.6, 2.8, 0.1],
                [-1, 68, 1.8, 3, -0.06, 1.2],
                [10, 60, 1.2, 2, 0.14, 0.8],
              ],
              TOP,
              `#d9fff2`,
            );
            fish(ctx, [
              { x: -2, y: 3.2, z: 24, r: 7, spread: 2.2, speed: 0.18, n: q ? 26 : 14, color: `#c8d0cc`, size: 0.55, ph: 0, oval: 2.2 },
              { x: 20, y: -2.5, z: 52, r: 5, spread: 1.6, speed: -0.24, n: q ? 18 : 10, color: `#a7b39d`, size: 0.7, ph: 2 },
              { x: 0, y: 6.5, z: 69, r: 4, spread: 1.4, speed: 0.15, n: q ? 14 : 8, color: `#d9d2b8`, size: 0.5, ph: 4 },
            ]);
            life(ctx, [-20, -8, 44, 86], TOP);
          },
        });
      }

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
