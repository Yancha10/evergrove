// Plugin: aligerar lo lejano
// ------------------------------------------------------------------------------
// Las cosas que añaden los plugins (aldeas, río, adegas, fauna, Nadal…) se dejan de
// dibujar cuando el paseante está lejos de ellas en la Tierra, y vuelven al acercarse.
// En un móvil esto quita cientos de llamadas de dibujo cuando no se ven.
// No cambia la visibilidad que cada plugin decide: usa las capas de dibujo de Three,
// que ningún plugin usa, y lo deja todo como estaba al volver.
// Distancia ajustable con "aligerar": { "metros": 380 } en la configuración.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;
  // Se apunta todo lo que los plugins ponen en el mundo (este archivo se evalúa antes
  // de que arranque ningún plugin).
  const tracked = new Set();
  const add = E.world.add.bind(E.world),
    remove = E.world.remove.bind(E.world);
  E.world.add = (o) => (tracked.add(o), add(o));
  E.world.remove = (o) => (tracked.delete(o), remove(o));
  E.use({
    id: `aligerar`,
    setup(E) {
      const T = E.three();
      if (!T?.Box3) return;
      const LIMIT = +(E.config.aligerar?.metros ?? 380);
      const FUERA = 1500;
      const info = new WeakMap(); // objeto -> { x, z, r, at }
      const box = new T.Box3();
      function bounds(o, t) {
        let i = info.get(o);
        if (i && t - i.at < 30) return i;
        box.setFromObject(o, !1);
        if (box.isEmpty()) return null;
        const r = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
        i = { x: (box.max.x + box.min.x) / 2, z: (box.max.z + box.min.z) / 2, r, at: t };
        return (info.set(o, i), i);
      }
      const hide = (o) => o.traverse((c) => ((c.userData.lvMask = c.layers.mask), (c.layers.mask = 0)));
      const show = (o) => o.traverse((c) => c.userData.lvMask != null && ((c.layers.mask = c.userData.lvMask), delete c.userData.lvMask));
      const hidden = new Set();
      // Lo muy grande (un río entero, todos los postes) se mira pieza a pieza, hasta dos niveles.
      function units(o, t, depth = 0, out = []) {
        const b = bounds(o, t);
        if (!b) return out;
        if (b.r > 600) {
          if (depth < 2) for (const c of o.children) units(c, t, depth + 1, out);
        } else out.push([o, b]);
        return out;
      }
      let list = [],
        listAt = -1e9;
      const t0 = performance.now();
      let last = 0,
        clock = 0;
      E.bus.on(`frame`, ({ player: p }) => {
        // reloj real: con pocos fotogramas por segundo el dt del juego se recorta
        clock = (performance.now() - t0) / 1e3;
        if (clock - last < 0.7) return;
        last = clock;
        if (clock < 4) return; // dejar que los plugins terminen de montar
        const earth = p && p.space === `earth` && !p.inside;
        if (!earth) {
          for (const o of hidden) show(o);
          return hidden.clear();
        }
        if (clock - listAt > 15) {
          for (const o of hidden) show(o);
          hidden.clear();
          ((list = [...tracked].flatMap((o) => units(o, clock))), (listAt = clock));
          // Lo del propio juego que queda más allá de lo que alcanza la cámara (1.400 m): no se ve,
          // pero se repasaba en cada fotograma (desde Belesar, unas 280 piezas del valle).
          for (const o of E.api.lv.scene().children) {
            if (tracked.has(o) || o.isLight || o.isCamera || !(o.isMesh || o.children.length)) continue;
            const partes = o.children.length > 40 && !o.isMesh ? o.children : [o];
            for (const c of partes) {
              const b = bounds(c, clock);
              b && b.r < 600 && Math.hypot(b.x - p.x, b.z - p.z) - b.r > FUERA && list.push([c, b, FUERA]);
            }
          }
        }
        for (const [o, b, lim = LIMIT] of list) {
          const far = Math.hypot(b.x - p.x, b.z - p.z) - b.r > lim;
          if (far && !hidden.has(o)) (hide(o), hidden.add(o));
          else if (!far && hidden.has(o)) (show(o), hidden.delete(o));
        }
      });
      E.aligerar = {
        ocultos: () => hidden.size,
        vigilados: () => tracked.size,
        lista: () => list.map(([o, b]) => ({ name: o.name, ...b, oculto: hidden.has(o) })),
      };
    },
  });
})();
