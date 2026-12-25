// Plugin: girar la lápida
// ------------------------------------------------------------------------------
// Una barra pequeña con dos flechas para decidir hacia dónde mira la piedra:
//  * Mientras se elige el sitio («Lápida»): gira la silueta; la flecha del suelo marca su frente.
//  * Con la lápida ya puesta: desde su ficha («Girar») o nada más crearla al aire libre.
// Un toque son 15 grados; si se deja pulsado, gira seguido. Con teclado, R y Mayús+R.
// En el taller, pestaña «Forma», lo mismo con una barra deslizante.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `girar-lapida`,
    setup(E, ui = E.ui) {
      const api = E.api,
        M = api?.memorials;
      if (!api?.stoneTurn || !M?.turn || !ui?.button) return;
      const PASO = Math.PI / 12;
      let sostenida = 0, // flecha que se mantiene pulsada: -1, 0 o 1
        desde = 0,
        puesta = null, // id de la que se está girando; null si se está eligiendo sitio
        reloj = 0,
        avisar = 0;
      const caja = ui.el(`div`, ``, `lv-girar`);
      ((caja.hidden = !0), caja.setAttribute(`role`, `group`), caja.setAttribute(`aria-label`, `Girar la lápida`));
      const yaw = () => M.spots().find((s) => s.id === puesta)?.yaw;
      function gira(d) {
        if (!puesta) return api.stoneTurn(d);
        const y = yaw();
        if (y === void 0) return cierra();
        M.turn(puesta, y + d);
        descansa();
      }
      // La nube y las copias se avisan una vez, al parar de girar
      function descansa() {
        const id = puesta;
        (clearTimeout(avisar), (avisar = setTimeout(() => E.bus.emit(`recuerdo:girado`, { id }), 700)));
        reloj && espera();
      }
      const espera = () => (clearTimeout(reloj), (reloj = setTimeout(cierra, 14e3)));
      function flecha(nombre, signo, dibujo) {
        const b = ui.el(`button`, ``, `lv-gira`);
        ((b.type = `button`), b.setAttribute(`aria-label`, nombre), (b.title = nombre));
        b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${dibujo}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        const para = () => (sostenida = 0);
        b.addEventListener(`pointerdown`, (e) => {
          (e.preventDefault(), b.setPointerCapture?.(e.pointerId), gira(signo * PASO), (sostenida = signo), (desde = performance.now()));
        });
        for (const k of [`pointerup`, `pointercancel`, `lostpointercapture`]) b.addEventListener(k, para);
        b.addEventListener(`click`, (e) => e.detail === 0 && gira(signo * PASO)); // teclado y lector de pantalla
        b.addEventListener(`contextmenu`, (e) => e.preventDefault());
        return b;
      }
      const texto = ui.el(`span`, `Girar`),
        haciaMi = ui.button(`Hacia mí`, () => {
          const s = M.spots().find((s) => s.id === puesta),
            p = E.player();
          s && p && (M.turn(puesta, Math.atan2(p.x - s.x, p.z - s.z)), descansa());
        }, void 0, `line`),
        listo = ui.button(`Listo`, () => cierra(), void 0, `primary`);
      caja.append(flecha(`Girar a la izquierda`, -1, `M4 5v5h5M4.6 10A8 8 0 1 1 5 16`), texto, flecha(`Girar a la derecha`, 1, `M20 5v5h-5M19.4 10A8 8 0 1 0 19 16`), haciaMi, listo);
      ui.app.append(caja);
      function cierra() {
        (clearTimeout(reloj), (reloj = 0), (puesta = null), (caja.hidden = !0));
      }
      E.girar = (id, rato = !1) => {
        if (!M.get(id) || M.get(id).ajeno) return;
        ((puesta = id), (haciaMi.hidden = listo.hidden = !1), (caja.hidden = !1));
        (clearTimeout(reloj), (reloj = 0), rato && espera());
      };
      let acc = 0;
      E.bus.on(`frame`, ({ dt = 0.016, player: p }) => {
        sostenida && !caja.hidden && performance.now() - desde > 350 && gira(sostenida * dt * 1.5);
        if ((acc += dt) < 0.15) return;
        acc = 0;
        if (api.placingStone()) {
          caja.hidden && ((puesta = null), clearTimeout(reloj), (reloj = 0), (haciaMi.hidden = listo.hidden = !0), (caja.hidden = !1));
        } else if (!puesta) caja.hidden || (caja.hidden = !0);
        else {
          const s = M.spots().find((s) => s.id === puesta);
          (!s || !p || p.space !== `earth` || p.inside || Math.hypot(s.x - p.x, s.z - p.z) > 14) && cierra();
        }
      });
      window.addEventListener(
        `keydown`,
        (e) => {
          if (caja.hidden || e.code !== `KeyR` || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? ``) || document.querySelector(`dialog[open]`)) return;
          (e.preventDefault(), e.stopImmediatePropagation(), gira(e.shiftKey ? -PASO : PASO));
        },
        !0,
      );
      E.bus.on(`card`, ({ memorial: m, mine, content }) => {
        if (!mine || m.ajeno || (m.role ?? `owner`) !== `owner` || !M.spots().some((s) => s.id === m.id)) return;
        content.append(
          ui.button(`Girar la lápida`, () => {
            (ui.close(), M.focus(m.id), setTimeout(() => E.girar(m.id), 250));
          }, `undo`, `line`),
        );
      });
      const css = document.createElement(`style`);
      css.textContent = `.lv-girar{position:fixed;left:50%;bottom:calc(196px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:999px;background:rgba(16,42,36,.86);color:#fff;font-weight:600;pointer-events:auto;box-shadow:0 6px 20px rgba(0,0,0,.25);max-width:calc(100vw - 20px)}
.lv-girar[hidden]{display:none}.lv-girar button{min-height:44px;margin:0;width:auto;white-space:nowrap}
.lv-gira{width:48px!important;height:44px;border-radius:999px;border:0;background:rgba(255,255,255,.16);color:#fff;display:grid;place-items:center;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.lv-gira:active{background:rgba(255,255,255,.34)}.lv-gira svg{width:24px;height:24px}.lv-girar button[hidden]{display:none}
.lv-girar .line,.lv-girar .line *{color:#163a33}.lv-girar .line{background:#f6f1e4}.lv-girar .primary{background:#3a8573;color:#fff}
.lv-girar .line,.lv-girar .primary{padding:0 14px;border-radius:999px;font-size:.92rem}
@media (max-height:480px){.lv-girar{bottom:calc(14px + env(safe-area-inset-bottom))}}
body.cine .lv-girar,body.taller-open .lv-girar{display:none}`;
      document.head.append(css);
    },
  });
})();
