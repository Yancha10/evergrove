// Plugin: la ficha es su memorial
// ------------------------------------------------------------------------------
// Al abrir un recuerdo (en el mundo o en un nicho) la primera página ya no es un dibujo sobre
// blanco: es su lápida de verdad, en 3D, de noche y con velas. Se gira con el dedo, el ratón o las
// flechas. Debajo, su nombre, sus palabras y cuatro botones iguales. Lo demás sigue en las páginas
// de después, con los mismos botones de antes ordenados en dos columnas.
//  * Encender una vela o dejar una flor aquí las pone también delante de la lápida.
//  * En un nicho, la lápida está dentro de una hornacina; al aire libre, en un claro del bosque.
//  * Solo dibuja mientras la portada está a la vista, y suelta todo al cerrar.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `ficha-memorial`,
    setup(E, ui = E.ui) {
      const lv = E.api?.lv,
        dlg = document.querySelector?.(`dialog`);
      if (!lv?.lapida || !lv.escena || !ui?.el || !dlg) return;
      const TAU = Math.PI * 2;
      const azar = (n) => {
        let s = (n * 2654435761) >>> 0 || 1;
        return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
      };
      const semilla = (t) => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      const es = (e) => (E.es?.(e) ?? e?.textContent ?? ``).trim();

      // ================= el decorado =================
      function lienzo(w, h, pinta) {
        const c = document.createElement(`canvas`);
        ((c.width = w), (c.height = h), pinta(c.getContext(`2d`), w, h));
        return c;
      }
      const textura = (T, c) => {
        const t = new T.CanvasTexture(c);
        return ((t.colorSpace = `srgb`), t);
      };
      // El claro del bosque: cielo con luna, montes y árboles a lo lejos
      const cielo = (r) =>
        lienzo(768, 512, (g, w, h) => {
          const d = g.createLinearGradient(0, 0, 0, h);
          (d.addColorStop(0, `#0c1a30`), d.addColorStop(0.45, `#1e3a5c`), d.addColorStop(0.72, `#5b6b8c`), d.addColorStop(0.86, `#c99a7a`), (g.fillStyle = d), g.fillRect(0, 0, w, h));
          for (let i = 0; i < 130; i++) ((g.fillStyle = `rgba(255,248,226,${0.25 + r() * 0.75})`), g.beginPath(), g.arc(r() * w, r() * h * 0.55, 0.5 + r() * 1.1, 0, TAU), g.fill());
          const m = g.createRadialGradient(w * 0.72, h * 0.26, 4, w * 0.72, h * 0.26, 110);
          (m.addColorStop(0, `rgba(255,244,214,.95)`), m.addColorStop(0.16, `rgba(255,240,205,.9)`), m.addColorStop(0.2, `rgba(255,232,190,.28)`), m.addColorStop(1, `rgba(255,225,180,0)`), (g.fillStyle = m), g.fillRect(0, 0, w, h));
          [[0.7, `#4a5f7c`, 34, 0.011], [0.78, `#2f4a5e`, 26, 0.017], [0.86, `#1d3a40`, 16, 0.026]].forEach(([y, c, a, f], k) => {
            ((g.fillStyle = c), g.beginPath(), g.moveTo(0, h));
            for (let x = 0; x <= w; x += 6) g.lineTo(x, h * y - Math.abs(Math.sin(x * f + k * 1.7)) * a - Math.sin(x * f * 2.3) * a * 0.3);
            (g.lineTo(w, h), g.fill());
          });
          for (let i = 0; i < 46; i++) {
            const x = r() * w,
              s = 26 + r() * 46,
              y = h * (0.9 + r() * 0.06);
            g.fillStyle = i % 2 ? `#12302e` : `#183a34`;
            if (i % 3) for (let k = 0; k < 4; k++) (g.beginPath(), g.moveTo(x, y - s * (1.5 - k * 0.28)), g.lineTo(x - s * (0.16 + k * 0.09), y - s * (0.95 - k * 0.3)), g.lineTo(x + s * (0.16 + k * 0.09), y - s * (0.95 - k * 0.3)), g.fill());
            else (g.beginPath(), g.arc(x, y - s * 0.8, s * 0.46, 0, TAU), g.arc(x + s * 0.3, y - s * 0.6, s * 0.36, 0, TAU), g.fill(), g.fillRect(x - 3, y - s * 0.5, 6, s * 0.6));
          }
        });
      function brillo(T) {
        return textura(T, lienzo(64, 64, (g) => {
          const d = g.createRadialGradient(32, 32, 1, 32, 32, 32);
          (d.addColorStop(0, `rgba(255,255,255,1)`), d.addColorStop(0.25, `rgba(255,220,150,.55)`), d.addColorStop(1, `rgba(255,190,100,0)`), (g.fillStyle = d), g.fillRect(0, 0, 64, 64));
        }));
      }
      function claro(T, S, r, raiz, suelta) {
        const s = new S(),
          b = new S();
        const fondo = new T.Mesh(new T.PlaneGeometry(17, 11.3), new T.MeshBasicMaterial({ map: textura(T, cielo(r)), fog: !1 }));
        (fondo.position.set(0, 3.15, -6.4), raiz.add(fondo), suelta.push(fondo));
        s.pole([0, -0.5, 0], [0, -0.02, 0], 9, 9, `#31543c`, 40);
        s.pole([0, -0.03, 0.2], [0, 0.005, 0.2], 2.25, 2.1, `#6d6a5e`, 30);
        // losas alrededor y camino de llegada
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * TAU,
            q = 1.95 + (i % 2) * 0.16;
          s.oval([Math.sin(a) * q, 0.006, 0.2 + Math.cos(a) * q], [0.22 + r() * 0.05, 0.035, 0.15], i % 3 ? `#8b877a` : `#767366`, [0, a, 0], 7);
        }
        for (let i = 0; i < 7; i++) s.oval([Math.sin(i * 1.3) * 0.22, 0, 2.5 + i * 0.5], [0.4, 0.03, 0.2], i % 2 ? `#8b877a` : `#7b776a`, [0, r(), 0], 8);
        // hierba y flores
        for (let i = 0; i < 260; i++) {
          const a = r() * TAU,
            q = 2.3 + Math.pow(r(), 0.7) * 4.6,
            x = Math.sin(a) * q,
            z = 0.2 + Math.cos(a) * q;
          if (Math.abs(x) < 0.7 && z > 1.8) continue;
          const h = 0.12 + r() * 0.2;
          for (let k = 0; k < 3; k++) s.pole([x + k * 0.03, 0, z], [x + (k - 1) * 0.09, h, z + (r() - 0.5) * 0.08], 0.014, 0.002, [`#3f6e46`, `#547f4a`, `#2f5a40`][k], 4);
          if (i % 4 === 0) {
            const c = [`#f3e3ea`, `#f0b9c6`, `#c9b8f0`, `#ffe2a0`][(i >> 2) % 4];
            for (let k = 0; k < 5; k++) s.oval([x + Math.sin(k * 1.257) * 0.035, h + 0.03, z + Math.cos(k * 1.257) * 0.035], [0.028, 0.012, 0.022], c, [0, k * 1.257, 0], 5);
            b.oval([x, h + 0.04, z], [0.012, 0.01, 0.012], `#ffd97a`, void 0, 4);
          }
        }
        // setos y dos faroles que enmarcan
        for (const e of [-1, 1]) {
          for (let i = 0; i < 9; i++) s.oval([e * (2.5 + r() * 1.3), 0.25 + r() * 0.3, -1.2 - r() * 1.6], [0.5, 0.45, 0.45], [`#2f5a40`, `#3b6b48`, `#274c3a`][i % 3], [0, r() * 3, 0], 9, 0.1);
          (s.pole([e * 2.05, 0, -0.75], [e * 2.05, 1.75, -0.75], 0.05, 0.035, `#2b2622`, 8), s.pole([e * 2.05, 2.02, -0.75], [e * 2.05, 2.16, -0.75], 0.17, 0.03, `#2b2622`, 8), b.pole([e * 2.05, 1.77, -0.75], [e * 2.05, 2.02, -0.75], 0.1, 0.12, `#ffd98a`, 8));
        }
        return [s, b];
      }
      // La hornacina de un nicho: arco de piedra, pared con otras velas y hiedra
      function hornacina(T, S, r, raiz, suelta) {
        const s = new S(),
          b = new S(),
          P = [`#6b655c`, `#7b746a`, `#5b564f`];
        s.pole([0, -0.5, 0], [0, 0, 0], 7, 7, `#4c4842`, 36);
        s.box([0, 1.6, -1.55], [9, 6, 0.3], `#3f3b38`);
        // sillares del fondo del arco
        for (let y = 0; y < 8; y++) for (let x = -3; x <= 3; x++) s.box([x * 0.62 + (y % 2) * 0.31, 0.2 + y * 0.4, -1.36], [0.59, 0.37, 0.12], [`#57514b`, `#625b54`, `#4e4944`][(x + y * 2 + 9) % 3]);
        // jambas y dovelas
        for (const e of [-1, 1]) for (let y = 0; y < 5; y++) s.box([e * 1.78, 0.22 + y * 0.4, -0.62], [0.6, 0.38, 1.7], P[(y + (e > 0 ? 1 : 0)) % 3]);
        for (let i = 0; i <= 14; i++) {
          const a = (i / 14) * Math.PI;
          s.box([Math.cos(a) * 1.78, 2.02 + Math.sin(a) * 1.42, -0.62], [0.6, 0.47, 1.7], P[i % 3], [0, 0, a]);
        }
        s.oval([0, 3.46, 0.24], [0.2, 0.27, 0.1], `#8a8276`, void 0, 9);
        // muro de fuera, con nichos encendidos
        for (const e of [-1, 1]) for (let x = 0; x < 3; x++) for (let y = 0; y < 5; y++) {
          const px = e * (2.52 + x * 0.86),
            py = 0.5 + y * 0.86;
          (s.box([px, py, -0.1], [0.82, 0.82, 0.3], P[(x + y) % 3]), b.box([px, py - 0.03, 0.055], [0.46, 0.44, 0.02], [`#b56a2c`, `#d08a3c`, `#8a5226`][(x * 2 + y) % 3]), b.oval([px, py - 0.14, 0.08], [0.045, 0.08, 0.02], `#ffd98a`, void 0, 6));
        }
        // peldaño y suelo de losas
        s.box([0, 0.02, 0.1], [3.4, 0.1, 2.5], `#7f786d`).box([0, -0.03, 1.55], [3.9, 0.1, 0.5], `#6b655c`);
        // hiedra por el arco
        for (let i = 0; i < 120; i++) {
          const a = 0.1 + r() * 1.25,
            q = 1.55 + r() * 0.5,
            lado = i % 3 ? -1 : 1;
          s.oval([lado * Math.cos(a) * q, 2.02 + Math.sin(a) * q * 0.8, 0.26 + r() * 0.06], [0.07, 0.05, 0.02], [`#3f6b3c`, `#557f45`, `#2f5634`][i % 3], [0, 0, r() * 3], 6);
        }
        for (let i = 0; i < 34; i++) s.oval([-1.6 + Math.sin(i) * 0.13, 2.1 - i * 0.05, 0.27], [0.065, 0.045, 0.02], [`#3f6b3c`, `#557f45`][i % 2], [0, 0, i], 6);
        void raiz, suelta, T;
        return [s, b];
      }
      function vela(s, b, x, z, h) {
        (s.pole([x, 0, z], [x, 0.03, z], 0.085, 0.075, `#b98b45`, 10), s.pole([x, 0.03, z], [x, h, z], 0.045, 0.042, `#fbf0d4`, 10), b.oval([x, h + 0.062, z], [0.021, 0.055, 0.021], `#ffcf5a`, void 0, 8), b.oval([x, h + 0.045, z], [0.012, 0.028, 0.012], `#fff6d8`, void 0, 6));
      }
      function flor(s, x, z, c, giro) {
        (s.pole([x, 0.04, z + 0.16], [x + Math.sin(giro) * 0.05, 0.07, z - 0.12], 0.009, 0.007, `#4d7a3a`, 5), s.oval([x + 0.03, 0.05, z + 0.04], [0.05, 0.01, 0.022], `#5f8f48`, [0, 0.6, 0], 6));
        for (let i = 0; i < 8; i++) s.oval([x + Math.sin(i * 0.785) * 0.045, 0.085, z - 0.14 + Math.cos(i * 0.785) * 0.045], [0.034, 0.016, 0.024], c, [0.3, i * 0.785, 0], 6);
        s.oval([x, 0.1, z - 0.14], [0.02, 0.014, 0.02], `#e8b13f`, void 0, 6);
      }

      // ================= la escena =================
      let viva = null;
      function escena(canvas, memorial, { nicho = !1, velas = 2, flores = 2, siempre = !1 } = {}) {
        const T = E.three(),
          S = lv.pet.Shape,
          X = lv.escena,
          esc = new X.Scene(),
          cam = new X.Camera(27, 1, 0.1, 40),
          r = azar(semilla(memorial.name) + 3),
          suelta = [],
          base = new T.Group(),
          ofrendas = new T.Group();
        esc.background = new T.Color(nicho ? `#17130f` : `#10203a`);
        const [s, b] = (nicho ? hornacina : claro)(T, S, r, esc, suelta),
          U = lv.uniforms();
        (esc.add(s.build(U.lit, !1, !1), b.build(U.glow, !1, !1), base, ofrendas));
        const cielo = new T.HemisphereLight(nicho ? 0xc9b49a : 0x9fb6e6, nicho ? 0x4a3828 : 0x4a4a3a, nicho ? 1.35 : 1.5),
          clave = new T.DirectionalLight(nicho ? 0xffecd0 : 0xfff0da, nicho ? 1.9 : 1.9),
          contra = new T.DirectionalLight(nicho ? 0xffb066 : 0x8fb4ff, nicho ? 0.5 : 1.1),
          llama = new T.PointLight(0xffb45c, 4, 6, 1.8);
        (clave.position.set(-2, 3.4, 5.5), contra.position.set(3.5, 3, -3), llama.position.set(0, 0.7, 1.7), esc.add(cielo, clave, contra, llama));
        // motas de luz
        const n = nicho ? 26 : 60,
          pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) pos.set([(r() - 0.5) * (nicho ? 3 : 7), 0.2 + r() * 3, (r() - 0.6) * 4], i * 3);
        const gp = new T.BufferGeometry();
        gp.setAttribute(`position`, new T.BufferAttribute(pos, 3));
        const halo = brillo(T),
          motas = new T.Points(gp, new T.PointsMaterial({ map: halo, size: 0.12, color: 0xffe0a0, transparent: !0, opacity: 0.9, depthWrite: !1, blending: T.AdditiveBlending }));
        (esc.add(motas), suelta.push(motas));
        const nieblas = [];

        const yo = {
          giro: -0.32,
          vel: 0,
          tomado: !1,
          libre: 0,
          pon(m) {
            const v = lv.lapida(m);
            v.scale.multiplyScalar(1 / Math.max(1, m.look?.size ?? 1));
            // los árboles y arcos altos caben igual
            const caja = new T.Box3().setFromObject(v),
              alto = caja.max.y;
            (yo.v && X.suelta(yo.v), base.add(v), (yo.v = v), (yo.alto = Math.min(4, Math.max(1.75, alto))));
            // centro de giro en medio de la piedra y su figura
            v.position.x = -Math.max(-0.4, Math.min(0.4, (caja.max.x + caja.min.x) / 2)) * 0.6;
            base.position.y = nicho ? 0.07 : 0.005;
          },
          ofrece() {
            for (const o of [...ofrendas.children]) (ofrendas.remove(o), o.geometry?.dispose(), o.material?.userData?.mio && o.material.dispose());
            const s = new S(),
              b = new S(),
              y = nicho ? 0.07 : 0.01;
            (s.place([0, y, 0]), b.place([0, y, 0]));
            const V = Math.min(9, yo.velas),
              F = Math.min(9, yo.flores),
              q = azar(41);
            nieblas.length = 0;
            for (let i = 0; i < V; i++) {
              const e = i % 2 ? 1 : -1,
                k = i >> 1,
                x = e * (0.62 + k * 0.23),
                z = 1.42 - k * 0.13,
                h = 0.16 + q() * 0.16;
              (vela(s, b, x, z, h), nieblas.push([x, y + h + 0.06, z]));
            }
            for (let i = 0; i < F; i++) flor(s, (i % 2 ? 1 : -1) * (Math.ceil(i / 2) * 0.17), 1.36 + (i % 3) * 0.07, [`#f4e9ec`, `#e88aa0`, `#f3c65a`, `#b79be8`, `#f0f0f4`][i % 5], q() * 3);
            (s.idx.length && ofrendas.add(s.build(U.lit, !1, !1)), b.idx.length && ofrendas.add(b.build(U.glow, !1, !1)));
            if (nieblas.length) {
              const g = new T.BufferGeometry();
              g.setAttribute(`position`, new T.BufferAttribute(new Float32Array(nieblas.flat()), 3));
              const m = new T.PointsMaterial({ map: halo, size: 0.62, color: 0xffb866, transparent: !0, opacity: 0.75, depthWrite: !1, blending: T.AdditiveBlending });
              ((m.userData.mio = !0), ofrendas.add(new T.Points(g, m)));
            }
          },
          velas,
          flores,
        };
        (yo.pon(memorial), yo.ofrece());

        let raf = 0,
          antes = 0,
          t = 0,
          escala = Math.min(2, devicePixelRatio || 1),
          lento = 0,
          nuevo = 0; // resplandor al encender o dejar algo
        const calma = () => !!lv.calm?.() || matchMedia(`(prefers-reduced-motion:reduce)`).matches;
        function mide() {
          const w = canvas.clientWidth,
            h = canvas.clientHeight;
          if (!w || !h) return !1;
          const k = Math.min(escala, 820 / w),
            W = Math.round(w * k),
            H = Math.round(h * k);
          (canvas.width !== W || canvas.height !== H) && ((canvas.width = W), (canvas.height = H));
          return !0;
        }
        function pinta() {
          const a = canvas.width / canvas.height,
            alto = yo.alto + 0.55,
            // que quepan el alto y el ancho de la lápida con su figura
            d = Math.max(alto / 2 / Math.tan((27 * Math.PI) / 360), (nicho ? 1.42 : 1.3) / (Math.tan((27 * Math.PI) / 360) * a)) + 0.9;
          ((cam.aspect = a), cam.position.set(0, alto * 0.6 + 0.2, d), cam.lookAt(0, nicho && a < 1 ? 1.3 : alto * 0.45 + (a < 1 ? 0.18 : 0), 0), cam.updateProjectionMatrix());
          base.rotation.y = yo.giro;
          X.pinta(canvas, esc, cam);
        }
        function cuadro(ms) {
          raf = requestAnimationFrame(cuadro);
          if (!canvas.isConnected) return yo.fin();
          if (!canvas.offsetParent || document.hidden || (!siempre && (dlg.dataset.mnPag ?? `0`) !== `0`)) return;
          const dt = Math.min(0.1, (ms - antes) / 1e3);
          if (dt < (yo.tomado || Math.abs(yo.vel) > 0.05 ? 0.015 : 0.045)) return;
          ((antes = ms), (t += dt));
          if (!yo.tomado) {
            yo.libre += dt;
            ((yo.giro += yo.vel * dt), (yo.vel *= Math.exp(-dt * 2.6)));
            if (yo.libre > 2.6 && !calma()) {
              // vuelve despacio a su frente y se mece un poco
              const meta = Math.round(yo.giro / TAU) * TAU + Math.sin(t * 0.45) * 0.3;
              yo.giro += (meta - yo.giro) * (1 - Math.exp(-dt * 1.1));
            }
          }
          nuevo = Math.max(0, nuevo - dt);
          const L = 0.9 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.04;
          llama.intensity = (1.6 + Math.min(9, yo.velas) * 0.4 + nuevo * 9) * L;
          const p = motas.geometry.attributes.position;
          for (let i = 0; i < p.count; i++) {
            let y = p.getY(i) + dt * (0.05 + (i % 5) * 0.02);
            (y > 3.4 && (y = 0.1), p.setY(i, y), p.setX(i, p.getX(i) + Math.sin(t * 0.7 + i) * dt * 0.05));
          }
          p.needsUpdate = !0;
          if (!mide()) return;
          const t0 = performance.now();
          pinta();
          // si a este móvil le cuesta, menos puntos y no menos fluidez
          performance.now() - t0 > 26 ? ++lento > 6 && escala > 0.9 && ((escala *= 0.8), (lento = 0)) : (lento = Math.max(0, lento - 1));
        }
        yo.fin = () => {
          (cancelAnimationFrame(raf), X.suelta(esc), halo.dispose(), suelta.forEach((o) => (o.material.map?.dispose(), o.material.dispose())));
          viva === yo && (viva = null);
        };
        yo.brilla = () => (nuevo = 0.9);
        yo.pinta = () => mide() && pinta();

        // ---------- girarla ----------
        let x0 = 0,
          tx = 0;
        canvas.addEventListener(`pointerdown`, (e) => {
          ((yo.tomado = !0), (yo.vel = 0), (x0 = e.clientX), (tx = performance.now()));
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {}
        });
        canvas.addEventListener(`pointermove`, (e) => {
          if (!yo.tomado) return;
          const d = (e.clientX - x0) * 0.011,
            q = performance.now();
          ((yo.giro += d), (yo.vel = Math.max(-7, Math.min(7, yo.vel * 0.5 + ((d / Math.max(0.008, (q - tx) / 1e3)) * 0.5)))), (x0 = e.clientX), (tx = q));
        });
        const deja = () => {
          yo.tomado && ((yo.tomado = !1), (yo.libre = 0), performance.now() - tx > 90 && (yo.vel = 0));
        };
        for (const k of [`pointerup`, `pointercancel`, `lostpointercapture`]) canvas.addEventListener(k, deja);
        canvas.addEventListener(`keydown`, (e) => {
          const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          s && (e.preventDefault(), e.stopPropagation(), (yo.giro += s * 0.3), (yo.libre = -1));
        });
        viva?.fin();
        viva = yo;
        raf = requestAnimationFrame(cuadro);
        return yo;
      }

      // Para otras ventanas (crear su recuerdo): la misma lápida, que cambia con lo que se elige
      E.memorial3d = { escena, limpio };
      // Miniaturas de cada forma, hechas de una en una y guardadas
      const MINI = new Map();
      E.memorial3d.miniatura = (img, m) => {
        const k = [m.design, m.look?.material, m.species].join();
        if (MINI.has(k)) return void (img.src = MINI.get(k));
        cola.push([img, m, k]);
        cola.length === 1 && setTimeout(turno, 30);
      };
      const cola = [];
      function turno() {
        const [img, m, k] = cola[0] ?? [];
        if (!img) return;
        if (img.isConnected) {
          try {
            const c = document.createElement(`canvas`);
            ((c.width = 240), (c.height = 160));
            const f = lv.lapida(limpio({ name: ` `, ...m, look: { ...m.look, garden: `nada` } })),
              T = E.three(),
              caja = new T.Box3().setFromObject(f),
              alto = Math.max(caja.max.y, ((caja.max.x - caja.min.x) * 2) / 3) * 1.14,
              g = new T.Group();
            ((f.position.x = -(caja.max.x + caja.min.x) / 2), g.add(f), lv.pet.render(c, g, -0.35, alto, alto * 0.47, `#f4eedd`));
            lv.escena.suelta(g);
            (MINI.set(k, c.toDataURL(`image/jpeg`, 0.86)), (img.src = MINI.get(k)));
          } catch (e) {
            console.warn(`[miniatura]`, e);
          }
        }
        (cola.shift(), cola.length && setTimeout(turno, 16));
      }

      // ================= la portada =================
      const I = {
        vela: `M12 3c2 2.300 2.600 3.600 2.600 4.900a2.600 2.600 0 0 1-5.200 0C9.400 6.600 10 5.300 12 3M9 12h6v9H9zM7 21h10`,
        flor: `M12 9.500a2 2 0 1 0 0 .01M12 7.500c-2.500-4 2.500-4 0 0m2 1c4-2.500 4 2.500 0 2m-1 1.500c2.500 4-3 4-1.500 .5m-2-1.500c-4 1.500-3-3 .5-2.500M12 13v8m0-2c-2 0-3-1-3.500-2.500M12 18c2 0 3-1 3.500-2.500`,
        manda: `M12 15V4m0 0L8 8m4-4l4 4M5 13v6h14v-6`,
        va: `M12 21s-6-5.500-6-10.500a6 6 0 0 1 12 0C18 15.500 12 21 12 21m0-8.300a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400`,
        edita: `M4 20l1-4L16 5l3 3L8 19l-4 1m10-13l3 3`,
      };
      function accion(nombre, dibujo, run) {
        const b = ui.el(`button`, ``, `lv-memo-b`);
        b.type = `button`;
        b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${dibujo}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        b.append(ui.el(`span`, nombre));
        b.onclick = () => run(b);
        return b;
      }
      const FORMAS = [`antigua`, `amor`, `guardian`],
        PIEDRAS = [`marmol`, `granito`, `arenisca`, `marmol`, `pizarra`, `rosa`];
      const busca = (s, re) => [...s.querySelectorAll(`button`)].filter((b) => !b.closest(`.lv-memo`) && re.test(es(b)));

      function portada(m, { nicho = null, mio = null } = {}) {
        const s = dlg.querySelector(`:scope > section`),
          t = s?.querySelector(`:scope > .tribute`);
        if (!t || s.querySelector(`.lv-memo`)) return;
        const libro = s.querySelector(`.guestbook`),
          n = (libro?.querySelector(`.guest-counts`)?.textContent.match(/\d+/g) ?? [2, 2]).map(Number),
          caja = ui.el(`div`, ``, `lv-memo`),
          marco = ui.el(`div`, ``, `lv-memo-escena`),
          c = document.createElement(`canvas`),
          pie = ui.el(`div`, ``, `lv-memo-pie`),
          ac = ui.el(`div`, ``, `lv-memo-acc`);
        ((c.tabIndex = 0), c.setAttribute(`role`, `img`), c.setAttribute(`aria-label`, `Memorial de ` + m.name + `. Se puede girar con las flechas.`));
        (marco.append(c), caja.append(marco, pie));
        for (const e of [...t.children]) e.matches(`.portrait`) ? e.remove() : pie.append(e);
        const y = escena(c, m, { nicho: !!nicho, velas: Math.min(5, 1 + Math.round(n[0] / 4)), flores: Math.min(6, 1 + n[1]) });
        const pulsa = (re) => busca(s, re).filter((b) => !b.disabled).forEach((b) => b.click());
        ac.append(
          accion(`Vela`, I.vela, (b) => (pulsa(/^(Encender una vela|Una vela)$/), y.velas++, y.ofrece(), y.brilla(), hecho(b, `Encendida`))),
          accion(`Flor`, I.flor, (b) => (pulsa(/^(Dejar una flor|Una flor)$/), y.flores++, y.ofrece(), y.brilla(), hecho(b, `Dejada`))),
          accion(`Compartir`, I.manda, () => {
            const k = busca(s, /^Copiar su enlace/)[0];
            k ? k.click() : comparte(m, nicho);
          }),
        );
        // el cuarto: lo que toque en cada caso
        const cuarto = busca(s, /^(Dar este hueco a mi mascota|Abrir su recuerdo)$/)[0] ?? busca(s, /^(Personalizar su memorial|Visitar su rincón|Visitar en 3D)$/)[0] ?? busca(s, /^(Volver al paseo|Ver más mascotas de este piso)$/)[0],
          q = es(cuarto);
        const [nom, dib] = /^Personalizar/.test(q) ? [`Editar`, I.edita] : /^Dar este/.test(q) ? [`Elegir`, I.va] : /^Abrir/.test(q) ? [`Abrir`, I.va] : /^Visitar/.test(q) ? [`Visitar`, I.va] : /^Ver más/.test(q) ? [`Este piso`, I.va] : [`Volver`, I.va];
        ac.append(accion(nom, dib, () => cuarto?.click()));
        pie.append(ac);
        t.replaceWith(caja);
        // Lo demás: los mismos botones, iguales y de dos en dos. Vela, flor y el cuarto ya están arriba
        const mas = ui.el(`div`, ``, `lv-memo-mas`);
        for (const b of [...s.children].filter((e) => e.tagName === `BUTTON`)) (mas.append(b), b.classList.remove(`primary`), b.classList.add(`line`), (b === cuarto || /^(Encender una vela|Vela encendida)$/.test(es(b))) && (b.hidden = !0));
        libro?.querySelector(`.vault-chips`)?.setAttribute(`hidden`, ``);
        const vis = [...mas.children].filter((b) => !b.hidden).length;
        (mas.classList.toggle(`impar`, vis % 2 === 1), caja.after(mas), (mas.dataset.corte = `1`), vis || ((mas.hidden = !0), mas.nextElementSibling && (mas.nextElementSibling.dataset.corte = `1`)));
        dlg.classList.add(`lv-noche`);
        // la lápida que eligió su familia, si solo se conocía su nombre
        const id = nicho?.record?.id;
        id && E.recuerdos?.rpcPublico?.(`eg_mem_public`, { p_id: id }).then((l) => {
          const d = l?.[0]?.data;
          d?.design && viva === y && y.pon({ ...m, design: d.design, look: { ...d.look, adorn: [], aura: void 0 } });
        }, () => 0);
        E.menusApi?.reparte();
        return mio;
      }
      const hecho = (b, t) => {
        ((b.disabled = !0), (b.querySelector(`span`).textContent = t));
      };
      async function comparte(m, n) {
        const texto = `${m.name} · ${n.hall}, piso ${n.level}, nicho ${n.i + 1}`,
          url = location.origin === `null` ? `` : location.href.split(`#`)[0];
        try {
          if (navigator.share) return void (await navigator.share({ title: m.name, text: texto, url }));
          (await navigator.clipboard.writeText(texto + ` ` + url), ui.notify(`Copiado: ya puedes pegarlo donde quieras.`));
        } catch (e) {
          e?.name === `AbortError` || ui.notify(texto);
        }
      }

      // El memorial tal cual, sin lo que no cabe en la portada (árbol, valla, arco…)
      function limpio(m) {
        return { epitaph: ``, plot: `x`, ...m, offerings: [], photos: [], look: { ...(m.look ?? { material: `marmol` }), adorn: (m.look?.adorn ?? []).filter((a) => ![`arbol`, `arco`, `valla`, `flotantes`, `farolillos`, `huellas`].includes(a)), garden: m.look?.garden ?? `nada`, bloom: Math.min(0.35, m.look?.bloom ?? 0.3), aura: void 0 } };
      }

      const luego = (f) => queueMicrotask(() => dlg.open && f());
      E.bus.on(`card`, ({ memorial: m, mine }) => luego(() => portada(limpio(m), { mio: mine })));
      E.bus.on(`nicho`, ({ nicho: n }) =>
        luego(() => {
          const h = semilla(n.name + n.i);
          portada(
            { name: n.name, species: n.species, epitaph: n.words, image: n.claim?.image ?? n.record?.image ?? null, design: n.claim ? `amor` : FORMAS[h % 3], look: { material: PIEDRAS[(h >> 3) % PIEDRAS.length], garden: `nada` }, offerings: [], photos: [], plot: `nicho`, id: `nicho` },
            { nicho: n },
          );
        }),
      );
      dlg.addEventListener(`close`, () => dlg.open || (viva?.fin(), dlg.classList.remove(`lv-noche`))); // si se ha abierto otra enseguida, no se toca
      new MutationObserver(() => dlg.querySelector(`.lv-memo,.lv-crea`) || (viva?.fin(), dlg.classList.remove(`lv-noche`))).observe(dlg, { childList: !0, subtree: !0 });

      const css = document.createElement(`style`);
      css.textContent = `
.mn dialog.lv-noche[open][data-mn-pag="0"]{background:radial-gradient(130% 75% at 50% 32%,#2a4463,#13233b 52%,#0a1424);color:#f7ecd4;box-shadow:0 24px 80px #000a,inset 0 0 0 1px #e9c57c55}
.mn dialog.lv-noche[data-mn-pag="0"]>section>h2{color:#f3d592;font-size:1.6rem;text-shadow:0 2px 10px #000a;pointer-events:none}
.mn dialog.lv-noche[data-mn-pag="0"]>.close{background:#ffffff1f;color:#fff}
.mn dialog.lv-noche>section{margin-left:0;margin-right:0;padding:0 var(--mn-m)}
.lv-memo{display:grid;grid-template-rows:minmax(0,1fr) auto;min-height:min(560px,68vh);text-align:center}
.mn-cols>.lv-memo{height:calc(var(--mn-h) - 1px);min-height:0;margin-bottom:10px}
.lv-memo-escena{position:relative;min-height:0;margin:0 calc(var(--mn-m)*-1)}
.lv-memo-escena canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:pan-y;outline-offset:-6px;-webkit-mask-image:linear-gradient(#0000,#000 9%,#000 88%,#0000);mask-image:linear-gradient(#0000,#000 9%,#000 88%,#0000)}
.mn dialog.lv-noche[data-mn-pag]:not([data-mn-pag="0"]) .lv-memo canvas{display:none} /* en Safari, un lienzo recortado se llevaba el título */
.lv-memo-escena canvas:active{cursor:grabbing}
.mn dialog .lv-memo-pie{position:relative;padding:2px 0 4px}
.mn dialog .lv-memo-pie .kind{margin:0;font-size:.86rem;font-weight:600;letter-spacing:.06em;color:#e9c57c}
.mn dialog .lv-memo-pie blockquote{margin:6px 0 4px;padding:0;border:0;font:italic 500 1.12rem/1.32 Fraunces,Georgia,serif;color:#fdf4de;text-wrap:balance;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.mn dialog .lv-memo-pie .muted{margin:0;font-size:.8rem;color:#c9d3e2;opacity:1}
.lv-memo-acc{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0 0}
.mn dialog .lv-memo-b{min-width:0;height:66px;min-height:66px;margin:0;padding:6px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;border:1px solid #e9c57c4d;border-radius:18px;background:#ffffff14;color:#fbeecb;font:inherit;font-size:.76rem;font-weight:600;line-height:1}
.mn dialog .lv-memo-b svg{width:24px;height:24px;color:#f0cd84}.mn dialog .lv-memo-b:hover{background:#ffffff24}.mn dialog .lv-memo-b:disabled{opacity:1;background:#e9c57c2e}
.mn dialog .lv-memo-mas{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 18px}.mn dialog .lv-memo-mas[hidden]{display:none}
.mn dialog .lv-memo-mas>button.line{margin:0;min-height:64px;font-size:.88rem;line-height:1.2;padding:8px 10px}.mn dialog .lv-memo-mas>button[hidden]{display:none!important}
.mn dialog .lv-memo-mas.impar>button:not([hidden]):last-of-type{grid-column:1/-1}
.mn dialog .guestbook .vault-chips[hidden]{display:none}
@media (max-height:620px) and (orientation:portrait){.mn dialog .lv-memo-pie blockquote{-webkit-line-clamp:2;font-size:1rem}.mn dialog .lv-memo-b{height:58px;min-height:58px}}
@media (max-height:520px) and (orientation:landscape){
.mn dialog.lv-noche:not(.wide-dialog)[open]{width:min(860px,calc(100vw - 16px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)))}
.lv-memo{grid-template-rows:none;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:16px;align-items:center;min-height:calc(100dvh - 76px)}
.lv-memo-escena{height:100%;margin:0 0 0 calc(var(--mn-m)*-1)}
.lv-memo-escena canvas{-webkit-mask-image:linear-gradient(90deg,#000 82%,#0000);mask-image:linear-gradient(90deg,#000 82%,#0000)}
.lv-memo-acc{gap:6px}.mn dialog .lv-memo-b{font-size:.7rem}
.mn dialog .lv-memo-mas{grid-template-columns:repeat(3,1fr)}.mn dialog .lv-memo-mas>button.line{min-height:52px}.mn dialog .lv-memo-mas.impar>button:not([hidden]):last-of-type{grid-column:auto}}
html.lv-contraste.mn dialog.lv-noche[data-mn-pag="0"]{background:#000!important}html.lv-contraste.mn dialog .lv-memo-b{border:2px solid #ffe9b0!important;background:#000;color:#fff}`;
      document.head.append(css);
    },
  });
})();
