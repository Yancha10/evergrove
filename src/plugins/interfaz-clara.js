// Plugin: interfaz clara
// ------------------------------------------------------------------------------
// Hace la pantalla más fácil de entender sin quitar nada:
//  - Los botones que solo tenían un dibujo llevan debajo su nombre en pequeño
//    (Mapa, Recuerdos, Ajustes, Volar, Bici, Lápida, Más, Gente…).
//  - «Crear su recuerdo» se ve siempre como botón con texto, también en el móvil.
//  - «A tu ritmo» se ordena en apartados plegables (Accesos rápidos, Día y tiempo,
//    Imagen y sonido, Gente, Tus recuerdos); todas las opciones siguen ahí.
//  - El mapa tiene un buscador de lugares, «Tus recuerdos» para ir directo a los
//    tuyos, y los destinos principales se ven como tarjetas con su descripción.
//  - En la Estación Espacial, el rótulo de arriba dice dónde estás.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `interfaz-clara`,
    setup(E, ui = E.ui) {
      if (!ui?.button || typeof document === `undefined`) return;
      const api = E.api;
      const css = document.createElement(`style`);
      css.textContent = `
/* Iconos de los planetas enanos en el menú Planetas */
.small-world.ceres{background:radial-gradient(circle at 40% 42%,#fffbe8 0 6%,#0000 9%),radial-gradient(circle at 64% 62%,#6d6760 0 10%,#0000 13%),linear-gradient(150deg,#cfc9bf 6%,#8f8a83 50%,#55504a)}
.small-world.pluto{background:radial-gradient(ellipse 30% 26% at 55% 58%,#fbf3e6 0 92%,#0000 100%),linear-gradient(150deg,#f0dcc6 6%,#b9927a 48%,#6b4a3a)}
/* Nombres dentro de los iconos: botones de cristal, más finos, con el texto siempre dentro */
.tool.lv-etq{flex-direction:column!important;justify-content:center;align-items:center;gap:3px;width:auto!important;min-width:50px;height:50px!important;min-height:50px;padding:0 9px!important;border-radius:16px!important;background:rgba(18,40,37,.46)!important;border:1px solid rgba(255,255,255,.2)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 6px 18px rgba(10,24,22,.18)!important;-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);transition:background .2s,transform .15s}
.tool.lv-etq:hover{background:rgba(26,62,55,.62)!important}
.tool.lv-etq:active{transform:scale(.96)}
.tool.lv-etq>svg{width:18px;height:18px;flex:none;opacity:.95}
.tool.lv-etq>span:first-of-type{display:block!important;position:static!important;clip-path:none!important;width:auto!important;height:auto!important;overflow:visible!important;font-size:10px!important;font-weight:600;line-height:1;letter-spacing:.02em;white-space:nowrap;opacity:.92}
.tool.lv-etq[data-on="true"]{background:rgba(233,196,106,.92)!important;color:#1c2b27}
/* Los tres de arriba, juntos en una sola pastilla */
header nav:has(.tool.lv-etq){gap:2px!important;padding:3px;border-radius:19px;background:rgba(18,40,37,.46);border:1px solid rgba(255,255,255,.2);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 6px 18px rgba(10,24,22,.18);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3)}
header nav .tool.lv-etq{background:transparent!important;border-color:transparent!important;box-shadow:none!important;-webkit-backdrop-filter:none;backdrop-filter:none;height:46px!important;min-height:46px;border-radius:15px!important}
header nav .tool.lv-etq:hover{background:rgba(255,255,255,.1)!important}
/* Las columnas de los lados empiezan por debajo de la pastilla de arriba */
.rail-left,.rail-right{top:calc(max(26px,var(--inset-top,0px)) + 68px)!important;gap:9px!important}
/* Crear su recuerdo: siempre con texto */
.tool.lv-crear{width:auto!important;height:46px!important;min-height:46px;padding:0 16px 0 12px!important;gap:8px;background:rgba(47,107,95,.86)!important;border:1px solid rgba(255,247,210,.42)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 6px 18px rgba(16,47,45,.22)!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.tool.lv-crear>svg{width:18px;height:18px}
.tool.lv-crear>span:first-of-type{display:inline!important;position:static!important;clip-path:none!important;width:auto!important;height:auto!important;overflow:visible!important;font-size:13.5px!important;font-weight:600;letter-spacing:.01em;white-space:nowrap}
@media (max-width:380px){.tool.lv-crear>span:first-of-type{font-size:12.5px!important}.tool.lv-etq{min-width:46px;padding:0 7px!important}}
/* A tu ritmo por apartados */
.lv-grupo{border-top:1px solid rgba(47,42,38,.12);padding:4px 0}
.lv-grupo>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:12px 2px;font-weight:700;font-size:1rem}
.lv-grupo>summary::-webkit-details-marker{display:none}
.lv-grupo>summary:after{content:"›";font-size:1.4rem;line-height:1;transition:transform .2s;opacity:.6}
.lv-grupo[open]>summary:after{transform:rotate(90deg)}
.lv-grupo>.lv-grupo-body{display:grid;gap:10px;padding:0 0 12px}
.lv-rapidos{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:4px 0 10px}
.lv-rapidos>button{width:100%!important;min-height:52px;border-radius:16px;justify-content:flex-start}
/* Mapa */
.lv-buscar{position:relative;margin:0 0 12px}
.lv-buscar input{width:100%;box-sizing:border-box;padding:12px 14px 12px 38px;border-radius:999px;border:1px solid rgba(47,42,38,.2);font:inherit;background:#fffdf6}
.lv-buscar:before{content:"";position:absolute;left:14px;top:50%;width:12px;height:12px;margin-top:-8px;border:2px solid #6b5d52;border-radius:50%}
.lv-buscar:after{content:"";position:absolute;left:25px;top:50%;width:7px;height:2px;margin-top:4px;background:#6b5d52;transform:rotate(45deg)}
.lv-destinos,.lv-mios{display:grid!important;grid-template-columns:1fr 1fr;gap:8px}
.lv-destinos>button,.lv-mios>button{min-height:64px;border-radius:16px;align-items:flex-start;text-align:left;padding:10px 12px}
.map-right .maplist small{display:block!important;font-size:.72rem;opacity:.72;font-weight:400;line-height:1.25;margin-top:2px;white-space:normal}
.map-right .maplist button>span{display:flex;flex-direction:column}
.lv-sin{padding:10px 2px;opacity:.7}
.lv-oculto-buscar{display:none!important}
@media (max-width:760px){.map-left .map{max-width:290px;margin:0 auto}}

`;
      document.head.append(css);

      // ---------- Nombres bajo los iconos ----------
      const NOMBRES = /^(Mapa|Recuerdos|Ajustes|Volar|Bici|Lápida|Más|Gente|Amigos|Charlar|Foto|Controles)$/;
      function etiquetar() {
        for (const b of document.querySelectorAll(`header nav .tool, .rail .tool, .flight-panel .tool, footer .tool`)) {
          if (b.classList.contains(`lv-crear`) || b.closest(`.adjust-flight`) || /\b(return|company|ritual|onward|sky-chart)\b/.test(b.className)) continue;
          const name = (E.esAtributo(b, `aria-label`) || E.es(b.querySelector(`span`)) || ``).trim();
          const panel = b.closest(`.flight-panel`);
          const busy = panel && (panel.classList.contains(`flight-ready`) || panel.dataset.stage === `land`);
          b.classList.toggle(`lv-etq`, NOMBRES.test(name) && !busy);
        }
      }
      etiquetar();
      setInterval(etiquetar, 1200);

      // ---------- A tu ritmo por apartados ----------
      const GRUPOS = [
        [`Día y tiempo`, /^(Hora|Estación|Tiempo|Fiestas)/],
        [`Imagen y sonido`, /^(Calidad|Activar sonido|Reducir movimiento|Minimapa|Atenuar|Volumen|Música|Ambiente|Sensibilidad|Invertir|Girar la cámara)/i],
        [`Gente`, /^(Chat de cercanía|Voz de cercanía|Traducir los|Idioma en el)/],
        [`Tus recuerdos`, /^(Guardar mis|Un momento de calma|Unirme|Borrar mis datos|Privacidad|Mi llave|Tengo una llave|Descargar una copia|Recuperar de una copia|Ver los recuerdos)/],
      ];
      function ordenarAjustes(dlg) {
        const h = dlg.querySelector(`h2`);
        if (E.menus || !h || E.es(h).trim() !== `A tu ritmo` || dlg.querySelector(`.lv-grupo`)) return;
        const root = h.parentElement;
        const items = [...root.children].filter((c) => c !== h && !c.matches(`.close`));
        const rapidos = ui.el(`div`, ``, `lv-rapidos`);
        const grupos = GRUPOS.map(([t]) => {
          const d = ui.el(`details`, ``, `lv-grupo`);
          d.append(ui.el(`summary`, t), ui.el(`div`, ``, `lv-grupo-body`));
          return d;
        });
        const otros = ui.el(`details`, ``, `lv-grupo`);
        otros.append(ui.el(`summary`, `Más opciones`), ui.el(`div`, ``, `lv-grupo-body`));
        let movidos = 0,
          idioma = null;
        for (const c of items) {
          if (c.matches?.(`.lv-idioma`)) {
            idioma = c;
            continue;
          }
          const text = E.es(c).trim();
          if (c.tagName === `BUTTON` && /^(Despedir|Modo cine|Cancionero|Personalizar viajero|Pasear con)/.test(text)) {
            (rapidos.append(c), movidos++);
            continue;
          }
          if (c.tagName === `BUTTON` && /^Continuar|^Volver al paseo/.test(text)) continue;
          const i = GRUPOS.findIndex(([, re]) => re.test(text));
          if (i >= 0) (grupos[i].lastChild.append(c), movidos++);
          else if (c.tagName === `LABEL` || c.matches?.(`.row, .slider-pick, button`)) (otros.lastChild.append(c), movidos++);
        }
        if (!movidos) return;
        const fin = items.find((c) => c.tagName === `BUTTON` && /^Continuar|^Volver al paseo/.test(E.es(c).trim()));
        const lista = grupos.filter((g) => g.lastChild.children.length);
        otros.lastChild.children.length && lista.push(otros);
        lista[0] && (lista[0].open = !0);
        h.after(...(idioma ? [idioma] : []), rapidos, ...lista);
        fin && root.append(fin);
      }

      // ---------- Mapa: buscador, tus recuerdos y tarjetas ----------
      function mejorarMapa(dlg) {
        const right = dlg.querySelector(`.map-right`);
        if (!right || dlg.querySelector(`.lv-buscar`)) return;
        right.querySelector(`:scope > .maplist`)?.classList.add(`lv-destinos`);
        const box = ui.el(`div`, ``, `lv-buscar`);
        const input = ui.el(`input`);
        ((input.type = `search`), (input.placeholder = `Busca un lugar, una calle o un recuerdo`), input.setAttribute(`aria-label`, `Buscar en el mapa`));
        box.append(input);
        const layout = dlg.querySelector(`.map-layout`);
        layout ? layout.before(box) : right.prepend(box);
        // Tus recuerdos
        const mios = api?.memorials?.mine?.() ?? [];
        let misBtns = [];
        if (mios.length) {
          const h = ui.el(`h3`, `Tus recuerdos`);
          const grid = ui.el(`div`, ``, `lv-mios maplist`);
          misBtns = mios.slice(0, 12).map((m) => {
            const b = ui.button(m.name, () => (ui.close(), api.memorials.focus(m.id), setTimeout(() => ui.card?.(m, !0), 700)), `leaf`, `line`);
            const sp = b.querySelector(`span`);
            sp && sp.append(ui.el(`small`, E.razas?.texto(m) ?? m.species));
            return (grid.append(b), b);
          });
          right.prepend(h, grid);
        }
        // Lo que otros plugins aportan al buscador (calles, casas…): solo sale al buscar
        const extra = ui.el(`div`, ``, `maplist lv-extra`);
        for (const { label, note, run, siempre } of (E._buscables ?? []).flatMap((f) => f() ?? [])) {
          const b = ui.button(label, () => (ui.close(), run()), `pin`, `line`);
          note && b.querySelector(`span`)?.append(ui.el(`small`, note));
          siempre || ((b.dataset.soloBuscar = `1`), b.classList.add(`lv-oculto-buscar`));
          extra.append(b);
        }
        extra.children.length && right.append(ui.el(`h3`, `Calles y casas`, `lv-extra-t`), extra);
        const sin = ui.el(`p`, `No hay ningún lugar con ese nombre.`, `lv-sin`);
        sin.hidden = !0;
        right.append(sin);
        input.oninput = () => {
          const q = input.value
            .trim()
            .toLowerCase()
            .normalize(`NFD`)
            .replace(/[\u0300-\u036f]/g, ``);
          let n = 0;
          for (const b of right.querySelectorAll(`.maplist button`)) {
            const t = (b.textContent + ` ` + E.es(b)).toLowerCase().normalize(`NFD`).replace(/[\u0300-\u036f]/g, ``);
            const ok = q ? t.includes(q) : !b.dataset.soloBuscar;
            (b.classList.toggle(`lv-oculto-buscar`, !ok), ok && n++);
          }
          for (const d of right.querySelectorAll(`details`)) q ? (d.dataset.lvWas ??= d.open ? `1` : `0`, (d.open = !0)) : d.dataset.lvWas != null && ((d.open = d.dataset.lvWas === `1`), delete d.dataset.lvWas);
          for (const el of right.querySelectorAll(`h3, .maplist, p.muted, .south-map > .map`)) {
            const list = el.matches(`.maplist`) ? el : el.nextElementSibling?.matches?.(`.maplist`) ? el.nextElementSibling : null;
            el.classList.toggle(`lv-oculto-buscar`, (!!q || el.matches(`.lv-extra, .lv-extra-t`)) && (!list || !list.querySelector(`button:not(.lv-oculto-buscar)`)));
          }
          for (const d of right.querySelectorAll(`details`)) d.classList.toggle(`lv-oculto-buscar`, !!q && !d.querySelector(`.maplist button:not(.lv-oculto-buscar)`));
          // al buscar, el dibujo del mapa se aparta para que los resultados queden a la vista
          for (const el of dlg.querySelectorAll(`.map, .map-switch, .credit-map, .maplist + p.muted, p.muted`)) right.contains(el) && el.matches(`.maplist, .lv-sin`) || el.classList.toggle(`lv-oculto-buscar`, !!q);
          sin.hidden = !q || n > 0;
          E.bus.emit(`mapa:buscar`, { texto: input.value, antes: sin, vacio: n === 0 }); // recuerdos de otras familias
        };
        input.oninput();
        void misBtns;
      }

      // Cada vez que se abre una ventana, se mira qué es.
      const dlg = document.querySelector(`dialog`);
      if (dlg)
        new MutationObserver(() => {
          ordenarAjustes(dlg);
          mejorarMapa(dlg);
        }).observe(dlg, { childList: !0, subtree: !0 });

      // ---------- Rótulo en la Estación Espacial ----------
      let antes = null;
      E.bus.on(`frame`, () => {
        const loc = document.querySelector(`.brand .location`);
        if (!loc) return;
        const iss = E.iss?.on && E.player()?.deck;
        if (iss && loc.textContent !== `Estación Espacial Internacional`) ((antes = loc.textContent), (loc.textContent = `Estación Espacial Internacional`));
        else if (!iss && antes != null && loc.textContent === `Estación Espacial Internacional`) ((loc.textContent = antes), (antes = null));
      });
    },
  });
})();
