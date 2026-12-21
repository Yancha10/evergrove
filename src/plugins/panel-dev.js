// Plugin: panel de desarrollo
// ------------------------------------------------------------------------------
// Solo aparece si abres la página con ?dev al final de la dirección (o si guardas
// «evergrove:dev» = true en el navegador). Muestra fotogramas por segundo, calidad,
// posición, hora y estación, el estado de la conexión y los plugins cargados.
// F3 lo oculta y lo vuelve a mostrar. Los jugadores normales no lo ven nunca.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `panel-dev`,
    setup(E, ui = E.ui) {
      let on = /[?&]dev\b/.test(globalThis.location?.search ?? ``) || E.storage.get(`dev`, !1) === !0;
      if (!on || !ui?.el || !globalThis.document) return;
      const box = ui.el(`pre`, ``, `lv-dev`);
      const css = document.createElement(`style`);
      css.textContent = `.lv-dev{position:absolute;z-index:9;top:calc(8px + var(--inset-top,0px));left:50%;transform:translateX(-50%);margin:0;padding:6px 10px;border-radius:10px;background:rgba(10,24,20,.72);color:#e9f3ea;font:11px/1.35 ui-monospace,Menlo,monospace;pointer-events:none;white-space:pre}body.cine .lv-dev{display:none}`;
      document.head.append(css);
      ui.app.append(box);
      addEventListener(`keydown`, (e) => e.code === `F3` && ((box.hidden = !box.hidden), e.preventDefault()));
      let acc = 0,
        frames = 0,
        worst = 0;
      const seasons = [`primavera`, `verano`, `otoño`, `invierno`];
      E.bus.on(`frame`, ({ dt, env, player: p }) => {
        frames++;
        worst = Math.max(worst, dt);
        if ((acc += dt) < 0.5 || box.hidden) return;
        const fps = frames / acc,
          q = E.api?.lv?.quality?.(),
          w = env?.weights ?? [],
          s = seasons[w.indexOf(Math.max(...w))] ?? `?`,
          net = E.net ? `${E.net.provider}${E.net.available ? (E.net.online ? ` · en línea` : ` · sin conexión`) : ``}` : `—`;
        box.textContent = [
          `${fps.toFixed(0)} fps · peor ${(worst * 1000).toFixed(0)} ms · calidad ${[`baja`, `media`, `alta`][q] ?? `?`}`,
          `${p.space}${p.inside ? ` · ` + (p.interior ?? `dentro`) : ``} · x ${p.x.toFixed(1)} z ${p.z.toFixed(1)} y ${p.y.toFixed(1)}`,
          `hora ${(env?.hour ?? 0).toFixed(1)} · ${s} · luz ${(env?.light ?? 0).toFixed(2)} · nieve ${(env?.snow ?? 0).toFixed(2)} · tiempo ${env?.weather ?? `?`}`,
          `red ${net} · paseantes ${E.chat?.peers?.size ?? 0}`,
          `plugins ${E.plugins.filter((x) => x.started).map((x) => x.id).join(`, `)}`,
        ].join(`\n`);
        ((acc = 0), (frames = 0), (worst = 0));
      });
    },
  });
})();
