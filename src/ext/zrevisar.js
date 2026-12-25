// Evergrove · revisión desde el móvil
// ------------------------------------------------------------------------------
// …/#revisar abre la pantalla para aprobar recuerdos. Sin contraseñas: el móvil enseña un
// código y el dueño del proyecto lo autoriza una vez en Supabase:
//   insert into public.eg_admins (id)
//     select id from public.eg_admin_solicitudes where codigo = 'XXXXXXXX';
// Esconder la pantalla no protege nada; quien protege es el servidor, que comprueba en cada
// función quién pregunta (supabase/migrations/20261222140000_evergrove_seguridad.sql).
// Los recuerdos privados no salen aquí: ni quien revisa puede verlos.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove,
    R = E?.recuerdos;
  if (!R || typeof document === `undefined` || !/(?:^#|&)revisar(?:&|$)/.test(globalThis.location?.hash ?? ``)) return;
  if (globalThis.top !== globalThis.self) return; // nunca dentro de otra web
  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    (text != null && (e.textContent = text), cls && (e.className = cls));
    return e;
  };
  const boton = (t, fn, cls) => {
    const b = el(`button`, t, cls);
    b.type = `button`;
    b.onclick = async () => {
      b.disabled = !0;
      try {
        await fn(b);
      } finally {
        b.disabled = !1;
      }
    };
    return b;
  };
  const css = el(`style`);
  css.textContent = `
.lv-rev{position:fixed;inset:0;z-index:10001;overflow:auto;background:#f6f1e6;color:#2f2a26;font:16px/1.45 system-ui,sans-serif;padding:calc(14px + env(safe-area-inset-top)) 14px calc(28px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}
.lv-rev>div{max-width:620px;margin:0 auto}
.lv-rev h1{font-size:1.4rem;margin:0 0 4px}.lv-rev h2{font-size:1.2rem;margin:0}
.lv-rev p{margin:6px 0;overflow-wrap:anywhere}.lv-rev .m{color:#6b625a;font-size:.92rem}
.lv-rev button{font:inherit;font-weight:600;min-height:46px;padding:8px 16px;border-radius:14px;border:1px solid #cfc5b4;background:#fffdf6;color:#2f2a26}
.lv-rev button:disabled{opacity:.5}
.lv-rev .ok{background:#2f6b5f;border-color:#2f6b5f;color:#fff}.lv-rev .no{color:#9a3324;border-color:#d9a99f}
.lv-rev .fila{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.lv-rev .fila>.ok{flex:1}
.lv-rev .tabs button[aria-pressed=true]{background:#2f2a26;color:#fff;border-color:#2f2a26}
.lv-rev article{background:#fffdf6;border:1px solid #e3dac9;border-radius:18px;padding:14px;margin:12px 0}
.lv-rev .fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:10px 0}
.lv-rev .fotos img{width:100%;border-radius:12px;display:block}.lv-rev .fotos figure{margin:0}
.lv-rev .txt{white-space:pre-wrap}.lv-rev .av{background:#fbe9e4;border-radius:12px;padding:8px 12px}
.lv-rev .op{border-radius:12px;padding:8px 12px;background:#efe8da;font-size:.94rem}.lv-rev .op.bien{background:#e2efe6}.lv-rev .op.ojo{background:#fbf0cf}.lv-rev .op.av{background:#fbe0d9;font-weight:600}
.lv-rev .cod{font:700 2rem/1.2 ui-monospace,monospace;letter-spacing:.12em;text-align:center;margin:18px 0}
.lv-rev select,.lv-rev input{font:inherit;min-height:46px;width:100%;box-sizing:border-box;border-radius:12px;border:1px solid #cfc5b4;padding:8px 12px;background:#fff;color:inherit;margin:6px 0}`;
  const wrap = el(`div`, null, `lv-rev`),
    caja = el(`div`);
  (wrap.append(css, caja), wrap.setAttribute(`role`, `dialog`), wrap.setAttribute(`aria-label`, `Revisar recuerdos`));
  // Lo que se escribe aquí no mueve al personaje que hay detrás
  for (const t of [`keydown`, `keyup`]) wrap.addEventListener(t, (e) => e.stopPropagation());
  const poner = () => document.body.append(wrap);
  document.body ? poner() : document.addEventListener(`DOMContentLoaded`, poner, { once: !0 });
  const cerrar = () => (wrap.remove(), history.replaceState(null, ``, location.pathname));
  const salir = () => boton(`Ir al mundo`, cerrar);
  const decir = (...n) => caja.replaceChildren(el(`h1`, `Revisar recuerdos`), ...n);
  const botones = (...b) => {
    const f = el(`div`, null, `fila`);
    return (f.append(...b), f);
  };
  let que = `pendientes`;

  // ---------- el filtro opina ----------
  // Apagado mientras no se ponga «opina»: true en recuerdos (evergrove.config.json). Ver FILTRO.md.
  // Solo dice qué le parece: los botones son los mismos y no cambia ninguno.
  const OPINA = E.config?.recuerdos?.opina === !0,
    DICE = { limpio: [`El filtro no ve nada raro.`, `bien`], duda: [`El filtro tiene dudas: `, `ojo`], grave: [`El filtro no lo publicaría: `, `av`] };
  let turno = 0;
  function dice(caja, o) {
    const [t, cl] = DICE[o.nivel] ?? [];
    if (!t) return;
    caja.className = `op ` + cl;
    caja.textContent = t + (o.nivel === `limpio` ? `` : (o.motivos ?? []).map((x) => `${x.m} (${x.que})`).join(`, `) + `.`) + ` Decides tú.`;
  }
  async function opinar(filas, cajas, pie) {
    const yo = ++turno;
    let ya;
    try {
      ya = new Map((await R.rpc(`eg_opinion_leer`, { p_ids: filas.map((f) => f.id) })).map((o) => [o.id, o]));
    } catch {
      for (const c of cajas.values()) c.remove(); // el servidor no lo tiene: se revisa como siempre
      return;
    }
    R.rpc(`eg_opinion_resumen`).then((l) => {
      const n = (a, b) => Number(l.find((x) => x.nivel === a && x.decision === b)?.n ?? 0),
        [la, ld, ra, rd] = [n(`limpio`, `aprobado`), n(`limpio`, `devuelto`), n(`duda`, `aprobado`) + n(`grave`, `aprobado`), n(`duda`, `devuelto`) + n(`grave`, `devuelto`)];
      la + ld + ra + rd && (pie.textContent = `Aciertos del filtro: dijo «nada raro» ${la + ld} veces y tú devolviste ${ld}. Avisó ${ra + rd} veces y tú aprobaste ${ra}.`);
    }, () => 0);
    for (const f of filas) {
      const c = cajas.get(f.id);
      if (ya.has(f.id)) dice(c, ya.get(f.id));
      else c.textContent = `El filtro aún no lo ha mirado.`;
    }
    // de uno en uno, y solo mientras se esté mirando esta lista
    for (const f of filas) {
      if (ya.has(f.id)) continue;
      if (yo !== turno || !wrap.isConnected) return;
      const c = cajas.get(f.id);
      c.textContent = `El filtro lo está mirando…`;
      try {
        const o = await R.funcion(`opinar`, { id: f.id });
        o.nivel ? dice(c, o) : (c.textContent = `Ha cambiado: recarga la lista.`);
      } catch (e) {
        c.textContent = `El filtro no ha podido mirarlo. Revísalo como siempre.`;
        if (/despacio|sin_clave|no_permitido/.test(e.message)) return;
      }
    }
  }

  async function entrar() {
    decir(el(`p`, `Entrando…`));
    if (!R.nubeDisponible()) return decir(el(`p`, `La nube no está activada.`), salir());
    let c;
    try {
      c = await R.rpc(`eg_admin_entrar`);
    } catch (e) {
      return decir(el(`p`, /find the function/i.test(e.message) ? `El servidor aún no tiene la revisión instalada.` : `No se ha podido entrar ahora. Comprueba la conexión.`), botones(boton(`Reintentar`, entrar, `ok`), salir()));
    }
    if (c === `admin`) return lista();
    decir(
      el(`p`, `Este dispositivo todavía no tiene permiso. Autoriza este código en Supabase y vuelve a pulsar «Ya está».`),
      el(`p`, c, `cod`),
      el(`p`, `El código caduca en tres días y solo sirve para este navegador.`, `m`),
      botones(boton(`Ya está`, entrar, `ok`), salir()),
    );
  }

  async function lista(aviso) {
    decir(el(`p`, `Cargando…`));
    let s, filas;
    try {
      [s, filas] = await Promise.all([R.rpc(`eg_admin_resumen`), R.rpc(`eg_admin_lista`, { p_que: que })]);
    } catch {
      return decir(el(`p`, `No se ha podido cargar.`), botones(boton(`Reintentar`, () => lista(), `ok`), salir()));
    }
    const tabs = el(`div`, null, `fila tabs`);
    for (const [k, t, n] of [[`pendientes`, `Por revisar`, s.pendientes], [`avisos`, `Con avisos`, s.avisos], [`publicados`, `Publicados`, s.publicados], [`retirados`, `Retirados`]]) {
      const b = boton(n ? `${t} (${n})` : t, () => ((que = k), lista()));
      (b.setAttribute(`aria-pressed`, k === que), tabs.append(b));
    }
    const l = s.limites;
    const pausa = boton(l.pausado ? `Volver a admitir recuerdos nuevos` : `Pausar recuerdos nuevos`, async () => {
      if (!l.pausado && !confirm(`Nadie podrá guardar recuerdos nuevos en la nube hasta que lo reactives. ¿Pausar?`)) return;
      await R.rpc(`eg_admin_ajustes`, { p: { pausado: !l.pausado } }).then(() => lista(), () => alert(`No se ha podido cambiar.`));
    }, l.pausado ? `ok` : `no`);
    decir(
      ...(aviso ? [el(`p`, aviso, `av`)] : []),
      ...(l.pausado ? [el(`p`, `Los recuerdos nuevos están en pausa.`, `av`)] : []),
      tabs,
      ...(filas.length ? filas.map(ficha) : [el(`p`, `No hay nada aquí.`)]),
      el(`p`, `Hoy: ${s.hoy} de ${l.global_dia} recuerdos nuevos. En total: ${s.total}. Fotos y sonidos: ${s.mb} de ${l.mb_total} MB.`, `m`),
      botones(pausa, salir()),
    );
    wrap.scrollTop = 0;
    if (OPINA && que === `pendientes` && filas.length) {
      const pie = el(`p`, null, `m`),
        cajas = new Map([...caja.querySelectorAll(`article`)].map((a, i) => {
          const c = el(`p`, `…`, `op`);
          (c.setAttribute(`role`, `status`), a.querySelector(`.m`).after(c));
          return [filas[i].id, c];
        }));
      (caja.append(pie), opinar(filas, cajas, pie));
    } else turno++;
  }

  // ¿Son dos imágenes distintas? Se comparan muy reducidas, con el mismo recorte cuadrado de la miniatura
  async function distintas(a, b) {
    const [p, q] = await Promise.all(
      [a, b].map(async (src) => {
        const i = new Image();
        i.src = src;
        await i.decode();
        const c = el(`canvas`),
          d = Math.min(i.naturalWidth, i.naturalHeight);
        c.width = c.height = 16;
        const g = c.getContext(`2d`);
        g.drawImage(i, (i.naturalWidth - d) / 2, (i.naturalHeight - d) / 2, d, d, 0, 0, 16, 16);
        return g.getImageData(0, 0, 16, 16).data;
      }),
    );
    let s = 0;
    for (let k = 0; k < p.length; k++) s += Math.abs(p[k] - q[k]);
    return s / (p.length * 0.75) > 20;
  }

  function ficha(f) {
    const d = f.data ?? {},
      a = el(`article`);
    const anos = [d.born, d.died].filter(Boolean).map((x) => String(x).slice(0, 4)).join(` – `);
    a.append(el(`h2`, d.name || `Sin nombre`), el(`p`, [d.species, d.nickname && `«${d.nickname}»`, anos].filter(Boolean).join(` · `), `m`));
    if (f.avisos?.length) a.append(el(`p`, `Avisos: ` + f.avisos.map((x) => x || `sin motivo`).join(`, `), `av`));
    if (f.nota) a.append(el(`p`, `Nota enviada: ` + f.nota, `m`));
    const fotos = el(`div`, null, `fotos`);
    const rutas = [...new Set([d.image, ...(d.photos ?? []), ...(d.moments ?? []).map((m) => m?.photo)].filter(Boolean))];
    let faltan = 0;
    for (const p of rutas) {
      const img = el(`img`);
      img.alt = `Foto de ${d.name ?? `la mascota`}`;
      fotos.append(img);
      R.bajar(p).then((u) => (img.src = u), () => (img.replaceWith(el(`p`, `Una foto no se ha podido abrir.`, `av`)), faltan++));
    }
    // El retrato que ve todo el mundo (ficha, lápida y panteón) va aparte de las fotos y puede no ser la misma
    if (d.thumb) {
      const fig = el(`figure`),
        img = el(`img`);
      img.alt = `Retrato público de ${d.name ?? `la mascota`}`;
      img.onerror = () => (fig.replaceWith(el(`p`, `Su retrato no se ha podido abrir.`, `av`)), faltan++);
      (fig.append(img, el(`figcaption`, `Retrato que ve todo el mundo`, `m`)), fotos.prepend(fig));
      img.src = String(d.thumb);
      const ojo = (t) => fotos.after(el(`p`, t, `av`));
      if (!d.image) queueMicrotask(() => ojo(`Tiene retrato pero no foto principal. Míralo bien.`));
      else R.bajar(d.image).then((u) => distintas(String(d.thumb), u)).then((x) => x && ojo(`Su retrato no se parece a su foto principal. Míralo bien.`), () => 0);
    }
    rutas.length || d.thumb ? a.append(fotos) : a.append(el(`p`, `Sin fotos.`, `m`));
    // Todo el texto que verá la gente, sea cual sea el campo
    const vistos = new Set([`name`, `species`, `nickname`, `born`, `died`, `image`, `photos`, `sound`, `thumb`, `id`, `role`]);
    const textos = [];
    (function mira(o, prof) {
      for (const [k, v] of Object.entries(o ?? {})) {
        if (prof === 0 && vistos.has(k)) continue;
        if (k === `photo`) continue;
        if (typeof v === `string` && /\p{L}.*\s|\d{6,}|[@/]|.{16,}/u.test(v)) textos.push(v);
        else if (v && typeof v === `object` && prof < 4) mira(v, prof + 1);
      }
    })(d, 0);
    for (const t of textos) a.append(el(`p`, t, `txt`));
    if (d.sound)
      a.append(
        boton(`Escuchar su sonido`, async () => {
          try {
            const ctx = new AudioContext(),
              s = ctx.createBufferSource();
            s.buffer = await ctx.decodeAudioData(R.dataToBytes(await R.bajar(d.sound)).buffer);
            (s.connect(ctx.destination), (s.onended = () => ctx.close()), s.start());
          } catch {
            alert(`No se ha podido abrir el sonido.`);
          }
        }),
      );
    const fila = el(`div`, null, `fila`);
    const decidir = async (status, nota, dicho) => {
      try {
        const bien = await R.rpc(`eg_admin_decidir`, { p_id: f.id, p_status: status, p_nota: nota, p_visto: f.updated_at });
        await lista(bien ? dicho : `Ha cambiado mientras lo mirabas. Vuelve a revisarlo.`);
      } catch {
        alert(`No se ha podido guardar la decisión.`);
      }
    };
    if (f.status !== `publicado` || f.avisos?.length)
      fila.append(
        boton(f.status === `publicado` ? `Está bien, dejarlo` : `Aprobar`, () => {
          if (faltan && !confirm(`Hay fotos que no has podido ver. ¿Aprobar igualmente?`)) return;
          return decidir(`publicado`, ``, `«${d.name}» ya es público.`);
        }, `ok`),
      );
    fila.append(
      boton(f.status === `pendiente` ? `Devolver` : `Retirar`, (b) => {
        const caja2 = el(`div`),
          sel = el(`select`),
          otra = el(`input`);
        sel.setAttribute(`aria-label`, `Motivo`);
        for (const t of [`Tiene datos personales (teléfono, dirección…). Quítalos y vuelve a enviarlo.`, `Sale una persona que se reconoce. Cambia esa foto y vuelve a enviarlo.`, `No parece el recuerdo de un animal.`, `Tiene contenido que puede ofender.`, `Es publicidad.`]) sel.add(new Option(t, t));
        ((otra.placeholder = `O escribe otro motivo`), (otra.maxLength = 200));
        const st = f.status === `pendiente` ? `privado` : `retirado`;
        caja2.append(sel, otra, boton(st === `privado` ? `Devolver con este motivo` : `Retirar con este motivo`, () => decidir(st, otra.value.trim() || sel.value, st === `privado` ? `Devuelto. Quien lo cuida verá el motivo.` : `Retirado.`), `no`));
        (b.replaceWith(caja2), (caja2.style.width = `100%`));
      }, `no`),
    );
    a.append(fila);
    return a;
  }
  entrar();
})();
