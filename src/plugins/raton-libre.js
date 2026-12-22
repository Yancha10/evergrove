// Plugin: ratón libre (ordenador)
// ------------------------------------------------------------------------------
// Gira la cámara al mover el ratón, sin pinchar. Se activa con la tecla P o en Ajustes, y se
// recuerda; con él activo, un clic en el mundo «captura» el ratón (el cursor desaparece).
//  * Clic: hace lo que diga el botón de acción (abrir, recordar…), como la tecla E.
//  * Esc o P: sueltan el ratón. También se suelta solo al abrir una ventana o al escribir, y
//    vuelve al cerrarla.
// Apagado por defecto: quien no juega se asusta si le desaparece el cursor. Arrastrar sigue igual.
// Gancho: Evergrove._raton(t), en la lectura de controles de src/evergrove.js.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `raton-libre`,
    setup(E, ui = E.ui) {
      const lienzo = E.api?.lv?.renderer?.()?.domElement;
      if (!lienzo?.requestPointerLock || typeof matchMedia !== `function` || !matchMedia(`(any-pointer: fine)`).matches || !ui?.toggle) return;
      let on = E.storage.get(`raton:libre`, !1),
        dx = 0,
        dy = 0,
        volver = !1, // se soltó por una ventana: al cerrarla, vuelve
        fallo = !1;
      const preso = () => document.pointerLockElement === lienzo;
      const ventana = () => !!document.querySelector(`dialog[open]`);
      const escribiendo = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? ``);
      async function capturar() {
        if (preso() || ventana() || escribiendo()) return;
        try {
          await lienzo.requestPointerLock();
        } catch {
          // El navegador pide otro clic (por ejemplo, justo después de pulsar Esc)
          fallo = !0;
        }
      }
      const soltar = () => preso() && document.exitPointerLock();
      function poner(v, ya) {
        ((on = v), E.storage.set(`raton:libre`, v), (volver = !1));
        if (!v) return (soltar(), ui.notify(`Para mirar, arrastra con el ratón, como antes.`));
        ya ? capturar() : (volver = !0);
        ui.notify(`Mueve el ratón para mirar. Clic para usar lo que tengas delante. Pulsa Esc para soltar el ratón.`);
      }
      addEventListener(`keydown`, (e) => {
        if (e.code !== `KeyP` || e.repeat || e.metaKey || e.ctrlKey || e.altKey || escribiendo() || ventana()) return;
        // Suelto pero activado (tras Esc): P lo vuelve a coger en vez de apagarlo
        on && !preso() ? capturar() : poner(!on, !0);
      });
      lienzo.addEventListener(`pointerdown`, (e) => {
        if (!on || e.pointerType !== `mouse` || e.button !== 0) return;
        if (!preso()) return void capturar();
        const b = document.querySelector(`.hud .action`);
        b && !b.hidden && b.getClientRects().length && b.click();
      });
      document.addEventListener(`mousemove`, (e) => {
        if (!preso()) return;
        // Algunos navegadores cuelan un salto enorme al capturar: se recorta
        ((dx += Math.max(-120, Math.min(120, e.movementX || 0))), (dy += Math.max(-120, Math.min(120, e.movementY || 0))));
      });
      document.addEventListener(`pointerlockchange`, () => ((dx = dy = 0), document.body.classList.toggle(`lv-raton`, preso())));
      E._raton = (t) => {
        if (!dx && !dy) return;
        ((t.yaw += dx * 0.0026), (t.pitch += dy * 0.0022), (dx = dy = 0));
      };
      // Ventanas y chat: el cursor tiene que volver
      new MutationObserver(() => {
        if (ventana()) preso() && ((volver = !0), soltar());
        else if (volver && on) ((volver = !1), setTimeout(capturar, 60));
      }).observe(document.body, { subtree: !0, attributes: !0, attributeFilter: [`open`] });
      document.addEventListener(`focusin`, () => escribiendo() && soltar());
      E.settings.add(() => [ui.toggle(`Girar la cámara con el ratón, sin pinchar (tecla P)`, on, (v) => poner(v, !1))]);
      E.raton = { preso, poner, fallo: () => fallo };
    },
  });
})();
