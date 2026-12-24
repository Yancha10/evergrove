// Plugin: detalles de aldea
// ------------------------------------------------------------------------------
// Pequeñas cosas de la calle que hacen que Burgueira, O Viso, As Eiras y Belesar se
// sientan aldeas gallegas de verdad: farolas a la orilla del camino y faroles en las
// fachadas que se encienden al anochecer, cruceiros en los cruces, una fuente lavadoiro
// en cada pueblo, bancos de granito, buzones junto a las puertas, leña apilada contra
// la pared y algún gato durmiendo al sol. Los hórreos ya los pone el juego.
// Las farolas, cruces, fuentes y la leña de Burgueira y O Viso se calcularon sobre los
// caminos del juego (que los plugins no ven) y aquí solo se comprueban contra las casas.
// Coste: la geometría de cada zona va fundida en trozos de 160 m (dos mallas y un
// puñado de puntos de luz por trozo); solo se ven los trozos a menos de unos 300 m.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `aldea-detalle`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.BufferGeometry || !T.CylinderGeometry || !lv?.houses) return;
      // Datos de Burgueira y O Viso: x,z,rumbo hacia el camino (farolas), x,z,rumbo del camino
      // (cruceiros, fuentes, bancos) e id,x,z (leña).
      const D = {
        L: `1248,2615.8,0.72;1223.5,2656.5,-2.18;1191.7,2696.2,1;1155.7,2712.8,2.33;920.9,3311.7,-1.02;1014.2,3083.5,1.72;1010.4,3032.6,-1.17;968,3016.2,3.08;918.1,3003.9,-0.24;867,2997.6,2.94;827.3,2970.4,-2.14;858.9,2913.3,0.96;898.4,2881.3,-2.63;938.6,2856.2,0.87;975.5,2819.8,-2.25;1003.5,2776.5,0.89;1036.7,2737.4,-2.14;1060.2,2690.7,1;1060.4,2613.1,-0.31;1011.3,2596.6,2.48;983.5,2554.5,-1.09;953.5,2508.2,2.05;919.5,2474.7,-0.42;796.2,2377.9,1.51;788,2329.3,-0.86;744.8,3099.5,2.85;790.4,3100.2,0.64;806.8,3055,-1.38;793.3,3005.4,1.45;771.1,2964.5,-0.43;741.8,2925.4,2.01;722.8,2876.8,-1.13;678.9,2871.3,-3.02;632.4,2889.2,0.79;597.2,2926.8,-2.54;1071,3301.1,2.28;542.8,2955,0.4;576.8,2901.7,-1.61;547.5,2865.5,2.4;525.4,2821.1,-1.32;1184.7,2752.5,1.76;1219.7,2789.4,-0.82;1228,2834.1,1.48;1226.9,2889.4,-1.98;1200.5,2930.5,1.76;1237.6,2962.6,-0.85;1235.7,3046.9,0.13;1184.7,3057.4,-3.01;1142.6,3031.9,-0.63;1104.1,3000.2,2.62;1061.2,2997.8,0.18;869.7,2522.8,1.03;861.1,2573.1,-1.94;850,2622.2,1.68;858.9,2673.6,-1.57;860.4,2724.7,1.97;869,2772,-2.17;834.5,2805.3,1.6;846.8,2853.5,-0.92;940.8,2367.8,1.62;453.4,2726.6,-2.47;484,2692.6,-0.13;495.5,2777.4,-0.81;829.3,2920,0.49;808,2882.9,1.71;827.9,2842.2,-2.91;453.8,2751.7,2.78;1181.4,3271.3,2.84;1052.1,3091.1,-1.35;1030.1,3045.3,0.29;1169.2,2376.1,-2.5;1104,2943.5,-3.09;1144,2924.3,1.57;889.7,2937.6,2.74;933.5,2963.3,-0.76;983.8,2413.7,2.67;842.4,3055.2,-3.06;893,3061.9,-0.17;1019.7,2445.8,-1.76;1231.3,2702.4,-3;473.9,2661.6,-0.35;468,2628.8,1.29;944.2,2341.6,-2.79;1116.9,2380.1,2.43;437.4,2817.4,-2.74;487.5,2808,0;602.9,2871.2,-2.11;636,2835.9,0.17;682,2817.1,-2;680.2,2767.5,1.6;1036.9,2776,-2.76;1078.5,2746,0.41;1128.5,2739.6,-2.99;941.1,3049.7,-2.73;987.7,3031,-0.84;1146.8,3059.4,2.93;563.2,2760.2,-2.28;938.7,2436.9,0.81;1116.5,3349,2.88;1162.5,3332.4,0;1159,3268.4,-0.6;909.4,2748.9,-3.13;986.7,2748,-0.42;521.5,2766.4,3.02;492.3,3107.9,-1.16;494.1,3058.4,1.33;517.4,3014.4,-2.05;1008.9,2976.2,1.12;720.3,2951.8,3.11;855.2,2331.2,2.71;658.4,2773.8,0.13;614.2,2793.6,-2.18;569.8,2806,-0.35;1105.4,2414.8,3.03;890.3,2422.1,-2.87;936.7,2403.6,0.47;589.3,2966.4,2.44;1179.8,2395.9,2.86;801,2594.9,-2.73;510.2,2717.5,1.92`,
        C: `855.8,2909.5,-1.31;571.1,2899.5,3.1;525.4,2797.1,-1.73;1184,2755.1,0.19;1205.4,2927,-0.09;889.6,2340.2,1.28;997.1,3014.9,-2.13;908.5,2468.2,-1.99`,
        F: `846.9,2995.9,-1.78;928,2470,0.91`,
        B: `749.3,2960.6,1.41`,
        W: `20,952.6,2436.6;56,823.5,2346.5;98,879.6,2908.3;152,601.3,2945.7;155,589.3,2874.5;182,897.2,2516;188,1119.9,3286;209,455.2,2806;212,557.2,2819.4;233,607.6,2937.6;242,778.6,3034.5;263,1141.1,2721.6;266,588.7,2836.9;281,550.4,2808.4;287,825.7,2660.5;296,1243.6,2798.2;302,549.3,2875.5;308,1157.8,2750.5;311,837.5,2959.2;335,956.7,2382.7;338,831.9,2849.5;344,634.5,2845.5;347,1189.3,3034.2;350,910.3,2908.3;368,917.8,3060.7;374,979.8,2981.3;377,634.4,2787.2;380,499.7,2707.6;386,968.8,2379.1;392,863,2950.1;404,836.8,2978.7;410,858.8,2734.7;413,868.4,2938.4;452,1161.5,2407.9;458,922,2379.7;461,1155.1,2416.6;485,886.1,2755.8;488,842.7,2859.1;500,622,2802.4;506,1220.3,2623.7;512,1156.7,3031.7;584,815.9,3031.1;593,882.5,3288.7`,
      };
      const rows = (s) => (s ? s.split(`;`).map((r) => r.split(`,`).map(Number)) : []);
      const AREAS = [
        { id: `burgueira`, x0: 420, x1: 1260, z0: 2320, z1: 3470 },
        { id: `eiras`, x0: 660, x1: 2060, z0: 4290, z1: 5400 },
        { id: `acevedo`, x0: -830, x1: -340, z0: 4590, z1: 5090 },
        { id: `belesar`, x0: 4200, x1: 4900, z0: 4900, z1: 5500 },
      ];
      const CELL = 160,
        SEE = 300;
      const root = new T.Group();
      root.name = `Detalles de aldea`;
      root.visible = !1;
      E.world.add(root);

      // ---------- geometría fundida con colores por vértice ----------
      const col = new Map();
      const color = (h) => col.get(h) ?? (col.set(h, new T.Color(h)), col.get(h));
      const CUBE = (() => {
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
          // u × v = n, así que (0,1,2) va en sentido antihorario visto desde fuera
          I.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
        return { P, N, I };
      })();
      const fromGeo = (g) => ({ P: [...g.attributes.position.array], N: [...g.attributes.normal.array], I: g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()] });
      const CYL6 = fromGeo(new T.CylinderGeometry(0.5, 0.5, 1, 6, 1, !0)),
        CYL8 = fromGeo(new T.CylinderGeometry(0.5, 0.5, 1, 8, 1, !0)),
        CONE4 = fromGeo(new T.CylinderGeometry(0, 0.5, 1, 4)),
        CONE3 = fromGeo(new T.CylinderGeometry(0, 0.5, 1, 3)),
        BALL = fromGeo(new T.SphereGeometry(0.5, 7, 5));
      function Builder() {
        return { P: [], N: [], C: [], I: [], tris: 0 };
      }
      // Pone una pieza: escala (sx,sy,sz), inclinación sobre x local (tilt), giro y (yaw), en (x,y,z).
      // y es la base de la pieza (las primitivas van centradas, así que se sube media altura).
      function put(b, src, x, y, z, sx, sy, sz, yaw, hex, tilt = 0, roll = 0) {
        const c = color(hex),
          cy = Math.cos(yaw),
          sy_ = Math.sin(yaw),
          ct = Math.cos(tilt),
          st = Math.sin(tilt),
          cr = Math.cos(roll),
          sr = Math.sin(roll),
          k = b.P.length / 3;
        const tr = (vx, vy, vz, nrm) => {
          // roll alrededor de z local, tilt alrededor de x local, después giro y
          let ax = vx * cr - vy * sr,
            ay = vx * sr + vy * cr,
            az = vz;
          let by = ay * ct - az * st,
            bz = ay * st + az * ct;
          return [ax * cy + bz * sy_, by, -ax * sy_ + bz * cy];
        };
        for (let i = 0; i < src.P.length; i += 3) {
          const [px, py, pz] = tr(src.P[i] * sx, (src.P[i + 1] + 0.5) * sy, src.P[i + 2] * sz);
          b.P.push(px + x, py + y, pz + z);
          let [nx, ny, nz] = tr(src.N[i] / (sx || 1), src.N[i + 1] / (sy || 1), src.N[i + 2] / (sz || 1));
          const l = Math.hypot(nx, ny, nz) || 1;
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
      const stone = new T.MeshLambertMaterial({ vertexColors: !0 });
      // El cristal de los faroles: gris de día, cálido de noche (un solo material para todos)
      const glass = new T.MeshBasicMaterial({ vertexColors: !0, color: new T.Color(`#4a4740`) });
      const DAY = new T.Color(`#4a4740`),
        NIGHT = new T.Color(`#ffd08a`);
      // Halo de las luces: un único sistema de puntos por trozo, solo de noche
      const halo = T.ShaderMaterial && T.Points
        ? new T.ShaderMaterial({
            uniforms: { uK: { value: 0 } },
            vertexShader: `void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(1100.0/max(-mv.z,0.5),2.0,140.0);}`,
            fragmentShader: `uniform float uK;void main(){vec2 c=gl_PointCoord-0.5;float a=max(0.0,1.0-length(c)*2.0);a*=a;gl_FragColor=vec4(1.0,0.8,0.5,a*uK*0.75);}`,
            transparent: !0,
            depthWrite: !1,
            blending: T.AdditiveBlending ?? 2,
          })
        : null;

      // ---------- casas: huellas para no pisarlas ----------
      let H = null;
      const poly = new Map();
      function houses() {
        if (H) return H;
        H = (lv.houses() ?? []).map(([id, kind, area, x, z, w, d, yaw]) => ({ id, kind, area, x, z, w, d, yaw, r: Math.hypot(w, d) / 2 }));
        return H;
      }
      function edgesOf(h) {
        if (!poly.has(h.id)) poly.set(h.id, lv.edges?.(h.id) ?? []);
        return poly.get(h.id);
      }
      // Distancia (negativa si está dentro) de un punto a la casa más cercana
      function houseGap(x, z, reach = 30) {
        let best = 1e9;
        for (const h of houses()) {
          if (Math.abs(h.x - x) > h.r + reach || Math.abs(h.z - z) > h.r + reach) continue;
          const e = edgesOf(h);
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
      let PAR = null,
        CIE = null;
      const parras = () => (PAR ??= lv.parras?.() ?? []),
        cierres = () => (CIE ??= lv.cierres?.() ?? []);
      const nearList = (L, x, z, r) => L.some((p) => Math.hypot(p[0] - x, p[1] - z) < r);
      // Lugares que no se tocan: el cementerio, la iglesia de San Pedro y las charcas junto a ella
      function forbidden(x, z) {
        const ch = lv.church?.() ?? { x: 771.9, z: 2980.8 };
        return (
          (x > 535 && x < 632 && z > 2995 && z < 3082) ||
          Math.hypot(x - ch.x, z - ch.z) < 16 ||
          Math.hypot(x - 848.4, z - 2925.1) < 14 ||
          Math.hypot(x - 790, z - 2984) < 19 ||
          Math.hypot(x - 812, z - 2976) < 14 ||
          Math.hypot(x - 1560, z - 4800) < 14
        );
      }
      // Suelo bajo una huella: base (más baja) y desnivel
      function footing(x, z, yaw, hl, hw) {
        const c = Math.cos(yaw),
          s = Math.sin(yaw),
          ys = [];
        for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) ys.push(lv.ground(x + a * hw * c + b * hl * s, z - a * hw * s + b * hl * c));
        if (!ys.every(Number.isFinite)) return null;
        return { lo: Math.min(...ys), hi: Math.max(...ys) };
      }

      // ---------- piezas ----------
      const GR = `#8f8a80`,
        GL = `#a9a397`,
        GD = `#6f6a62`,
        IRON = `#2b302d`,
        TILE = `#9a5640`;
      function farola(b, gB, pts, x, z, yaw) {
        const y = lv.ground(x, z);
        box(b, x, y - 0.3, z, 0.36, 0.55, 0.36, yaw, GD);
        put(b, CYL6, x, y + 0.2, z, 0.13, 3.9, 0.13, yaw, IRON);
        const ax = Math.sin(yaw),
          az = Math.cos(yaw);
        box(b, x + ax * 0.45, y + 4.0, z + az * 0.45, 0.06, 0.06, 0.95, yaw, IRON);
        const hx = x + ax * 0.85,
          hz = z + az * 0.85;
        box(gB, hx, y + 3.45, hz, 0.26, 0.42, 0.26, yaw, `#ffffff`);
        put(b, CONE4, hx, y + 3.86, hz, 0.42, 0.18, 0.42, yaw + Math.PI / 4, IRON);
        pts.push(hx, y + 3.65, hz);
      }
      function farolPared(b, gB, pts, x, y, z, yaw) {
        const ax = Math.sin(yaw),
          az = Math.cos(yaw);
        box(b, x + ax * 0.02, y + 0.2, z + az * 0.02, 0.12, 0.3, 0.05, yaw, IRON);
        box(b, x + ax * 0.25, y + 0.4, z + az * 0.25, 0.04, 0.04, 0.5, yaw, IRON);
        const hx = x + ax * 0.48,
          hz = z + az * 0.48;
        box(gB, hx, y - 0.05, hz, 0.2, 0.3, 0.2, yaw, `#ffffff`);
        put(b, CONE4, hx, y + 0.25, hz, 0.32, 0.14, 0.32, yaw + Math.PI / 4, IRON);
        pts.push(hx, y + 0.12, hz);
      }
      function cruceiro(b, x, z, yaw) {
        const f = footing(x, z, yaw, 1.1, 1.1);
        if (!f) return;
        const y = f.lo - 0.25,
          top = f.hi;
        box(b, x, y, z, 2.2, top - y + 0.25, 2.2, yaw, GR);
        box(b, x, top + 0.25, z, 1.6, 0.28, 1.6, yaw, GR);
        box(b, x, top + 0.53, z, 1.05, 0.3, 1.05, yaw, GL);
        box(b, x, top + 0.83, z, 0.5, 0.35, 0.5, yaw, GL);
        put(b, CYL8, x, top + 1.18, z, 0.3, 3.1, 0.3, yaw, GL);
        box(b, x, top + 4.28, z, 0.5, 0.32, 0.5, yaw, GR);
        box(b, x, top + 4.6, z, 0.2, 1.25, 0.2, yaw, GL);
        box(b, x, top + 5.12, z, 0.2, 0.2, 0.95, yaw + Math.PI / 2, GL);
      }
      function banco(b, x, z, yaw, cats, catHex) {
        const f = footing(x, z, yaw, 0.3, 0.9);
        if (!f || f.hi - f.lo > 0.5) return !1;
        const y = f.lo - 0.15,
          ax = Math.cos(yaw),
          az = -Math.sin(yaw);
        for (const s of [-0.65, 0.65]) box(b, x + ax * s, y, z + az * s, 0.22, f.hi - y + 0.42, 0.42, yaw, GD);
        box(b, x, f.hi + 0.42, z, 1.8, 0.12, 0.5, yaw, GL);
        catHex && cats.push([x + ax * 0.4, f.hi + 0.54, z + az * 0.4, yaw + 0.6, catHex]);
        (E.bancos ??= []).push([x, f.hi + 0.54, z, yaw, catHex ? 1 : 0]); // Sentarse: el plugin sentarse.js deja sentarse aquí (1 = hay un gato en un lado)
        return !0;
      }
      function fonte(b, x, z, yaw, cats, catHex) {
        // Lavadoiro: pila rectangular de granito con agua, muro con caño y tejado sobre pies
        const f = footing(x, z, yaw, 2.2, 3.0);
        if (!f || f.hi - f.lo > 1.2) return !1;
        const y = f.lo - 0.3,
          t = f.hi,
          c = Math.cos(yaw),
          s = Math.sin(yaw),
          at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
        box(b, x, y, z, 5.4, t - y + 0.05, 4.0, yaw, GD);
        for (const [u, v, l, w] of [
          [0, 1.05, 3.6, 0.3],
          [0, -1.05, 3.6, 0.3],
          [1.95, 0, 0.3, 2.4],
          [-1.95, 0, 0.3, 2.4],
        ]) {
          const [px, pz] = at(u, v);
          box(b, px, t, pz, l, 0.6, w, yaw, GL);
        }
        const [wx, wz] = at(0, 0);
        box(b, wx, t + 0.05, wz, 3.6, 0.38, 1.8, yaw, `#5f7d80`);
        // muro de fondo con el caño
        const [mx, mz] = at(0, 1.7);
        box(b, mx, t, mz, 4.2, 1.9, 0.45, yaw, GR);
        const [kx, kz] = at(0, 1.35);
        box(b, kx, t + 0.85, kz, 0.1, 0.1, 0.45, yaw, IRON);
        // pies de granito y tejado a dos aguas de teja
        for (const u of [-2.4, 2.4])
          for (const v of [-1.75, 1.75]) {
            const [px, pz] = at(u, v);
            box(b, px, t, pz, 0.32, 2.3, 0.32, yaw, GL);
          }
        for (const sg of [-1, 1]) {
          const [px, pz] = at(0, sg * 1.05);
          box(b, px, t + 2.62, pz, 5.6, 0.16, 2.45, yaw, TILE, sg * 0.42);
        }
        const [ex, ez] = at(0, 0);
        box(b, ex, t + 3.08, ez, 5.6, 0.12, 0.18, yaw, `#7d4634`);
        if (catHex) {
          const [qx, qz] = at(1.95, -0.6);
          cats.push([qx, t + 0.6, qz, yaw, catHex]);
        }
        return !0;
      }
      function lena(b, x, z, yaw) {
        const f = footing(x, z, yaw, 0.35, 1.2);
        if (!f || f.hi - f.lo > 0.6) return !1;
        const y = f.lo - 0.1,
          ax = Math.sin(yaw),
          az = Math.cos(yaw);
        box(b, x, y, z, 2.2, f.hi - y + 1.05, 0.62, yaw, `#6b4a33`);
        // testas cortadas hacia fuera, de un tono más claro
        box(b, x + ax * 0.32, y + 0.12, z + az * 0.32, 2.1, f.hi - y + 0.88, 0.02, yaw, `#b98c5c`);
        box(b, x, f.hi + 1.08, z, 2.4, 0.06, 0.8, yaw, `#7a5a40`, 0.12);
        return !0;
      }
      function buzon(b, x, y, z, yaw) {
        const ax = Math.sin(yaw),
          az = Math.cos(yaw);
        box(b, x + ax * 0.08, y, z + az * 0.08, 0.32, 0.36, 0.14, yaw, `#3d5a45`);
      }
      function gato(b, [x, y, z, yaw, hex]) {
        // gato hecho un ovillo, durmiendo
        const ax = Math.sin(yaw),
          az = Math.cos(yaw);
        put(b, BALL, x, y - 0.01, z, 0.36, 0.2, 0.5, yaw, hex);
        put(b, BALL, x + ax * 0.2 + az * 0.08, y + 0.02, z + az * 0.2 - ax * 0.08, 0.2, 0.17, 0.19, yaw, hex);
        for (const s of [-0.05, 0.05]) put(b, CONE3, x + ax * 0.24 + az * (0.08 + s), y + 0.15, z + az * 0.24 - ax * (0.08 + s), 0.06, 0.07, 0.05, yaw, hex);
        put(b, BALL, x - az * 0.15, y - 0.01, z + ax * 0.15, 0.1, 0.07, 0.42, yaw + 0.5, hex);
      }

      // ---------- montaje por zona ----------
      const built = new Map();
      function buildArea(A) {
        const H0 = houses().filter((h) => h.x > A.x0 && h.x < A.x1 && h.z > A.z0 && h.z < A.z1);
        const cells = new Map();
        const cell = (x, z) => {
          const k = Math.floor(x / CELL) + `,` + Math.floor(z / CELL);
          if (!cells.has(k)) cells.set(k, { b: Builder(), g: Builder(), pts: [], cats: [], x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL });
          return cells.get(k);
        };
        const count = { farolas: 0, faroles: 0, cruceiros: 0, fuentes: 0, bancos: 0, lena: 0, buzones: 0, gatos: 0 };
        const placed = [];
        const free = (x, z, r) => !placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < r + p[2]);
        const CATS = [`#d28a3c`, `#2a2523`, `#e9e3d8`, `#7b746a`];
        let catN = 0;
        const lamps = [];
        if (A.id === `burgueira`) {
          for (const [x, z, yaw] of rows(D.L)) {
            if (forbidden(x, z) || houseGap(x, z) < 0.35 || nearList(parras(), x, z, 2.5)) continue;
            const c = cell(x, z);
            farola(c.b, c.g, c.pts, x, z, yaw);
            lamps.push([x, z]);
            placed.push([x, z, 0.4]);
            count.farolas++;
          }
          for (const [x, z, yaw] of rows(D.C)) {
            if (forbidden(x, z) || houseGap(x, z) < 6 || !free(x, z, 1.6)) continue;
            const c = cell(x, z);
            cruceiro(c.b, x, z, yaw);
            placed.push([x, z, 1.6]);
            count.cruceiros++;
            // un banco al lado, mirando al cruceiro
            const bx = x + Math.sin(yaw) * 3.2,
              bz = z + Math.cos(yaw) * 3.2;
            if (count.cruceiros % 2 && houseGap(bx, bz) > 3 && free(bx, bz, 1.2) && banco(c.b, bx, bz, yaw, c.cats, null)) (placed.push([bx, bz, 1.2]), count.bancos++);
          }
          for (const [x, z, yaw] of rows(D.F)) {
            if (forbidden(x, z) || houseGap(x, z) < 4 || !free(x, z, 3.4)) continue;
            const c = cell(x, z);
            if (!fonte(c.b, x, z, yaw, c.cats, CATS[catN % 4])) continue;
            catN++;
            placed.push([x, z, 3.4]);
            count.fuentes++;
            const bx = x - Math.sin(yaw) * 3.9,
              bz = z - Math.cos(yaw) * 3.9;
            if (houseGap(bx, bz) > 2 && free(bx, bz, 1.2) && banco(c.b, bx, bz, yaw + Math.PI, c.cats, null)) (placed.push([bx, bz, 1.2]), count.bancos++);
          }
          for (const [x, z, yaw] of rows(D.B)) {
            if (forbidden(x, z) || houseGap(x, z) < 3 || !free(x, z, 1.2)) continue;
            const c = cell(x, z);
            banco(c.b, x, z, yaw, c.cats, CATS[catN++ % 4]) && (placed.push([x, z, 1.2]), count.bancos++);
          }
          for (const [id, x, z] of rows(D.W)) {
            const h = H0.find((h) => h.id === id);
            if (!h || forbidden(x, z) || houseGap(x, z) < 0.2 || houseGap(x, z) > 1.2 || nearList(parras(), x, z, 4) || nearList(cierres(), x, z, 2) || !free(x, z, 1.4)) continue;
            const door = lv.door?.(id);
            if (door && Math.hypot(door[0] - x, door[1] - z) < 3) continue;
            const c = cell(x, z);
            // de espaldas a la pared: el eje de la casa más cercano a la dirección hacia fuera
            const out = Math.atan2(x - h.x, z - h.z);
            let yaw = h.yaw,
              bd = 9;
            for (let q = 0; q < 4; q++) {
              const a = h.yaw + (q * Math.PI) / 2,
                d = Math.abs(Math.atan2(Math.sin(out - a), Math.cos(out - a)));
              d < bd && ((bd = d), (yaw = a));
            }
            lena(c.b, x, z, yaw) && (placed.push([x, z, 1.4]), count.lena++);
          }
        } else {
          // As Eiras y Belesar: sin datos de caminos; se busca sitio lejos de las casas
          const cx = A.id === `eiras` ? 1660 : A.id === `acevedo` ? -560 : 4532,
            cz = A.id === `eiras` ? 4883 : A.id === `acevedo` ? 4745 : 5205;
          const spot = (x0, z0, gap, r, flat, from = 0) => {
            for (let d = from; d < 140; d += 3)
              for (let a = 0; a < 16; a++) {
                const x = x0 + Math.sin((a * Math.PI) / 8 + d) * d,
                  z = z0 + Math.cos((a * Math.PI) / 8 + d) * d;
                if (forbidden(x, z) || !free(x, z, r) || nearList(parras(), x, z, 6)) continue;
                const g = houseGap(x, z, 40);
                if (g < gap || g > gap + 18) continue;
                const f = footing(x, z, 0, r, r);
                if (!f || f.hi - f.lo > flat) continue;
                return [x, z];
              }
            return null;
          };
          const yawTo = (x, z) => Math.atan2(cx - x, cz - z);
          const s1 = spot(cx, cz, 11, 3.4, 1);
          if (s1) {
            const c = cell(...s1),
              yaw = yawTo(...s1);
            if (fonte(c.b, s1[0], s1[1], yaw, c.cats, CATS[catN % 4])) {
              catN++;
              placed.push([...s1, 3.4]);
              count.fuentes++;
              const bx = s1[0] - Math.sin(yaw) * 3.9,
                bz = s1[1] - Math.cos(yaw) * 3.9;
              houseGap(bx, bz) > 2 && free(bx, bz, 1.2) && banco(c.b, bx, bz, yaw + Math.PI, c.cats, null) && (placed.push([bx, bz, 1.2]), count.bancos++);
            }
          }
          if (A.id === `belesar`) {
            const s2 = spot(cx + 60, cz - 30, 10, 1.6, 0.9);
            if (s2) {
              const c = cell(...s2);
              cruceiro(c.b, s2[0], s2[1], yawTo(...s2));
              placed.push([...s2, 1.6]);
              count.cruceiros++;
            }
          } else if (A.id === `eiras`) {
            // bancos en el atrio de San Bartolomé, a los lados del cruceiro
            const C = lv.eirasChurch?.();
            if (C) {
              const yaw = -Math.atan2(C.az, C.ax) + Math.PI / 2;
              for (const [a, w, cat] of [
                [-C.L / 2 - 6.5, -4.2, 1],
                [-C.L / 2 - 12, -4.2, 0],
                [-C.L / 2 - 9, 6.4, 0],
              ]) {
                const x = C.x + C.ax * a - C.az * w,
                  z = C.z + C.az * a + C.ax * w;
                if (houseGap(x, z) < 2 || !free(x, z, 1.2)) continue;
                const c = cell(x, z);
                banco(c.b, x, z, yaw + (w > 0 ? Math.PI : 0), c.cats, cat ? CATS[catN++ % 4] : null) && (placed.push([x, z, 1.2]), count.bancos++);
              }
            }
          }
          const s3 = spot(cx - 40, cz + 25, 6, 1.2, 0.5, 6);
          if (s3) {
            const c = cell(...s3);
            banco(c.b, s3[0], s3[1], yawTo(...s3), c.cats, CATS[catN++ % 4]) && (placed.push([...s3, 1.2]), count.bancos++);
          }
        }
        // Fachadas: farol de brazo junto a la puerta, buzón al otro lado y leña en un costado
        for (const h of H0) {
          if (h.kind !== 0 || h.area < 25) continue;
          const door = lv.door?.(h.id),
            e = edgesOf(h);
          if (!door || !e.length) continue;
          // pared de la puerta: el lado más cercano
          let best = null;
          for (const [ex, ez, dx, dz] of e) {
            const L = Math.hypot(dx, dz);
            if (L < 3) continue;
            const t = Math.max(0, Math.min(1, ((door[0] - ex) * dx + (door[1] - ez) * dz) / (L * L))),
              px = ex + t * dx,
              pz = ez + t * dz,
              d = Math.hypot(door[0] - px, door[1] - pz);
            (!best || d < best.d) && (best = { d, px, pz, ux: dx / L, uz: dz / L, L, t });
          }
          if (!best || best.d > 2.5) continue;
          let nx = -best.uz,
            nz = best.ux;
          (best.px - h.x) * nx + (best.pz - h.z) * nz < 0 && ((nx = -nx), (nz = -nz));
          const yaw = Math.atan2(nx, nz),
            gy = lv.ground(best.px + nx * 0.6, best.pz + nz * 0.6);
          if (!Number.isFinite(gy)) continue;
          const room = (s) => best.t * best.L + s > 0.4 && best.t * best.L + s < best.L - 0.4;
          const near = lamps.some(([x, z]) => Math.hypot(x - best.px, z - best.pz) < 20);
          const seed = (h.id * 2654435761) >>> 0;
          if (!near && (A.id !== `burgueira` || seed % 3 === 0) && seed % 5 !== 4 && room(1.4)) {
            const x = best.px + best.ux * 1.4 + nx * 0.03,
              z = best.pz + best.uz * 1.4 + nz * 0.03;
            if (houseGap(x + nx * 0.5, z + nz * 0.5) > 0.3) {
              const c = cell(x, z);
              farolPared(c.b, c.g, c.pts, x, gy + 2.6, z, yaw);
              lamps.push([x, z]);
              count.faroles++;
            }
          }
          if (seed % 3 === 1 && room(-1.1)) {
            const x = best.px - best.ux * 1.1 + nx * 0.02,
              z = best.pz - best.uz * 1.1 + nz * 0.02;
            if (houseGap(x + nx * 0.3, z + nz * 0.3) > 0.15) {
              const c = cell(x, z);
              buzon(c.b, x, gy + 1.05, z, yaw);
              count.buzones++;
            }
          }
          // leña en As Eiras y Belesar (en Burgueira ya viene calculada): pared de atrás
          if (A.id !== `burgueira` && seed % 4 === 2 && h.area > 30) {
            const half = (best.px - h.x) * nx + (best.pz - h.z) * nz,
              x = h.x - nx * (half + 0.5),
              z = h.z - nz * (half + 0.5);
            const bx = x - nx * 0.6,
              bz = z - nz * 0.6;
            if (houseGap(x, z) > 0.2 && houseGap(x, z) < 1.2 && houseGap(bx, bz) > 0.5 && !nearList(parras(), x, z, 4) && free(x, z, 1.4)) {
              const c = cell(x, z);
              lena(c.b, x, z, yaw + Math.PI) && (placed.push([x, z, 1.4]), count.lena++);
            }
          }
        }
        // Los gatos: los que duermen en bancos y fuentes
        const out = [];
        let tris = 0;
        for (const c of cells.values()) {
          for (const k of c.cats) (gato(c.b, k), count.gatos++);
          const g = new T.Group();
          g.position.set(0, 0, 0);
          const m1 = mesh(c.b, stone),
            m2 = mesh(c.g, glass);
          m1 && g.add(m1);
          m2 && g.add(m2);
          let pts = null;
          if (halo && c.pts.length) {
            const pg = new T.BufferGeometry();
            pg.setAttribute(`position`, new T.BufferAttribute(new Float32Array(c.pts), 3));
            pg.computeBoundingSphere?.();
            // Auditoría: se recorta fuera de cámara (esfera con margen para el halo)
            pg.boundingSphere && (pg.boundingSphere.radius += 3);
            pts = new T.Points(pg, halo);
            pts.renderOrder = 3;
            g.add(pts);
          }
          tris += c.b.tris + c.g.tris;
          g.visible = !1;
          root.add(g);
          out.push({ g, pts, x: c.x, z: c.z });
        }
        return { cells: out, count, tris, placed };
      }

      // Para el panel y las pruebas
      E.aldeaDetalle = { built, areas: AREAS, glass, halo };

      let k = 0;
      E.bus.on(`frame`, ({ env, player }) => {
        const p = player ?? E.player?.();
        const on = !!p && p.space === `earth` && !p.inside;
        root.visible = on;
        if (!on) return;
        // De noche, los faroles se encienden poco a poco
        const light = env?.light ?? 1,
          want = Math.max(0, Math.min(1, (0.42 - light) / 0.22));
        k += (want - k) * 0.05;
        glass.color.copy(DAY).lerp(NIGHT, k);
        halo && (halo.uniforms.uK.value = k);
        for (const A of AREAS) {
          const dx = Math.max(A.x0 - p.x, 0, p.x - A.x1),
            dz = Math.max(A.z0 - p.z, 0, p.z - A.z1),
            near = Math.hypot(dx, dz) < SEE + 60;
          let B = built.get(A.id);
          if (near && !B) {
            if (!Number.isFinite(lv.ground(p.x, p.z))) continue;
            B = buildArea(A);
            built.set(A.id, B);
          }
          if (!B) continue;
          for (const c of B.cells) {
            const v = near && Math.hypot(c.x - p.x, c.z - p.z) < SEE + CELL * 0.71;
            c.g.visible = v;
            c.pts && (c.pts.visible = v && k > 0.02);
          }
        }
      });
    },
  });
})();
