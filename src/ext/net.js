// Evergrove · red en directo compartida por los plugins (chat, voz...)
// ------------------------------------------------------------------------------
// Una sola conexión en tiempo real para todos los plugins. Se abre cuando algún plugin
// la pide (E.net.acquire()) y se cierra cuando ya nadie la usa (release()).
//
// Cercanía: el mundo se divide en celdas de 2 × radio. Cada paseante escucha las celdas
// que tocan el cuadrado de su radio y escribe en la suya; así dos personas a menos de un
// radio siempre comparten al menos una celda. Los mensajes llevan el lugar (tierra, luna,
// un interior...) y la posición, y cada plugin filtra por distancia.
//
// Proveedores (evergrove.config.json → chat.provider):
//   "none"      sin red
//   "local"     entre pestañas del mismo navegador (para probar)
//   "supabase"  Supabase Realtime (Broadcast) por WebSocket, protocolo Phoenix v1
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;
  const cfg = { provider: `none`, radius: 40, ...(E.config.chat ?? {}) };
  const R = Math.max(10, Math.min(120, +cfg.radius || 40)),
    C = R * 2;
  const place = (p) => (p.inside ? `${p.space}~${p.interior ?? ``}${p.templo ? `-` + p.templo : ``}` : p.space + (E._lugar?.() ? `~` + E._lugar() : ``));
  const key = (p) => place(p).replace(/[^\w~-]/g, `_`);
  const cellsFor = (p) => {
    const s = new Set();
    for (const dx of [-R, R]) for (const dz of [-R, R]) s.add(`${key(p)}:${Math.floor((p.x + dx) / C)}:${Math.floor((p.z + dz) / C)}`);
    return [...s];
  };
  const ownCell = (p) => `${key(p)}:${Math.floor(p.x / C)}:${Math.floor(p.z / C)}`;

  const providers = {
    local() {
      let ch = null;
      return {
        open(emit) {
          try {
            ch = new BroadcastChannel(`evergrove-net`);
            ch.onmessage = (e) => emit(e.data.ev, e.data.payload);
          } catch {}
          emit(`status`, { online: !!ch });
        },
        join() {},
        send(ev, payload) {
          try {
            ch?.postMessage({ ev, payload });
          } catch {}
        },
        close() {
          (ch?.close(), (ch = null));
        },
      };
    },
    supabase() {
      let ws = null,
        ref = 0,
        beat = 0,
        emit = () => {},
        joined = new Set(),
        want = new Set(),
        retry = 0,
        closed = !1;
      const host = new URL(cfg.url).host,
        scheme = cfg.url.startsWith(`http://`) ? `ws` : `wss`,
        // Esencial: «copias» de cada zona para mucha gente. Con "chat": { "shards": 4 } cada
        // navegador cae siempre en la misma copia (según su identidad) y solo ve a los de ella.
        shards = Math.max(1, Math.min(32, +cfg.shards || 1)),
        shard = shards > 1 ? [...String(E.storage.get(`chat:me`)?.id ?? Math.random())].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % shards : 0,
        topic = (c) => `realtime:evergrove:${shards > 1 ? `s${shard}:` : ``}${c}`,
        push = (t, event, payload) => ws?.readyState === 1 && ws.send(JSON.stringify({ topic: t, event, payload, ref: String(++ref) }));
      function sync() {
        for (const c of [...joined]) want.has(c) || (push(topic(c), `phx_leave`, {}), joined.delete(c));
        for (const c of want)
          joined.has(c) ||
            (push(topic(c), `phx_join`, { config: { broadcast: { ack: !1, self: !1 }, presence: { key: `` }, private: !1 } }), joined.add(c));
      }
      function connect() {
        if (closed) return;
        ws = new WebSocket(`${scheme}://${host}/realtime/v1/websocket?apikey=${encodeURIComponent(cfg.anonKey)}&vsn=1.0.0`);
        ws.onopen = () => {
          ((retry = 0), joined.clear(), sync(), clearInterval(beat));
          beat = setInterval(() => push(`phoenix`, `heartbeat`, {}), 25e3);
          emit(`status`, { online: !0 });
        };
        ws.onmessage = (m) => {
          let d;
          try {
            d = JSON.parse(m.data);
          } catch {
            return;
          }
          d.event === `broadcast` && d.payload?.type === `broadcast` && emit(d.payload.event, d.payload.payload);
        };
        ws.onclose = () => {
          (clearInterval(beat), emit(`status`, { online: !1 }));
          closed || setTimeout(connect, Math.min(30e3, 1500 * 2 ** retry++));
        };
      }
      return {
        open(e) {
          ((emit = e), (closed = !1), connect());
        },
        join(cells) {
          ((want = new Set(cells)), ws?.readyState === 1 && sync());
        },
        send(ev, payload, cells) {
          for (const c of cells) push(topic(c), `broadcast`, { type: `broadcast`, event: ev, payload });
        },
        close() {
          ((closed = !0), clearInterval(beat), ws?.close(), (ws = null), joined.clear());
        },
      };
    },
  };
  const make = providers[cfg.provider];
  const usable = !!make && (cfg.provider !== `supabase` || !!(cfg.url && cfg.anonKey));
  const handlers = new Map();
  let t = null,
    users = 0,
    online = !1,
    cells = [],
    player = null;
  const emit = (ev, payload) => {
    if (ev === `status`) online = !!payload?.online;
    for (const fn of handlers.get(ev) ?? []) {
      try {
        fn(payload);
      } catch (e) {
        console.warn(`[Evergrove net]`, ev, e);
      }
    }
  };
  E.net = {
    available: usable,
    provider: cfg.provider,
    radius: R,
    place,
    cellsFor,
    ownCell,
    get online() {
      return online;
    },
    on(ev, fn) {
      let s = handlers.get(ev);
      s || handlers.set(ev, (s = new Set()));
      s.add(fn);
      return () => s.delete(fn);
    },
    acquire() {
      if (!usable) return !1;
      if (users++ === 0) ((t = make()), t.open(emit), (cells = []));
      return !0;
    },
    release() {
      if (users > 0 && --users === 0) (t?.close(), (t = null), (online = !1), (cells = []));
    },
    // scope: `own` (solo mi celda, lo normal) o `near` (todas las que escucho)
    send(ev, payload, scope = `own`) {
      if (!t || !player) return;
      t.send(ev, payload, scope === `near` ? cells : [ownCell(player)]);
    },
  };
  E.bus.on(`frame`, ({ player: p }) => {
    player = p;
    if (!t) return;
    const nc = cellsFor(p);
    nc.join() !== cells.join() && ((cells = nc), t.join(cells));
  });
})();
