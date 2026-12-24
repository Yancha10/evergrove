// Plugin: registro de cambios
// ------------------------------------------------------------------------------
// Un enlace discreto al final de Ajustes («Cambios · 24 dic») y la dirección …/#cambios. Los textos
// salen de CAMBIOS.md, que tools/build.mjs mete en la app. Están en español: no se traducen.
// Un punto junto al enlace indica que hay algo que aún no se ha leído en este dispositivo.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove,
    C = globalThis.__EVERGROVE_CAMBIOS__ ?? [];
  if (!E || !C.length) return;
  E.use({
    id: `cambios`,
    setup(E, ui = E.ui) {
      if (!ui?.show || !ui.el || typeof document === `undefined`) return;
      const MES = [`ene`, `feb`, `mar`, `abr`, `may`, `jun`, `jul`, `ago`, `sep`, `oct`, `nov`, `dic`],
        MESES = [`enero`, `febrero`, `marzo`, `abril`, `mayo`, `junio`, `julio`, `agosto`, `septiembre`, `octubre`, `noviembre`, `diciembre`],
        partes = (d) => d.split(`-`).map(Number),
        ultimo = C[0][0] + ` ` + (C[0][1][0]?.[0] ?? ``),
        K = `cambios-visto`;
      const visto = () => {
        try {
          return E.storage?.get?.(K) ?? null;
        } catch {
          return null;
        }
      };
      function ver() {
        const caja = ui.show(`Cambios`);
        if (!caja) return;
        const total = C.reduce((n, d) => n + d[1].length, 0),
          raiz = ui.el(`div`, ``, `lv-cam`),
          busca = ui.el(`input`);
        raiz.dataset.sinTraducir = `1`;
        ((busca.type = `search`), (busca.placeholder = `Buscar en ${total} cambios`), busca.setAttribute(`aria-label`, `Buscar en los cambios`));
        const lista = ui.el(`div`),
          nuevo = visto(),
          limpia = (s) => s.toLowerCase().normalize(`NFD`).replace(/\p{M}/gu, ``);
        const pinta = () => {
          const q = limpia(busca.value.trim()),
            out = [];
          for (const [dia, l] of C) {
            const [a, m, d] = partes(dia),
              hay = l.filter((x) => !q || limpia(x[1]).includes(q));
            if (!hay.length) continue;
            out.push(ui.el(`h3`, `${d} de ${MESES[m - 1]} de ${a}`));
            const ul = ui.el(`ul`);
            for (const [h, t] of hay) {
              const li = ui.el(`li`),
                k = t.indexOf(`: `),
                p = ui.el(`p`);
              nuevo && dia + ` ` + h > nuevo && li.classList.add(`nuevo`);
              k > 0 && k < 60 ? p.append(ui.el(`strong`, t.slice(0, k)), document.createTextNode(`. ` + t[k + 2].toUpperCase() + t.slice(k + 3))) : p.append(ui.el(`strong`, t));
              (li.append(ui.el(`time`, h), p), ul.append(li));
            }
            out.push(ul);
          }
          lista.replaceChildren(...(out.length ? out : [ui.el(`p`, `No hay ningún cambio con esa palabra.`)]));
        };
        ((busca.oninput = pinta), pinta(), raiz.append(busca, lista), caja.append(raiz));
        try {
          E.storage?.set?.(K, ultimo);
        } catch {}
      }
      E.settings.add(() => {
        const [, m, d] = partes(C[0][0]),
          b = ui.el(`button`, `Cambios · ${d} ${MES[m - 1]}`, `lv-cam-pie`);
        ((b.type = `button`), (b.dataset.sinTraducir = `1`), (b.onclick = ver));
        visto() !== ultimo && (b.classList.add(`hay`), b.setAttribute(`aria-label`, b.textContent + `, hay novedades`));
        // al final de todo, fuera de los apartados
        const abajo = () => {
          let c = b.parentElement;
          while (c?.parentElement && !c.matches(`dialog,[role=dialog],.sheet,.panel`) && !c.parentElement.matches(`dialog,[role=dialog],.sheet,.panel,body`)) c = c.parentElement;
          c && c.append(b);
        };
        (setTimeout(abajo, 0), setTimeout(abajo, 120));
        return [b];
      });
      const css = document.createElement(`style`);
      css.textContent = `
.lv-cam-pie{display:block;width:auto;min-height:44px;margin:18px auto 0;padding:8px 14px;border:0;background:none;box-shadow:none;color:inherit;opacity:.55;font:500 .84rem DM,system-ui,sans-serif;cursor:pointer}
.lv-cam-pie:hover,.lv-cam-pie:focus-visible{opacity:1;text-decoration:underline}
.lv-cam-pie.hay::after{content:"";display:inline-block;width:7px;height:7px;margin-left:7px;border-radius:50%;background:#d98324;vertical-align:middle}
.lv-cam input{width:100%;box-sizing:border-box}
.lv-cam h3{margin:24px 0 8px}
.lv-cam ul{list-style:none;margin:0;padding:0}
.lv-cam li{display:grid;grid-template-columns:3.4rem 1fr;gap:10px;padding:9px 0;border-top:1px solid rgba(21,60,51,.12)}
.lv-cam li p{margin:0;line-height:1.42;text-align:start}.lv-cam time{opacity:.65;font-size:.88rem;font-variant-numeric:tabular-nums;padding-top:.1em}
.lv-cam li.nuevo time{opacity:1;color:#a65a12;font-weight:700}`;
      document.head.append(css);
      const enlace = () => /(?:^#|&)cambios(?:&|$)/.test(globalThis.location?.hash ?? ``) && ver();
      (setTimeout(enlace, 1500), globalThis.addEventListener?.(`hashchange`, enlace));
      E.cambios = { ver };
    },
  });
})();
