// Plugin: móvil sereno
// ------------------------------------------------------------------------------
// En pantallas pequeñas o táctiles hay menos cosas a la vez:
//  - «Amigos» y «Charlar» se agrupan tras un solo botón «Gente» (con aviso si hay algo nuevo).
//  - A la derecha queda «Volar»; «Bici», «Lápida» y «Foto» van tras un botón «Más».
//  - El minimapa se oculta (el botón «Mapa» sigue arriba) y se quitan «Controles» del
//    teclado y la nota del pie.
//  - Si no tocas ningún botón en unos segundos, los botones se atenúan para dejar ver el
//    paisaje; vuelven al tocar la pantalla.
// En «A tu ritmo» se puede volver a mostrar el minimapa o quitar el atenuado.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `movil-sereno`,
    setup(E, ui = E.ui) {
      if (!ui?.button || !ui.railLeft || !ui.railRight || typeof matchMedia !== `function`) return;
      const mq = matchMedia(`(max-width: 760px), (pointer: coarse)`),
        body = document.body,
        app = ui.railLeft.parentElement ?? ui.app;
      let minimap = E.storage.get(`movil:minimapa`, !1),
        calmOn = E.storage.get(`movil:atenuar`, !0);
      const css = document.createElement(`style`);
      css.textContent = `
body.lv-movil .badge{display:none!important}
@media (min-height:521px){body.lv-movil .inscription{top:calc(206px + env(safe-area-inset-top))!important}}
body.lv-movil:not(.lv-minimapa) .rail-right canvas.minimap{display:none!important}
body.lv-movil .lv-solo-teclado{display:none!important}
body.lv-movil .lv-extra.lv-oculto,body.lv-movil .lv-gente.lv-oculto:not(.lv-chat-on){display:none!important}
body:not(.lv-movil) .lv-solo-movil{display:none!important}
.lv-solo-movil{position:relative}
.lv-mas svg{transition:transform .25s ease}.lv-mas[aria-expanded=true] svg{transform:rotate(45deg)}
.lv-solo-movil .lv-punto{position:absolute;top:3px;right:3px;width:9px;height:9px;border-radius:50%;background:#b8423a;box-shadow:0 0 0 2px #faf7ea}
body.lv-movil header nav,body.lv-movil .rail,body.lv-movil footer,body.lv-movil .stick,body.lv-movil header .brand{transition:opacity .6s ease}
body.lv-movil.lv-calma header nav,body.lv-movil.lv-calma .rail,body.lv-movil.lv-calma footer,body.lv-movil.lv-calma header .brand{opacity:.22}
body.lv-movil.lv-calma .stick{opacity:.45}
@media (prefers-reduced-motion: reduce){body.lv-movil header nav,body.lv-movil .rail,body.lv-movil footer,body.lv-movil .stick,body.lv-movil header .brand{transition:none}}
`;
      document.head.append(css);
      const apply = () => {
        body.classList.toggle(`lv-movil`, mq.matches);
        body.classList.toggle(`lv-minimapa`, !!minimap);
        mq.matches || body.classList.remove(`lv-calma`);
      };
      mq.addEventListener?.(`change`, apply);
      apply();

      // ---------- «Gente»: Amigos y Charlar ----------
      const gente = [...ui.railLeft.querySelectorAll(`button`)].filter((b) => /amigos|esté cerca/i.test(b.title || ``));
      let genteBtn = null,
        genteDot = null,
        genteTimer = 0;
      if (gente.length > 1) {
        for (const b of gente) b.classList.add(`lv-gente`, `lv-oculto`);
        genteBtn = ui.button(`Gente`, () => fold(gente, genteBtn, `genteTimer`), `walk`, `tool lv-solo-movil`);
        genteBtn.title = `Charlar y amigos`;
        genteBtn.setAttribute(`aria-expanded`, `false`);
        genteDot = ui.el(`span`, ``, `lv-punto`);
        genteDot.hidden = !0;
        genteBtn.append(genteDot);
        ui.railLeft.insertBefore(genteBtn, gente[0]);
        // Al tocar una de las dos opciones, el grupo se recoge.
        for (const b of gente) b.addEventListener(`click`, () => setTimeout(() => close(gente, genteBtn), 0));
      }

      // ---------- «Más»: Bici, Lápida y Foto ----------
      const panel = ui.railRight.querySelector(`.flight-panel`),
        extra = panel ? [...panel.children].filter((b) => b.tagName === `BUTTON` && /bici|lápida/i.test(b.title || b.textContent || ``)) : [],
        links = [...document.querySelectorAll(`footer .links button`)],
        foto = links.find((b) => /foto/i.test(b.textContent || ``)),
        teclas = links.find((b) => /controles/i.test(b.textContent || ``));
      teclas?.classList.add(`lv-solo-teclado`);
      let masBtn = null;
      if (panel && extra.length) {
        masBtn = ui.button(`Más`, () => fold(items(), masBtn, `masTimer`), `plus`, `tool lv-solo-movil lv-mas`);
        masBtn.title = `Más acciones`;
        masBtn.setAttribute(`aria-expanded`, `false`);
        let fotoMovil = null;
        if (foto) {
          fotoMovil = ui.button(`Foto`, () => foto.click(), `camera`, `tool wide lv-solo-movil`);
          fotoMovil.title = `Hacer una foto`;
          foto.classList.add(`lv-solo-teclado`);
        }
        const after = extra.at(-1);
        after.after(masBtn);
        fotoMovil && masBtn.before(fotoMovil);
        for (const b of [...extra, fotoMovil].filter(Boolean)) {
          b.classList.add(`lv-extra`, `lv-oculto`);
          b.addEventListener(`click`, () => setTimeout(() => close(items(), masBtn), 0));
        }
        var items = () => [...extra, fotoMovil].filter(Boolean);
      }
      const timers = {};
      function close(list, btn) {
        for (const b of list) b.classList.add(`lv-oculto`);
        btn?.setAttribute(`aria-expanded`, `false`);
      }
      function fold(list, btn, key) {
        const opening = list[0]?.classList.contains(`lv-oculto`);
        clearTimeout(timers[key]);
        if (!opening) return close(list, btn);
        for (const b of list) b.classList.remove(`lv-oculto`);
        btn.setAttribute(`aria-expanded`, `true`);
        timers[key] = setTimeout(() => close(list, btn), 7e3);
      }
      // Aviso de mensajes o peticiones nuevas en «Gente».
      const amBadge = () => gente.find((b) => /amigos/i.test(b.title || ``))?.querySelector(`.lv-am-badge`);
      setInterval(() => {
        if (!genteDot) return;
        const b = amBadge();
        genteDot.hidden = !(b && !b.hidden);
      }, 1500);

      // ---------- Atenuar al pasear ----------
      let idle = 0;
      const wake = () => {
        ((idle = 0), body.classList.remove(`lv-calma`));
      };
      for (const ev of [`pointerdown`, `keydown`, `wheel`]) addEventListener(ev, wake, { passive: !0, capture: !0 });
      E.bus.on(`frame`, ({ dt }) => {
        if (!mq.matches || !calmOn) return;
        // No se atenúa con un cuadro de diálogo abierto.
        if (document.querySelector(`dialog[open]`)) return wake();
        (idle += Math.min(dt, 0.25)) > 9 && !body.classList.contains(`lv-calma`) && body.classList.add(`lv-calma`);
      });

      E.settings.add(() =>
        mq.matches && ui.toggle
          ? [
              ui.toggle(`Minimapa en el móvil`, !!minimap, (v) => ((minimap = !!v), E.storage.set(`movil:minimapa`, minimap), apply())),
              ui.toggle(`Atenuar los botones al pasear`, !!calmOn, (v) => ((calmOn = !!v), E.storage.set(`movil:atenuar`, calmOn), wake())),
            ]
          : [],
      );
    },
  });
})();
