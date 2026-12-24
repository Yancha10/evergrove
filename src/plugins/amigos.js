// Plugin: amigos y mensajes
// ------------------------------------------------------------------------------
// Botón «Amigos»: cada persona tiene un código de amigo (p. ej. KQ7M-3RTA). Con el código,
// o con «Añadir amigo» sobre alguien que tienes cerca en el chat, se pide amistad y la otra
// persona tiene que aceptar. Entre amigos se pueden escribir mensajes que quedan guardados
// aunque el otro no esté conectado. Se puede quitar o bloquear a un amigo.
// Funciona con Supabase (ver LAVADO.md): identidad anónima por navegador (sin correo ni
// contraseña) y funciones de la base de datos que comprueban quién llama. Nada se crea
// hasta que la persona abre «Amigos» y acepta.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `amigos`,
    setup(E, ui = E.ui) {
      const cfg = E.config.chat ?? {};
      if (cfg.provider !== `supabase` || !cfg.url || !cfg.anonKey || !ui?.button || typeof fetch !== `function`) return;
      const base = String(cfg.url).replace(/\/+$/, ``),
        KEY = cfg.anonKey,
        CODE = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/,
        clean = E.textoSeguro?.clean ?? ((t, n = 300) => String(t ?? ``).slice(0, n)),
        myName = () => E.storage.get(`chat:me`)?.name ?? `Paseante`;
      let session = E.storage.get(`amigos:sesion`, null),
        on = E.storage.get(`amigos:on`, !1) && !!session,
        profile = null,
        inbox = { unread: 0, requests: 0 },
        open = !1,
        view = null; // null = lista; { id, name } = conversación

      // ---------- Conexión ----------
      async function auth(path, body) {
        const r = await fetch(base + `/auth/v1/` + path, { method: `POST`, headers: { apikey: KEY, "Content-Type": `application/json` }, body: JSON.stringify(body) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.access_token) throw Object.assign(new Error(d.msg || d.error_description || d.message || `auth ` + r.status), { status: r.status });
        session = { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in ?? 3600) * 1e3 - 60e3 };
        E.storage.set(`amigos:sesion`, session);
      }
      async function ensure() {
        // La identidad es la misma que la de los recuerdos: si la nube ya la ha creado o renovado, se usa esa
        const g = E.storage.get(`amigos:sesion`, null);
        if (g && g.refresh !== session?.refresh) session = g;
        if (!session) return auth(`signup`, { data: {} });
        if (Date.now() > session.exp)
          try {
            await auth(`token?grant_type=refresh_token`, { refresh_token: session.refresh });
          } catch (e) {
            if (e.status >= 400 && e.status < 500) throw Object.assign(new Error(`sesion`), { lost: !0 });
            throw e;
          }
      }
      async function rpc(fn, args = {}, again = !0) {
        await ensure();
        const r = await fetch(base + `/rest/v1/rpc/` + fn, {
          method: `POST`,
          headers: { apikey: KEY, Authorization: `Bearer ` + session.access, "Content-Type": `application/json` },
          body: JSON.stringify(args),
        });
        if (r.status === 401 && again) return ((session.exp = 0), rpc(fn, args, !1));
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(d?.message || `error ` + r.status);
        return d;
      }
      const why = (e) =>
        /no_amigos/.test(e?.message)
          ? `Solo puedes escribir a tus amigos.`
          : /enlace/.test(e?.message)
            ? `Los mensajes no pueden llevar enlaces.`
            : /despacio/.test(e?.message)
              ? `Vas muy rápido. Espera un momento.`
              : /anonymous|signups|disabled/i.test(e?.message)
                ? `Los amigos aún no están activados en el servidor.`
                : e?.lost
                  ? `Se ha perdido tu identidad en este navegador.`
                  : `No hay conexión ahora mismo. Vuelve a probar en un rato.`;

      // ---------- Interfaz ----------
      const css = document.createElement(`style`);
      css.textContent = `
.lv-am{position:absolute;z-index:6;left:50%;transform:translateX(-50%);bottom:calc(max(18px,var(--inset-bottom,0px)) + 76px);width:min(360px,calc(100vw - 24px));max-height:min(62vh,520px);display:flex;flex-direction:column;background:rgba(250,247,234,.97);border-radius:18px;box-shadow:0 4px 18px rgba(0,0,0,.18);font:15px/1.35 Georgia,serif;color:var(--ink,#153c33);overflow:hidden}
.lv-am header{display:flex;align-items:center;gap:8px;padding:10px 12px 6px}
.lv-am header h3{margin:0;font-size:17px;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lv-am .body{overflow-y:auto;padding:4px 12px 10px;display:flex;flex-direction:column;gap:8px}
.lv-am p{margin:0;font-size:14px}
.lv-am .muted{opacity:.7;font-size:13px}
.lv-am .row{display:flex;gap:6px;align-items:center}
.lv-am .row>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lv-am input{flex:1;min-width:0;border:1px solid var(--line,#d7d7c1);border-radius:10px;padding:6px 8px;font:inherit;background:#fff;color:inherit}
.lv-am button{border:0;border-radius:12px;padding:6px 11px;font:inherit;font-size:14px;background:var(--ink,#153c33);color:#faf7ea;cursor:pointer;white-space:nowrap}
.lv-am button.ghost{background:transparent;color:inherit;border:1px solid var(--line,#d7d7c1)}
.lv-am .friend{width:100%;text-align:left;background:transparent;color:inherit;border:1px solid var(--line,#d7d7c1);display:flex;gap:6px}
.lv-am .friend span{flex:1}
.lv-am .dot{background:#b8423a;color:#fff;border-radius:999px;padding:0 7px;font-size:12px}
.lv-am .code{font-weight:600;letter-spacing:.06em}
.lv-am .msgs{display:flex;flex-direction:column;gap:5px}
.lv-am .msg{max-width:82%;padding:5px 9px;border-radius:12px;background:#fff;align-self:flex-start;word-wrap:break-word}
.lv-am .msg.mine{align-self:flex-end;background:var(--ink,#153c33);color:#faf7ea}
.lv-am form{display:flex;gap:6px;padding:8px 12px 12px;border-top:1px solid var(--line,#d7d7c1)}
.tool .lv-am-badge{position:absolute;top:2px;right:2px;min-width:16px;height:16px;border-radius:8px;background:#b8423a;color:#fff;font-size:11px;line-height:16px;text-align:center;padding:0 4px}
.lv-am[hidden]{display:none!important}
body.cine .lv-am{display:none!important}
@media (pointer:coarse){.lv-am input{font-size:16px}}
@media (max-height:520px){.lv-am{bottom:max(8px,var(--inset-bottom,0px));max-height:calc(100dvh - max(8px,var(--inset-bottom,0px)) - max(64px,calc(var(--inset-top,0px) + 56px)))}}
`;
      document.head.append(css);
      const panel = ui.el(`div`, ``, `lv-am`);
      panel.hidden = !0;
      ui.app.append(panel);
      const btn = ui.button(`Amigos`, () => toggle(), `group`, `tool`);
      btn.title = `Tus amigos y mensajes`;
      btn.style.position ||= `relative`;
      const badge = ui.el(`span`, ``, `lv-am-badge`);
      badge.hidden = !0;
      btn.append(badge);
      ui.railLeft.append(btn);
      const el = (t, x = ``, c = ``) => ui.el(t, x, c);
      function button(label, fn, ghost) {
        const b = el(`button`, label, ghost ? `ghost` : ``);
        ((b.type = `button`), (b.onclick = fn));
        return b;
      }
      function frame(title, back) {
        panel.replaceChildren();
        const h = el(`header`),
          body = el(`div`, ``, `body`);
        back && h.append(button(`‹`, back, !0));
        h.append(el(`h3`, title), button(`Cerrar`, () => toggle(!1), !0));
        panel.append(h, body);
        return body;
      }
      function setBadge() {
        const n = (inbox.unread | 0) + (inbox.requests | 0);
        ((badge.hidden = !n), (badge.textContent = n > 9 ? `9+` : String(n)));
      }
      function toggle(v = !open) {
        open = v;
        panel.hidden = !open;
        if (open) (view = null, on ? showList() : showIntro());
      }
      function showIntro() {
        const b = frame(`Amigos`);
        b.append(
          el(`p`, `Guarda a la gente con la que paseas y escribíos aunque no estéis a la vez en el mundo.`),
          el(`p`, `Se crea una identidad anónima en este navegador, sin correo ni contraseña. Tus amigos verán tu nombre de paseante (${myName()}). Si borras los datos del navegador, perderás tu lista.`, `muted`),
        );
        const row = el(`div`, ``, `row`);
        row.append(
          button(`Ahora no`, () => toggle(!1), !0),
          button(`Activar amigos`, async () => {
            row.replaceChildren(el(`p`, `Un momento…`, `muted`));
            try {
              (await start(), showList());
            } catch (e) {
              row.replaceChildren(el(`p`, why(e), `muted`));
            }
          }),
        );
        b.append(row);
      }
      async function start() {
        profile = (await rpc(`eg_me`, { p_name: myName() }))?.[0] ?? null;
        if (!profile) throw new Error(`perfil`);
        ((on = !0), E.storage.set(`amigos:on`, !0), (E.amigos.code = profile.code), poll());
      }
      async function showList() {
        const b = frame(`Amigos`);
        b.append(el(`p`, `Cargando…`, `muted`));
        let list;
        try {
          profile ||= (await rpc(`eg_me`, { p_name: myName() }))?.[0];
          E.amigos.code = profile?.code ?? null;
          list = await rpc(`eg_friends`);
        } catch (e) {
          b.replaceChildren(el(`p`, why(e), `muted`));
          return;
        }
        if (!open || view) return;
        b.replaceChildren();
        const mine = el(`div`, ``, `row`),
          code = el(`span`);
        code.append(`Tu código: `, el(`b`, profile.code, `code`));
        mine.append(
          code,
          button(
            `Copiar`,
            () => navigator.clipboard?.writeText(profile.code).then(() => ui.notify?.(`Código copiado. Pásaselo a quien quieras tener de amigo.`), () => {}),
            !0,
          ),
        );
        const add = el(`form`),
          input = el(`input`);
        ((input.placeholder = `Código de un amigo`), (input.maxLength = 9), (input.autocapitalize = `characters`), (input.autocomplete = `off`));
        ((add.style.padding = `0`), (add.style.border = `0`));
        const go = el(`button`, `Añadir`);
        go.type = `submit`;
        add.append(input, go);
        add.onsubmit = async (e) => {
          e.preventDefault();
          let c = input.value.toUpperCase().replace(/[^A-Z0-9]/g, ``);
          c.length === 8 && (c = c.slice(0, 4) + `-` + c.slice(4));
          if (!CODE.test(c)) return ui.notify?.(`El código tiene 8 letras y números, por ejemplo KQ7M-3RTA.`);
          await addCode(c);
          showList();
        };
        b.append(mine, add);
        const group = (title, rows) => rows.length && b.append(el(`p`, title, `muted`), ...rows);
        group(
          `Te quieren añadir`,
          list.filter((f) => f.kind === `recibida`).map((f) => {
            const r = el(`div`, ``, `row`);
            r.append(
              el(`span`, f.name),
              button(`Rechazar`, () => respond(f.id, !1), !0),
              button(`Aceptar`, () => respond(f.id, !0)),
            );
            return r;
          }),
        );
        group(
          `Tus amigos`,
          list.filter((f) => f.kind === `amigo`).map((f) => {
            const r = el(`button`, ``, `friend`);
            r.type = `button`;
            r.append(el(`span`, f.name));
            f.unread && r.append(el(`b`, String(f.unread), `dot`));
            r.onclick = () => showThread(f);
            return r;
          }),
        );
        group(
          `Esperando respuesta`,
          list.filter((f) => f.kind === `enviada`).map((f) => {
            const r = el(`div`, ``, `row`);
            r.append(el(`span`, f.name), button(`Cancelar`, async () => (await rpc(`eg_remove`, { p_other: f.id }).catch(() => {}), showList()), !0));
            return r;
          }),
        );
        list.length || b.append(el(`p`, `Aún no tienes amigos aquí. Pasa tu código o, en el chat, toca el nombre de alguien que tengas cerca.`, `muted`));
        b.append(button(`Desactivar amigos en este navegador`, forget, !0));
      }
      async function respond(id, yes) {
        try {
          await rpc(`eg_respond`, { p_from: id, p_accept: yes });
          yes && ui.notify?.(`Ahora sois amigos.`);
        } catch (e) {
          ui.notify?.(why(e));
        }
        (poll(), showList());
      }
      async function addCode(c) {
        if (!on) await start();
        try {
          const r = await rpc(`eg_add_friend`, { p_code: c });
          ui.notify?.(
            {
              no_existe: `No hay nadie con ese código.`,
              eres_tu: `Ese es tu propio código.`,
              ya_amigos: `Ya sois amigos.`,
              amigos: `Ahora sois amigos.`,
              demasiadas: `Tienes demasiadas peticiones pendientes.`,
            }[r] ?? `Petición enviada. Cuando la acepte, podréis escribiros.`,
          );
          return r;
        } catch (e) {
          ui.notify?.(why(e));
        }
      }
      let threadTimer = 0;
      async function showThread(f) {
        view = f;
        const b = frame(f.name, () => ((view = null), clearInterval(threadTimer), showList())),
          msgs = el(`div`, ``, `msgs`);
        b.append(msgs);
        const form = el(`form`),
          input = el(`input`);
        ((input.placeholder = `Escribe a ` + f.name), (input.maxLength = 300), (input.enterKeyHint = `send`), (input.autocomplete = `off`));
        const send = el(`button`, `Enviar`);
        send.type = `submit`;
        form.append(input, send);
        panel.append(form);
        const more = el(`div`, ``, `row`);
        more.append(
          el(`span`),
          button(`Quitar amigo`, () => confirmDo(`¿Quitar a ${f.name} de tus amigos?`, () => rpc(`eg_remove`, { p_other: f.id })), !0),
          button(`Bloquear`, () => confirmDo(`¿Bloquear a ${f.name}? No podrá escribirte ni volver a pedirte amistad.`, () => rpc(`eg_block`, { p_other: f.id })), !0),
        );
        let lastId = 0;
        async function load() {
          let rows;
          try {
            rows = await rpc(`eg_thread`, { p_with: f.id });
          } catch {
            return;
          }
          if (view !== f) return;
          const top = rows.at(-1)?.id ?? 0;
          if (top === lastId) return;
          lastId = top;
          msgs.replaceChildren(
            ...rows.map((m) => {
              const t = clean(m.body, 300),
                d = el(`div`, t, `msg` + (m.mine ? ` mine` : ``));
              m.mine || E.traductor?.escribir?.(d, t, {}, (x) => clean(x, 600))?.catch(() => 0);
              return d;
            }),
          );
          rows.length || msgs.append(el(`p`, `Todavía no os habéis escrito.`, `muted`));
          (b.contains(more) || b.append(more), (b.scrollTop = b.scrollHeight), poll());
        }
        form.onsubmit = async (e) => {
          e.preventDefault();
          const t = clean(input.value, 300).trim();
          if (!t) return;
          send.disabled = !0;
          try {
            (await rpc(`eg_send`, { p_to: f.id, p_body: t }), (input.value = ``), await load());
          } catch (e) {
            ui.notify?.(why(e));
          }
          send.disabled = !1;
        };
        (clearInterval(threadTimer), (threadTimer = setInterval(() => (view === f && open ? load() : clearInterval(threadTimer)), 8e3)), load());
      }
      function confirmDo(text, fn) {
        const b = frame(`¿Seguro?`, () => showList());
        const row = el(`div`, ``, `row`);
        row.append(
          el(`span`),
          button(`Cancelar`, () => showList(), !0),
          button(`Sí`, async () => {
            try {
              await fn();
            } catch (e) {
              ui.notify?.(why(e));
            }
            ((view = null), clearInterval(threadTimer), showList());
          }),
        );
        b.append(el(`p`, text), row);
      }
      function forget() {
        confirmDo(`Dejarás de ver a tus amigos y sus mensajes en este navegador. No se borra nada: tus recuerdos y tus amigos siguen guardados, y puedes volver a activarlo cuando quieras.`, async () => {
          // La sesión no se toca: de ella cuelgan también los recuerdos de la nube («Borrar mis datos» es lo que la quita)
          ((on = !1), (profile = null), (inbox = { unread: 0, requests: 0 }), (E.amigos.code = null));
          (E.storage.set(`amigos:on`, !1), setBadge(), toggle(!1));
        });
      }

      // ---------- Avisos de mensajes nuevos ----------
      let pollAt = 0,
        busy = !1;
      async function poll() {
        if (!on || busy) return;
        busy = !0;
        try {
          const r = (await rpc(`eg_inbox`))?.[0] ?? { unread: 0, requests: 0 };
          (r.unread > inbox.unread || r.requests > inbox.requests) &&
            pollAt &&
            (ui.notify?.(r.requests > inbox.requests ? `Alguien quiere ser tu amigo.` : `Tienes un mensaje nuevo de un amigo.`), E.api?.lv?.chime?.());
          ((inbox = r), setBadge());
        } catch (e) {
          e?.lost && ((on = !1), E.storage.set(`amigos:on`, !1));
        }
        ((busy = !1), (pollAt = Date.now()));
      }
      E.bus.on(`frame`, () => {
        on && !document.hidden && Date.now() - pollAt > 30e3 && !busy && poll();
      });
      E.amigos = {
        code: null,
        get on() {
          return on;
        },
        // Desde el chat: «Añadir amigo» sobre alguien cercano que comparte su código.
        add: (c) => (CODE.test(String(c)) ? addCode(c) : Promise.resolve(null)),
      };
      // Código propio disponible enseguida si ya estaba activado.
      on && rpc(`eg_me`, { p_name: myName() }).then((r) => ((profile = r?.[0] ?? null), (E.amigos.code = profile?.code ?? null)), () => {});
    },
  });
})();
