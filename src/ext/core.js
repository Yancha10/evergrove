// Evergrove · capa de extensiones
// ------------------------------------------------------------------------------
// Punto único para añadir funciones nuevas sin tocar el código del juego.
// Cada función nueva es un "plugin": un objeto { id, setup(E) } que se registra con
// Evergrove.use(plugin). El juego avisa de lo que pasa mediante eventos del bus:
//   ready  (api)                       el juego ha arrancado
//   frame  ({ dt, t, env, player })    cada fotograma (env = hora, luz, clima...)
//   scene  (scene)                     se ha reconstruido la escena 3D
//   space  ({ from, to })              cambio de lugar (tierra, luna, interiores...)
// Los objetos añadidos con E.world.add() se mantienen al cambiar de escena.
// Además, un plugin puede añadir:
//   E.actions.add({ id, label, radius, distance(player), run })  botón de acción al acercarse
//   E.map.add(() => [{ x, z, kind, label }])                       puntos en el mapa
//   E.settings.add(() => [elementos])                              filas en «A tu ritmo»
// La configuración viene de evergrove.config.json (la inserta tools/build.mjs).
// ------------------------------------------------------------------------------
(function () {
  const listeners = new Map(),
    fails = new WeakMap();
  const bus = {
    on(ev, fn) {
      let s = listeners.get(ev);
      s || listeners.set(ev, (s = new Set()));
      s.add(fn);
      return () => s.delete(fn);
    },
    once(ev, fn) {
      const off = bus.on(ev, (d) => (off(), fn(d)));
      return off;
    },
    emit(ev, data) {
      const s = listeners.get(ev);
      if (!s) return;
      for (const fn of [...s])
        try {
          fn(data);
        } catch (e) {
          // Un plugin que falla una y otra vez se desconecta solo para no frenar el juego.
          const n = (fails.get(fn) ?? 0) + 1;
          fails.set(fn, n);
          n <= 3 && console.warn(`[Evergrove] ${ev}`, e);
          n >= 20 && (s.delete(fn), console.warn(`[Evergrove] se desactiva un oyente de «${ev}» tras ${n} fallos`));
        }
    },
  };
  const plugins = [];
  const persistent = new Set();
  const actions = new Set(),
    mapProviders = new Set(),
    settingProviders = new Set();
  const safe = (fn, d) => {
    try {
      return fn();
    } catch (e) {
      return (console.warn(`[Evergrove]`, e), d);
    }
  };
  let api = null,
    lastScene = null,
    lastSpace = null;
  const prefix = `evergrove:`;
  const storage = {
    get(k, d) {
      try {
        const v = localStorage.getItem(prefix + k);
        return v == null ? d : JSON.parse(v);
      } catch {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(prefix + k, JSON.stringify(v));
      } catch {}
    },
  };
  const E = {
    version: 1,
    config: globalThis.__EVERGROVE_CONFIG__ ?? {},
    bus,
    plugins,
    storage,
    ui: null,
    get api() {
      return api;
    },
    use(p) {
      if (!p?.id || plugins.some((q) => q.id === p.id)) return p;
      if (E.config.plugins?.[p.id] === false) return p;
      plugins.push(p);
      api && start(p);
      return p;
    },
    world: {
      add(o) {
        persistent.add(o);
        api?.lv?.scene()?.add(o);
        return o;
      },
      remove(o) {
        persistent.delete(o);
        o.removeFromParent?.();
      },
    },
    actions: { add: (a) => (actions.add(a), () => actions.delete(a)) },
    map: { add: (f) => (mapProviders.add(f), () => mapProviders.delete(f)) },
    settings: { add: (f) => (settingProviders.add(f), () => settingProviders.delete(f)) },
    _actions(near, player) {
      // El juego pasa solo sitio y posición; se completa con lo demás (deck, flying, yaw)
      // para que los plugins puedan mirar si el paseante va en una cubierta o volando.
      player = { ...(safe(() => api?.lv?.player(), null) ?? {}), ...player };
      for (const a of actions) {
        const d = safe(() => a.distance(player), 1 / 0);
        Number.isFinite(d) && near(d, a.radius ?? 2, typeof a.label === `function` ? a.label(player) : a.label, () => safe(() => a.run(player)));
      }
    },
    _mapPoints(player) {
      return [...mapProviders].flatMap((f) => safe(() => f(player) ?? [], []));
    },
    _settings() {
      return [...settingProviders].flatMap((f) => safe(() => f() ?? [], []));
    },
    player: () => api?.lv?.player() ?? null,
    three: () => api?.lv?.three ?? null,
    ready(game, ui) {
      api = game;
      E.ui = ui;
      for (const p of plugins) start(p);
      bus.emit(`ready`, game);
    },
    _frame(info) {
      if (!api?.lv) return;
      const s = api.lv.scene();
      if (s && s !== lastScene) {
        lastScene = s;
        for (const o of persistent) s.add(o);
        bus.emit(`scene`, s);
      }
      const player = api.lv.player();
      if (player.space !== lastSpace) {
        bus.emit(`space`, { from: lastSpace, to: player.space });
        lastSpace = player.space;
      }
      info.player = player;
      bus.emit(`frame`, info);
    },
  };
  function start(p) {
    if (p.started) return;
    p.started = !0;
    try {
      p.setup?.(E);
    } catch (e) {
      console.warn(`[Evergrove] plugin ${p.id}`, e);
    }
  }
  globalThis.Evergrove = E;
})();
