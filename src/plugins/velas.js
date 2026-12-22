// Plugin: velas de San Pedro
// ------------------------------------------------------------------------------
// Al pulsar «Encender una vela a San Pedro» aparece una vela pequeña encendida en la
// barandilla del altar. Las tuyas siguen encendidas el resto del día (se guardan en
// este dispositivo) y, con el chat activado, quien esté en la iglesia ve también las
// que enciendes tú y tú las suyas.
// Coste: hasta 24 velas (cilindro y llama) y una sola luz cálida.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `velas`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.Sprite || !T.CylinderGeometry || !lv) return;
      const MAX = 24,
        today = () => new Date().toISOString().slice(0, 10);
      // Huecos en la barandilla del altar (y = 0,95), alternando lados desde el pasillo.
      const slots = [];
      for (let k = 0; k < MAX / 2; k++) for (const s of [-1, 1]) slots.push([s * (0.82 + k * 0.27), 0.95, -10.65 + ((k * 7) % 3) * 0.03 - 0.03]);
      const group = new T.Group();
      group.name = `Velas de San Pedro`;
      group.visible = !1;
      E.world.add(group);
      const wax = new T.MeshLambertMaterial({ color: new T.Color(`#f4eee0`) }),
        cyl = new T.CylinderGeometry(0.032, 0.036, 0.075, 10);
      // Llama: degradado cálido sobre un lienzo, siempre de cara a la cámara.
      const cv = document.createElement(`canvas`);
      cv.width = cv.height = 64;
      const g = cv.getContext(`2d`),
        gr = g.createRadialGradient(32, 40, 2, 32, 36, 30);
      (gr.addColorStop(0, `rgba(255,250,220,1)`), gr.addColorStop(0.25, `rgba(255,205,110,.95)`), gr.addColorStop(0.6, `rgba(255,140,40,.35)`), gr.addColorStop(1, `rgba(255,120,30,0)`));
      ((g.fillStyle = gr), g.fillRect(0, 0, 64, 64));
      const tex = new T.CanvasTexture(cv);
      T.SRGB && (tex.colorSpace = T.SRGB);
      const flameMat = new T.SpriteMaterial({ map: tex, transparent: !0, depthWrite: !1, blending: T.AdditiveBlending ?? 2 });
      const light = T.PointLight ? new T.PointLight(0xffb45a, 0, 6.5, 1.6) : null;
      light && (light.position.set(0, 1.45, -10.25), group.add(light));
      const candles = [];
      // Cada iglesia (San Pedro, San Bartolomé, San Bartolomeu) tiene sus propias velas
      let templo = ``,
        mine = 0,
        others = 0;
      const clave = () => (templo ? `velas:` + templo : `velas`);
      function cargar() {
        const stored = E.storage.get(clave(), null);
        ((mine = stored?.day === today() ? Math.min(MAX, stored.n | 0) : 0), (others = 0));
        while (candles.length) {
          const { c, f } = candles.pop();
          group.remove(c, f);
        }
        rebuild();
      }
      function rebuild() {
        const want = Math.min(MAX, mine + others);
        while (candles.length < want) {
          const [x, y, z] = slots[candles.length],
            c = new T.Mesh(cyl, wax),
            f = new T.Sprite(flameMat);
          (c.position.set(x, y + 0.0375, z), f.position.set(x, y + 0.105, z), f.scale.set(0.05, 0.085, 1));
          f.userData.ph = Math.random() * 6.28;
          (group.add(c, f), candles.push({ c, f }));
        }
        light && (light.intensity = want ? Math.min(2.2, 0.5 + want * 0.09) : 0);
      }
      cargar();
      function light1(remote) {
        if (remote) others++;
        else ((mine = Math.min(MAX, mine + 1)), E.storage.set(clave(), { day: today(), n: mine }));
        rebuild();
        return !0;
      }
      E.bus.on(`vela`, () => {
        light1(!1);
        const p = E.player?.();
        E.net?.available && E.chat?.on && p && E.net.send(`vela`, { id: E.chat.me?.id, place: E.net.place(p), x: Math.round(p.x), z: Math.round(p.z) });
      });
      E.net?.on?.(`vela`, (d) => {
        const p = E.player?.();
        if (!E.chat?.on || !d || d.id === E.chat.me?.id || !p || !p.inside || p.interior !== `church` || d.place !== E.net.place(p)) return;
        light1(!0);
      });
      let t = 0;
      E.bus.on(`frame`, ({ dt, player: p }) => {
        // Dentro de la iglesia el grupo (y su luz) está siempre, aunque no haya velas: así encender
        // la primera no obliga a recompilar los materiales.
        const show = p.inside && p.interior === `church`;
        group.visible = show;
        if (!show) return;
        (p.templo ?? ``) !== templo && ((templo = p.templo ?? ``), cargar());
        lv.calm?.() || (t += dt);
        for (const { f } of candles) {
          const k = 1 + Math.sin(t * 9.3 + f.userData.ph) * 0.07 + Math.sin(t * 23.1 + f.userData.ph * 2) * 0.04;
          f.scale.set(0.05 * (2 - k), 0.085 * k, 1);
        }
        light && (light.intensity = candles.length ? Math.min(2.2, 0.5 + candles.length * 0.09) * (0.94 + Math.sin(t * 7.7) * 0.04) : 0);
      });
      E.velas = { get count() { return candles.length; }, light1 };
    },
  });
})();
