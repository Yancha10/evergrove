// Plugin: la coronación de la presa de Belesar
// ------------------------------------------------------------------------------
// Andando por encima de la presa se veía una carretera entre dos muros, con árboles y hierba
// encima: no parecía una presa. En las fotos y en Street View, desde la coronación se ve el
// encoro a un lado, casi a ras, y al otro el vacío del paramento hasta el río, tras una baranda.
// Este plugin (complementa a presa-belesar.js, que dibuja la bóveda) hace tres cosas:
//  1. Quita la vegetación que caía sobre la coronación (árboles, matas, hierba y flores de las
//     arboledas del juego): solo esconde esos ejemplares, encima del muro, no toca el resto.
//  2. Cambia los dos muros macizos de 1,1 m (ribeira-sacra.js) por un pretil bajo de hormigón
//     hacia el embalse y, hacia aguas abajo, un bordillo con baranda metálica abierta, para que se
//     vea el agua por un lado y la caída por el otro. Los muros viejos solo se ponen invisibles.
//     Se deja libre el hueco del balcón de la bajada a la aldea asolagada.
//  3. Dibuja la carretera que ahora sigue pasado cada extremo hasta el terreno de la orilla (antes
//     terminaba en seco y un muro en redondo no dejaba salir; ver «Pulido (presa)» en src/evergrove.js).
//  4. Un letrero «Presa de Belesar» en cada extremo de la coronación.
// Solo es dibujo: se sigue caminando por la coronación exactamente igual que antes.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove,
    G = globalThis.__LV_PRESA;
  if (!E || !G?.ARC?.length) return;
  const { TOP, RES, L, along, nearest, LANDING } = G;
  E.use({
    id: `presa-coronacion`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.BufferGeometry || !lv) return;
      const group = new T.Group();
      group.name = `Coronación de la presa de Belesar`;
      group.visible = !1;
      E.world.add(group);
      const mat = (c, o = {}) => new T.MeshLambertMaterial({ color: new T.Color(c), ...o });
      const geo = (pos, idx) => {
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(pos), 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };
      const aBalcon = LANDING ? nearest(LANDING[0], LANDING[1]).a : -99;
      const STEP = 2;
      const N = Math.ceil(L / STEP);
      const at = (k) => along(Math.min(L, k * STEP));

      // Banda continua a lo largo de la coronación: de s0 a s1 (distancia lateral, + aguas abajo),
      // de y0 a y1 sobre la coronación; se salta los tramos en que salta(a) es cierto.
      function banda(pos, idx, s0, s1, y0, y1, salta) {
        for (let k = 0; k < N; k++) {
          const a0 = k * STEP,
            a1 = Math.min(L, a0 + STEP);
          if (salta?.((a0 + a1) / 2)) continue;
          const p = along(a0),
            q = along(a1),
            v = pos.length / 3;
          const P = (pt, s, y) => [pt.x + pt.nx * s, TOP + y, pt.z + pt.nz * s];
          // caja: cuatro caras largas (abajo no hace falta)
          pos.push(...P(p, s0, y0), ...P(q, s0, y0), ...P(q, s0, y1), ...P(p, s0, y1));
          pos.push(...P(p, s1, y0), ...P(q, s1, y0), ...P(q, s1, y1), ...P(p, s1, y1));
          idx.push(v, v + 1, v + 2, v, v + 2, v + 3); // cara s0
          idx.push(v + 4, v + 6, v + 5, v + 4, v + 7, v + 6); // cara s1
          idx.push(v + 3, v + 2, v + 6, v + 3, v + 6, v + 7); // arriba
        }
      }
      const enBalcon = (a) => Math.abs(a - aBalcon) < 4;
      let built = !1;
      function build() {
        if (built) return;
        built = !0;
        // 1) pretil bajo hacia el embalse (s < 0): 0,75 m, con albardilla un poco más clara
        {
          const pos = [],
            idx = [];
          banda(pos, idx, -4.35, -4.0, 0, 0.75);
          group.add(new T.Mesh(geo(pos, idx), mat(`#d9d4c8`, { side: 2 })));
          const p2 = [],
            i2 = [];
          banda(p2, i2, -4.42, -3.93, 0.75, 0.84);
          group.add(new T.Mesh(geo(p2, i2), mat(`#ebe7dd`, { side: 2 })));
        }
        // 2) aguas abajo (s > 0): bordillo de 0,35 m y baranda abierta (postes cada 2 m y dos tubos)
        {
          const pos = [],
            idx = [];
          banda(pos, idx, 4.0, 4.3, 0, 0.35, enBalcon);
          group.add(new T.Mesh(geo(pos, idx), mat(`#d9d4c8`, { side: 2 })));
          const rp = [],
            ri = [];
          banda(rp, ri, 4.12, 4.2, 1.02, 1.1, enBalcon);
          banda(rp, ri, 4.13, 4.19, 0.66, 0.71, enBalcon);
          const metal = mat(`#5c6b6a`, { side: 2 });
          group.add(new T.Mesh(geo(rp, ri), metal));
          const poste = new T.BoxGeometry(0.08, 0.75, 0.08);
          const n = N + 1;
          const postes = new T.InstancedMesh(poste, metal, n);
          const m = new T.Matrix4(),
            qn = new T.Quaternion(),
            sc = new T.Vector3(1, 1, 1),
            up = new T.Vector3(0, 1, 0);
          let c = 0;
          for (let k = 0; k <= N; k++) {
            const a = Math.min(L, k * STEP);
            if (enBalcon(a)) continue;
            const p = at(k);
            qn.setFromAxisAngle(up, Math.atan2(p.tx, p.tz));
            m.compose(new T.Vector3(p.x + p.nx * 4.16, TOP + 0.35 + 0.375, p.z + p.nz * 4.16), qn, sc);
            postes.setMatrixAt(c++, m);
          }
          postes.count = c;
          group.add(postes);
        }
        // 3) la carretera sigue pasado cada extremo hasta el terreno de la orilla (el juego deja
        //    caminar por esa prolongación: ver «Pulido (presa)» en src/evergrove.js), con su terraplén
        const ends = globalThis.__LV_RS?.extremos?.() ?? [];
        for (const e of ends) {
          const rp = [],
            ri = [],
            wp = [],
            wi = [];
          const lat = (s, o) => [e.x + e.dx * s + e.dz * o, e.z + e.dz * s - e.dx * o];
          const n = Math.max(1, Math.ceil(e.len + 1));
          for (let k = 0; k < n; k++) {
            const s0 = k - 0.3,
              s1 = Math.min(e.len + 0.8, k + 1);
            const [ax, az] = lat(s0, -3.3),
              [bx, bz] = lat(s0, 3.3),
              [cx, cz] = lat(s1, 3.3),
              [dx, dz] = lat(s1, -3.3),
              v = rp.length / 3;
            rp.push(ax, TOP + 0.06, az, bx, TOP + 0.06, bz, cx, TOP + 0.06, cz, dx, TOP + 0.06, dz);
            ri.push(v, v + 1, v + 2, v, v + 2, v + 3);
            // terraplén a los lados, del borde de la carretera hasta el terreno
            for (const o of [-4.0, 4.0]) {
              const [px, pz] = lat(s0, o),
                [qx, qz] = lat(s1, o),
                gp = Math.min(TOP, lv.ground?.(px, pz) ?? TOP - 6),
                gq = Math.min(TOP, lv.ground?.(qx, qz) ?? TOP - 6),
                w = wp.length / 3;
              wp.push(px, TOP + 0.35, pz, qx, TOP + 0.35, qz, qx, gq - 1, qz, px, gp - 1, pz);
              wi.push(w, w + 1, w + 2, w, w + 2, w + 3);
            }
            // y debajo de la carretera, para que no se vea hueco desde abajo
            const [ux, uz] = lat(s0, 0),
              gu = Math.min(TOP, lv.ground?.(ux, uz) ?? TOP - 6),
              w2 = wp.length / 3;
            wp.push(ax, TOP, az, bx, TOP, bz, bx, gu - 1, bz, ax, gu - 1, az);
            wi.push(w2, w2 + 1, w2 + 2, w2, w2 + 2, w2 + 3);
          }
          group.add(new T.Mesh(geo(rp, ri), mat(`#4d4d4f`, { side: 2 })));
          group.add(new T.Mesh(geo(wp, wi), mat(`#cfc9bc`, { side: 2 })));
        }

        // 4) letreros en los dos extremos
        const cv = typeof document !== `undefined` ? document.createElement(`canvas`) : null;
        const g2 = cv?.getContext?.(`2d`);
        let tex = null;
        if (g2 && T.CanvasTexture) {
          ((cv.width = 512), (cv.height = 192));
          g2.fillStyle = `#1f4d5a`;
          g2.fillRect(0, 0, 512, 192);
          g2.strokeStyle = `#f3efe4`;
          g2.lineWidth = 8;
          g2.strokeRect(10, 10, 492, 172);
          g2.fillStyle = `#f3efe4`;
          g2.textAlign = `center`;
          g2.font = `bold 62px sans-serif`;
          g2.fillText(`PRESA DE`, 256, 86);
          g2.fillText(`BELESAR`, 256, 152);
          tex = new T.CanvasTexture(cv);
        }
        const panelMat = tex ? new T.MeshBasicMaterial({ map: tex, side: 2 }) : mat(`#1f4d5a`, { side: 2 });
        // justo antes de cada extremo de la coronación, en tierra firme, a un lado de la carretera
        for (const [a, dir] of [
          [0, -1],
          [L, 1],
        ]) {
          const p = along(a),
            sign = new T.Group();
          const poste1 = new T.Mesh(new T.BoxGeometry(0.1, 2.2, 0.1), mat(`#6b7372`));
          const poste2 = poste1.clone();
          (poste1.position.set(-0.85, 1.1, 0), poste2.position.set(0.85, 1.1, 0));
          const panel = new T.Mesh(new T.PlaneGeometry(2.1, 0.79), panelMat);
          panel.position.set(0, 1.95, 0.06);
          sign.add(poste1, poste2, panel);
          const e = ends[dir < 0 ? 0 : 1],
            far = (e?.len ?? 5) + 2.5,
            x = p.x + p.tx * dir * far + p.nx * 4.9,
            z = p.z + p.tz * dir * far + p.nz * 4.9,
            g = lv.ground?.(x, z);
          sign.position.set(x, Number.isFinite(g) && Math.abs(g - TOP) < 6 ? g : TOP, z);
          // de cara a quien llega por la carretera hacia la presa
          sign.rotation.y = Math.atan2(p.tx * dir, p.tz * dir);
          group.add(sign);
        }
      }

      // Muros viejos de ribeira-sacra.js: malla de color #e6e2d8 cuyos vértices van por la coronación a ±4,1 m.
      let viejos = !1;
      function ocultarViejos() {
        if (viejos) return;
        const rs = lv.scene?.()?.getObjectByName?.(`Ribeira Sacra`);
        if (!rs) return;
        for (const o of rs.children) {
          if (!o.isMesh || o.material?.color?.getHex?.() !== 0xe6e2d8) continue;
          const a = o.geometry?.attributes?.position;
          if (!a || a.count < 8) continue;
          const n = nearest(a.getX(0), a.getZ(0)),
            n2 = nearest(a.getX(a.count - 1), a.getZ(a.count - 1));
          if (Math.abs(Math.abs(n.s) - 4.1) < 1.2 && Math.abs(Math.abs(n2.s) - 4.1) < 1.2 && Math.abs(a.getY(0) - TOP) < 3) {
            o.visible = !1;
            viejos = !0;
          }
        }
      }

      // Vegetación sobre la coronación: ejemplares de las mallas repetidas (InstancedMesh) del juego.
      const vistos = new WeakMap();
      const M = new T.Matrix4(),
        V = new T.Vector3(),
        cero = new T.Matrix4().makeScale(0, 0, 0);
      let quitados = 0;
      // la coronación y su prolongación hasta cada orilla (carretera y bordes)
      let lim = null;
      function sobreLaCoronacion(x, y, z) {
        if (y < RES - 1 || y > TOP + 14) return !1;
        lim ??= (() => {
          const e = globalThis.__LV_RS?.extremos?.() ?? [];
          return [-(e[0]?.len ?? 0) - 1.5, L + (e[1]?.len ?? 0) + 1.5];
        })();
        const n = nearest(x, z);
        return n.a > lim[0] && n.a < lim[1] && Math.abs(n.s) < 6.5;
      }
      // Se vuelve a mirar una malla cuando el juego cambia sus ejemplares (las arboledas y la hierba
      // se recolocan al moverse por el mundo), por eso se guarda la versión de sus matrices.
      function limpiar() {
        lv.scene?.()?.traverse?.((o) => {
          if (!o.isInstancedMesh || o.parent === group || vistos.get(o) === o.instanceMatrix.version) return;
          o.updateMatrixWorld?.();
          let tocado = !1;
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, M);
            M.premultiply(o.matrixWorld);
            V.setFromMatrixPosition(M);
            if (sobreLaCoronacion(V.x, V.y, V.z)) {
              o.setMatrixAt(i, cero);
              tocado = !0;
              quitados++;
            }
          }
          if (tocado) {
            o.instanceMatrix.needsUpdate = !0;
            o.computeBoundingSphere?.();
          }
          vistos.set(o, o.instanceMatrix.version);
        });
      }

      let espera = 0;
      E.bus.on(`frame`, ({ dt, player }) => {
        const p = player ?? E.player?.();
        const on = !!p && p.space === `earth` && !p.inside && p.x > 4600 && p.z < 2600;
        group.visible = on;
        if (!on) return;
        build();
        ocultarViejos();
        if ((espera -= dt || 0.016) <= 0) ((espera = 1.5), limpiar());
      });
      E.presaCoronacion = {
        get quitados() {
          return quitados;
        },
        get murosViejos() {
          return viejos;
        },
      };
    },
  });
})();
