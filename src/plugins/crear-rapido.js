// Plugin: crear su recuerdo en dos minutos
// ------------------------------------------------------------------------------
// Un botón «Crear su recuerdo» abre unos pasos cortos, pensados para el móvil:
//   1. su foto (opcional), su nombre y qué animal era;
//   2. su raza y 3. cómo es: ojos, colores, cuerpo (opcional, src/plugins/raza-elegir.js);
//   4. la forma y la piedra, con botones grandes;
//   5. unas palabras (opcional) y listo.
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

      // en: dónde (un cementerio, «aqui» o «panteon»); nicho: el hueco del panteón que se ha tocado
      function crear(en, nicho) {
        const tope = R.cupo?.();
        if (tope) return ui.notify(tope);
        const d = { name: ``, species: `Perro`, design: `antigua`, material: `arenisca`, epitaph: ``, image: null, breed: ``, aspecto: null, sitio: typeof en === `string` ? en : E.panteon?.listo() && E.player?.()?.interior === `columbario` ? `panteon` : void 0 };
        const RZ = E.elegirRaza;
        let paso = 0; // 0 nombre · 1 raza · 2 cómo es · 3 lápida · 4 palabras
        const pasos = () => [0, ...(RZ ? (RZ.figura(d) ? [1, 2] : [1]) : []), 3, 4];
        const ve = (da) => {
          const l = pasos();
          ((paso = l[l.indexOf(paso) + da]), pintar());
        };
        // Arriba, su lápida de verdad, que cambia con cada cosa que se elige; abajo, un paso cada vez
        // Sin foto, su figura (si se ha elegido) le hace de retrato, ya en la muestra
        let dibujo = [``, null];
        const suFigura = () => {
          const k = d.aspecto ? JSON.stringify([d.breed, d.aspecto]) : ``;
          k !== dibujo[0] && (dibujo = [k, k ? (E.elegirRaza?.retrato(d) ?? null) : null]);
          return dibujo[1];
        };
        const memo = () => ({ name: d.name.trim() || `Su nombre`, species: d.species, design: d.design, epitaph: d.epitaph.trim() || `Siempre a nuestro lado`, image: d.image ?? suFigura(), look: { material: d.material, garden: `nada` } });
        let obra = null,
          lapida = null,
          figura = null,
          reloj = 0;
        const cambia = (ya) => {
          clearTimeout(reloj);
          reloj = setTimeout(() => obra?.pon(E.memorial3d.limpio(memo())), ya ? 0 : 260);
        };
        const s = ui.show(`Crear su recuerdo`),
          caja = ui.el(`div`, ``, `lv-crea`),
          marco = ui.el(`div`, ``, `lv-memo-escena`),
          lado = ui.el(`div`, ``, `lv-crea-lado`);
        (caja.append(marco, lado), s.append(caja));
        if (E.memorial3d) {
          const v = document.createElement(`canvas`);
          (v.setAttribute(`role`, `img`), v.setAttribute(`aria-label`, `Así va quedando su lápida`), marco.append(v));
          s.closest(`dialog`)?.classList.add(`lv-noche`);
          lapida = v;
          obra = E.memorial3d.escena(v, E.memorial3d.limpio(memo()), { siempre: !0, velas: 2, flores: 3 });
        }
        // En los pasos de su raza, arriba sale su figura en vez de la piedra
        const cf = ui.el(`canvas`);
        (cf.setAttribute(`role`, `img`), cf.setAttribute(`aria-label`, `Su figura`), (cf.hidden = !0), marco.append(cf));
        const uno = (lista, vale, hace, cl, dentro) => {
          const g = ui.el(`div`, ``, cl);
          for (const [k, t, x] of lista) {
            const b = ui.button(t, () => (hace(k), marca()), undefined, `lv-op`);
            ((b.dataset.k = k), dentro?.(b, k, x), g.append(b));
          }
          const marca = () => [...g.children].forEach((b) => (b.classList.toggle(`on`, b.dataset.k === vale()), b.setAttribute(`aria-pressed`, String(b.dataset.k === vale()))));
          return (marca(), g);
        };
        const pie = (izq, der) => {
          const p = ui.el(`div`, ``, `lv-crea-pie`);
          return (p.append(izq, der), p);
        };
        const pintar = () => {
          const c = lado,
            steps = ui.el(`div`, ``, `lv-steps`);
          for (const i of pasos()) steps.append(ui.el(`i`, ``, i <= paso ? `on` : ``));
          steps.style.gridTemplateColumns = `repeat(${steps.children.length},1fr)`;
          const suya = (paso === 1 || paso === 2) && RZ.figura(d);
          ((cf.hidden = !suya), lapida && (lapida.hidden = suya), paso === 3 && cambia(!0), suya && ((figura ??= RZ.escena(cf, d)), figura.cambia()));
          c.replaceChildren(steps);
          if (paso === 0) {
            const name = ui.el(`input`);
            ((name.maxLength = 30), (name.value = d.name), (name.placeholder = `Por ejemplo, Toby`), name.setAttribute(`aria-label`, `Su nombre`), (name.oninput = () => ((d.name = name.value), cambia())));
            const foto = R.picker(d.image ? `Cambiar foto` : `Elegir su foto`, `image/*`, !1, async ([f]) => {
              try {
                ((d.image = await R.readPhoto(f)), (foto.firstChild.data = `Cambiar foto`), foto.classList.add(`on`), cambia(!0));
              } catch (e) {
                ui.notify(e.message);
              }
            });
            foto.classList.toggle(`on`, !!d.image);
            c.append(
              ui.el(`h4`, `Su nombre`, `chip-title`),
              name,
              uno(ESPECIES.map((e) => [e, e]), () => d.species, (k) => (k !== d.species && ((d.breed = ``), (d.aspecto = null)), (d.species = k), cambia(!0)), `lv-crea-especies`, (b, k) => {
                const g = ui.el(`img`);
                ((g.alt = ``), (g.src = api.lv.dibujo(k)), b.prepend(g));
              }),
              pie(
                foto,
                ui.button(`Siguiente`, () => {
                  if (!d.name.trim()) return (ui.notify(`Escribe su nombre para seguir.`), name.focus());
                  ve(1);
                }, undefined, `primary`),
              ),
            );
          } else if (paso === 1) {
            RZ.raza(c, d, () => figura?.cambia());
            c.append(pie(ui.button(`Atrás`, () => ve(-1), undefined, `line`), ui.button(`Siguiente`, () => ve(1), undefined, `primary`)));
          } else if (paso === 2) {
            RZ.detalles(c, d, () => figura?.cambia(), (a) => figura?.mira(a));
            c.append(pie(ui.button(`Atrás`, () => ve(-1), undefined, `line`), ui.button(`Siguiente`, () => ve(1), undefined, `primary`)));
          } else if (paso === 3) {
            c.append(
              ui.el(`h4`, `Su forma`, `chip-title`),
              uno(FORMAS, () => d.design, (k) => ((d.design = k), cambia(!0)), `lv-crea-formas`, (b, k) => {
                const g = ui.el(`img`);
                ((g.alt = ``), b.prepend(g), setTimeout(() => E.memorial3d?.miniatura(g, { design: k, species: d.species, look: { material: `marmol` } }), 0));
              }),
              ui.el(`h4`, `La piedra`, `chip-title`),
              uno(PIEDRAS, () => d.material, (k) => ((d.material = k), cambia(!0)), `lv-crea-piedras`, (b, k, col) => {
                const m = ui.el(`i`);
                ((m.style.background = col), b.prepend(m));
              }),
              pie(ui.button(`Atrás`, () => ve(-1), undefined, `line`), ui.button(`Siguiente`, () => ve(1), undefined, `primary`)),
            );
          } else {
            const w = ui.el(`input`);
            ((w.maxLength = 120), (w.value = d.epitaph), (w.placeholder = `Siempre a nuestro lado`), w.setAttribute(`aria-label`, `Unas palabras para su piedra (opcional)`), (w.oninput = () => ((d.epitaph = w.value), cambia())));
            c.append(ui.el(`h4`, `Unas palabras para su piedra (opcional)`, `chip-title`), w);
            // Dónde descansará: una parcela en uno de los cementerios o aquí mismo, al aire libre
            const C = E.cementerios,
              P = E.panteon?.listo() ? E.panteon : null;
            if (C) {
              const nota = ui.el(`p`, ``, `muted`);
              const texto = () => (nota.textContent = d.sitio === `panteon` ? P.promesa(nicho) : d.sitio === `aqui` ? `En un sitio libre cerca de ti, con espacio alrededor para visitarlo.` : `Tendrá su propia parcela en el cementerio, con otros compañeros cerca. Quedan ${C.huecos(d.sitio)} libres.`);
              d.sitio ??= C.cercano();
              (c.append(ui.el(`h4`, `Dónde descansará`, `chip-title`), uno([...Object.entries(C.cortos), [`aqui`, `Donde estoy`], ...(P ? [[`panteon`, `Panteón`]] : [])], () => d.sitio, (k) => ((d.sitio = k), texto()), `lv-crea-sitios`), nota), texto());
            }
            c.append(pie(ui.button(`Atrás`, () => ve(-1), undefined, `line`), ui.button(`Crear su recuerdo`, hecho, undefined, `primary`)));
          }
          E.menusApi?.reparte();
        };
        let yendo = !1;
        async function hecho() {
          if (yendo) return;
          const p = E.player(),
            enP = d.sitio === `panteon`,
            cem = !enP && E.cementerios && d.sitio && d.sitio !== `aqui` ? d.sitio : null;
          if (!cem && !enP && (!p || p.space !== `earth` || p.inside)) {
            ui.notify(`Sal al valle para crear su recuerdo: los recuerdos se ponen al aire libre.`);
            return;
          }
          const m = {
            name: d.name.trim().slice(0, 30),
            species: d.species,
            epitaph: d.epitaph.trim(),
            design: d.design,
            look: { material: d.material, garden: `silvestres`, bloom: 0.5 },
            ...(d.breed ? { breed: d.breed } : {}),
            ...(d.aspecto ? { aspecto: d.aspecto } : {}),
            ...(d.image ? { image: d.image, photos: [d.image] } : {}),
          };
          // Sin foto, pero con su raza o su aspecto elegidos: su figura le hace de retrato
          if (!m.image && d.aspecto) {
            const r = suFigura();
            r && ((m.image = r), (m.dibujada = !0));
          }
          if (enP) {
            yendo = !0;
            const id = await E.panteon.pon({ ...m, look: { ...m.look, garden: `nada` } }, nicho).finally(() => (yendo = !1));
            ui.close();
            if (!id) return ui.notify(`Ahora no se ha podido guardar en el panteón. Inténtalo en un rato.`);
            const l = E.api.memorials.get(id);
            (E.bus.emit(`recuerdo:creado`, { id, memorial: l }), E.panteon.ir(l.nicho), api.lv?.chime?.());
            return ui.notify(`${m.name} ya está en el panteón: ${E.panteon.donde(id).split(` · `).slice(1).join(`, `).toLowerCase()}.`);
          }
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
