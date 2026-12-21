// Plugin: chat de cercanía
// ------------------------------------------------------------------------------
// Permite hablar por escrito con quien pasea cerca (por defecto, a menos de 40 m).
// Cada paseante aparece para los demás como un farolillo con su nombre.
//
// Privacidad: no hay cuentas. Cada navegador tiene un identificador aleatorio y un
// nombre de paseante que elige la persona. Solo se envían ese nombre, la posición
// redondeada en el mundo y los mensajes, y solo mientras el chat está activado.
// Nada se guarda en ningún servidor: los mensajes viajan en directo y se olvidan.
//
// Moderación básica (en el propio navegador): mensajes cortos, sin enlaces, correos
// ni teléfonos, palabras malsonantes tapadas, límite de mensajes por minuto, y botón
// para silenciar a una persona. Para moderación en servidor, ver LAVADO.md.
//
// Conexión: la elige evergrove.config.json → chat.provider:
//   "none"      sin chat (no aparece el botón)
//   "local"     entre pestañas del mismo navegador (para probar sin servicio)
//   "supabase"  Supabase Realtime (Broadcast), con chat.url y chat.anonKey
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;

  // ---------- Texto seguro ----------
  const BAD = [
    `puta`, `puto`, `mierda`, `gilipollas`, `cabron`, `cabrón`, `joder`, `coño`, `polla`, `pollas`, `follar`,
    `zorra`, `maricon`, `maricón`, `subnormal`, `imbecil`, `imbécil`, `idiota`, `capullo`, `hostia`, `carallo`,
    `merda`, `fuck`, `shit`, `bitch`, `cunt`, `nigger`, `faggot`, `retard`, `whore`, `asshole`,
  ];
  const badRe = new RegExp(`(^|[^\\p{L}])(${BAD.join(`|`)})(?=$|[^\\p{L}])`, `giu`);
  function clean(raw, max = 140) {
    let t = String(raw ?? ``)
      .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ` `)
      .replace(/\s+/g, ` `)
      .trim();
    t = t
      .replace(/\b(?:https?:\/\/|www\.)\S+/gi, `···`)
      .replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, `···`)
      .replace(/\b[a-z0-9-]+\.(?:com|es|net|org|io|gal|me|ly|gg|app|link|xyz|info)\b\S*/gi, `···`)
      .replace(/(?:\+?\d[\s.-]?){7,}/g, `···`)
      .replace(/@\w{2,}/g, `···`);
    for (let i = 0; i < 3; i++) t = t.replace(badRe, (m, a, w) => a + w[0] + `•`.repeat(Math.max(1, w.length - 1)));
    return [...t].slice(0, max).join(``);
  }
  const cleanName = (n) => clean(n, 20).replace(/···/g, ``).trim() || null;

  // ---------- Identidad local (sin cuentas) ----------
  const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, `0`)).join(``);
  const me = E.storage.get(`chat:me`) ?? { id: hex(8), name: `Paseante ` + hex(2).toUpperCase() };
  E.storage.set(`chat:me`, me);
  const hue = (id) => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  const muted = new Set(E.storage.get(`chat:muted`, []));

  // ---------- Límite de mensajes ----------
  const sent = [];
  function allowed() {
    const now = Date.now();
    while (sent.length && now - sent[0] > 60e3) sent.shift();
    if (sent.length && now - sent[sent.length - 1] < 2000) return `Espera un momento antes de escribir otra vez.`;
    if (sent.length >= 8) return `Has escrito mucho seguido. Espera un minuto.`;
    sent.push(now);
    return null;
  }

  // ---------- Transportes ----------
  const transports = {
    local() {
      let ch = null,
        handler = () => {};
      return {
        name: `local`,
        open(onEvent) {
          handler = onEvent;
          try {
            ch = new BroadcastChannel(`evergrove-chat`);
            ch.onmessage = (e) => handler(e.data);
          } catch {}
          return Promise.resolve();
        },
        join() {},
        send(ev, payload, cells) {
          try {
            ch?.postMessage({ ev, payload, cells });
          } catch {}
        },
        close() {
          ch?.close();
          ch = null;
        },
      };
    },
    // Supabase Realtime (Broadcast) sobre WebSocket, sin librerías: protocolo Phoenix v1.
    supabase(cfg) {
      let ws = null,
        ref = 0,
        beat = 0,
        handler = () => {},
        joined = new Set(),
        want = new Set(),
        retry = 0,
        closed = !1;
      const host = new URL(cfg.url).host,
        scheme = cfg.url.startsWith(`http://`) ? `ws` : `wss`;
      const topic = (c) => `realtime:evergrove:${c}`;
      const push = (t, event, payload) => ws?.readyState === 1 && ws.send(JSON.stringify({ topic: t, event, payload, ref: String(++ref) }));
      function sync() {
        for (const c of joined) if (!want.has(c)) (push(topic(c), `phx_leave`, {}), joined.delete(c));
        for (const c of want)
          if (!joined.has(c))
            (push(topic(c), `phx_join`, { config: { broadcast: { ack: !1, self: !1 }, presence: { key: `` }, private: !1 } }),
              joined.add(c));
      }
      function connect() {
        if (closed) return;
        ws = new WebSocket(`${scheme}://${host}/realtime/v1/websocket?apikey=${encodeURIComponent(cfg.anonKey)}&vsn=1.0.0`);
        ws.onopen = () => {
          retry = 0;
          joined.clear();
          sync();
          clearInterval(beat);
          beat = setInterval(() => push(`phoenix`, `heartbeat`, {}), 25e3);
          handler({ ev: `status`, payload: { online: !0 } });
        };
        ws.onmessage = (m) => {
          let d;
          try {
            d = JSON.parse(m.data);
          } catch {
            return;
          }
          if (d.event === `broadcast` && d.payload?.type === `broadcast`) handler({ ev: d.payload.event, payload: d.payload.payload });
        };
        ws.onclose = () => {
          clearInterval(beat);
          handler({ ev: `status`, payload: { online: !1 } });
          closed || setTimeout(connect, Math.min(30e3, 1500 * 2 ** retry++));
        };
      }
      return {
        name: `supabase`,
        open(onEvent) {
          handler = onEvent;
          closed = !1;
          connect();
          return Promise.resolve();
        },
        join(cells) {
          want = new Set(cells);
          ws?.readyState === 1 && sync();
        },
        send(ev, payload, cells) {
          for (const c of cells) push(topic(c), `broadcast`, { type: `broadcast`, event: ev, payload });
        },
        close() {
          closed = !0;
          clearInterval(beat);
          ws?.close();
          ws = null;
          joined.clear();
        },
      };
    },
  };

  const cfg = { provider: `none`, radius: 40, maxLength: 140, ...(E.config.chat ?? {}) };
  const make = transports[cfg.provider];
  if (!make || (cfg.provider === `supabase` && !(cfg.url && cfg.anonKey))) return;

  // ---------- Celdas de cercanía ----------
  // El mundo se divide en celdas de 2 × radio. Cada paseante escucha las celdas que
  // tocan el cuadrado de su radio (de 1 a 4) y escribe en la suya, así dos personas a
  // menos de un radio siempre comparten al menos una celda.
  const R = Math.max(10, Math.min(120, +cfg.radius || 40)),
    C = R * 2;
  const placeKey = (p) => (p.inside ? `${p.space}~${p.interior ?? ``}` : p.space);
  function cellsFor(p) {
    const k = placeKey(p).replace(/[^\w~-]/g, `_`),
      s = new Set();
    for (const dx of [-R, R]) for (const dz of [-R, R]) s.add(`${k}:${Math.floor((p.x + dx) / C)}:${Math.floor((p.z + dz) / C)}`);
    return [...s];
  }
  const ownCell = (p) => `${placeKey(p).replace(/[^\w~-]/g, `_`)}:${Math.floor(p.x / C)}:${Math.floor(p.z / C)}`;

  E.use({
    id: `chat-cercania`,
    setup(E) {
      const T3 = E.three();
      const ui = E.ui;
      if (!T3 || !ui) return;
      const t = make(cfg);
      let on = E.storage.get(`chat:on`, !1),
        online = !1,
        cells = [],
        lastPos = null,
        lastSend = -1e9,
        last = { x: 1e9, z: 1e9 },
        player = null;
      const peers = new Map(); // id → { name, hue, x, y, z, tx, ty, tz, place, seen, node, label, bubble, bubbleUntil }

      // ---------- Farolillos de los demás ----------
      const world = new T3.Group();
      world.name = `Paseantes cercanos`;
      E.world.add(world);
      const sphere = new T3.SphereGeometry(0.13, 12, 8),
        halo = (() => {
          const c = document.createElement(`canvas`);
          c.width = c.height = 64;
          const g = c.getContext(`2d`),
            r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
          (r.addColorStop(0, `rgba(255,236,190,.9)`), r.addColorStop(0.4, `rgba(255,210,140,.35)`), r.addColorStop(1, `rgba(255,200,120,0)`));
          ((g.fillStyle = r), g.fillRect(0, 0, 64, 64));
          const tx = new T3.CanvasTexture(c);
          tx.colorSpace = T3.SRGB;
          return tx;
        })();
      function textSprite(text, opts = {}) {
        const c = document.createElement(`canvas`),
          g = c.getContext(`2d`),
          f = opts.size ?? 26;
        g.font = `600 ${f}px Georgia, serif`;
        const lines = wrap(g, text, opts.width ?? 420),
          w = Math.min(460, Math.max(...lines.map((l) => g.measureText(l).width)) + 28),
          h = lines.length * (f + 8) + 18;
        ((c.width = Math.ceil(w)), (c.height = Math.ceil(h)));
        g.font = `600 ${f}px Georgia, serif`;
        g.fillStyle = opts.bg ?? `rgba(250,247,234,.92)`;
        g.beginPath();
        g.roundRect(1, 1, c.width - 2, c.height - 2, 14);
        g.fill();
        g.fillStyle = opts.color ?? `#153c33`;
        g.textAlign = `center`;
        lines.forEach((l, i) => g.fillText(l, c.width / 2, 12 + f + i * (f + 8) - 4));
        const tx = new T3.CanvasTexture(c);
        tx.colorSpace = T3.SRGB;
        const s = new T3.Sprite(new T3.SpriteMaterial({ map: tx, transparent: !0, depthWrite: !1 }));
        const k = opts.scale ?? 0.0042;
        s.scale.set(c.width * k, c.height * k, 1);
        s.renderOrder = 20;
        return s;
      }
      function wrap(g, text, max) {
        const out = [];
        let line = ``;
        for (const w of text.split(` `)) {
          const tryLine = line ? line + ` ` + w : w;
          if (g.measureText(tryLine).width > max && line) (out.push(line), (line = w));
          else line = tryLine;
        }
        return (line && out.push(line), out.slice(0, 4));
      }
      function dispose(o) {
        o.traverse?.((n) => {
          (n.geometry && n.geometry !== sphere && n.geometry.dispose(), n.material?.map && n.material.map !== halo && n.material.map.dispose(), n.material?.dispose?.());
        });
      }
      function peerNode(p) {
        const g = new T3.Group(),
          col = new T3.Color().setHSL(p.hue / 360, 0.55, 0.7),
          lamp = new T3.Mesh(sphere, new T3.MeshBasicMaterial({ color: col })),
          glow = new T3.Sprite(new T3.SpriteMaterial({ map: halo, color: col, transparent: !0, depthWrite: !1, blending: 2 }));
        ((lamp.position.y = 1.15), glow.position.set(0, 1.15, 0), glow.scale.setScalar(1.1));
        const label = textSprite(p.name, { size: 22, bg: `rgba(21,60,51,.78)`, color: `#faf7ea`, scale: 0.0036 });
        label.position.y = 1.62;
        g.add(lamp, glow, label);
        p.label = label;
        return g;
      }
      function say(p, text) {
        if (p.bubble) (p.node.remove(p.bubble), dispose(p.bubble));
        p.bubble = textSprite(text, { size: 24, width: 380 });
        p.bubble.position.y = 2.15 + p.bubble.scale.y / 2;
        p.node.add(p.bubble);
        p.bubbleUntil = performance.now() + 7000;
      }

      // ---------- Interfaz ----------
      const css = document.createElement(`style`);
      css.textContent = `
.lv-chat{position:absolute;z-index:4;left:var(--edge-left,16px);bottom:calc(max(18px,var(--inset-bottom,0px)) + 88px);width:min(340px,calc(100vw - 32px));display:flex;flex-direction:column;gap:6px;pointer-events:none;font:15px/1.35 Georgia,serif;color:var(--ink,#153c33)}
.lv-chat>*{pointer-events:auto}
.lv-chat-log{display:flex;flex-direction:column;gap:4px;max-height:34vh;overflow:hidden;pointer-events:none}
.lv-chat-line{background:rgba(250,247,234,.86);border-radius:12px;padding:5px 10px;box-shadow:0 1px 6px rgba(0,0,0,.08);transition:opacity 1.2s;width:fit-content;max-width:100%;overflow-wrap:anywhere}
.lv-chat-line b{font-weight:600;margin-right:6px;cursor:pointer;pointer-events:auto}
.lv-chat-line.fade{opacity:0}
.lv-chat-line.note{background:rgba(21,60,51,.78);color:#faf7ea;font-size:13px}
.lv-chat-form{display:flex;gap:6px;background:rgba(250,247,234,.94);border-radius:16px;padding:6px;box-shadow:0 2px 10px rgba(0,0,0,.12)}
.lv-chat-form input{flex:1;min-width:0;border:0;background:transparent;font:inherit;color:inherit;padding:4px 6px;outline:none}
.lv-chat-form button,.lv-chat-card button{border:0;border-radius:12px;padding:6px 12px;font:inherit;background:var(--ink,#153c33);color:#faf7ea;cursor:pointer}
.lv-chat-form button.ghost,.lv-chat-card button.ghost{background:transparent;color:inherit}
.lv-chat-card{background:rgba(250,247,234,.96);border-radius:16px;padding:12px 14px;box-shadow:0 2px 12px rgba(0,0,0,.14);display:flex;flex-direction:column;gap:8px}
.lv-chat-card p{margin:0;font-size:14px}
.lv-chat-card input{border:1px solid var(--line,#d7d7c1);border-radius:10px;padding:6px 8px;font:inherit;background:#fff}
.lv-chat-card .row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.lv-chat-count{font-size:12px;opacity:.75;padding-left:4px}
.tool.lv-chat-on{background:var(--ink,#153c33);color:#faf7ea}
`;
      document.head.append(css);
      const box = ui.el(`div`, ``, `lv-chat`),
        log = ui.el(`div`, ``, `lv-chat-log`),
        count = ui.el(`div`, ``, `lv-chat-count`),
        form = ui.el(`form`, ``, `lv-chat-form`),
        input = ui.el(`input`),
        send = ui.el(`button`, `Enviar`),
        more = ui.el(`button`, `···`, `ghost`);
      ((input.maxLength = cfg.maxLength), (input.placeholder = `Escribe a quien esté cerca`), (input.enterKeyHint = `send`), (input.autocomplete = `off`));
      ((send.type = `submit`), (more.type = `button`), (more.title = `Ajustes del chat`));
      form.append(input, send, more);
      box.append(log, count, form);
      box.hidden = !0;
      ui.app.append(box);
      const btn = ui.button(`Charlar`, () => toggle(), `chat`, `tool`);
      btn.title = `Charlar con quien esté cerca`;
      ui.railLeft.append(btn);
      // No mover al personaje mientras se escribe.
      for (const ev of [`keydown`, `keyup`, `keypress`]) input.addEventListener(ev, (e) => e.stopPropagation());

      function line(html, cls = ``) {
        const d = ui.el(`div`, ``, `lv-chat-line ` + cls);
        typeof html === `string` ? (d.textContent = html) : d.append(...html);
        log.append(d);
        while (log.children.length > 7) log.firstChild.remove();
        setTimeout(() => d.classList.add(`fade`), 45e3);
        setTimeout(() => d.remove(), 47e3);
        return d;
      }
      function nameTag(p) {
        const b = ui.el(`b`, p.name);
        b.style.color = `hsl(${p.hue} 45% 32%)`;
        b.title = `Silenciar a ` + p.name;
        b.onclick = () => askMute(p);
        return b;
      }
      function card(text, buttons) {
        const c = ui.el(`div`, ``, `lv-chat-card`);
        c.append(...(Array.isArray(text) ? text : [ui.el(`p`, text)]));
        const row = ui.el(`div`, ``, `row`);
        for (const [label, fn, ghost] of buttons) {
          const b = ui.el(`button`, label, ghost ? `ghost` : ``);
          b.type = `button`;
          b.onclick = () => (c.remove(), fn?.());
          row.append(b);
        }
        c.append(row);
        box.insertBefore(c, form);
        return c;
      }
      function askMute(p) {
        card(`¿Silenciar a ${p.name}? Dejarás de ver sus mensajes y su farolillo.`, [
          [`Cancelar`, null, !0],
          [
            `Silenciar`,
            () => {
              (muted.add(p.id), E.storage.set(`chat:muted`, [...muted]), drop(p.id), line(`Has silenciado a ${p.name}.`, `note`));
            },
          ],
        ]);
      }
      function settings() {
        const name = ui.el(`input`);
        ((name.value = me.name), (name.maxLength = 20));
        for (const ev of [`keydown`, `keyup`, `keypress`]) name.addEventListener(ev, (e) => e.stopPropagation());
        card(
          [ui.el(`p`, `Tu nombre de paseante (no pongas tu nombre real si no quieres):`), name],
          [
            [`Desactivar chat`, () => setOn(!1), !0],
            [muted.size ? `Quitar silencios (${muted.size})` : `Sin silencios`, () => (muted.clear(), E.storage.set(`chat:muted`, [])), !0],
            [
              `Guardar`,
              () => {
                const n = cleanName(name.value);
                n && ((me.name = n), E.storage.set(`chat:me`, me), line(`Ahora eres ${n}.`, `note`), (lastSend = -1e9));
              },
            ],
          ],
        );
      }
      more.onclick = settings;
      function toggle() {
        if (!on) return consent();
        box.hidden = !box.hidden;
        box.hidden || input.focus();
      }
      function consent() {
        box.hidden = !1;
        card(
          `Charla por escrito con quien pasee a menos de ${R} m. Verán tu nombre de paseante (${me.name}), un farolillo donde estás y lo que escribas. No se guarda nada y puedes desactivarlo cuando quieras.`,
          [
            [`Ahora no`, () => (box.hidden = !0), !0],
            [`Activar`, () => setOn(!0)],
          ],
        );
      }
      function setOn(v) {
        on = v;
        E.storage.set(`chat:on`, v);
        btn.classList.toggle(`lv-chat-on`, v);
        if (v) {
          t.open(receive);
          ((cells = []), (lastSend = -1e9));
          box.hidden = !1;
          line(`Chat activado. Escribe a quien tengas cerca.`, `note`);
          input.focus();
        } else {
          t.send(`bye`, { id: me.id }, cells);
          t.close();
          for (const id of [...peers.keys()]) drop(id);
          ((box.hidden = !0), (online = !1));
        }
      }
      form.onsubmit = (e) => {
        e.preventDefault();
        const text = clean(input.value, cfg.maxLength);
        if (!text || !player) return;
        const wait = allowed();
        if (wait) return line(wait, `note`);
        input.value = ``;
        t.send(`msg`, { id: me.id, name: me.name, text, x: Math.round(player.x), z: Math.round(player.z), place: placeKey(player) }, [ownCell(player)]);
        line([nameTag({ id: me.id, name: me.name, hue: hue(me.id) }), document.createTextNode(text)]);
        E.bus.emit(`chat:sent`, { text });
      };

      // ---------- Recibir ----------
      function receive({ ev, payload: d }) {
        if (ev === `status`) return void (online = !!d.online);
        if (!d || typeof d !== `object` || d.id === me.id || muted.has(d.id) || typeof d.id !== `string` || d.id.length > 32) return;
        if (ev === `bye`) return drop(d.id);
        if (!player || d.place !== placeKey(player)) return;
        const x = +d.x,
          z = +d.z;
        if (!Number.isFinite(x) || !Number.isFinite(z)) return;
        const dist = Math.hypot(x - player.x, z - player.z);
        if (dist > R * 1.6) return drop(d.id);
        let p = peers.get(d.id);
        const name = cleanName(d.name) ?? `Paseante`;
        if (!p) {
          if (peers.size >= 24) return;
          p = { id: d.id, name, hue: hue(d.id), x, z, y: player.y, tx: x, tz: z, ty: +d.y || 0, seen: 0 };
          p.node = peerNode(p);
          p.node.position.set(x, p.ty, z);
          world.add(p.node);
          peers.set(d.id, p);
        } else if (name !== p.name) {
          ((p.name = name), p.node.remove(p.label), dispose(p.label));
          const l = textSprite(name, { size: 22, bg: `rgba(21,60,51,.78)`, color: `#faf7ea`, scale: 0.0036 });
          ((l.position.y = 1.62), p.node.add(l), (p.label = l));
        }
        ((p.tx = x), (p.tz = z), Number.isFinite(+d.y) && (p.ty = +d.y), (p.seen = performance.now()));
        if (ev === `msg` && dist <= R * 1.15) {
          const text = clean(d.text, cfg.maxLength);
          text && (line([nameTag(p), document.createTextNode(text)]), say(p, text), E.bus.emit(`chat:message`, { from: p.name, text }));
        }
      }
      function drop(id) {
        const p = peers.get(id);
        if (!p) return;
        (world.remove(p.node), dispose(p.node), peers.delete(id));
      }

      // ---------- Cada fotograma ----------
      let acc = 0;
      E.bus.on(`frame`, ({ dt, player: pl }) => {
        player = pl;
        if (!on) return;
        const now = performance.now();
        for (const p of peers.values()) {
          const k = 1 - Math.exp(-dt * 6);
          p.node.position.x += (p.tx - p.node.position.x) * k;
          p.node.position.y += (p.ty - p.node.position.y) * k;
          p.node.position.z += (p.tz - p.node.position.z) * k;
          p.node.children[0].position.y = 1.15 + Math.sin(now / 600 + p.hue) * 0.05;
          if (p.bubble && now > p.bubbleUntil) (p.node.remove(p.bubble), dispose(p.bubble), (p.bubble = null));
          if (now - p.seen > 15e3) drop(p.id);
        }
        if ((acc += dt) < 0.5) return;
        acc = 0;
        const nc = cellsFor(pl);
        if (nc.join() !== cells.join()) ((cells = nc), t.join(cells));
        const moved = Math.hypot(pl.x - last.x, pl.z - last.z);
        if ((moved > 0.8 && now - lastSend > 1200) || now - lastSend > 6000) {
          ((last = { x: pl.x, z: pl.z }), (lastSend = now));
          t.send(`pos`, { id: me.id, name: me.name, x: Math.round(pl.x * 10) / 10, y: Math.round(pl.y * 10) / 10, z: Math.round(pl.z * 10) / 10, place: placeKey(pl) }, [ownCell(pl)]);
        }
        count.textContent = peers.size ? (peers.size === 1 ? `1 paseante cerca` : `${peers.size} paseantes cerca`) : online || t.name === `local` ? `Nadie cerca ahora mismo` : `Conectando…`;
      });
      E.bus.on(`space`, () => {
        for (const id of [...peers.keys()]) drop(id);
        cells = [];
      });
      addEventListener(`pagehide`, () => on && t.send(`bye`, { id: me.id }, cells));
      on && setOn(!0);
      (box.hidden = !0);
      E.settings.add(() => [
        ui.toggle(`Chat de cercanía`, on, (v) => (v ? (ui.close?.(), consent()) : setOn(!1))),
      ]);
      // Para pruebas y para otros plugins.
      E.chat = { clean, cellsFor, receive, peers, setOn, get on() { return on; } };
    },
  });
})();
