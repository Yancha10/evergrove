// Plugin: presa de Belesar
// ------------------------------------------------------------------------------
// Que la presa de Belesar se vea como lo que es: una bóveda de hormigón de unos 120 m que
// cierra el cañón del Miño, con el encoro lleno hasta el muro por un lado y el río muy abajo
// por el otro. Hecho a partir de las fotos del lugar y de Street View (Google Maps) y de los
// datos de la presa (bóveda, 132 m de altura, 500 m de coronación, dos aliviaderos con compuertas).
//
// Qué hace:
//  1. Terreno (en src/ext/zpresa-belesar.js, ver por qué allí): el modelo de elevación dejaba la presa sobre una meseta, con el agua lejos del
//     muro y el cauce empezando 100 m más abajo, así que el muro apenas asomaba. Antes de que el
//     juego lea el terreno (src/ext/terreno-ribeira.js), este plugin ahonda el cañón aguas abajo
//     en forma de V hasta el río, lleva el embalse hasta el paramento de aguas arriba y vuelve a
//     guardar los datos en el mismo formato. Solo baja el suelo, nunca lo sube (salvo el rellano
//     junto a la bajada a la aldea asolagada, que se queda a la altura de la coronación).
//  2. La presa: bóveda con el paramento de aguas abajo curvo, de hormigón claro con chorretones
//     verticales y juntas de tongada; el aliviadero del estribo norte con sus pilas, el puente de
//     maniobra y las compuertas; las rápidas que bajan por el paramento y siguen por la ladera hasta
//     un trampolín sobre el río; la plaza redonda con el monumento al final de la coronación, el ala
//     recta de gravedad, la pasarela a la torre de toma, la caseta del desagüe de fondo con su chorro
//     y la poza al pie.
//  3. Oculta el cuerpo, las juntas y el aliviadero antiguos que dibuja ribeira-sacra.js (no se
//     tocan sus funciones: solo se ponen invisibles esas mallas). La carretera de la coronación,
//     los pretiles, las farolas, la torre de toma y la central siguen siendo los de siempre.
//
// La coronación sigue siendo la misma polilínea (__LV_RS.dam): se camina por ella igual que antes
// y la llegada «Embalse de Belesar» y la bajada a la aldea asolagada siguen en su sitio.
// Coste: unas 25 mallas sencillas y una textura de 256×256, solo cerca de la presa.
// ------------------------------------------------------------------------------
(function () {
  const D = globalThis.__LV_RS,
    G = globalThis.__LV_PRESA;
  if (!D || !G) return;
  const { TOP, RES, RIV, ARC, AL, L, CEN, MID, SPA, CH0, CH1, LANDING, along, nearest, found, thick, faceOff, cambiado } = G;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
    lerp = (a, b, t) => a + (b - a) * t;
  // ---------------------------------------------------------------- 2. la presa
  const E = globalThis.Evergrove;
  E?.use({
    id: `presa-belesar`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.BufferGeometry || !lv) return;
      const DOUBLE = 2,
        REPEAT = 1000;
      const group = new T.Group();
      group.name = `Presa de Belesar (detalle)`;
      group.visible = !1;
      E.world.add(group);
      const geo = (pos, idx, uv) => {
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pos), 3));
        uv && g.setAttribute(`uv`, new T.BufferAttribute(new Float32Array(uv), 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };
      const mats = new Map();
      const mat = (c, o) => {
        const key = c + JSON.stringify(o ?? {});
        if (!mats.has(key)) mats.set(key, new T.MeshLambertMaterial({ color: new T.Color(c), ...(o ?? {}) }));
        return mats.get(key);
      };
      const add = (g, m, name) => {
        const me = new T.Mesh(g, m);
        name && (me.name = name);
        group.add(me);
        return me;
      };
      // Caja girada: centro (x, z), ancho w (a lo largo de yaw), fondo d, alto h desde y0
      const boxG = new T.BoxGeometry(1, 1, 1);
      const box = (x, z, w, d, h, yaw, c, y0, o) => {
        const me = new T.Mesh(boxG, mat(c, o));
        me.scale.set(w, h, d);
        me.position.set(x, y0 + h / 2, z);
        me.rotation.y = -yaw;
        group.add(me);
        return me;
      };

      // Textura del hormigón: claro, con chorretones verticales, juntas de tongada y de bloque
      let concrete = null;
      function concreteTex() {
        if (concrete || typeof document === `undefined`) return concrete;
        const c = document.createElement(`canvas`);
        c.width = c.height = 256;
        const x = c.getContext(`2d`);
        if (!x) return null;
        let seed = 7;
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        x.fillStyle = `#dcd7cb`;
        x.fillRect(0, 0, 256, 256);
        // manchas suaves
        for (let i = 0; i < 40; i++) {
          x.fillStyle = `rgba(${150 + rnd() * 40},${145 + rnd() * 35},${130 + rnd() * 30},${0.05 + rnd() * 0.06})`;
          x.fillRect(rnd() * 256, rnd() * 256, 20 + rnd() * 60, 30 + rnd() * 90);
        }
        // chorretones verticales (lo que más se ve en las fotos)
        for (let i = 0; i < 70; i++) {
          const sx = rnd() * 256,
            sw = 1 + rnd() * 4,
            sy = rnd() * 200,
            sh = 40 + rnd() * 200,
            gr = x.createLinearGradient(0, sy, 0, sy + sh),
            al = 0.08 + rnd() * 0.2;
          gr.addColorStop(0, `rgba(95,92,84,${al})`);
          gr.addColorStop(1, `rgba(95,92,84,0)`);
          x.fillStyle = gr;
          x.fillRect(sx, sy, sw, sh);
          sy + sh > 256 && x.fillRect(sx, sy - 256, sw, sh);
        }
        // juntas de tongada (horizontales) y entre bloques (verticales)
        x.fillStyle = `rgba(120,115,104,0.28)`;
        for (let y = 0; y < 256; y += 32) x.fillRect(0, y, 256, 1.5);
        x.fillStyle = `rgba(110,105,96,0.4)`;
        x.fillRect(0, 0, 2, 256);
        x.fillRect(128, 0, 2, 256);
        concrete = new T.CanvasTexture(c);
        T.SRGB && (concrete.colorSpace = T.SRGB);
        concrete.wrapS = concrete.wrapT = REPEAT;
        concrete.anisotropy = 4;
        return concrete;
      }

      let built = !1;
      function build() {
        if (built) return;
        const g0 = lv.ground?.(MID.x + MID.nx * 120, MID.z + MID.nz * 120);
        if (!Number.isFinite(g0) || g0 === 0) return;
        built = !0;
        const tex = concreteTex();
        const face = new T.MeshLambertMaterial({ color: new T.Color(`#ffffff`), map: tex ?? null, side: DOUBLE });
        tex || face.color.set(`#d6d1c5`);

        // --- cuerpo de la bóveda: paramento de aguas abajo curvo y el de aguas arriba casi vertical
        {
          const R = 12,
            pos = [],
            uv = [],
            ix = [],
            row = 2 * (R + 1) + 2;
          for (let k = 0; k < ARC.length; k++) {
            const a = AL[k],
              { x, z, nx, nz } = along(a),
              f = found(a) - 14;
            // aguas abajo, de la coronación al pie
            for (let j = 0; j <= R; j++) {
              const y = lerp(TOP - 0.02, f, j / R),
                o = faceOff(a, y);
              pos.push(x + nx * o, y, z + nz * o);
              uv.push(a / 22, (TOP - y) / 22);
            }
            // aguas arriba, de la coronación al fondo
            for (let j = 0; j <= R; j++) {
              const y = lerp(TOP - 0.02, f, j / R),
                o = -4.6 - 2.5 * (j / R);
              pos.push(x + nx * o, y, z + nz * o);
              uv.push(a / 22, (TOP - y) / 22);
            }
            // remate de la coronación (sobresale un poco por los dos lados, como en las fotos)
            pos.push(x - nx * 5.2, TOP - 1.4, z - nz * 5.2, x + nx * 5.2, TOP - 1.4, z + nz * 5.2);
            uv.push(a / 22, 0.05, a / 22, 0.05);
            if (k) {
              const A = (k - 1) * row,
                B = k * row;
              for (let j = 0; j < R; j++) {
                ix.push(A + j, B + j, A + j + 1, B + j, B + j + 1, A + j + 1);
                const u = R + 1 + j;
                ix.push(A + u, A + u + 1, B + u, B + u, A + u + 1, B + u + 1);
              }
              // cornisas: del remate al paramento
              const cd = 2 * (R + 1) + 1,
                cu = 2 * (R + 1);
              ix.push(A + cd, B + cd, A + 0, B + cd, B + 0, A + 0);
              ix.push(A + cu, A + R + 1, B + cu, B + cu, A + R + 1, B + R + 1);
            }
          }
          const m = add(geo(pos, ix, uv), face, `Bóveda de Belesar`);
          m.renderOrder = 1;
          // tapas de los extremos (empotradas en la ladera, pero que no se vea hueco)
          const cp = [],
            ci = [];
          for (const k of [0, ARC.length - 1]) {
            const A = k * row,
              b0 = cp.length / 3,
              ring = [];
            for (let j = 0; j <= R; j++) ring.push(A + j);
            for (let j = R; j >= 0; j--) ring.push(A + R + 1 + j);
            let cx = 0,
              cy = 0,
              cz = 0;
            for (const v of ring) ((cx += pos[v * 3]), (cy += pos[v * 3 + 1]), (cz += pos[v * 3 + 2]));
            cp.push(cx / ring.length, cy / ring.length, cz / ring.length);
            for (const v of ring) cp.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
            for (let r = 0; r < ring.length; r++) ci.push(b0, b0 + 1 + r, b0 + 1 + ((r + 1) % ring.length));
          }
          add(geo(cp, ci), mat(`#cfcabf`, { side: DOUBLE }));
        }
        // --- impostas: dos líneas de galería que recorren el paramento de aguas abajo
        {
          const pos = [],
            ix = [];
          for (const yy of [TOP - 30, TOP - 62]) {
            const b0 = pos.length / 3;
            let c = 0;
            for (let k = 0; k < ARC.length; k++) {
              const a = AL[k];
              if (found(a) - 6 > yy) continue;
              const { x, z, nx, nz } = along(a),
                o = faceOff(a, yy);
              pos.push(x + nx * (o + 0.05), yy, z + nz * (o + 0.05), x + nx * (o + 1.1), yy, z + nz * (o + 1.1), x + nx * (o + 1.1), yy + 0.45, z + nz * (o + 1.1));
              if (c) {
                const A = b0 + (c - 1) * 3,
                  B = b0 + c * 3;
                ix.push(A, B, A + 1, B, B + 1, A + 1, A + 1, B + 1, A + 2, B + 1, B + 2, A + 2);
              }
              c++;
            }
          }
          pos.length && add(geo(pos, ix), mat(`#bdb8ab`, { side: DOUBLE }));
        }

        // --- aliviadero del estribo norte: 4 vanos con compuertas, pilas y puente de maniobra
        const SP0 = 14,
          SP1 = 58,
          NB = 4,
          PIER = 2.6;
        const bayW = (SP1 - SP0 - PIER * (NB + 1)) / NB;
        const spMid = along((SP0 + SP1) / 2);
        {
          for (let b = 0; b <= NB; b++) {
            const a = SP0 + PIER / 2 + b * (bayW + PIER),
              q = along(a),
              yaw = Math.atan2(q.tz, q.tx);
            // pila: sobresale hacia el embalse (la carretera pasa por detrás, libre) y sube sobre la coronación
            box(q.x - q.nx * 8, q.z - q.nz * 8, PIER, 6.6, TOP + 6 - (RES - 6), yaw, `#d9d4c8`, RES - 6);
            // tajamar redondeado hacia el embalse
            box(q.x - q.nx * 12, q.z - q.nz * 12, PIER * 0.7, 1.4, TOP - 1 - (RES - 6), yaw, `#cfcabe`, RES - 6);
            // caseta de maquinaria encima de cada pila
            box(q.x - q.nx * 8, q.z - q.nz * 8, PIER + 0.8, 3.4, 2, yaw, `#ece9e1`, TOP + 6);
            box(q.x - q.nx * 8, q.z - q.nz * 8, PIER + 1.2, 3.8, 0.3, yaw, `#9a6b52`, TOP + 8);
          }
          // puente de maniobra: viga entre pilas, con los huecos debajo (los «marcos» que se ven de lejos)
          for (let b = 0; b < NB; b++) {
            const a = SP0 + PIER + bayW / 2 + b * (bayW + PIER),
              q = along(a),
              yaw = Math.atan2(q.tz, q.tx);
            box(q.x - q.nx * 8, q.z - q.nz * 8, bayW + 0.4, 2.4, 1.3, yaw, `#d4cfc3`, TOP + 4.6);
            // compuerta de segmento (verde gris) que cierra el vano, con sus nervios
            box(q.x - q.nx * 10.6, q.z - q.nz * 10.6, bayW - 0.2, 0.7, 8.5, yaw, `#5b7272`, TOP - 9.5);
            for (let r = 0; r < 4; r++) box(q.x - q.nx * 11.05, q.z - q.nz * 11.05, bayW - 0.4, 0.25, 0.25, yaw, `#46595a`, TOP - 8.8 + r * 2.2);
            // umbral del vano: el agua pasa por encima hacia las rápidas
            box(q.x - q.nx * 7.6, q.z - q.nz * 7.6, bayW, 5.6, TOP - 9.5 - (RES - 6), yaw, `#cdc8bc`, RES - 6);
          }
        }
        // --- rápidas: bajan pegadas al paramento y siguen por la ladera hasta un trampolín
        {
          const aC = SPA,
            q0 = along(aC),
            WD = 26;
          // por el paramento, desde debajo de los vanos hasta el pie
          const pts = [];
          for (let t = 0; t <= 1.0001; t += 1 / 10) {
            const y = lerp(TOP - 3, CH0[1], t),
              o = faceOff(aC, y) + 0.3;
            pts.push([q0.x + q0.nx * o, y, q0.z + q0.nz * o]);
          }
          // y ladera abajo, en línea, hasta el río (el terreno ya tiene su caja abierta)
          const NS = 14;
          for (let i = 1; i <= NS; i++) {
            const t = i / NS;
            pts.push([lerp(CH0[0], CH1[0], t), lerp(CH0[1], CH1[1], t), lerp(CH0[2], CH1[2], t)]);
          }
          // trampolín: el último tramo sube un poco
          const pe = pts[pts.length - 1],
            pp = pts[pts.length - 2],
            ex = pe[0] - pp[0],
            ez = pe[2] - pp[2],
            el = Math.hypot(ex, ez) || 1;
          pts.push([pe[0] + (ex / el) * 7, pe[1] + 2.2, pe[2] + (ez / el) * 7]);
          // sección: muro, solera, muro central, solera, muro (dos canales, como en el satélite)
          const sec = [
            [-WD / 2 - 1.2, 4.2],
            [-WD / 2 - 1.2, 0],
            [-WD / 2, 0],
            [-WD / 2, 3.8],
            [-WD / 2, 0],
            [-0.7, 0],
            [-0.7, 3.4],
            [0.7, 3.4],
            [0.7, 0],
            [WD / 2, 0],
            [WD / 2, 3.8],
            [WD / 2, 0],
            [WD / 2 + 1.2, 0],
            [WD / 2 + 1.2, 4.2],
          ];
          const pos = [],
            uv = [],
            ix = [],
            NSc = sec.length;
          let acc = 0;
          pts.forEach((p, k) => {
            const a = pts[Math.max(0, k - 1)],
              b = pts[Math.min(pts.length - 1, k + 1)],
              dx = b[0] - a[0],
              dz = b[2] - a[2],
              l = Math.hypot(dx, dz) || 1,
              nx = -dz / l,
              nz = dx / l;
            k && (acc += Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1], p[2] - pts[k - 1][2]));
            for (const [o, h] of sec) {
              pos.push(p[0] + nx * o, p[1] + h, p[2] + nz * o);
              uv.push(o / 22, acc / 22);
            }
            if (k) {
              const A = (k - 1) * NSc,
                B = k * NSc;
              for (let c = 0; c < NSc - 1; c++) ix.push(A + c, B + c, A + c + 1, B + c, B + c + 1, A + c + 1);
            }
          });
          add(geo(pos, ix, uv), face, `Rápidas del aliviadero`);
          // un hilo de agua clara por la solera de cada canal
          const wp = [],
            wi = [];
          pts.forEach((p, k) => {
            const a = pts[Math.max(0, k - 1)],
              b = pts[Math.min(pts.length - 1, k + 1)],
              dx = b[0] - a[0],
              dz = b[2] - a[2],
              l = Math.hypot(dx, dz) || 1,
              nx = -dz / l,
              nz = dx / l;
            for (const o of [-WD / 2 + 0.4, -1.1, 1.1, WD / 2 - 0.4]) wp.push(p[0] + nx * o, p[1] + 0.12, p[2] + nz * o);
            if (k) {
              const A = (k - 1) * 4,
                B = k * 4;
              for (const c of [0, 2]) wi.push(A + c, B + c, A + c + 1, B + c, B + c + 1, A + c + 1);
            }
          });
          const wm = add(geo(wp, wi), mat(`#cfe3e0`, { transparent: !0, opacity: 0.35, side: DOUBLE, depthWrite: !1 }), `Agua del aliviadero`);
          wm.renderOrder = 2;
        }

        // --- plaza redonda con el monumento, al final de la coronación (lado del aliviadero)
        {
          const q = along(0),
            px = q.x - q.tx * 22 - q.nx * 12,
            pz = q.z - q.tz * 22 - q.nz * 12,
            gy = lv.ground(px, pz);
          const R = 19;
          const disc = new T.Mesh(new T.CylinderGeometry(R, R + 0.6, TOP - (RES - 3), 40), mat(`#bdb7aa`));
          disc.position.set(px, (TOP + RES - 3) / 2 - 0.15, pz);
          group.add(disc);
          const top = new T.Mesh(new T.CylinderGeometry(R - 0.6, R - 0.6, 0.3, 40), mat(`#9f9a90`));
          top.position.set(px, TOP, pz);
          group.add(top);
          // pretil de la plaza
          for (let i = 0; i < 40; i++) {
            const t = (i / 40) * Math.PI * 2;
            box(px + Math.cos(t) * (R - 0.4), pz + Math.sin(t) * (R - 0.4), 3.1, 0.35, 1.05, t + Math.PI / 2, `#e6e2d8`, TOP);
          }
          // fuente redonda con césped y el monumento en el centro
          const ring = new T.Mesh(new T.CylinderGeometry(7.5, 7.8, 0.8, 32), mat(`#d3cec2`));
          ring.position.set(px, TOP + 0.4, pz);
          const grass = new T.Mesh(new T.CylinderGeometry(6.9, 6.9, 0.85, 32), mat(`#7f9a5c`));
          grass.position.set(px, TOP + 0.42, pz);
          const ped = new T.Mesh(new T.CylinderGeometry(1.1, 1.5, 3.2, 8), mat(`#cfcabf`));
          ped.position.set(px, TOP + 2.3, pz);
          const fig = new T.Mesh(new T.CylinderGeometry(0.35, 0.55, 3.4, 8), mat(`#6d6a64`));
          fig.position.set(px, TOP + 5.5, pz);
          const head = new T.Mesh(new T.SphereGeometry(0.42, 10, 8), mat(`#6d6a64`));
          head.position.set(px, TOP + 7.4, pz);
          group.add(ring, grass, ped, fig, head);
          // ala recta de gravedad: la coronación sigue hacia el este con su carretera
          const wx = q.x - q.tx * 50,
            wz = q.z - q.tz * 50,
            yaw = Math.atan2(q.tz, q.tx),
            wg = Math.min(lv.ground(wx, wz), lv.ground(q.x - q.tx * 30, q.z - q.tz * 30));
          if (Number.isFinite(wg) && wg < TOP) {
            box(wx, wz, 70, 9.2, TOP - wg + 6, yaw, `#d6d1c5`, wg - 6);
            box(wx, wz, 70, 6.6, 0.12, yaw, `#4d4d4f`, TOP);
            for (const o of [-4.2, 4.2]) box(wx + q.nx * o, wz + q.nz * o, 70, 0.32, 1.1, yaw, `#e6e2d8`, TOP);
            // talud escalonado de aguas abajo
            for (let st = 1; st <= 6; st++) {
              const h = TOP - wg - st * ((TOP - wg) / 7);
              h > 1 && box(wx + q.nx * (4.6 + st * 2.2), wz + q.nz * (4.6 + st * 2.2), 70, 2.2, h, yaw, `#cfcabe`, wg - 4);
            }
          }
        }

        // --- balcón de aguas abajo junto a la bajada a la aldea asolagada (tapa el rellano del terreno)
        if (LANDING) {
          const nr = nearest(LANDING[0], LANDING[1]),
            q = along(nr.a),
            yaw = Math.atan2(q.tz, q.tx),
            cx = q.x + q.nx * 8,
            cz = q.z + q.nz * 8;
          box(cx, cz, 26, 7.5, 16, yaw, `#d3cec2`, TOP - 16.2);
          box(q.x + q.nx * 11.6, q.z + q.nz * 11.6, 26, 0.3, 1.05, yaw, `#e6e2d8`, TOP);
          for (const o of [-13, 13]) box(cx + q.tx * o, cz + q.tz * o, 0.3, 7.5, 1.05, yaw, `#e6e2d8`, TOP);
        }
        // --- pasarela a la torre de toma (la torre la dibuja ribeira-sacra.js)
        const X = D.damX ?? {};
        if (X.intake) {
          const [ix, iz] = X.intake,
            nr = nearest(ix, iz),
            q = along(nr.a),
            sx = q.x - q.nx * 4.6,
            sz = q.z - q.nz * 4.6,
            dx = ix - sx,
            dz = iz - sz,
            len = Math.hypot(dx, dz);
          if (len > 6 && len < 120) {
            const yaw = Math.atan2(dz, dx),
              cx = (ix + sx) / 2,
              cz = (iz + sz) / 2;
            box(cx, cz, len, 2.4, 0.6, yaw, `#b9b4a8`, TOP + 1.9);
            for (const o of [-1.15, 1.15]) box(cx - Math.sin(yaw) * o, cz + Math.cos(yaw) * o, len, 0.1, 1, yaw, `#c99a2e`, TOP + 2.5);
            const n = Math.floor(len / 18);
            for (let k = 1; k <= n; k++) {
              const t = k / (n + 1);
              box(sx + dx * t, sz + dz * t, 1.6, 1.6, TOP + 1.9 - (RES - 40), yaw, `#c6c1b5`, RES - 40);
            }
          }
        }

        // --- al pie: poza, caseta del desagüe de fondo y su chorro
        {
          const o = thick(CEN),
            tx = MID.x + MID.nx * (o + 4),
            tz = MID.z + MID.nz * (o + 4),
            yaw = Math.atan2(MID.tz, MID.tx),
            y0 = RIV + 0.5;
          box(tx, tz, 26, 10, 5, yaw, `#cfcabe`, y0 - 4); // losa del pie
          box(tx - MID.tx * 6, tz - MID.tz * 6, 6, 5, 4, yaw, `#e8e5dd`, y0 + 1); // casetas de válvulas
          box(tx - MID.tx * 6, tz - MID.tz * 6, 6.6, 5.6, 0.3, yaw, `#f4f3ef`, y0 + 5);
          box(tx + MID.tx * 5, tz + MID.tz * 5, 5, 4, 3.4, yaw, `#e8e5dd`, y0 + 1);
          box(tx + MID.tx * 5, tz + MID.tz * 5, 5.6, 4.6, 0.3, yaw, `#f4f3ef`, y0 + 4.4);
          box(tx, tz, 1.6, 1.6, 1.6, yaw, `#6f7376`, y0 + 2.2); // boca del desagüe
          // chorro: un cono blanco y espuma en la poza
          const jet = new T.Mesh(new T.CylinderGeometry(4.5, 0.6, 26, 12, 1, !0), mat(`#f4f7f6`, { transparent: !0, opacity: 0.55, depthWrite: !1, side: DOUBLE }));
          jet.position.set(tx + MID.nx * 14, y0 + 6, tz + MID.nz * 14);
          jet.lookAt(tx + MID.nx * 30, y0 + 12, tz + MID.nz * 30);
          jet.rotateX(Math.PI / 2);
          jet.name = `Chorro del desagüe`;
          group.add(jet);
          const foam = new T.Mesh(new T.CircleGeometry(9, 20), mat(`#eef3f1`, { transparent: !0, opacity: 0.6, depthWrite: !1 }));
          foam.rotation.x = -Math.PI / 2;
          foam.position.set(tx + MID.nx * 30, RIV + 0.15, tz + MID.nz * 30);
          group.add(foam);
          anim.push((t) => {
            jet.scale.set(1 + Math.sin(t * 2.3) * 0.04, 1 + Math.sin(t * 1.7) * 0.05, 1 + Math.sin(t * 2.3) * 0.04);
            foam.material.opacity = 0.5 + Math.sin(t * 1.3) * 0.1;
          });
        }
      }
      const anim = [];

      // Ocultar el cuerpo, las juntas y el aliviadero antiguos (ribeira-sacra.js) cuando existan.
      let oldDone = 0;
      const oldC = new Set([0xcfcabf, 0xb3ada2, 0xd6d1c6, 0x4f6a74, 0xbdb7aa, 0xc9c4b8]);
      const ch = D.damX?.chute?.[0];
      function hideOld() {
        if (oldDone >= 2) return;
        const rs = lv.scene?.()?.getObjectByName?.(`Ribeira Sacra`);
        if (!rs) return;
        let late = !1;
        for (const o of rs.children) {
          if (!o.isMesh || !o.visible) continue;
          const c = o.material?.color?.getHex?.();
          if (o.name === `Presa de Belesar` || o.name === `Aliviadero de Belesar`) {
            o.visible = !1;
            continue;
          }
          if (!oldC.has(c)) continue;
          // juntas: malla suelta con muchos vértices junto a la presa
          if (c === 0xb3ada2 && !o.geometry?.parameters) {
            o.visible = !1;
            continue;
          }
          // pilas, compuertas y losa del aliviadero antiguo: cajas junto al arranque de la rápida
          if (ch && o.position && Math.hypot(o.position.x - ch[0], o.position.z - ch[1]) < 45) ((o.visible = !1), (late = !0));
          else if (ch && o.geometry?.attributes?.position) {
            const a = o.geometry.attributes.position;
            if (a.count === 8 && Math.hypot(a.getX(0) - ch[0], a.getZ(0) - ch[1]) < 45) ((o.visible = !1), (late = !0));
          }
        }
        late && (oldDone = 2);
        oldDone < 2 && rs.getObjectByName?.(`Catamarán`) && (oldDone = 2);
      }

      E.bus.on(`frame`, ({ player, t }) => {
        const p = player ?? E.player();
        const on = !!p && p.space === `earth` && !p.inside && p.x > 4600 && p.z < 2600;
        group.visible = on;
        if (!on) return;
        build();
        hideOld();
        for (const f of anim) f(t ?? 0);
      });
      E.presaBelesar = { terreno: cambiado, celdas: D.presa?.celdas ?? 0, coronacion: L };
    },
  });
})();
