// Plugin: menús
// ------------------------------------------------------------------------------
// Una sola plantilla para todas las ventanas: título centrado, volver a la izquierda, cerrar a la
// derecha y el mismo margen en los dos lados. Nada se arrastra hacia abajo:
//  - Ajustes es una cuadrícula de nueve apartados; cada uno se abre en su página.
//  - Los desplegables cortos son botones a la vista y la hora es una barra.
//  - Lo que no cabe se reparte en páginas que se pasan con el dedo, las flechas o los puntos.
// No quita opciones: mueve los mismos controles, con sus mismas acciones, de sitio.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `menus`,
    setup(E, ui = E.ui) {
      if (!ui?.el || typeof document === `undefined` || !document.querySelector) return;
      const dlg = document.querySelector(`dialog`);
      if (!dlg) return;
      E.menus = !0; // interfaz-clara.js deja de plegar Ajustes en acordeones
      const D = document.documentElement;
      D.classList.add(`mn`);
      const es = (e) => (E.es?.(e) ?? e?.textContent ?? ``).trim();
      const svg = (d) => {
        const s = document.createElementNS(`http://www.w3.org/2000/svg`, `svg`);
        s.setAttribute(`viewBox`, `0 0 24 24`);
        s.setAttribute(`aria-hidden`, `true`);
        const p = document.createElementNS(`http://www.w3.org/2000/svg`, `path`);
        return (p.setAttribute(`d`, d), s.append(p), s);
      };
      const boton = (nombre, d, cl, run) => {
        const b = ui.el(`button`, ``, cl);
        return ((b.type = `button`), b.setAttribute(`aria-label`, nombre), b.append(svg(d)), (b.onclick = run), b);
      };
      const IZQ = `M15 5l-7 7 7 7`,
        DER = `M9 5l7 7-7 7`;

      // ================= Páginas en vez de scroll =================
      // El contenido sigue seguido, de arriba abajo, y cada página enseña un tramo. Los cortes se
      // miden: nunca caen dentro de un botón, una tarjeta, una foto o una línea de texto. (Antes se
      // usaban columnas de CSS, pero Safari no respeta «no partir» en las rejillas y en el iPhone
      // salían las tarjetas cortadas.) Si cabe entero, no hay ni páginas ni puntos.
      const barra = ui.el(`div`, ``, `mn-pie`),
        atras = boton(`Página anterior`, IZQ, `mn-flecha`, () => ir(pag - 1)),
        sig = boton(`Página siguiente`, DER, `mn-flecha`, () => ir(pag + 1)),
        puntos = ui.el(`div`, ``, `mn-puntos`);
      (puntos.setAttribute(`role`, `status`), barra.append(atras, puntos, sig));
      barra.hidden = !0;
      let caja = null, // lo que se reparte en páginas
        pag = 0,
        n = 1,
        cortes = [0]; // dónde empieza cada página, y al final dónde acaba la última
      const suave = () => !matchMedia(`(prefers-reduced-motion:reduce)`).matches && !E.api?.lv?.calm?.();
      function pinta() {
        ((atras.disabled = pag <= 0), (sig.disabled = pag >= n - 1));
        if (n <= 9) {
          while (puntos.childElementCount > n || (puntos.firstElementChild && puntos.firstElementChild.tagName !== `BUTTON`)) puntos.lastElementChild.remove();
          while (puntos.childElementCount < n) {
            const k = puntos.childElementCount,
              b = ui.el(`button`, ``, `mn-punto`);
            ((b.type = `button`), b.setAttribute(`aria-label`, `Página ${k + 1}`), (b.onclick = () => ir(k)), puntos.append(b));
          }
          [...puntos.children].forEach((b, k) => (k === pag ? b.setAttribute(`aria-current`, `page`) : b.removeAttribute(`aria-current`)));
        } else {
          let t = puntos.querySelector(`span`);
          t || puntos.replaceChildren((t = ui.el(`span`)));
          const s = `${pag + 1} / ${n}`;
          t.textContent !== s && (t.textContent = s);
        }
      }
      function ir(k, ya) {
        const antes = pag;
        pag = Math.max(0, Math.min(n - 1, k));
        if (caja) {
          const h = caja.clientHeight;
          caja.scrollTop = cortes[pag];
          // lo que ya es de la página siguiente no se asoma por abajo
          const sobra = Math.max(0, h - (cortes[pag + 1] - cortes[pag]));
          caja.style.clipPath = sobra > (pag === 0 && caja.querySelector(`.lv-memo`) ? 11 : 0) ? `inset(-80px -70px ${sobra}px -70px)` : ``; // el título de la ventana queda por encima
          if (!ya && pag !== antes && suave()) caja.animate?.([{ opacity: 0.15 }, { opacity: 1 }], { duration: 170, easing: `ease-out` });
        }
        (dlg.dataset.mnPag !== String(pag) && (dlg.dataset.mnPag = pag), pinta());
      }
      function suelta() {
        if (!caja) return;
        (caja.classList.remove(`mn-cols`), caja.style.removeProperty(`--mn-h`), caja.style.removeProperty(`--mn-cola`), (caja.style.clipPath = ``), (caja.scrollTop = 0), (caja.onscroll = null));
        caja = null;
      }
      const ENTERO = `.lv-rc,.guestbook,.companion-choice,article,li,tr,button,label,input,select,textarea,.mn-ops,.mn-hora,.portrait,canvas,img,svg,video,audio`,
        TITULO = `h3,h4,summary,.mn-campo,.chip-title`;
      // Las piezas que no se parten, en alturas desde lo alto de la caja
      function piezas(c, h) {
        const y0 = c.getBoundingClientRect().top - c.scrollTop,
          l = [];
        // lo de dentro de un desplegable cerrado no se ve, pero Safari le da medidas igual
        const plegado = (e) => { const d = e.closest(`details:not([open])`); return !!d && c.contains(d) && !d.querySelector(`:scope > summary`)?.contains(e); };
        const mete = (r) => r.height > 0 && r.width > 0 && l.push([r.top - y0, r.bottom - y0]);
        for (const e of c.querySelectorAll(ENTERO)) {
          if (plegado(e)) continue;
          const r = e.getBoundingClientRect();
          r.height <= h && mete(r);
        }
        // títulos: se van con lo que viene detrás
        for (const e of c.querySelectorAll(TITULO)) {
          const r = e.getBoundingClientRect();
          if (!r.height || !r.width || plegado(e)) continue;
          let sig = null;
          for (let q = e; q && q !== c && !sig && !(q !== e && q.matches(`.lv-rc,.guestbook,.companion-choice`)); q = q.parentElement) for (let x = q.nextElementSibling; x && !sig; x = x.nextElementSibling) x.getBoundingClientRect().height && (sig = x);
          const d = sig?.querySelector(ENTERO)?.getBoundingClientRect() ?? sig?.getBoundingClientRect(),
            fin = d?.height ? Math.min(d.bottom, d.top + 60) : r.bottom;
          l.push([r.top - y0, Math.max(r.bottom, fin) - y0]);
        }
        // textos: línea a línea
        const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT),
          g = document.createRange();
        for (let t = w.nextNode(); t; t = w.nextNode()) {
          if (!t.data.trim() || plegado(t.parentElement)) continue;
          g.selectNodeContents(t);
          for (const r of g.getClientRects()) mete(r);
        }
        return l;
      }
      function corta(c) {
        const h = c.clientHeight,
          total = c.scrollHeight,
          l = piezas(c, h),
          fin = Math.min(total, Math.max(0, ...l.map((e) => e[1])) + 2),
          k = [0],
          y0 = c.getBoundingClientRect().top - c.scrollTop,
          // lo que siempre estrena página (data-corte)
          fijos = [...c.querySelectorAll(`[data-corte]`)].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect().top - y0);
        for (let y = 0; (fin - y > h + 1 || fijos.some((f) => f > y + 6)) && k.length < 200; ) {
          let hasta = Math.min(y + h, ...fijos.filter((f) => f > y + 6));
          for (let cambia = !0; cambia; ) {
            cambia = !1;
            for (const [a, b] of l) a < hasta - 0.5 && b > hasta + 0.5 && a > y + 1 && ((hasta = a), (cambia = !0));
          }
          // la página siguiente empieza en su primera pieza, sin arrastrar el hueco
          const primera = Math.min(...l.filter((e) => e[0] >= hasta - 1).map((e) => e[0]));
          y = Number.isFinite(primera) ? Math.max(hasta, primera - 4) : hasta;
          k.push(y);
        }
        return (k.push(fin), k);
      }
      // qué se pagina en esta ventana, y cuánto alto tiene
      function cual() {
        const s = dlg.querySelector(`:scope > section`);
        if (!s) return null;
        const mapa = s.querySelector(`.map-right`);
        if (mapa) return estrecho() && dlg.dataset.mnTab !== `lugares` ? null : mapa;
        const traje = s.querySelector(`.outfitter :is(.garments,.extras):not([hidden])`);
        // en pantallas muy bajas se pagina la ventana entera, con el muñeco en la primera
        if (traje && innerHeight < 600 && !bajo()) return s;
        if (traje) return [...s.querySelectorAll(`.outfitter :is(.garments,.extras)`)].find((e) => e.offsetParent) ?? traje;
        return s;
      }
      // móvil tumbado: poca altura; el mapa y el viajero van a dos columnas
      const bajo = () => innerHeight <= 520 && innerWidth > innerHeight;
      const estrecho = () => innerWidth <= 760 && !bajo();
      let ocupado = !1;
      function reparte() {
        if (!dlg.open || ocupado) return;
        ocupado = !0;
        const c = cual(),
          misma = c && c === caja,
          antes = misma ? pag : 0;
        suelta();
        barra.hidden = !0;
        if (c) {
          // alto libre: de donde empieza la caja al borde de abajo de la ventana
          const max = Math.min(bajo() ? innerHeight - 12 : innerHeight * 0.92, innerHeight - (bajo() ? 12 : 24), dlg.classList.contains(`wide-dialog`) ? 760 : 700),
            d = dlg.getBoundingClientRect(),
            resto = d.height - c.getBoundingClientRect().height, // cabecera y márgenes
            libre = Math.floor(max - resto);
          if (c.scrollHeight > libre + 2 && libre > (bajo() ? 60 : 120)) {
            // tumbado, la barra va dentro de la columna y no añade altura a la ventana
            const mb = () => parseFloat(getComputedStyle(c).marginBottom) || 0,
              mb0 = mb();
            c.classList.add(`mn-cols`);
            ((barra.hidden = !1), barra.parentElement !== dlg && dlg.append(barra));
            const dentro = getComputedStyle(barra).position === `absolute`,
              h = Math.max(60, dentro ? libre - (mb() - mb0) : libre - 56);
            c.style.setProperty(`--mn-h`, h + `px`);
            caja = c;
            // con la barra puesta, se ajusta hasta que la ventana cabe justa en la pantalla
            barra.hidden = !1;
            barra.parentElement !== dlg && dlg.append(barra);
            let alto = h;
            for (let k = 0; k < 3; k++) {
              const pasa = dlg.getBoundingClientRect().height - max;
              if (Math.abs(pasa) < 2) break;
              alto = Math.max(bajo() ? 60 : 96, alto - pasa);
              c.style.setProperty(`--mn-h`, alto + `px`);
            }
            cortes = corta(c);
            n = cortes.length - 1;
            // que se pueda bajar hasta la última aunque sea corta
            c.style.setProperty(`--mn-cola`, Math.max(0, Math.ceil(cortes[n - 1] + c.clientHeight - c.scrollHeight)) + `px`);
            barra.hidden = n < 2;
            // si algo mueve la caja (el foco del teclado, el lector de pantalla), se va a esa página
            c.onscroll = () => {
              if (Math.abs(c.scrollTop - cortes[pag]) < 2) return;
              const y = c.scrollTop + c.clientHeight / 2;
              let k = 0;
              while (k < n - 1 && cortes[k + 1] <= y) k++;
              ir(k, !0);
            };
            ir(antes, !0);
          }
        }
        caja || ((dlg.dataset.mnPag = `0`), (pag = 0), (n = 1));
        barra.parentElement !== dlg && dlg.append(barra);
        ocupado = !1;
        mira.takeRecords();
      }
      let cita = 0;
      const pide = () => {
        cancelAnimationFrame(cita);
        cita = requestAnimationFrame(reparte);
      };

      // ================= Controles =================
      // cuántas por fila: las más que quepan sin partir palabras, mejor si las filas salen completas
      const columnas = (t, W = Math.min(382, innerWidth - 72)) => {
        const l = Math.max(...t.flatMap((x) => (x.length > 22 ? [x] : x.split(/\s+/))).map((x) => x.length)) * 7.1 + 9,
          k = t.length,
          caben = [5, 4, 3, 2].filter((c) => c <= k && (W - (c - 1) * 6) / c >= l);
        return caben.find((c) => k % c === 0) ?? caben.find((c) => k % c > 1) ?? caben[0] ?? 1;
      };
      // una lista larga (idiomas): una fila con lo elegido, que abre su propia página
      function lista(sel, i, sub) {
        if (sel.dataset.mn) return;
        const l = sel.closest(`label`),
          t = [...l.childNodes].filter((x) => x !== sel).map((x) => x.textContent).join(``).trim(),
          b = ui.el(`button`, ``, `mn-fila`),
          v = ui.el(`em`),
          d = ui.el(`div`, ``, `mn-hoja`),
          marca = () => (v.textContent = sel.selectedOptions[0]?.textContent ?? ``);
        ((b.type = `button`), b.append(ui.el(`span`, t), v, svg(DER)), marca(), sel.addEventListener(`change`, marca));
        (l.before(b), (d.hidden = !0), d.append(l), opciones(sel, 3));
        b.onclick = () => sub(d, t.length > 22 ? `Idioma` : t, i);
        return d;
      }
      // un <select> pasa a botones a la vista; el <select> sigue ahí para quien lo escuche
      function opciones(sel, porFila) {
        if (sel.dataset.mn) return;
        sel.dataset.mn = `1`;
        const ops = [...sel.options],
          g = ui.el(`div`, ``, `mn-ops`),
          manda = (v) => {
            sel.value = v;
            for (const t of [`input`, `change`]) sel.dispatchEvent(new Event(t, { bubbles: !0 }));
            marca();
          };
        g.setAttribute(`role`, `group`);
        const nombre = [...(sel.closest(`label`)?.childNodes ?? [])].filter((x) => x !== sel).map((x) => x.textContent).join(``).trim();
        nombre && g.setAttribute(`aria-label`, nombre);
        const fila = porFila ?? columnas(ops.map((o) => o.textContent.trim()));
        (g.style.setProperty(`--n`, fila), g.classList.toggle(`mn-densa`, fila > 3));
        const bs = ops.map((o) => {
          const b = ui.el(`button`, o.textContent);
          return ((b.type = `button`), (b.onclick = (e) => (e.preventDefault(), manda(o.value))), g.append(b), b);
        });
        const marca = () => bs.forEach((b, i) => b.setAttribute(`aria-pressed`, String(ops[i].value === sel.value)));
        (marca(), sel.addEventListener(`change`, marca));
        const l = sel.closest(`label`) ?? sel;
        (l.classList.add(`mn-campo`), l.after(g), (sel.tabIndex = -1), sel.setAttribute(`aria-hidden`, `true`));
        return g;
      }
      // la hora: una barra de 0 a 23 y «la de mi reloj»
      function hora(sel) {
        if (sel.dataset.mn) return;
        const ops = [...sel.options],
          horas = ops.filter((o) => /^\d\d:/.test(o.textContent.trim())),
          reloj = ops.find((o) => !horas.includes(o));
        if (horas.length < 12) return opciones(sel);
        sel.dataset.mn = `1`;
        const f = ui.el(`div`, ``, `mn-hora`),
          r = ui.el(`input`),
          t = ui.el(`output`);
        ((r.type = `range`), (r.min = 0), (r.max = horas.length - 1), (r.step = 1), r.setAttribute(`aria-label`, `Hora del día`));
        const b = reloj ? ui.el(`button`, reloj.textContent) : null;
        const pon = (v) => {
          sel.value = v;
          for (const k of [`input`, `change`]) sel.dispatchEvent(new Event(k, { bubbles: !0 }));
          marca();
        };
        const marca = () => {
          const i = horas.findIndex((o) => o.value === sel.value);
          i >= 0 && (r.value = i);
          t.textContent = i >= 0 ? horas[i].textContent.trim() : `${String(new Date().getHours()).padStart(2, `0`)}:${String(new Date().getMinutes()).padStart(2, `0`)}`;
          (r.classList.toggle(`apagada`, i < 0), b?.setAttribute(`aria-pressed`, String(i < 0)));
        };
        r.oninput = () => pon(horas[r.value].value);
        b && ((b.type = `button`), (b.onclick = () => pon(reloj.value)));
        const o = ui.el(`div`, ``, `mn-ops`);
        (o.style.setProperty(`--n`, 1), b && o.append(b), f.append(t, r), marca());
        const l = sel.closest(`label`) ?? sel;
        (l.classList.add(`mn-campo`), l.after(f, o), (sel.tabIndex = -1), sel.setAttribute(`aria-hidden`, `true`));
      }

      // ================= Ajustes: nueve apartados =================
      const AP = [
        [`Día y tiempo`, `#f3d58a`, `M12 4V2m0 20v-2M4 12H2m20 0h-2M6 6 4.6 4.6M19.4 19.4 18 18M6 18l-1.4 1.4M19.4 4.6 18 6M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8`, /^(Hora|Estación|Tiempo|Fiestas)/],
        [`Imagen y sonido`, `#bcd8d0`, `M4 9v6h4l5 4V5L8 9H4m13-1a5 5 0 0 1 0 8m2.5-11a9 9 0 0 1 0 14`, /^(Calidad|Activar sonido|Reducir movimiento|Minimapa|Atenuar|Volumen|Música|Ambiente)/i],
        [`Viajero`, `#e9b9a0`, `M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M5 20c.6-4 3.3-6 7-6s6.4 2 7 6`, /^(Personalizar viajero|Despedir|Pasear con|Jugar con mando|Sensibilidad|Invertir|Girar la cámara)/i],
        [`Gente`, `#cfc3e6`, `M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6M3 19c.5-3.5 2.8-5 6-5s5.5 1.5 6 5M16 5.500a3 3 0 0 1 0 5.200M17.5 14.300c2 .6 3.2 2.1 3.5 4.7`, /^(Chat de cercanía|Voz de cercanía|Traducir los|Idioma en el)/],
        [`Recuerdos`, `#c9dba6`, `M12 20S4 15 4 9.500A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.500C20 15 12 20 12 20`, /^(Guardar mis|Un momento de calma|Ver los recuerdos)/],
        [`Tu paseo`, `#f0c7b6`, `M6 21c4-1 3-5 7-6s4-5 1-7-6 0-8-3M17 3l3 3-3 3`, /^(Tus pasos|Cuaderno|Cancionero|Modo cine)/],
        [`Accesibilidad`, `#b9d3ea`, `M12 3.500a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M4.5 8.500c5 1.5 10 1.5 15 0M12 9.700v4.800m0 0L8.5 21m3.5-6.500L15.5 21`, /^Accesibilidad/],
        [`Idioma`, `#f1dfae`, `M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3.6 6 3.6 9S15 18 12 21c-3-3-3.6-6-3.6-9S9 6 12 3`, null],
        [`Copia y privacidad`, `#d6dccb`, `M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3M9 12l2.2 2.200L15.2 10`, /^(Privacidad|Descargar|Recuperar|Unirme|Mi llave|Tengo una llave|Borrar mis)/],
      ];
      let abierto = null;
      function ajustes(s, h) {
        const items = [...s.children].filter((c) => c !== h && !c.matches(`.close,.mn-inicio,.mn-hoja`));
        const inicio = ui.el(`div`, ``, `mn-inicio`),
          hojas = AP.map(([t]) => {
            const d = ui.el(`div`, ``, `mn-hoja`);
            return ((d.hidden = !0), (d.dataset.t = t), d);
          }),
          resto = hojas[5]; // lo que añada otro plugin y no encaje, a «Tu paseo»
        let fin = null;
        for (const c of items) {
          if (c.matches(`.lv-idioma`)) {
            hojas[7].append(c);
            continue;
          }
          const acc = c.matches(`details.lv-acc`);
          if (acc) {
            ((c.open = !0), hojas[6].append(c));
            continue;
          }
          const t = es(c);
          if (c.tagName === `BUTTON` && /^Continuar|^Volver al paseo/.test(t)) {
            fin = c;
            continue;
          }
          if (c.matches(`.lv-cam-pie`)) continue;
          const i = AP.findIndex((a) => a[3]?.test(t));
          (i >= 0 ? hojas[i] : resto).append(c);
        }
        const subs = [];
        let baja;
        hojas.forEach((d, i) => {
          for (const x of d.querySelectorAll(`select`)) {
            if (/^Hora/.test(es(x.closest(`label`)).slice(0, 4))) hora(x);
            else if (x.options.length > 12 && i !== 7) subs.push(lista(x, i, (h2, t) => baja(h2, t, i)));
            else opciones(x, x.options.length > 12 ? 3 : void 0);
          }
          const b = ui.el(`button`, ``, `mn-ficha`),
            o = ui.el(`i`);
          ((b.type = `button`), o.append(svg(AP[i][2])), (o.style.background = AP[i][1]), b.append(o, ui.el(`span`, AP[i][0])));
          b.onclick = () => abre(i);
          b.hidden = !d.childElementCount;
          inicio.append(b);
        });
        const abre = (i, foco = !0) => {
          abierto = i;
          (dlg.classList.toggle(`mn-dentro`, i != null), (inicio.hidden = i != null));
          hojas.forEach((d, k) => (d.hidden = k !== i));
          subs.forEach((d) => (d.hidden = !0));
          volver.onclick = () => abre(null);
          fin && (fin.hidden = i != null);
          titulo(h, i == null ? `Ajustes` : AP[i][0]);
          volver.hidden = i == null;
          pag = 0;
          suelta();
          reparte();
          foco && (i == null ? inicio.children[ultimo ?? 0]?.focus({ preventScroll: !0 }) : volver.focus({ preventScroll: !0 }));
          i != null && (ultimo = i);
        };
        let ultimo = null;
        // segundo nivel: volver lleva al apartado, no a la cuadrícula
        baja = (d, t, i) => {
          (hojas.forEach((x) => (x.hidden = !0)), (d.hidden = !1), titulo(h, t), (pag = 0), suelta(), reparte());
          (volver.focus({ preventScroll: !0 }), (volver.onclick = () => abre(i)));
        };
        h.after(inicio, ...hojas, ...subs);
        fin && s.append(fin);
        // si se vuelve a montar la misma ventana (al cambiar de idioma, p. ej.) se queda donde estaba
        abre(null, !1);
      }
      const titulo = (h, t) => {
        const k = h.querySelector(`.mn-t`) ?? h;
        k.textContent = t;
      };
      const volver = boton(`Volver`, IZQ, `mn-volver`, () => {});
      volver.hidden = !0;
      // Escape (o atrás en Android) dentro de un apartado vuelve un paso, no cierra
      for (const t of [`keydown`, `cancel`])
        document.addEventListener(
          t,
          (e) => {
            if ((t === `keydown` && e.key !== `Escape`) || !dlg.open || !dlg.classList.contains(`mn-dentro`)) return;
            (e.preventDefault(), e.stopImmediatePropagation(), volver.click());
          },
          !0,
        );

      // ================= Mapa en el móvil: dos pestañas =================
      function mapa(s) {
        const l = s.querySelector(`.map-layout`);
        const t = ui.el(`div`, ``, `mn-tabs`),
          pon = (k) => {
            dlg.dataset.mnTab = k;
            [...t.children].forEach((b) => b.setAttribute(`aria-pressed`, String(b.dataset.k === k)));
            pag = 0;
            suelta();
            reparte();
          };
        for (const [k, n2] of [[`mapa`, `Mapa`], [`lugares`, `Lugares`]]) {
          const b = ui.el(`button`, n2);
          ((b.type = `button`), (b.dataset.k = k), (b.onclick = () => pon(k)), t.append(b));
        }
        l.before(t);
        for (const d of l.querySelectorAll(`details.map-more`)) d.open = !0;
        s.querySelector(`.lv-buscar input`)?.addEventListener(`input`, (e) => e.target.value.trim() && dlg.dataset.mnTab !== `lugares` && estrecho() && (pon(`lugares`), e.target.focus()));
        pon(`mapa`);
      }

      // ================= Al abrir o cambiar una ventana =================
      let hecho = null;
      function revisa() {
        if (!dlg.open) return;
        const s = dlg.querySelector(`:scope > section`),
          h = s?.querySelector(`:scope > h2`);
        if (!h) return;
        if (h !== hecho) {
          const t = es(h);
          hecho = h;
          abierto = null;
          ((dlg.dataset.mnPag = `0`), dlg.classList.remove(`mn-dentro`), delete dlg.dataset.mnTab, suelta(), (pag = 0), (volver.hidden = !0));
          volver.parentElement !== dlg && dlg.prepend(volver);
          t === `A tu ritmo` && ajustes(s, h);
          // Recuerdos: primero buscar, y las estrellas de hoy al final
          const f = s.querySelector(`:scope > .finder`);
          if (f) {
            const a = [];
            for (let e = h.nextElementSibling; e && e !== f; e = e.nextElementSibling) a.push(e);
            f.after(...a);
          }
        }
        s.querySelector(`.map-layout`) && s.querySelector(`.lv-buscar`) && !s.querySelector(`.mn-tabs`) && mapa(s);
        // el viajero: los desplegables, a la vista
        for (const x of s.querySelectorAll(`.outfitter .garments select`)) x.dataset.mn || opciones(x);
        // grupos de opciones sueltos: columnas iguales
        for (const g of s.querySelectorAll(`.lv-chips,.look-chips,.outfit-tabs`)) {
          const k = [...g.children].map((b) => b.textContent.trim());
          k.length && (g.style.setProperty(`--n`, columnas(k)), g.classList.toggle(`mn-densa`, columnas(k) > 3));
        }
        pide();
      }
      const mira = new MutationObserver((l) => {
        if (l.every((m) => barra.contains(m.target) || m.target === volver)) return;
        revisa();
      });
      mira.observe(dlg, { childList: !0, subtree: !0, attributes: !0, attributeFilter: [`open`, `hidden`] });
      addEventListener(`resize`, pide);
      dlg.addEventListener(`load`, pide, !0);
      dlg.addEventListener(`toggle`, pide, !0);
      document.fonts?.ready?.then(pide);
      dlg.addEventListener(`focusin`, (e) => {
        if (!caja?.contains(e.target) || n < 2) return;
        const y = e.target.getBoundingClientRect().top - caja.getBoundingClientRect().top + caja.scrollTop + 2;
        let k = 0;
        while (k < n - 1 && cortes[k + 1] <= y) k++;
        k !== pag && ir(k, !0);
      });
      // con el dedo, a los lados o arriba y abajo; con la rueda, igual
      let dedo = null;
      dlg.addEventListener(`touchstart`, (e) => (dedo = caja && n > 1 && e.touches.length === 1 && caja.contains(e.target) && !e.target.closest(`input[type=range],canvas,.map,textarea`) ? [e.touches[0].clientX, e.touches[0].clientY] : null), { passive: !0 });
      dlg.addEventListener(
        `touchend`,
        (e) => {
          if (!dedo) return;
          const x = e.changedTouches[0].clientX - dedo[0],
            y = e.changedTouches[0].clientY - dedo[1],
            d = Math.abs(x) > Math.abs(y) ? x : y;
          ((dedo = null), Math.abs(d) > 36 && ir(pag + (d < 0 ? 1 : -1)));
        },
        { passive: !0 },
      );
      let rueda = 0;
      dlg.addEventListener(
        `wheel`,
        (e) => {
          if (!caja?.contains(e.target) || n < 2) return;
          const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          if (Math.abs(d) < 8 || performance.now() - rueda < 320) return;
          ((rueda = performance.now()), ir(pag + (d > 0 ? 1 : -1)));
        },
        { passive: !0 },
      );
      // flechas del teclado para pasar de página, salvo al escribir o en una barra
      dlg.addEventListener(`keydown`, (e) => {
        if (n < 2 || !caja || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
        e.key === `ArrowRight` || e.key === `PageDown` ? (e.preventDefault(), ir(pag + 1)) : (e.key === `ArrowLeft` || e.key === `PageUp`) && (e.preventDefault(), ir(pag - 1));
      });
      E.menusApi = { ir, pagina: () => ({ pag, n, visible: !barra.hidden }), reparte };

      const css = document.createElement(`style`);
      css.textContent = `
/* ---- ventana ---- */
.mn dialog[open]{padding:0;border-radius:28px;width:min(430px,calc(100vw - 24px));max-height:none;height:fit-content;overflow:hidden;box-shadow:0 24px 80px #06201a66,inset 0 1px 0 #fffffff2;background:linear-gradient(#fdfaf0,#f7f2e2);--mn-m:24px}
.mn dialog.wide-dialog[open]{width:min(960px,calc(100vw - 24px))}
.mn dialog:has(.outfitter)[open]{width:min(720px,calc(100vw - 24px))}
.mn dialog>section{margin:0 var(--mn-m) 24px;padding:0;position:static;min-width:0}
.mn dialog>section>h2{position:absolute;top:0;left:60px;right:60px;height:68px;margin:0;display:flex;align-items:center;justify-content:center;text-align:center;font-size:1.38rem;line-height:1.12;letter-spacing:-.01em;overflow-wrap:anywhere}
.mn dialog>.close,.mn dialog>.mn-volver{position:absolute;top:12px;width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border:0;border-radius:50%;background:#153c330f;color:inherit;z-index:3;margin:0}
.mn dialog>.close{right:12px;left:auto}.mn dialog>.mn-volver{left:12px}
.mn dialog>.mn-volver[hidden]{display:none}
.mn dialog>.close:hover,.mn dialog>.mn-volver:hover{background:#153c331f}
.mn dialog .mn-volver svg,.mn .mn-flecha svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.mn dialog:before{content:"";display:block;height:68px}
.mn dialog>section>h2+*{margin-top:0}
.mn dialog h3{font-size:1.02rem;margin:18px 0 10px;text-align:center}
.mn dialog p{margin:0 0 12px}
.mn dialog>section>p.muted,.mn dialog .lv-pesca>p,.mn dialog .finder .match-note{text-align:center;text-wrap:balance}
/* ---- páginas ---- */
.mn dialog .mn-cols{height:var(--mn-h);overflow:hidden;overscroll-behavior:contain;touch-action:pinch-zoom}
.mn dialog .mn-cols:after{content:"";display:block;height:var(--mn-cola,0px)}
.mn dialog>section.mn-cols{margin-bottom:0}
/* dentro de una página no hay otra caja con su propio desplazamiento */
.mn dialog>section :is(.vault-list,.maplist,.finder,.match-list,ul,ol){overflow:visible!important;max-height:none!important}
.mn .mn-pie{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;height:56px;padding:0 12px 6px}
.mn .mn-pie[hidden]{display:none}
.mn .mn-flecha{width:44px;height:44px;min-height:44px;padding:0;border:0;border-radius:50%;background:none;color:inherit;display:grid;place-items:center}
.mn .mn-flecha:disabled{opacity:.22}
.mn .mn-puntos{display:flex;justify-content:center;align-items:center;font-variant-numeric:tabular-nums;font-size:.86rem;font-weight:600}
.mn .mn-punto{width:22px;height:32px;min-height:0;min-width:0;padding:0;border:0;background:none;display:grid;place-items:center}
.mn .mn-punto:before{content:"";width:7px;height:7px;border-radius:9px;background:currentColor;opacity:.28;transition:width .2s,opacity .2s}
.mn .mn-punto[aria-current]:before{width:18px;opacity:.9}
/* ---- ajustes ---- */
.mn .mn-inicio{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.mn .mn-inicio[hidden],.mn .mn-hoja[hidden]{display:none}
.mn .mn-ficha{min-width:0;width:100%;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:9px;min-height:112px;padding:15px 5px 9px;border:0;border-radius:20px;background:#fffdf6;box-shadow:0 1px 0 #153c3314,0 4px 14px #153c330d;color:inherit;text-align:center;transition:transform .14s}
.mn .mn-ficha[hidden]{display:none}
.mn .mn-ficha:active{transform:scale(.965)}
.mn .mn-ficha i{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;flex:none}
.mn .mn-ficha svg{width:24px;height:24px;fill:none;stroke:#1c4238;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.mn .mn-ficha span{font-size:.82rem;line-height:1.18;font-weight:600;min-height:2.36em;display:grid;place-items:center;text-wrap:balance}
.mn dialog>section>.primary{margin:16px 0 0;min-height:50px;border-radius:16px;justify-content:center}
.mn .mn-dentro .lv-cam-pie{display:none}
.mn dialog .lv-cam-pie{margin:6px auto -10px}
.mn .mn-hoja>*{margin:0}
.mn .mn-hoja .lv-acc{border:0;padding:0}.mn .mn-hoja .lv-acc>summary{display:none}
.mn .mn-hoja .lv-acc-cuerpo{gap:0;padding:0;display:block}
.mn .mn-hoja .lv-acc-cuerpo>:not(.mn-ops){margin:0}
.mn .mn-hoja .lv-acc-cuerpo>.mn-campo{margin:14px 0 8px!important}.mn .mn-hoja .lv-acc-cuerpo>.mn-campo:first-child{margin-top:0!important}
.mn dialog label.mn-campo{display:block;text-align:center;font-size:.86rem;font-weight:600;opacity:.82;margin:0 0 8px;min-height:0}
.mn dialog label.mn-campo>select{position:absolute;width:1px;height:1px;min-height:0;opacity:0;pointer-events:none;margin:0;padding:0;border:0}
.mn .lv-idioma.mn-campo{display:none}
.mn .mn-ops,.mn dialog :is(.lv-chips,.look-chips){display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:0 0 20px}
.mn .mn-hoja>.mn-ops:last-child{margin-bottom:0}
.mn dialog :is(.mn-ops,.lv-chips,.look-chips)>button{min-height:44px;flex:none;width:calc((100% - (var(--n,3) - 1)*6px)/var(--n,3) - .01px);margin:0;padding:4px 4px;border:1px solid #153c3326;border-radius:13px;background:#fffdf6;color:inherit;font-size:.83rem;font-weight:600;line-height:1.12;display:flex;align-items:center;justify-content:center;text-align:center;box-shadow:none;overflow-wrap:break-word}
.mn dialog .mn-ops>button[aria-pressed=true],.mn dialog :is(.lv-chips,.look-chips)>button.on{background:#1f5145;border-color:#1f5145;color:#fff}
.mn .mn-hora{display:grid;grid-template-columns:72px 1fr;align-items:center;gap:12px;margin:0 0 8px;min-height:48px}
.mn .mn-hora output{font:500 1.5rem/1 Fraunces,serif;text-align:center;font-variant-numeric:tabular-nums}
.mn .mn-hora input{width:100%;margin:0;accent-color:#1f5145;height:44px}
.mn .mn-hora input.apagada{opacity:.45}
.mn dialog .mn-hoja .toggle{display:flex;flex-direction:row-reverse;justify-content:space-between;align-items:center;gap:14px;min-height:56px;margin:0;padding:6px 2px;border-bottom:1px solid #153c331a;font-size:.95rem;font-weight:500}
.mn dialog .mn-hoja .toggle[hidden]{display:none}
.mn dialog .mn-hoja .toggle:last-child{border-bottom:0}
.mn dialog .toggle input[type=checkbox]{appearance:none;-webkit-appearance:none;flex:none;width:50px;height:30px;min-height:0;margin:0;padding:0;border:0;border-radius:99px;background:#153c3333;position:relative;transition:background .18s;cursor:pointer}
.mn dialog .toggle input[type=checkbox]:after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0004;transition:transform .18s}
.mn dialog .toggle input[type=checkbox]:checked{background:#1f5145}
.mn dialog .toggle input[type=checkbox]:checked:after{transform:translateX(20px)}
.mn dialog .mn-hoja .toggle+label.mn-campo,.mn dialog .mn-hoja .mn-ops+.toggle{margin-top:16px}
.mn dialog button.line:not(.look-chips *,.lv-chips *,.maplist *,.match *,.map-switch),.mn dialog .mn-hoja .photo-drop,.mn dialog .mn-hoja>button:not(.mn-fila){display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:54px;margin:0 0 10px;padding:8px 14px;border:0;border-radius:16px;background:#fffdf6;box-shadow:0 1px 0 #153c3314,0 4px 14px #153c330d;color:inherit;font:inherit;font-weight:600;font-size:.95rem;text-align:center}
.mn dialog .mn-hoja>button:last-child,.mn dialog .mn-hoja>.photo-drop:last-child{margin-bottom:0}
.mn dialog .mn-fila{display:grid;grid-template-columns:minmax(0,1fr) auto 18px;align-items:center;gap:8px;width:100%;min-height:56px;padding:6px 2px;border:0;border-bottom:1px solid #153c331a;background:none;color:inherit;font:inherit;font-size:.95rem;font-weight:500;text-align:left}
.mn .mn-fila em{font-style:normal;font-weight:600;opacity:.75;font-size:.88rem}
.mn .mn-fila svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;opacity:.6}
.mn dialog .lv-rc{-webkit-box-decoration-break:clone;box-decoration-break:clone}
.mn dialog :is(.guestbook,.companion-choice){break-inside:avoid}
.mn dialog :is(.lv-rc,.guestbook,.companion-choice){text-align:center;border-radius:20px}
/* ---- recuerdos ---- */
.mn dialog .finder{margin:0}.mn dialog .finder>h3{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);margin:0}
.mn dialog .finder-area{justify-content:center}
.mn dialog .matches{display:block}
.mn dialog .match{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px;margin:0 0 8px;padding:7px 8px 7px 9px;border:0;border-radius:16px;background:#fffdf6;box-shadow:0 1px 0 #153c3314}
.mn dialog .match .memory{padding:0;gap:11px;width:100%;margin:0;min-height:48px}
.mn dialog .match .memory .thumb{width:44px;height:44px;margin:2px}
.mn dialog .match .memory span:not(.thumb){font-size:1.06rem;line-height:1.2}
.mn dialog .match .memory{min-width:0}.mn dialog .match .memory>span:not(.thumb){min-width:0;flex:1}
.mn dialog .match .memory small{font-size:.74rem;line-height:1.25;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.mn dialog .match-links{border:0;gap:4px}
.mn dialog .match-links button{flex:none;width:44px;height:44px;min-height:44px;padding:0;border-radius:50%;background:#153c330d;display:grid;place-items:center}
.mn dialog .match-links button svg{display:block;width:20px;height:20px}
.mn dialog .match-links button span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.mn dialog .match-links button+button:before{display:none}
.mn dialog .match-pages{margin:4px 0 0}
/* ---- mapa ---- */
.mn .mn-tabs{display:none}
.mn dialog .lv-buscar{margin:0 0 12px}
.mn dialog .map-layout{gap:20px;align-items:start}
.mn dialog .map-left .map svg,.mn dialog .map-left .map{max-height:min(560px,calc(92vh - 220px))}
.mn dialog .map-right{min-width:0}
.mn dialog .map-right h3:first-child{margin-top:0}
.mn dialog .map-right .maplist{gap:8px;margin:0 0 12px}
.mn dialog .map-right .maplist button{min-height:52px;border:0;border-radius:14px;background:#fffdf6;box-shadow:0 1px 0 #153c3314;padding:7px 9px;margin:0;font-size:.86rem;align-items:center}
.mn dialog .map-right .maplist button small{display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.mn dialog .map-right .maplist button{min-height:60px}
.mn dialog .map-more>summary{list-style:none;font:500 1.02rem Fraunces,serif;text-align:center;padding:8px 0 10px;pointer-events:none}
.mn dialog .map-more>summary::-webkit-details-marker{display:none}
.mn dialog .map-left>p.muted{text-align:center;font-size:.86rem;margin:10px 0 0}
.mn dialog .map-left .map-switch{justify-content:center;border:0;border-radius:14px;background:#fffdf6;box-shadow:0 1px 0 #153c3314;min-height:44px;margin:0 0 8px}
@media (max-width:760px) and (orientation:portrait),(max-width:760px) and (min-height:521px){
.mn dialog .mn-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;margin:0 0 12px;border-radius:15px;background:#153c3312}
.mn .mn-tabs button{min-height:44px;border:0;border-radius:12px;background:none;color:inherit;font-weight:600;display:grid;place-items:center}
.mn .mn-tabs button[aria-pressed=true]{background:#fffdf6;box-shadow:0 1px 4px #153c3326}
.mn dialog[data-mn-tab=mapa] .map-right,.mn dialog[data-mn-tab=lugares] .map-left{display:none}
.mn dialog .map-left .map{max-width:none;width:100%}
.mn dialog .credit-map{font-size:.62rem;line-height:1.3;text-align:center;display:block}
.mn dialog .credit-map[hidden]{display:none}
}
.mn dialog .mn-densa>button{font-size:.775rem!important;letter-spacing:-.012em;padding:4px 2px!important}
/* ---- viajero ---- */
.mn dialog .outfit-tabs{display:flex;flex-wrap:nowrap;gap:3px;padding:4px;margin:0 0 12px;border-radius:15px;background:#153c3312;grid-column:auto}
.mn dialog .outfit-tabs>button *{font-size:inherit!important;line-height:inherit}
.mn dialog .outfit-tabs>button{flex:1 1 auto;width:auto!important;min-width:0;min-height:44px;margin:0!important;padding:3px 6px!important;border:0!important;border-radius:12px!important;background:none!important;box-shadow:none!important;color:inherit!important;font-size:.8rem;line-height:1.1;display:grid;place-items:center;text-align:center}
.mn dialog .outfit-tabs>button.primary,.mn dialog .outfit-tabs>button.on,.mn dialog .outfit-tabs>button[aria-pressed=true],.mn dialog .outfit-tabs>button[aria-selected=true],.mn dialog .outfit-tabs>button[aria-current]{background:#1f5145!important;color:#fff!important}
.mn dialog .outfitter{align-items:start}
.mn dialog .outfit-side>.vault-chips{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0 0}
.mn dialog .outfit-side>.vault-chips>button.line{margin:0;min-height:48px;font-size:.86rem;padding:4px 8px}
@media (max-width:760px) and (orientation:portrait),(max-width:760px) and (min-height:521px){.mn dialog .outfitter{gap:8px}.mn dialog .outfitter .mannequin{max-width:none;width:100%;display:grid;justify-items:center;position:relative}.mn dialog .outfitter .mannequin canvas{width:auto;height:min(170px,21vh)}.mn dialog .outfitter .mannequin .spin{position:absolute;right:0;top:50%;transform:translateY(-50%);width:auto;margin:0}.mn dialog .outfitter~p.muted{display:none}.mn dialog .outfitter~.primary{margin-top:8px}.mn dialog .outfit-side>.vault-chips{margin-top:6px}.mn dialog .outfit-tabs{margin-bottom:8px}}
@media (max-height:599px) and (orientation:portrait),(min-height:521px) and (max-height:599px){.mn dialog .outfitter,.mn dialog .outfit-side{display:block!important}.mn dialog .outfitter .mannequin{break-inside:avoid;margin:0 0 10px}.mn dialog .outfitter .mannequin canvas{height:min(230px,44vh)!important;width:auto;display:block;margin:0 auto}.mn dialog .outfit-panels{display:block!important}.mn dialog :is(.outfit-side,.outfit-panels .garments,.outfit-panels .garments>*){overflow:visible!important;max-height:none!important;contain:none}.mn dialog .outfit-panels .look-chips{display:block;text-align:center;break-inside:auto!important}.mn dialog .outfit-panels .look-chips>button{display:inline-flex;width:auto;margin:3px;padding:4px 9px!important;vertical-align:top}.mn dialog .outfit-tabs{break-inside:avoid}.mn dialog .outfitter~p.muted{display:none}}
.mn dialog .outfit-panels .look-chips>button{min-height:42px}
.mn dialog .outfit-panels .chip-title{margin:0 0 5px}.mn dialog .outfit-panels .look-chips{margin-bottom:12px}
.mn dialog .outfit-panels{min-height:0!important;height:auto!important;max-height:none!important;overflow:visible!important;padding:0!important}
.mn dialog :is(.outfit-side,.outfitter,.outfit-panels .garments){min-width:0}
.mn dialog .outfit-panels .garments{gap:0;display:block}
.mn dialog .outfit-panels .garments[hidden]{display:none}
.mn dialog .outfit-panels .colour-pick{display:inline-flex!important;flex-direction:column-reverse;align-items:center;justify-content:flex-end;gap:5px;width:calc(25% - 6px);margin:0 3px 10px!important;font-size:.7rem;line-height:1.15;vertical-align:top;min-height:82px;break-inside:avoid}
.mn dialog .outfit-panels .colour-pick input{appearance:none;-webkit-appearance:none;width:44px;height:44px;min-height:44px;padding:0;margin:0;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1px #153c3333;overflow:hidden;cursor:pointer}
.mn dialog .outfit-panels .colour-pick input::-webkit-color-swatch-wrapper{padding:0}.mn dialog .outfit-panels .colour-pick input::-webkit-color-swatch{border:0;border-radius:50%}
.mn dialog .outfit-panels .garments>label{margin:0 0 10px;text-align:center}
.mn dialog .chip-title{text-align:center;margin:2px 0 7px;font-size:.84rem;opacity:.82}
/* ---- panteón ---- */
.mn dialog .vault-nav{display:grid;grid-template-columns:1fr 66px 1fr 1fr .6fr;gap:6px;margin:0 0 8px}
.mn dialog .vault-nav input[type=number]{width:100%;min-width:0;min-height:44px;padding:4px 6px;text-align:center;font-size:16px;margin:0}
.mn dialog section :is(.vault-nav,.vault-tabs,.vault-chips)>button.line,.mn dialog section :is(.vault-tabs,.vault-chips)>button.primary{width:100%;min-width:0;min-height:44px;margin:0;padding:4px;border-radius:13px;font-size:.78rem;line-height:1.1;gap:4px;display:flex;align-items:center;justify-content:center;text-align:center}
.mn dialog .vault-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 8px}
.mn dialog .vault-tabs~.vault-chips{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 6px}
.mn dialog .vault-list{margin:0}.mn dialog .vault-list li{padding:5px 2px}
.mn dialog .vault-list li>button.line{min-height:44px;margin:0;width:auto;padding:4px 14px;border-radius:13px}
.mn dialog .vault-list li.lv-mas{display:block;text-align:center;border:0;opacity:.75;padding:12px 0}
/* ---- crear, fichas y textos ---- */
.mn dialog .photo-drop{display:flex;justify-content:center;width:100%;box-sizing:border-box;border-radius:16px;min-height:54px;margin:0 0 14px}
.mn dialog .lv-steps+p.muted{text-align:center}
.mn dialog .tribute{text-align:center}
.mn dialog .songbook{break-inside:avoid;column-gap:26px;font-size:.8rem;line-height:1.3;margin:0 0 6px}.mn dialog .songbook li{padding:0;margin:0 0 2px}
.mn dialog .songbook li{break-inside:avoid}
.mn dialog .lv-cam h3{text-align:center}
@media (max-width:360px),(max-height:620px){.mn dialog[open]{--mn-m:18px}.mn .mn-ficha{min-height:92px;padding-top:10px;gap:5px}.mn .mn-ficha i{width:38px;height:38px}}
@media (max-width:360px){.mn dialog .outfit-tabs>button{font-size:.68rem!important;padding:3px!important}.mn dialog .outfit-side>.vault-chips>button.line{font-size:.74rem;gap:5px}.mn .mn-ficha span{font-size:.72rem}.mn .mn-inicio{gap:7px}}
/* ---- móvil tumbado ---- */
@media (max-height:520px) and (orientation:landscape){
.mn dialog[open],.mn dialog.wide-dialog[open],.mn dialog:has(.outfitter)[open]{--mn-m:14px;--alto:calc(100dvh - 12px);border-radius:22px;width:min(860px,calc(100vw - 16px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)))}
.mn dialog:not(.wide-dialog):not(:has(.mn-inicio:not([hidden])))[open]{width:min(640px,calc(100vw - 16px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)))}
.mn dialog:before{height:50px}
.mn dialog>section>h2{height:50px;font-size:1.18rem}
.mn dialog>.close,.mn dialog>.mn-volver{top:3px}.mn dialog>.close{right:6px}.mn dialog>.mn-volver{left:6px}
.mn dialog>section{margin-bottom:12px}
.mn .mn-pie{height:42px;padding-bottom:0}.mn .mn-pie .mn-flecha{height:42px;min-height:42px}
.mn dialog h3{margin:8px 0 6px}
.mn .mn-inicio{grid-template-columns:repeat(5,1fr);gap:8px}
.mn .mn-ficha{min-height:0;height:calc((var(--alto) - 50px - 12px - 8px)/2);max-height:112px;padding:6px 4px;gap:5px;justify-content:center;border-radius:16px}
.mn dialog>section:has(>.mn-inicio:not([hidden]))>.primary{display:none}
.mn dialog>section:has(>.mn-inicio:not([hidden])) .lv-cam-pie{position:absolute;top:3px;left:14px;margin:0;z-index:3;width:auto}
.mn .mn-ficha i{width:36px;height:36px;border-radius:12px}.mn .mn-ficha svg{width:20px;height:20px}
.mn .mn-ficha span{min-height:0;font-size:.8rem}
.mn dialog .mn-hoja .toggle{min-height:48px}.mn dialog .mn-ops{margin-bottom:12px}
/* mapa: a la izquierda entero, a la derecha buscar y lugares */
.mn dialog>section:has(>.map-layout){display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);column-gap:14px;margin-bottom:8px}
.mn dialog>section:has(>.map-layout)>.lv-buscar{grid-column:2;grid-row:1;margin:0 0 8px}
.mn dialog>section:has(>.map-layout)>.lv-buscar input{min-height:44px;height:44px;font-size:16px}
.mn dialog>section:has(>.map-layout)>.lv-buscar input::placeholder{font-size:12.5px}
.mn dialog .mn-tabs{display:none}
.mn dialog .map-layout{display:contents}
.mn dialog .map-left{grid-column:1;grid-row:1/span 2;position:static;min-width:0;height:calc(var(--alto) - 58px)}
.mn dialog .map-right{grid-column:2;grid-row:2;min-width:0}
.mn dialog .map-left .map{height:100%;max-height:none;max-width:none;width:100%;margin:0;overflow:hidden;border-radius:16px;background:#f4f3f0}
.mn dialog .map-left .map svg{width:100%;height:100%;max-height:none}
.mn dialog .map-left .map-switch{position:absolute;left:14px;top:4px;z-index:3;width:auto;max-width:34%;min-height:42px;margin:0;padding:4px 14px;font-size:.84rem}
.mn dialog .map-left>p.muted{display:none}
.mn dialog .credit-map:not([hidden]){display:block;position:absolute;left:18px;right:52%;bottom:10px;z-index:2;font-size:.56rem;line-height:1.2;text-shadow:0 0 3px #fff,0 0 3px #fff}
.mn dialog .map-right .maplist{grid-template-columns:1fr 1fr;gap:6px}
.mn dialog .map-right .maplist button{min-height:46px;padding:4px 8px}
.mn dialog .map-right .maplist button small{display:none!important}
.mn dialog:has(.map-layout)>.mn-pie{margin-left:calc(14px + (100% - 42px)*.5454 + 14px);padding:0 8px;position:absolute;left:0;right:0;bottom:2px}
.mn dialog .map-right.mn-cols{margin-bottom:38px}
.mn dialog .vault-tabs~.vault-chips{grid-template-columns:repeat(6,1fr)}
.mn dialog .vault-list{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}.mn dialog .vault-list li{min-width:0}
.mn dialog .vault-list li.lv-otras-t,.mn dialog .vault-list li.lv-mas{grid-column:1/-1}
/* viajero: el muñeco siempre a la vista */
.mn dialog>section:has(>.outfitter){position:static}
.mn dialog .outfitter{display:grid!important;grid-template-columns:196px minmax(0,1fr);gap:0 14px;align-items:start}
.mn dialog .outfitter .mannequin{position:relative;display:grid;justify-items:center;align-content:center;margin:0;max-width:none;width:100%;height:calc(var(--alto) - 50px - 68px);min-height:0;padding:0;overflow:hidden}
.mn dialog .outfitter .mannequin canvas{height:100%!important;max-height:210px;width:auto!important}
.mn dialog .outfitter .mannequin .spin{position:absolute;right:2px;bottom:2px;width:auto;margin:0;padding:4px 8px;min-height:44px;font-size:.78rem}
.mn dialog .outfitter~p.muted{display:none}
.mn dialog .outfit-side{display:block!important;min-width:0;overflow:visible;max-height:none}
.mn dialog .outfit-tabs{margin:0 0 6px;padding:3px}.mn dialog .outfit-tabs>button{min-height:40px}
.mn dialog .outfit-side>.vault-chips{position:absolute;right:14px;bottom:8px;width:calc(50% - 60px);margin:0;gap:6px}
.mn dialog .outfit-side>.vault-chips>button.line{min-height:44px;font-size:.76rem;padding:2px 6px;gap:5px}
.mn dialog>section>.outfitter~.primary{position:absolute;left:14px;bottom:8px;width:196px;min-height:44px;margin:0;font-size:.86rem;padding:4px 8px}
.mn dialog:has(.outfitter)>.mn-pie{position:absolute;left:220px;width:calc(50% - 176px);min-width:150px;bottom:8px;padding:0;grid-template-columns:40px 1fr 40px}
.mn dialog:has(.outfitter)>.mn-pie .mn-punto{width:14px}
.mn dialog .outfit-panels :is(.garments,.extras){margin-bottom:60px}
}

/* ---- misma medida para todo ---- */
.mn dialog :is(.look-chips,.lv-chips,.mn-ops)>button{width:calc((100% - (var(--n,3) - 1)*6px)/var(--n,3) - .01px)!important;flex:none!important}
.mn dialog .outfit-side>.vault-chips{grid-template-columns:1fr 1fr!important}
.mn dialog .outfit-tabs{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:3px}
.mn dialog .outfit-tabs>button{width:100%!important;min-height:46px;font-size:.74rem;padding:2px!important}
.mn dialog .outfitter .mannequin{border-radius:22px;background:radial-gradient(90% 90% at 50% 40%,#f4f3df,#dfe4c6);overflow:hidden}
.mn dialog .outfitter .mannequin canvas{-webkit-mask-image:radial-gradient(70% 70% at 50% 50%,#000 60%,#0000);mask-image:radial-gradient(70% 70% at 50% 50%,#000 60%,#0000);border-radius:0;background:none}
.mn dialog .outfit-panels .look-chips>button{display:flex!important;margin:0!important}
.mn dialog .outfit-panels .look-chips{display:flex!important}
.mn dialog>section>.row,.mn dialog .lv-rc .row{display:grid;grid-template-columns:1fr;gap:8px}.mn dialog .lv-rc .row button.line{width:100%;margin:0}
.mn dialog .guestbook .vault-chips{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mn dialog .guestbook .vault-chips>button.line{width:100%;margin:0;min-height:52px;font-size:.84rem;line-height:1.2;padding:6px 8px}
.mn dialog .guest-notes li{justify-content:center;gap:10px;text-align:center}
/* ---- buscar ---- */
.mn dialog :is(.search,.vault-search){display:block;width:100%;height:54px;min-height:54px;margin:0 0 12px;padding:0 18px 0 50px!important;border:1px solid #153c3326;border-radius:18px;font-size:1.02rem;background:#fffdf6 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231f5145' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='6.500'/%3E%3Cpath d='M15.500 15.500L21 21'/%3E%3C/svg%3E") 16px 50%/22px no-repeat;color:inherit;box-shadow:0 1px 0 #153c3314;outline-offset:-2px;text-align:left}
.lv-especies{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;margin:0 0 12px;padding:2px}
.mn dialog .lv-especie{min-width:0;width:100%;min-height:78px;margin:0;padding:5px 0 4px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:3px;border:0;border-radius:16px;background:none;color:inherit;font-size:.7rem;font-weight:600;line-height:1.1}
.mn dialog .lv-especie img{width:38px;height:38px;margin:4px 0 2px;border-radius:50%;box-shadow:0 0 0 2px #fffdf6,0 0 0 3px #153c3326}
.mn dialog .lv-especie small{font-size:.64rem;opacity:.7;font-weight:500}
.mn dialog .lv-especie[aria-pressed=true]{background:#1f51451a}.mn dialog .lv-especie[aria-pressed=true] img{box-shadow:0 0 0 2px #fffdf6,0 0 0 5px #1f5145}
.lv-pisos{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:0 0 10px}
.mn dialog .lv-pisos>button.line,.lv-piso{width:100%;height:48px;min-height:48px!important;margin:0!important;padding:0!important;border-radius:14px!important;font-size:.92rem!important}
.mn dialog .lv-piso{display:grid;grid-template-rows:auto 1fr;place-items:center;background:#1f5145;color:#fff;font-weight:600}
.mn dialog .lv-piso span{font-size:.62rem;opacity:.85;padding-top:5px;line-height:1}
.mn dialog .lv-piso input{appearance:textfield;-moz-appearance:textfield;width:100%;height:28px;min-height:0;margin:0;padding:0;border:0;background:none;color:inherit;text-align:center;font:600 16px/1 inherit;font-size:16px;font-weight:600}
.mn dialog .lv-piso input::-webkit-inner-spin-button{appearance:none;-webkit-appearance:none}
.mn dialog .lv-que{text-align:center;font-size:.82rem;margin:0 0 8px}
.mn dialog :is(.lv-cartas,.matches){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 14px}
.mn dialog .matches>.match{display:block;margin:0;padding:0;background:none;box-shadow:none;border-radius:0;min-width:0}
.mn dialog .lv-carta{width:100%;min-width:0;height:128px;min-height:128px;margin:0;padding:9px 6px 7px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:2px;border:0;border-radius:18px;background:#fffdf6;box-shadow:0 1px 0 #153c3314,0 4px 14px #153c330d;color:inherit;text-align:center}
.mn dialog .lv-carta:active{transform:scale(.97)}
.mn dialog .lv-carta>img,.mn dialog .lv-carta .thumb{flex:none;width:58px;height:58px;margin:0 0 4px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 2px #fffdf6,0 0 0 3px #c9a25a}
.mn dialog .lv-carta .thumb img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
.mn dialog .lv-carta>span:not(.thumb){display:block;width:100%;font:500 .98rem/1.15 Fraunces,Georgia,serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mn dialog .lv-carta small{display:block;width:100%;margin:0;font:500 .7rem/1.25 "DM Sans",system-ui,sans-serif;opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mn dialog .lv-carta.familia>img{box-shadow:0 0 0 2px #fffdf6,0 0 0 4px #e0a93a}
.mn dialog .finder-area{display:flex;justify-content:center;margin:0 0 8px;font-size:.86rem}
/* ---- crear ---- */
.lv-crea{display:grid;grid-template-rows:minmax(150px,1fr) auto;min-height:calc(min(700px,92vh) - 100px);text-align:center}
.mn dialog .lv-crea .lv-memo-escena{min-height:150px}
.mn dialog .lv-crea .lv-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0 10px}.mn dialog .lv-crea .lv-steps i{height:4px;background:#ffffff2b}.mn dialog .lv-crea .lv-steps i.on{background:#e9c57c}
.mn dialog .lv-crea .chip-title{margin:0 0 6px;color:#e9c57c;opacity:1;font-size:.82rem}
.mn dialog .lv-crea input:not([type=file]){display:block;width:100%;height:50px;min-height:50px;margin:0 0 10px;padding:0 16px;border:1px solid #e9c57c66;border-radius:16px;background:#ffffff17;color:#fff;text-align:center;font-size:1.02rem;outline-offset:-2px;outline-color:#e9c57c}
.mn dialog .lv-crea input::placeholder{color:#ffffffa6}
.lv-crea-especies,.lv-crea-formas,.lv-crea-piedras,.lv-crea-sitios{display:grid;gap:6px;margin:0 0 10px}
.lv-crea-especies{grid-template-columns:repeat(5,minmax(0,1fr))}.lv-crea-formas{grid-template-columns:repeat(4,minmax(0,1fr))}.lv-crea-piedras{grid-template-columns:repeat(6,minmax(0,1fr))}.lv-crea-sitios{grid-template-columns:1fr 1fr}.lv-crea-sitios:has(>:nth-child(5)){grid-template-columns:repeat(5,minmax(0,1fr))}
.mn dialog .lv-op{width:100%;min-width:0;height:62px;min-height:0;margin:0;padding:4px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border:1px solid #ffffff24;border-radius:15px;background:#ffffff12;color:#f7ecd4;font:inherit;font-size:.7rem;font-weight:600;line-height:1.05;overflow:hidden}
.mn dialog .lv-op.on{background:#e9c57c;border-color:#e9c57c;color:#1c2a3c}
.mn dialog .lv-op img{width:32px;height:32px;border-radius:50%;display:block}
.mn dialog .lv-crea-formas .lv-op{height:78px;padding:3px 2px;font-size:.64rem;gap:2px}.mn dialog .lv-crea-formas .lv-op img{width:100%;height:44px;border-radius:11px;object-fit:cover;background:#f4eedd}
.mn dialog .lv-crea-formas .lv-op span{min-height:2.1em;display:grid;place-items:center}
.mn dialog .lv-crea-piedras .lv-op{height:56px;font-size:.64rem}.mn dialog .lv-crea-piedras i{width:26px;height:26px;border-radius:50%;box-shadow:inset -3px -4px 6px #0003,0 0 0 2px #ffffff40}
.mn dialog .lv-crea-sitios .lv-op{height:48px;font-size:.88rem}.mn dialog .lv-crea-sitios:has(>:nth-child(5)) .lv-op{font-size:.68rem}
.mn dialog .lv-crea .muted{margin:0 0 10px;font-size:.8rem;color:#c9d3e2;opacity:1;min-height:2.6em;display:grid;place-items:center;text-wrap:balance}
.lv-crea-pie{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 2px}
.mn dialog .lv-crea .lv-crea-pie>:is(button.line,button.primary,.photo-drop){width:100%;height:52px;min-height:52px;margin:0;padding:0 8px;display:flex;align-items:center;justify-content:center;border-radius:16px;border:1px solid #e9c57c66;background:#ffffff14;color:#fbeecb;font:inherit;font-size:.95rem;font-weight:600;box-shadow:none;cursor:pointer}
.mn dialog .lv-crea .lv-crea-pie>button.primary{background:#e9c57c;border-color:#e9c57c;color:#16233a}
@media (max-height:700px) and (orientation:portrait){.mn dialog .lv-crea-formas .lv-op{height:64px}.mn dialog .lv-crea-formas .lv-op img{height:32px}.mn dialog .lv-op{height:54px}.mn dialog .lv-op img{width:26px;height:26px}}
@media (max-height:640px) and (orientation:portrait){.lv-crea{grid-template-rows:minmax(88px,1fr) auto}.mn dialog .lv-crea .lv-memo-escena{min-height:88px}
.mn dialog .lv-crea-formas .lv-op{height:50px;font-size:.58rem;line-height:1}.mn dialog .lv-crea-formas .lv-op img{height:24px}.mn dialog .lv-crea-piedras .lv-op{height:44px}.mn dialog .lv-crea-piedras i{width:20px;height:20px}
.mn dialog .lv-crea-formas,.mn dialog .lv-crea-piedras,.mn dialog .lv-crea-sitios{margin-bottom:7px;gap:5px}.mn dialog .lv-crea-formas~.chip-title{display:none}.mn dialog .lv-crea .lv-steps{margin:4px 0 7px}.mn dialog .lv-crea-sitios .lv-op{height:42px}
.mn dialog .lv-crea input:not([type=file]),.mn dialog .lv-crea .lv-crea-pie>:is(button.line,button.primary,.photo-drop){height:46px;min-height:46px}}
/* ---- botones de dos en dos ---- */
.mn dialog .lv-memo-mas{display:flex!important;flex-wrap:wrap;justify-content:center}.mn dialog .lv-memo-mas[hidden]{display:none!important}
.mn dialog .lv-memo-mas>button.line{width:calc(50% - 5px);height:84px;min-height:84px;flex-direction:column;gap:6px;font-size:.84rem;text-wrap:balance}
/* ---- taller ---- */
.mn .taller{max-height:min(50vh,460px);padding-bottom:6px}
.mn .taller-head{padding:12px 14px 8px;display:grid;grid-template-columns:1fr auto}.mn .taller-head{align-items:center}.mn .taller-head button{margin:0;min-height:44px}.mn .taller-head strong{font-family:Fraunces,Georgia,serif}
.mn .taller-tabs{flex:none;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;margin:0 12px 10px;padding:3px;border-radius:14px;background:#153c3312;overflow:visible}
.mn .taller-tabs button{width:100%;min-width:0;min-height:42px;margin:0;padding:0 1px;border:0;border-radius:11px;background:none;box-shadow:none;font-size:.68rem;letter-spacing:-.01em;font-weight:600;display:flex;align-items:center;justify-content:center;text-align:center}
.mn .taller-tabs button span{min-width:0}
.mn .taller-tabs button.on{background:#1f5145;color:#fff}
.mn .taller-body{text-align:center;overscroll-behavior:contain}
.mn .taller .look-chips{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:0 0 14px}
.mn .taller .look-chips button{width:100%!important;min-width:0;min-height:50px;margin:0;padding:5px;border:1px solid #153c3326;border-radius:14px;background:#fffdf6;font-size:.78rem;line-height:1.12;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;text-wrap:balance}
.mn .taller .look-chips button.on{background:#1f5145;border-color:#1f5145;color:#fff}
.mn .taller .lv-formas button{min-height:112px;justify-content:flex-start;gap:4px}
.mn .taller .lv-formas img{width:100%;height:68px;object-fit:cover;border-radius:10px;background:#f4eedd}
.mn .taller .lv-formas span{flex:1;display:grid;place-items:center}
.mn .taller .look-swatches{justify-content:center;margin:0 0 12px}.mn .taller .chip-title{margin:2px 0 8px}
@media (max-height:520px) and (orientation:landscape){
.mn .taller{left:auto;right:8px;transform:none;top:8px;bottom:8px;max-height:none;width:min(400px,48vw);animation:none}
.lv-crea{grid-template-rows:none;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:14px;min-height:calc(100dvh - 78px);align-items:center}
.mn dialog .lv-crea .lv-memo-escena{height:100%;margin-right:0}
.mn dialog .lv-op{height:44px}.mn dialog .lv-crea-especies .lv-op{height:50px}.mn dialog .lv-op img{width:24px;height:24px}
.lv-crea-formas{grid-template-columns:repeat(6,minmax(0,1fr))}.mn dialog .lv-crea-formas .lv-op{height:62px;font-size:.56rem;line-height:1}.mn dialog .lv-crea-formas .lv-op img{height:27px}
.mn dialog .lv-crea-piedras .lv-op{height:44px}.mn dialog .lv-crea-piedras i{width:18px;height:18px}
.lv-crea-sitios{grid-template-columns:repeat(4,minmax(0,1fr))}.mn dialog .lv-crea-sitios .lv-op{height:46px;font-size:.78rem}
.mn dialog .lv-crea input:not([type=file]),.mn dialog .lv-crea .lv-crea-pie>:is(button.line,button.primary,.photo-drop){height:44px;min-height:44px;margin-bottom:0}.mn dialog .lv-crea input:not([type=file]){margin-bottom:6px}
.mn dialog .lv-crea .chip-title{margin:0 0 4px}.lv-crea-especies,.lv-crea-formas,.lv-crea-piedras,.lv-crea-sitios{margin:0 0 6px;gap:5px}.mn dialog .lv-crea .lv-steps{margin:0 0 6px}
.mn dialog :is(.lv-cartas,.matches){grid-template-columns:repeat(6,minmax(0,1fr))}
.mn dialog :is(.search,.vault-search){height:44px;min-height:44px;margin-bottom:0}
.mn dialog>section:has(>.lv-pisos),.mn dialog .finder{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;align-content:start}
.mn dialog>section:has(>.lv-pisos)>*,.mn dialog .finder>*{grid-column:1/-1}
.mn dialog>section>.vault-search,.mn dialog .finder>.search{grid-column:1/span 3;grid-row:1}
.mn dialog>section>.lv-pisos,.mn dialog .finder>.finder-area{grid-column:4/span 3;grid-row:1;margin:0}
.mn dialog .lv-pisos>button.line,.mn dialog .lv-piso{height:44px;min-height:44px!important}
.lv-especies{margin:0;padding:0}.mn dialog .lv-especie{min-height:42px;flex-direction:row;justify-content:center;gap:7px;padding:0;font-size:.76rem}.mn dialog .lv-especie img{width:28px;height:28px;margin:0}.mn dialog .lv-especie small{display:none}
.mn dialog .lv-que{margin:0;font-size:.76rem}.mn dialog .finder .match-note{display:none}
.mn dialog .lv-carta{height:112px;min-height:112px;padding-top:7px}.mn dialog .lv-carta>img,.mn dialog .lv-carta .thumb{width:46px;height:46px}
.mn dialog .lv-memo-mas>button.line{width:calc(33.33% - 7px);height:64px;min-height:64px;gap:3px;font-size:.78rem}
}
@media (max-height:340px) and (orientation:landscape){.mn .mn-ficha{gap:3px;padding:3px}.mn .mn-ficha i{width:32px;height:32px}}
@media (prefers-reduced-motion:reduce){.mn dialog *{transition:none!important}}
html.lv-contraste.mn dialog :is(.mn-ficha,.mn-ops>button,.match){border:2px solid #0b1a17!important}`;
      document.head.append(css);
    },
  });
})();
