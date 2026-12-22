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
// La conexión la da src/ext/net.js (evergrove.config.json → chat.provider). Sin red
// configurada, el botón no aparece.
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
  // Compartido con otros plugins (p. ej. «amigos») para usar el mismo filtro de texto.
  E.textoSeguro = { clean, cleanName };

  // ---------- Identidad local (sin cuentas) ----------
  const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, `0`)).join(``);
  const me = E.storage.get(`chat:me`) ?? { id: hex(8), name: `Paseante ` + hex(2).toUpperCase() };
  E.storage.set(`chat:me`, me);
  const hue = (id) => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  const muted = new Set(E.storage.get(`chat:muted`, []));
  // Cada cuánto se envía la posición al andar. Con un servicio real se espacia más para no
  // gastar la cuota de mensajes (los demás ven el movimiento suavizado igualmente).
  // Esencial: con Supabase, 1,2 s andando y un latido cada 15 s parado; más espaciado si hay mucha gente cerca.
  const posMs = E.config.chat?.posInterval ?? (E.net?.provider === `supabase` ? 1200 : 280);
  let needHi = 0;
  let sound = E.storage.get(`chat:sound`, !0),
    lastChime = -1e9,
    lastRel = -1e9;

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

  const cfg = { radius: 40, maxLength: 140, ...(E.config.chat ?? {}) };
  if (!E.net?.available) return;
  const R = E.net.radius,
    placeKey = E.net.place;

  E.use({
    id: `chat-cercania`,
    setup(E) {
      const T3 = E.three();
      const ui = E.ui;
      if (!T3 || !ui) return;
      let on = E.storage.get(`chat:on`, !1),
        lastSend = -1e9,
        last = { x: 1e9, z: 1e9 },
        player = null;
      // Si el juego sabe dibujar a otros paseantes (api.receive), se ven con su figura
      // y su ropa, andando; si no, como farolillos.
      const avatars = typeof E.api?.receive === `function` && typeof E.api?.location === `function`;
      const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
      function myState() {
        const l = E.api.location(),
          r = (a) => (Array.isArray(a) ? a.slice(0, 3).map((v) => Math.round(num(v) * 100) / 100) : [0, 0, 0]);
        return { zone: String(l.zone ?? ``).slice(0, 40), p: r(l.p), d: r(l.d), s: Math.round(num(l.s) * 10) / 10, gesture: l.gesture ?? ``, air: !!l.air, outfit: num(E.api.outfit?.()?.outfit, 0) | 0 };
      }
      function readState(st) {
        if (!st || typeof st !== `object`) return null;
        const v3 = (a) => (Array.isArray(a) && a.length === 3 && a.every((v) => Number.isFinite(+v)) ? a.map(Number) : null),
          p = v3(st.p),
          d = v3(st.d);
        if (!p || !d) return null;
        return {
          zone: String(st.zone ?? ``).slice(0, 40),
          p,
          d,
          s: Math.max(0, Math.min(15, num(st.s))),
          gesture: /^[a-z]{0,12}$/.test(st.gesture ?? ``) ? (st.gesture ?? ``) : ``,
          air: !!st.air,
          outfit: Math.max(0, Math.min(40, num(st.outfit) | 0)),
        };
      }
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
.lv-chat-form{flex-wrap:wrap}.lv-chat-quick{flex-basis:100%;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}.lv-chat-quick::-webkit-scrollbar{display:none}
.lv-chat-form .lv-chat-quick button{background:transparent;color:inherit;border:1px solid var(--line,#d7d7c1);border-radius:999px;padding:3px 10px;font-size:13px;white-space:nowrap}
.tool.lv-chat-on{background:var(--ink,#153c33);color:#faf7ea}
.lv-chat[hidden],.lv-chat [hidden]{display:none!important}
body.cine .lv-chat{display:none!important}
@media (pointer:coarse){.lv-chat{bottom:calc(max(84px,80px + var(--inset-bottom,0px)) + 118px);width:min(300px,calc(100vw - 32px))}.lv-chat-log{max-height:22vh}.lv-chat-form input{font-size:16px}}
@media (pointer:coarse) and (max-height:520px){.lv-chat{bottom:max(10px,var(--inset-bottom,0px));left:calc(var(--edge-left,16px) + 118px);width:min(300px,calc(100vw - var(--edge-left,16px) - var(--edge-right,16px) - 190px))}.lv-chat-log{max-height:16vh}}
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
      // Frases rápidas para quien no quiere teclear (sobre todo en el móvil).
      const quick = ui.el(`div`, ``, `lv-chat-quick`);
      for (const t of cfg.quick ?? [`Hola`, `Qué bonito`, `Un abrazo`, `Te acompaño`, `Buen paseo`]) {
        const b = ui.el(`button`, t);
        ((b.type = `button`), (b.onclick = () => ((input.value = E.t?.(t) ?? t), form.requestSubmit ? form.requestSubmit() : form.onsubmit({ preventDefault() {} }))));
        quick.append(b);
      }
      form.append(quick, input, send, more);
      // Lectores de pantalla: anunciar los mensajes nuevos sin interrumpir.
      log.setAttribute?.(`aria-live`, `polite`);
      box.append(log, count, form);
      box.hidden = !0;
      ui.app.append(box);
      const btn = ui.button(`Charlar`, () => toggle(), `chat`, `tool`);
      btn.title = `Charlar con quien esté cerca`;
      ui.railLeft.append(btn);
      // El juego ya ignora las teclas que se pulsan dentro de un campo de texto.
      // Intro abre el chat para escribir; Escape lo cierra.
      addEventListener(`keydown`, (e) => {
        if (!on || e.repeat) return;
        const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? ``);
        e.code === `Enter` && !typing && form.hidden && (openForm(), e.preventDefault());
        e.code === `Escape` && document.activeElement === input && (input.blur(), (form.hidden = !0));
      });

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
        b.title = `Añadir como amigo o silenciar a ` + p.name;
        b.onclick = () => askMute(p);
        return b;
      }
      function card(text, buttons) {
        for (const v of box.querySelectorAll(`.lv-chat-card`)) v.remove(); // una sola tarjeta a la vez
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
        const fp = peers.get(p.id);
        card(`${p.name}: puedes añadirle como amigo o silenciarle (dejarás de ver sus mensajes y su farolillo).`, [
          [`Cancelar`, null, !0],
          ...(fp?.fc && E.amigos && fp.fc !== E.amigos.code ? [[`Añadir amigo`, () => E.amigos.add(fp.fc), !0]] : []),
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
        card(
          [ui.el(`p`, `Tu nombre de paseante (no pongas tu nombre real si no quieres):`), name],
          [
            [`Desactivar chat`, () => setOn(!1), !0],
            [muted.size ? `Quitar silencios (${muted.size})` : `Sin silencios`, () => (muted.clear(), E.storage.set(`chat:muted`, [])), !0],
            ...(E.sitio?.here() ? [[`Copiar enlace a este sitio`, shareHere, !0]] : []),
            [sound ? `Silenciar avisos` : `Activar avisos`, () => ((sound = !sound), E.storage.set(`chat:sound`, sound), line(sound ? `Sonará una campanita suave al llegar un mensaje.` : `Los mensajes llegarán sin sonido.`, `note`)), !0],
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
      // Enlace para quedar aquí con alguien: quien lo abra aparece en este punto.
      function shareHere() {
        const url = E.sitio?.link();
        if (!url) return;
        const show = () => {
          const d = line(`Comparte este enlace para quedar aquí: ${url}`, `note`);
          ((d.style.pointerEvents = `auto`), (d.style.userSelect = `text`));
        };
        try {
          navigator.clipboard.writeText(url).then(() => line(`Enlace copiado. Quien lo abra aparecerá aquí.`, `note`), show);
        } catch {
          show();
        }
      }
      function toggle() {
        if (!on) return consent();
        form.hidden ? openForm() : ((form.hidden = !0), (count.hidden = !0));
      }
      // Los mensajes que llegan se ven siempre; el campo para escribir se abre al pulsar.
      function openForm() {
        ((box.hidden = !1), (form.hidden = !1), (count.hidden = !1), input.focus());
      }
      // En el móvil, el teclado en pantalla puede tapar el campo: mientras se escribe, el
      // chat sube justo por encima del teclado (visualViewport) y vuelve a su sitio al salir.
      const vv = globalThis.visualViewport;
      if (vv) {
        const lift = () => {
          const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop);
          box.style.bottom = document.activeElement === input && kb > 80 ? `${kb + 10}px` : ``;
        };
        (vv.addEventListener(`resize`, lift), vv.addEventListener(`scroll`, lift));
        (input.addEventListener(`focus`, () => setTimeout(lift, 250)), input.addEventListener(`blur`, () => (box.style.bottom = ``)));
      }
      function consent() {
        box.hidden = !1;
        card(
          `Charla por escrito con quien pasee a menos de ${R} m. Verán tu nombre de paseante (${me.name}), un farolillo donde estás y lo que escribas. No se guarda nada y puedes desactivarlo cuando quieras.`,
          [
            [`Ahora no`, () => (box.hidden = !on), !0],
            [`Activar`, () => setOn(!0)],
          ],
        );
      }
      function setOn(v) {
        on = v;
        E.storage.set(`chat:on`, v);
        btn.classList.toggle(`lv-chat-on`, v);
        if (v) {
          E.net.acquire();
          lastSend = -1e9;
          // Al entrar, pedir a quien ya esté cerca que diga dónde está (sin esperar a que se mueva).
          needHi = performance.now() + 900;
          line(`Chat activado. Escribe a quien tengas cerca.`, `note`);
          openForm();
        } else {
          E.net.send(`bye`, { id: me.id }, `near`);
          E.net.release();
          avatars && setTimeout(feedAvatars, 0);
          for (const id of [...peers.keys()]) drop(id);
          box.hidden = !0;
          btn.caption && (btn.caption.textContent = `Charlar`);
        }
      }
      form.onsubmit = async (e) => {
        e.preventDefault();
        const text = clean(input.value, cfg.maxLength);
        if (!text || !player) return;
        const wait = allowed();
        if (wait) return line(wait, `note`);
        input.value = ``;
        // Quien no puede traducir en su navegador recibe el mensaje ya traducido, si el mío sabe
        const tx = E.traductor;
        line([nameTag({ id: me.id, name: me.name, hue: hue(me.id) }), document.createTextNode(text)]);
        const faltan = tx ? [...peers.values()].filter((p) => p.l && !p.tl && p.l !== tx.idioma()).map((p) => p.l) : [];
        const tr = faltan.length ? await tx.paraOtros(text, faltan).catch(() => ({})) : {};
        if (!on || !player) return;
        E.net.send(`msg`, { id: me.id, name: me.name, text, ...(tx ? { l: tx.idioma() } : {}), ...(Object.keys(tr).length ? { tr } : {}), x: Math.round(player.x), z: Math.round(player.z), place: placeKey(player) });
        E.bus.emit(`chat:sent`, { text });
      };

      // ---------- Recibir ----------
      for (const ev of [`msg`, `pos`, `bye`]) E.net.on(ev, (d) => on && receive(ev, d));
      function receive(ev, d) {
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
        ev === `pos` && E.traductor && ((p.l = E.traductor.base(d.l)), (p.tl = !!d.tl));
        typeof d.fc === `string` && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(d.fc) && (p.fc = d.fc);
        if (avatars && ev === `pos`) {
          const st = readState(d.st),
            now = performance.now();
          // Velocidad estimada para que la figura no avance a saltos entre mensajes.
          if (st?.p && p.st?.p && now - p.stAt > 50 && now - p.stAt < 2e3) {
            const k = 1 / (now - p.stAt),
              v = [(st.p[0] - p.st.p[0]) * k, (st.p[1] - p.st.p[1]) * k, (st.p[2] - p.st.p[2]) * k];
            p.vel = Math.hypot(v[0], v[2]) < 0.012 ? v : null;
          } else p.vel = null;
          ((p.st = st), (p.stAt = now));
        }
        if (ev === `msg` && dist <= R * 1.15) {
          const text = clean(d.text, cfg.maxLength);
          if (text) {
            const cuerpo = ui.el(`span`, text);
            (line([nameTag(p), cuerpo]), say(p, text), ding(), E.bus.emit(`chat:message`, { from: p.name, text }));
            // Se lee al momento y, si está en otro idioma, se cambia por su traducción
            const tx = E.traductor,
              limpiar = (t) => clean(t, cfg.maxLength * 2);
            tx?.escribir?.(cuerpo, text, { de: tx.base(d.l), traido: typeof d.tr?.[tx.idioma()] === `string` ? limpiar(d.tr[tx.idioma()]) : null }, limpiar).then((t) => t !== text && peers.get(p.id) === p && say(p, t), () => 0);
          }
        }
      }
      function drop(id) {
        const p = peers.get(id);
        if (!p) return;
        (world.remove(p.node), dispose(p.node), peers.delete(id));
      }

      // ---------- Cada fotograma ----------
      let acc = 0,
        avatarAcc = 0;
      function feedAvatars() {
        try {
          const zone = on ? E.api.location().zone : null,
            list = [];
          for (const p of peers.values()) {
            const fig = !!p.st && p.st.zone === zone;
            for (const c of p.node.children.slice(0, 3)) c.visible = !fig;
            if (!fig) continue;
            const e = Math.min(performance.now() - p.stAt, posMs * 1.6),
              pp = p.vel && p.st.p ? p.st.p.map((c, i) => c + p.vel[i] * e) : p.st.p;
            list.push({ id: `chat:` + p.id, ...p.st, p: pp, tag: p.name });
          }
          E.api.receive(list);
        } catch {}
      }
      E.bus.on(`frame`, ({ dt, player: pl }) => {
        player = pl;
        if (!on) return;
        const now = performance.now();
        needHi && now > needHi && ((needHi = 0), E.net.send(`hi`, { id: me.id, place: placeKey(pl) }, `near`));
        for (const p of peers.values()) {
          const k = 1 - Math.exp(-dt * 6);
          p.node.position.x += (p.tx - p.node.position.x) * k;
          p.node.position.y += (p.ty - p.node.position.y) * k;
          p.node.position.z += (p.tz - p.node.position.z) * k;
          p.node.children[0].position.y = 1.15 + Math.sin(now / 600 + p.hue) * 0.05;
          if (p.bubble && now > p.bubbleUntil) (p.node.remove(p.bubble), dispose(p.bubble), (p.bubble = null));
          if (now - p.seen > 15e3) drop(p.id);
        }
        avatars && (avatarAcc += dt) > 0.1 && ((avatarAcc = 0), feedAvatars());
        if ((acc += dt) < (avatars ? 0.1 : 0.5)) return;
        acc = 0;
        const moved = Math.hypot(pl.x - last.x, pl.z - last.z);
        const crowd = peers.size > 16 ? 2 : peers.size > 8 ? 1.5 : 1;
        if ((moved > 0.3 && now - lastSend > (avatars ? posMs * crowd : 1200)) || now - lastSend > (avatars ? Math.max(posMs * 9, 15e3) : 15e3)) {
          ((last = { x: pl.x, z: pl.z }), (lastSend = now));
          E.net.send(`pos`, {
            id: me.id,
            name: me.name,
            x: Math.round(pl.x * 10) / 10,
            y: Math.round(pl.y * 10) / 10,
            z: Math.round(pl.z * 10) / 10,
            place: placeKey(pl),
            ...(E.amigos?.code ? { fc: E.amigos.code } : {}),
            ...(E.traductor ? { l: E.traductor.idioma(), tl: E.traductor.puede() && E.traductor.activo() ? 1 : 0 } : {}),
            ...(avatars ? { st: myState() } : {}),
          });
        }
        count.textContent = peers.size ? (peers.size === 1 ? `1 paseante cerca` : `${peers.size} paseantes cerca`) : E.net.online ? `Nadie cerca ahora mismo` : `Conectando…`;
        // En el botón, cuánta gente hay cerca (sin abrir el chat).
        btn.caption && (btn.caption.textContent = peers.size ? `Charlar · ${peers.size}` : `Charlar`);
      });
      E.bus.on(`space`, () => {
        for (const id of [...peers.keys()]) drop(id);
        on && (needHi = performance.now() + 900);
      });
      E.bus.on(`voice:talking`, ({ id, on: v }) => {
        const p = peers.get(id);
        p && p.node.children[1]?.scale.setScalar(v ? 1.9 : 1.1);
      });
      addEventListener(`pagehide`, () => on && E.net.send(`bye`, { id: me.id }, `near`));
      on && setOn(!0);
      ((box.hidden = !on), (form.hidden = !0), (count.hidden = !0));
      // Saludar a quien está al lado y verlo en el mapa.
      E.actions.add({
        id: `saludar`,
        radius: 4,
        label: () => `Saludar a ` + (nearest()?.name ?? `quien está cerca`),
        distance: (pl) => {
          const p = on && nearest();
          return p ? Math.hypot(p.node.position.x - pl.x, p.node.position.z - pl.z) : 1 / 0;
        },
        run: () => {
          const p = nearest();
          if (!p || !player) return;
          const wait = allowed();
          if (wait) return void line(wait, `note`);
          E.net.send(`wave`, { id: me.id, name: me.name, to: p.id, x: Math.round(player.x), z: Math.round(player.z), place: placeKey(player) });
          E.api?.lv?.gesture?.(`wave`);
          line(`Has saludado a ${p.name}.`, `note`);
        },
      });
      let lastHi = -1e9;
      E.net.on(`hi`, (d) => {
        if (!on || !d || typeof d.id !== `string` || d.id === me.id || !player || d.place !== placeKey(player)) return;
        const now = performance.now();
        now - lastHi > 1500 && ((lastHi = now), (lastSend = -1e9));
      });
      E.net.on(`wave`, (d) => {
        if (!on || !d || d.to !== me.id || muted.has(d.id)) return;
        const p = peers.get(d.id);
        p && (say(p, `👋`), line([nameTag(p), document.createTextNode(`te saluda`)]));
      });
      // Campanita suave al llegar un mensaje (como mucho una cada 8 s).
      function ding() {
        const now = performance.now();
        sound && now - lastChime > 8e3 && ((lastChime = now), E.api?.lv?.chime?.());
      }
      // Soltar pájaros de papel o luciérnagas se comparte con quien esté cerca.
      E.bus.on(`release`, ({ bird }) => {
        on && player && E.net.send(`rel`, { id: me.id, name: me.name, bird: !!bird, x: Math.round(player.x), z: Math.round(player.z), place: placeKey(player) });
      });
      E.net.on(`rel`, (d) => {
        if (!on || !d || typeof d.id !== `string` || d.id === me.id || muted.has(d.id) || !player || d.place !== placeKey(player)) return;
        const now = performance.now();
        if (now - lastRel < 4e3 || !(Math.hypot(+d.x - player.x, +d.z - player.z) <= 70)) return;
        lastRel = now;
        if (!E.api?.lv?.release?.(!!d.bird)) return;
        const p = peers.get(d.id);
        line(`${p?.name ?? cleanName(d.name) ?? `Alguien`} ha soltado ${d.bird ? `un pájaro de papel` : `las luciérnagas`}.`, `note`);
      });
      E.map.add(() =>
        on ? [...peers.values()].map((p) => ({ x: p.node.position.x, z: p.node.position.z, kind: `walker`, color: `hsl(${p.hue} 70% 78%)`, size: 5, label: p.name })) : [],
      );
      function nearest() {
        let best = null,
          bd = 1 / 0;
        for (const p of peers.values()) {
          const d = player ? Math.hypot(p.node.position.x - player.x, p.node.position.z - player.z) : 1 / 0;
          d < bd && ((bd = d), (best = p));
        }
        return best;
      }
      E.settings.add(() => [
        ui.toggle(`Chat de cercanía`, on, (v) => (v ? (ui.close?.(), consent()) : setOn(!1))),
      ]);
      // Para pruebas y para otros plugins.
      E.chat = { clean, me, receive, peers, setOn, get on() { return on; } };
    },
  });
})();
