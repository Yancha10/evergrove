// Plugin: recuerdos en la nube
// ------------------------------------------------------------------------------
// Guarda de verdad: los recuerdos propios (con fotos, sonido, su vida y la forma que
// se les dio en el taller) se guardan en Supabase y vuelven en cualquier visita, con el
// mismo navegador. Además:
//   * Público con revisión: «Hacerlo público» lo deja pendiente hasta que alguien lo
//     revisa; mientras, solo lo ve quien lo cuida.
//   * Familia: un código de 7 días para que otra persona pueda cuidarlo también.
//   * Quién ha pasado: visitas de la semana (solo las ve quien lo cuida) y velas y
//     flores que dejan otros, que duran 7 días.
//   * Avisar de un problema en recuerdos ajenos; con avisos de tres conexiones se retira hasta revisar.
//   * «Borrar mis datos de la nube».
// Necesita la migración supabase/migrations/20261222000000_evergrove_recuerdos.sql y
// "recuerdos": { "nube": true } en evergrove.config.json. Sin eso no hace nada.
// Cada persona decide si lo activa (apagado por defecto).
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `nube-recuerdos`,
    setup(E, ui = E.ui) {
      const R = E.recuerdos,
        api = E.api;
      if (!R?.nubeDisponible?.() || !ui?.button || !api?.memorials?.add) return;
      let on = E.storage.get(`nube:on`, !1);
      const estado = new Map(), // id -> status en la nube
        notas = new Map(); // id -> mensaje de quien revisa
      const subidos = E.storage.get(`nube:subidos`, {}); // huella -> ruta
      const KIND = { vela: `una vela`, flor: `una flor`, estrella: `una estrella`, hueso: `un hueso`, pluma: `una pluma` };

      // ---------- Archivos ----------
      async function subir(id, dataUrl, ext) {
        if (!dataUrl?.startsWith?.(`data:`)) return dataUrl ?? null;
        const h = await R.huella(dataUrl);
        const path = `${id}/${h}.${ext}`;
        if (subidos[path]) return path; // cada recuerdo tiene su carpeta y sus permisos
        await R.subir(path, dataUrl);
        return ((subidos[path] = 1), E.storage.set(`nube:subidos`, subidos), path);
      }
      const bajar = (p, publico) => (p && !p.startsWith(`data:`) ? R.bajar(p, publico) : Promise.resolve(p ?? null));
      async function miniatura(src) {
        if (!src) return null;
        return new Promise((ok) => {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement(`canvas`);
            c.width = c.height = 160; // unos 7 KB: con 256 eran 18, y un piso del panteón lleva cuarenta
            const d = Math.min(img.naturalWidth, img.naturalHeight);
            c.getContext(`2d`).drawImage(img, (img.naturalWidth - d) / 2, (img.naturalHeight - d) / 2, d, d, 0, 0, 160, 160);
            ok(c.toDataURL(`image/jpeg`, 0.72));
          };
          img.onerror = () => ok(null);
          img.src = src;
        });
      }
      // De recuerdo local a datos de la nube (los archivos pasan a rutas)
      async function empaquetar(m) {
        const { photos = [], image, sound, moments = [], nicho, ...rest } = m; // el nicho lo sabe el servidor
        const ph = [];
        for (const p of photos.slice(0, 12)) ph.push(await subir(m.id, p, `jpg`));
        const mo = [];
        for (const x of moments.slice(0, 40)) mo.push({ ...x, photo: x.photo ? await subir(m.id, x.photo, `jpg`) : undefined });
        return {
          ...rest,
          image: image ? await subir(m.id, image, `jpg`) : null,
          photos: ph,
          sound: sound ? await subir(m.id, sound, /audio\/(\w+)/.exec(sound)?.[1] ?? `m4a`) : null,
          moments: mo,
          thumb: await miniatura(image),
          role: undefined,
        };
      }
      async function desempaquetar(d, publico = !1) {
        const photos = [];
        for (const p of d.photos ?? []) photos.push(await bajar(p, publico).catch(() => null));
        const moments = [];
        for (const x of d.moments ?? []) moments.push({ ...x, photo: x.photo ? await bajar(x.photo, publico).catch(() => null) : undefined });
        const { thumb, ...rest } = d;
        return {
          ...rest,
          image: d.image ? await bajar(d.image, publico).catch(() => thumb ?? null) : null,
          photos: photos.filter(Boolean),
          sound: d.sound ? await bajar(d.sound, publico).catch(() => null) : undefined,
          moments,
        };
      }

      // ---------- Guardar ----------
      const pendientes = new Set(),
        sinSitio = new Set(); // hoy no caben más en la nube: siguen en el dispositivo
      let avisado = !1;
      let timer = 0;
      function encolar(id) {
        if (!on || sinSitio.has(id)) return;
        (pendientes.add(id), clearTimeout(timer), (timer = setTimeout(vaciar, 2500)));
      }
      // Si ese sitio ya es de otra familia, se busca el hueco libre más cercano y se guarda ahí.
      async function guardar(id, publico, intento = 0) {
        try {
          return await guardarAqui(id, publico);
        } catch (e) {
          if (!/sitio_ocupado/.test(e.message) || intento > 2 || !api.memorials.move) throw e;
          const s = api.memorials.spots().find((x) => x.id === id),
            xs = [],
            zs = [];
          // si estaba en un cementerio, otra parcela libre del mismo; si no, unos pasos más allá
          const enCem = E.cementerios?.libres?.(s.x, s.z) ?? null,
            giros = [];
          for (const p of enCem ?? []) xs.length < 40 && (xs.push(p.x), zs.push(p.z), giros.push(p.yaw));
          for (let k = 0; !enCem && k < 400 && xs.length < 40; k++) {
            const a = k * 2.39996,
              d = 3.8 + Math.sqrt(k + intento * 40) * 1.9,
              x = s.x + Math.cos(a) * d,
              z = s.z + Math.sin(a) * d;
            api.memorials.free(x, z) && (xs.push(x), zs.push(z));
          }
          const libres = xs.length ? await R.rpc(`eg_mem_libres`, { p_id: id, p_x: xs, p_z: zs }) : [];
          const i = (libres ?? []).indexOf(!0);
          if (i < 0) throw e;
          (api.memorials.move(id, xs[i], zs[i], giros[i]), ui.notify(enCem ? `Esa parcela ya era de otra familia. Lo hemos puesto en otra del mismo cementerio.` : `Ese sitio ya era de otra familia. Lo hemos puesto unos pasos más allá.`));
          return guardar(id, publico, intento + 1);
        }
      }
      async function guardarAqui(id, publico) {
        const m = api.memorials.get(id),
          s = api.memorials.spots().find((x) => x.id === id);
        const P = Number.isInteger(m?.nicho); // solo tiene nicho en el panteón
        if (!m || (!s && !P) || (m.role && m.role !== `owner` && m.role !== `family`)) return null;
        const pub = publico ?? (estado.get(id) === `pendiente` || estado.get(id) === `publicado`);
        const enviar = async (p_data, p_public) => {
          if (!P) return (await R.rpc(`eg_mem_save`, { p_id: id, p_data, p_x: s.x, p_z: s.z, p_yaw: s.yaw, p_public }))?.[0];
          const r = (await R.rpc(`eg_mem_save_panteon`, { p_id: id, p_data, p_nicho: m.nicho, p_public }))?.[0],
            n = Number(r?.nicho),
            ahora = api.memorials.get(id);
          // si otra familia se adelantó, el servidor da el hueco libre más cercano
          if (r && Number.isInteger(n) && ahora && n !== ahora.nicho) (api.memorials.enPanteon(ahora, n), E.panteon?.cambia(ahora));
          return r;
        };
        // La carpeta de fotos solo admite archivos si el recuerdo ya existe: primero se crea vacío.
        if (!estado.has(id)) {
          const { photos, image, sound, moments, nicho, ...ligero } = m;
          const c = await enviar({ ...ligero, incompleto: !0 }, !1);
          c && estado.set(id, c.status);
        }
        const r = await enviar(await empaquetar(m), pub);
        r && (estado.set(id, r.status), E.bus.emit(`nube:guardado`, { id }));
        return r;
      }
      async function vaciar() {
        for (const id of [...pendientes]) {
          pendientes.delete(id);
          try {
            await guardar(id);
          } catch (e) {
            const t = R.topes?.[/tope_\w+/.exec(e.message)?.[0]];
            if (t) {
              sinSitio.add(id);
              avisado || ((avisado = !0), ui.notify(t));
            } else console.warn(`[nube]`, e);
          }
        }
      }
      // Cada cambio de un recuerdo propio se guarda solo, a los pocos segundos.
      const restyle = api.memorials.restyle.bind(api.memorials);
      api.memorials.restyle = (m) => (restyle(m), encolar(m.id));
      E.bus.on(`recuerdo:creado`, ({ id }) => encolar(id));
      E.bus.on(`recuerdo:girado`, ({ id }) => encolar(id));

      // ---------- Cargar ----------
      async function cargarMios() {
        const rows = (await R.rpc(`eg_mem_mine`)) ?? [];
        const nichos = new Map(rows.some((r) => r.x === null) ? ((await R.rpc(`eg_mis_nichos`)) ?? []).map((r) => [r.id, Number(r.nicho)]) : []);
        let n = 0;
        // Por qué se devolvió o retiró alguno (si el servidor aún no lo sabe decir, nada)
        R.rpc(`eg_mem_notas`).then((l) => {
          for (const x of l ?? []) notas.set(x.id, x.nota);
          l?.length && ui.notify(`Hay un mensaje de la revisión en la ficha de «${api.memorials.get(l[0].id)?.name ?? `tu recuerdo`}».`);
        }, () => {});
        for (const row of rows) {
          estado.set(row.id, row.status);
          if (api.memorials.get(row.id)?.ajeno) api.memorials.vecinos.drop(row.id); // es mío: se cambia por el completo
          const ya = api.memorials.get(row.id),
            nicho = nichos.get(row.id);
          if (ya) {
            Number.isInteger(nicho) && ya.nicho !== nicho && api.memorials.enPanteon(ya, nicho); // se cambió desde otro dispositivo
            continue;
          }
          if (row.x === null && !Number.isInteger(nicho)) continue;
          const m = await desempaquetar(row.data);
          if (Number.isInteger(nicho)) {
            api.memorials.enPanteon({ ...m, id: row.id, role: row.role === `owner` ? `owner` : `family`, incompleto: void 0 }, nicho) && n++;
            continue;
          }
          api.memorials.add({ ...m, id: row.id, role: row.role === `owner` ? `owner` : `family`, incompleto: void 0 }, { x: row.x, z: row.z, yaw: row.yaw }) && n++;
        }
        // Los que solo estaban en este dispositivo se suben ahora.
        for (const m of api.memorials.mine()) if (!estado.has(m.id)) encolar(m.id);
        E.regalos?.volver(); // ¿le han dejado algo mientras no estaba?
        n && ui.notify(n === 1 ? `Ha vuelto un recuerdo guardado en la nube.` : `Han vuelto ${n} recuerdos guardados en la nube.`);
      }
      // Recuerdo de otra persona por su enlace (si es público y está revisado)
      async function traer(id) {
        // Quien solo pasa a ver no necesita identidad: se lee como público
        const row = (on ? await R.rpc(`eg_mem_get`, { p_id: id }) : await R.rpcPublico(`eg_mem_public`, { p_id: id }))?.[0];
        if (!row) return null;
        estado.set(row.id, row.status ?? `publicado`);
        const m = await desempaquetar(row.data, !on);
        if (row.x === null) {
          const nicho = Number(await (on ? R.rpc : R.rpcPublico)(`eg_nicho_de`, { p_id: id }));
          if (!Number.isInteger(nicho)) return null;
          row.mine ? api.memorials.enPanteon({ ...m, id: row.id, role: `owner` }, nicho) : api.memorials.vecinos.add({ id: row.id, nicho }, m);
          return api.memorials.get(row.id) ?? null;
        }
        if (!row.mine && api.memorials.vecinos) {
          api.memorials.vecinos.drop(row.id);
          if (api.memorials.vecinos.add(row, m)) return api.memorials.get(row.id);
        }
        const nid = api.memorials.add({ ...m, id: row.id, role: row.mine ? `owner` : `visitor`, ajeno: !row.mine || void 0 }, { x: row.x, z: row.z, yaw: row.yaw });
        return nid ? api.memorials.get(nid) : null;
      }
      E.nube = { estado: (id) => estado.get(id), traer, guardar, activa: () => on, recargar: cargarMios, desempaquetar };

      // ---------- Visitas ----------
      const visitadoHoy = new Set();
      const visitas = new Map();
      let acc = 0;
      E.bus.on(`frame`, ({ dt, player: p }) => {
        acc += dt ?? 0.016;
        if (!on || acc < 2 || !p || p.space !== `earth` || p.inside) return;
        acc = 0;
        for (const s of api.memorials.spots()) {
          if (!(estado.has(s.id) || api.memorials.get(s.id)?.ajeno) || visitadoHoy.has(s.id) || Math.hypot(s.x - p.x, s.z - p.z) > 6) continue;
          visitadoHoy.add(s.id);
          R.rpc(`eg_mem_visit`, { p_id: s.id }).then((n) => visitas.set(s.id, n), () => {});
        }
      });

      // ---------- Ficha ----------
      const TXT = { privado: `Guardado en la nube · solo lo ves tú y tu familia`, pendiente: `Pendiente de revisión para ser público`, publicado: `Público · cualquiera puede encontrarlo en el mundo y visitarlo`, retirado: `Retirado: ahora solo lo ves tú y tu familia` };
      E.bus.on(`card`, ({ memorial: m, mine, content }) => {
        if (!on && !m.ajeno) return;
        const st = estado.get(m.id) ?? (m.ajeno ? `publicado` : void 0);
        const cuida = mine && (m.role === `owner` || m.role === `family`);
        const box = ui.el(`section`, ``, `lv-rc`);
        box.append(ui.el(`h3`, cuida ? `Guardado` : `Dejarle algo`));
        if (cuida) {
          box.append(ui.el(`p`, st ? TXT[st] : sinSitio.has(m.id) ? `Solo en este dispositivo. Mañana se intentará guardar en la nube.` : `Guardándose…`, `muted`));
          (st === `privado` || st === `retirado`) && notas.get(m.id) && box.append(ui.el(`p`, `Mensaje de la revisión: ` + notas.get(m.id)));
          visitas.get(m.id) > 1 && box.append(ui.el(`p`, `Esta semana han pasado ${visitas.get(m.id)} personas a visitarle.`));
          const row = ui.el(`div`, ``, `row`);
          if (st === `privado`)
            row.append(
              ui.button(`Hacerlo público`, async () => {
                try {
                  (await guardar(m.id, !0), notas.delete(m.id), ui.close(), ui.notify(`Enviado a revisión. Cuando se apruebe, lo verá todo el que pase por aquí, y su enlace funcionará.`));
                } catch {
                  ui.notify(`No se ha podido guardar ahora. Inténtalo en un rato.`);
                }
              }, `leaf`, `line`),
            );
          if (st === `pendiente` || st === `publicado`)
            row.append(ui.button(`Hacerlo privado`, async () => (await guardar(m.id, !1).catch(() => null), ui.close(), ui.notify(`Ahora solo lo ves tú y tu familia.`)), `undo`, `line`));
          if (m.role === `owner` && st)
            row.append(
              ui.button(`Invitar a la familia`, async () => {
                try {
                  const code = await R.rpc(`eg_mem_invite`, { p_id: m.id });
                  (box.append(ui.el(`p`, `Código para la familia: ${code}. Dura 7 días. Quien lo use podrá cuidar este recuerdo desde «A tu ritmo → Unirme a un recuerdo».`)), R.copy(code));
                } catch {
                  ui.notify(`No se ha podido crear el código ahora.`);
                }
              }, `leaf`, `line`),
            );
          box.append(row);
        } else if (st) {
          const row = ui.el(`div`, ``, `row`);
          // con sus dibujos delante de la piedra (src/plugins/regalos.js)
          if (E.regalos) row.append(E.regalos.botones(m));
          else for (const k of [`vela`, `flor`, `estrella`])
            row.append(
              ui.button(`Dejar ${KIND[k]}`, async () => {
                try {
                  (await R.rpc(`eg_mem_offer`, { p_id: m.id, p_kind: k }), ui.notify(`Has dejado ${KIND[k]} a ${m.name}.`));
                } catch (e) {
                  ui.notify(/despacio/.test(e.message) ? `Por hoy ya has dejado muchas. Vuelve mañana.` : `No se ha podido ahora.`);
                }
              }, `leaf`, `line`),
            );
          box.append(row);
          on || E.storage.get(`amigos:sesion`, null) || box.append(ui.el(`p`, `Al dejarle algo o enviar un aviso se crea una identidad anónima en este navegador. Puedes borrarla cuando quieras.`, `muted`));
          const rep = ui.el(`details`);
          const why = ui.el(`select`);
          for (const t of [`Contenido ofensivo`, `No es un recuerdo de una mascota`, `Datos personales de alguien`, `Spam o publicidad`, `Otro`]) why.add(new Option(t, t));
          rep.append(
            ui.el(`summary`, `Avisar de un problema`),
            why,
            ui.button(`Enviar aviso`, async () => {
              await R.rpc(`eg_mem_report`, { p_id: m.id, p_reason: why.value }).catch(() => null);
              (ui.close(), ui.notify(`Gracias. Lo revisaremos.`));
            }, undefined, `line`),
          );
          box.append(rep);
        }
        (on || E.storage.get(`amigos:sesion`, null)) &&
          R.rpc(`eg_mem_offerings`, { p_id: m.id }).then(
          (rows) => {
            const txt = (rows ?? []).filter((r) => r.n > 0).map((r) => `${r.n} ${r.kind === `flor` ? (r.n === 1 ? `flor` : `flores`) : r.kind + (r.n === 1 ? `` : `s`)}`);
            txt.length && box.append(ui.el(`p`, `Esta semana le han dejado ${txt.join(`, `)}.`));
          },
          () => {},
        );
        content.append(box);
      });

      // ---------- Ajustes ----------
      async function activar(v, sabe = !1) {
        // antes de guardar nada fuera del dispositivo, se cuenta en dos líneas y se acepta
        if (v && !sabe && !E.storage.get(`nube:acepta`, !1) && E.privacidad) return E.privacidad.pedir(() => (E.storage.set(`nube:acepta`, !0), activar(!0, !0)));
        on = v;
        E.storage.set(`nube:on`, v);
        if (!v) return ui.notify(`Ya no se guarda en la nube. Lo guardado sigue allí hasta que lo borres.`);
        try {
          (await R.sesion(), await cargarMios(), ui.notify(`Tus recuerdos se guardan en la nube. Vuelven cada vez que abras el paseo en este navegador.`));
        } catch (e) {
          // Si el servidor no deja entrar, el interruptor no se queda encendido sin guardar nada.
          if (/anonymous|signups|disabled/i.test(e.message)) ((on = !1), E.storage.set(`nube:on`, !1));
          ui.notify(/anonymous|signups|disabled/i.test(e.message) ? `La nube aún no está activada en el servidor.` : `No se ha podido conectar ahora.`);
        }
      }
      const borrarMio = () =>
        ui.button(`Borrar mis datos de la nube`, async () => {
          if (!confirm(`Se borrarán de la nube tus recuerdos, fotos, sonidos, velas, visitas y amigos, y tu identidad. No se puede deshacer. ¿Seguir?`)) return;
          try {
            (await R.borrarArchivos((await R.rpc(`eg_mem_my_files`)) ?? []), await R.rpc(`eg_forget_me`), E.storage.set(`amigos:sesion`, null), E.storage.set(`nube:on`, !1), E.storage.set(`nube:subidos`, {}), (on = !1), ui.notify(`Tus datos se han borrado de la nube.`));
          } catch {
            ui.notify(`No se ha podido borrar ahora. Inténtalo más tarde.`);
          }
        }, `undo`, `line`);
      E.settings.add(() => {
        const out = [ui.toggle(`Guardar mis recuerdos en la nube`, on, activar)];
        if (on) {
          const unir = ui.el(`div`, ``, `row`);
          const code = ui.el(`input`);
          ((code.placeholder = `Código de la familia`), (code.maxLength = 8));
          unir.append(
            code,
            ui.button(`Unirme a un recuerdo`, async () => {
              try {
                if (!(await R.rpc(`eg_mem_join`, { p_code: code.value }))) throw 0;
                (await cargarMios(), ui.notify(`Ya cuidas este recuerdo con su familia.`));
              } catch {
                ui.notify(`Ese código no vale o ha caducado.`);
              }
            }, `leaf`, `line`),
          );
          out.push(
            unir,
            borrarMio(),
          );
        } else if (E.storage.get(`amigos:sesion`, null)) out.push(borrarMio()); // quien solo dejó una vela también puede borrar su identidad
        return out;
      });
      on && setTimeout(() => activar(!0, !0), 2500);
    },
  });
})();
