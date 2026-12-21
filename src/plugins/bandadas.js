// Plugin: bandadas de pájaros
// ------------------------------------------------------------------------------
// De vez en cuando cruza el cielo una bandada lejana: al amanecer y al atardecer
// más a menudo, rara vez a mediodía y nunca de noche. En primavera y otoño
// vuelan en uve, como las aves que migran; el resto del año, en grupo suelto.
// Coste: una malla instanciada de hasta 34 siluetas de 2 triángulos, sin sombras.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `bandadas`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.InstancedMesh || !lv?.ground) return;
      const MAX = 34;
      // Silueta: dos alas en uve abierta, con el pico hacia +z.
      const geo = new T.BufferGeometry();
      geo.setAttribute(
        `position`,
        new T.BufferAttribute(
          new Float32Array([0, 0, 0.32, 0, 0, -0.28, -1, 0.3, -0.18, 0, 0, 0.32, 1, 0.3, -0.18, 0, 0, -0.28, -0.12, 0, 0.1, 0.12, 0, 0.1, 0, 0.02, 0.42]),
          3,
        ),
      );
      geo.computeVertexNormals?.();
      const mat = new T.MeshBasicMaterial({ color: new T.Color(`#2b2a30`), side: 2, fog: !1, transparent: !0, opacity: 0 });
      const mesh = new T.InstancedMesh(geo, mat, MAX);
      mesh.count = 0;
      mesh.frustumCulled = !1;
      mesh.name = `Bandada`;
      E.world.add(mesh);
      const m = new T.Matrix4(),
        q = new T.Quaternion(),
        p = new T.Vector3(),
        s = new T.Vector3(),
        up = new T.Vector3(0, 1, 0),
        side = new T.Vector3(0, 0, 1);
      let flock = null,
        next = 20 + Math.random() * 40,
        clock = 0;
      const R = Math.random;
      function chance(hr) {
        // Pausa hasta la próxima bandada según la hora (en segundos). Infinity = nunca.
        if (hr < 5.2 || hr > 21.6) return 1 / 0;
        const dawn = hr > 5.2 && hr < 9.2,
          dusk = hr > 17.4 && hr < 21.6;
        return dawn || dusk ? 35 + R() * 55 : 110 + R() * 150;
      }
      function spawn(pl, env) {
        const w = env?.weights ?? [0.25, 0.25, 0.25, 0.25],
          migrate = R() < w[0] + w[2] * 1.2,
          n = Math.min(MAX, (lv.quality?.() ?? 1) === 0 ? 9 : migrate ? 9 + Math.floor(R() * 12) : 14 + Math.floor(R() * 20)),
          a = R() * Math.PI * 2,
          dir = { x: Math.cos(a), z: Math.sin(a) },
          off = (R() - 0.5) * 120,
          len = 300,
          sx = pl.x - dir.x * len * 0.5 - dir.z * off,
          sz = pl.z - dir.z * len * 0.5 + dir.x * off,
          h = Math.max(pl.y ?? 0, lv.ground(pl.x, pl.z)) + 34 + R() * 30,
          speed = migrate ? 11 + R() * 3 : 8 + R() * 4,
          birds = [];
        for (let i = 0; i < n; i++) {
          if (migrate) {
            const k = Math.ceil(i / 2),
              sd = i % 2 ? 1 : -1;
            birds.push({ x: sd * k * 1.7, y: -k * 0.08, z: -k * 1.5, ph: R() * 6.28, f: 7.5 + R(), dx: 0, dz: 0 });
          } else {
            birds.push({ x: (R() - 0.5) * 16, y: (R() - 0.5) * 5, z: (R() - 0.5) * 14, ph: R() * 6.28, f: 9 + R() * 3, dx: R() * 6.28, dz: R() * 6.28 });
          }
        }
        flock = { birds, sx, sz, h, dir, yaw: Math.atan2(dir.x, dir.z), speed, len, t: 0, migrate, size: migrate ? 0.62 : 0.42 };
      }
      E.bus.on(`frame`, ({ dt, env, player: pl }) => {
        clock += dt;
        const out = pl.space === `earth` && !pl.inside && !(env?.weather === 2 || env?.weather === 3);
        if (!flock) {
          mesh.visible = !1;
          if (!out || lv.calm?.() || (next -= dt) > 0) return;
          next = chance(env?.hour ?? 12);
          if (next === 1 / 0) return void (next = 60);
          spawn(pl, env);
        }
        const f = flock;
        f.t += dt;
        const dist = f.t * f.speed;
        if (dist > f.len || !out) return void ((flock = null), (mesh.count = 0));
        // Aparece y se va con suavidad en los extremos del recorrido.
        const edge = Math.min(1, dist / 40, (f.len - dist) / 40);
        mat.opacity = edge * 0.92;
        mesh.visible = !0;
        const cx = f.sx + f.dir.x * dist,
          cz = f.sz + f.dir.z * dist,
          cy = f.h + Math.sin(f.t * 0.23) * 3,
          cos = Math.cos(f.yaw),
          sin = Math.sin(f.yaw);
        // Color de la silueta: oscura contra el cielo, algo más clara de día.
        const L = env?.light ?? 0.7;
        mat.color.setRGB(0.12 + 0.12 * L, 0.12 + 0.11 * L, 0.15 + 0.1 * L);
        let k = 0;
        for (const b of f.birds) {
          const wx = b.x + (f.migrate ? 0 : Math.sin(clock * 0.4 + b.dx) * 2.2),
            wz = b.z + (f.migrate ? Math.sin(clock * 0.7 + b.ph) * 0.25 : Math.cos(clock * 0.35 + b.dz) * 2.2);
          p.set(cx + wx * cos + wz * sin, cy + b.y + Math.sin(clock * 0.9 + b.ph) * 0.4, cz - wx * sin + wz * cos);
          q.setFromAxisAngle(up, f.yaw);
          // Aleteo: las puntas suben y bajan; a ratos planean.
          const glide = Math.sin(clock * 0.5 + b.ph) > 0.55,
            flap = glide ? 0.35 : Math.sin(clock * b.f + b.ph);
          s.set(f.size, f.size * flap * 1.3, f.size);
          m.compose(p, q, s);
          mesh.setMatrixAt(k++, m);
        }
        mesh.count = k;
        mesh.instanceMatrix.needsUpdate = !0;
      });
      E.bus.on(`scene`, () => ((flock = null), (mesh.count = 0)));
      // Para pruebas.
      E.bandadas = { spawn: (pl, env) => spawn(pl, env), get flock() { return flock; } };
    },
  });
})();
