// Plugin: huellas en la nieve
// ------------------------------------------------------------------------------
// Cuando hay nieve en el suelo, el paseante deja huellas que se van borrando
// poco a poco. Solo las tuyas y solo caminando (no volando ni en barca).
// Coste: una malla instanciada de 90 óvalos planos, sin sombras.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `huellas`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.InstancedMesh || !T.CircleGeometry || !lv?.ground) return;
      const MAX = 90,
        LIFE = 50,
        STEP = 0.64;
      const geo = new T.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
      const mat = new T.MeshBasicMaterial({ color: new T.Color(`#b9c6d6`), transparent: !0, opacity: 0.5, depthWrite: !1, polygonOffset: !0, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const mesh = new T.InstancedMesh(geo, mat, MAX);
      mesh.count = 0;
      mesh.frustumCulled = !1;
      mesh.renderOrder = 2;
      mesh.name = `Huellas`;
      E.world.add(mesh);
      const prints = [],
        m = new T.Matrix4(),
        q = new T.Quaternion(),
        q2 = new T.Quaternion(),
        p = new T.Vector3(),
        s = new T.Vector3(),
        n = new T.Vector3(),
        up = new T.Vector3(0, 1, 0);
      let last = null,
        left = !1,
        clock = 0,
        dirty = !1;
      function drop(x, z, yaw) {
        left = !left;
        const side = left ? 1 : -1,
          px = x + Math.cos(yaw) * 0.11 * side,
          pz = z - Math.sin(yaw) * 0.11 * side,
          h = lv.ground(px, pz),
          e = 0.25;
        // Orientar la huella a la pendiente del terreno.
        n.set(lv.ground(px - e, pz) - lv.ground(px + e, pz), 2 * e, lv.ground(px, pz - e) - lv.ground(px, pz + e)).normalize();
        prints.push({ x: px, y: h + 0.025, z: pz, yaw, born: clock, nx: n.x, ny: n.y, nz: n.z });
        prints.length > MAX && prints.shift();
        dirty = !0;
      }
      E.bus.on(`frame`, ({ dt, env, player: pl }) => {
        clock += dt;
        const snowy = (env?.snow ?? 0) > 0.28 && pl.space === `earth` && !pl.inside;
        if (!snowy) {
          last = null;
          if (prints.length && clock - prints[prints.length - 1].born > 4) ((prints.length = 0), (mesh.count = 0));
          mesh.visible = prints.length > 0;
          if (!prints.length) return;
        } else {
          mesh.visible = !0;
          const g = lv.ground(pl.x, pl.z),
            onGround = !pl.flying && Math.abs(pl.y - g) < 0.35;
          if (!onGround) last = null;
          else if (!last) last = { x: pl.x, z: pl.z };
          else {
            const d = Math.hypot(pl.x - last.x, pl.z - last.z);
            if (d > 3) last = { x: pl.x, z: pl.z };
            else if (d >= STEP) {
              const yaw = Math.atan2(pl.x - last.x, pl.z - last.z);
              (drop(pl.x, pl.z, yaw), (last = { x: pl.x, z: pl.z }));
            }
          }
        }
        // Se borran solas: encogen en el último tercio de su vida.
        while (prints.length && clock - prints[0].born > LIFE) (prints.shift(), (dirty = !0));
        if (!dirty && (clock * 4) % 1 > dt * 4) return;
        dirty = !1;
        let k = 0;
        for (const f of prints) {
          const age = (clock - f.born) / LIFE,
            fade = age < 0.66 ? 1 : Math.max(0, 1 - (age - 0.66) / 0.34);
          q.setFromAxisAngle(up, f.yaw);
          q2.setFromUnitVectors(up, n.set(f.nx, f.ny, f.nz));
          q.premultiply(q2);
          p.set(f.x, f.y, f.z);
          s.set(0.075 * fade, 1, 0.13 * fade);
          m.compose(p, q, s);
          mesh.setMatrixAt(k++, m);
        }
        mesh.count = k;
        mesh.instanceMatrix.needsUpdate = !0;
        const L = env?.light ?? 0.7;
        mat.color.setRGB(0.55 + 0.2 * L, 0.6 + 0.2 * L, 0.68 + 0.18 * L);
      });
      E.bus.on(`scene`, () => ((prints.length = 0), (mesh.count = 0), (last = null)));
      E.huellas = { prints };
    },
  });
})();
