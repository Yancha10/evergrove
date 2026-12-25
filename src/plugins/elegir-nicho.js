// Plugin: elegir nicho
// ------------------------------------------------------------------------------
// En el panteón, delante de la pared, se puede escoger cualquier nicho y no solo el que toque:
//  * Con el dedo o el ratón: se toca el nicho. Si ya estaba elegido, se abre.
//  * Con los botones ▲ ▼ que salen encima de «Ver a…»: sube y baja por la columna.
//  * Con el teclado: Q o RePág sube, Z o AvPág baja, E abre.
// El elegido lleva un marco de luz. Vale para el panteón redondo y para el de siempre.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `elegir-nicho`,
    setup(E, ui = E.ui) {
      const P = E.api?.pantheon,
        lv = E.api?.lv,
        lienzo = document.querySelector(`canvas`);
      if (!P?.pick || !ui?.app || !lienzo) return;
      const dentro = () => {
        const p = E.player?.();
        return p?.inside && p.interior === `columbario` ? p : null;
      };
      const columna = (n) =>
        P.list()
          .filter((q) => Math.hypot(q.x - n.x, q.z - n.z) < 0.06 && q.face === n.face)
          .sort((a, b) => a.y - b.y);

      // ---------- botones ----------
      const caja = ui.el(`div`, ``, `lv-nichos`);
      ((caja.hidden = !0), caja.setAttribute(`role`, `group`), caja.setAttribute(`aria-label`, `Elegir nicho de esta columna`));
      const flecha = (nombre, d, s) => {
        const b = ui.el(`button`, ``, `lv-nicho-f`);
        ((b.type = `button`), b.setAttribute(`aria-label`, nombre), (b.title = nombre));
        b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        b.onclick = () => mueve(s);
        return b;
      };
      const sube = flecha(`Nicho de arriba`, `M5 15l7-7 7 7`, 1),
        baja = flecha(`Nicho de abajo`, `M5 9l7 7 7-7`, -1),
        cuenta = ui.el(`span`);
      (cuenta.setAttribute(`aria-hidden`, `true`), caja.append(baja, cuenta, sube), ui.app.append(caja));

      function mueve(s) {
        const n = P.cerca();
        if (!n) return;
        const c = columna(n),
          q = c[c.findIndex((e) => e.i === n.i) + s];
        q && P.pick(q.i);
        pinta();
      }

      // ---------- marco de luz ----------
      let marco = null;
      function enmarca(n) {
        const T = E.three();
        if (!n) return void (marco && (marco.visible = !1));
        if (!marco) {
          const s = new lv.pet.Shape(),
            a = 0.335,
            c = `#ffd98a`;
          for (const [p, q] of [[[-a, -a], [a, -a]], [[a, -a], [a, a]], [[a, a], [-a, a]], [[-a, a], [-a, -a]]]) s.pole([...p, 0], [...q, 0], 0.02, 0.02, c, 6);
          for (const x of [-a, a]) for (const y of [-a, a]) s.oval([x, y, 0], [0.034, 0.034, 0.034], c, [0, 0, 0], 8);
          marco = new T.Group();
          marco.add(s.build(lv.uniforms().glow, !1, !1));
          marco.name = `Nicho elegido`;
        }
        const e = lv.scene();
        marco.parent !== e && e.add(marco);
        const [x, z] = n.nx === void 0 ? [n.face, 0] : [n.nx, n.nz];
        (marco.position.set(n.x + x * 0.05, n.y, n.z + z * 0.05), (marco.rotation.y = Math.atan2(x, z)), marco.scale.setScalar(n.nx === void 0 ? 0.92 : 1), (marco.visible = !0));
      }

      let acc = 0,
        ultimo = -1;
      function pinta() {
        const n = dentro() && !document.querySelector(`dialog[open]`) ? P.cerca() : null;
        ((caja.hidden = !n), enmarca(n));
        if (!n) return void (ultimo = -1);
        if (n.i === ultimo) return;
        ultimo = n.i;
        const c = columna(n),
          k = c.findIndex((e) => e.i === n.i);
        ((cuenta.textContent = `${k + 1} / ${c.length}`), (baja.disabled = k <= 0), (sube.disabled = k >= c.length - 1));
      }
      E.bus.on(`frame`, ({ dt = 0.016 }) => {
        if ((acc += dt) < 0.12) return;
        ((acc = 0), pinta());
      });

      // ---------- tocar un nicho ----------
      function apuntado(x, y) {
        const T = E.three(),
          r = lienzo.getBoundingClientRect(),
          cam = lv.camera(),
          o = cam.position,
          v = new T.Vector3(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2, 0.5).unproject(cam).sub(o).normalize();
        let mejor = null,
          lejos = 1e9;
        for (const n of P.list()) {
          const [nx, nz] = n.nx === void 0 ? [n.face, 0] : [n.nx, n.nz],
            de = v.x * nx + v.z * nz; // de frente: el rayo va contra la cara
          if (de >= -0.05) continue;
          const t = ((n.x - o.x) * nx + (n.z - o.z) * nz) / de;
          if (t <= 0.2 || t >= lejos) continue;
          const hx = o.x + v.x * t - n.x,
            hy = o.y + v.y * t - n.y,
            hz = o.z + v.z * t - n.z;
          Math.abs(hy) < 0.35 && Math.hypot(hx, hz) < 0.36 && ((mejor = n), (lejos = t));
        }
        return mejor;
      }
      let toque = null;
      lienzo.addEventListener(`pointerdown`, (e) => (toque = e.isPrimary && e.button === 0 && dentro() ? [e.clientX, e.clientY, performance.now()] : null));
      lienzo.addEventListener(`pointerup`, (e) => {
        const t = toque;
        toque = null;
        if (!t || Math.hypot(e.clientX - t[0], e.clientY - t[1]) > 9 || performance.now() - t[2] > 600) return;
        const p = dentro(),
          n = p && apuntado(e.clientX, e.clientY);
        if (!n) return;
        if (P.cerca()?.i === n.i) return P.open(n.i);
        (P.pick(n.i), pinta());
      });
      window.addEventListener(`keydown`, (e) => {
        const s = { KeyQ: 1, PageUp: 1, KeyZ: -1, PageDown: -1 }[e.code];
        if (!s || caja.hidden || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? ``) || document.querySelector(`dialog[open]`)) return;
        (e.preventDefault(), mueve(s));
      });

      const css = document.createElement(`style`);
      css.textContent = `.lv-nichos{position:fixed;right:calc(16px + env(safe-area-inset-right));bottom:calc(172px + env(safe-area-inset-bottom));z-index:5;display:flex;align-items:center;gap:4px;padding:5px;border-radius:999px;background:rgba(16,42,36,.86);color:#fff;font-weight:600;font-size:.9rem;font-variant-numeric:tabular-nums;box-shadow:0 6px 20px rgba(0,0,0,.25);pointer-events:auto}
.lv-nichos[hidden]{display:none}.lv-nichos span{min-width:42px;text-align:center}
.lv-nicho-f{width:46px;height:46px;min-height:46px;padding:0;margin:0;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;display:grid;place-items:center;touch-action:manipulation}
.lv-nicho-f:active{background:rgba(255,255,255,.34)}.lv-nicho-f:disabled{opacity:.3}.lv-nicho-f svg{width:24px;height:24px}
@media (max-height:480px){.lv-nichos{bottom:calc(136px + env(safe-area-inset-bottom))}}
body.cine .lv-nichos,body.taller-open .lv-nichos{display:none}`;
      document.head.append(css);
    },
  });
})();
