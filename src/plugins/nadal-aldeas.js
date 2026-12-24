// Plugin: Nadal en las aldeas
// ------------------------------------------------------------------------------
// Del 1 de diciembre a Reyes, Burgueira (con O Viso), As Eiras y Belesar se visten de
// Nadal: tiras de bombillas cálidas bajo los aleros de unas cuantas casas (algunas de
// colores), guirnaldas con una estrella colgada de fachada a fachada sobre la calle y
// un belén sencillo junto a la iglesia de San Pedro y junto a la de San Bartolomé.
// De día las bombillas se ven apagadas, pequeñas; al anochecer se encienden y titilan
// muy despacio (sin titilar si está activado «Reducir movimiento»).
// Las casas, las fachadas que dan a la calle, la altura de sus aleros y el sitio de los
// belenes se calcularon sobre los caminos del juego (que los plugins no ven); aquí solo
// se comprueban contra las casas vecinas y las farolas de «detalles de aldea».
// Coste: las bombillas son puntos (sin triángulos), un sistema de puntos por trozo de
// 160 m; cada belén es una malla fundida de unos 1.300 triángulos y una estrella.
// Solo se monta y se ve cerca (unos 350 m), en la Tierra y fuera de las casas.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `nadal-aldeas`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.BufferGeometry || !T.CylinderGeometry || !T.SphereGeometry || !lv?.houses || !lv.edges) return;
      // Casas: id, altura del alero (y absoluta), fachadas con luces (índices de lv.edges)
      // Guirnaldas: casa,fachada,casa,fachada. Belén: x,z,rumbo hacia donde mira.
      const AREAS = [
        {
          id: `burgueira`,
          x0: 420, x1: 1260, z0: 2320, z1: 3470,
          H: `225,-121.59,3,2;358,-95.23,3;489,-118.67,5;67,-118.91,2;169,-93.67,10,9;172,-97.5,5,4;390,-87.45,5;424,-112.13,1,2;282,-87.12,2;209,-94.7,0;219,-99.99,10;295,-90.92,2,1;585,-113.67,1;233,-105.92,6;178,-101.6,3;308,-83.74,4;500,-90.16,2;212,-95.7,5;301,-104.42,7;335,-50.1,6;280,-75,0;136,-88.39,3;369,-74.96,1;458,-47.18,17,14;170,-42.1,10,8;403,-72.47,9;259,-45.33,12;382,-94.21,4;361,-106.25,0;450,-105.95,0;162,-76.48,3;98,-104.62,2;374,-111.08,4;408,-87.59,2;154,-119.37,0;188,-129.55,2;344,-101.76,4,2;78,-49.68,2;311,-109.48,6,8;235,-101.32,5;214,-91.31,4;392,-102.29,3;405,-82.82,8;261,-78.91,2;350,-98.65,10;338,-98.04,2,3`,
          G: `450,0,404,5;169,9,338,2`,
          belen: [777.7, 2959, 5.89],
        },
        {
          id: `eiras`,
          x0: 660, x1: 2060, z0: 4290, z1: 5400,
          H: `4000,-373.84,1;4001,-362.93,4;4002,-377.95,5;4003,-362.54,10;4004,-383.07,11;4005,-359.31,8;4006,-377.04,3;4007,-380.43,6;4008,-380.34,4;4009,-373.36,3;4010,-373.73,3;4011,-375.58,0;4012,-381.36,11;4013,-373.41,2;4014,-376,4;4015,-374.63,7;4016,-365.49,3;4017,-384.26,1;4018,-372.04,0;4019,-378.24,5;4020,-373.64,8;4021,-374.59,7;4022,-376.47,6;4023,-376.97,7;4024,-381.97,6;4025,-377.06,4;4026,-383.43,1;4027,-379.58,3;4028,-380.61,5;4029,-377.48,10;4030,-372.73,5;4031,-355.86,3;4032,-371.02,3;4033,-395.45,4;4034,-376.97,0;4035,-375.86,2;4036,-381.12,10;4037,-388.98,7;4038,-376.99,2;4039,-379.58,8;4040,-364.27,1;4041,-377.86,10;4042,-364.9,7;4043,-351.35,9;4044,-376.89,0;4045,-373.21,1;4046,-371.29,8;4047,-375.54,10;4048,-384.45,7;4049,-373.54,5;4050,-361.34,2;4051,-371.01,8;4052,-377.65,5;4053,-357.3,0;4054,-373.26,0;4055,-378.13,0;4056,-373.5,5;4057,-365.6,7;4058,-396.16,10;4059,-375.74,3;4060,-358.18,10;4061,-379.01,1;4062,-356.38,0;4063,-390.29,8;4064,-377.97,1;4065,-379.27,2;4066,-376.4,7;4067,-376.23,11;4068,-358.36,5;4069,-359.6,1;4070,-392.07,1;4071,-364.03,0;4072,-372.77,6;4073,-365.1,0;4074,-378.89,0;4075,-378.66,9;4076,-372.98,1;4077,-382.7,2;4078,-369.73,5;4079,-356.96,4;4080,-383.38,5;4081,-376.8,10;4082,-368.13,7;4083,-382.19,0;4084,-376.1,0;4085,-373.88,4;4086,-372.52,5;4087,-378.67,0;4088,-372.75,7;4089,-380.82,8;4090,-369.55,0;4091,-330.68,0;4092,-382.43,4;4093,-375.46,0;4094,-378.98,7;4095,-370.22,0;4096,-356.43,5;4097,-360.93,7;4098,-376.24,0;4099,-381.72,0`,
          G: ``,
          belen: [1557.8, 4788.5, 3.689],
        },
        {
          id: `acevedo`,
          x0: -830, x1: -340, z0: 4590, z1: 5090,
          H: ``,
          G: ``,
          belen: null,
        },
        {
          id: `belesar`,
          x0: 4200, x1: 4900, z0: 4900, z1: 5500,
          H: `3000,-318.47,3;3001,-301.98,3;3002,-318.42,3;3003,-318.42,3;3006,-318.60,3;3007,-318.55,3;3008,-318.55,3;3009,-318.67,3;3010,-321.58,3;3011,-321.35,3;3012,-318.71,3;3013,-314.89,3;3014,-311.00,3;3015,-306.50,3;3016,-312.31,3;3017,-311.50,3;3018,-306.44,3;3019,-321.36,3;3020,-318.77,3;3021,-318.47,3;3022,-321.61,3;3023,-318.59,3;3024,-321.39,3;3025,-321.65,3;3026,-318.68,3;3027,-316.61,3;3028,-316.90,3;3029,-311.90,3;3030,-311.99,3;3031,-318.69,3;3032,-318.55,3;3033,-284.09,3;3034,-275.26,3;3035,-316.44,3;3036,-316.68,3;3037,-314.41,3;3038,-313.36,3;3039,-322.73,3;3040,-312.63,3;3041,-303.50,3;3042,-220.88,3;3043,-266.27,3;3044,-308.41,3;3045,-315.94,3;3046,-316.36,3;3047,-316.64,3;3048,-321.22,3;3049,-314.00,3;3050,-313.69,3;3051,-318.52,3;3052,-318.61,3;3053,-315.51,3;3054,-318.53,3;3055,-322.04,3`,
          G: ``,
          belen: null,
        },
      ];
      const rows = (s) => (s ? s.split(`;`).map((r) => r.split(`,`).map(Number)) : []);
      const CELL = 160,
        SEE = 350;
      // Temporada: del 1 de diciembre al 6 de enero, o si la fiesta de Nadal está puesta a mano
      const inSeason = () => {
        const d = new Date(),
          m = d.getMonth();
        return m === 11 || (m === 0 && d.getDate() <= 6) || lv.festival?.()?.key === `nadal`;
      };

      const root = new T.Group();
      root.name = `Nadal en las aldeas`;
      root.visible = !1;
      E.world.add(root);

      // ---------- casas ----------
      let HS = null;
      const houses = () => (HS ??= (lv.houses() ?? []).map(([id, kind, area, x, z, w, d]) => ({ id, kind, area, x, z, r: Math.hypot(w, d) / 2 })));
      const polys = new Map();
      const edgesOf = (id) => (polys.has(id) || polys.set(id, lv.edges(id) ?? []), polys.get(id));
      const inPoly = (id, x, z) => {
        let c = !1;
        for (const [ex, ez, dx, dz] of edgesOf(id)) ez > z != ez + dz > z && x < ((z - ez) * dx) / dz + ex && (c = !c);
        return c;
      };
      // Rendimiento: rejilla de 16 m para no mirar todas las casas en cada bombilla (mismo resultado).
      let HG = null;
      const grid = () => {
        if (HG) return HG;
        HG = new Map();
        for (const h of houses())
          for (let i = Math.floor((h.x - h.r - 1) / 16); i <= Math.floor((h.x + h.r + 1) / 16); i++)
            for (let j = Math.floor((h.z - h.r - 1) / 16); j <= Math.floor((h.z + h.r + 1) / 16); j++) {
              const k = i + `,` + j;
              HG.has(k) ? HG.get(k).push(h) : HG.set(k, [h]);
            }
        return HG;
      };
      const insideAny = (x, z, skip) => (grid().get(Math.floor(x / 16) + `,` + Math.floor(z / 16)) ?? []).some((h) => h.id !== skip && Math.abs(h.x - x) < h.r + 1 && Math.abs(h.z - z) < h.r + 1 && inPoly(h.id, x, z));
      // Fachada: punto de arranque, dirección unitaria, normal hacia fuera y largo
      function facade(id, i) {
        const e = edgesOf(id)[i];
        if (!e) return null;
        const [ex, ez, dx, dz] = e,
          L = Math.hypot(dx, dz);
        if (L < 1) return null;
        const ux = dx / L,
          uz = dz / L;
        let nx = uz,
          nz = -ux;
        inPoly(id, ex + dx / 2 + nx * 0.3, ez + dz / 2 + nz * 0.3) && ((nx = -nx), (nz = -nz));
        return { ex, ez, ux, uz, nx, nz, L };
      }

      // ---------- luces: puntos con un sombreador barato ----------
      const WARM = new T.Color(`#ffcf8a`),
        MULTI = [`#ff5040`, `#46d470`, `#ffc23a`, `#5a8cff`].map((h) => new T.Color(h)),
        GOLD = new T.Color(`#ffd35a`);
      const lightMat =
        T.ShaderMaterial && T.Points
          ? new T.ShaderMaterial({
              uniforms: { uK: { value: 0 }, uT: { value: 0 }, uTw: { value: 1 } },
              vertexShader: `attribute vec3 aCol;attribute float aPh;attribute float aSz;uniform float uK,uT,uTw;varying vec3 vC;varying float vI;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;vC=aCol;
float tw=1.0-uTw*0.22*(0.5+0.5*sin(uT*1.3+aPh))*(0.6+0.4*sin(uT*0.37+aPh*1.7));vI=mix(1.0,tw,uK);
float d=max(-mv.z,0.5);gl_PointSize=clamp(aSz*mix(60.0,300.0,uK)/d,1.5,aSz*mix(5.0,34.0,uK));}`,
              fragmentShader: `uniform float uK;varying vec3 vC;varying float vI;
void main(){float r=length(gl_PointCoord-0.5)*2.0;float core=smoothstep(0.62,0.38,r);float glow=pow(max(0.0,1.0-r),2.2);
vec3 day=vC*0.38+0.06;vec3 night=mix(vec3(1.0,0.96,0.88),vC,0.45)*core+vC*glow*1.2;
float a=mix(core*0.85,max(core,glow*0.85)*vI,uK);if(a<0.01)discard;gl_FragColor=vec4(mix(day,night*vI,uK),a);}`,
              transparent: !0,
              depthWrite: !1,
            })
          : null;
      // Sin sombreadores: bombillas de verdad, octaedros con color por vértice
      const bulbMat = lightMat ? null : new T.MeshBasicMaterial({ vertexColors: !0, color: new T.Color(`#5a5650`) });
      bulbMat && (bulbMat.toneMapped = !1);
      const starMat = new T.MeshBasicMaterial({ color: new T.Color(`#8a7a4a`), side: 2 });
      starMat.toneMapped = !1;
      const STAR_DAY = new T.Color(`#8a7a4a`),
        STAR_NIGHT = new T.Color(`#ffe08a`),
        BULB_DAY = new T.Color(`#5a5650`),
        BULB_NIGHT = new T.Color(`#ffffff`);

      function pointsObj(L) {
        if (!L.p.length) return null;
        if (lightMat) {
          const g = new T.BufferGeometry();
          g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(L.p), 3));
          g.setAttribute(`aCol`, new T.BufferAttribute(new Float32Array(L.c), 3));
          g.setAttribute(`aPh`, new T.BufferAttribute(new Float32Array(L.ph), 1));
          g.setAttribute(`aSz`, new T.BufferAttribute(new Float32Array(L.s), 1));
          g.computeBoundingSphere?.();
          // Auditoría: se recorta fuera de cámara (esfera con margen para el halo de cada luz)
          g.boundingSphere && (g.boundingSphere.radius += 3);
          const o = new T.Points(g, lightMat);
          o.renderOrder = 4;
          return o;
        }
        const b = Builder();
        for (let i = 0, j = 0; i < L.p.length; i += 3, j++) {
          const r = 0.06 * L.s[j];
          put(b, OCTA, L.p[i], L.p[i + 1] - r, L.p[i + 2], r * 2, r * 2, r * 2, 0, null, 0, 0, [L.c[i], L.c[i + 1], L.c[i + 2]]);
        }
        return mesh(b, bulbMat);
      }

      // ---------- geometría fundida (igual que en «detalles de aldea») ----------
      const col = new Map();
      const color = (h) => col.get(h) ?? (col.set(h, new T.Color(h)), col.get(h));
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
          for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            P.push(...[0, 1, 2].map((i) => n[i] * 0.5 + u[i] * a * 0.5 + v[i] * b * 0.5));
            N.push(...n);
          }
          I.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
        return { P, N, I };
      })();
      const OCTA = (() => {
        const V = [[0.5, 0, 0], [-0.5, 0, 0], [0, 0.5, 0], [0, -0.5, 0], [0, 0, 0.5], [0, 0, -0.5]];
        const P = V.flat(),
          N = V.flatMap((v) => v.map((c) => c * 2)),
          I = [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5];
        return { P, N, I };
      })();
      const fromGeo = (g) => ({ P: [...g.attributes.position.array], N: [...g.attributes.normal.array], I: g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()] });
      const CYL6 = fromGeo(new T.CylinderGeometry(0.5, 0.5, 1, 6, 1, !0)),
        ROBE = fromGeo(new T.CylinderGeometry(0.28, 0.5, 1, 8)),
        CONE4 = fromGeo(new T.CylinderGeometry(0, 0.5, 1, 4)),
        BALL = fromGeo(new T.SphereGeometry(0.5, 7, 5));
      const Builder = () => ({ P: [], N: [], C: [], I: [], tris: 0 });
      // Pone una pieza: escala, inclinación sobre x local (tilt), giro y (yaw), en (x,y,z) con y en la base.
      function put(b, src, x, y, z, sx, sy, sz, yaw, hex, tilt = 0, roll = 0, rgb = null) {
        const c = rgb ? { r: rgb[0], g: rgb[1], b: rgb[2] } : color(hex),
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
          const [nx, ny, nz] = tr(src.N[i] / (sx || 1), src.N[i + 1] / (sy || 1), src.N[i + 2] / (sz || 1));
          const l = Math.hypot(nx, ny, nz) || 1;
          b.N.push(nx / l, ny / l, nz / l);
          b.C.push(c.r, c.g, c.b);
        }
        for (const i of src.I) b.I.push(i + k);
        b.tris += src.I.length / 3;
      }
      function mesh(b, material) {
        if (!b.I.length) return null;
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(b.P), 3));
        g.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(b.N), 3));
        g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(b.C), 3));
        g.setIndex(new T.BufferAttribute(b.P.length / 3 > 65535 ? new Uint32Array(b.I) : new Uint16Array(b.I), 1));
        g.computeBoundingSphere?.();
        const m = new T.Mesh(g, material);
        m.userData.tris = b.tris;
        return m;
      }
      const wood = new T.MeshLambertMaterial({ vertexColors: !0 });
      // Estrella de cinco puntas, plana y con algo de grosor
      function starGeo(R) {
        const v = [0, 0, 0.04 * R, 0, 0, -0.04 * R],
          idx = [];
        for (let k = 0; k < 10; k++) {
          const a = Math.PI / 2 + (k * Math.PI) / 5,
            r = k % 2 ? R * 0.42 : R;
          v.push(Math.cos(a) * r, Math.sin(a) * r, 0);
        }
        for (let k = 0; k < 10; k++) idx.push(0, 2 + k, 2 + ((k + 1) % 10), 1, 2 + ((k + 1) % 10), 2 + k);
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(v), 3));
        g.setIndex(idx);
        g.computeVertexNormals?.();
        return g;
      }
      const STAR = starGeo(1);
      const starMesh = (x, y, z, yaw, R) => {
        const m = new T.Mesh(STAR, starMat);
        m.position.set(x, y, z);
        m.rotation.y = yaw;
        m.scale.setScalar(R);
        return m;
      };

      // ---------- belén ----------
      const SKIN = `#e2b48e`,
        WOOD = `#6b4a33`,
        PLANK = `#7a5a3c`;
      function belen(x, z, yaw, L, stars) {
        const b = Builder(),
          c = Math.cos(yaw),
          s = Math.sin(yaw),
          at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
        const ys = [];
        for (const u of [-2.6, 0, 2.6]) for (const v of [-1.8, 0, 2.4]) ys.push(lv.ground(...at(u, v)));
        if (!ys.every(Number.isFinite)) return null;
        const lo = Math.min(...ys),
          T0 = Math.max(...ys) + 0.1;
        const bx = (u, v, y, w, h, d, hex, tilt = 0) => {
          const [px, pz] = at(u, v);
          put(b, CUBE, px, y, pz, w, h, d, yaw, hex, tilt);
        };
        const pc = (src, u, v, y, w, h, d, hex, yw = yaw) => {
          const [px, pz] = at(u, v);
          put(b, src, px, y, pz, w, h, d, yw, hex);
        };
        // tarima de piedra con paja encima
        bx(0, 0, lo - 0.3, 5.0, T0 - lo + 0.25, 3.6, `#8f8a80`);
        bx(0, 0.1, T0 - 0.06, 4.5, 0.08, 3.0, `#c9a85a`);
        // postes, tablas del fondo y de los lados, tejado inclinado hacia atrás
        for (const [u, v, h] of [[-2.1, 1.35, 2.35], [2.1, 1.35, 2.35], [-2.1, -1.35, 1.95], [2.1, -1.35, 1.95]]) pc(CYL6, u, v, T0 - 0.05, 0.18, h, 0.18, WOOD);
        bx(0, -1.42, T0, 4.2, 1.85, 0.1, PLANK);
        for (const u of [-2.12, 2.12]) bx(u, -0.1, T0, 0.1, 1.05, 2.5, PLANK, 0);
        bx(0, 0, T0 + 2.12, 5.0, 0.14, 3.7, `#9a5640`, -0.135);
        bx(0, 1.72, T0 + 2.32, 5.0, 0.12, 0.16, `#7d4634`);
        // pesebre con el Niño
        bx(0, 0.15, T0, 0.95, 0.42, 0.5, `#8a6440`);
        bx(0, 0.15, T0 + 0.42, 0.85, 0.06, 0.42, `#d8b860`);
        pc(BALL, 0, 0.12, T0 + 0.43, 0.24, 0.14, 0.36, `#f2e8d6`);
        pc(BALL, 0, 0.32, T0 + 0.45, 0.13, 0.13, 0.13, SKIN);
        // María, de rodillas, con manto azul y velo claro
        pc(ROBE, -0.82, 0.25, T0, 0.62, 0.78, 0.62, `#3f5f9a`);
        pc(BALL, -0.82, 0.25, T0 + 0.74, 0.3, 0.32, 0.3, `#e6e0d2`);
        pc(BALL, -0.8, 0.34, T0 + 0.78, 0.2, 0.22, 0.18, SKIN);
        // San José, de pie, con su vara
        pc(ROBE, 0.88, 0.05, T0, 0.62, 1.2, 0.62, `#7a5032`);
        pc(BALL, 0.88, 0.05, T0 + 1.18, 0.27, 0.3, 0.27, `#5a4636`);
        pc(BALL, 0.88, 0.14, T0 + 1.2, 0.2, 0.24, 0.18, SKIN);
        pc(CYL6, 1.22, 0.22, T0, 0.05, 1.65, 0.05, `#4a3424`);
        // el buey y la mula, al fondo, mirando al pesebre
        pc(BALL, -1.5, -0.8, T0 + 0.25, 1.0, 0.62, 0.6, `#6e5a48`);
        pc(BALL, -0.95, -0.8, T0 + 0.5, 0.42, 0.34, 0.36, `#5e4c3c`);
        pc(CONE4, -0.95, -0.93, T0 + 0.74, 0.08, 0.16, 0.08, `#e8e0d0`);
        pc(CONE4, -0.95, -0.67, T0 + 0.74, 0.08, 0.16, 0.08, `#e8e0d0`);
        pc(BALL, 1.52, -0.8, T0 + 0.25, 0.92, 0.58, 0.55, `#8a8580`);
        pc(BALL, 0.98, -0.8, T0 + 0.52, 0.42, 0.3, 0.3, `#7a7570`);
        pc(CONE4, 1.02, -0.88, T0 + 0.74, 0.07, 0.26, 0.07, `#6a6560`);
        pc(CONE4, 1.02, -0.72, T0 + 0.74, 0.07, 0.26, 0.07, `#6a6560`);
        // dos ovejas fuera, en la tarima
        for (const [u, v, a] of [[-2.25, 1.55, 0.6], [2.2, 1.65, -0.9]]) {
          const yw = yaw + a,
            cu = Math.cos(a),
            su = Math.sin(a);
          pc(BALL, u, v, T0, 0.5, 0.42, 0.68, `#ece6d8`, yw);
          pc(BALL, u + su * 0.36, v + cu * 0.36, T0 + 0.22, 0.2, 0.22, 0.24, `#3a3430`, yw);
        }
        pc(CYL6, 0, 1.86, T0 + 2.3, 0.05, 0.42, 0.05, WOOD);
        const m = mesh(b, wood);
        // estrella sobre el tejado y un farolillo dentro
        const [sx, sz] = at(0, 1.9);
        stars.push(starMesh(sx, T0 + 3.05, sz, yaw, 0.42));
        L.add(sx, T0 + 3.05, sz, GOLD, 5.5, 0);
        const [lx, lz] = at(0, 0.7);
        L.add(lx, T0 + 1.75, lz, WARM, 2.6, 1);
        return { m, tris: b.tris + 20, x, z };
      }

      // ---------- montaje por zona ----------
      const built = new Map();
      function lights() {
        return {
          p: [],
          c: [],
          ph: [],
          s: [],
          add(x, y, z, col, sz = 1, ph = Math.random() * 6.283) {
            this.p.push(x, y, z);
            this.c.push(col.r, col.g, col.b);
            this.ph.push(ph);
            this.s.push(sz);
          },
        };
      }
      function buildArea(A) {
        const cells = new Map();
        const cell = (x, z) => {
          const k = Math.floor(x / CELL) + `,` + Math.floor(z / CELL);
          cells.has(k) || cells.set(k, { L: lights(), stars: [], meshes: [], x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL });
          return cells.get(k);
        };
        // farolas y faroles de «detalles de aldea»: las bombillas no se les acercan
        const lamps = [];
        for (const c of E.aldeaDetalle?.built?.get(A.id)?.cells ?? []) {
          const a = c.pts?.geometry?.attributes?.position?.array;
          if (a) for (let i = 0; i < a.length; i += 3) lamps.push([a[i], a[i + 1], a[i + 2]]);
        }
        const nearLamp = (x, y, z) => lamps.some(([a, b, c]) => Math.abs(a - x) < 1.1 && Math.abs(c - z) < 1.1 && Math.abs(b - y) < 1.6);
        const count = { casas: 0, bombillas: 0, guirnaldas: 0, belenes: 0, tris: 0 };
        const eave = new Map();
        // casas nuevas de As Eiras y Belesar: luces en la fachada de la puerta, en dos de cada tres
        const nuevas = Object.entries(globalThis.__LV_PUEBLOS?.aspecto ?? {})
          .map(([id, l]) => [+id, 0, l.e ?? 0])
          .filter(([id]) => id % 3 && lv.eave?.(id) != null && (A.id === `belesar` ? id < 4000 : A.id === `acevedo` ? id >= 5000 : A.id === `eiras` && id > 4000 && id < 5000));
        for (const [id, top0, ...fs] of [...rows(A.H).filter((r) => A.id !== `belesar`), ...nuevas]) {
          const top = lv.eave?.(id) ?? (id >= 3000 ? -1e4 : top0); // Pueblos reales: el alero sigue los pisos de cada casa
          eave.set(id, top);
          const seed = (id * 2654435761) >>> 0,
            multi = seed % 3 === 0;
          let n = 0,
            q = 0;
          for (const i of fs) {
            const f = facade(id, i);
            if (!f) continue;
            for (let t = 0.35; t <= f.L - 0.35; t += 0.42) {
              // un poco descolgadas entre gancho y gancho, cada 1,7 m
              const sag = 0.09 * Math.sin(Math.PI * ((t / 1.7) % 1)),
                x = f.ex + f.ux * t + f.nx * 0.17,
                z = f.ez + f.uz * t + f.nz * 0.17,
                y = top - 0.24 - sag;
              // en cuesta, la pared de arriba puede quedar casi a ras de suelo: ahí no
              if (insideAny(x, z, id) || nearLamp(x, y, z) || !(y - lv.ground(x, z) > 1.8)) continue;
              cell(x, z).L.add(x, y, z, multi ? MULTI[q++ % 4] : WARM);
              n++;
            }
          }
          n && (count.casas++, (count.bombillas += n));
        }
        // guirnaldas de fachada a fachada, con una estrella colgada en medio
        for (const [h1, i1, h2, i2] of rows(A.G)) {
          const F = facade(h1, i1),
            G = facade(h2, i2);
          if (!F || !G) continue;
          const end = (f, id) => {
            const x = f.ex + (f.ux * f.L) / 2 + f.nx * 0.17,
              z = f.ez + (f.uz * f.L) / 2 + f.nz * 0.17,
              g = lv.ground(x - f.nx * 0.5, z - f.nz * 0.5);
            return [x, Math.min(eave.has(id) ? eave.get(id) - 0.4 : 1e9, g + 3.2), z];
          };
          const [ax, ay, az] = end(F, h1),
            [bx, by, bz] = end(G, h2),
            len = Math.hypot(bx - ax, bz - az);
          if (!Number.isFinite(ay + by) || len < 3) continue;
          // que no baje nunca de unos 2,5 m sobre la calle
          const gm = lv.ground((ax + bx) / 2, (az + bz) / 2),
            sag = Math.max(0.08, Math.min(0.35 + len * 0.03, Math.min(ay, by) - gm - 2.55)),
            N = Math.max(4, Math.round(len / 0.38));
          for (let k = 1; k < N; k++) {
            const t = k / N,
              x = ax + (bx - ax) * t,
              z = az + (bz - az) * t,
              y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
            cell(x, z).L.add(x, y, z, k % 2 ? WARM : GOLD);
            count.bombillas++;
          }
          const mx = (ax + bx) / 2,
            mz = (az + bz) / 2,
            my = Math.max((ay + by) / 2 - sag - 0.3, gm + 2.7),
            c = cell(mx, mz);
          c.stars.push(starMesh(mx, my, mz, Math.atan2(bx - ax, bz - az) + Math.PI / 2, 0.38));
          c.L.add(mx, my, mz, GOLD, 4, 0);
          count.guirnaldas++;
          count.tris += 20;
        }
        let bel = null;
        if (A.belen) {
          const [x, z, yaw] = A.belen,
            c = cell(x, z);
          bel = belen(x, z, yaw, c.L, c.stars);
          if (bel) (bel.m && c.meshes.push(bel.m), count.belenes++, (count.tris += bel.tris));
        }
        const out = [];
        for (const c of cells.values()) {
          const g = new T.Group();
          for (const m of c.meshes) g.add(m);
          for (const s of c.stars) g.add(s);
          const pts = pointsObj(c.L);
          pts && g.add(pts);
          pts && !lightMat && (count.tris += pts.userData.tris ?? 0);
          g.visible = !1;
          root.add(g);
          out.push({ g, x: c.x, z: c.z, n: c.L.p.length / 3 });
        }
        return { cells: out, count, belen: bel && { x: bel.x, z: bel.z } };
      }

      // Para el panel y las pruebas
      E.nadalAldeas = { built, areas: AREAS, inSeason, get k() { return k; } };

      let k = 0,
        time = 0,
        wait = 0,
        season = !1;
      const waited = new Map();
      E.bus.on(`frame`, ({ dt = 0.016, env, player }) => {
        const p = player ?? E.player?.();
        if ((wait -= dt) <= 0) ((wait = 2), (season = inSeason()));
        const on = season && !!p && p.space === `earth` && !p.inside;
        root.visible = on;
        if (!on) return;
        const light = env?.light ?? 1,
          want = Math.max(0, Math.min(1, (0.42 - light) / 0.22));
        k += (want - k) * 0.05;
        time += dt;
        if (lightMat) {
          lightMat.uniforms.uK.value = k;
          lightMat.uniforms.uT.value = time;
          lightMat.uniforms.uTw.value = lv.calm?.() ? 0 : 1;
        } else bulbMat.color.copy(BULB_DAY).lerp(BULB_NIGHT, k);
        starMat.color.copy(STAR_DAY).lerp(STAR_NIGHT, k);
        for (const A of AREAS) {
          const dx = Math.max(A.x0 - p.x, 0, p.x - A.x1),
            dz = Math.max(A.z0 - p.z, 0, p.z - A.z1),
            near = Math.hypot(dx, dz) < SEE + 60;
          let B = built.get(A.id);
          if (near && !B) {
            if (!Number.isFinite(lv.ground(p.x, p.z))) continue;
            // espera un momento a que «detalles de aldea» ponga sus farolas
            if (E.aldeaDetalle && !E.aldeaDetalle.built?.get(A.id) && (waited.set(A.id, (waited.get(A.id) ?? 0) + dt), waited.get(A.id) < 3)) continue;
            B = buildArea(A);
            built.set(A.id, B);
          }
          if (!B) continue;
          for (const c of B.cells) c.g.visible = near && Math.hypot(c.x - p.x, c.z - p.z) < SEE + CELL * 0.71;
        }
      });
    },
  });
})();
