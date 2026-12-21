// Plugin: guardar mis lápidas
// ------------------------------------------------------------------------------
// Añade en «A tu ritmo» la opción «Guardar mis lápidas en este dispositivo». Si se
// activa, las lápidas que pongas (con su nombre, epitafio, diseño y fotos) siguen ahí
// la próxima vez que abras el paseo en este navegador. Al desactivarla se borran.
// Nada sale del dispositivo. Por defecto está apagada, como el paseo original.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `guardar-lapidas`,
    setup(E, ui = E.ui) {
      const lv = E.api?.lv;
      if (!lv?.saveMine || !ui?.toggle) return;
      const on = () => {
        try {
          return localStorage.getItem(`evergrove:guardar`) === `1`;
        } catch {
          return !1;
        }
      };
      function set(v) {
        try {
          if (v) {
            localStorage.setItem(`evergrove:guardar`, `1`);
            const r = lv.saveMine();
            ui.notify?.(
              r === 1
                ? `Tus lápidas se guardan en este navegador. Si borras sus datos, se pierden.`
                : r === 2
                  ? `Tus lápidas se guardan con su foto principal; el álbum completo no cabe en el navegador.`
                  : r === 3
                    ? `Tus lápidas se guardan sin fotos; no caben en el navegador.`
                    : `Este navegador no deja guardar datos.`,
            );
          } else {
            (localStorage.removeItem(`evergrove:guardar`), localStorage.removeItem(`evergrove:lapidas`));
            ui.notify?.(`Ya no se guardan. Las lápidas de hoy desaparecerán al cerrar el paseo.`);
          }
        } catch {
          ui.notify?.(`Este navegador no deja guardar datos.`);
        }
      }
      E.settings.add(() => [ui.toggle(`Guardar mis lápidas en este dispositivo`, on(), set)]);
    },
  });
})();
