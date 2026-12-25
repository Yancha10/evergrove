// Plugin: privacidad, en palabras claras
// ------------------------------------------------------------------------------
// «Privacidad» en «A tu ritmo» y, antes de guardar nada en la nube por primera vez, un
// resumen con «Entendido». Quién responde y cómo escribirle se pone en
// evergrove.config.json: "privacidad": { "responsable": "…", "contacto": "…" }.
// Si cambia lo que se guarda (migraciones de supabase/), hay que cambiar este texto.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `privacidad`,
    setup(E, ui = E.ui) {
      if (!ui?.show) return;
      const c = E.config.privacidad ?? {},
        nube = !!E.recuerdos?.nubeDisponible?.();
      const TEXTO = [
        [`En pocas palabras`, `Puedes pasear sin dar ningún dato: no hay cuentas, ni anuncios, ni nada que te siga. Lo que creas se queda en tu dispositivo. Solo sale de él si tú activas la nube, haces público un recuerdo o hablas con otras personas.`],
        nube && [
          `Si activas la nube`,
          `Se guardan los recuerdos que creas (nombre, palabras, fechas, fotos, sonidos y su sitio), las velas y visitas que dejas y un número al azar que te identifica en este navegador. No pedimos tu nombre ni tu correo. Está en Supabase, en Fráncfort (Unión Europea), y solo sirve para que tus recuerdos vuelvan.`,
        ],
        nube && [`Privado o público`, `Un recuerdo es privado hasta que pulsas «Hacerlo público», y antes de verse lo revisa una persona, que ve sus fotos y palabras. Los privados no los puede abrir desde la revisión. Público quiere decir que cualquiera puede verlo: aparece en el mundo, en el buscador y en el panteón, y también con su enlace. No pongas direcciones, teléfonos ni fotos donde se reconozca a alguien que no quiera salir.`],
        nube && E.config.recuerdos?.opina === !0 && [`Una ayuda para revisar`, `Cuando haces público un recuerdo, sus palabras y sus fotos pasan por un moderador automático de OpenAI, en Estados Unidos, que avisa a quien revisa si ve algo que no debería publicarse. No decide nada: decide una persona. Los recuerdos privados no pasan por ahí.`],
        nube && [`Si pierdes el móvil`, `No sabemos quién eres, así que no podemos devolverte tus recuerdos si nos lo pides. Crea tu llave de recuperación en «A tu ritmo → Tus recuerdos» (nosotros solo guardamos su huella, no la llave) y descarga una copia de vez en cuando.`],
        nube && [`Para evitar abusos`, `Hay un tope de recuerdos por persona y por conexión. Para contarlo, y para que nadie retire un recuerdo ajeno a base de avisos, guardamos una huella cifrada de tu conexión, no su dirección; cambia cada día y se borra a los pocos días.`],
        [
          `Hablar con otras personas`,
          `El chat de cercanía lo lee quien esté cerca en ese momento y no lo guardamos. Para traducirlo usamos el traductor de tu propio navegador o el de la otra persona: el texto no se manda a ningún servicio de traducción. La voz de cercanía conecta tu dispositivo directamente con el de quien te oye: esa persona, y un servicio de Google que ayuda a establecer la llamada, pueden ver tu dirección de internet. Está apagada hasta que la enciendes. Los mensajes entre «Amigos» se guardan hasta que borras tus datos.`,
        ],
        [`Tus derechos`, `En «A tu ritmo → Tus recuerdos» puedes borrar todo lo tuyo de la nube al momento, incluidos amigos y mensajes. También puedes pedir verlo, corregirlo o borrarlo escribiéndonos, y reclamar ante la Agencia Española de Protección de Datos.`],
        [`Menores`, `Si tienes menos de 14 años, activa la nube o el chat con tu madre, tu padre o quien te cuide.`],
      ].filter(Boolean);
      function pintar(box) {
        for (const [t, p] of TEXTO) box.append(ui.el(`h3`, t), ui.el(`p`, p));
        if (c.responsable || c.contacto) {
          const p = ui.el(`p`, c.responsable ? `Responde de tus datos: ${c.responsable}. ` : ``, `muted`);
          if (/^(https?:\/\/|[^@\s]+@[^@\s]+$)/.test(c.contacto ?? ``)) {
            const a = ui.el(`a`, `Escribirnos`);
            ((a.href = c.contacto.includes(`://`) ? c.contacto : `mailto:` + c.contacto), (a.target = `_blank`), (a.rel = `noopener`), p.append(a));
          }
          box.append(ui.el(`h3`, `Contacto`), p);
        }
      }
      const ver = () => pintar(ui.show(`Privacidad`));
      E.privacidad = {
        ver,
        pedir(ok) {
          const box = ui.show(`Antes de guardar en la nube`);
          box.append(
            ui.el(`p`, `Tus recuerdos, con sus fotos y sonidos, se guardarán en un servidor de la Unión Europea para que vuelvan cada vez que abras el paseo. Son privados: solo los ves tú, salvo que los hagas públicos.`),
            ui.el(`p`, `No pedimos tu nombre ni tu correo, y puedes borrarlo todo cuando quieras.`),
          );
          const row = ui.el(`div`, ``, `row`);
          row.append(ui.button(`Entendido, guardar`, () => (ui.close(), ok()), `leaf`, `primary`), ui.button(`Leer más`, ver, undefined, `line`), ui.button(`Ahora no`, () => ui.close(), `undo`, `line`));
          box.append(row);
        },
      };
      E.settings.add(() => [ui.button(`Privacidad`, ver, `leaf`, `line`)]);
    },
  });
})();
