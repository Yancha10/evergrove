// Plugin: voz de cercanía (experimental)
// ------------------------------------------------------------------------------
// Hablar con la voz con quien esté muy cerca (20 m por defecto), manteniendo pulsado
// un botón (o la tecla T). La voz va directa de navegador a navegador (WebRTC); la red
// en directo (src/ext/net.js) solo se usa para que los navegadores se encuentren.
// No se graba nada. El volumen baja con la distancia.
//
// Limitaciones: sin servidor TURN, algunas redes (móviles, empresas) no pueden
// conectarse entre sí; se puede añadir uno en evergrove.config.json → voice.iceServers.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E?.net?.available || typeof RTCPeerConnection === `undefined` || !navigator.mediaDevices?.getUserMedia) return;
  const vc = { radius: 20, max: 6, iceServers: [{ urls: `stun:stun.l.google.com:19302` }], ...(E.config.voice ?? {}) };
  if (vc.enabled === !1) return;
  const VR = Math.max(5, Math.min(40, +vc.radius || 20));

  E.use({
    id: `voz-cercania`,
    setup(E) {
      const ui = E.ui;
      const me = E.storage.get(`chat:me`) ?? { id: [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, `0`)).join(``), name: `Paseante` };
      E.storage.set(`chat:me`, me);
      let on = !1,
        stream = null,
        track = null,
        talking = !1,
        player = null,
        lastHello = -1e9;
      const peers = new Map(); // id → { pc, audio, x, z, place, seen, pending: [] }

      const btn = ui.button(`Mantén para hablar`, () => {}, `sound`, `tool`);
      btn.hidden = !0;
      btn.title = `Mantén pulsado para hablar (o la tecla T)`;
      ui.railLeft.append(btn);
      const press = (v) => {
        if (!on || !track || talking === v) return;
        talking = v;
        track.enabled = v;
        E.bus.emit(`voice:self`, { on: v });
        btn.classList.toggle(`lv-chat-on`, v);
        E.net.send(`vtalk`, { id: me.id, on: v }, `near`);
      };
      btn.addEventListener(`pointerdown`, (e) => (e.preventDefault(), press(!0)));
      for (const ev of [`pointerup`, `pointerleave`, `pointercancel`]) btn.addEventListener(ev, () => press(!1));
      addEventListener(`keydown`, (e) => e.code === `KeyT` && !e.repeat && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? ``) && press(!0));
      addEventListener(`keyup`, (e) => e.code === `KeyT` && press(!1));
      addEventListener(`blur`, () => press(!1));

      async function enable() {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: !0, noiseSuppression: !0, autoGainControl: !0 } });
        } catch {
          return void ui.notify(`Sin permiso para el micrófono no se puede hablar con la voz.`);
        }
        track = stream.getAudioTracks()[0];
        track.enabled = !1;
        on = !0;
        E.net.acquire();
        btn.hidden = !1;
        lastHello = -1e9;
        ui.notify(`Voz activada. Mantén pulsado el botón (o la tecla T) para hablar con quien esté a menos de ${VR} m.`);
      }
      function disable() {
        press(!1);
        on = !1;
        for (const id of [...peers.keys()]) close(id);
        stream?.getTracks().forEach((t) => t.stop());
        ((stream = null), (track = null), (btn.hidden = !0));
        E.net.release();
      }
      E.settings.add(() => [
        ui.toggle(`Voz de cercanía (experimental)`, on, (v) => (v ? enable() : disable())),
      ]);

      // ---------- Conexiones ----------
      const sig = (to, kind, data) => E.net.send(`vsig`, { from: me.id, to, kind, data }, `near`);
      function connect(id, initiator) {
        if (peers.get(id)?.pc || peers.size >= vc.max) return peers.get(id);
        const p = peers.get(id) ?? { x: 0, z: 0, seen: performance.now(), pending: [] };
        const pc = new RTCPeerConnection({ iceServers: vc.iceServers });
        p.pc = pc;
        peers.set(id, p);
        track && pc.addTrack(track, stream);
        pc.onicecandidate = (e) => e.candidate && sig(id, `ice`, e.candidate.toJSON());
        pc.ontrack = (e) => {
          if (!p.audio) {
            p.audio = new Audio();
            p.audio.autoplay = !0;
          }
          p.audio.srcObject = e.streams[0] ?? new MediaStream([e.track]);
          p.audio.play?.().catch(() => {});
        };
        pc.onconnectionstatechange = () => [`failed`, `closed`].includes(pc.connectionState) && close(id);
        initiator &&
          pc
            .createOffer({ offerToReceiveAudio: !0 })
            .then((o) => pc.setLocalDescription(o))
            .then(() => sig(id, `offer`, pc.localDescription.toJSON()))
            .catch(() => close(id));
        return p;
      }
      function close(id) {
        const p = peers.get(id);
        if (!p) return;
        try {
          p.pc?.close();
        } catch {}
        p.audio && ((p.audio.srcObject = null), p.audio.remove?.());
        peers.delete(id);
        E.bus.emit(`voice:talking`, { id, on: !1 });
      }
      const ok = (d) => d && typeof d.id === `string` && d.id !== me.id && d.id.length <= 32;
      E.net.on(`vhello`, (d) => {
        if (!on || !ok(d) || !player || d.place !== E.net.place(player)) return;
        const dist = Math.hypot(+d.x - player.x, +d.z - player.z);
        let p = peers.get(d.id);
        if (dist > VR * 1.5) return void (p && close(d.id));
        p ??= { pending: [] };
        Object.assign(p, { x: +d.x, z: +d.z, seen: performance.now() });
        peers.set(d.id, p);
        dist <= VR && !p.pc && me.id < d.id && connect(d.id, !0);
      });
      E.net.on(`vsig`, async (d) => {
        if (!on || !d || d.to !== me.id || typeof d.from !== `string`) return;
        let p = peers.get(d.from);
        try {
          if (d.kind === `offer`) {
            p = connect(d.from, !1);
            if (!p?.pc) return;
            await p.pc.setRemoteDescription(d.data);
            for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c);
            const a = await p.pc.createAnswer();
            await p.pc.setLocalDescription(a);
            sig(d.from, `answer`, p.pc.localDescription.toJSON());
          } else if (d.kind === `answer` && p?.pc) {
            await p.pc.setRemoteDescription(d.data);
            for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c);
          } else if (d.kind === `ice` && p?.pc) {
            p.pc.remoteDescription ? await p.pc.addIceCandidate(d.data) : p.pending.push(d.data);
          }
        } catch {
          close(d.from);
        }
      });
      E.net.on(`vtalk`, (d) => ok(d) && peers.has(d.id) && E.bus.emit(`voice:talking`, { id: d.id, on: !!d.on }));
      // Mientras alguien habla (o hablas tú), la música baja para que se entienda bien.
      const talkers = new Set();
      const duck = () => E.api?.lv?.duck?.(talkers.size || talking ? 0.4 : 1);
      E.bus.on(`voice:talking`, ({ id, on: v }) => (v ? talkers.add(id) : talkers.delete(id), duck()));
      E.bus.on(`voice:self`, duck);
      E.net.on(`bye`, (d) => ok(d) && close(d.id));
      E.net.on(`pos`, (d) => {
        const p = ok(d) && peers.get(d.id);
        p && Object.assign(p, { x: +d.x, z: +d.z, seen: performance.now() });
      });

      // ---------- Cada fotograma: saludo, volumen por distancia, limpieza ----------
      let acc = 0;
      E.bus.on(`frame`, ({ dt, player: pl }) => {
        player = pl;
        if (!on || (acc += dt) < 0.25) return;
        acc = 0;
        const now = performance.now();
        if (now - lastHello > (E.net.provider === `supabase` ? 3500 : 2000)) {
          lastHello = now;
          E.net.send(`vhello`, { id: me.id, x: Math.round(pl.x * 10) / 10, z: Math.round(pl.z * 10) / 10, place: E.net.place(pl) });
        }
        for (const [id, p] of peers) {
          // Si el chat tiene su posición más reciente (suavizada), se usa esa.
          const cp = E.chat?.peers?.get(id)?.node?.position,
            dist = cp ? Math.hypot(cp.x - pl.x, cp.z - pl.z) : Math.hypot(p.x - pl.x, p.z - pl.z);
          if (now - p.seen > 10e3 || dist > VR * 1.5) {
            close(id);
            continue;
          }
          if (p.audio) p.audio.volume = Math.max(0, Math.min(1, 1 - (dist - 3) / (VR - 3))) ** 1.5;
        }
      });
      E.bus.on(`space`, () => {
        for (const id of [...peers.keys()]) close(id);
      });
      addEventListener(`pagehide`, () => on && disable());
      E.voice = { peers, get on() { return on; }, enable, disable };
    },
  });
})();
