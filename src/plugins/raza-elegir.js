// Plugin: elegir su raza y cómo es
// ------------------------------------------------------------------------------
// Dos piezas que usan «Crear su recuerdo» y la ficha:
//   raza(caja, d, cambia)     buscador con todas las razas de ese animal (src/ext/razas.js)
//   detalles(caja, d, cambia) ojos (uno de cada color), colores, cuerpo y lo que lo hacía único
// y arriba, su figura (src/plugins/mascota.js), que cambia al momento y se gira con el dedo.
// `d` lleva { species, breed, aspecto, image }. Todo es opcional.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `elegir-raza`,
    setup(E, ui = E.ui) {
      const lv = E.api?.lv,
        M = E.mascota,
        Z = E.razas;
      if (!lv?.pet?.Shape || !ui?.show || !M?.build || !Z) return;
      const copia = (o) => JSON.parse(JSON.stringify(o ?? null));
      const NOCHE = `#1b2f4d`;
      const deSerie = (d) => ({ ...M.defaults(M.speciesFor(d)), marks: [] });
      const figura = (d) => Z.lista(d.species) !== `otro`;

      // ---------- Dibujarla ----------
      function pinta(cv, fig, giro, fondo, aire = 1.24, cara = !1) {
        const T = lv.three,
          b = new T.Box3().setFromObject(fig.root.children[0]),
          c = b.getCenter(new T.Vector3()),
          z = b.getSize(new T.Vector3()),
          a = cv.width / cv.height;
        // de retrato: más cerca, con la cabeza en el centro
        if (cara) return lv.pet.render(cv, fig.root, giro, z.y * 0.86, c.y + z.y * 0.15, fondo);
        lv.pet.render(cv, fig.root, giro, Math.max(0.42, z.y * aire, (Math.hypot(z.x, z.z) * aire * 0.92) / a), c.y, fondo);
      }
      function foto(look, w, h, fondo, giro = 0.55, semilla = ``, cara = !1) {
        const cv = document.createElement(`canvas`);
        ((cv.width = w), (cv.height = h));
        const fig = M.build(M.clean(look), lv.uniforms(), semilla);
        try {
          (fig.animate(0, 0, 0, 0.5, !0), pinta(cv, fig, giro, fondo, 1.24, cara));
          return cv.toDataURL(`image/jpeg`, 0.86);
        } finally {
          M.dispose(fig.root);
        }
      }
      // Miniaturas de una en una, y guardadas: elegir raza no frena el móvil
      const MINI = new Map(),
        cola = [];
      const turno = () => {
        const [img, r] = cola.shift() ?? [];
        if (!img) return;
        try {
          if (img.isConnected || !img.src) {
            MINI.has(r.n) || MINI.set(r.n, foto(r.look, 132, 96, NOCHE, 0.55, r.n));
            img.src = MINI.get(r.n);
          }
        } catch (e) {
          console.warn(`[Evergrove] raza`, e);
        }
        cola.length && setTimeout(turno, 12);
      };
      const mini = (img, r) => {
        if (MINI.has(r.n)) return void (img.src = MINI.get(r.n));
        (cola.push([img, r]), cola.length === 1 && setTimeout(turno, 30));
      };

      // La figura grande: respira, mueve la cola y se gira con el dedo
      function escena(cv, d) {
        let fig = null,
          giro = 0.42,
          meta = null, // al elegir los ojos se pone de frente
          t = 0,
          antes = 0,
          tomado = null,
          raf = 0,
          sucio = !0;
        const suelta = () => (fig && M.dispose(fig.root), (fig = null));
        const cuadro = (ms) => {
          raf = requestAnimationFrame(cuadro);
          if (!cv.isConnected) return (cancelAnimationFrame(raf), suelta());
          if (cv.hidden || !cv.clientWidth || document.hidden) return;
          const calma = !!lv.calm?.() || matchMedia(`(prefers-reduced-motion:reduce)`).matches;
          if (!sucio && (calma ? tomado === null && meta === null : ms - antes < (tomado === null ? 66 : 16))) return;
          t += Math.min(0.1, (ms - antes) / 1e3);
          antes = ms;
          if (meta !== null) ((giro += (meta - giro) * (calma ? 1 : 0.22)), Math.abs(meta - giro) < 0.01 && (meta = null));
          const k = Math.min(2, devicePixelRatio || 1, 700 / cv.clientWidth),
            W = Math.round(cv.clientWidth * k),
            H = Math.round(cv.clientHeight * k);
          (cv.width !== W || cv.height !== H) && ((cv.width = W), (cv.height = H));
          try {
            fig ??= M.build(M.clean(d.aspecto ?? deSerie(d), d), lv.uniforms(), d.breed || d.species);
            (fig.animate(t, 0, 0, 0.5, calma), pinta(cv, fig, giro, NOCHE, 1.3));
          } catch (e) {
            console.warn(`[Evergrove] su figura`, e);
          }
          sucio = !1;
        };
        cv.onpointerdown = (e) => ((tomado = e.clientX), (meta = null), cv.setPointerCapture(e.pointerId));
        cv.onpointermove = (e) => tomado !== null && ((giro += (e.clientX - tomado) * 0.014), (tomado = e.clientX), (sucio = !0));
        cv.onpointerup = cv.onpointercancel = () => (tomado = null);
        cv.style.touchAction = `pan-y`;
        raf = requestAnimationFrame(cuadro);
        return { cambia: () => (suelta(), (sucio = !0)), mira: (a) => ((meta = giro + Math.atan2(Math.sin(a - giro), Math.cos(a - giro))), (sucio = !0)) };
      }

      // ---------- Paso: su raza ----------
      function raza(caja, d, cambia) {
        const sp = Z.lista(d.species),
          fila = ui.el(`div`, ``, `lv-raza-fila`),
          q = ui.el(`input`),
          rej = ui.el(`div`, ``, `lv-razas`),
          pie = ui.el(`p`, ``, `lv-raza-pie`);
        let pag = 0;
        ((q.type = `search`), (q.maxLength = 40), (q.autocomplete = `off`), (q.placeholder = sp === `otro` ? `Busca su animal` : `Busca su raza`), q.setAttribute(`aria-label`, q.placeholder));
        const POR = 8;
        const elegir = (r) => {
          const igual = d.breed === r.n;
          ((d.breed = igual ? `` : r.n), (d.aspecto = igual || !r.look ? null : { ...copia(r.look), collar: d.aspecto?.collar ?? r.look.collar, marks: d.aspecto?.marks ?? [] }));
          (pintar(), cambia());
        };
        const flecha = (txt, s, da) => {
          const b = ui.button(txt, () => ((pag += da), pintar()), undefined, `line lv-flecha`);
          return (b.setAttribute(`aria-label`, s), b);
        };
        const izq = flecha(`‹`, `Anteriores`, -1),
          der = flecha(`›`, `Más razas`, 1);
        function pintar() {
          const l = Z.busca(sp, q.value),
            n = Math.max(1, Math.ceil(l.length / POR));
          pag = ((pag % n) + n) % n;
          izq.disabled = der.disabled = n < 2;
          const hay = l.slice(pag * POR, pag * POR + POR);
          rej.replaceChildren(
            ...hay.map((r) => {
              const b = ui.button(r.n, () => elegir(r), undefined, `lv-op`),
                on = d.breed === r.n;
              (b.classList.toggle(`on`, on), b.setAttribute(`aria-pressed`, String(on)));
              if (r.look) {
                const g = ui.el(`img`);
                ((g.alt = ``), b.prepend(g), mini(g, r));
              }
              return b;
            }),
          );
          const suya = Z.limpia(q.value);
          if (!l.length && suya) {
            const b = ui.button(`Usar «${suya}»`, () => ((d.breed = suya), pintar(), cambia()), undefined, `lv-op ancho`);
            (b.classList.toggle(`on`, d.breed === suya), rej.append(b));
          }
          pie.textContent = l.length ? `${pag * POR + 1}-${pag * POR + hay.length} de ${l.length}` : `No está en la lista, pero puedes usar lo que has escrito.`;
        }
        q.oninput = () => ((pag = 0), pintar());
        // Al volver a este paso, se abre por la página donde está la elegida
        const i = Z.busca(sp, ``).findIndex((r) => r.n === d.breed);
        i > 0 && (pag = Math.floor(i / POR));
        (fila.append(izq, q, der), caja.append(fila, rej, pie), pintar());
      }

      // ---------- Paso: cómo es ----------
      const NOMBRES = { cuerpo: `Cuerpo` };
      let ultima = `ojos`;
      function detalles(caja, d, cambia, mira) {
        d.aspecto ??= deSerie(d);
        d.aspecto = M.clean(d.aspecto, d);
        const L = d.aspecto,
          S = M.ESPECIES[L.species],
          quad = !!M.CUERPO[L.species],
          tabs = ui.el(`div`, ``, `lv-det-tabs`),
          p = ui.el(`div`, ``, `lv-det`);
        let cual = `dos`;
        const ya = () => cambia();
        const lista = [[`ojos`, `Ojos`], [`color`, `Color`], [`cuerpo`, NOMBRES.cuerpo], quad && [`suyo`, `Detalles`]].filter(Boolean);
        lista.some(([k]) => k === ultima) || (ultima = `ojos`);
        const grupo = (cl, ...h) => {
          const g = ui.el(`div`, ``, cl);
          return (g.append(...h), g);
        };
        const vuelta = (claves, k, da = 1) => claves[(claves.indexOf(k) + da + claves.length) % claves.length];
        const PAN = {
          ojos() {
            const quien = grupo(
                `lv-det-tres`,
                ...[[`dos`, `Los dos`], [`der`, `Ojo derecho`], [`izq`, `Ojo izquierdo`]].map(([k, t]) => {
                  const b = ui.button(t, () => ((cual = k), pintar()), undefined, `lv-op bajo`);
                  return (b.classList.toggle(`on`, cual === k), b.setAttribute(`aria-pressed`, String(cual === k)), b);
                }),
              ),
              der = L.eyes,
              izq = L.eye2 || L.eyes;
            const col = grupo(
              `lv-det-ojos`,
              ...Object.entries(M.OJOS).map(([k, [t, c]]) => {
                const b = ui.button(t, () => {
                    const a = cual === `izq` ? der : k,
                      z = cual === `der` ? izq : k;
                    ((L.eyes = a), (L.eye2 = z === a ? `` : z), pintar(), ya());
                  }, undefined, `lv-ojo`),
                  on = cual === `dos` ? der === k && izq === k : (cual === `der` ? der : izq) === k,
                  i = ui.el(`i`);
                ((i.style.background = c), b.prepend(i), b.classList.toggle(`on`, on), b.setAttribute(`aria-pressed`, String(on)));
                return b;
              }),
            );
            return [quien, col];
          },
          color() {
            const nom = S.colorNames ?? M.COLOR_NAMES,
              pats = S.patterns;
            const cs = grupo(
              `lv-det-tres`,
              ...[0, 1, 2].map((i) => {
                const l = ui.el(`label`, ``, `lv-op`),
                  x = ui.el(`input`);
                ((x.type = `color`), (x.value = L.colors[i]), x.setAttribute(`aria-label`, nom[i]), (x.oninput = () => ((L.colors[i] = x.value), ya())), l.append(x, ui.el(`span`, nom[i])));
                return l;
              }),
            );
            const mueve = (da) => () => ((L.pattern = vuelta(pats, L.pattern, da)), pintar(), ya());
            const a = ui.button(`‹`, mueve(-1), undefined, `line lv-flecha`),
              z = ui.button(`›`, mueve(1), undefined, `line lv-flecha`),
              t = ui.el(`strong`, M.patName(L.species, L.pattern));
            (a.setAttribute(`aria-label`, `Dibujo anterior`), z.setAttribute(`aria-label`, `Dibujo siguiente`), t.setAttribute(`role`, `status`));
            return [cs, grupo(`lv-raza-fila`, a, t, z)];
          },
          cuerpo() {
            const cl = (o) => Object.keys(o),
              nom = (v) => (Array.isArray(v) ? v[0] : v);
            const op = [
              [`Tamaño`, M.TAMANOS.map((_, i) => i), `size`, (k) => M.TAMANOS[k]],
              quad && [`Cuerpo`, cl(M.COMPLEXION), `build`, (k) => nom(M.COMPLEXION[k])],
              cl(S.ears).length > 1 && [L.species === `pajaro` ? `Cabeza` : L.species === `pez` ? `Aletas` : `Orejas`, cl(S.ears), `ears`, (k) => S.ears[k]],
              cl(S.tails).length > 1 && [`Cola`, cl(S.tails), `tail`, (k) => S.tails[k]],
              quad && [`Pelo`, cl(M.PELO), `coat`, (k) => M.PELO[k]],
              quad && [`Patas`, cl(M.PATAS), `legs`, (k) => nom(M.PATAS[k])],
              quad && [`Hocico`, cl(M.HOCICO), `muzzle`, (k) => M.HOCICO[k]],
              quad && [`Collar`, cl(M.COLLAR), `collar`, (k) => nom(M.COLLAR[k])],
            ].filter(Boolean);
            const g = grupo(
              `lv-det-cuatro`,
              ...op.map(([t, ks, c, v]) => {
                const b = ui.button(t, () => ((L[c] = vuelta(ks, L[c])), (x.textContent = v(L[c])), ya()), undefined, `lv-op`),
                  x = ui.el(`strong`, v(L[c]));
                return (b.append(x), b);
              }),
            );
            return [(g.style.setProperty(`--n`, String(op.length < 4 ? op.length : 4)), g)];
          },
          suyo() {
            return [
              grupo(
                `lv-det-tres`,
                ...Object.entries(M.DETALLES).map(([k, t]) => {
                  const b = ui.button(t, () => ((L.marks = L.marks.includes(k) ? L.marks.filter((x) => x !== k) : [...L.marks, k]), pintar(), ya()), undefined, `lv-op`);
                  return (b.classList.toggle(`on`, L.marks.includes(k)), b.setAttribute(`aria-pressed`, String(L.marks.includes(k))), b);
                }),
              ),
            ];
          },
        };
        const pintar = () => {
          [...tabs.children].forEach((b) => (b.classList.toggle(`on`, b.dataset.k === ultima), b.setAttribute(`aria-pressed`, String(b.dataset.k === ultima))));
          p.replaceChildren(...PAN[ultima]());
          mira?.(ultima === `ojos` ? 0.04 : 0.5);
        };
        for (const [k, t] of lista) {
          const b = ui.button(t, () => ((ultima = k), pintar()), undefined, `lv-op bajo`);
          ((b.dataset.k = k), tabs.append(b));
        }
        tabs.style.setProperty(`--n`, String(lista.length));
        (caja.append(tabs, p), pintar());
      }

      // ---------- Ventana para un recuerdo que ya existe ----------
      function abrir(m) {
        const mio = m.role === `owner` && !m.ajeno;
        const d = { species: m.species, breed: Z.limpia(m.breed), aspecto: copia(M.load(m)), image: m.image };
        const s = ui.show(`Cómo es ${m.name ?? `tu compañero`}`),
          caja = ui.el(`div`, ``, `lv-crea`),
          marco = ui.el(`div`, ``, `lv-memo-escena`),
          lado = ui.el(`div`, ``, `lv-crea-lado`),
          cv = ui.el(`canvas`);
        (cv.setAttribute(`role`, `img`), cv.setAttribute(`aria-label`, `Su figura`), marco.append(cv), caja.append(marco, lado), s.append(caja), s.closest(`dialog`)?.classList.add(`lv-noche`));
        const f = escena(cv, d);
        let paso = 0;
        cv.hidden = !figura(d);
        const pie = (a, b) => {
          const p = ui.el(`div`, ``, `lv-crea-pie`);
          return (p.append(a, b), p);
        };
        const guardar = () => {
          d.aspecto && M.save(m, d.aspecto);
          if (mio) {
            const n = { ...(E.api.memorials.get(m.id) ?? m), breed: d.breed || undefined, aspecto: d.aspecto ?? undefined };
            if (n.dibujada && !n.photos?.length && d.aspecto) n.image = retrato(d); // su retrato era su figura: se hace de nuevo
            E.api.memorials.restyle(n);
          }
          const va = E.api.companion?.() === m.id;
          (va && E.api.accompany?.(E.api.memorials.get(m.id) ?? m), ui.close(), ui.notify(va ? `Listo. ${m.name ?? `Tu compañero`} ya va así a tu lado.` : `Guardado. Se verá así cuando paseéis juntos.`));
        };
        const pintar = () => {
          lado.replaceChildren();
          if (paso === 0) {
            raza(lado, d, () => f.cambia());
            lado.append(pie(figura(d) ? ui.button(`Todas las opciones`, () => M.open(m), undefined, `line`) : ui.button(`Cancelar`, () => ui.close(), undefined, `line`), figura(d) ? ui.button(`Siguiente`, () => ((paso = 1), pintar()), undefined, `primary`) : ui.button(`Guardar`, guardar, undefined, `primary`)));
          } else {
            detalles(lado, d, () => f.cambia(), f.mira);
            lado.append(pie(ui.button(`Atrás`, () => ((paso = 0), pintar()), undefined, `line`), ui.button(`Guardar`, guardar, undefined, `primary`)));
          }
          E.menusApi?.reparte();
        };
        pintar();
      }
      const retrato = (d) => {
        try {
          return d.aspecto && figura(d) ? foto(d.aspecto, 512, 512, `#cfdccf`, M.CUERPO[d.aspecto.species] ? 0.22 : 0.5, d.breed || d.species, !!M.CUERPO[d.aspecto.species]) : null;
        } catch {
          return null;
        }
      };
      E.elegirRaza = { raza, detalles, escena, abrir, retrato, figura };

      const css = document.createElement(`style`);
      css.textContent = `
.lv-crea .lv-memo-escena canvas[hidden]{display:none!important}
.lv-raza-fila{display:grid;grid-template-columns:50px minmax(0,1fr) 50px;gap:8px;align-items:center;margin:0 0 8px}
.mn dialog .lv-crea .lv-raza-fila input{margin:0}
.mn dialog .lv-crea .lv-flecha{width:100%;height:50px;min-height:50px;margin:0;padding:0;display:grid;place-items:center;border-radius:16px;border:1px solid #e9c57c66;background:#ffffff14;color:#fbeecb;font-size:1.7rem;line-height:1}.mn dialog .lv-crea .lv-flecha span{font-size:1.7rem;line-height:.8;margin:-5px 0 0}
.mn dialog .lv-crea .lv-raza-fila>*{align-self:center;margin:0!important}
.mn dialog .lv-crea .lv-flecha:disabled{opacity:.35}
.lv-raza-fila strong{color:#fbeecb;font-size:1rem}
.lv-razas{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:88px;grid-template-rows:88px 88px;gap:6px;align-content:start}
.mn dialog .lv-razas .lv-op{height:88px;min-height:0;justify-content:flex-start;padding:4px 3px;gap:2px;font-size:.66rem;line-height:1.06;text-wrap:balance}
.mn dialog .lv-razas .lv-op img{width:100%;height:46px;border-radius:11px;object-fit:contain;background:#1b2f4d;flex:none}
.mn dialog .lv-razas .lv-op span{flex:1;display:grid;place-items:center;max-height:3.3em;overflow:hidden;overflow-wrap:anywhere}
.mn dialog .lv-razas .lv-op:not(:has(img)){justify-content:center;font-size:.78rem}
.mn dialog .lv-razas .lv-op.ancho{grid-column:1/-1;font-size:.95rem}
.mn dialog .lv-crea .lv-raza-pie{margin:5px 0 7px;font-size:.76rem;color:#c9d3e2;text-align:center;min-height:1.3em}
.lv-det-tabs{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:6px;margin:0 0 10px}
.mn dialog .lv-crea .lv-op.bajo{height:44px;font-size:.8rem}
.lv-det{height:158px;margin:0 0 10px;display:flex;flex-direction:column;justify-content:center;gap:10px}
.lv-det-tres,.lv-det-cuatro{display:grid;gap:6px;grid-template-columns:repeat(3,minmax(0,1fr))}.lv-det-cuatro{grid-template-columns:repeat(var(--n,4),minmax(0,1fr))}
.mn dialog .lv-det .lv-op:not(.bajo){height:74px;font-size:.76rem;text-wrap:balance}
.mn dialog .lv-det .lv-op strong{font-size:.76rem;line-height:1.08;color:#e9c57c}
.mn dialog .lv-crea .lv-det .lv-op input[type=color]{flex:none;width:42px;height:42px;min-height:0;margin:0;padding:0;border:0;border-radius:50%;background:none;cursor:pointer}
.lv-det input[type=color]::-webkit-color-swatch-wrapper{padding:0}.lv-det input[type=color]::-webkit-color-swatch{border:2px solid #ffffff66;border-radius:50%}
.mn dialog .lv-crea .lv-det .lv-raza-fila{margin:0}
.lv-det-ojos{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px 6px}
.mn dialog .lv-ojo{width:100%;min-width:0;height:50px;min-height:0;margin:0;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border:0;border-radius:12px;background:none;color:#f7ecd4;font-size:.66rem;line-height:1;font-weight:600;box-shadow:none}
.mn dialog .lv-ojo i{width:24px;height:24px;border-radius:50%;box-shadow:0 0 0 2px #fffaf0;position:relative}
.mn dialog .lv-ojo i::after{content:"";position:absolute;inset:7px;border-radius:50%;background:#17131c}
.mn dialog .lv-ojo.on{background:#e9c57c;color:#1c2a3c}
@media (max-height:700px) and (orientation:portrait){.lv-razas{grid-auto-rows:72px;grid-template-rows:72px 72px}.mn dialog .lv-razas .lv-op{height:72px;font-size:.6rem}.mn dialog .lv-razas .lv-op img{height:34px}.lv-det{height:140px;gap:6px}.mn dialog .lv-ojo{height:44px}.mn dialog .lv-ojo i{width:20px;height:20px}.mn dialog .lv-det .lv-op:not(.bajo){height:64px}}
@media (max-height:640px) and (orientation:portrait){.lv-razas{grid-auto-rows:62px;grid-template-rows:62px 62px;gap:5px}.mn dialog .lv-razas .lv-op{height:62px;font-size:.56rem}.mn dialog .lv-razas .lv-op img{height:26px}.mn dialog .lv-crea .lv-flecha{height:46px;min-height:46px}.lv-det{height:128px;gap:6px}.mn dialog .lv-ojo{height:38px;font-size:.58rem;gap:2px}.mn dialog .lv-ojo i{width:18px;height:18px}.mn dialog .lv-ojo i::after{inset:5px}.lv-det-ojos{gap:2px 4px}.mn dialog .lv-det .lv-op:not(.bajo){height:58px}.mn dialog .lv-crea .lv-det .lv-op input[type=color]{width:26px;height:26px}.lv-det-tabs{margin:0 0 6px}}
@media (max-height:520px) and (orientation:landscape){.lv-razas{grid-auto-rows:72px;grid-template-rows:72px 72px;gap:5px}.mn dialog .lv-razas .lv-op{height:72px;font-size:.62rem}.mn dialog .lv-razas .lv-op img{height:38px}.mn dialog .lv-crea .lv-flecha{height:44px;min-height:44px}.mn dialog .lv-crea .lv-raza-pie{margin:2px 0 4px;font-size:.7rem}.lv-raza-fila{margin:0 0 6px}
.lv-det{height:134px;gap:6px;margin:0 0 6px}.mn dialog .lv-ojo{height:40px;font-size:.62rem;gap:2px}.mn dialog .lv-ojo i{width:20px;height:20px}.mn dialog .lv-ojo i::after{inset:6px}.lv-det-ojos{gap:2px 4px}.mn dialog .lv-det .lv-op:not(.bajo){height:62px}.lv-det-tabs{margin:0 0 6px}.mn dialog .lv-crea .lv-op.bajo{height:40px}.mn dialog .lv-crea .lv-det .lv-op input[type=color]{width:32px;height:32px}}
@media (max-width:350px){.mn dialog .lv-crea .lv-raza-fila input{padding:0 8px;font-size:.88rem}.lv-raza-fila{grid-template-columns:42px minmax(0,1fr) 42px}}
@media (max-height:360px) and (orientation:landscape){.lv-razas{grid-auto-rows:48px;grid-template-rows:48px 48px}.mn dialog .lv-razas .lv-op{height:48px;font-size:.54rem;gap:0}.mn dialog .lv-razas .lv-op img{height:22px}.mn dialog .lv-crea .lv-raza-pie{margin:0 0 2px;font-size:.62rem}}`;
      document.head.append(css);
    },
  });
})();
