// Plugin: campanas de San Pedro
// ------------------------------------------------------------------------------
// La iglesia da las horas entre las 8 y las 21 con tres campanadas graves, que se
// oyen más o menos según lo cerca que estés. Y la primera vez que llegas cerca de la
// iglesia en cada paseo, suena una campanada de bienvenida.
// Coste: nada en gráficos; unos pocos osciladores cuando suena.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `campanas`,
    setup(E) {
      const lv = E.api?.lv;
      if (!lv?.toll || !lv.church) return;
      const HEAR = 460,
        c = lv.church();
      let lastHour = null,
        welcomed = !1;
      const level = (p) => {
        if (p.space !== `earth`) return 0;
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (p.inside) return d < 60 ? 0.55 : 0;
        return d > HEAR ? 0 : Math.pow(1 - d / HEAR, 1.4);
      };
      const ring = (n, g) => {
        for (let i = 0; i < n; i++) lv.toll(g, i * 2.7);
      };
      E.bus.on(`frame`, ({ env, player: p }) => {
        const h = Math.floor(env?.hour ?? -1);
        if (lastHour !== null && h !== lastHour && h >= 8 && h <= 21) {
          const g = level(p);
          g > 0.02 && ring(3, g);
        }
        lastHour = h;
        if (!welcomed && p.space === `earth` && !p.inside && Math.hypot(p.x - c.x, p.z - c.z) < 120 && h >= 7 && h <= 22) {
          welcomed = !0;
          ring(1, level(p) * 0.8);
        }
      });
      E.campanas = { level, ring };
    },
  });
})();
