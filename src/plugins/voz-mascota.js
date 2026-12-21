// Plugin: su sonido
// ------------------------------------------------------------------------------
// En la ficha de un recuerdo propio se puede subir un sonido corto suyo (un ladrido,
// un maullido, su ronroneo…). Al acercarte a menos de 5 m de su recuerdo suena una
// vez, suave y más bajo cuanto más lejos, y la música se aparta un momento. No vuelve a
// sonar hasta que te alejas y vuelves. Va por el canal de ambiente del juego, así que
// respeta el volumen y el silencio de «A tu ritmo». El sonido se queda en el recuerdo.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `voz-mascota`,
    setup(E, ui = E.ui) {
      const R = E.recuerdos,
        api = E.api,
        lv = api?.lv;
      if (!R || !ui?.button || !lv?.audio) return;
      const buffers = new Map(), // id -> AudioBuffer
        near = new Set();
      async function buffer(m, ctx) {
        const k = m.id + `:` + m.sound.length;
        if (buffers.has(k)) return buffers.get(k);
        const b = await ctx.decodeAudioData(R.dataToBytes(m.sound).buffer.slice(0));
        return (buffers.set(k, b), b);
      }
      async function play(m, gain = 1) {
        const io = lv.audio();
        if (!io || io.ctx.state !== `running`) return !1;
        try {
          const b = await buffer(m, io.ctx),
            src = io.ctx.createBufferSource(),
            g = io.ctx.createGain();
          ((src.buffer = b), (g.gain.value = Math.max(0.05, Math.min(1, gain))), src.connect(g), g.connect(io.out));
          (lv.duck?.(0.35), src.start(), (src.onended = () => lv.duck?.(1)));
          return !0;
        } catch {
          return !1;
        }
      }
      let acc = 0;
      E.bus.on(`frame`, ({ dt, player: p }) => {
        acc += dt ?? 0.016;
        if (acc < 0.3) return;
        acc = 0;
        if (!p || p.space !== `earth` || p.inside) return near.clear();
        for (const s of api.memorials.spots?.() ?? []) {
          const m = api.memorials.get(s.id);
          if (!m?.sound) continue;
          const d = Math.hypot(s.x - p.x, s.z - p.z);
          if (d < 5 && !near.has(s.id)) (near.add(s.id), play(m, 1 - d / 6));
          else if (d > 9) near.delete(s.id);
        }
      });
      E.bus.on(`card`, ({ memorial: m, mine, content }) => {
        const box = ui.el(`section`, ``, `lv-rc`);
        if (!mine && !m.sound) return;
        box.append(ui.el(`h3`, `Su sonido`));
        const row = ui.el(`div`, ``, `row`);
        if (m.sound) row.append(ui.button(`Escuchar`, async () => (await play(m)) || ui.notify(`Activa el sonido del paseo para escucharlo.`), `sun`, `line`));
        if (mine) {
          row.append(
            R.picker(m.sound ? `Cambiar su sonido` : `Subir su sonido`, `audio/*`, !1, async ([f]) => {
              try {
                const sound = await R.readAudio(f);
                const cur = api.memorials.get(m.id);
                (api.memorials.restyle({ ...cur, sound }), ui.notify(`Listo. Sonará suave cuando alguien se acerque a ${m.name}.`), ui.close());
              } catch (e) {
                ui.notify(e.message);
              }
            }),
          );
          m.sound &&
            row.append(
              ui.button(`Quitar`, () => {
                const cur = api.memorials.get(m.id);
                (api.memorials.restyle({ ...cur, sound: undefined }), ui.close(), ui.notify(`Sonido quitado.`));
              }, `undo`, `line`),
            );
        }
        box.append(row);
        mine && !m.sound && box.append(ui.el(`p`, `Un ladrido, un maullido o su ronroneo: un trozo corto, de menos de 15 segundos.`, `muted`));
        content.append(box);
      });
    },
  });
})();
