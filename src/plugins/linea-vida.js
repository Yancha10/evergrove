// Plugin: su vida
// ------------------------------------------------------------------------------
// Una línea del tiempo en la ficha: momentos con fecha (mes y año basta), unas
// palabras y una foto. «El día que llegó», «su primera playa», «cuando aprendió a
// abrir la nevera»… Se ve en la ficha de cualquiera que la visite; solo quien cuida
// el recuerdo puede añadir o quitar momentos. Hasta 40 momentos por recuerdo.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `linea-vida`,
    setup(E, ui = E.ui) {
      const R = E.recuerdos,
        api = E.api;
      if (!R || !ui?.button) return;
      const clean = (t, n) => (E.textoSeguro?.clean ? E.textoSeguro.clean(t, n) : String(t ?? ``).slice(0, n));
      const guardar = (id, moments) => {
        const cur = api.memorials.get(id);
        cur && api.memorials.restyle({ ...cur, moments });
      };
      E.bus.on(`card`, ({ memorial: m, mine, content }) => {
        const list = [...(m.moments ?? [])].sort((a, b) => (a.date ?? ``).localeCompare(b.date ?? ``));
        if (!list.length && !mine) return;
        const box = ui.el(`section`, ``, `lv-rc`);
        box.append(ui.el(`h3`, `Su vida`));
        if (list.length) {
          const ol = ui.el(`ol`, ``, `lv-vida`);
          list.forEach((mo) => {
            const li = ui.el(`li`);
            li.append(ui.el(`time`, R.fecha(mo.date)), ui.el(`p`, mo.text));
            if (mo.photo) {
              const img = ui.el(`img`);
              ((img.src = mo.photo), (img.alt = mo.text), li.append(img));
            }
            mine &&
              li.append(
                ui.button(`Quitar`, () => {
                  (guardar(m.id, (m.moments ?? []).filter((x) => x !== mo)), ui.close(), ui.notify(`Momento quitado.`));
                }, undefined, `line mini`),
              );
            ol.append(li);
          });
          box.append(ol);
        } else box.append(ui.el(`p`, `Añade los momentos que no quieres olvidar: el día que llegó, su primer baño, sus manías…`, `muted`));
        if (mine && list.length < 40) {
          const form = ui.el(`div`, ``, `stone-form`);
          const fl = ui.el(`label`, `Cuándo`),
            date = ui.el(`input`);
          ((date.type = `month`), fl.append(date));
          const tl = ui.el(`label`, `Qué pasó`),
            text = ui.el(`input`);
          ((text.maxLength = 200), (text.placeholder = `El día que llegó a casa`), tl.append(text));
          let photo = null;
          const prev = ui.el(`img`, ``, `stone-preview`);
          prev.hidden = !0;
          form.append(
            fl,
            tl,
            R.picker(`Añadir una foto (opcional)`, `image/*`, !1, async ([f]) => {
              try {
                ((photo = await R.readPhoto(f, 700)), (prev.src = photo), (prev.hidden = !1));
              } catch (e) {
                ui.notify(e.message);
              }
            }),
            prev,
            ui.button(`Añadir este momento`, () => {
              const t = clean(text.value, 200).trim();
              if (!t) return (ui.notify(`Escribe qué pasó.`), text.focus());
              (guardar(m.id, [...(m.moments ?? []), { date: date.value || ``, text: t, ...(photo ? { photo } : {}) }]), ui.close(), ui.notify(`Momento añadido a la vida de ${m.name}.`));
            }, `leaf`, `primary`),
          );
          const det = ui.el(`details`);
          (det.append(ui.el(`summary`, `Añadir un momento`), form), box.append(det));
        }
        content.append(box);
      });
    },
  });
})();
