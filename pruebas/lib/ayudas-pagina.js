// Ayudas que se cargan dentro de la página antes de cada prueba (en el navegador y sin él).
// Buscan botones y campos por su nombre visible, como lo haría una persona.
(function () {
  if (globalThis.__pr) return;
  const norm = (s) => String(s ?? ``).replace(/\s+/g, ` `).trim().toLowerCase();
  const visible = (el) => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      if (e.hidden || (e.getAttribute?.(`aria-hidden`) === `true` && e !== el)) return false;
      if (e.tagName === `DIALOG` && !e.open) return false;
      // Lo que está dentro de un apartado plegado no se ve (salvo su título)
      if (e.tagName === `DETAILS` && !e.open && !el.closest(`summary`)?.parentElement?.isSameNode(e)) return false;
      // Sin navegador (jsdom) no se aplican las reglas @media, así que solo cuenta el estilo en línea.
      const s = globalThis.__pr?.sinCss ? e.style : getComputedStyle(e);
      if (s.display === `none` || s.visibility === `hidden`) return false;
    }
    return el.isConnected;
  };
  const nombre = (el) => norm(el.getAttribute?.(`aria-label`) || el.title || el.textContent || el.value);
  const coincide = (el, q, exacto) => {
    const n = nombre(el), t = norm(el.textContent);
    if (q instanceof RegExp) return q.test(n) || q.test(t);
    q = norm(q);
    return exacto ? n === q || t === q : n.includes(q) || t.includes(q);
  };
  let marca = 0;
  globalThis.__pr = {
    norm,
    visible,
    nombre,
    // Todos los elementos pulsables visibles cuyo nombre contiene el texto.
    pulsables(q, exacto) {
      const els = [...document.querySelectorAll(`button,[role=button],a[href],summary,[role=tab],[role=menuitem],[role=option],label`)];
      return els.filter((el) => !el.disabled && visible(el) && coincide(el, q, exacto));
    },
    // Marca el primero para que el navegador lo pulse de verdad; devuelve su selector.
    marcar(q, exacto, dentro) {
      let els = this.pulsables(q, exacto);
      if (dentro) els = els.filter((e) => e.closest(dentro));
      // Primero los que tienen el nombre exacto, luego los más cortos.
      els.sort((a, b) => (nombre(a) === norm(q) ? 0 : 1) - (nombre(b) === norm(q) ? 0 : 1) || nombre(a).length - nombre(b).length);
      const el = els[0];
      if (!el) return null;
      const id = `p${++marca}`;
      el.setAttribute(`data-prueba`, id);
      return `[data-prueba="${id}"]`;
    },
    botones() {
      return [...new Set(this.pulsables(``, false).map(nombre).filter(Boolean))];
    },
    texto() {
      return norm(document.body.innerText ?? document.body.textContent);
    },
    // Campo (desplegable, casilla o texto) por el texto de su etiqueta; lo marca y devuelve su selector.
    campo(q, dentro = `dialog[open],[role=dialog]`) {
      const cajas = [...document.querySelectorAll(dentro)].filter(visible);
      const els = cajas.flatMap((c) => [...c.querySelectorAll(`input,select,textarea`)]).filter((el) => el.type !== `file`);
      const el = els.find((el) => coincide(el.closest(`label`) ?? el, q, false) || norm(el.placeholder).includes(norm(q)));
      if (!el) return null;
      const id = `c${++marca}`;
      el.setAttribute(`data-prueba`, id);
      return `[data-prueba="${id}"]`;
    },
    valor(sel) {
      const el = document.querySelector(sel);
      return el ? (el.type === `checkbox` ? el.checked : el.value) : null;
    },
    // ¿Se ve y se puede tocar? (dentro de la pantalla y sin nada encima en su centro).
    tocable(el) {
      if (!visible(el)) return `no se ve`;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return `mide 0`;
      if (r.right < 1 || r.bottom < 1 || r.left > innerWidth - 1 || r.top > innerHeight - 1) return `fuera de la pantalla`;
      const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), y = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1);
      if (this.sinCss || !document.elementFromPoint) return ``; // sin navegador no hay maquetación
      const top = document.elementFromPoint(x, y);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) return `tapado por ${top.tagName.toLowerCase()}.${String(top.className).split(` `)[0]}`;
      return ``;
    },
    // Cuenta los fotogramas que dibuja el juego a partir de ahora.
    contarFotogramas() {
      if (!this._fotos && globalThis.Evergrove?.bus) {
        this._fotos = { n: 0 };
        Evergrove.bus.on(`frame`, () => this._fotos.n++);
      }
      return this._fotos?.n ?? 0;
    },
    // Segundos de juego transcurridos (suma de los dt de cada fotograma). Con WebGL por software
    // el juego puede ir a 2 fotogramas por segundo; las esperas se miden en tiempo de juego.
    tiempo() {
      if (!this._reloj && globalThis.Evergrove?.bus) {
        this._reloj = { ms: 0 };
        Evergrove.bus.on(`frame`, (i) => (this._reloj.ms += (i?.dt ?? 0) * 1000));
      }
      return this._reloj?.ms ?? 0;
    },
    // Cómo está la pantalla, para explicar un fallo.
    estado() {
      const lv = globalThis.Evergrove?.api?.lv, p = lv?.player?.();
      const a = document.querySelector(`.action`), cs = a && getComputedStyle(a), r = a?.getBoundingClientRect();
      return {
        jugador: p && { lugar: p.space, dentro: p.inside, x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), volando: p.flying },
        ventana: this.ventana(),
        body: document.body.className,
        accion: a && { texto: a.textContent.trim(), hidden: a.hidden, display: cs.display, visibility: cs.visibility, opacity: cs.opacity, caja: r && [r.left, r.top, r.width, r.height].map(Math.round), tocable: this.tocable(a) },
        botones: this.botones().slice(0, 25),
        vuelo: document.querySelector(`.flight-panel`)?.textContent.trim().slice(0, 80),
        fotogramas: this._fotos?.n,
      };
    },
    // Palanca táctil del móvil: pone un dedo en ella y lo desplaza (dy < 0 = hacia delante).
    palanca(dx, dy) {
      const st = document.querySelector(`.stick`);
      if (!st || !visible(st)) return false;
      const r = st.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const ev = (tipo, x, y) => {
        const E = globalThis.PointerEvent ?? MouseEvent;
        const e = new E(tipo, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, pointerType: `touch`, isPrimary: true });
        e.pointerId === 7 || Object.defineProperty(e, `pointerId`, { value: 7 });
        e.pointerType === `touch` || Object.defineProperty(e, `pointerType`, { value: `touch` });
        st.dispatchEvent(e);
      };
      ev(`pointerdown`, cx, cy);
      ev(`pointermove`, cx + dx * 60, cy + dy * 60);
      this._palanca = (t) => (ev(t, cx + dx * 60, cy + dy * 60));
      return true;
    },
    soltarPalanca() {
      this._palanca?.(`pointerup`);
      this._palanca?.(`lostpointercapture`);
      this._palanca = null;
    },
    // Ventana abierta (las ventanas del juego usan <dialog> o role=dialog).
    ventana() {
      const ds = [...document.querySelectorAll(`dialog[open],[role=dialog],[aria-modal=true]`)].filter(visible);
      return ds.length ? norm(ds.at(-1).querySelector(`h1,h2,h3,header,.title`)?.textContent ?? ds.at(-1).getAttribute(`aria-label`) ?? ``) || `(sin título)` : null;
    },
  };
})();
