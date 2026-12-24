// Plugin: mundo sin fin
// ------------------------------------------------------------------------------
// El mapa no tiene borde (motor: LVM, yr, lvVuelta): se camina, se pedalea o se vuela en
// cualquier dirección y se acaba volviendo por el otro lado. Aquí va lo que se ve de la ría
// donde termina el Miño, en la franja de monte que une los dos extremos, y las ondas al nadar.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `mundo-sin-fin`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.PlaneGeometry || !lv?.mundo) return;
      const M = lv.mundo(),
        W = M.LX - M.X1 + M.X0; // ancho de la franja al oeste y al este
      const mat = new T.MeshLambertMaterial({ color: new T.Color(`#4f8f96`), transparent: !0, opacity: 0.86 });
      // la misma ría se ve llegando por el oeste y, pasada la vuelta, por el este
      for (const x of [M.X0 - W / 2 + 40, M.X0 - W / 2 + 40 + M.LX]) {
        const m = new T.Mesh(new T.PlaneGeometry(W * 0.98, 1300), mat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, M.ria, 6240);
        m.name = `Ría do Miño`;
        m.updateMatrixWorld(!0);
        E.world.add(m);
      }
      // ondas alrededor al nadar
      const rg = new T.BufferGeometry(),
        P = [],
        I = [];
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        for (const r of [0.55, 0.66]) P.push(Math.cos(a) * r, Math.sin(a) * r, 0);
        i && I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
      }
      rg.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
      rg.setIndex(I);
      const ring = new T.Mesh(
        rg,
        new T.MeshBasicMaterial({ color: new T.Color(`#e6f6f4`), transparent: !0, opacity: 0, depthWrite: !1, side: 2 }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.visible = !1;
      ring.name = `Ondas al nadar`;
      E.world.add(ring);
      let t = 0;
      E.bus.on(`frame`, (e) => {
        const p = E.player(),
          w = p && p.space === `earth` && !p.inside && !p.flying ? lv.agua(p.x, p.z) : null;
        ring.visible = w != null && p.y < w - 0.5;
        if (!ring.visible) return;
        t = (t + (e?.dt ?? 0.016) * 0.7) % 1;
        const k = 0.8 + t * 2.1;
        ring.position.set(p.x, w + 0.03, p.z);
        ring.scale.set(k, k, k);
        ring.material.opacity = 0.5 * (1 - t);
      });
    },
  });
})();
