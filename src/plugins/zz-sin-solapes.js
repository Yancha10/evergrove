// Plugin: sin solapes
// ------------------------------------------------------------------------------
// En el móvil, lo que aparece y desaparece (el botón de acción, el rótulo de un recuerdo, los
// avisos, «Preparando el paisaje…» y el chat) busca un hueco libre en vez de caer encima de la
// palanca o de los botones. Si su sitio de siempre está libre, se queda ahí.
//  - Lo fijo manda: palanca, Mapa/Recuerdos/Ajustes, las dos columnas de botones y el minimapa.
//  - Orden de reparto: acción, chat, avisos y rótulo. El rótulo es lo único que se esconde si no
//    cabe (lo mismo se lee en su ficha).
//  - Con la tarjeta del chat o la ventana de amigos abierta, se apartan las columnas de botones.
// Solo recoloca: no cambia textos ni lo que hace cada botón. En ordenador no actúa.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `sin-solapes`,
    setup(E) {
      if (typeof matchMedia !== `function` || typeof document === `undefined`) return;
      const mq = matchMedia(`(max-width: 760px), (pointer: coarse)`),
        main = document.querySelector(`main`) ?? document.body,
        body = document.body;
      const css = document.createElement(`style`);
      css.textContent = `
body.lv-movil .inscription.lv-sobra{visibility:hidden!important}
body.lv-movil .lv-sin-hueco{visibility:hidden!important}
body.lv-movil.lv-panel .rail,body.lv-movil.lv-panel .action,body.lv-movil.lv-panel .inscription{visibility:hidden!important;pointer-events:none!important}
body.lv-movil.lv-panel .rail *{pointer-events:none!important}
body.lv-movil.lv-panel-amigos .stick{visibility:hidden!important}
html:is(.lv-mano-d,.lv-mano-i) body.lv-movil.lv-panel-amigos header nav{visibility:hidden!important}
@media (max-height:600px) and (max-width:400px){html:is(.lv-mano-d,.lv-mano-i) body.lv-movil header .brand{visibility:hidden}}
body.lv-movil.lv-chat-justo .rail,body.lv-movil.lv-chat-justo .rail *{visibility:hidden!important;pointer-events:none!important}
@media (min-height:521px){
html.lv-mano-d body.lv-movil.lv-minimapa .rail-left{right:calc(var(--lv-borde-right) + 102px)!important}
html.lv-mano-i body.lv-movil.lv-minimapa .rail-left{left:calc(var(--lv-borde-left) + 102px)!important}
}
body.lv-movil .lv-chat-card{max-height:calc(100dvh - 330px);min-height:150px;overflow-y:auto;overscroll-behavior:contain}
@media (max-height:520px){
body.lv-movil .lv-chat-card{max-height:calc(100dvh - 90px);min-height:0}
body.lv-movil .inscription p{display:none}
html:not(.lv-mano-d):not(.lv-mano-i) body.lv-movil .rail-left{flex-flow:row wrap;max-width:calc(100vw - 250px)}
}`;
      document.head.append(css);
      const AIRE = 6,
        BORDE = 8;
      // Márgenes seguros de la pantalla (muesca, barra de gestos), medidos de verdad
      const sonda = document.createElement(`div`);
      sonda.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)`;
      body.append(sonda);
      const visible = (e) => {
        if (!e?.isConnected || e.hidden) return null;
        const r = e.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return null;
        const s = getComputedStyle(e);
        return s.display === `none` || s.visibility === `hidden` ? null : r;
      };
      const PROPS = [`left`, `top`, `right`, `bottom`, `transform`, `width`, `max-width`];
      const soltar = (e) => {
        for (const p of PROPS) e.style.removeProperty(p);
        e.classList.remove(`lv-sin-hueco`);
      };
      const fijar = (e, x, y, w) => {
        for (const [p, v] of [[`left`, x + `px`], [`top`, y + `px`], [`right`, `auto`], [`bottom`, `auto`], [`transform`, `none`]]) e.style.setProperty(p, v, `important`);
        w && (e.style.setProperty(`width`, w + `px`, `important`), e.style.setProperty(`max-width`, w + `px`, `important`));
      };
      const choca = (x, y, w, h, obs) => obs.some((o) => x < o.right + AIRE && x + w > o.left - AIRE && y < o.bottom + AIRE && y + h > o.top - AIRE);
      const movidos = new Set();
      // Hueco libre más cercano al sitio de siempre; si a todo lo ancho no cabe, se estrecha un poco
      function colocar(e, obs, zona, puedeEsconderse) {
        soltar(e);
        const n = visible(e);
        if (!n) return null;
        const dentro = n.left >= zona.l - 1 && n.right <= zona.r + 1 && n.top >= zona.t - 1 && n.bottom <= zona.b + 1;
        if (dentro && !choca(n.left, n.top, n.width, n.height, obs)) return n;
        movidos.add(e);
        for (const k of [1, 0.82, 0.66, 0.54]) {
          const w = Math.min(Math.ceil(n.width * k), zona.r - zona.l);
          if (k < 1 && w < 120) break;
          fijar(e, zona.l, zona.t, w);
          const h = e.getBoundingClientRect().height;
          let mejor = null;
          const xs = new Set([n.left, zona.l, zona.r - w, (zona.l + zona.r - w) / 2]);
          for (const o of obs) (xs.add(o.right + AIRE), xs.add(o.left - AIRE - w));
          const ys = new Set([n.top, zona.t, zona.b - h]);
          for (const o of obs) (ys.add(o.bottom + AIRE), ys.add(o.top - AIRE - h));
          for (const x of xs)
            for (const y of ys) {
              if (x < zona.l || x + w > zona.r || y < zona.t || y + h > zona.b || choca(x, y, w, h, obs)) continue;
              const d = Math.abs(y - n.top) + Math.abs(x + w / 2 - n.left - n.width / 2) * 0.6;
              (!mejor || d < mejor.d) && (mejor = { x, y, d });
            }
          if (mejor) {
            fijar(e, Math.round(mejor.x), Math.round(mejor.y), w);
            return e.getBoundingClientRect();
          }
        }
        // Sin hueco: el rótulo se esconde; lo demás vuelve a su sitio
        soltar(e);
        if (puedeEsconderse) return (e.classList.add(`lv-sin-hueco`), null);
        return visible(e);
      }
      const avisoCarga = () => [...main.children].find((e) => e.tagName === `DIV` && !e.className && /paisaje/i.test(E.es(e)));
      const q = (s) => document.querySelector(s);
      let firma = ``;
      function repartir(forzar) {
        if (!mq.matches || body.classList.contains(`cine`)) {
          if (movidos.size || firma) (movidos.forEach(soltar), movidos.clear(), (firma = ``), q(`.inscription`)?.classList.remove(`lv-sin-hueco`), body.classList.remove(`lv-panel`, `lv-panel-amigos`, `lv-chat-justo`));
          return;
        }
        if (q(`dialog[open]`)) return;
        const amigos = visible(q(`.lv-am`)),
          tarjeta = visible(q(`.lv-chat-card`));
        (body.classList.toggle(`lv-panel`, !!(amigos || tarjeta)), body.classList.toggle(`lv-panel-amigos`, !!amigos));
        // En pantallas muy pequeñas, mientras se escribe en el chat también se apartan
        body.classList.toggle(`lv-chat-justo`, innerWidth < 350 && innerHeight < 620 && !!visible(q(`.lv-chat-form`)));
        const fijos = [q(`.stick`), q(`header .brand`), q(`header nav`), ...document.querySelectorAll(`.rail button, .rail canvas, .rail .adjust-flight, footer .links button`)].map(visible).filter(Boolean);
        const accion = q(`.hud .action`),
          rotulo = q(`.inscription`),
          aviso = [...main.children].find((e) => e.classList.contains(`notice`)),
          carga = avisoCarga(),
          chat = q(`.lv-chat`);
        // Delante de una lápida, su nombre ya está en la piedra y en el botón: el rótulo solo la taparía
        rotulo?.classList.toggle(`lv-sobra`, !!visible(accion) && !!rotulo.querySelector(`h2,h3,strong,b`)?.textContent && accion.textContent.includes(rotulo.querySelector(`h2,h3,strong,b`).textContent));
        const flot = [accion, chat, aviso, carga, rotulo].filter(Boolean);
        const f = [innerWidth, innerHeight, ...fijos.map((r) => `${r.left | 0},${r.top | 0},${r.width | 0},${r.height | 0}`), ...flot.map((e) => (e.hidden ? `-` : e.textContent.length + `:` + e.childElementCount + (e === chat ? e.scrollHeight : ``))), !!amigos, !!tarjeta].join(`|`);
        if (!forzar && f === firma) return;
        const m = getComputedStyle(sonda),
          zona = { l: BORDE + parseFloat(m.paddingLeft), t: BORDE + parseFloat(m.paddingTop), r: innerWidth - BORDE - parseFloat(m.paddingRight), b: innerHeight - BORDE - parseFloat(m.paddingBottom) };
        const obs = [...fijos];
        amigos && obs.push(amigos);
        for (const e of flot) {
          const r = colocar(e, obs, zona, e === rotulo);
          r && obs.push(r);
        }
        firma = f;
      }
      const seguro = () => {
        try {
          repartir();
        } catch (e) {
          console.warn(`[Evergrove] sin-solapes`, e);
        }
      };
      // Al cambiar algo de la pantalla se reparte antes de pintarla; el repaso lento recoge lo que se mueve solo
      let pedido = 0;
      const pedir = () => {
        pedido ||= requestAnimationFrame(() => ((pedido = 0), seguro()));
      };
      new MutationObserver(pedir).observe(main, { subtree: !0, childList: !0, characterData: !0, attributes: !0, attributeFilter: [`hidden`, `class`, `open`] });
      for (const ev of [`resize`, `orientationchange`]) addEventListener(ev, pedir);
      globalThis.visualViewport?.addEventListener(`resize`, pedir);
      setInterval(seguro, 700);
      pedir();
      E.sinSolapes = { repartir };
    },
  });
})();
