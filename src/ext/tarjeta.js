// Evergrove · tarjeta de abajo
// ------------------------------------------------------------------------------
// Una tarjeta pequeña al pie de la pantalla, para la visita guiada y para los avisos que
// piden algo («Ir a verle»). Solo hay una a la vez; las demás esperan su turno. No tapa el
// paisaje ni se pone encima de una ventana abierta, y siempre se puede cerrar.
//   E.tarjeta.abrir({ titulo, texto, botones: [[texto, fn, `primary`?]], paso: [i, n], sola })
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E || typeof document === `undefined`) return;
  const css = document.createElement(`style`);
  css.textContent = `
.lv-tarjeta{position:fixed;z-index:30;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(440px,calc(100vw - 24px));box-sizing:border-box;padding:16px 18px 14px;border-radius:22px;background:#fbf6e8;color:#1d3b33;box-shadow:0 14px 44px rgba(10,30,25,.34);animation:lvt .35s ease}
.lv-tarjeta h2{margin:0 34px 4px 0;font-size:1.16rem;line-height:1.25}
.lv-tarjeta p{margin:0 0 12px;font-size:.96rem;line-height:1.45}
.lv-tarjeta .botones{display:flex;flex-wrap:wrap;gap:8px}
.lv-tarjeta .botones button{flex:1 1 auto;width:auto;min-height:46px;margin:0}
.lv-tarjeta .botones button.line{border:1px solid rgba(29,59,51,.22);border-radius:12px;background:#fffdf6;justify-content:center;text-align:center}
.lv-tarjeta .cerrar{position:absolute;top:8px;right:8px;width:40px;height:40px;min-height:0;padding:0;border:0;border-radius:50%;background:none;color:inherit;font-size:22px;line-height:1;cursor:pointer}
.lv-tarjeta .cerrar:hover{background:rgba(29,59,51,.08)}
.lv-tarjeta .pasos{display:flex;gap:5px;margin:0 40px 10px 0}
.lv-tarjeta .pasos i{flex:1;height:4px;border-radius:2px;background:rgba(29,59,51,.16)}
.lv-tarjeta .pasos i.on{background:#2f6b5f}
body.lv-con-tarjeta .stick,body.lv-con-tarjeta .action,body.lv-con-tarjeta footer{visibility:hidden!important;pointer-events:none!important}
body.lv-visita .rail,body.lv-visita .rail *,body.lv-visita header nav,body.lv-visita .inscription{visibility:hidden!important;pointer-events:none!important}
body.lv-con-tarjeta dialog[open]~.lv-tarjeta{display:none}
@media (max-height:520px){.lv-tarjeta{bottom:8px;padding:12px 14px}.lv-tarjeta p{margin-bottom:8px;font-size:.9rem}}
@keyframes lvt{from{opacity:0;transform:translate(-50%,14px)}}
@media (prefers-reduced-motion:reduce){.lv-tarjeta{animation:none}}`;
  document.head?.append(css);
  const cola = [];
  let actual = null,
    caja = null;
  const libre = () => !document.querySelector(`dialog[open]`);
  function quitar() {
    (caja?.remove(), (caja = actual = null));
    document.body.classList.remove(`lv-con-tarjeta`, `lv-visita`);
  }
  function pintar(t) {
    caja?.remove();
    actual = t;
    const ui = E.ui,
      botones = ui.el(`div`, ``, `botones`),
      x = ui.el(`button`, `×`, `cerrar`),
      h = ui.el(`h2`, t.titulo);
    caja = ui.el(`section`, ``, `lv-tarjeta`);
    caja.setAttribute(`role`, `dialog`);
    caja.setAttribute(`aria-label`, t.titulo);
    ((x.type = `button`), x.setAttribute(`aria-label`, `Cerrar`));
    x.onclick = () => (cerrar(), t.alCerrar?.());
    if (t.paso) {
      const p = ui.el(`div`, ``, `pasos`);
      for (let i = 0; i < t.paso[1]; i++) p.append(ui.el(`i`, ``, i <= t.paso[0] ? `on` : ``));
      caja.append(p);
    }
    for (const [texto, fn, cls] of t.botones ?? []) botones.append(ui.button(texto, () => (t.sola || cerrar(), fn?.()), undefined, cls ?? `line`));
    caja.append(x, h, ui.el(`p`, t.texto), botones);
    document.body.append(caja);
    document.body.classList.add(`lv-con-tarjeta`);
    document.body.classList.toggle(`lv-visita`, !!t.sola);
  }
  function cerrar() {
    quitar();
    setTimeout(turno, 700);
  }
  function turno() {
    if (actual || !cola.length || !E.ui) return;
    libre() ? pintar(cola.shift()) : setTimeout(turno, 1500);
  }
  E.tarjeta = {
    // «sola»: la visita guiada. Pasa delante de las demás y se cambia sin cerrarse
    abrir(t) {
      t.sola ? (actual && !actual.sola && cola.unshift(actual), pintar(t)) : (cola.push(t), turno());
    },
    cerrar,
    get abierta() {
      return !!actual;
    },
  };
  // si se abre una ventana, la tarjeta se aparta y vuelve al cerrarla
  setInterval(() => caja && (caja.hidden = !libre(), (caja.style.display = libre() ? `` : `none`), document.body.classList.toggle(`lv-con-tarjeta`, libre())), 300);
})();
