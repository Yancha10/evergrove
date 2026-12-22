// Plugin: un momento de calma
// ------------------------------------------------------------------------------
// Un rincón para el duelo, sin prisas: una luz que respira despacio para acompasar la
// respiración, unas pocas palabras escritas con cuidado, una carta que se escribe y no
// se envía a nadie (se queda en este dispositivo) y, si hace falta, dónde pedir ayuda.
// Mientras está abierto, la música baja y el paseante se sienta.
// Se abre desde «A tu ritmo» y desde la ficha de un recuerdo propio.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `rincon-calma`,
    setup(E, ui = E.ui) {
      const lv = E.api?.lv;
      if (!ui?.show) return;
      const PALABRAS = [
        `El duelo por un animal es duelo de verdad. Fue familia, y es normal que duela así.`,
        `No hay una forma correcta ni un tiempo justo. Hay días buenos y días que pesan.`,
        `Lo que te enseñó sigue contigo: sus costumbres, su manera de esperarte, sus siestas al sol.`,
        `Puedes venir aquí tantas veces como quieras. Su rincón no se va a ninguna parte.`,
        `Si alguien no lo entiende, no pasa nada. Tú sí sabes lo que significaba.`,
      ];
      function abrir(m) {
        const c = ui.show(m ? `Un momento con ${m.name}` : `Un momento de calma`);
        lv?.duck?.(0.25);
        lv?.gesture?.(`sit`);
        c.append(ui.el(`div`, ``, `lv-respira`), ui.el(`p`, `Respira con la luz: entra el aire cuando crece, sale cuando se encoge.`, `muted`));
        const p = ui.el(`p`, PALABRAS[Math.floor(Math.random() * PALABRAS.length)]);
        p.style.cssText = `font-family:Georgia,serif;font-size:1.12rem;line-height:1.6;margin:16px 0`;
        c.append(p, ui.button(`Otras palabras`, () => (p.textContent = PALABRAS[(PALABRAS.indexOf(p.textContent) + 1) % PALABRAS.length]), `leaf`, `line`));
        // Carta que no se envía
        const key = `calma:carta:` + (m?.id ?? `general`);
        const det = ui.el(`details`);
        const ta = ui.el(`textarea`);
        ((ta.rows = 6), (ta.maxLength = 4000), (ta.placeholder = m ? `Querido ${m.name}…` : `Escribe lo que necesites…`), (ta.value = E.storage.get(key, ``)));
        ta.oninput = () => E.storage.set(key, ta.value);
        det.append(ui.el(`summary`, `Escribirle una carta`), ta, ui.el(`p`, `Esta carta no se envía ni se publica: se queda solo en este dispositivo.`, `fineprint`));
        c.append(det);
        const ayuda = ui.el(`details`);
        ayuda.append(
          ui.el(`summary`, `Si te pesa demasiado`),
          ui.el(`p`, `Hablar ayuda: con alguien de confianza, con tu veterinario (conocen bien este duelo) o con un profesional de la salud.`),
          ui.el(`p`, `Si en algún momento sientes que no puedes más o estás en peligro, llama al 112.`),
        );
        c.append(ayuda, ui.button(`Volver al paseo`, () => (lv?.duck?.(1), ui.close()), `undo`, `primary`));
        const dlg = c.closest(`dialog`);
        dlg?.addEventListener(`close`, () => lv?.duck?.(1), { once: !0 });
      }
      E.calma = abrir;
      E.settings?.add(() => [ui.button(`Un momento de calma`, () => abrir(null), `leaf`, `line`)]);
      E.bus.on(`card`, ({ mine, memorial, content }) => {
        mine && content.append(ui.button(`Un momento con ${memorial.name}`, () => abrir(memorial), `leaf`, `line`));
      });
    },
  });
})();
