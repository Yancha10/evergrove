// Plugin: que un recuerdo no se pierda
// ------------------------------------------------------------------------------
//  * Llave de recuperación: 16 letras que devuelven los recuerdos de la nube en otro móvil o
//    si se borran los datos del navegador (no hay cuentas, así que sin llave no hay vuelta).
//  * Copia: un archivo con los recuerdos, sus palabras, fotos y sonidos. Se abre como una
//    página en cualquier navegador y también sirve para volver a ponerlos aquí.
//  * Enseña a quien cuida un recuerdo por qué se le ha devuelto o retirado.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `seguridad`,
    setup(E, ui = E.ui) {
      const R = E.recuerdos,
        M = E.api?.memorials;
      if (!R || !M?.add || !ui?.show) return;
      const nube = () => !!E.nube?.activa?.();
      const mios = () => (M.mine?.() ?? []).filter((m) => (m.role ?? `owner`) === `owner` || m.role === `family`);

      // ---------- Llave ----------
      function pedirLlave() {
        const box = ui.show(`Tu llave de recuperación`);
        box.append(
          ui.el(`p`, `Aquí no hay cuentas ni contraseñas. Si cambias de móvil o se borran los datos del navegador, esta llave es la única forma de recuperar tus recuerdos de la nube.`),
          ui.el(`p`, `Quien la tenga puede quedarse con ellos: guárdala como una contraseña. Si creas una nueva, la anterior deja de valer.`, `muted`),
        );
        const row = ui.el(`div`, ``, `row`);
        row.append(
          ui.button(`Crear mi llave`, async () => {
            try {
              const k = await R.rpc(`eg_llave_crear`);
              E.storage.set(`llave:hecha`, !0);
              const p = ui.el(`p`, k);
              p.style.cssText = `font:700 1.25rem/1.6 ui-monospace,monospace;text-align:center;letter-spacing:.05em;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all`;
              const r2 = ui.el(`div`, ``, `row`);
              r2.append(
                ui.button(`Copiar`, async () => ui.notify((await R.copy(k)) ? `Llave copiada. Pégala donde guardes tus contraseñas.` : `No se ha podido copiar. Apúntala.`), `leaf`, `primary`),
                ui.button(`Ya la he guardado`, () => ui.close(), `leaf`, `line`),
              );
              box.replaceChildren(ui.el(`p`, `Guárdala ahora: no se vuelve a enseñar.`), p, r2);
            } catch (e) {
              ui.notify(/despacio/.test(e.message) ? `Hoy ya has creado varias llaves. Prueba mañana.` : `No se ha podido crear la llave ahora.`);
            }
          }, `leaf`, `primary`),
          ui.button(`Ahora no`, () => ui.close(), `undo`, `line`),
        );
        box.append(row);
      }
      function usarLlave() {
        const box = ui.show(`Recuperar mis recuerdos`);
        const i = ui.el(`input`);
        ((i.placeholder = `XXXX-XXXX-XXXX-XXXX`), (i.maxLength = 24), (i.autocapitalize = `characters`), (i.autocomplete = `off`), (i.spellcheck = !1), i.setAttribute(`aria-label`, `Llave de recuperación`));
        box.append(
          ui.el(`p`, `Escribe la llave que guardaste. Tus recuerdos pasan a este dispositivo y dejan de poder cambiarse desde el anterior.`),
          i,
          ui.button(`Recuperar`, async () => {
            try {
              const n = await R.rpc(`eg_llave_usar`, { p_llave: i.value });
              if (n < 0) return ui.notify(`Esa llave no vale. Revísala; si lo has intentado muchas veces, espera a mañana.`);
              E.storage.set(`llave:hecha`, !0);
              await E.nube.recargar?.();
              (ui.close(), ui.notify(n ? `Has recuperado ${n === 1 ? `un recuerdo` : n + ` recuerdos`}.` : `Tus recuerdos ya están en este dispositivo.`));
            } catch {
              ui.notify(`No se ha podido conectar ahora.`);
            }
          }, `leaf`, `primary`),
        );
      }
      // Se propone una vez, cuando ya hay algo guardado en la nube
      E.bus.on(`nube:guardado`, () => {
        if (E.storage.get(`llave:hecha`, !1) || E.storage.get(`llave:avisada`, !1)) return;
        E.storage.set(`llave:avisada`, !0);
        setTimeout(() => ui.notify(`Guardado. Crea tu llave de recuperación en «A tu ritmo» para no perderlo si cambias de móvil.`), 7000); // deja leer antes el aviso de guardado
      });

      // ---------- Copia ----------
      const esc = (t) => String(t ?? ``).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
      const foto = (u) => (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u ?? ``) ? u : null);
      function descargar() {
        const lista = mios();
        if (!lista.length) return ui.notify(`Todavía no tienes recuerdos que descargar.`);
        const sitios = M.spots();
        const datos = lista.map((m) => {
          const s = sitios.find((x) => x.id === m.id) ?? {};
          return { m, x: s.x, z: s.z, yaw: s.yaw };
        });
        const cuerpo = lista
          .map((m) => {
            const f = [...new Set([m.image, ...(m.photos ?? [])])].map(foto).filter(Boolean);
            const v = (m.moments ?? []).map((x) => `<li>${esc(R.fecha(x.date) || ``)} ${esc(x.text)}${foto(x.photo) ? `<br><img src="${x.photo}" alt="">` : ``}</li>`).join(``);
            return `<article><h2>${esc(m.name)}</h2><p>${esc([E.razas?.texto(m) ?? m.species, R.fecha(m.born), R.fecha(m.died)].filter(Boolean).join(` · `))}</p>${m.epitaph ? `<blockquote>${esc(m.epitaph)}</blockquote>` : ``}<p class="h">${esc(m.story)}</p>${f.map((u) => `<img src="${u}" alt="">`).join(``)}${v ? `<ul>${v}</ul>` : ``}</article>`;
          })
          .join(``);
        const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Mis recuerdos de Evergrove</title><style>body{font:18px/1.6 Georgia,serif;max-width:640px;margin:0 auto;padding:24px;background:#f6f1e6;color:#2f2a26}article{border-top:1px solid #cfc5b4;padding:20px 0}img{max-width:100%;border-radius:12px;margin:6px 0}.h{white-space:pre-wrap}</style><h1>Mis recuerdos de Evergrove</h1>${cuerpo}<script type="application/json" id="evergrove">${JSON.stringify({ v: 1, datos }).replace(/</g, `\\u003c`)}</script></html>`;
        const url = URL.createObjectURL(new Blob([html], { type: `text/html` }));
        (R.download(`Mis recuerdos de Evergrove.html`, url), setTimeout(() => URL.revokeObjectURL(url), 6e4));
        ui.notify(`Copia descargada. Ábrela con cualquier navegador para ver tus recuerdos.`);
      }
      // Una copia puede venir de cualquiera: solo se admiten campos y formatos conocidos.
      const texto = (v, n) => (typeof v === `string` ? v.slice(0, n) : void 0);
      function limpio(m) {
        const o = {};
        for (const [k, v] of Object.entries(m ?? {})) {
          if (!/^[a-zA-Z]{1,24}$/.test(k) || [`id`, `role`, `image`, `photos`, `sound`, `moments`, `thumb`].includes(k)) continue;
          if (typeof v === `string`) o[k] = v.slice(0, k === `story` ? 2e4 : k === `name` ? 60 : 1e3);
          else if (typeof v === `number` || typeof v === `boolean`) o[k] = v;
          else if (v && typeof v === `object` && JSON.stringify(v).length < 2e4) o[k] = v;
        }
        o.image = foto(m.image);
        o.photos = (Array.isArray(m.photos) ? m.photos : []).slice(0, 12).map(foto).filter(Boolean);
        o.moments = (Array.isArray(m.moments) ? m.moments : []).slice(0, 40).map((x) => ({ date: texto(x?.date, 10), text: texto(x?.text, 200), photo: foto(x?.photo) ?? void 0 }));
        /^data:audio\/[\w.+-]+(;[\w=.-]+)*;base64,[A-Za-z0-9+/=]+$/.test(m.sound ?? ``) && (o.sound = m.sound);
        return o;
      }
      async function restaurar([file]) {
        try {
          if (file.size > 80e6) throw 0;
          const t = /<script type="application\/json" id="evergrove">([\s\S]*?)<\/script>/.exec(await file.text())?.[1];
          const { datos } = JSON.parse(t);
          let n = 0,
            ya = 0,
            tope = ``;
          for (const { m, x, z, yaw } of datos.slice(0, 50)) {
            if (typeof m?.name !== `string` || (![x, z].every(Number.isFinite) && !Number.isInteger(m.nicho))) continue;
            if (M.get(m.id) || mios().some((k) => k.name === m.name && k.born === m.born && k.died === m.died)) {
              ya++;
              continue;
            }
            if ((tope = R.cupo?.() ?? ``)) break;
            const { nicho, ...l } = limpio(m);
            const id = Number.isInteger(nicho) ? await E.panteon?.pon({ ...l, role: `owner` }, nicho) : M.add({ ...l, role: `owner` }, { x, z, yaw: Number.isFinite(yaw) ? yaw : 0 });
            id && (n++, E.bus.emit(`recuerdo:creado`, { id }));
          }
          ui.notify([n ? `Han vuelto ${n === 1 ? `un recuerdo` : n + ` recuerdos`} de tu copia.` : ya ? `Los recuerdos de esa copia ya están aquí.` : tope ? `` : `Esa copia no tiene recuerdos.`, tope].filter(Boolean).join(` `));
        } catch {
          ui.notify(`Ese archivo no es una copia de Evergrove.`);
        }
      }

      E.settings.add(() => {
        const out = [];
        if (nube()) out.push(ui.button(`Mi llave de recuperación`, pedirLlave, `leaf`, `line`), ui.button(`Tengo una llave`, usarLlave, `leaf`, `line`));
        out.push(ui.button(`Descargar una copia de mis recuerdos`, descargar, `leaf`, `line`), R.picker(`Recuperar de una copia`, `.html,text/html`, !1, restaurar));
        return out;
      });
    },
  });
})();
