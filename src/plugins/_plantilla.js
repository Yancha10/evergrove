// Plantilla de plugin. Los archivos que empiezan por «_» no se incluyen al construir.
// Copia este archivo con otro nombre (sin «_») y cambia el id.
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `plantilla`,
    setup(E) {
      // const T = E.three();                 // clases de Three.js del juego
      // E.world.add(objeto3D);               // se mantiene al cambiar de escena
      // E.bus.on(`frame`, ({ dt, env, player }) => {});
      // E.actions.add({ id, label, radius, distance: (player) => metros, run });
      // E.map.add((player) => [{ x, z, kind: `special`, label }]);
      // E.settings.add(() => [E.ui.toggle(`Mi ajuste`, valor, (v) => {})]);
      // E.net?.available && E.net.on(`mi-evento`, (datos) => {});
    },
  });
})();
