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
      let info = new WeakMap(); // objeto -> { x, z, r, at }
      const box = new T.Box3();
      function bounds(o, t) {
        let i = info.get(o);
        if (i && t - i.at < 30) return i;
        box.setFromObject(o, !1);
        if (box.isEmpty()) return null;
        const r = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
        i = { x: (box.max.x + box.min.x) / 2, z: (box.max.z + box.min.z) / 2, r, at: t, ox: o.position.x, oz: o.position.z };
        return (info.set(o, i), i);
      }
      const hide = (o) => o.traverse((c) => ((c.userData.lvMask = c.layers.mask), (c.layers.mask = 0)));
      const show = (o) => o.traverse((c) => c.userData.lvMask != null && ((c.layers.mask = c.userData.lvMask), delete c.userData.lvMask));
      const hidden = new Set();
      // Cielo: lo que se dibuja «en el infinito» (el cielo, las estrellas y la luna de ceo-noite,
      // las auroras, la estación en el cielo) sigue a la cámara aunque su geometría esté en el
      // centro del mapa, así que nunca está lejos. Antes se medía por esa geometría y, a más de
      // 1,5 km del centro (Burgueira, Belesar, As Eiras, el camino desde Torroña), el cielo dejaba
      // de dibujarse y se veía negro; las estrellas y las auroras, ya a 380 m.
      const inf = new WeakMap();
      const infinito = (o) => {
        if (inf.has(o)) return inf.get(o);
        let s = !1;
        o.traverse((c) => {
          const v = c.material?.vertexShader;
          typeof v == `string` && /\.xyww\b/.test(v) && (s = !0);
        });
        return (inf.set(o, s), s);
      };
      // Lo muy grande (un río entero, todos los postes) se mira pieza a pieza, hasta dos niveles.
      function units(o, t, depth = 0, out = []) {
        if (infinito(o)) return out; // Cielo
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
        clock = 0,
        ax = null,
        az = 0,
        espera = 0;
      E.bus.on(`frame`, ({ player: p }) => {
        // Al viajar de golpe (mapa, enlaces) se enseña todo y se mide de nuevo unos fotogramas
        // después, cuando cada cosa ya está en su sitio nuevo. Antes se medía con el sitio viejo y
        // el paseante o la bici desaparecían hasta el siguiente repaso.
        if (p && ax != null && Math.hypot(p.x - ax, p.z - az) > 40) {
          for (const o of hidden) show(o);
          (hidden.clear(), (list = []), (listAt = -1e9), (info = new WeakMap()), (espera = 4));
        }
        p && ((ax = p.x), (az = p.z));
        if (espera > 0) return void espera--;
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
            if (tracked.has(o) || o.userData.lvPropio || o.isLight || o.isCamera || !(o.isMesh || o.children.length) || infinito(o)) continue; // Cielo: infinito()
            const partes = o.children.length > 40 && !o.isMesh ? o.children : [o];
            for (const c of partes) {
              if (infinito(c)) continue; // Cielo
              const lejos = (b) => b && b.r < 600 && Math.hypot(b.x - p.x, b.z - p.z) - b.r > FUERA;
              if (!lejos(bounds(c, clock))) continue;
              // Aldea: se mide otra vez, porque lo que se mueve (el paseante) podía tener apuntado su sitio
              // de hace un rato y desaparecía al viajar lejos o al bajar a una cueva.
              info.delete(c);
              const b = bounds(c, clock);
              lejos(b) && list.push([c, b, FUERA]);
            }
          }
        }
        for (const [o, b, lim = LIMIT] of list) {
          const far = Math.hypot(b.x + o.position.x - b.ox - p.x, b.z + o.position.z - b.oz - p.z) - b.r > lim; // cuenta lo que se haya movido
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
