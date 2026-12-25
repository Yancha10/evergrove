// Plugin: crear su recuerdo en dos minutos
// ------------------------------------------------------------------------------
// Un botón «Crear su recuerdo» abre tres pasos cortos, pensados para el móvil:
//   1. su foto (opcional), su nombre y qué animal era;
//   2. la forma y la piedra, con botones grandes;
//   3. unas palabras (opcional) y listo.
// El recuerdo se coloca solo en un sitio libre cerca de ti (no hace falta andar ni
// apuntar), sube su estrella y después se puede seguir con el taller si se quiere.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `crear-rapido`,
    setup(E, ui = E.ui) {
      const R = E.recuerdos,
        api = E.api;
      if (!R || !ui?.show || !api?.memorials?.add) return;
      const ESPECIES = [`Perro`, `Gato`, `Conejo`, `Pájaro`, `Hámster`, `Tortuga`, `Pez`, `Hurón`, `Caballo`, `Otro`];
      const FORMAS = [
        [`antigua`, `Piedra antigua`],
        [`amor`, `Corazón tallado`],
        [`guardian`, `Estatua con guirnalda`],
        [`stone`, `Piedra con huella`],
        [`heart`, `Corazón`],
        [`statue`, `Estatua de su especie`],
        [`temple`, `Templete`],
        [`lantern`, `Farolillo`],
        [`tree`, `Árbol joven`],
        [`angelwing`, `Alas`],
        [`bed`, `Su camita`],
        [`obelisk`, `Obelisco`],
      ];
      const PIEDRAS = [
        [`arenisca`, `Arenisca`, `#e9dbb4`],
        [`marmol`, `Mármol`, `#f6f3ec`],
        [`granito`, `Granito`, `#a7a5a2`],
        [`rosa`, `Cuarzo rosa`, `#f4cdd0`],
        [`jade`, `Jade`, `#a9dcc0`],
        [`noche`, `Noche`, `#414868`],
      ];

      function crear(en) {
        const tope = R.cupo?.();
        if (tope) return ui.notify(tope);
        const d = { name: ``, species: `Perro`, design: `antigua`, material: `arenisca`, epitaph: ``, image: null, sitio: typeof en === `string` ? en : void 0 };
        let paso = 0;
        const pintar = () => {
          const c = ui.show(`Crear su recuerdo`);
          const steps = ui.el(`div`, ``, `lv-steps`);
          for (let i = 0; i < 3; i++) steps.append(ui.el(`i`, ``, i <= paso ? `on` : ``));
          c.append(steps);
          if (paso === 0) {
            const prev = ui.el(`img`, ``, `stone-preview`);
            ((prev.alt = ``), (prev.hidden = !d.image), d.image && (prev.src = d.image));
            c.append(
              ui.el(`p`, `Empieza por su foto. Puedes cambiarla luego.`, `muted`),
              R.picker(`Elegir su foto`, `image/*`, !1, async ([f]) => {
                try {
                  ((d.image = await R.readPhoto(f)), (prev.src = d.image), (prev.hidden = !1));
                } catch (e) {
                  ui.notify(e.message);
                }
              }),
              prev,
            );
            const l = ui.el(`label`, `Su nombre`),
              name = ui.el(`input`);
            ((name.maxLength = 30), (name.value = d.name), (name.placeholder = `Por ejemplo, Toby`), (name.oninput = () => (d.name = name.value)), l.append(name));
            const chips = ui.el(`div`, ``, `lv-chips`);
            for (const s of ESPECIES) {
              const b = ui.button(s, () => ((d.species = s), chips.querySelectorAll(`button`).forEach((x) => x.classList.toggle(`on`, x === b))), undefined, `line`);
              (s === d.species && b.classList.add(`on`), chips.append(b));
            }
            c.append(l, ui.el(`h4`, `Era…`, `chip-title`), chips);
            c.append(
              ui.button(`Siguiente`, () => {
                if (!d.name.trim()) return (ui.notify(`Escribe su nombre para seguir.`), name.focus());
                ((paso = 1), pintar());
              }, `leaf`, `primary`),
            );
            setTimeout(() => d.image || name.focus(), 60);
          } else if (paso === 1) {
            const grid = ui.el(`div`, ``, `lv-shape`);
            for (const [k, t] of FORMAS) {
              const b = ui.button(t, () => ((d.design = k), grid.querySelectorAll(`button`).forEach((x) => x.classList.toggle(`on`, x === b))), undefined, `line`);
              (k === d.design && b.classList.add(`on`), grid.append(b));
            }
            const sw = ui.el(`div`, ``, `look-swatches big`);
            for (const [k, t, col] of PIEDRAS) {
              const b = ui.el(`button`, ``, `swatch`);
              ((b.type = `button`), (b.title = t), b.setAttribute(`aria-label`, t), (b.style.background = col), (b.onclick = () => ((d.material = k), (pn.textContent = t))));
              sw.append(b);
            }
            const pn = ui.el(`p`, PIEDRAS.find((p) => p[0] === d.material)[1], `muted`);
            c.append(ui.el(`h4`, `Su forma`, `chip-title`), grid, ui.el(`h4`, `La piedra`, `chip-title`), sw, pn);
            const row = ui.el(`div`, ``, `row`);
            row.append(ui.button(`Atrás`, () => ((paso = 0), pintar()), `undo`, `line`), ui.button(`Siguiente`, () => ((paso = 2), pintar()), `leaf`, `primary`));
            c.append(row);
          } else {
            const l = ui.el(`label`, `Unas palabras para su piedra (opcional)`),
              w = ui.el(`input`);
            ((w.maxLength = 120), (w.value = d.epitaph), (w.placeholder = `Siempre a nuestro lado`), (w.oninput = () => (d.epitaph = w.value)), l.append(w));
            c.append(l);
            // Dónde descansará: una parcela en uno de los cementerios o aquí mismo, al aire libre
            const C = E.cementerios;
            if (C) {
              const chips = ui.el(`div`, ``, `lv-chips`),
                nota = ui.el(`p`, ``, `muted`);
              const texto = () => (nota.textContent = d.sitio === `aqui` ? `En un sitio libre cerca de ti, con espacio alrededor para visitarlo.` : `Tendrá su propia parcela en el cementerio, con otros compañeros cerca. Quedan ${C.huecos(d.sitio)} libres.`);
              d.sitio ??= C.cercano();
              for (const [k, t] of [...Object.entries(C.cortos), [`aqui`, `Donde estoy`]]) {
                const b = ui.button(t, () => ((d.sitio = k), chips.querySelectorAll(`button`).forEach((x) => x.classList.toggle(`on`, x === b)), texto()), undefined, `line`);
                (k === d.sitio && b.classList.add(`on`), chips.append(b));
              }
              (texto(), c.append(ui.el(`h4`, `En qué cementerio descansará`, `chip-title`), chips, nota));
            }
            c.append(ui.el(`p`, `Luego podrás añadir más fotos, su historia, su sonido, flores y adornos, o llevarlo a otro sitio.`, `muted`));
            const row = ui.el(`div`, ``, `row`);
            row.append(ui.button(`Atrás`, () => ((paso = 1), pintar()), `undo`, `line`), ui.button(`Crear su recuerdo`, hecho, `leaf`, `primary`));
            c.append(row);
          }
        };
        let yendo = !1;
        async function hecho() {
          if (yendo) return;
          const p = E.player(),
            cem = E.cementerios && d.sitio && d.sitio !== `aqui` ? d.sitio : null;
          if (!cem && (!p || p.space !== `earth` || p.inside)) {
            ui.notify(`Sal al valle para crear su recuerdo: los recuerdos se ponen al aire libre.`);
            return;
          }
          const m = {
            name: d.name.trim().slice(0, 30),
            species: d.species,
            epitaph: d.epitaph.trim(),
            design: d.design,
            look: { material: d.material, garden: `silvestres`, bloom: 0.5 },
            ...(d.image ? { image: d.image, photos: [d.image] } : {}),
          };
          let sitio = null;
          if (cem) {
            yendo = !0;
            sitio = await E.cementerios.elegir(cem);
            yendo = !1;
            if (!sitio) return ui.notify(`En ese cementerio ya no quedan parcelas libres. Prueba en otro.`);
            api.go(`cem-` + cem);
          }
          const id = api.memorials.add(m, { star: !0, ...(sitio ? { x: sitio.x, z: sitio.z, yaw: sitio.yaw } : {}) });
          ui.close();
          if (!id) return ui.notify(`No he encontrado un sitio libre aquí cerca. Prueba en un prado más abierto.`);
          setTimeout(() => api.memorials.focus(id), 200);
          ui.notify(`El recuerdo de ${m.name} ya está aquí. Su estrella sube al cielo.`);
          E.bus.emit(`recuerdo:creado`, { id, memorial: api.memorials.get(id) });
          sitio || setTimeout(() => E.girar?.(id, !0), 1200); // al aire libre: se puede girar en el momento
        }
        pintar();
      }
      E.crear = crear;
      const b = ui.button(`Crear su recuerdo`, () => crear(), `leaf`, `tool wide`);
      b.classList.add(`lv-crear`);
      ui.railLeft.prepend(b);
    },
  });
})();
