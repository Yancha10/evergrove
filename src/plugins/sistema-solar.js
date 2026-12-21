// Plugin: sistema solar
// ------------------------------------------------------------------------------
// Los siete planetas nuevos (Mercurio, Venus, Marte, Júpiter, Saturno, Urano y Neptuno)
// los pone el juego: se viaja a ellos desde el menú Planetas, como a Vega o a la Luna.
// Este plugin añade los anillos de Saturno y los de Urano en el cielo de cada uno.
// Coste: un anillo plano de pocos cientos de triángulos, solo en ese planeta.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `sistema-solar`,
    setup(E) {
      const T = E.three();
      if (!T?.BufferGeometry) return;
      function ring(r0, r1, bands, tilt) {
        const N = 128,
          p = [],
          c = [],
          ix = [];
        const k = bands.length;
        for (let b = 0; b < k; b++) {
          const a0 = r0 + ((r1 - r0) * b) / k,
            a1 = r0 + ((r1 - r0) * (b + 0.92)) / k,
            col = new T.Color(bands[b]);
          for (let i = 0; i <= N; i++) {
            const t = (i / N) * Math.PI * 2,
              cs = Math.cos(t),
              sn = Math.sin(t),
              base = p.length / 3;
            p.push(cs * a0, 0, sn * a0, cs * a1, 0, sn * a1);
            c.push(col.r, col.g, col.b, col.r, col.g, col.b);
            i && ix.push(base - 2, base, base - 1, base, base + 1, base - 1, base - 2, base - 1, base, base, base - 1, base + 1);
          }
        }
        const g = new T.BufferGeometry();
        g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(p), 3));
        g.setAttribute(`color`, new T.BufferAttribute(new Float32Array(c), 3));
        g.setIndex(ix);
        const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: !0, transparent: !0, opacity: 0.92, fog: !1, depthWrite: !1 }));
        m.rotation.set(tilt, 0, 0.2);
        m.visible = !1;
        E.world.add(m);
        return m;
      }
      const rings = {
        saturn: () => ring(40 * 1.55, 40 * 2.7, [`#f3dfb0`, `#fff1cf`, `#e6c690`, `#fff6df`, `#d6b98a`, `#f8e8c0`], 0.5),
        uranus: () => ring(34 * 1.7, 34 * 2.0, [`#c9f2f4`, `#a6dde2`], 1.35),
      };
      // Lunas y cuerpos en el cielo de cada planeta: Fobos y Deimos en Marte, Ío, Europa,
      // Ganímedes y Calisto en Júpiter, Titán en Saturno y Tritón en Neptuno.
      function moons(list) {
        const g = new T.Group();
        for (const [r, color, x, y, z] of list) {
          const m = new T.Mesh(new T.SphereGeometry(r, 18, 12), new T.MeshBasicMaterial({ color: new T.Color(color), fog: !1 }));
          m.position.set(x, y, z);
          g.add(m);
        }
        g.visible = !1;
        E.world.add(g);
        return g;
      }
      const skies = {
        mars: () => moons([
          [3.2, `#9a8878`, -60, 52, -140],
          [1.8, `#b8a898`, 120, 38, -160],
        ]),
        jupiter: () => moons([
          [4, `#e8d46a`, -90, 66, -170],
          [3.4, `#d9cdb8`, -20, 82, -190],
          [5, `#a89c8c`, 70, 74, -180],
          [4.6, `#6e655c`, 150, 55, -150],
        ]),
        saturn: () => moons([[6, `#d89a4a`, -130, 66, -170]]),
        neptune: () => moons([[3.6, `#d9c9c4`, 90, 63, -160]]),
        pluto: () => moons([[9, `#b9b2aa`, 40, 48, -120]]), // Caronte, enorme en su cielo
      };
      const madeSky = {};
      const made = {};
      E.bus.on(`frame`, ({ player }) => {
        const p = player ?? E.player();
        for (const k of Object.keys(skies)) {
          const on = !!p && p.space === k && !p.inside;
          on && !madeSky[k] && (madeSky[k] = skies[k]());
          madeSky[k] && (madeSky[k].visible = on);
        }
        for (const k of Object.keys(rings)) {
          const on = !!p && p.space === k && !p.inside;
          on && !made[k] && (made[k] = rings[k]());
          made[k] && (made[k].visible = on);
        }
      });
    },
  });
})();
