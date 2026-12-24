// Plugin: compartir un sitio
// ------------------------------------------------------------------------------
// Crea enlaces del tipo …/#ir=120,-45 que llevan a quien los abre a ese punto de la
// Tierra, para quedar con alguien en un sitio concreto (con el chat activado, os veis
// al llegar). El enlace solo lleva unas coordenadas: nada más de quien lo comparte.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `compartir-sitio`,
    setup(E) {
      const lv = E.api?.lv;
      if (!lv?.teleport) return;
      const here = () => {
        const p = E.player();
        return p && p.space === `earth` && !p.inside ? [Math.round(p.x), Math.round(p.z)] : null;
      };
      const link = () => {
        const c = here(),
          base = String(globalThis.location?.href ?? ``).split(`#`)[0];
        return c && base ? `${base}#ir=${c[0]},${c[1]}` : null;
      };
      // Llegada desde un enlace: una sola vez, un momento después de arrancar.
      // También con nombre: …/#ir=embalse, #ir=belesar, #ir=eiras, #ir=burgueira, #ir=acevedo
      const nm = /(?:^#|&)ir=(embalse|belesar|eiras|burgueira|acevedo|colgante)(?:&|$)/.exec(globalThis.location?.hash ?? ``);
      const m = /(?:^#|&)ir=(-?\d{1,5}),(-?\d{1,5})(?:&|$)/.exec(globalThis.location?.hash ?? ``);
      if (m || nm) {
        const t0 = performance.now(); // reloj real: en equipos lentos el dt del juego se recorta
        const off = E.bus.on(`frame`, () => {
          if (performance.now() - t0 < 1500 || !E.player()) return;
          off();
          const ok = nm ? (E.api.go(nm[1]), !0) : lv.teleport(+m[1], +m[2]);
          E.ui?.notify?.(ok ? `Has llegado al sitio que te han compartido.` : `No se puede llegar a ese sitio; sigues donde estabas.`);
          try {
            history.replaceState(null, ``, String(location.href).split(`#`)[0]);
          } catch {}
        });
      }
      E.sitio = { here, link };
    },
  });
})();
