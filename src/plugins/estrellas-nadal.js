// Plugin: estrellas en el árbol de Nadal
// ------------------------------------------------------------------------------
// Mientras dura Nadal (del 20 de diciembre a Reyes), junto al abeto de la plaza aparece
// «Colgar una estrella en el árbol»: una estrellita dorada por quien echas de menos. Las
// tuyas se quedan en el árbol hasta Reyes (se guardan en este dispositivo) y, con el chat
// activado, quien esté cerca ve también las que cuelgas tú y tú las suyas.
// Coste: una sola malla instanciada de hasta 40 estrellas, sin luces nuevas.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `estrellas-nadal`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.InstancedMesh || !T.BufferGeometry || !T.Quaternion || !lv?.festival) return;
      const MAX = 40,
        season = () => {
          const d = new Date();
          return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
        };
      const stored = E.storage.get(`estrellas-nadal`, null);
      let mine = stored?.season === season() ? Math.min(MAX, stored.n | 0) : 0,
        others = 0,
        told = !1;
      // Estrella de cinco puntas, pequeña y con algo de grosor.
      const v = [0, 0, 0.02, 0, 0, -0.02],
        idx = [];
      for (let k = 0; k < 10; k++) {
        const a = Math.PI / 2 + (k * Math.PI) / 5,
          r = k % 2 ? 0.045 : 0.11;
        v.push(Math.cos(a) * r, Math.sin(a) * r, 0);
      }
      for (let k = 0; k < 10; k++) {
        const a = 2 + k,
          b = 2 + ((k + 1) % 10);
        idx.push(0, a, b, 1, b, a);
      }
      const geo = new T.BufferGeometry();
      (geo.setAttribute(`position`, new T.BufferAttribute(new Float32Array(v), 3)), geo.setIndex(idx), geo.computeVertexNormals());
      const mat = new T.MeshBasicMaterial({ color: new T.Color(`#ffe08a`), side: 2 });
      mat.toneMapped = !1;
      const mesh = new T.InstancedMesh(geo, mat, MAX);
      ((mesh.count = 0), (mesh.frustumCulled = !1), (mesh.visible = !1), (mesh.name = `Estrellas de Nadal`));
      E.world.add(mesh);
      const M = new T.Matrix4(),
        Q = new T.Quaternion(),
        V = new T.Vector3(),
        S = new T.Vector3(1, 1, 1),
        Y = new T.Vector3(0, 1, 0);
      let info = null;
      function place() {
        const want = info?.hull ? Math.min(MAX, mine + others) : 0;
        for (let k = 0; k < want; k++) {
          // Repartidas por la copa en espiral áurea para que no se amontonen.
          const u = (k * 0.618034 + 0.13) % 1,
            h = info.y + 1.3 + u * (info.top - info.y - 2.1),
            a = k * 2.399963 + 0.6,
            r = info.hull(h) + 0.05;
          V.set(info.x + Math.cos(a) * r, h - 0.05, info.z + Math.sin(a) * r);
          Q.setFromAxisAngle(Y, Math.PI / 2 - a); // de cara hacia fuera del árbol
          (M.compose(V, Q, S), mesh.setMatrixAt(k, M));
        }
        ((mesh.count = want), (mesh.instanceMatrix.needsUpdate = !0));
      }
      function hang(remote) {
        if (remote) others = Math.min(MAX, others + 1);
        else {
          if (mine >= MAX) return (E.ui?.notify?.(`Ya has colgado todas tus estrellas de este año.`), !1);
          ((mine += 1), E.storage.set(`estrellas-nadal`, { season: season(), n: mine }));
        }
        place();
        return !0;
      }
      E.actions.add({
        id: `estrella-nadal`,
        radius: 2.2,
        label: () => (mine >= MAX ? `Ya hay muchas estrellas tuyas` : `Colgar una estrella en el árbol`),
        distance: (p) => (info && p.space === `earth` && !p.inside ? Math.hypot(p.x - info.x, p.z - info.z) - 2.2 : 1 / 0),
        run() {
          if (!hang(!1)) return;
          (lv.gesture?.(`flower`), lv.chime?.());
          told || ((told = !0), E.ui?.notify?.(`Has colgado una estrella por quien echas de menos. Se quedará en el árbol hasta Reyes.`));
          const p = E.player?.();
          E.net?.available && E.chat?.on && p && E.net.send(`estrella`, { id: E.chat.me?.id, place: E.net.place(p), x: Math.round(p.x), z: Math.round(p.z) });
        },
      });
      E.net?.on?.(`estrella`, (d) => {
        const p = E.player?.();
        if (!E.chat?.on || !d || d.id === E.chat.me?.id || !p || !info || d.place !== E.net.place(p)) return;
        Math.hypot(p.x - info.x, p.z - info.z) < 90 && hang(!0);
      });
      E.map.add(() => (info ? [{ x: info.x, z: info.z, kind: `special`, label: `Árbol de Nadal` }] : []));
      let wait = 0;
      E.bus.on(`frame`, ({ dt, player: p }) => {
        if ((wait -= dt) <= 0) {
          wait = 0.5;
          const f = lv.festival(),
            next = f?.key === `nadal` && f.hull ? f : null;
          next !== info && ((info = next), place());
        }
        mesh.visible = !!info && mesh.count > 0 && p.space === `earth` && !p.inside;
      });
      E.estrellasNadal = { get count() { return mesh.count; }, hang };
    },
  });
})();
