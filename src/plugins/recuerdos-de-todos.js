// Plugin: los recuerdos de todos
// ------------------------------------------------------------------------------
// Los recuerdos públicos y revisados de otras familias se ven:
//  * En el mundo: al pasear aparecen los más cercanos, y se retiran al alejarse.
//  * En el buscador del mapa: por nombre, sin mirar tildes.
//  * En el panteón: por orden de llegada, cuarenta por piso (588 en el redondo), y en su buscador.
// Se lee sin identidad: para mirar no hace falta activar la nube ni dar ningún dato.
// Primero llega lo justo (nombre, fechas, epitafio, piedra); el retrato pequeño, al acercarse; las
// fotos, la historia y el sonido, solo al abrir su ficha.
// Van marcados con «ajeno»: no cuentan como propios ni se guardan en el dispositivo.
// Necesita supabase/migrations/20261222190000_evergrove_mundo.sql; sin ella no hace nada.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `recuerdos-de-todos`,
    setup(E, ui = E.ui) {
      const R = E.recuerdos,
        api = E.api,
        M = api?.memorials,
        V = M?.vecinos;
      if (!R?.nubeDisponible?.() || !V || !ui?.button) return;
      const CLAVE = `vecinos:ver`;
      let ver = E.storage.get(CLAVE, !0) !== !1,
        apagado = !1, // el servidor todavía no sabe hacerlo
        espera = 0, // tras un fallo de red, no insistir hasta entonces
        fallos = 0;
      const pedir = async (fn, args) => {
        if (apagado || Date.now() < espera) return null;
        try {
          const d = await R.rpcPublico(fn, args);
          return ((fallos = 0), d ?? []);
        } catch (e) {
          if (/find the function|does not exist/i.test(e.message)) apagado = !0;
          else espera = Date.now() + Math.min(600, 15 * 2 ** fallos++) * 1e3;
          return null;
        }
      };
      // Las funciones del panteón nuevo; si el servidor aún no las tiene, las de antes
      let viejo = !1;
      const pedirNicho = async (fn, args, antes, argsAntes = args) => {
        if (!viejo && !apagado && Date.now() >= espera) {
          try {
            return (await R.rpcPublico(fn, args)) ?? [];
          } catch (e) {
            if (/find the function|does not exist/i.test(e.message)) viejo = !0;
            else return ((espera = Date.now() + Math.min(600, 15 * 2 ** fallos++) * 1e3), null);
          }
        }
        return pedir(antes, argsAntes);
      };
      // Lo que llega de fuera se queda en textos cortos y formas conocidas
      const txt = (v, n) => (typeof v === `string` ? v.slice(0, n) : ``);
      const foto = (u) => (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u ?? ``) ? u : null);
      const limpio = (d) => ({ ...d, name: txt(d?.name, 60) || `Sin nombre`, species: txt(d?.species, 40) || `Perro`, epitaph: txt(d?.epitaph, 400), born: txt(d?.born, 10) || null, died: txt(d?.died, 10) || null });

      // ---------- En el mundo ----------
      const RADIO = 160,
        VER = 95,
        SOLTAR = 118;
      let cerca = new Map(), // id -> fila ligera
        centro = null,
        cuando = 0,
        cargando = !1;
      const retratos = new Map(); // id -> miniatura o null
      const tope = () => [8, 14, 22][api.lv?.quality?.() ?? 1] ?? 14;
      async function alrededor(x, z) {
        cargando = !0;
        const filas = await pedir(`eg_mem_cerca`, { p_x: x, p_z: z, p_radio: RADIO });
        // junto a donde el mundo da la vuelta, también lo que hay al otro lado
        const m = api.lv?.mundo?.();
        if (filas && m) {
          const a = m.X0 - (m.LX - m.X1 + m.X0) / 2,
            c = m.Z0 - (m.LZ - m.Z1 + m.Z0) / 2,
            ox = x - a < RADIO ? m.LX : a + m.LX - x < RADIO ? -m.LX : 0,
            oz = z - c < RADIO ? m.LZ : c + m.LZ - z < RADIO ? -m.LZ : 0;
          for (const [p, q] of ox && oz ? [[ox, 0], [0, oz], [ox, oz]] : ox || oz ? [[ox, oz]] : []) filas.push(...((await pedir(`eg_mem_cerca`, { p_x: x + p, p_z: z + q, p_radio: RADIO })) ?? []));
        }
        cargando = !1;
        if (!filas) return;
        ((centro = { x, z }), (cuando = Date.now()));
        const antes = cerca;
        cerca = new Map(filas.filter((f) => typeof f?.id === `string` && [f.x, f.z].every(Number.isFinite)).map((f) => [f.id, f]));
        // Si alguno ha cambiado o ya no es público, se retira (y vuelve, si toca, con lo nuevo)
        for (const id of V.ids()) {
          const v = cerca.get(id),
            w = antes.get(id);
          if (w && v?.version !== w.version) (V.drop(id), retratos.delete(id));
        }
      }
      async function traerRetratos(ids) {
        const faltan = ids.filter((id) => !retratos.has(id)).slice(0, 40);
        if (!faltan.length) return;
        for (const id of faltan) retratos.set(id, null);
        const l = await pedir(`eg_mem_retratos`, { p_ids: faltan });
        if (!l) return faltan.forEach((id) => retratos.delete(id));
        for (const r of l) retratos.set(r.id, foto(r.thumb));
        for (const k of retratos.keys()) {
          if (retratos.size <= 160) break;
          cerca.has(k) || retratos.delete(k);
        }
      }
      const abierto = new Set(); // los que se han abierto o buscado: no se quitan mientras estés cerca
      let acc = 0,
        ocupado = !1;
      async function paso(p) {
        const W = api.lv?.mundo?.(),
          v = (a, L) => (L ? a - L * Math.round(a / L) : a),
          d = (s) => Math.hypot(v(s.x - p.x, W?.LX), v(s.z - p.z, W?.LZ));
        if (!cargando && (!centro || Math.hypot(p.x - centro.x, p.z - centro.z) > RADIO - VER - 5 || Date.now() - cuando > 3e5)) await alrededor(p.x, p.z);
        const spots = new Map(M.spots().map((s) => [s.id, s]));
        const quiero = [...cerca.values()].filter((f) => d(f) < VER).sort((a, b) => d(a) - d(b)).slice(0, tope());
        const van = new Set(quiero.map((f) => f.id));
        for (const id of V.ids()) {
          const s = spots.get(id);
          if (s && (d(s) > SOLTAR || (!van.has(id) && !abierto.has(id) && V.ids().length > tope() && d(s) > 30))) return (abierto.delete(id), V.drop(id));
        }
        const falta = quiero.filter((f) => !spots.has(f.id) && !f.no);
        if (!falta.length) return;
        await traerRetratos(quiero.map((f) => f.id));
        // De uno en uno, para que aparecer no dé tirones
        const f = falta[0];
        f.no = !V.add(f, { ...limpio(f.data), image: retratos.get(f.id) ?? null, ligero: !0 });
      }
      E.bus.on(`frame`, ({ dt = 0.016, player: p }) => {
        if (!ver || apagado || ocupado || (acc += dt) < 0.4 || !p || p.space !== `earth` || p.inside) return;
        acc = 0;
        ocupado = !0;
        paso(p).catch((e) => console.warn(`[recuerdos-de-todos]`, e)).finally(() => (ocupado = !1));
      });

      // ---------- Su ficha: lo demás se trae al abrirla ----------
      const completando = new Set();
      async function completar(id) {
        const m = M.get(id);
        if (!m?.ajeno || !m.ligero || completando.has(id)) return m;
        completando.add(id);
        try {
          const row = (await pedir(`eg_mem_public`, { p_id: id }))?.[0];
          if (!row) return m;
          const todo = await E.nube.desempaquetar(row.data, !0);
          const s = M.spots().find((x) => x.id === id);
          if (!s || !M.get(id)) return m;
          V.drop(id);
          V.add({ id, x: s.x, z: s.z, yaw: s.yaw }, { ...limpio(todo), photos: (todo.photos ?? []).map(foto).filter(Boolean), image: foto(todo.image) ?? retratos.get(id) ?? null });
          return M.get(id);
        } finally {
          completando.delete(id);
        }
      }
      async function visitar(row, abrir = !0) {
        if (![row.x, row.z].every(Number.isFinite)) return;
        ui.close?.();
        const p = E.player?.();
        if (p && (p.inside || p.space !== `earth`)) (api.go(`home`), await new Promise((k) => setTimeout(k, 900)));
        if (!M.get(row.id)) {
          await traerRetratos([row.id]);
          V.add(row, { ...limpio(row.data ?? row), image: retratos.get(row.id) ?? foto(row.thumb) ?? null, ligero: !0 });
        }
        const m = M.get(row.id);
        if (!m) return ui.notify(`Ahora no se puede llegar hasta su rincón.`);
        (abierto.add(row.id), M.focus(row.id));
        abrir && setTimeout(() => ui.card?.(M.get(row.id) ?? m, !0), 900);
      }
      E.bus.on(`card`, ({ memorial: m, content }) => {
        if (!m.ajeno) return;
        if (!m.ligero) return;
        abierto.add(m.id);
        const p = ui.el(`p`, `Abriendo sus fotos y su historia…`, `muted`);
        content.append(p);
        completar(m.id).then(
          (n) => {
            if (!p.isConnected) return;
            n && !n.ligero ? ui.card?.(n, !0) : (p.textContent = `Ahora no se han podido abrir sus fotos.`);
          },
          () => (p.textContent = `Ahora no se han podido abrir sus fotos.`),
        );
      });

      E.bus.on(`nicho`, ({ nicho: n, content }) => {
        n.record?.nicho && content.append(ui.button(`Visitar su rincón`, () => visitar(n.record.nicho), `pin`, `primary`));
      });

      // ---------- Buscar ----------
      const anos = (r) => [r.born, r.died].map((x) => txt(x, 4)).filter(Boolean).join(` – `);
      const boton = (r) => {
        const b = ui.button(txt(r.name, 60) || `Sin nombre`, () => visitar(r), `leaf`, `line`);
        b.querySelector(`span`)?.append(ui.el(`small`, [txt(r.species, 40), anos(r)].filter(Boolean).join(` · `)));
        return b;
      };
      let reloj = 0,
        turno = 0;
      E.bus.on(`mapa:buscar`, ({ texto, antes, vacio }) => {
        const caja = antes.parentElement;
        clearTimeout(reloj);
        const n = ++turno;
        const quitar = () => caja.querySelectorAll(`.lv-otras`).forEach((e) => e.remove());
        if (!ver || texto.trim().length < 2) return quitar();
        reloj = setTimeout(async () => {
          const l = await pedirNicho(`eg_nicho_buscar`, { p_texto: texto, p_especies: null, p_salto: 0 }, `eg_mem_buscar`);
          if (n !== turno || !caja.isConnected) return;
          quitar();
          const mios = new Set(M.mine().map((m) => m.id)),
            otros = (l ?? []).filter((r) => !mios.has(r.id));
          if (!otros.length) return;
          const d = ui.el(`div`, ``, `lv-otras`),
            lista = ui.el(`div`, ``, `lv-otras-l`);
          lista.append(...otros.map(boton));
          d.append(ui.el(`h3`, `Recuerdos de otras familias`), lista);
          caja.prepend(d);
          vacio && (antes.hidden = !0);
        }, 320);
      });

      // ---------- Panteón ----------
      const ESPECIES = { Perros: [`Perro`], Gatos: [`Gato`], Conejos: [`Conejo`], Pájaros: [`Pájaro`], Otros: [`Tortuga`, `Hámster`, `Pez`, `Hurón`, `Caballo`, `Reptil`, `Otro`] };
      const pisos = new Map(); // piso -> recuerdos ya preparados para sus nichos
      const nicho = (r) => ({ ...limpio(r), id: r.id, plot: ``, role: `visitor`, offerings: [], photos: [], ajeno: !0, image: foto(r.thumb) ?? retratos.get(r.id) ?? null, hueco: Number.isInteger(r.hueco) && r.hueco >= 0 && r.hueco < 600 ? r.hueco : void 0, nicho: { id: r.id, x: r.x, z: r.z, data: { name: r.name, species: r.species, born: r.born, died: r.died, epitaph: r.epitaph }, thumb: r.thumb } });
      // Panteón redondo (src/ext/galeria.js): el piso lleva muchas más familias, una detrás de otra
      const redondo = () => !!E.galeria?.activa,
        porPiso = () => (redondo() ? E.galeria.porPiso : 40),
        clave = (piso) => (redondo() ? `r` : ``) + piso;
      E._nichos = (piso) => (ver ? (pisos.get(clave(piso))?.lista ?? []) : []);
      let pidiendo = 0,
        accP = 0;
      async function piso(n) {
        const K = clave(n),
          ya = pisos.get(K),
          N = porPiso(),
          desde = (n - 1) * N;
        if (ya && Date.now() - ya.t < 3e5) return !1;
        const l = await pedirNicho(`eg_nicho_tramo`, { p_desde: desde, p_cuantos: N }, `eg_mem_piso`, { p_piso: n });
        if (!l) return !1;
        for (const r of l) r.nicho !== void 0 && (r.hueco = Number(r.nicho) - desde);
        pisos.set(K, { t: Date.now(), lista: l.map(nicho), sinRetrato: l.some((r) => !r.thumb) });
        if (pisos.size > 12) pisos.delete(pisos.keys().next().value);
        return l.length > 0 || !!ya?.lista.length;
      }
      // Los retratos del piso en el que se está, y de ninguno más: es casi todo lo que pesa
      async function retratosDe(n) {
        const p = pisos.get(clave(n));
        if (!p?.sinRetrato || redondo()) return !1;
        p.sinRetrato = !1;
        const faltan = p.lista.filter((e) => !e.image).map((e) => e.id);
        const nuevos = faltan.filter((id) => !retratos.get(id));
        if (nuevos.length) for (const r of (await pedir(`eg_mem_retratos`, { p_ids: nuevos })) ?? []) retratos.set(r.id, foto(r.thumb));
        for (const e of p.lista) e.image ??= retratos.get(e.id) ?? null;
        return faltan.length > 0;
      }
      E.bus.on(`frame`, ({ dt = 0.016, player: p }) => {
        if (!ver || apagado || (accP += dt) < 0.8 || !p?.inside) return;
        accP = 0;
        const s = api.pantheon?.state?.();
        if (!s || pidiendo === s.level || document.querySelector(`dialog[open]`)) return;
        pidiendo = s.level;
        piso(s.level)
          .then((hay) => retratosDe(s.level).then((r) => hay || r))
          .then((hay) => {
            if (hay && api.pantheon.state()?.level === s.level) redondo() ? E.galeria.datos(s.level, E._nichos(s.level)) : api.pantheon.refresh?.();
            return piso(s.level + 1); // el siguiente, ya preparado: solo los nombres, sin fotos
          })
          .catch(() => 0)
          .finally(() => setTimeout(() => (pidiendo = 0), 4e3));
      });
      // En el redondo, los retratos se piden solo al acercarse: los nichos de alrededor y ninguno más
      let accR = 0,
        trayendo = !1;
      E.bus.on(`frame`, ({ dt = 0.016, player: p }) => {
        if (!ver || apagado || trayendo || (accR += dt) < 0.5 || !p?.inside || !redondo()) return;
        accR = 0;
        const s = api.pantheon?.state?.(),
          nivel = s?.level;
        if (!s) return;
        const faltan = api.pantheon
          .list()
          .filter((n) => n.familia && !n.claim && n.record && !n.record.image && !n.record.sinFoto)
          .map((n) => [n, Math.hypot(n.x - p.x, n.z - p.z)])
          .filter(([, d]) => d < 7)
          .sort((a, b) => a[1] - b[1])
          .slice(0, 40)
          .map(([n]) => n.record);
        if (!faltan.length) return;
        trayendo = !0;
        const pon = () => {
          for (const e of faltan) (e.image = retratos.get(e.id) ?? null) || (e.sinFoto = !0);
          api.pantheon.state()?.level === nivel && E.galeria.datos(nivel, E._nichos(nivel));
        };
        const nuevos = faltan.filter((e) => !retratos.get(e.id)).map((e) => e.id);
        (nuevos.length ? pedir(`eg_mem_retratos`, { p_ids: nuevos }) : Promise.resolve([]))
          .then((l) => {
            if (!l) return;
            for (const r of l) retratos.set(r.id, foto(r.thumb));
            pon();
          })
          .catch(() => 0)
          .finally(() => (trayendo = !1));
      });
      let turnoP = 0,
        relojP = 0;
      E.bus.on(`panteon:buscar`, ({ lista, texto, grupo }) => {
        clearTimeout(relojP);
        const n = ++turnoP;
        if (!ver) return;
        relojP = setTimeout(async () => {
          const l = await pedirNicho(`eg_nicho_buscar`, { p_texto: texto, p_especies: ESPECIES[grupo] ?? null, p_salto: 0 }, `eg_mem_buscar`);
          if (n !== turnoP || !lista.isConnected || !l?.length) return;
          const filas = l.map((r) => {
            const li = ui.el(`li`),
              c = ui.el(`div`);
            c.append(ui.el(`strong`, txt(r.name, 60)), ui.el(`span`, ` · ` + [txt(r.species, 40), anos(r)].filter(Boolean).join(` · `)));
            r.epitaph && c.append(ui.el(`em`, `«${txt(r.epitaph, 160)}»`));
            li.append(c, ui.button(`Visitar`, () => visitar(r), void 0, `line`));
            Number.isInteger(r.nicho) && li.append(ui.button(`Ver su nicho`, () => (ui.close(), api.pantheon.go(Math.floor(r.nicho / porPiso()) + 1, redondo() ? r.nicho % porPiso() : (r.nicho % 40) * 13 + 5)), void 0, `line`));
            return li;
          });
          const t = (x) => ui.el(`li`, x, `lv-otras-t`);
          const resto = [...lista.children].filter((e) => e.querySelector(`button`));
          lista.replaceChildren(t(`Recuerdos de familias`), ...filas, ...(resto.length ? [t(`De ejemplo`), ...resto] : []));
        }, 320);
      });

      const css = document.createElement(`style`);
      css.textContent = `.lv-otras{margin:0 0 14px}.lv-otras-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.lv-otras-l small{display:block;opacity:.75}
.vault-list li.lv-otras-t{display:block;font-weight:700;border:0;background:none;padding:10px 0 2px}`;
      document.head.append(css);

      E.settings.add(() => [
        ui.toggle(`Ver los recuerdos de otras familias`, ver, (v) => {
          ((ver = v), E.storage.set(CLAVE, v));
          v ? (centro = null) : V.ids().forEach((id) => V.drop(id));
        }),
      ]);
      E.vecinos = { visitar, completar, cerca: () => cerca, pisos };
    },
  });
})();
