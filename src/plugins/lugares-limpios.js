// Plugin: lugares limpios
// ------------------------------------------------------------------------------
// Dentro de las cuevas y de los fondos bajo el agua (los lugares de cuevas.js y fondos-agua.js)
// no se vuela, no se va en bici, no se ponen lápidas ni se crean recuerdos: el juego ya lo
// impide con un aviso, pero los botones seguían a la vista. Aquí se ocultan mientras se está
// dentro y vuelven al salir. Y si se llega a pedir «Crear su recuerdo» por otra vía (atajo),
// se avisa en vez de dejar el recuerdo en el aire, donde están dibujados los lugares.
// No cambia nada del juego: una clase en <html> y una regla de estilo.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `lugares-limpios`,
    setup(E) {
      const css = document.createElement(`style`);
      css.textContent = `html.lv-en-lugar .flight-panel,html.lv-en-lugar .lv-crear{display:none!important}`;
      document.head.append(css);
      const dentro = () => !!E.lugares?.on && !!E.player?.()?.deck;
      let antes = !1;
      E.bus.on(`frame`, () => {
        const ahora = dentro();
        if (ahora === antes) return;
        antes = ahora;
        document.documentElement.classList.toggle(`lv-en-lugar`, ahora);
      });
      // «Crear su recuerdo» (crear-rapido.js deja E.crear): dentro de un lugar, solo un aviso.
      E.bus.once(`frame`, () => {
        const crear = E.crear;
        if (typeof crear !== `function`) return;
        E.crear = (...a) => (dentro() ? E.ui?.notify?.(`Los recuerdos se crean al aire libre, en el mundo de fuera.`) : crear(...a));
      });
    },
  });
})();
