// Plugin: Estación Espacial Internacional
// ------------------------------------------------------------------------------
// Una estación espacial para recorrer por dentro, a escala real aproximada: la viga de
// 109 m con ocho alas solares y radiadores, y la cadena de módulos presurizados
// (Zvezda, Zarya, Unity, Destiny, Harmony, Columbus, Kibo, Tranquility con la Cupola
// y la esclusa Quest). Se llega desde el mapa o el menú Planetas: Evergrove.api.go(`iss`).
//
// Cómo funciona: el juego deja al paseante en tierra bajo la estación y emite `iss`.
// Este plugin lo sube a bordo con lv.deck(), que lo mantiene sobre un suelo
// rectangular. Hay tres pasillos (el eje largo y los cruces de Unity y Harmony) y se
// cambia de uno a otro en los cruces, según hacia dónde mire el paseante. Desde Quest
// se puede salir a caminar por encima de la viga. Mientras se está aquí, el juego
// dibuja la escena de este plugin (espacio, Tierra y estación) con E._alt().
// Escala: el paseante del juego mide 1,66 m pero es ancho y robusto (0,95 m de lado a lado
// con brazos y mochila, el doble que una persona de 1,75 m). Para que se mueva por los módulos
// como un astronauta de verdad por los suyos, toda la estación se construye en metros reales
// y se agranda de forma uniforme por K. Con K ≈ 1,35 (√(1,66/1,75 · 0,95/0,5)) el paseante
// cabía, pero la cámara en tercera persona casi no entraba; con K = 2 los pasillos miden
// 4 m de ancho y 4,2 m de alto en el juego y la cámara va holgada detrás del paseante.
// Los astronautas no crecen con K: miden 1,66 m, como el paseante. Las medidas de abajo son
// las reales; la geometría cuelga de un grupo escalado y todo lo que se compara con el
// paseante (cubiertas, cámara, botones, rótulos) pasa por K. La Tierra y el cielo no cambian.
// El viaje: desde la Tierra no se aparece a bordo de golpe; se ve en unos 7 s despegar una
// cápsula de tripulación genérica, subir del cielo azul al negro, acercarse a la estación y
// atracar en el puerto de arriba de Harmony (ver «el viaje» más abajo). Se salta con un toque
// o una tecla, y con «Reducir movimiento» se llega al momento. La vuelta es inmediata.
// Coste: unos 40 000 triángulos en cinco mallas, solo se construye al primer viaje.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `estacion-espacial`,
    setup(E) {
      const T = E.three();
      if (!T?.BufferGeometry || !T.ShaderMaterial) return;
      const lv = () => E.api?.lv;
      const say = (t) => E.ui?.notify?.(t);
      // Origen de la estación en el mundo (en el aire, sobre un rincón vacío del mapa).
      const S = { x: -620, y: 900, z: -640 };
      // Escala de la estación respecto al paseante (ver la cabecera).
      const K = 2,
        // medio ancho pisable de los pasillos, en metros del juego: el paseante (0,48 m de
        // medio ancho) no llega a rozar portátiles ni bolsas de los bastidores (a unos
        // 1,6 m del centro con K = 2)
        LANE = 0.6 / K;
      const FLOOR = -1.05,
        TRUSS_X = 7,
        TRUSS_Y = 4.6,
        TRUSS_H = 2.25;
      // Pasillos pisables (coordenadas propias de la estación).
      const RECTS = [
        { id: `eje`, cx: -5, cz: 0, hx: 25, hz: LANE, y: FLOOR, inside: !0 },
        { id: `harmony`, cx: 14.85, cz: -2.1, hx: LANE, hz: 10.9, y: FLOOR, inside: !0 },
        { id: `unity`, cx: 0, cz: -1.5, hx: LANE, hz: 8.6, y: FLOOR, inside: !0 },
        // la pasarela mide 3,4 m y las barandillas están a 1,75 m del centro
        { id: `viga`, cx: TRUSS_X, cz: 0, hx: 1.3, hz: 53.5, y: TRUSS_Y + TRUSS_H + 0.04, inside: !1 },
      ];

      // ---------------------------------------------------------------- geometría
      const col = (h) => new T.Color(h);
      class Geo {
        constructor(shade) {
          this.p = [];
          this.c = [];
          this.shade = shade;
        }
        tri(a, b, c, h, w) {
          let ux = b[0] - a[0],
            uy = b[1] - a[1],
            uz = b[2] - a[2],
            vx = c[0] - a[0],
            vy = c[1] - a[1],
            vz = c[2] - a[2],
            nx = uy * vz - uz * vy,
            ny = uz * vx - ux * vz,
            nz = ux * vy - uy * vx;
          if (w && nx * w[0] + ny * w[1] + nz * w[2] < 0) ([b, c] = [c, b], (nx = -nx), (ny = -ny), (nz = -nz));
          let k = typeof h === `object` ? h : col(h),
            f = 1;
          if (this.shade) {
            const l = Math.hypot(nx, ny, nz) || 1;
            ny /= l;
            f = ny > 0.5 ? 0.78 : ny < -0.5 ? 1 : 0.86 + (0.05 * nx) / l + (0.03 * nz) / l;
          }
          this.p.push(...a, ...b, ...c);
          for (let i = 0; i < 3; i++) this.c.push(k.r * f, k.g * f, k.b * f);
        }
        quad(a, b, c, d, h, w) {
          const k = col(h);
          this.tri(a, b, c, k, w);
          this.tri(a, c, d, k, w);
        }
        box(cx, cy, cz, sx, sy, sz, h) {
          const x0 = cx - sx / 2,
            x1 = cx + sx / 2,
            y0 = cy - sy / 2,
            y1 = cy + sy / 2,
            z0 = cz - sz / 2,
            z1 = cz + sz / 2,
            k = col(h);
          this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], k, [1, 0, 0]);
          this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], k, [-1, 0, 0]);
          this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], k, [0, 1, 0]);
          this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k, [0, -1, 0]);
          this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k, [0, 0, 1]);
          this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], k, [0, 0, -1]);
        }
        // Cilindro (o tronco de cono) a lo largo de un eje: r0 en a0, r1 en a1.
        cyl(axis, cx, cy, cz, r0, r1, a0, a1, seg, h, opt = {}) {
          const k = col(h),
            P = (a, ang, r) => ax(axis, cx, cy, cz, a, Math.cos(ang) * r, Math.sin(ang) * r),
            A = opt.from ?? 0,
            B = opt.to ?? Math.PI * 2;
          for (let i = 0; i < seg; i++) {
            const t0 = A + ((B - A) * i) / seg,
              t1 = A + ((B - A) * (i + 1)) / seg,
              tm = (t0 + t1) / 2,
              w = ax(axis, 0, 0, 0, 0, Math.cos(tm), Math.sin(tm)).map((v) => (opt.inward ? -v : v));
            this.quad(P(a0, t0, r0), P(a1, t0, r1), P(a1, t1, r1), P(a0, t1, r0), k, w);
            if (opt.caps) {
              const s = a1 > a0 ? 1 : -1;
              this.tri(P(a0, 0, 0), P(a0, t0, r0), P(a0, t1, r0), k, ax(axis, 0, 0, 0, -s, 0, 0));
              this.tri(P(a1, 0, 0), P(a1, t0, r1), P(a1, t1, r1), k, ax(axis, 0, 0, 0, s, 0, 0));
            }
          }
        }
        rod(p, q, r, h, seg = 6) {
          const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
            L = Math.hypot(...d) || 1,
            a = d.map((v) => v / L),
            t = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
            u = norm(cross(a, t)),
            v = cross(a, u),
            k = col(h);
          const at = (o, ang) => [0, 1, 2].map((i) => o[i] + (Math.cos(ang) * u[i] + Math.sin(ang) * v[i]) * r);
          for (let i = 0; i < seg; i++) {
            const t0 = (i / seg) * Math.PI * 2,
              t1 = ((i + 1) / seg) * Math.PI * 2,
              tm = (t0 + t1) / 2,
              w = [0, 1, 2].map((j) => Math.cos(tm) * u[j] + Math.sin(tm) * v[j]);
            this.quad(at(p, t0), at(q, t0), at(q, t1), at(p, t1), k, w);
          }
        }
        mesh(mat) {
          const g = new T.BufferGeometry();
          g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(this.p), 3));
          g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(this.c), 3));
          g.computeVertexNormals();
          g.computeBoundingSphere?.();
          const m = new T.Mesh(g, mat);
          m.frustumCulled = !1;
          return m;
        }
        get tris() {
          return this.p.length / 9;
        }
      }
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const norm = (a) => {
        const l = Math.hypot(...a) || 1;
        return a.map((v) => v / l);
      };
      // (a a lo largo del eje, u, v) a coordenadas de la estación.
      function ax(axis, cx, cy, cz, a, u, v) {
        return axis === `x` ? [cx + a, cy + u, cz + v] : axis === `z` ? [cx + v, cy + u, cz + a] : [cx + u, cy + a, cz + v];
      }
      // Generador de números fijo, para que la estación salga igual en cada visita.
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const pick = (a) => a[Math.floor(rnd() * a.length) % a.length];

      // ---------------------------------------------------------------- interiores
      // Un pasillo de 2 x 2,1 m (reales; K veces más en el juego) forrado de bastidores, como los módulos de verdad.
      // axis x: a = x, w = z (w0 = z del centro). axis z: a = z, w = x.
      function corridor(G, axis, a0, a1, w0, o = {}) {
        const M = (a, y, w) => (axis === `x` ? [a, y, w0 + w] : [w0 + w, y, a]),
          N = (na, ny, nw) => (axis === `x` ? [na, ny, nw] : [nw, ny, na]),
          gaps = o.gaps ?? [],
          inGap = (a) => gaps.some(([g0, g1]) => a > g0 - 0.01 && a < g1 + 0.01),
          pal = o.pal ?? [`#ecebe6`, `#e2e0d8`, `#d6d9dc`, `#c9ced3`, `#e6e1d3`, `#f3f2ee`, `#dcd8cc`],
          lo = Math.min(a0, a1),
          hi = Math.max(a0, a1),
          n = Math.max(1, Math.round((hi - lo) / 1.05)),
          L = (hi - lo) / n,
          hole = o.hole; // ventana en el suelo (centro a)
        for (let i = 0; i < n; i++) {
          const s = lo + i * L,
            e = s + L,
            m = (s + e) / 2;
          // suelo
          const fc = i % 2 ? `#b9bdc1` : `#aeb3b8`;
          if (hole && hole > s && hole < e) {
            const h0 = hole - 0.3,
              h1 = hole + 0.3;
            G.quad(M(s, FLOOR, -1), M(h0, FLOOR, -1), M(h0, FLOOR, 1), M(s, FLOOR, 1), fc, N(0, 1, 0));
            G.quad(M(h1, FLOOR, -1), M(e, FLOOR, -1), M(e, FLOOR, 1), M(h1, FLOOR, 1), fc, N(0, 1, 0));
            G.quad(M(h0, FLOOR, -1), M(h1, FLOOR, -1), M(h1, FLOOR, -0.3), M(h0, FLOOR, -0.3), fc, N(0, 1, 0));
            G.quad(M(h0, FLOOR, 0.3), M(h1, FLOOR, 0.3), M(h1, FLOOR, 1), M(h0, FLOOR, 1), fc, N(0, 1, 0));
            // marco de la ventana
            for (const [da, dw, la, lw] of [[0, -0.33, 0.72, 0.06], [0, 0.33, 0.72, 0.06], [-0.33, 0, 0.06, 0.6], [0.33, 0, 0.06, 0.6]]) {
              const c = M(hole + da, FLOOR + 0.02, dw);
              axis === `x` ? G.box(c[0], c[1], c[2], la, 0.05, lw, `#5b6168`) : G.box(c[0], c[1], c[2], lw, 0.05, la, `#5b6168`);
            }
          } else G.quad(M(s, FLOOR, -1), M(e, FLOOR, -1), M(e, FLOOR, 1), M(s, FLOOR, 1), fc, N(0, 1, 0));
          // tiras antideslizantes del suelo
          const st = M(m, FLOOR + 0.006, 0);
          axis === `x` ? G.box(st[0], st[1], st[2], 0.06, 0.012, 1.7, `#8f959b`) : G.box(st[0], st[1], st[2], 1.7, 0.012, 0.06, `#8f959b`);
          // techo con su luz
          G.quad(M(s, 1.05, -1), M(e, 1.05, -1), M(e, 1.05, 1), M(s, 1.05, 1), i % 2 ? `#eeeeea` : `#e4e5e2`, N(0, -1, 0));
          const lt = M(m, 1.02, 0);
          axis === `x` ? G.box(lt[0], lt[1], lt[2], L * 0.6, 0.04, 0.32, `#fffdf2`) : G.box(lt[0], lt[1], lt[2], 0.32, 0.04, L * 0.6, `#fffdf2`);
          // paredes
          for (const sd of [-1, 1]) {
            if (inGap(m)) continue;
            const d = 0.04 + rnd() * 0.1,
              face = sd * (1 - d),
              c = M(m, 0, sd * (1 - d / 2)),
              colr = o.rack?.(i, sd) ?? pick(pal);
            // fondo de pared detrás del bastidor y el propio bastidor
            G.quad(M(s, FLOOR, sd), M(e, FLOOR, sd), M(e, 1.05, sd), M(s, 1.05, sd), `#c2c5c8`, N(0, 0, -sd));
            axis === `x` ? G.box(c[0], c[1], c[2], L - 0.05, 1.9, d, colr) : G.box(c[0], c[1], c[2], d, 1.9, L - 0.05, colr);
            const kind = o.kind?.(i, sd) ?? Math.floor(rnd() * 6);
            detail(G, axis, M, m, L, sd, face, kind);
            // pasamanos
            // a la altura del hombro del paseante (1,58 m del suelo una vez escalado)
            const hp = M(m, 0.12, sd * (face * sd - 0.12));
            axis === `x` ? G.box(hp[0], hp[1], hp[2], L * 0.8, 0.045, 0.045, `#d8c56a`) : G.box(hp[0], hp[1], hp[2], 0.045, 0.045, L * 0.8, `#d8c56a`);
            for (const q of [-0.35, 0.35]) {
              const b = M(m + q * L, 0.12, sd * (face * sd - 0.06));
              axis === `x` ? G.box(b[0], b[1], b[2], 0.04, 0.04, 0.12, `#b9a85a`) : G.box(b[0], b[1], b[2], 0.12, 0.04, 0.04, `#b9a85a`);
            }
          }
          // mazos de cables en las esquinas del techo
          for (const sd of [-1, 1]) {
            if (inGap(m)) continue;
            const cb = M(m, 0.97, sd * 0.9);
            axis === `x` ? G.box(cb[0], cb[1], cb[2], L, 0.06, 0.08, `#4a4f55`) : G.box(cb[0], cb[1], cb[2], 0.08, 0.06, L, `#4a4f55`);
          }
        }
        for (const [at, dir] of [[a0, a0 < a1 ? 1 : -1], [a1, a0 < a1 ? -1 : 1]]) {
          if (o.capAt?.includes(at)) endWall(G, axis, M, N, at, dir, o.capLabel);
        }
        for (const at of o.hatches ?? []) hatch(G, axis, M, at);
      }
      // Detalles sobre cada bastidor: portátiles, bolsas, luces de experimento, sacos de dormir...
      function detail(G, axis, M, m, L, sd, face, kind) {
        const B = (a, y, w, la, ly, lw, h) => {
          const c = M(a, y, w);
          axis === `x` ? G.box(c[0], c[1], c[2], la, ly, lw, h) : G.box(c[0], c[1], c[2], lw, ly, la, h);
        };
        const f = face - sd * 0.01;
        if (kind === 0) {
          // portátil en su brazo
          B(m, 0.02, f - sd * 0.06, 0.05, 0.05, 0.12, `#3c4046`);
          B(m, -0.02, f - sd * 0.2, 0.42, 0.02, 0.24, `#24272b`);
          B(m, 0.14, f - sd * 0.08, 0.42, 0.28, 0.02, `#202326`);
          B(m, 0.14, f - sd * 0.095, 0.36, 0.22, 0.01, pick([`#5fb4ff`, `#7fe0c8`, `#9fc4ff`, `#fff0a8`]));
        } else if (kind === 1) {
          // bolsas de carga blancas con correas
          for (let k = 0; k < 2; k++) {
            B(m + (k - 0.5) * 0.45, -0.55 + k * 0.5, f - sd * 0.14, 0.42, 0.36, 0.26, `#efe8d6`);
            B(m + (k - 0.5) * 0.45, -0.55 + k * 0.5, f - sd * 0.275, 0.04, 0.37, 0.01, `#6f7c8c`);
          }
        } else if (kind === 2) {
          // experimento con pilotos de colores
          B(m, 0.45, f - sd * 0.03, L * 0.7, 0.4, 0.04, `#d0d4d8`);
          for (let k = 0; k < 5; k++) B(m - 0.3 + k * 0.15, 0.45, f - sd * 0.06, 0.05, 0.05, 0.02, pick([`#ff5d4a`, `#5ee07a`, `#ffc23d`, `#59a8ff`]));
          B(m, -0.35, f - sd * 0.05, L * 0.6, 0.5, 0.08, `#bfc5cb`);
        } else if (kind === 3) {
          // cajones con asas
          for (let k = 0; k < 4; k++) {
            B(m, -0.7 + k * 0.45, f - sd * 0.02, L * 0.8, 0.38, 0.03, `#dcdcd6`);
            B(m, -0.7 + k * 0.45, f - sd * 0.05, 0.25, 0.04, 0.03, `#80868c`);
          }
        } else if (kind === 4) {
          // red de estiba con cosas sujetas
          B(m, 0.1, f - sd * 0.1, L * 0.75, 1.1, 0.02, `#9aa6b2`);
          B(m - 0.15, 0.3, f - sd * 0.16, 0.18, 0.24, 0.1, pick([`#e05a4a`, `#4a7fe0`, `#e0b84a`]));
          B(m + 0.2, -0.1, f - sd * 0.16, 0.22, 0.16, 0.1, pick([`#5ab86a`, `#c06ad8`, `#f0f0f0`]));
        } else if (kind === 6) {
          // saco de dormir colgado en la pared
          B(m, 0, f - sd * 0.12, 0.62, 1.55, 0.22, pick([`#3f5fa8`, `#2f7d6a`, `#7a4fa0`]));
          B(m, 0.62, f - sd * 0.24, 0.4, 0.2, 0.06, `#e6e1d5`);
        } else if (kind === 7) {
          // camarote: puerta con cortina y placa
          B(m, 0, f - sd * 0.02, L * 0.85, 1.75, 0.03, `#cdd6de`);
          B(m, 0.1, f - sd * 0.04, L * 0.6, 1.2, 0.02, pick([`#5276b8`, `#8a5fb2`, `#4f9a8e`, `#b8735a`]));
          B(m, 0.82, f - sd * 0.05, 0.3, 0.08, 0.01, `#f7f3e0`);
        } else if (kind === 8) {
          // cocina rusa: calentador de comida y latas
          B(m, 0.1, f - sd * 0.12, L * 0.7, 0.35, 0.24, `#bfb69a`);
          for (let k = 0; k < 4; k++) B(m - 0.3 + k * 0.2, 0.42, f - sd * 0.08, 0.12, 0.16, 0.12, `#c8c2b0`);
        } else {
          // panel liso con rótulos
          B(m, 0.6, f - sd * 0.01, 0.3, 0.07, 0.02, `#2f6fb6`);
          B(m, -0.2, f - sd * 0.02, L * 0.6, 0.02, 0.02, `#9aa0a6`);
        }
      }
      function hatch(G, axis, M, at) {
        const B = (a, y, w, la, ly, lw, h) => {
          const c = M(a, y, w);
          axis === `x` ? G.box(c[0], c[1], c[2], la, ly, lw, h) : G.box(c[0], c[1], c[2], lw, ly, la, h);
        };
        B(at, 0.8, 0, 0.18, 0.5, 2, `#a4aab0`);
        B(at, -0.985, 0, 0.18, 0.13, 2, `#a4aab0`);
        for (const sd of [-1, 1]) B(at, -0.2, sd * 0.86, 0.18, 1.45, 0.28, `#a4aab0`);
        // la escotilla abierta, plegada a un lado
        B(at + 0.1, -0.2, 0.92, 0.04, 1.1, 0.12, `#7b828a`);
      }
      function endWall(G, axis, M, N, at, dir, label) {
        G.quad(M(at, FLOOR, -1), M(at, 1.05, -1), M(at, 1.05, 1), M(at, FLOOR, 1), `#c9ccd0`, N(dir, 0, 0));
        const B = (a, y, w, la, ly, lw, h) => {
          const c = M(a, y, w);
          axis === `x` ? G.box(c[0], c[1], c[2], la, ly, lw, h) : G.box(c[0], c[1], c[2], lw, ly, la, h);
        };
        // escotilla cerrada con su volante
        B(at + dir * 0.04, -0.15, 0, 0.06, 1.25, 1.25, `#a9afb5`);
        B(at + dir * 0.09, -0.15, 0, 0.05, 0.12, 0.6, `#5b6168`);
        B(at + dir * 0.09, -0.15, 0, 0.05, 0.6, 0.12, `#5b6168`);
        B(at + dir * 0.06, 0.62, 0, 0.03, 0.12, 0.7, label ?? `#2f6fb6`);
      }

      // ---------------------------------------------------------------- etiquetas
      function label(text, sub, w = 3) {
        const cv = document.createElement(`canvas`);
        cv.width = 512;
        cv.height = 128;
        const g = cv.getContext(`2d`);
        if (g && g.fillRect) {
          g.fillStyle = `rgba(20,32,52,0.82)`;
          g.fillRect?.(0, 0, 512, 128);
          g.fillStyle = `#ffffff`;
          g.font = `bold 52px sans-serif`;
          g.textAlign = `center`;
          g.fillText?.(text, 256, 60);
          g.font = `30px sans-serif`;
          g.fillStyle = `#bcd6ff`;
          g.fillText?.(sub, 256, 104);
        }
        const tx = new T.CanvasTexture(cv);
        T.SRGB && (tx.colorSpace = T.SRGB);
        const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: !0, depthWrite: !1 }));
        sp.scale.set(w, w / 4, 1);
        return sp;
      }

      // ---------------------------------------------------------------- texturas
      function noise2() {
        const P = new Uint8Array(512);
        for (let i = 0; i < 256; i++) P[i] = i;
        for (let i = 255; i > 0; i--) {
          const j = Math.floor(rnd() * (i + 1));
          [P[i], P[j]] = [P[j], P[i]];
        }
        for (let i = 0; i < 256; i++) P[i + 256] = P[i];
        const G = (h) => h / 255;
        return (x, y) => {
          const xi = Math.floor(x) & 255,
            yi = Math.floor(y) & 255,
            xf = x - Math.floor(x),
            yf = y - Math.floor(y),
            u = xf * xf * (3 - 2 * xf),
            v = yf * yf * (3 - 2 * yf),
            a = G(P[P[xi] + yi]),
            b = G(P[P[xi + 1] + yi]),
            c = G(P[P[xi] + yi + 1]),
            d = G(P[P[xi + 1] + yi + 1]);
          return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
        };
      }
      function canvasTex(w, h, paint) {
        const cv = document.createElement(`canvas`);
        cv.width = w;
        cv.height = h;
        const g = cv.getContext(`2d`);
        if (g?.createImageData) {
          const img = g.createImageData(w, h),
            arr = new Uint8ClampedArray(w * h * 4);
          paint(arr, w, h);
          img.data?.set?.(arr);
          g.putImageData?.(img, 0, 0);
        }
        const tx = new T.CanvasTexture(cv);
        T.SRGB && (tx.colorSpace = T.SRGB);
        return tx;
      }
      function earthTextures() {
        const n = noise2(),
          fbm = (x, y, o) => {
            let s = 0,
              a = 0.5,
              f = 1;
            for (let i = 0; i < o; i++) ((s += a * n(x * f, y * f)), (a *= 0.5), (f *= 2.03));
            return s;
          };
        const land = canvasTex(768, 384, (d, w, h) => {
          for (let y = 0; y < h; y++) {
            const lat = Math.abs(y / h - 0.5) * 2;
            for (let x = 0; x < w; x++) {
              // ruido que da la vuelta sin costura en horizontal
              const ang = (x / w) * Math.PI * 2,
                e = fbm(Math.cos(ang) * 2.2 + 9, Math.sin(ang) * 2.2 + y / 60, 5) + (lat > 0.82 ? 0.3 : 0),
                i = (y * w + x) * 4;
              let r, g, b;
              if (lat > 0.88) ((r = 236), (g = 242), (b = 248));
              else if (e < 0.52) {
                const k = Math.max(0, (e - 0.38) / 0.14);
                ((r = 14 + 30 * k), (g = 48 + 70 * k), (b = 110 + 70 * k));
              } else {
                const k = Math.min(1, (e - 0.52) / 0.25),
                  dry = fbm(x / 45 + 40, y / 45, 2);
                dry > 0.55 && lat < 0.5
                  ? ((r = 190 - 40 * k), (g = 160 - 40 * k), (b = 110 - 30 * k))
                  : ((r = 60 + 50 * k), (g = 110 + 20 * k), (b = 50 + 10 * k));
                lat > 0.7 && ((r = (r + 220) / 2), (g = (g + 225) / 2), (b = (b + 230) / 2));
              }
              ((d[i] = r), (d[i + 1] = g), (d[i + 2] = b), (d[i + 3] = 255));
            }
          }
        });
        const clouds = canvasTex(512, 256, (d, w, h) => {
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              const ang = (x / w) * Math.PI * 2,
                c = fbm(Math.cos(ang) * 3 + 50, Math.sin(ang) * 3 + y / 22, 4),
                a = Math.max(0, Math.min(1, (c - 0.5) * 3.2)),
                i = (y * w + x) * 4;
              ((d[i] = 255), (d[i + 1] = 255), (d[i + 2] = 255), (d[i + 3] = a * 235));
            }
        });
        return { land, clouds };
      }
      function solarTex() {
        return canvasTex(64, 256, (d, w, h) => {
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              const i = (y * w + x) * 4,
                grid = x % 8 === 0 || y % 8 === 0,
                seam = y % 64 < 2;
              const r = seam ? 70 : grid ? 205 : 32,
                g = seam ? 64 : grid ? 160 : 44,
                b = seam ? 40 : grid ? 70 : 92;
              ((d[i] = r), (d[i + 1] = g), (d[i + 2] = b), (d[i + 3] = 255));
            }
        });
      }

      // ---------------------------------------------------------------- construcción
      let built = null;
      function build() {
        seed = 7;
        const scene = new T.Group(),
          root = new T.Group();
        root.position.set(S.x, S.y, S.z);
        root.scale.setScalar(K);
        scene.add(root);
        const ext = new Geo(!1),
          inn = new Geo(!0),
          shell = new Geo(!1);
        const WHITE = `#ecebe6`,
          RUS = `#e3e1d6`,
          METAL = `#a3a9b0`,
          DARK = `#4b5158`;
        // Módulos presurizados (cascos exteriores: se ocultan al estar dentro).
        const modX = (a0, a1, r, h = WHITE, r1 = r) => shell.cyl(`x`, 0, 0, 0, r, r1, a0, a1, 22, h);
        const modZ = (x, a0, a1, r, h = WHITE) => shell.cyl(`z`, x, 0, 0, r, r, a0, a1, 22, h);
        const band = (axis, x, z, a, r, h) => shell.cyl(axis, x, 0, z, r + 0.03, r + 0.03, a - 0.12, a + 0.12, 22, h);
        // Zvezda (popa) y Progress acoplada
        modX(-30.45, -23, 2.08, RUS);
        shell.cyl(`x`, 0, 0, 0, 2.08, 1.45, -23, -21.8, 22, RUS);
        modX(-21.8, -19.4, 1.45, RUS);
        shell.cyl(`x`, 0, 0, 0, 1.45, 1.3, -19.4, -17.35, 22, `#d5d3c7`);
        shell.cyl(`x`, 0, 0, 0, 2.08, 2.08, -30.6, -30.45, 22, DARK, { caps: !0 });
        shell.cyl(`x`, 0, 0, 0, 0.8, 1.35, -32.2, -31.2, 16, METAL);
        shell.cyl(`x`, 0, 0, 0, 1.35, 1.35, -35.4, -32.2, 18, `#c9cfb8`);
        shell.cyl(`x`, 0, 0, 0, 1.35, 1.1, -37.6, -35.4, 18, `#d9dccb`, { caps: !0 });
        band(`x`, 0, 0, -26.5, 2.08, `#7a8696`);
        band(`x`, 0, 0, -29.5, 2.08, `#b0463c`);
        // alas solares de Zvezda
        // Zarya
        modX(-17.35, -4.75, 2.05, RUS);
        shell.cyl(`x`, 0, 0, 0, 1.3, 2.05, -17.6, -16.4, 22, RUS);
        band(`x`, 0, 0, -9, 2.05, `#7a8696`);
        band(`x`, 0, 0, -14, 2.05, `#b0463c`);
        // PMA 1, Unity, Destiny, Harmony, PMA 2
        shell.cyl(`x`, 0, 0, 0, 1.55, 1.3, -4.75, -2.75, 18, `#d9d6cf`);
        modX(-2.75, 2.75, 2.28);
        modX(2.75, 11.25, 2.15);
        shell.cyl(`x`, 0, 0, 0, 2.15, 1.6, 11.25, 11.0, 22, METAL);
        modX(11.25, 18.45, 2.2);
        shell.cyl(`x`, 0, 0, 0, 1.4, 1.1, 18.45, 20.45, 18, `#d9d6cf`);
        for (const [a, r] of [[0, 2.28], [7, 2.15], [14.85, 2.2]]) band(`x`, 0, 0, a, r, `#3e6fb4`);
        // extremos de los módulos
        shell.cyl(`x`, 0, 0, 0, 2.28, 2.28, -2.8, -2.75, 22, METAL, { caps: !0 });
        shell.cyl(`x`, 0, 0, 0, 2.2, 2.2, 18.45, 18.5, 22, METAL, { caps: !0 });
        // Dragon acoplada delante de Harmony
        shell.cyl(`x`, 0, 0, 0, 0.75, 1.85, 20.45, 24.4, 18, `#f2f2f0`);
        shell.cyl(`x`, 0, 0, 0, 1.85, 1.85, 24.4, 24.6, 18, `#2a2c30`, { caps: !0 });
        shell.cyl(`x`, 0, 0, 0, 1.85, 1.85, 24.6, 28.6, 18, `#eeeeec`, { caps: !0 });
        shell.cyl(`x`, 0, 0, 0, 1.87, 1.87, 25.4, 27.6, 18, `#1d2a44`, { from: 0, to: Math.PI });
        // Quest (estribor de Unity)
        modZ(0, 2.28, 5.3, 2.0);
        modZ(0, 5.3, 7.9, 1.5);
        shell.cyl(`z`, 0, 0, 0, 1.5, 1.5, 7.9, 8.0, 18, METAL, { caps: !0 });
        for (const [x, y] of [[1.9, 1.4], [-1.9, 1.4], [1.9, -1.4]]) shell.cyl(`y`, x, 0, 4.2, 0.5, 0.5, y - 0.5, y + 0.5, 10, `#c4c8cc`, { caps: !0 });
        // Tranquility (babor de Unity) y la Cupola al final
        modZ(0, -2.28, -9.0, 2.25);
        band(`z`, 0, 0, -5.6, 2.25, `#3e6fb4`);
        shell.cyl(`z`, 0, 0, 0, 2.25, 1.55, -9.0, -9.3, 22, METAL);
        // Columbus y Kibo (a los lados de Harmony)
        modZ(14.85, 2.2, 9.2, 2.25);
        shell.cyl(`z`, 14.85, 0, 0, 2.25, 1.4, 9.2, 10.2, 22, WHITE, { caps: !0 });
        band(`z`, 14.85, 0, 5.7, 2.25, `#2d58a6`);
        modZ(14.85, -2.2, -13.4, 2.2);
        shell.cyl(`z`, 14.85, 0, 0, 2.2, 2.2, -13.4, -13.6, 22, METAL, { caps: !0 });
        band(`z`, 14.85, 0, -7.8, 2.2, `#c9463c`);
        // módulo logístico de Kibo encima y su plataforma exterior al final
        shell.cyl(`y`, 14.85, 0, -8.2, 2.1, 2.1, 2.1, 6.3, 20, WHITE, { caps: !0 });
        ext.box(14.85, -0.4, -16.8, 5, 0.9, 6.2, `#cfd2d4`);
        for (let k = 0; k < 6; k++) ext.box(13.3 + (k % 3) * 1.55, 0.35, -15.0 - Math.floor(k / 3) * 2.6, 1.2, 0.6 + (k % 2) * 0.4, 1.6, pick([`#e8e4d8`, `#b8a070`, `#d0d6dc`]));
        // cargas exteriores de Columbus
        for (const z of [4, 7]) ext.box(14.85, 2.6, z, 1.2, 0.8, 1.6, pick([`#e8e4d8`, `#c8b080`]));
        // Rassvet con una Soyuz debajo de Zarya; Poisk encima de Zvezda; Nauka y Prichal debajo
        ext.cyl(`y`, -11, 0, 0, 1.17, 1.17, -2.0, -6.1, 16, RUS, { caps: !0 });
        ext.cyl(`y`, -11, 0, 0, 1.36, 1.36, -6.1, -8.2, 16, `#7c8a6e`, { caps: !0 });
        ext.cyl(`y`, -11, 0, 0, 1.1, 0.6, -8.2, -10.4, 16, `#8d9a7d`, { caps: !0 });
        ext.cyl(`y`, -11, 0, 0, 1.36, 1.36, -10.4, -12.6, 16, `#7c8a6e`, { caps: !0 });
        for (const s of [-1, 1]) ext.box(-11, -11.5, s * 3.6, 1.4, 0.05, 5, `#22345e`);
        ext.cyl(`y`, -18.4, 0, 0, 1.27, 1.27, 1.2, 5.0, 16, RUS, { caps: !0 });
        ext.cyl(`y`, -18.4, 0, 0, 2.1, 2.1, -1.2, -13.0, 20, RUS, { caps: !0 });
        ext.cyl(`y`, -18.4, 0, 0, 1.6, 0.1, -13.0, -15.6, 14, METAL, { caps: !0 });
        // alas solares de Zvezda
        for (const s of [-1, 1]) {
          ext.rod([-26.5, 0, s * 2.05], [-26.5, 0, s * 3.2], 0.12, METAL);
          ext.box(-26.5, 0, s * 8.6, 3.0, 0.06, 10.8, `#203a6e`);
        }
        // Z1 y antena encima de Unity
        ext.box(0, 3.5, 0, 3.2, 2.4, 3.2, `#d7d8d6`);
        ext.rod([0, 4.7, 0], [0, 6.6, 0], 0.08, METAL);
        ext.cyl(`y`, 0, 0, 0, 0.1, 0.9, 6.6, 7.2, 14, `#f0f0f0`);
        // soportes de la viga sobre Destiny
        for (const x of [5.2, 8.8]) for (const s of [-1, 1]) ext.rod([x, 2.0, s * 0.9], [x, TRUSS_Y - TRUSS_H, s * 1.8], 0.09, METAL);

        // Viga integrada: 109 m de celosía con sus tramos
        const z0 = -54.5,
          z1 = 54.5,
          bay = 5,
          hx = TRUSS_H,
          hy = TRUSS_H,
          cx = TRUSS_X,
          cy = TRUSS_Y;
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ext.box(cx + dx * hx, cy + dy * hy, 0, 0.22, 0.22, z1 - z0, `#d9dad8`);
        for (let z = z0; z <= z1 + 0.01; z += bay) {
          for (const [p, q] of [
            [[-1, -1], [1, -1]],
            [[-1, 1], [1, 1]],
            [[-1, -1], [-1, 1]],
            [[1, -1], [1, 1]],
          ])
            ext.rod([cx + p[0] * hx, cy + p[1] * hy, z], [cx + q[0] * hx, cy + q[1] * hy, z], 0.08, `#c9cbca`, 4);
          if (z + bay <= z1 + 0.01) {
            const zn = z + bay;
            for (const [p, q] of [
              [[-1, -1], [1, -1]],
              [[-1, 1], [1, 1]],
              [[-1, -1], [-1, 1]],
              [[1, -1], [1, 1]],
            ])
              ext.rod([cx + p[0] * hx, cy + p[1] * hy, z], [cx + q[0] * hx, cy + q[1] * hy, zn], 0.06, `#bfc2c1`, 4);
          }
        }
        // pasarela de rejilla encima de la viga (por donde se camina fuera)
        ext.box(cx, cy + hy + 0.02, 0, 3.4, 0.05, z1 - z0 - 1, `#8c9096`);
        for (let z = z0 + 1; z < z1 - 1; z += 2.5) ext.box(cx, cy + hy + 0.06, z, 3.4, 0.03, 0.08, `#5f646a`);
        for (const s of [-1, 1]) ext.box(cx + s * 1.75, cy + hy + 0.55, 0, 0.05, 0.05, z1 - z0 - 1, `#d8c56a`);
        // escotilla de vuelta a Quest, marcada en amarillo en medio de la pasarela
        ext.box(cx, cy + hy + 0.07, 0, 1.4, 0.06, 1.4, `#d8c56a`);
        ext.box(cx, cy + hy + 0.09, 0, 1.0, 0.06, 1.0, `#5b6168`);
        // cajas de equipos sobre la viga central
        for (let k = 0; k < 10; k++) {
          const z = -24 + k * 5.2;
          if (Math.abs(z) < 3) continue;
          ext.box(cx + (k % 2 ? 1 : -1) * 0.9, cy - hy - 0.5, z, 1.2, 0.9, 2.2, pick([`#e7e4da`, `#c9c3b3`, `#d6dadd`]));
        }
        // articulaciones rotatorias (SARJ) y sus anillos
        for (const s of [-1, 1]) ext.cyl(`z`, cx, cy, 0, 2.5, 2.5, s * 26.5, s * 27.7, 20, METAL, { caps: !0 });
        // Canadarm2: base móvil, dos brazos y la mano, estirado hacia Columbus
        {
          const b = [cx + hx + 0.8, cy + 0.5, 9],
            e1 = [cx + 6.5, cy + hy + 5.2, 12],
            e2 = [cx + 9.5, cy + hy + 1.0, 15.5];
          ext.box(cx + hx + 0.35, cy, 9, 0.7, 3.4, 3.2, `#d8d8d4`);
          ext.rod(b, e1, 0.2, `#f0f0ee`, 10);
          ext.rod(e1, e2, 0.2, `#f0f0ee`, 10);
          for (const p of [b, e1, e2]) ext.box(p[0], p[1], p[2], 0.6, 0.6, 0.6, `#3d434a`);
        }
        // Radiadores (tres alas blancas a cada lado) y radiadores pequeños de los paneles
        for (const s of [-1, 1])
          for (const z of [15.5, 19, 22.5]) {
            const zz = s * z;
            // siete placas seguidas, inclinadas hacia la Tierra
            for (let k = 0; k < 7; k++) {
              const t0 = 1 + k * 3.2,
                t1 = t0 + 3.0,
                a = [cx - 1 - t0 * 0.46, cy - hy - 0.3 - t0 * 0.89],
                b = [cx - 1 - t1 * 0.46, cy - hy - 0.3 - t1 * 0.89];
              for (const sg of [1, -1])
                ext.quad([a[0], a[1], zz - 1.5], [b[0], b[1], zz - 1.5], [b[0], b[1], zz + 1.5], [a[0], a[1], zz + 1.5], k % 2 ? `#f4f4f1` : `#e9eae6`, [sg * 0.89, sg * -0.46, 0]);
            }
            ext.rod([cx - 0.8, cy - hy, zz], [cx - 11.3, cy - hy - 20.6, zz], 0.07, METAL, 4);
          }
        for (const s of [-1, 1]) for (const z of [41.5]) ext.box(cx + 4.5, cy - 3.5, s * z, 0.12, 6, 3.2, `#f4f4f1`);

        // Interiores: el eje largo, los cruces y los ramales
        const rus = [`#e2dcc2`, `#d6d3b8`, `#cfd1bd`, `#e8e2cc`, `#d9cfae`];
        // Zvezda: cocina, sacos de dormir, colores cálidos
        corridor(inn, `x`, -30.45, -17.35, 0, {
          pal: rus,
          capAt: [-30.45],
          capLabel: `#b0463c`,
          kind: (i, sd) => (i === 3 ? 6 : i === 5 ? 8 : i === 9 && sd > 0 ? 6 : undefined),
        });
        corridor(inn, `x`, -17.35, -4.75, 0, { pal: rus, hatches: [-17.35] });
        corridor(inn, `x`, -4.75, -2.75, 0, { hatches: [-4.75] });
        corridor(inn, `x`, -2.75, -1, 0, { hatches: [-2.75] });
        corridor(inn, `x`, -1, 1, 0, { gaps: [[-1, 1]] });
        corridor(inn, `x`, 1, 2.75, 0, {});
        corridor(inn, `x`, 2.75, 11.25, 0, { hatches: [2.75], hole: 7 });
        corridor(inn, `x`, 11.25, 13.85, 0, { hatches: [11.25], kind: () => 7 });
        corridor(inn, `x`, 13.85, 15.85, 0, { gaps: [[13.85, 15.85]] });
        corridor(inn, `x`, 15.85, 18.45, 0, { kind: () => 7 });
        corridor(inn, `x`, 18.45, 20.45, 0, { hatches: [18.45], capAt: [20.45] });
        // ramales de Unity: Quest a estribor, Tranquility a babor
        corridor(inn, `z`, 1, 7.9, 0, { hatches: [2.28, 5.3], capAt: [7.9], capLabel: `#d8c56a`, kind: (i) => (i % 2 ? 4 : 1) });
        corridor(inn, `z`, -1, -9.0, 0, { hatches: [-2.28], kind: (i, sd) => (i === 3 && sd > 0 ? 9 : undefined) });
        // ramales de Harmony: Columbus a estribor, Kibo a babor
        corridor(inn, `z`, 1, 9.2, 14.85, { hatches: [2.2], capAt: [9.2], capLabel: `#2d58a6`, pal: [`#e6e9ee`, `#d8dfe8`, `#ccd6e2`, `#f0f2f5`] });
        corridor(inn, `z`, -1, -13.4, 14.85, { hatches: [-2.2], capAt: [-13.4], capLabel: `#c9463c`, pal: [`#f1efe8`, `#e5e3da`, `#dad8ce`, `#ece4d8`] });
        // cinta de correr en Tranquility (sobre el suelo) y el aparato de pesas
        inn.box(0.0, FLOOR + 0.06, -6.4, 0.9, 0.12, 1.9, `#33373c`);
        inn.box(0.0, FLOOR + 0.13, -6.4, 0.6, 0.02, 1.6, `#1d2024`);
        inn.box(0.85, 0.2, -4.2, 0.12, 1.6, 0.12, `#8e959c`);
        inn.box(0.85, 0.95, -4.2, 0.12, 0.12, 1.5, `#8e959c`);
        // Cupola: una sala de siete ventanas al final de Tranquility
        {
          const zc = -9.0,
            depth = 1.55,
            n = 6,
            R = 1.45;
          inn.quad([-1, FLOOR, zc], [1, FLOOR, zc], [1, FLOOR, zc - depth], [-1, FLOOR, zc - depth], `#9aa0a6`, [0, 1, 0]);
          for (let k = 0; k < n; k++) {
            const t0 = (k / n) * Math.PI * 2 + Math.PI / 6,
              t1 = ((k + 1) / n) * Math.PI * 2 + Math.PI / 6,
              P = (t, r, z) => [Math.cos(t) * r, Math.sin(t) * r * 0.85, z];
            // marcos entre ventanas (las ventanas quedan abiertas para ver la Tierra)
            const a = P(t0, R, zc),
              b = P(t0, R * 0.7, zc - depth);
            inn.rod(a, b, 0.07, `#c6cbd0`, 5);
            inn.rod(b, P(t1, R * 0.7, zc - depth), 0.06, `#c6cbd0`, 5);
            inn.rod(a, P(t1, R, zc), 0.08, `#c6cbd0`, 5);
          }
          inn.cyl(`z`, 0, 0, 0, 0.5, 0.5, zc - depth, zc - depth - 0.06, 18, `#9aa0a6`);
          // mandos del brazo robótico bajo la ventana
          inn.box(0.9, -0.55, zc - 0.4, 0.3, 0.5, 0.5, `#3a3f45`);
          inn.box(0.75, -0.3, zc - 0.4, 0.02, 0.3, 0.4, `#6fb8ff`);
          shell.cyl(`z`, 0, 0, 0, 1.55, 1.05, -9.3, -10.6, 7, `#d6d8da`, { from: Math.PI / 6, to: Math.PI * 2 + Math.PI / 6 });
        }
        // astronautas flotando (siluetas sencillas)
        const crew = new Geo(!0);
        // Miden lo mismo que el paseante (1,66 m una vez escalada la estación) y son algo
        // más anchos que una persona, como él.
        function astro(x, y, z, rot, shirt) {
          const c = Math.cos(rot),
            s = Math.sin(rot),
            a = 1.66 / 1.77 / K,
            wa = a * 1.25,
            R = (dx, dy, dz) => [x + (dx * c - dz * s) * wa, y + dy * a, z + (dx * s + dz * c) * wa];
          const B = (dx, dy, dz, sx, sy, sz, h) => {
            const p = R(dx, dy, dz);
            crew.box(p[0], p[1], p[2], sx * wa, sy * a, sz * wa, h);
          };
          B(0, 0, 0, 0.36, 0.55, 0.24, shirt);
          B(0, -0.5, 0, 0.32, 0.45, 0.22, `#3d4a5c`);
          B(0, 0.42, 0, 0.22, 0.24, 0.22, `#e0b894`);
          B(0, 0.55, 0, 0.24, 0.08, 0.24, `#4a3a2e`);
          B(0.3, 0.12, 0.08, 0.1, 0.42, 0.1, shirt);
          B(-0.3, 0.2, -0.05, 0.1, 0.42, 0.1, shirt);
          B(0.08, -0.95, 0.1, 0.12, 0.45, 0.12, `#3d4a5c`);
          B(-0.1, -0.92, -0.08, 0.12, 0.45, 0.12, `#3d4a5c`);
        }
        astro(6.0, 0.2, 0.55, 0.6, `#2f5fa8`);
        astro(14.6, 0.1, -9.5, -1.0, `#2f7d5a`);
        astro(-24.0, 0.25, -0.55, 2.4, `#a84a3a`);

        // Materiales y mallas
        const extMat = new T.MeshLambertMaterial({ vertexColors: !0 }),
          innMat = new T.MeshBasicMaterial({ vertexColors: !0 });
        const extMesh = ext.mesh(extMat),
          shellMesh = shell.mesh(extMat),
          innMesh = inn.mesh(innMat),
          crewMesh = crew.mesh(innMat);
        root.add(extMesh, shellMesh, innMesh, crewMesh);

        // Alas solares: ocho alas de dos mantas, en dos grupos que giran con el sol
        const panelMat = new T.MeshLambertMaterial({ map: solarTex(), side: 2, emissive: new T.Color(`#0a1428`) });
        const masts = new Geo(!1);
        const wings = [];
        let panelTris = 0;
        for (const s of [-1, 1]) {
          const g = new T.Group();
          g.position.set(TRUSS_X, TRUSS_Y, 0);
          for (const zc of [34.5, 48.5])
            for (const d of [-1, 1]) {
              const w = new T.Group();
              w.position.set(0, 0, s * zc);
              for (const off of [-2.95, 2.95]) {
                const pl = new T.Mesh(new T.PlaneGeometry(4.6, 33), panelMat);
                pl.rotation.x = -Math.PI / 2;
                pl.rotation.z = Math.PI / 2;
                pl.position.set(d * (2.6 + 16.5), 0, off);
                w.add(pl);
                panelTris += 2;
              }
              w.rotation.x = d * 0.35;
              g.add(w);
              masts.box(TRUSS_X + d * 19.1, TRUSS_Y, s * zc, 33, 0.18, 0.25, `#c9b27a`);
              masts.box(TRUSS_X + d * 2.6, TRUSS_Y, s * zc, 0.8, 0.8, 10.6, `#e2e2de`);
              masts.box(TRUSS_X + d * 35.6, TRUSS_Y, s * zc, 0.5, 0.5, 10.6, `#e2e2de`);
            }
          root.add(g);
          wings.push(g);
        }
        // los mástiles y cajas giran con su grupo: se reparten entre los dos lados
        const mastMesh = masts.mesh(extMat);
        mastMesh.position.set(-TRUSS_X, -TRUSS_Y, 0);
        // los dos grupos giran igual alrededor de la viga, así que basta con uno
        wings[1].add(mastMesh);

        // Etiquetas de cada módulo (dentro)
        const labels = new T.Group();
        for (const [t, sub, x, z] of [
          [`Zvezda`, `Módulo de servicio ruso`, -24, 0],
          [`Zarya`, `Bloque de carga y energía`, -11, 0],
          [`Unity`, `Nodo 1, el cruce`, 0, 0],
          [`Destiny`, `Laboratorio de Estados Unidos`, 6, 0],
          [`Harmony`, `Nodo 2 y camarotes`, 14.85, 0],
          [`Columbus`, `Laboratorio europeo`, 14.85, 5.6],
          [`Kibo`, `Laboratorio japonés`, 14.85, -7.6],
          [`Tranquility`, `Nodo 3, ejercicio y aseo`, 0, -5.4],
          [`Cupola`, `Siete ventanas a la Tierra`, 0, -9.4],
          [`Quest`, `Esclusa para salir al espacio`, 0, 5],
          [`Dragon`, `Nave acoplada delante`, 19.6, 0],
        ]) {
          // unos 2,6 m de ancho, por encima de la cabeza del paseante y bajo el techo
          const sp = label(t, sub, 2.6 / K);
          sp.position.set(x, 0.62, z);
          labels.add(sp);
        }
        root.add(labels);
        // Etiqueta grande fuera, sobre la viga
        const outLabel = label(`Estación Espacial Internacional`, `Viga de 109 m y ocho alas solares`, 6);
        outLabel.position.set(TRUSS_X, TRUSS_Y + 5, -3);
        root.add(outLabel);

        // Cosas que flotan (ingravidez)
        const floaters = [];
        const fm = new T.MeshBasicMaterial({ color: new T.Color(`#8fd0ff`), transparent: !0, opacity: 0.8 });
        for (const [x, y, z, r, h] of [
          [4.2, 0.35, -0.3, 0.09, null],
          [9.3, 0.1, 0.4, 0.07, `#ff9a3c`],
          [-8, 0.4, 0.3, 0.1, `#e8e0c8`],
          [14.85, 0.3, 6.5, 0.08, `#ffd23c`],
          [0.2, 0.45, -3.6, 0.08, null],
          [-22, 0.3, 0.2, 0.09, `#c33`],
        ]) {
          const m = new T.Mesh(new T.SphereGeometry(r, 10, 8), h ? new T.MeshBasicMaterial({ color: new T.Color(h) }) : fm);
          m.position.set(x, y, z);
          m.userData.base = [x, y, z, rnd() * 6];
          root.add(m);
          floaters.push(m);
        }

        // La Tierra, las nubes, el halo de la atmósfera, las estrellas y el Sol
        const tex = earthTextures();
        const earth = new T.Mesh(new T.SphereGeometry(1100, 96, 48), new T.MeshLambertMaterial({ map: tex.land, emissive: new T.Color(`#04070f`) }));
        earth.position.set(S.x, S.y - 1200, S.z);
        earth.rotation.set(0.4, 0, 0.2);
        const clouds = new T.Mesh(new T.SphereGeometry(1104, 64, 32), new T.MeshLambertMaterial({ map: tex.clouds, transparent: !0, depthWrite: !1 }));
        clouds.position.copy(earth.position);
        const halo = new T.Mesh(
          new T.SphereGeometry(1122, 64, 32),
          new T.ShaderMaterial({
            transparent: !0,
            depthWrite: !1,
            blending: T.AdditiveBlending,
            vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
            fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - max(dot(vN, vV), 0.0); float a = pow(f, 3.0); gl_FragColor = vec4(vec3(0.35,0.62,1.0) * a * 1.4, a); }`,
          }),
        );
        halo.position.copy(earth.position);
        scene.add(earth, clouds, halo);
        {
          const N = 2400,
            pos = new Float32Array(N * 3),
            siz = new Float32Array(N);
          for (let i = 0; i < N; i++) {
            const u = rnd() * 2 - 1,
              t = rnd() * Math.PI * 2,
              r = Math.sqrt(1 - u * u),
              R = 1300;
            pos[i * 3] = S.x + Math.cos(t) * r * R;
            pos[i * 3 + 1] = S.y + u * R;
            pos[i * 3 + 2] = S.z + Math.sin(t) * r * R;
            siz[i] = 1 + rnd() * rnd() * 3.2;
          }
          const g = new T.BufferGeometry();
          g.setAttribute(`position`, new T.BufferAttribute(pos, 3));
          g.setAttribute(`size`, new T.BufferAttribute(siz, 1));
          const stars = new T.Points(
            g,
            new T.ShaderMaterial({
              transparent: !0,
              depthWrite: !1,
              vertexShader: `attribute float size; void main(){ gl_PointSize = size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
              fragmentShader: `void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(c)); gl_FragColor = vec4(vec3(0.92,0.95,1.0), a); }`,
            }),
          );
          stars.frustumCulled = !1;
          scene.add(stars);
        }
        const sunDir = norm([0.62, 0.42, -0.66]);
        {
          const cv = document.createElement(`canvas`);
          cv.width = cv.height = 128;
          const g = cv.getContext(`2d`);
          if (g?.createRadialGradient) {
            const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
            gr.addColorStop(0, `rgba(255,255,255,1)`);
            gr.addColorStop(0.18, `rgba(255,250,230,0.95)`);
            gr.addColorStop(0.45, `rgba(255,220,160,0.25)`);
            gr.addColorStop(1, `rgba(255,200,120,0)`);
            g.fillStyle = gr;
            g.fillRect(0, 0, 128, 128);
          }
          const sun = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: !0, depthWrite: !1, blending: T.AdditiveBlending }));
          sun.position.set(S.x + sunDir[0] * 1250, S.y + sunDir[1] * 1250, S.z + sunDir[2] * 1250);
          sun.scale.set(150, 150, 1);
          scene.add(sun);
        }
        // Luces: el Sol, el reflejo azul de la Tierra y un relleno suave
        const L1 = new T.PointLight(0xfff4e0, 2.7, 0, 0),
          L2 = new T.PointLight(0x6f9fff, 0.7, 0, 0),
          L3 = new T.PointLight(0xc8d4ff, 0.45, 0, 0);
        L1.position.set(S.x + sunDir[0] * 3000, S.y + sunDir[1] * 3000, S.z + sunDir[2] * 3000);
        L2.position.set(S.x, S.y - 3000, S.z);
        L3.position.set(S.x - sunDir[0] * 3000, S.y + 800, S.z - sunDir[2] * 3000);
        scene.add(L1, L2, L3);
        // la escena que dibuja el juego mientras se está aquí
        const alt = new (Object.getPrototypeOf(E.api.lv.scene()).constructor)();
        alt.background = new T.Color(`#000005`);
        alt.add(scene);
        const tris = ext.tris + shell.tris + inn.tris + crew.tris + masts.tris + panelTris + 96 * 48 * 2 + 64 * 32 * 4 + 6 * 80;
        return { alt, root, shellMesh, innMesh, crewMesh, labels, outLabel, earth, clouds, wings, floaters, tris };
      }

      // ---------------------------------------------------------------- a bordo
      let on = !1,
        cur = null;
      const W = (R) => ({ x: S.x + R.cx * K, y: S.y + R.y * K, z: S.z + R.cz * K, yaw: 0, hx: R.hx * K, hz: R.hz * K });
      function setMode(inside) {
        if (!built) return;
        built.shellMesh.visible = !inside;
        built.innMesh.visible = inside;
        built.crewMesh.visible = inside;
        built.labels.visible = inside;
        built.outLabel.visible = !inside;
        for (const f of built.floaters) f.visible = inside;
      }
      function board(R, at, face) {
        const L = lv();
        if (!L?.deck) return !1;
        const o = W(R);
        o.at = at && [at[0] * K, at[1] * K];
        Number.isFinite(face) && (o.face = face);
        // Dentro, la cubierta es un pasillo de 4,2 m de alto con techo: la cámara se queda
        // dentro (justo bajo el techo y sin tocar los bastidores), mira desde 2,2 m, por
        // encima de la cabeza del paseante, y puede alejarse hasta 5 m por detrás.
        if (R.inside) o.room = { top: (1.05 - FLOOR) * K - 0.3, pad: 0.7, eye: 2.2, far: 5, pitch: [-0.45, 0.2] };
        if (!L.deck(o)) return !1;
        cur = R;
        setMode(R.inside);
        return !0;
      }
      function arrive() {
        on = !0;
        if (board(RECTS[0], [-2 - RECTS[0].cx, 0], Math.PI / 2)) say(`Te damos la bienvenida a la Estación Espacial Internacional, a 400 km sobre la Tierra. En Quest puedes ponerte el traje y salir fuera.`);
        else on = !1;
      }
      // ---------------------------------------------------------------- paseo espacial
      // En la esclusa Quest se pone uno el traje y sale flotando. El juego lo mueve como en la
      // aldea asolagada (deck «libre»: subir, bajar y avanzar), sin suelo. Un cable de seguridad va
      // de la argolla de la esclusa a la espalda: se ve, se tensa y no deja ir más lejos de LARGO.
      // Para no atravesar la estación, la primera vez se apunta en una rejilla por dónde pasa su casco.
      const paseo = (() => {
        const REJ = 0.9, // lado de la casilla
          LARGO = 62,
          A = { x: S.x, y: S.y - 0.2 * K, z: S.z + 8.05 * K }, // la argolla, en la tapa de Quest
          SALE = [0, -1.1, 10.4]; // donde se aparece al salir (medidas de la estación)
        let rejilla = null,
          fuera = !1,
          traje = null,
          cable = null,
          vy = 0,
          reloj = 0,
          tirante = 0,
          avisado = !1,
          oculto = [];
        const llave = (x, y, z) => (Math.floor(x / REJ) + 200) * 1e6 + (Math.floor(y / REJ) + 200) * 1e3 + Math.floor(z / REJ) + 200;
        function apuntar() {
          rejilla = new Set();
          const v = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
          built.root.updateWorldMatrix(!0, !0);
          const mira = (o) => {
            if (o === built.innMesh || o === built.crewMesh || o === built.labels || o === built.outLabel || built.floaters.includes(o) || o.isSprite) return;
            const g = o.isMesh && o.geometry,
              P = g?.attributes?.position;
            if (P) {
              const n = g.index?.count ?? P.count;
              for (let i = 0; i + 2 < n; i += 3) {
                for (let k = 0; k < 3; k++) (v[k].fromBufferAttribute(P, g.index ? g.index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld), (v[k].x -= S.x), (v[k].y -= S.y), (v[k].z -= S.z));
                const [a, b, c] = v,
                  m = Math.min(260, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c)) / (REJ * 0.6)) || 1),
                  w = Math.min(260, Math.ceil(Math.max(b.distanceTo(c), a.distanceTo(b)) / (REJ * 0.6)) || 1);
                for (let p = 0; p <= m; p++)
                  for (let q = 0; q <= w; q++) {
                    const f = p / m,
                      h = (q / w) * f,
                      e = 1 - f;
                    rejilla.add(llave(a.x * e + b.x * (f - h) + c.x * h, a.y * e + b.y * (f - h) + c.y * h, a.z * e + b.z * (f - h) + c.z * h));
                  }
              }
            }
            o.children.forEach(mira);
          };
          mira(built.root);
        }
        // ¿se cabe con el traje? (los pies en x, y, z del mundo)
        const cabe = (x, y, z) => {
          ((x -= S.x), (y -= S.y), (z -= S.z));
          for (const h of [0.1, 0.95, 1.8]) for (const [a, b] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]]) if (rejilla.has(llave(x + a, y + h, z + b))) return !1;
          return !0;
        };
        const libre = {
          cam: null,
          peso: 0,
          suelo(e, pos) {
            // el cable no da más de sí: se resbala por la esfera en vez de quedarse clavado
            const v = new T.Vector3(e.x - A.x, pos.y - A.y, e.z - A.z),
              h = Math.hypot(v.x, v.z),
              max = Math.sqrt(Math.max(0, LARGO * LARGO - v.y * v.y));
            if (h > max) (tirante = 1, (v.x *= max / h), (v.z *= max / h));
            return new T.Vector3(A.x + v.x, pos.y, A.z + v.z);
          },
          puede: (e) => cabe(e.x, e.y, e.z),
          tapa: (x, y, z) => rejilla.has(llave(x - S.x, y - S.y, z - S.z)),
          nadar(sube, dt, anda, f) {
            dt = Math.min(dt, 0.1);
            reloj += dt;
            sube = Math.max(-1, Math.min(1, sube + (E._mano?.() ?? 0)));
            const calma = !!lv()?.calm?.();
            // sin peso: arranca y frena despacio, y quieto se mece un poco
            vy += (sube * 2.6 + (sube || calma ? 0 : Math.cos(reloj * 0.8) * 0.09) - vy) * (1 - Math.exp(-dt * 1.8));
            const y = f.pos.y + vy * dt,
              h = Math.hypot(f.pos.x - A.x, f.pos.z - A.z),
              max = Math.sqrt(Math.max(0, LARGO * LARGO - h * h));
            if (Math.abs(y - A.y) > max) ((tirante = 1), (vy = 0));
            else if (cabe(f.pos.x, y, f.pos.z)) f.pos.y = y;
            else vy *= -0.2;
            libre.peso += (0.42 + (calma ? 0 : 0.1 * Math.sin(reloj * 0.9)) - libre.peso) * Math.min(1, dt * 3);
          },
        };
        // el traje va colgado de la propia figura, para que se mueva con ella; el casco es
        // transparente y dentro se ve la cara y el sombrero de siempre
        function vestir(si) {
          const L = lv(),
            raiz = built.alt.children.find((o) => o.name === `Viajero`) ?? L.scene().children.find((o) => o.name === `Viajero`);
          if (!si) {
            for (const o of oculto) o.visible = !0;
            traje?.forEach((o) => o.removeFromParent());
            return ((oculto = []), (traje = null));
          }
          const cuerpo = raiz?.children[0]?.children;
          if (!cuerpo || traje) return;
          const Sh = L.pet.Shape,
            mat = L.pet.mats?.lit ?? new T.MeshLambertMaterial({ vertexColors: !0 }),
            BL = `#f4f4ef`,
            GR = `#b9bfc6`,
            RO = `#d8452f`;
          traje = [];
          const pon = (en, fn, m = mat) => {
            const s = new Sh();
            fn(s);
            const o = new T.Mesh(s.build(m, !1).geometry, m);
            (en.add(o), traje.push(o));
            return o;
          };
          const quita = (o) => o && (oculto.push(o), (o.visible = !1));
          const [torso, p1, p2] = cuerpo;
          torso.children.forEach((o, i) => i !== 1 && o.isMesh && i !== 3 && i !== 4 && quita(o));
          pon(torso, (s) => {
            s.oval([0, 0.12, 0], [0.34, 0.36, 0.27], BL, void 0, 16).oval([0, -0.12, 0], [0.3, 0.18, 0.25], BL, void 0, 14);
            s.box([0, 0.12, 0.27], [0.3, 0.22, 0.08], GR).box([-0.07, 0.15, 0.32], [0.06, 0.06, 0.02], RO).box([0.05, 0.15, 0.32], [0.1, 0.05, 0.02], `#4aa3d8`).box([0, 0.07, 0.32], [0.2, 0.025, 0.02], `#3a4250`);
            // mochila con las bombonas y la argolla del cable
            s.box([0, 0.16, -0.34], [0.52, 0.62, 0.24], BL).box([0, 0.38, -0.47], [0.4, 0.08, 0.02], RO).box([0, 0.05, -0.47], [0.3, 0.2, 0.02], GR);
            for (const e of [-1, 1]) s.pole([e * 0.16, -0.12, -0.42], [e * 0.16, -0.28, -0.42], 0.05, 0.03, GR, 8);
            s.ring([0, -0.1, -0.5], 0.06, 0.018, `#e8b84a`, void 0, 12);
            s.ring([0, 0.4, 0], 0.3, 0.05, GR, [Math.PI / 2, 0, 0], 22);
            // bandera de Evergrove: una hoja
            s.oval([0.2, 0.3, 0.2], [0.05, 0.03, 0.02], `#4f8f5a`, [0, 0.6, 0.5], 8);
          });
          for (const i of [3, 4]) {
            const b = torso.children[i];
            b && pon(b, (s) => (s.oval([0, -0.14, 0.01], [0.13, 0.24, 0.13], BL, void 0, 12), s.ring([0, -0.3, 0.02], 0.1, 0.03, RO, [Math.PI / 2, 0, 0], 14), s.oval([0, -0.4, 0.03], [0.11, 0.12, 0.12], GR, void 0, 10)));
          }
          for (const p of [p1, p2]) p && (p.children.forEach((o, i) => i < 2 && quita(o)), pon(p, (s) => (s.oval([0, -0.16, 0], [0.14, 0.24, 0.15], BL, void 0, 12), s.ring([0, -0.36, 0], 0.12, 0.03, RO, [Math.PI / 2, 0, 0], 14), s.oval([0, -0.47, 0.04], [0.14, 0.11, 0.2], GR, void 0, 12))));
          const casco = new T.Mesh(new T.SphereGeometry(0.6, 28, 20), new T.ShaderMaterial({
              transparent: !0,
              depthWrite: !1,
              // cristal: casi nada de frente y más claro hacia el borde
              vertexShader: `varying float vB; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vB=1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz))); gl_Position=projectionMatrix*p; }`,
              fragmentShader: `varying float vB; void main(){ gl_FragColor=vec4(mix(vec3(.62,.78,.95),vec3(1.),vB*vB),.1+.75*vB*vB*vB); }`,
            }));
          (casco.position.set(0, 0.76, 0), casco.scale.set(1, 0.95, 1), torso.add(casco), traje.push(casco));
          // dos brillos en el cristal, que es lo que hace que se lea como cristal
          const br = new T.MeshBasicMaterial({ color: 0xffffff, transparent: !0, opacity: 0.55, depthWrite: !1 });
          for (const [x, y, r] of [[-0.32, 1.06, 0.075], [-0.41, 0.9, 0.04]]) {
            const m = new T.Mesh(new T.SphereGeometry(r, 10, 8), br);
            (m.position.set(x, y, 0.36), m.scale.set(1, 1.4, 0.3), torso.add(m), traje.push(m));
          }
        }
        // el cable: un tubo fino que se rehace en cada fotograma
        const N = 44,
          L5 = 5;
        function ponCable(si) {
          if (!si) return (cable?.removeFromParent(), void 0);
          if (!cable) {
            const g = new T.BufferGeometry(),
              I = [];
            g.setAttribute(`position`, new T.BufferAttribute(new Float32Array((N + 1) * L5 * 3), 3));
            g.setAttribute(`normal`, new T.BufferAttribute(new Float32Array((N + 1) * L5 * 3), 3));
            for (let i = 0; i < N; i++) for (let k = 0; k < L5; k++) {
              const a = i * L5 + k,
                b = i * L5 + ((k + 1) % L5);
              I.push(a, a + L5, b, b, a + L5, b + L5);
            }
            g.setIndex(I);
            cable = new T.Group();
            const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: 0xff9a3c, emissive: 0x5a2a08, side: 2 }));
            m.frustumCulled = !1;
            const arg = new T.Mesh(new T.TorusGeometry(0.34, 0.07, 8, 20), new T.MeshLambertMaterial({ color: 0xffcf4a, emissive: 0x4a3408 }));
            arg.position.set(A.x, A.y, A.z + 0.1);
            cable.add(m, arg);
          }
          built.alt.add(cable);
        }
        const a = new T.Vector3(),
          b = new T.Vector3(),
          c = new T.Vector3(),
          u = new T.Vector3(),
          n1 = new T.Vector3(),
          n2 = new T.Vector3();
        function tira(p) {
          const g = cable.children[0].geometry,
            P = g.attributes.position,
            Q = g.attributes.normal;
          a.set(A.x, A.y, A.z + 0.35);
          b.set(p.x - Math.sin(p.yaw) * 0.5, p.y + 0.55, p.z - Math.cos(p.yaw) * 0.5);
          const d = a.distanceTo(b),
            flojo = Math.sqrt(Math.max(0, 1 - (d / LARGO) ** 2)) * Math.min(5, 1 + d * 0.16);
          const en = (t, o) => {
            const s = Math.sin(t * Math.PI);
            return o.set(a.x + (b.x - a.x) * t + Math.sin(t * 9 + reloj * 0.5) * 0.35 * flojo * s, a.y + (b.y - a.y) * t + Math.sin(t * 6.3 + reloj * 0.4) * 0.5 * flojo * s, a.z + (b.z - a.z) * t + (0.9 * flojo + Math.cos(t * 7 + reloj * 0.3) * 0.3 * flojo) * s);
          };
          for (let i = 0; i <= N; i++) {
            en(i / N, c);
            en(Math.min(1, (i + 1) / N), u).sub(c);
            u.lengthSq() < 1e-8 && u.set(0, 0, 1);
            u.normalize();
            n1.set(0, 1, 0).cross(u);
            n1.lengthSq() < 1e-4 && n1.set(1, 0, 0);
            n1.normalize();
            n2.crossVectors(u, n1);
            for (let k = 0; k < L5; k++) {
              const w = (k / L5) * Math.PI * 2,
                x = n1.x * Math.cos(w) + n2.x * Math.sin(w),
                y = n1.y * Math.cos(w) + n2.y * Math.sin(w),
                z = n1.z * Math.cos(w) + n2.z * Math.sin(w);
              P.setXYZ(i * L5 + k, c.x + x * 0.055, c.y + y * 0.055, c.z + z * 0.055);
              Q.setXYZ(i * L5 + k, x, y, z);
            }
          }
          P.needsUpdate = Q.needsUpdate = !0;
        }
        // tres cosas que se les escaparon a los astronautas, flotando cerca
        const COSAS = [
          { t: `la llave inglesa`, p: [-6, 5, 13] },
          { t: `un guante`, p: [9, -6, 11] },
          { t: `la foto de un perro con casco`, p: [2, 11, 15] },
        ];
        let sueltas = null;
        function ponCosas() {
          if (sueltas) return;
          const m = (h, e = 0) => new T.MeshLambertMaterial({ color: h, emissive: e });
          sueltas = COSAS.map((o, i) => {
            const g = new T.Group();
            if (i === 0) {
              const q = new T.Mesh(new T.BoxGeometry(0.12, 0.8, 0.07), m(0xd6dade, 0x30343a)),
                w = new T.Mesh(new T.TorusGeometry(0.16, 0.06, 8, 14, 4.6), m(0xd6dade, 0x30343a));
              (w.position.set(0, 0.52, 0), (w.rotation.z = 2.4), g.add(q, w));
            } else if (i === 1) {
              g.add(new T.Mesh(new T.SphereGeometry(0.24, 12, 10), m(0xf4f4ef, 0x303030)));
              for (let k = 0; k < 4; k++) {
                const d = new T.Mesh(new T.CylinderGeometry(0.055, 0.06, 0.26, 8), m(0xf4f4ef, 0x303030));
                (d.position.set(-0.15 + k * 0.1, 0.28, 0), g.add(d));
              }
              const p = new T.Mesh(new T.TorusGeometry(0.17, 0.05, 8, 16), m(0xd8452f, 0x300a06));
              ((p.rotation.x = Math.PI / 2), (p.position.y = -0.2), g.add(p));
            } else {
              const v = document.createElement(`canvas`);
              v.width = v.height = 128;
              const x = v.getContext?.(`2d`);
              if (x) {
                ((x.fillStyle = `#fffdf6`), x.fillRect(0, 0, 128, 128), (x.fillStyle = `#1d2a44`), x.fillRect(10, 10, 108, 88));
                const o = (h, a, b, c, d) => ((x.fillStyle = h), x.beginPath(), x.ellipse(a, b, c, d, 0, 0, 7), x.fill());
                (o(`#cfe6ff`, 64, 56, 38, 38), o(`#b9763e`, 64, 60, 24, 22), o(`#7a4a26`, 43, 54, 8, 16), o(`#7a4a26`, 85, 54, 8, 16), o(`#fff3dc`, 64, 69, 13, 10), o(`#17110f`, 55, 55, 3.5, 4.5), o(`#17110f`, 73, 55, 3.5, 4.5), o(`#17110f`, 64, 64, 5, 3.5));
              }
              const t = new T.CanvasTexture(v);
              ((t.colorSpace = T.SRGBColorSpace ?? `srgb`), g.add(new T.Mesh(new T.PlaneGeometry(0.8, 0.8), new T.MeshBasicMaterial({ map: t, side: 2 }))));
            }
            g.position.set(S.x + o.p[0] * K, S.y + o.p[1] * K, S.z + o.p[2] * K);
            built.alt.add(g);
            return g;
          });
        }
        const cerca = (p) => {
          let m = null;
          sueltas?.forEach((g, i) => {
            const d = Math.hypot(p.x - g.position.x, p.y + 1 - g.position.y, p.z - g.position.z);
            g.visible && d < 3.4 && (!m || d < m.d) && (m = { i, d });
          });
          return m;
        };
        return {
          libre,
          LARGO,
          A,
          get on() {
            return fuera;
          },
          get casillas() {
            return rejilla?.size ?? 0;
          },
          sal() {
            if (!on || fuera) return !1;
            rejilla || apuntar();
            const o = { x: A.x, y: S.y + SALE[1] * K, z: A.z, yaw: 0, hx: LARGO * 2, hz: LARGO * 2, at: [0, SALE[2] * K - (A.z - S.z)], face: 0.5, room: { top: 400, pad: 400, eye: 1.5, far: 6.4, pitch: [-0.75, 1.1] }, libre };
            if (!lv()?.deck?.(o)) return !1;
            ((cur = { id: `paseo`, inside: !1, hx: 0, hz: 0, cx: 0, cz: 0 }), (fuera = !0), (vy = 0), (libre.peso = 0), (avisado = !1));
            (setMode(!1), vestir(!0), ponCable(!0), ponCosas());
            return !0;
          },
          fin() {
            if (!fuera) return;
            ((fuera = !1), vestir(!1), ponCable(!1));
          },
          tick(dt, p) {
            if (!fuera) return;
            if (cur?.id !== `paseo` || !on || !p?.deck) return this.fin();
            tira(p);
            sueltas?.forEach((g, i) => ((g.rotation.x += dt * (0.2 + i * 0.07)), (g.rotation.y += dt * 0.3)));
            if (tirante) {
              tirante = 0;
              if (!avisado) ((avisado = !0), say(`El cable no da más de sí. Tira de ti con suavidad: de aquí no te vas flotando.`));
            }
          },
          cerca,
          coge(p) {
            const m = cerca(p);
            if (!m) return;
            sueltas[m.i].visible = !1;
            const q = sueltas.filter((g) => g.visible).length;
            say(`Has recuperado ${COSAS[m.i].t}. ` + (q ? (q === 1 ? `Queda una cosa flotando por ahí.` : `Quedan dos cosas flotando por ahí.`) : `Era lo último. La tripulación te debe un café en polvo.`));
          },
        };
      })();
      // mientras se flota fuera se ven los botones de subir y bajar (fondos-aldea.js)
      E._flota = () => paseo.on;
      // de camino a la estación nadie da la vuelta al mundo (lvDaVuelta en evergrove.js)
      E._quieto = () => trip.active || trip.fading;
      // espacio en el que estaba el paseante en el último fotograma (antes del viaje)
      let lastSpace = null;
      E.bus.on(`iss`, () => {
        if (trip.active) return void trip.skip();
        try {
          const t0 = performance.now();
          built ??= build();
          E.iss.buildMs ??= Math.round(performance.now() - t0);
        } catch (e) {
          console.warn(`[Evergrove] estación espacial`, e);
          return;
        }
        // Desde la Tierra se sube en cápsula (salvo con «Reducir movimiento»); desde otros
        // sitios, o ya a bordo, se llega al momento.
        if (!on && lastSpace === `earth` && !lv()?.calm?.() && trip.start()) return;
        arrive();
      });
      E._alt = () => (trip.active ? trip.view() : on && built && E.player()?.deck ? built.alt : null);

      // ---------------------------------------------------------------- el viaje
      // Unos 7,7 s: despegue de una cápsula de tripulación genérica (sin logotipos) sobre su
      // cohete, del cielo azul al negro del espacio; luego la aproximación a la estación y el
      // atraque en el puerto de arriba de Harmony; y un fundido al pasillo de llegada. Se
      // salta con un toque o una tecla. El juego sigue dibujando su escena alternativa
      // (E._alt): mientras dura el viaje es la de este plugin y la cámara la mueve él.
      // El paseante espera en tierra bajo la estación (muy lejos de lo que se ve).
      const trip = (() => {
        const LO = { x: S.x, y: 5000, z: S.z }, // plataforma de lanzamiento, lejos de todo
          DOCK = [14.85, 2.2 + 0.12, 0], // puerto cenital de Harmony (coordenadas propias)
          T_SWAP = 3.25,
          T_ARRIVE = 7.2,
          T_END = 7.7;
        let res = null,
          active = !1,
          fading = !1,
          t = 0,
          shield = null,
          cam = null,
          scene = null;
        const eye = new T.Vector3(),
          look = new T.Vector3(),
          tmp = new T.Vector3();
        const sm = (a, b, x) => {
          const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
          return k * k * (3 - 2 * k);
        };
        const mix = (a, b, k) => a + (b - a) * k;
        function make() {
          const Scene = Object.getPrototypeOf(E.api.lv.scene()).constructor;
          const lam = (h, em) => new T.MeshLambertMaterial({ color: new T.Color(h), emissive: new T.Color(em ?? `#000000`) });
          const cylY = (rt, rb, y0, y1, m, seg = 24) => {
            const g = new T.CylinderGeometry(rt, rb, y1 - y0, seg);
            const o = new T.Mesh(g, m);
            o.position.y = (y0 + y1) / 2;
            return o;
          };
          // Cápsula: punta (anillo de atraque) en el origen apuntando a +y, cuerpo hacia -y.
          const WHITE = lam(`#eeeeec`, `#202224`),
            DARKM = lam(`#2b2d31`),
            METALM = lam(`#9aa0a6`, `#111111`),
            capsule = new T.Group();
          capsule.add(
            cylY(0.6, 0.66, -0.35, 0, METALM, 18),
            cylY(0.8, 1.85, -2.75, -0.35, WHITE),
            cylY(1.06, 1.16, -1.05, -0.85, DARKM), // franja de ventanas
            cylY(1.86, 1.86, -2.95, -2.75, DARKM), // escudo térmico
            cylY(1.85, 1.85, -5.3, -2.95, WHITE),
          );
          {
            // células solares en media vuelta del maletero
            const g = new T.CylinderGeometry(1.87, 1.87, 1.6, 24, 1, !0, 0, Math.PI);
            const o = new T.Mesh(g, lam(`#1d2a44`, `#060a14`));
            o.position.y = -4.2;
            capsule.add(o);
          }
          capsule.name = `Cápsula`;
          // Cohete: una etapa blanca bajo el maletero, con tobera y llama.
          const rocket = new T.Group();
          rocket.add(cylY(1.85, 1.85, -44, -5.4, WHITE), cylY(1.87, 1.87, -9, -7.4, DARKM), cylY(1.0, 1.55, -46.2, -44, METALM, 16));
          const plume = new T.Mesh(
            new T.CylinderGeometry(0.9, 2.6, 26, 16, 1, !0),
            new T.MeshBasicMaterial({ color: new T.Color(`#ffb45a`), transparent: !0, opacity: 0.85, depthWrite: !1, blending: T.AdditiveBlending }),
          );
          plume.geometry.translate(0, -13, 0);
          plume.position.y = -46.2;
          rocket.add(plume);
          // Escena del despegue: cielo, suelo, torre, luces.
          const launch = new Scene();
          launch.background = new T.Color(`#000000`);
          const skyU = { k: { value: 0 }, dip: { value: 0 } };
          const sky = new T.Mesh(
            new T.SphereGeometry(900, 32, 16),
            new T.ShaderMaterial({
              side: 1,
              depthWrite: !1,
              depthTest: !1,
              uniforms: skyU,
              vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
              fragmentShader: `uniform float k,dip;varying vec3 vD;
  float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  void main(){
   vec3 d=normalize(vD);float h=d.y+dip;
   vec3 air=mix(vec3(.62,.79,.95),vec3(.16,.38,.8),smoothstep(0.,.55,h));
   vec3 spc=vec3(.004,.006,.016)+vec3(.25,.5,1.)*exp(-h*h*1500.)*.9+vec3(.12,.25,.6)*exp(-max(h,0.)*40.)*.35;
   float st=step(.9975,h3(floor(d*260.)))*smoothstep(.0,.06,h)*k;
   vec3 sk=mix(air,spc,k)+st;
   vec3 gr=mix(vec3(.36,.44,.33),mix(vec3(.08,.2,.42),vec3(.75,.8,.86),step(.62,h3(floor(d*vec3(60.,9.,60.))))*.6),k);
   gr=mix(gr,mix(vec3(.78,.86,.95),vec3(.42,.62,1.),k),exp(h*mix(28.,70.,k)));
   gl_FragColor=vec4(h>0.?sk:gr,1.);
   #include <colorspace_fragment>
  }`,
            }),
          );
          sky.renderOrder = -10;
          sky.frustumCulled = !1;
          const ground = new T.Mesh(new T.CircleGeometry(1100, 48), lam(`#6b7a5e`));
          ground.rotation.x = -Math.PI / 2;
          ground.position.set(LO.x, LO.y, LO.z);
          const tower = new T.Group();
          tower.add(cylY(2.2, 2.2, 0, 56, lam(`#7d6f62`), 4));
          const arm = cylY(0.5, 0.5, -2.8, 2.8, lam(`#7d6f62`), 4);
          arm.rotation.z = Math.PI / 2;
          arm.position.set(-2.8, 50, 0);
          tower.add(arm);
          tower.position.set(LO.x + 7.5, LO.y, LO.z);
          const sun = new T.PointLight(0xfff2dc, 2.4, 0, 0),
            fill = new T.PointLight(0x9fbcff, 0.9, 0, 0);
          sun.position.set(LO.x + 3000, LO.y + 2600, LO.z + 2200);
          fill.position.set(LO.x - 3000, LO.y + 400, LO.z - 1800);
          launch.add(sky, ground, tower, rocket, sun, fill);
          return { launch, sky, skyU, capsule, rocket, plume };
        }
        // Fundidos a negro: una capa encima del juego que también recoge el toque para saltar.
        function makeShield() {
          const d = document.createElement(`div`);
          d.className = `lv-viaje-iss`;
          d.style.cssText = `position:fixed;inset:0;z-index:30;background:#000;opacity:1;pointer-events:auto;touch-action:none`;
          const hint = document.createElement(`div`);
          hint.textContent = `Toca para saltar`;
          hint.style.cssText = `position:absolute;right:18px;bottom:16px;color:#fff;opacity:.6;font:13px system-ui,sans-serif;pointer-events:none`;
          d.append?.(hint);
          d.addEventListener?.(`pointerdown`, (e) => (e.preventDefault?.(), skip()));
          return d;
        }
        const onKey = (e) => !e.repeat && skip();
        function start() {
          if (active || fading || !built) return !1;
          try {
            res ??= make();
          } catch (e) {
            console.warn(`[Evergrove] viaje a la estación`, e);
            return !1;
          }
          active = !0;
          t = 0;
          scene = res.launch;
          res.launch.add(res.capsule);
          res.capsule.scale.setScalar(1);
          res.capsule.rotation.set(0, 0, 0);
          setMode(!1);
          built.outLabel.visible = !1;
          // alas solares planas, para que ninguna se cruce con la cámara de la llegada
          for (const w of built.wings) w.rotation.z = 0;
          try {
            shield ??= makeShield();
            shield.style.opacity = `1`;
            shield.style.pointerEvents = `auto`;
            shield.isConnected || (E.ui?.app ?? document.body).append(shield);
            globalThis.addEventListener?.(`keydown`, onKey, !0);
          } catch {}
          lv()?.chime?.();
          tick(0);
          return !0;
        }
        function skip() {
          // un instante de gracia para que el mismo toque que abrió el viaje no lo salte
          if (active && t > 0.35 && t < T_ARRIVE - 0.3) t = T_ARRIVE - 0.3;
        }
        function stopListening() {
          try {
            globalThis.removeEventListener?.(`keydown`, onKey, !0);
          } catch {}
        }
        function finish(arrived) {
          active = !1;
          stopListening();
          res?.capsule.removeFromParent();
          scene = null;
          if (!arrived) {
            fading = !1;
            shield?.remove?.();
            on || setMode(!0);
          }
        }
        // posición de la cápsula y la cámara en cada momento
        function tick(dt) {
          if (fading) {
            t += dt;
            shield && (shield.style.opacity = String(Math.max(0, 1 - (t - T_ARRIVE) / (T_END - T_ARRIVE))));
            if (t >= T_END) {
              fading = !1;
              shield?.remove?.();
            }
            return;
          }
          if (!active) return;
          t += dt;
          const p = E.player();
          // si el paseante se va a otro sitio a medias (mapa, casa…), el viaje se acaba
          if (!p || p.space !== `earth` || p.inside || p.deck || Math.hypot(p.x - S.x, p.z - S.z) > 80) return void finish(!1);
          const op =
            t < 0.45 ? 1 - t / 0.45 : t < T_SWAP - 0.25 ? 0 : t < T_SWAP ? (t - T_SWAP + 0.25) / 0.25 : t < T_SWAP + 0.25 ? 1 - (t - T_SWAP) / 0.25 : t < T_ARRIVE - 0.3 ? 0 : Math.min(1, (t - T_ARRIVE + 0.3) / 0.3);
          shield && (shield.style.opacity = String(op), (shield.style.pointerEvents = `auto`));
          const c = res.capsule;
          if (t < T_SWAP) {
            // Despegue: tras medio segundo de encendido sube cada vez más rápido.
            const a = Math.max(0, t - 0.5),
              hgt = 0.5 * 160 * a * a,
              base = 52;
            c.position.set(LO.x, LO.y + base + hgt, LO.z);
            // separación de la etapa a los 2,5 s: el cohete se queda atrás y se apaga
            const sep = Math.max(0, t - 2.5),
              r = res.rocket;
            r.position.set(LO.x + sep * 1.5, c.position.y - sep * sep * 90 - sep * 25, LO.z);
            r.rotation.z = sep * 0.25;
            res.plume.visible = sep === 0 && t > 0.15;
            res.plume.scale.set(1, Math.min(1, t / 0.6) * (0.9 + 0.12 * Math.sin(t * 61)), 1);
            const k = sm(0.9, 3.0, t);
            res.skyU.k.value = k;
            res.skyU.dip.value = 0.2 * k;
            const u = sm(0.2, 3.1, t);
            eye.set(c.position.x + mix(30, 9, u), c.position.y + mix(-32, 1.8, u), c.position.z + mix(38, 11, u));
            eye.y = Math.max(eye.y, LO.y + 2.5 + (t < 0.6 ? Math.sin(t * 70) * 0.04 : 0));
            look.set(c.position.x + mix(0, -6, u), c.position.y + mix(-15, -4.5, u), c.position.z + mix(0, -7, u));
            res.sky.position.copy(eye);
            if (scene !== res.launch) (scene = res.launch), res.launch.add(c);
          } else {
            // Aproximación por encima (como las cápsulas de verdad al puerto cenital) y atraque.
            if (scene !== built.alt) {
              scene = built.alt;
              built.alt.add(c);
              c.scale.setScalar(K);
              c.rotation.set(Math.PI, 0, 0); // la punta hacia Harmony
            }
            const s = Math.min(1, (t - T_SWAP) / 3.55),
              e = 1 - Math.pow(1 - s, 3),
              lx = DOCK[0] + mix(9, 0, e),
              ly = DOCK[1] + mix(34, 0, e),
              lz = DOCK[2] + mix(7, 0, e);
            c.position.set(S.x + lx * K, S.y + ly * K, S.z + lz * K);
            c.rotation.z = mix(0.35, 0, e);
            const u = sm(0, 1, s);
            const ex = mix(40, 27, u),
              ey = mix(20, 9, u),
              ez = mix(30, 17, u);
            eye.set(S.x + ex * K, S.y + ey * K, S.z + ez * K);
            tmp.set(S.x + DOCK[0] * K, S.y + DOCK[1] * K, S.z + DOCK[2] * K);
            look.copy(c.position).lerp(tmp, mix(0.15, 0.45, u));
            look.y -= 2;
          }
          if (t >= T_ARRIVE) {
            finish(!0);
            fading = !0;
            arrive();
            on || ((fading = !1), shield?.remove?.());
          }
        }
        return {
          get active() {
            return active;
          },
          get fading() {
            return fading;
          },
          get t() {
            return t;
          },
          start,
          skip,
          tick,
          cancel: () => active && finish(!1),
          // escena que dibuja el juego mientras dura el viaje; deja la cámara colocada
          view() {
            if (!active || !scene) return null;
            cam ??= lv()?.camera?.();
            if (cam) {
              cam.up.set(0, 1, 0);
              cam.position.copy(eye);
              cam.lookAt(look);
            }
            return scene;
          },
        };
      })();
      // Nombre del lugar en el rótulo de arriba: la estación y el módulo en el que se está.
      const ISS = `Estación Espacial Internacional`;
      function moduleAt(x, z) {
        if (!cur) return ``;
        if (cur.id === `paseo`) return `Paseo espacial`;
        if (!cur.inside) return `Viga exterior`;
        if (cur.id === `unity`) return z > 2.28 ? `Quest` : z < -9 ? `Cupola` : z < -2.28 ? `Tranquility` : `Unity`;
        if (cur.id === `harmony`) return z > 2.2 ? `Columbus` : z < -2.2 ? `Kibo` : `Harmony`;
        return x < -17.35 ? `Zvezda` : x < -4.75 ? `Zarya` : x < 2.75 ? `Unity` : x < 11.25 ? `Destiny` : x < 18.45 ? `Harmony` : `Dragon`;
      }
      E._place = () => {
        if (!on || !cur || !E.player()?.deck) return null;
        const q = E.iss.local();
        return q ? ISS + ` · ` + moduleAt(q.x / K, q.z / K) : ISS;
      };
      // API para otros plugins y pruebas
      E.iss = {
        get on() {
          return on;
        },
        get rect() {
          return cur?.id ?? null;
        },
        get module() {
          const q = on && cur ? E.iss.local() : null;
          return q ? moduleAt(q.x / K, q.z / K) : null;
        },
        get tris() {
          return built?.tris ?? 0;
        },
        scale: K,
        local() {
          const p = E.player();
          return p ? { x: p.x - S.x, y: p.y - S.y, z: p.z - S.z } : null;
        },
        paseo,
        outside: () => goOut(),
        inside: () => goIn(),
        // el viaje en cápsula desde la Tierra
        get trip() {
          return trip.active ? `viaje` : trip.fading ? `llegada` : null;
        },
        skipTrip: () => trip.skip(),
      };
      function goOut() {
        if (!on) return !1;
        const R = RECTS[3];
        return board(R, [0, -1.4], Math.PI);
      }
      function goIn() {
        if (!on) return !1;
        return board(RECTS[2], [0, 6.4 - RECTS[2].cz], 0);
      }
      const inside = (R, x, z, m = 0.02) => Math.abs(x - R.cx) <= R.hx + m && Math.abs(z - R.cz) <= R.hz + m;
      let t = 0;
      E.bus.on(`frame`, ({ dt, player }) => {
        // el viaje puede subir al paseante a bordo aquí mismo: entonces se vuelve a leer
        if (trip.active || trip.fading) (trip.tick(Math.min(0.1, dt || 0.016)), (player = E.player()));
        lastSpace = (player ?? E.player())?.space ?? null;
        paseo.tick(Math.min(0.1, dt || 0.016), player ?? E.player());
        // en la estación no hay bici, vuelo ni lápidas, y el minimapa no dice nada: esa columna se quita
        const rail = E.ui?.railRight,
          sin = on && E.player()?.deck ? `none` : ``;
        rail && rail.style.display !== sin && (rail.style.display = sin);
        if (!on) return;
        const p = player ?? E.player();
        if (!p || !p.deck || p.space !== `earth` || p.inside || Math.abs(p.x - S.x) > 300 || Math.abs(p.z - S.z) > 300) {
          on = !1;
          cur = null;
          paseo.fin();
          return;
        }
        t += dt || 0.016;
        // coordenadas propias de la estación (en metros reales, sin escalar)
        const x = (p.x - S.x) / K,
          z = (p.z - S.z) / K;
        // en los cruces se cambia de pasillo según hacia dónde se mire
        if (cur?.inside) {
          const alongZ = Math.abs(Math.cos(p.yaw)) > Math.abs(Math.sin(p.yaw));
          for (const R of RECTS) {
            // margen de 0,4 m (reales): las escotillas de los cruces miden 2 m y el carril pisable
            // es estrecho, así que se puede doblar sin estar justo en el centro (deck() lo recoloca)
            if (R === cur || !R.inside || !inside(R, x, z, 0.4)) continue;
            const zRect = R.hz > R.hx;
            if (zRect === alongZ) {
              board(R, [x - R.cx, z - R.cz]);
              break;
            }
          }
        }
        // la Tierra gira bajo la estación (una vuelta cada 90 minutos, acelerada) y las alas siguen al Sol
        if (built) {
          built.earth.rotation.x += (dt || 0.016) * 0.004;
          built.clouds.rotation.x = built.earth.rotation.x;
          built.clouds.rotation.y += (dt || 0.016) * 0.0006;
          const a = Math.sin(t * 0.05) * 0.5;
          for (const w of built.wings) w.rotation.z = a;
          for (const f of built.floaters) {
            const [bx, by, bz, ph] = f.userData.base;
            f.position.set(bx + Math.sin(t * 0.3 + ph) * 0.15, by + Math.sin(t * 0.5 + ph) * 0.12, bz + Math.cos(t * 0.27 + ph) * 0.1);
          }
        }
      });
      // Botones: salir al exterior desde Quest, volver dentro, volver a casa
      const dist = (pl, lx, lz, need) => (on && cur && cur.inside === need ? Math.hypot(pl.x - (S.x + lx * K), pl.z - (S.z + lz * K)) : 1 / 0);
      E.actions.add({
        id: `iss-salir`,
        radius: 1.3 * K,
        label: `Subir a la viga`,
        distance: (pl) => dist(pl, 0, 3.9, !0),
        run: () => goOut() && say(`Sales por la esclusa Quest y caminas por encima de la viga. Abajo, la Tierra.`),
      });
      E.actions.add({
        id: `iss-entrar`,
        radius: 2.2 * K,
        label: `Volver dentro por Quest`,
        distance: (pl) => (cur?.id === `viga` ? dist(pl, TRUSS_X, 0, !1) : 1 / 0),
        run: () => goIn() && say(`Vuelves a entrar por la esclusa Quest.`),
      });
      E.actions.add({
        id: `iss-traje`,
        radius: 1.7 * K,
        label: `Ponerte el traje y salir`,
        distance: (pl) => dist(pl, 0, 7.0, !0),
        run: () => paseo.sal() && say(matchMedia?.(`(pointer: coarse)`)?.matches ? `Traje puesto y cable enganchado. Muévete como siempre y usa «Subir» y «Bajar» para flotar.` : `Traje puesto y cable enganchado. Muévete como siempre; Espacio sube y C baja.`),
      });
      E.actions.add({
        id: `iss-coger`,
        radius: 3.4,
        label: `Cogerlo`,
        distance: (pl) => (paseo.on ? (paseo.cerca(pl)?.d ?? 1 / 0) : 1 / 0),
        run: () => paseo.coge(E.player()),
      });
      E.actions.add({
        id: `iss-esclusa`,
        radius: 4.6,
        label: `Volver a entrar`,
        distance: (pl) => (paseo.on ? Math.hypot(pl.x - paseo.A.x, pl.y + 1 - paseo.A.y, pl.z - paseo.A.z) : 1 / 0),
        run: () => (paseo.fin(), goIn() && say(`Cierras la esclusa y te quitas el casco. Qué silencio había ahí fuera.`)),
      });
      E.actions.add({
        id: `iss-casa`,
        radius: 1.8 * K,
        label: `Volver a la Tierra`,
        distance: (pl) => Math.min(dist(pl, -29.6, 0, !0), dist(pl, 19.6, 0, !0)),
        run: () => E.api?.go?.(`home`),
      });
    },
  });
})();
