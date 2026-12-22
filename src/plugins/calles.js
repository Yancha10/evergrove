// Plugin: calles con nombre y buscador
// ------------------------------------------------------------------------------
// Placas en las calles de As Eiras y en las carreteras de Belesar con el nombre que tienen
// en la cartografía pública (datos en src/ext/zona-pueblos.js, «nombres»). La calle en la
// que estás sale en el rótulo de arriba; en el buscador del mapa se puede ir a cualquiera,
// a los bares y adegas, y a «Mi casa» (la que cada uno marque; se guarda en su dispositivo).
// Burgueira y Belesar no tienen calles con nombre en esa cartografía: no se inventan.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `calles`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv,
        P = globalThis.__LV_PUEBLOS;
      if (!lv?.roadsNear || !P?.nombres) return;
      const say = (t) => E.ui?.notify?.(t);

      const seg = (x, z, a, b) => {
        const dx = b[0] - a[0],
          dz = b[1] - a[1],
          t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        return [a[0] + dx * t, a[1] + dz * t, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)];
      };
      const CALLES = P.nombres.map(([pueblo, nombre, path]) => {
        const S = [0];
        for (let i = 1; i < path.length; i++) S.push(S[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
        const xs = path.map((p) => p[0]),
          zs = path.map((p) => p[1]);
        return { pueblo, nombre, path, S, L: S[S.length - 1], box: [Math.min(...xs) - 12, Math.min(...zs) - 12, Math.max(...xs) + 12, Math.max(...zs) + 12] };
      });
      const punto = (c, s) => {
        let i = 1;
        while (i < c.S.length - 1 && c.S[i] < s) i++;
        const a = c.path[i - 1],
          b = c.path[i],
          l = c.S[i] - c.S[i - 1] || 1,
          t = Math.max(0, Math.min(1, (s - c.S[i - 1]) / l));
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
      };

      // ---------- ¿en qué calle estoy? ----------
      E._calle = (x, z) => {
        let best = 9,
          n = ``;
        for (const c of CALLES) {
          if (x < c.box[0] || z < c.box[1] || x > c.box[2] || z > c.box[3]) continue;
          for (let i = 1; i < c.path.length; i++) {
            const d = seg(x, z, c.path[i - 1], c.path[i])[2];
            d < best && ((best = d), (n = c.nombre));
          }
        }
        return n;
      };

      // ---------- placas ----------
      const root = new T.Group();
      root.name = `Placas de calle`;
      E.world.add(root);
      let postes = null;
      function plan() {
        const H = lv.houses().map((h) => [h[3], h[4], Math.hypot(h[5], h[6]) / 2]);
        postes = [];
        const bar = E.pueblos?.bar?.();
        for (const c of CALLES) {
          // al principio, al final y cada 220 m si es larga
          const at = c.L < 60 ? [c.L * 0.3] : [7, c.L - 7];
          for (let s = 220; s < c.L - 110; s += 220) at.push(s);
          for (const s0 of at)
            busca: for (const ds of [0, 5, -5, 10, 16, -14]) {
              const s = s0 + ds;
              if (s < 0 || s > c.L) continue;
              let [x, z, ux, uz] = punto(c, s);
              // el trazado de los nombres es aproximado: se ajusta a la calzada de verdad
              let bd = 10,
                q = null,
                w = 1.24;
              for (const r of lv.roadsNear(x, z, 40))
                for (let i = 1; i < r.path.length; i++) {
                  const k = seg(x, z, r.path[i - 1], r.path[i]);
                  if (k[2] < bd) {
                    const dx = r.path[i][0] - r.path[i - 1][0],
                      dz = r.path[i][1] - r.path[i - 1][1],
                      l = Math.hypot(dx, dz) || 1;
                    if (Math.abs((dx * ux + dz * uz) / l) < 0.7) continue; // es la calle que cruza
                    ((bd = k[2]), (q = [k[0], k[1], dx / l, dz / l]), (w = [2.83, 1.993, 1.24, 0.854][r.kind] ?? 1.24));
                  }
                }
              if (q) [x, z, ux, uz] = q;
              for (const lado of [1, -1]) {
                const o = (w + 0.8) * lado,
                  px = x - uz * o,
                  pz = z + ux * o;
                if (H.some(([a, b, r]) => Math.abs(a - px) < 30 && Math.hypot(a - px, b - pz) < Math.min(r, 9) * 0.75 + 0.6)) continue;
                if (postes.some((e) => Math.hypot(e.x - px, e.z - pz) < (e.n === c.nombre ? 60 : 1.6))) continue;
                if (lv.wet?.(px, pz) || (bar && Math.hypot(bar.x - px, bar.z - pz) < 15)) continue; // ni en la terraza de Chapiñas
                // en diagonal: se lee yendo por la calle y llegando de la que cruza
                postes.push({ x: px, z: pz, yaw: Math.atan2(ux, uz) + (Math.PI / 4) * lado, n: c.nombre, m: null });
                break busca;
              }
            }
        }
      }
      const mats = new Map();
      const mat = (n) => {
        if (mats.has(n)) return mats.get(n);
        const c = document.createElement(`canvas`);
        ((c.width = 512), (c.height = 144));
        const g = c.getContext(`2d`),
          lu = /^[A-Z]{2}-/.test(n);
        g.fillStyle = lu ? `#f5c518` : `#fbfaf5`;
        g.fillRect(0, 0, 512, 144);
        g.strokeStyle = lu ? `#1b1b1b` : `#143f7a`;
        g.lineWidth = 9;
        g.strokeRect(12, 12, 488, 120);
        g.fillStyle = lu ? `#1b1b1b` : `#143f7a`;
        g.textAlign = `center`;
        g.textBaseline = `middle`;
        const w = n.split(` `),
          cut = w.length > 2 ? (w.length > 3 ? w.length - 2 : w.length - 1) : 0;
        const rows = n.length > 17 && cut ? [w.slice(0, cut).join(` `), w.slice(cut).join(` `)] : [n];
        let s = rows.length > 1 ? 52 : 66;
        do g.font = `700 ${(s -= 2)}px Georgia, "Times New Roman", serif`;
        while (rows.some((r) => g.measureText(r).width > 455));
        rows.forEach((r, i) => g.fillText(r, 256, 74 + (i - (rows.length - 1) / 2) * 54));
        const t = new T.CanvasTexture(c);
        T.SRGBColorSpace && (t.colorSpace = T.SRGBColorSpace);
        t.anisotropy = 4;
        const m = new T.MeshLambertMaterial({ map: t, emissive: new T.Color(`#6a6a66`), emissiveMap: t });
        return (mats.set(n, m), m);
      };
      // poste y placa por las dos caras: dos geometrías para todas
      const geo = (p, n, uv, ix) => {
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(p), 3));
        g.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(n), 3));
        uv && g.setAttribute(`uv`, new T.BufferAttribute(new Float32Array(uv), 2));
        g.setIndex(ix);
        return g;
      };
      const W = 1.02,
        Y0 = 1.85,
        Y1 = 2.424;
      const gPlaca = geo(
        [-W, Y0, 0.03, W, Y0, 0.03, W, Y1, 0.03, -W, Y1, 0.03, W, Y0, -0.03, -W, Y0, -0.03, -W, Y1, -0.03, W, Y1, -0.03],
        [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1],
        [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1],
        [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7],
      );
      const gPoste = (() => {
        const p = [],
          n = [],
          ix = [];
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3,
            b = ((i + 1) * Math.PI) / 3,
            k = p.length / 3;
          for (const [t, y] of [
            [a, -0.4],
            [b, -0.4],
            [b, 2.48],
            [a, 2.48],
          ])
            (p.push(Math.sin(t) * 0.035, y, Math.cos(t) * 0.035), n.push(Math.sin(t), 0, Math.cos(t)));
          ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
        return geo(p, n, null, ix);
      })();
      const mPoste = new T.MeshLambertMaterial({ color: new T.Color(`#5d6266`) });
      function levantar(e) {
        const g = new T.Group();
        (g.add(new T.Mesh(gPoste, mPoste), new T.Mesh(gPlaca, mat(e.n))), g.position.set(e.x, lv.ground(e.x, e.z), e.z), (g.rotation.y = e.yaw), (g.name = `Placa · ` + e.n));
        (root.add(g), (e.m = g));
      }
      let t0 = 0;
      E.bus.on(`frame`, ({ player }) => {
        const p = player ?? E.player();
        root.visible = !!p && p.space === `earth` && !p.inside && p.z > 4000;
        if (!root.visible || performance.now() - t0 < 350) return;
        t0 = performance.now();
        if (!postes) return plan();
        let n = 0;
        for (const e of postes) {
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          d < 95 && !e.m && n++ < 2 && levantar(e);
          e.m && (e.m.visible = d < 95);
        }
      });

      // ---------- buscador del mapa ----------
      const ir = (x, z, face, txt) => (lv.teleport(x, z, face) ? say(txt) : say(`Ahora no se puede llegar hasta ahí.`));
      const puertaCerca = (p, max) => {
        let best = null;
        for (const h of lv.houses()) {
          if (Math.abs(h[3] - p.x) > max + 25 || Math.abs(h[4] - p.z) > max + 25) continue;
          const d = lv.door(h[0]);
          if (!d) continue;
          const l = Math.hypot(d[0] - p.x, d[1] - p.z);
          l < max && (!best || l < best.l) && (best = { id: h[0], x: d[0], z: d[1], yaw: d[2], l });
        }
        return best;
      };
      const aCasa = (c, txt) => {
        // delante de la puerta, mirando a la fachada (lv.teleport: 0° = norte)
        const a = (c.yaw * Math.PI) / 180;
        for (const r of [3.4, 2.2, 1.2, 0]) if (lv.teleport(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, (Math.atan2(-Math.sin(a), Math.cos(a)) * 180) / Math.PI)) return say(txt);
        say(`Ahora no se puede llegar hasta ahí.`);
      };
      (E._buscables ??= []).push(() => {
        const out = [],
          p = E.player(),
          mia = E.storage.get(`mi-casa`, null);
        if (mia) {
          const d = lv.door(mia.id) ?? [mia.x, mia.z, mia.yaw ?? 0];
          out.push({ label: `Mi casa`, note: mia.donde, siempre: !0, run: () => aCasa({ x: d[0], z: d[1], yaw: d[2] }, `Ya estás en casa.`) });
        }
        const c = p && p.space === `earth` && !p.inside ? puertaCerca(p, 14) : null;
        if (c && c.id !== mia?.id) {
          const donde = E._calle(c.x, c.z) || (p.x > 3600 ? `Belesar` : p.z > 4000 ? `As Eiras` : `Burgueira`);
          out.push({
            label: `Esta es mi casa`,
            note: `La que tienes delante · ${donde}`,
            siempre: !0,
            run: () => (E.storage.set(`mi-casa`, { id: c.id, x: c.x, z: c.z, yaw: c.yaw, donde }), say(`Guardada. La tienes en el mapa, en «Mi casa».`)),
          });
        }
        for (const k of [...CALLES].sort((a, b) => a.nombre.localeCompare(b.nombre, `gl`)))
          out.push({
            label: k.nombre,
            note: k.pueblo,
            run: () => {
              const [x, z, ux, uz] = punto(k, Math.min(k.L / 2, 12));
              ir(x, z, (Math.atan2(ux, -uz) * 180) / Math.PI, `${k.nombre}, ${k.pueblo}.`);
            },
          });
        for (const h of lv.houses()) {
          const n = lv.shop?.(h[0]);
          if (!n) continue;
          const d = lv.door(h[0]);
          d && out.push({ label: n, note: h[3] > 3600 ? `Belesar` : h[4] > 4000 ? `As Eiras` : `Burgueira`, run: () => aCasa({ x: d[0], z: d[1], yaw: d[2] }, n) });
        }
        const pl = E.pueblos?.playa?.();
        pl && out.push({ label: `Praia das Eiras`, note: `As Eiras`, run: () => ir(pl.x, pl.z, 140, `Praia das Eiras.`) });
        return out;
      });
      E.calles = { lista: () => CALLES.map((c) => c.nombre), postes: () => postes };
    },
  });
})();
