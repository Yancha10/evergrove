// Plugin: rendimiento
// ------------------------------------------------------------------------------
// Adelanta en los ratos libres del navegador trabajo que, si no, se hace de golpe la
// primera vez que llegas a un pueblo (por ejemplo, los cierres de granito delante de
// las casas de toda la parroquia). Empieza cuando el paisaje de alrededor ya está hecho
// y nunca gasta más de unos milisegundos seguidos, para no dar tirones.
// Se apaga con "plugins": { "rendimiento": false } en la configuración.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `rendimiento`,
    setup(E) {
      const lv = E.api?.lv;
      if (!lv?.warm) return;
      const idle = globalThis.requestIdleCallback
        ? (f) => requestIdleCallback(f, { timeout: 1500 })
        : (f) => setTimeout(() => f({ timeRemaining: () => 4, didTimeout: !0 }), 200);
      let started = !1;
      const t0 = performance.now();
      const step = (d) => {
        // con «didTimeout» el navegador está ocupado: solo un poquito
        const ms = d?.didTimeout ? 2 : Math.max(1, Math.min(6, (d?.timeRemaining?.() ?? 4) - 1));
        let more = !1;
        try {
          more = lv.warm(ms);
        } catch (e) {
          console.warn(`[Evergrove] rendimiento`, e);
        }
        more && idle(step);
      };
      const off = E.bus.on(`frame`, () => {
        if (started || performance.now() - t0 < 4000 || (lv.paisaje?.() ?? 0) > 0) return;
        started = !0;
        off();
        idle(step);
      });
    },
  });
})();
