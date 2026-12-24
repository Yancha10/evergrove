// Plugin: lo que se le deja
// ------------------------------------------------------------------------------
// Quien pasa por un memorial puede dejarle una flor, una vela, una estrella, un hueso o una
// pluma. Se ve delante de su piedra durante una semana y su familia se entera al volver:
// «Mientras no estabas…».
//  * En los recuerdos de la nube cuenta para todos (eg_mem_offer / eg_mem_offerings).
//  * En los de ejemplo y en los que solo están en este aparato, se ve solo aquí.
// Coste: una malla por memorial con regalos, solo a menos de 60 m y como mucho 10 a la vez.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `regalos`,
    setup(E, ui = E.ui) {
      const lv = E.api?.lv,
        M = E.api?.memorials,
        T = E.three(),
        R = E.recuerdos;
      if (!lv?.pet?.Shape || !M?.parcelas || !ui?.button || !T?.Group) return;
      const TIPOS = { flor: [`Una flor`, `una flor`, `flores`], vela: [`Una vela`, `una vela`, `velas`], estrella: [`Una estrella`, `una estrella`, `estrellas`], hueso: [`Un hueso`, `un hueso`, `huesos`], pluma: [`Una pluma`, `una pluma`, `plumas`] },
        SEMANA = 7 * 864e5,
        MAX = 12;
      const frase = (n) => {
        const l = Object.entries(n)
          .filter(([k, v]) => TIPOS[k] && v > 0)
          .map(([k, v]) => (v === 1 ? TIPOS[k][1] : `${v} ${TIPOS[k][2]}`));
        return l.length > 1 ? l.slice(0, -1).join(`, `) + ` y ` + l.at(-1) : (l[0] ?? ``);
      };

      // ---------- lo que se ha dejado desde aquí ----------
      let mios = E.storage.get(`regalos:dejados`, {});
      const limpiar = () => {
        for (const id in mios) (mios[id] = mios[id].filter((r) => Date.now() - r.t < SEMANA)).length || delete mios[id];
      };
      limpiar();
      const nube = new Map(); // id → cuentas de la semana en la nube
      const cuentas = (id) => {
        const a = {};
        for (const r of mios[id] ?? []) a[r.k] = (a[r.k] ?? 0) + 1;
        const b = nube.get(id) ?? {};
        for (const k in TIPOS) (a[k] = Math.max(a[k] ?? 0, b[k] ?? 0)) || delete a[k];
        return a;
      };
      function anotar(id, k) {
        (mios[id] ??= []).push({ k, t: Date.now() });
        mios[id] = mios[id].slice(-30);
        const n = nube.get(id);
        n && (n[k] = (n[k] ?? 0) + 1);
        // lo que deja uno mismo no es noticia al volver
        const v = vistos[id];
        v && ((v.n[k] = (v.n[k] ?? 0) + 1), E.storage.set(`regalos:vistos`, vistos));
        E.storage.set(`regalos:dejados`, mios);
        ((acc = 9), rehacer.add(id));
      }

      // ---------- lo que se ve ----------
      const dibujos = {
        flor: (s, g, c) => {
          s.pole([-0.05, 0.03, 0.12], [0.03, 0.06, -0.14], 0.014, 0.012, `#5f8a45`, 5).oval([-0.03, 0.05, 0.02], [0.05, 0.012, 0.025], `#6f9a50`, [0, 0.6, 0], 6);
          for (let i = 0; i < 5; i++) s.oval([0.03 + Math.cos(i * 1.257) * 0.06, 0.08, -0.17 + Math.sin(i * 1.257) * 0.06], [0.045, 0.02, 0.045], c, [0, 0, 0], 7);
          s.oval([0.03, 0.1, -0.17], [0.03, 0.02, 0.03], `#f3c14b`, [0, 0, 0], 6);
        },
        vela: (s, g) => (s.pole([0, 0, 0], [0, 0.18, 0], 0.06, 0.055, `#fbf0d4`, 9), g.oval([0, 0.24, 0], [0.03, 0.065, 0.03], `#ffce4b`, [0, 0, 0], 7)),
        estrella: (s, g) => {
          for (let i = 0; i < 5; i++) g.pole([0, 0.13, 0], [Math.sin(i * 1.257) * 0.13, 0.13 + Math.cos(i * 1.257) * 0.13, 0], 0.04, 0.004, `#ffe08a`, 5);
        },
        hueso: (s) => {
          s.pole([-0.1, 0.05, 0], [0.1, 0.05, 0], 0.03, 0.03, `#fdf6e6`, 7);
          for (const x of [-0.11, 0.11]) for (const z of [-0.032, 0.032]) s.oval([x, 0.05, z], [0.04, 0.036, 0.036], `#fdf6e6`, [0, 0, 0], 7);
        },
        pluma: (s) => (s.pole([0, 0, 0], [0.05, 0.34, -0.04], 0.01, 0.004, `#b98a55`, 5), s.oval([0.035, 0.23, -0.03], [0.045, 0.13, 0.012], `#5aaba1`, [0, 0, -0.15], 7)),
      };
      const PETALOS = [`#f6f2ea`, `#e86a8a`, `#f2c94c`, `#c98ad8`, `#f29b6b`];
      const puestos = new Map(), // id → { g, firma, y }
        rehacer = new Set();
      function poner(id, x, z, yaw) {
        const n = cuentas(id),
          firma = JSON.stringify(n),
          ya = puestos.get(id);
        if (ya?.firma === firma) return;
        ya && quitar(id);
        const l = Object.entries(n).flatMap(([k, c]) => Array(Math.min(c, 5)).fill(k)).slice(0, MAX);
        if (!l.length) return;
        const s = new lv.pet.Shape(),
          b = new lv.pet.Shape(),
          g = new T.Group();
        l.forEach((k, i) => {
          // en fila delante de la piedra, dentro de la parcela; la siguiente fila, un poco más acá
          const p = [((i % 6) - (Math.min(6, l.length - 6 * Math.floor(i / 6)) - 1) / 2) * 0.29, 0, 0.98 + 0.3 * Math.floor(i / 6)],
            r = [0, ((i * 37) % 11) / 11 - 0.5, 0];
          (s.place(p, r, 1.3), b.place(p, r, 1.3), dibujos[k](s, b, PETALOS[i % 5]));
        });
        g.add(s.build(lv.uniforms().lit, !1));
        b.idx.length && g.add(b.build(lv.uniforms().glow, !1));
        const y = lv.ground(x, z) + 0.1;
        (g.position.set(x, y, z), (g.rotation.y = yaw), (g.name = `Regalos`), E.world.add(g));
        const nuevo = rehacer.delete(id);
        puestos.set(id, { g, firma, y, t: nuevo && !lv.calm?.() ? 0 : 1 });
      }
      function quitar(id) {
        const p = puestos.get(id);
        if (!p) return;
        (E.world.remove(p.g), p.g.traverse((o) => o.geometry?.dispose()), puestos.delete(id));
      }
      // Los puestos a mano o de la nube, y los de ejemplo que hay en parcelas
      const sitios = () => [...M.spots(), ...M.parcelas().filter((p) => p.quien && !M.get(p.quien.id)).map((p) => ({ id: p.quien.id, x: p.x, z: p.z, yaw: p.yaw }))];
      const esNube = (m) => !!m && (m.ajeno || E.nube?.estado?.(m.id));
      const identidad = () => E.nube?.activa?.() || !!E.storage.get(`amigos:sesion`, null);
      const contar = (rows) => Object.fromEntries((rows ?? []).filter((r) => TIPOS[r.kind]).map((r) => [r.kind, r.n | 0]));
      const pedidos = new Set();
      let acc = 0;
      E.bus.on(`frame`, ({ dt = 0.016, player: p }) => {
        for (const o of puestos.values()) if (o.t < 1) ((o.t = Math.min(1, o.t + dt * 1.6)), (o.g.position.y = o.y + (1 - o.t) ** 2 * 0.9));
        acc += dt;
        if (acc < 1.2 || !p) return;
        acc = 0;
        if (p.space !== `earth` || p.inside) return;
        const cerca = sitios()
          .map((s) => ({ ...s, d: Math.hypot(s.x - p.x, s.z - p.z) }))
          .filter((s) => s.d < 60)
          .sort((a, b) => a.d - b.d);
        const ver = new Set();
        for (const s of cerca) {
          if (s.d < 25 && !pedidos.has(s.id) && identidad() && esNube(M.get(s.id))) {
            pedidos.add(s.id);
            R.rpc(`eg_mem_offerings`, { p_id: s.id }).then((r) => (nube.set(s.id, contar(r)), (acc = 9)), () => {});
          }
          if (ver.size < 10 && Object.keys(cuentas(s.id)).length) (ver.add(s.id), poner(s.id, s.x, s.z, s.yaw));
        }
        for (const id of puestos.keys()) ver.has(id) || quitar(id);
      });

      // ---------- dejarle algo ----------
      async function dejar(m, k) {
        if (esNube(m)) {
          try {
            await R.rpc(`eg_mem_offer`, { p_id: m.id, p_kind: k });
          } catch (e) {
            return (ui.notify(/despacio/.test(e.message) ? `Por hoy ya has dejado muchas. Vuelve mañana.` : `No se ha podido ahora.`), !1);
          }
        } else if ((mios[m.id] ?? []).filter((r) => Date.now() - r.t < 864e5).length >= 5) return (ui.notify(`Por hoy ya has dejado muchas. Vuelve mañana.`), !1);
        (anotar(m.id, k), ui.notify(`Has dejado ${TIPOS[k][1]} a ${m.name}.`));
        return !0;
      }
      const botones = (m, close) => {
        const c = ui.el(`div`, ``, `lv-chips`);
        for (const k in TIPOS) c.append(ui.button(TIPOS[k][0], async () => (await dejar(m, k)) && (close ?? ui.close)(), undefined, `line`));
        return c;
      };
      E.regalos = { TIPOS, dejar, anotar, botones, cuentas, frase, volver };
      E.bus.on(`card`, ({ memorial: m, mine, content, close }) => {
        const n = frase(cuentas(m.id)),
          nubeAjena = esNube(m) && !mine;
        if (nubeAjena || !sitios().some((s) => s.id === m.id)) return; // la ficha de la nube ya lo pone
        const box = ui.el(`section`, ``, `lv-rc`);
        box.append(ui.el(`h3`, `Dejarle algo`), botones(m, close));
        n && box.append(ui.el(`p`, `Esta semana tiene ${n}.`, `muted`));
        esNube(m) || box.append(ui.el(`p`, mine ? `Se queda una semana delante de su piedra.` : `Es un memorial de ejemplo: lo que dejes se ve solo en este aparato.`, `muted`));
        content.append(box);
      });

      // ---------- al volver ----------
      let vistos = E.storage.get(`regalos:vistos`, {});
      async function volver() {
        const nuevos = [];
        for (const m of M.mine()) {
          if (!esNube(m)) continue;
          const r = await R.rpc(`eg_mem_offerings`, { p_id: m.id }).catch(() => null);
          if (!r) continue;
          const n = contar(r),
            v = vistos[m.id],
            antes = v && Date.now() - v.t < SEMANA ? v.n : {},
            d = {};
          for (const k in n) n[k] > (antes[k] ?? 0) && (d[k] = n[k] - (antes[k] ?? 0));
          (nube.set(m.id, n), pedidos.add(m.id), (vistos[m.id] = { t: Date.now(), n }));
          // la primera vez solo se apunta lo que hay, si aquí ya se sabía de él
          Object.keys(d).length && nuevos.push([m, frase(d)]);
        }
        E.storage.set(`regalos:vistos`, vistos);
        if (!nuevos.length) return nuevos;
        const [m, f] = nuevos[0];
        E.tarjeta?.abrir({
          titulo: `Mientras no estabas`,
          texto: nuevos.length === 1 ? `Alguien ha pasado a ver a ${m.name} y le ha dejado ${f}.` : `Han pasado a ver a tus compañeros. ${nuevos.map(([m, f]) => `${m.name}: ${f}`).join(` · `)}.`,
          botones: [[`Ir a verle`, () => visitar(m.id), `primary`], [`Luego`]],
        });
        return nuevos;
      }
      const visitar = (id) => {
        const s = M.spots().find((s) => s.id === id);
        if (!s) return;
        E.api.go(`home`); // de vuelta a la Tierra, si se estaba en otro sitio
        lv.teleport(s.x, s.z + 6, 0);
        M.focus(id);
      };
      E.regalos.visitar = visitar;
    },
  });
})();
