// Evergrove · ficha ligera de un recuerdo
// ------------------------------------------------------------------------------
// Un enlace …/#ficha=<id> enseña al momento la ficha de un recuerdo público (retrato,
// nombre, fechas, epitafio, lo que le encantaba y su historia), sin esperar a que se
// dibuje el mundo 3D, que sigue cargando detrás. «Visitar su rincón» lleva a él.
// Funciona con la nube activada; sin ella explica que la ficha no está disponible.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove,
    R = E?.recuerdos;
  const id = /(?:^#|&)ficha=([^&]+)/.exec(globalThis.location?.hash ?? ``)?.[1];
  if (!R || !id || typeof document === `undefined`) return;
  const key = decodeURIComponent(id).slice(0, 80);
  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    (text && (e.textContent = text), cls && (e.className = cls));
    return e;
  };
  const wrap = el(`div`, ``, `lv-ficha`),
    card = el(`div`, ``, `card`);
  wrap.style.zIndex = `10000`;
  wrap.setAttribute(`role`, `dialog`);
  wrap.setAttribute(`aria-label`, `Ficha del recuerdo`);
  card.append(el(`p`, `Abriendo su recuerdo…`));
  wrap.append(card);
  const mount = () => document.body.append(wrap);
  document.body ? mount() : document.addEventListener(`DOMContentLoaded`, mount, { once: !0 });
  const entrar = () => {
    wrap.remove();
    history.replaceState(null, ``, `#recuerdo=` + encodeURIComponent(key));
    dispatchEvent(new HashChangeEvent(`hashchange`));
  };
  const fin = (text) => (card.replaceChildren(el(`p`, text)), card.append(Object.assign(el(`button`, `Entrar en Evergrove`), { onclick: () => wrap.remove() })));
  if (!R.nubeDisponible()) return fin(`Esta ficha todavía no se puede ver desde otro dispositivo.`);
  R.rpcPublico(`eg_mem_public`, { p_id: key }).then(
    (rows) => {
      const row = rows?.[0];
      if (!row) return fin(`Este recuerdo no es público o ya no existe.`);
      const d = row.data ?? {};
      card.replaceChildren();
      if (d.thumb) {
        const img = el(`img`, ``, `retrato`);
        ((img.src = d.thumb), (img.alt = `Retrato de ${d.name}`), card.append(img));
      }
      const years = [d.born?.slice(0, 4), d.died?.slice(0, 4)].filter(Boolean).join(` – `);
      card.append(el(`h1`, d.name ?? ``), el(`p`, [E.razas?.texto(d) ?? d.species, d.nickname && `«${d.nickname}»`, years].filter(Boolean).join(` · `)));
      d.epitaph && card.append(el(`blockquote`, d.epitaph));
      d.likes && card.append(el(`p`, `Le encantaba: ` + d.likes));
      if (d.story) {
        const p = el(`p`, d.story.length > 600 ? d.story.slice(0, 600) + `…` : d.story);
        ((p.style.whiteSpace = `pre-wrap`), (p.style.textAlign = `left`), card.append(p));
      }
      const b = el(`button`, `Visitar su rincón`);
      ((b.onclick = entrar), card.append(b));
      document.title = `${d.name} · Evergrove`;
    },
    () => fin(`No se ha podido abrir ahora. Comprueba la conexión.`),
  );
})();
