// Plugin: el enlace propio de cada recuerdo
// ------------------------------------------------------------------------------
// En la ficha de un recuerdo: «Copiar su enlace», su código QR y una placa con QR
// para imprimir (para una maceta, un marco o el sitio donde descansa en casa).
// Al abrir un enlace …/#recuerdo=<id>, el paseo lleva a ese recuerdo y abre su ficha.
// Sin la nube activada, el enlace solo funciona en el dispositivo donde se creó; con
// la nube (plugin «nube-recuerdos») funciona en cualquiera si el recuerdo es público.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `recuerdo-enlace`,
    setup(E, ui = E.ui) {
      const R = E.recuerdos,
        api = E.api;
      if (!R || !ui?.button) return;
      const spotOf = (id) => api.memorials.spots?.().find((s) => s.id === id);

      E.bus.on(`card`, ({ memorial: m, content }) => {
        const box = ui.el(`section`, ``, `lv-rc`);
        box.append(ui.el(`h3`, `Compartir su recuerdo`));
        const link = R.nubeDisponible?.() ? R.base() + `#ficha=` + encodeURIComponent(m.id) : R.link(m, spotOf(m.id));
        const row = ui.el(`div`, ``, `row`);
        let qrShown = null;
        row.append(
          ui.button(`Copiar su enlace`, async () => ui.notify((await R.copy(link)) ? `Enlace copiado. Quien lo abra llegará a ${m.name}.` : link), `leaf`, `line`),
          ui.button(`Código QR`, () => {
            if (qrShown) return (qrShown.remove(), (qrShown = null));
            qrShown = R.qr(link, 6);
            qrShown && (qrShown.setAttribute(`aria-label`, `Código QR del recuerdo de ${m.name}`), box.append(qrShown));
          }, `camera`, `line`),
          ui.button(`Placa con QR para imprimir`, () => placa(m, link), `camera`, `line`),
        );
        box.append(row);
        if (m.ajeno) return void content.append(box); // ya es público
        box.append(
          ui.el(
            `p`,
            R.nubeDisponible?.()
              ? `Para que otros abran el enlace: activa «Guardar mis recuerdos en la nube» en Ajustes y pulsa «Hacerlo público» en su ficha. Funcionará cuando se revise.`
              : `Por ahora el enlace solo abre su recuerdo en este dispositivo. Con el guardado en la nube funcionará en cualquiera.`,
            `muted`,
          ),
        );
        content.append(box);
      });

      // Placa de 10 × 15 cm (1200 × 1800 px) con retrato, nombre, fechas y QR.
      function placa(m, link) {
        const c = document.createElement(`canvas`);
        ((c.width = 1200), (c.height = 1800));
        const g = c.getContext(`2d`);
        const grad = g.createLinearGradient(0, 0, 0, 1800);
        (grad.addColorStop(0, `#f8f1e2`), grad.addColorStop(1, `#e9dcc2`), (g.fillStyle = grad), g.fillRect(0, 0, 1200, 1800));
        ((g.strokeStyle = `#c9a24a`), (g.lineWidth = 8), g.strokeRect(46, 46, 1108, 1708));
        const draw = (img) => {
          if (img) {
            (g.save(), g.beginPath(), g.arc(600, 470, 300, 0, Math.PI * 2), g.clip());
            const d = Math.min(img.naturalWidth, img.naturalHeight);
            (g.drawImage(img, (img.naturalWidth - d) / 2, (img.naturalHeight - d) / 2, d, d, 300, 170, 600, 600), g.restore());
            ((g.lineWidth = 12), g.beginPath(), g.arc(600, 470, 300, 0, Math.PI * 2), g.stroke());
          }
          ((g.fillStyle = `#2f2a26`), (g.textAlign = `center`), (g.font = `600 104px Georgia, serif`), g.fillText(m.name, 600, 900, 1040));
          const years = [m.born?.slice(0, 4), m.died?.slice(0, 4)].filter(Boolean).join(` – `);
          ((g.font = `44px Georgia, serif`), (g.fillStyle = `#6b5d52`), g.fillText((E.razas?.texto(m) ?? m.species) + (years ? ` · ` + years : ``), 600, 975, 1040));
          m.epitaph && ((g.font = `italic 50px Georgia, serif`), (g.fillStyle = `#3a2f2a`), g.fillText(`«${m.epitaph}»`, 600, 1080, 1040));
          const q = R.qr(link, 10, 2);
          q && (g.drawImage(q, 600 - 230, 1160, 460, 460), (g.font = `34px Georgia, serif`), (g.fillStyle = `#6b5d52`), g.fillText(`Escanéalo para visitar su rincón en Evergrove`, 600, 1680, 1040));
          R.download(`Placa ${m.name}.png`, c.toDataURL(`image/png`));
          ui.notify(`Placa descargada. Se imprime bien en 10 × 15 cm.`);
        };
        if (!m.image) return draw(null);
        const img = new Image();
        ((img.onload = () => draw(img)), (img.onerror = () => draw(null)), (img.src = m.image));
      }

      // Llegar por un enlace …/#recuerdo=<id>
      async function abrirDesdeEnlace() {
        const id = /(?:^#|&)recuerdo=([^&]+)/.exec(globalThis.location?.hash ?? ``)?.[1];
        if (!id) return;
        const key = decodeURIComponent(id).slice(0, 80);
        let m = api.memorials.get(key);
        if (!m && E.nube?.traer) m = await E.nube.traer(key).catch(() => null);
        if (!m) return ui.notify(`Ese recuerdo no está en este dispositivo. Si es de otra persona, pídele que lo haga público.`);
        api.memorials.focus(m.id);
        setTimeout(() => ui.card?.(m, !0), 900);
      }
      setTimeout(abrirDesdeEnlace, 1500);
      globalThis.addEventListener?.(`hashchange`, abrirDesdeEnlace);
    },
  });
})();
