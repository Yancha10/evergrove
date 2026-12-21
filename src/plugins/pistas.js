// Plugin: pistas
// ------------------------------------------------------------------------------
// Avisos breves la primera vez que se entra en sitios con algo que descubrir (por
// ejemplo, una casa con escalera al piso de arriba). Cada pista sale como mucho dos
// veces en total y nunca más de una cada 40 segundos.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `pistas`,
    setup(E) {
      const seen = E.storage.get(`pistas`, {});
      let last = 0;
      const hint = (id, text) => {
        if ((seen[id] ?? 0) >= 2 || performance.now() - last < 40e3) return;
        seen[id] = (seen[id] ?? 0) + 1;
        E.storage.set(`pistas`, seen);
        last = performance.now();
        E.ui?.notify(text);
      };
      let wait = 0,
        intro = 6;
      E.bus.on(`space`, () => (wait = 1.2));
      // Una sola vez por versión: qué hay de nuevo.
      E.bus.on(`frame`, ({ dt }) => {
        if (intro <= 0 || (intro -= dt) > 0) return;
        if (seen.novedades === `2026-12-21`) return;
        // Si hay una ventana abierta (guía, ajustes…), esperar a que se cierre.
        if (globalThis.document?.querySelector?.(`dialog[open]`)) return void (intro = 3);
        ((seen.novedades = `2026-12-21`), E.storage.set(`pistas`, seen));
        ((last = performance.now()), E.ui?.notify(E.net?.available ? `Novedad: pulsa «Charlar» para hablar con quien pasee cerca. Y en San Pedro puedes dejar una vela encendida.` : `Novedad: en la iglesia de San Pedro puedes dejar una vela encendida, y sus campanas dan las horas.`));
      });
      E.bus.on(`frame`, ({ dt }) => {
        if (wait <= 0 || (wait -= dt) > 0) return;
        const fl = E.api?.lv?.floor?.();
        if (!fl) return;
        fl.attic
          ? hint(`desvan`, `Estás en el piso de arriba. Para volver, baja por la trampilla de la escalera.`)
          : fl.church && fl.stairs
            ? hint(`coro`, `Junto a la pared de la derecha, una escalera sube al coro alto de la iglesia.`)
            : fl.upstairs && hint(`escalera`, `Esta casa tiene piso de arriba: sube por la escalera de la pared o pulsa «Subir al piso de arriba» al pie.`);
      });
    },
  });
})();
