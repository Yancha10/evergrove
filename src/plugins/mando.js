// Plugin: mando
// ------------------------------------------------------------------------------
// Jugar con un mando (Xbox, PlayStation, Switch, Steam Deck o genérico) en consola,
// ordenador o móvil. En cuanto se pulsa algo en el mando desaparece la palanca táctil;
// al tocar la pantalla, vuelve.
//   Palanca izquierda  andar (a fondo, correr)     Palanca derecha   mirar
//   Botón de abajo     acción / aceptar            Botón derecho     volver / cerrar
//   Botón izquierdo    bici                        Botón de arriba   volar y aterrizar
//   Gatillos           bajar y subir en vuelo      LB / RB           alejar y acercar
//   Cruceta            moverse por los botones     Menú / Vista      Ajustes / Mapa
// En los menús: la cruceta o la palanca izquierda cambian de botón, la derecha desplaza.
// Usa la disposición «standard» de la Gamepad API. evergrove.js llama a E._mando() al
// leer los controles; las pulsaciones se traducen a las teclas que ya existían.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `mando`,
    setup(E, ui = E.ui) {
      const nav = globalThis.navigator;
      if (!ui?.app || typeof document === `undefined` || typeof nav?.getGamepads !== `function`) return;
      const body = document.body;
      // Navegadores antiguos de Xbox: pide que el mando no se use como ratón.
      try {
        `gamepadInputEmulation` in nav && (nav.gamepadInputEmulation = `gamepad`);
      } catch {}
      const css = document.createElement(`style`);
      css.textContent = `
body.lv-mando .stick{display:none!important}
body.lv-mando .lv-foco{outline:3px solid #ffd977!important;outline-offset:3px;box-shadow:0 0 0 6px rgba(16,47,45,.55)!important}
body.lv-mando .action:before{content:var(--lv-boton);display:inline-grid;place-content:center;width:24px;height:24px;margin-right:9px;border-radius:50%;background:#fff7d2;color:#173c34;font-weight:800;font-size:13px;flex:none}
.lv-mando-ayuda{display:grid;grid-template-columns:auto 1fr;gap:9px 14px;margin:6px 0 16px}
.lv-mando-ayuda dt{font-weight:700}.lv-mando-ayuda dd{margin:0}`;
      document.head.append(css);

      let activo = !1,
        indice = -1,
        antes = [],
        menu = !1, // recorriendo los botones de la pantalla sin un diálogo abierto
        foco = null,
        espera = 0,
        dirAntes = ``,
        ultimo = 0,
        invertir = !!E.storage.get(`mando:invertir`, !1),
        veloc = Number(E.storage.get(`mando:velocidad`, 1)) || 1;
      const vacio = { lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, lb: 0, rb: 0 };
      let S = vacio;

      const marca = (id) => (/054c|playstation|dualshock|dualsense|sony/i.test(id) ? `ps` : /057e|nintendo|switch|joy-?con/i.test(id) ? `sw` : `xb`);
      const NOMBRES = {
        xb: [`A`, `B`, `X`, `Y`, `LB`, `RB`, `LT`, `RT`, `Vista`, `Menú`],
        ps: [`✕`, `○`, `□`, `△`, `L1`, `R1`, `L2`, `R2`, `Create / Share`, `Options`],
        sw: [`B`, `A`, `Y`, `X`, `L`, `R`, `ZL`, `ZR`, `−`, `+`],
      };
      let N = NOMBRES.xb;

      // Zona muerta redonda y respuesta suave cerca del centro.
      function palanca(x, y) {
        const m = Math.hypot(x, y);
        if (!(m > 0.18)) return [0, 0];
        const k = Math.min(1, (m - 0.18) / 0.74) / m;
        return [x * k, y * k];
      }
      function elegir() {
        let pads = [];
        try {
          pads = [...(nav.getGamepads() ?? [])].filter((g) => g && g.connected !== !1 && g.buttons?.length);
        } catch {}
        const usado = (g) => g.buttons.some((b) => b.pressed) || g.axes.slice(0, 4).some((a) => Math.abs(a) > 0.5);
        const actual = pads.find((g) => g.index === indice);
        return actual && usado(actual) ? actual : (pads.find(usado) ?? actual ?? pads.find((g) => g.mapping === `standard`) ?? pads[0]);
      }

      function tecla(code) {
        dispatchEvent(new KeyboardEvent(`keydown`, { code, bubbles: !0 }));
        dispatchEvent(new KeyboardEvent(`keyup`, { code, bubbles: !0 }));
      }
      const dialogo = () => [...document.querySelectorAll(`dialog[open]`)].pop() ?? null;
      const visible = (e) => {
        if (e.disabled || e.closest(`[hidden],[inert]`)) return !1;
        const r = e.getBoundingClientRect(),
          c = getComputedStyle(e);
        return r.width > 3 && r.height > 3 && c.visibility !== `hidden` && c.pointerEvents !== `none`;
      };
      const lista = (raiz) =>
        [...raiz.querySelectorAll(`button,a[href],input:not([type=hidden]):not([type=file]),select,textarea,summary,[role=button]`)].filter(visible);
      function enfocar(e) {
        foco?.classList.remove(`lv-foco`);
        foco = e ?? null;
        if (!foco) return;
        foco.classList.add(`lv-foco`);
        // Los cuadros de texto solo se abren al aceptar: así no sale el teclado al pasar.
        /^(TEXTAREA)$/.test(foco.tagName) || (foco.tagName === `INPUT` && !/^(checkbox|radio|range|button|submit|color)$/.test(foco.type)) ? document.activeElement?.blur?.() : foco.focus({ preventScroll: !0 });
        foco.scrollIntoView({ block: `nearest`, inline: `nearest` });
      }
      function salir() {
        menu = !1;
        const f = foco;
        enfocar(null);
        f?.blur?.();
      }
      // Busca el siguiente botón en esa dirección: el más cercano, y mejor si está alineado.
      function mover(raiz, dx, dy) {
        const todos = lista(raiz);
        if (!todos.length) return;
        if (!foco || !todos.includes(foco)) {
          const cerrar = (e) => /\bclose\b/.test(e.className);
          return enfocar(todos.find((e) => !cerrar(e)) ?? todos[0]);
        }
        const a = foco.getBoundingClientRect(),
          ax = a.x + a.width / 2,
          ay = a.y + a.height / 2;
        let mejor = null,
          coste = 1 / 0;
        for (const e of todos) {
          if (e === foco) continue;
          const r = e.getBoundingClientRect(),
            x = r.x + r.width / 2 - ax,
            y = r.y + r.height / 2 - ay,
            avance = dx ? x * dx : y * dy;
          if (avance < 4) continue;
          // separación real entre los bordes en el otro eje: 0 si se solapan
          const lado = dx ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right);
          const c = avance + lado * 3 + Math.abs(dx ? y : x) * 0.2;
          c < coste && ((coste = c), (mejor = e));
        }
        mejor && enfocar(mejor);
      }
      const avisar = (e) => {
        e.dispatchEvent(new Event(`input`, { bubbles: !0 }));
        e.dispatchEvent(new Event(`change`, { bubbles: !0 }));
      };
      // Listas y barras: izquierda y derecha cambian el valor. Devuelve si lo ha usado.
      function ajustar(paso) {
        if (foco?.tagName === `SELECT`) {
          const n = Math.max(0, Math.min(foco.options.length - 1, foco.selectedIndex + paso));
          n !== foco.selectedIndex && ((foco.selectedIndex = n), avisar(foco));
          return !0;
        }
        if (foco?.type === `range`) {
          const antes = foco.value;
          paso > 0 ? foco.stepUp() : foco.stepDown();
          foco.value !== antes && avisar(foco);
          return !0;
        }
        return !1;
      }
      function aceptar() {
        if (!foco?.isConnected) return;
        if (foco.tagName === `SELECT`) {
          foco.selectedIndex = (foco.selectedIndex + 1) % foco.options.length;
          return avisar(foco);
        }
        if (foco.type === `range`) return;
        if (foco.matches(`input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),textarea`)) return foco.focus();
        foco.click();
      }
      function boton(nombre) {
        [...document.querySelectorAll(`header nav button`)].find((b) => (b.getAttribute(`aria-label`) || b.textContent).trim() === nombre)?.click();
      }
      const despertar = () => dispatchEvent(new Event(`wheel`)); // devuelve los botones atenuados

      function pulsar(i, dlg) {
        if (dlg || menu) {
          if (i === 0) return aceptar();
          if (i === 1) {
            if (!dlg) return salir();
            const c = [...dlg.querySelectorAll(`button.close,.close button,button[aria-label^="Cerrar"]`)].find(visible);
            return c ? c.click() : ui.close?.();
          }
          if (dlg) return i === 9 && ui.close?.();
        }
        if (i === 0) tecla(`KeyE`);
        else if (i === 1) tecla(`KeyG`);
        else if (i === 2) tecla(`KeyX`);
        else if (i === 3) tecla(`KeyV`);
        else if (i === 8) (salir(), boton(`Mapa`));
        else if (i === 9) (salir(), boton(`Ajustes`));
      }

      function usar(g) {
        N = NOMBRES[marca(g.id ?? ``)];
        body.style.setProperty(`--lv-boton`, JSON.stringify(N[0]));
        if (activo) return;
        activo = !0;
        body.classList.add(`lv-mando`);
        ui.notify?.(`Mando listo. ${N[0]} para las acciones, ${N[3]} para volar y la cruceta para los botones.`);
      }
      function tactil() {
        if (!activo) return;
        activo = !1;
        S = vacio;
        salir();
        body.classList.remove(`lv-mando`);
      }
      addEventListener(`pointerdown`, (e) => e.isTrusted && tactil(), { capture: !0, passive: !0 });

      function paso(ahora) {
        requestAnimationFrame(paso);
        const dt = Math.min(0.1, (ahora - ultimo) / 1000 || 0.016);
        ultimo = ahora;
        const g = document.hidden || document.hasFocus?.() === !1 ? null : elegir();
        if (!g) return ((S = vacio), (antes = []), void 0);
        if (g.index !== indice) ((indice = g.index), (antes = g.buttons.map((b) => b.pressed && activo)));
        const b = g.buttons.map((q) => q.pressed || q.value > 0.5),
          v = (i) => (g.buttons[i]?.value > 0.08 ? g.buttons[i].value : 0),
          [lx, ly] = palanca(g.axes[0] ?? 0, g.axes[1] ?? 0),
          [rx, ry] = palanca(g.axes[2] ?? 0, g.axes[3] ?? 0);
        if (!activo) {
          if (!b.some(Boolean) && !lx && !ly && !rx && !ry) return;
          usar(g);
        }
        const dlg = dialogo();
        foco && !foco.isConnected && enfocar(null);
        dlg && ((menu = !1), foco && !dlg.contains(foco) && enfocar(null));
        S = dlg ? vacio : { lx, ly: -ly, rx, ry, lt: v(6), rt: v(7), lb: b[4] ? 1 : 0, rb: b[5] ? 1 : 0 };
        menu && !dlg && (lx || ly) && salir();

        // Cruceta (y palanca izquierda en los menús), con repetición al mantener
        let dx = (b[15] ? 1 : 0) - (b[14] ? 1 : 0),
          dy = (b[13] ? 1 : 0) - (b[12] ? 1 : 0);
        if (dlg && !dx && !dy && Math.hypot(lx, ly) > 0.55) Math.abs(lx) > Math.abs(ly) ? (dx = Math.sign(lx)) : (dy = Math.sign(ly));
        dx && (dy = 0);
        const dir = dx || dy ? `${dx},${dy}` : ``;
        espera -= dt;
        if (dir && (dir !== dirAntes || espera <= 0)) {
          espera = dir !== dirAntes ? 0.38 : 0.12;
          despertar();
          dlg || (menu = !0);
          (dx && ajustar(dx)) || mover(dlg ?? ui.app, dx, dy);
        }
        dirAntes = dir;
        if (dlg && ry) (dlg.scrollBy(0, ry * dt * 900), dlg.scrollTop);

        for (let i = 0; i < 10; i++) if (b[i] && !antes[i]) (despertar(), pulsar(i, dlg));
        antes = b;
      }
      requestAnimationFrame(paso);

      // Lo que lee el juego en cada fotograma (e = segundos)
      E._mando = (t, e) => {
        if (!activo) return;
        t.x += S.lx;
        t.y += S.ly;
        t.yaw += S.rx * e * 2.4 * veloc;
        t.pitch += S.ry * e * 1.5 * veloc * (invertir ? -1 : 1);
        t.rise += S.rt - S.lt;
        t.zoom += (S.lb - S.rb) * e * 4.5;
        t.fast ||= Math.hypot(S.lx, S.ly) > 0.97;
      };

      function ayuda() {
        const c = ui.show(`Jugar con mando`),
          dl = ui.el(`dl`, ``, `lv-mando-ayuda`);
        for (const [k, d] of [
          [`Palanca izquierda`, `Andar. A fondo, correr.`],
          [`Palanca derecha`, `Mirar alrededor.`],
          [N[0], `Hacer lo que ofrece el botón de la pantalla. En los menús, aceptar.`],
          [N[1], `Saludar. En los menús, volver.`],
          [N[2], `Subir a la bici o bajar.`],
          [N[3], `Volar y aterrizar.`],
          [`${N[6]} y ${N[7]}`, `Bajar y subir mientras vuelas.`],
          [`${N[4]} y ${N[5]}`, `Alejar y acercar la cámara.`],
          [`Cruceta`, `Moverte por los botones de la pantalla.`],
          [N[8], `Mapa.`],
          [N[9], `Ajustes.`],
        ])
          dl.append(ui.el(`dt`, k), ui.el(`dd`, d));
        c.append(dl, ui.el(`p`, `En Xbox, si el mando mueve un cursor, mantén pulsado el botón Menú y elige usar el control para juegos.`, `muted`));
        c.append(ui.button(`Continuar`, () => ui.close(), `arrow`, `primary`));
      }
      E.settings.add(() =>
        [
          ui.button(`Jugar con mando`, ayuda, `keys`),
          activo && ui.toggle?.(`Mando: invertir la mirada vertical`, invertir, (v) => E.storage.set(`mando:invertir`, (invertir = !!v))),
          activo && ui.slider?.(`Mando: velocidad al mirar`, veloc, 0.4, 2, 0.1, (v) => E.storage.set(`mando:velocidad`, (veloc = Number(v) || 1))),
        ].filter(Boolean),
      );
      E.mando = {
        get activo() {
          return activo;
        },
        ayuda,
      };
    },
  });
})();
