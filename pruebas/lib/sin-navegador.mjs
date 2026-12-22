// Motor de pruebas sin navegador: abre index.html en jsdom con un WebGL 2 de mentira
// (como tools/comprobar-arranque.mjs) y mueve el tiempo del juego a mano, fotograma a
// fotograma. No pinta nada, pero ejecuta todo el juego, la interfaz y los plugins, así que
// sirve para comprobar recorridos (crear un recuerdo, volar, entrar en casas...) en segundos.
// Necesita jsdom: npm i --no-save jsdom
import { readFileSync } from "node:fs";
const AYUDAS = readFileSync(new URL("./ayudas-pagina.js", import.meta.url), "utf8");

export async function abrir(opciones) {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const { html, ancho: W, alto: H, movil, hash = `` } = opciones;
  const errores = [], avisos = [];
  const st = { win: null, t: 0 };
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  const fotograma = () => {
    const win = st.win, q = win.__RAF;
    win.__RAF = [];
    st.t += 1000 / 60;
    for (const f of q)
      try {
        f(st.t);
      } catch (e) {
        errores.length < 30 && errores.push(`en un fotograma: ` + String(e.stack || e).split(`\n`).slice(0, 3).join(` | `));
      }
  };
  const avanzar = async (ms) => {
    const n = Math.max(1, Math.round(ms / (1000 / 60)));
    for (let i = 0; i < n; i++) {
      fotograma();
      if (i % 30 === 29) await dormir(0); // deja correr temporizadores y promesas
    }
    await dormir(0);
  };
  async function cargar(almacen) {
    const vc = new VirtualConsole();
    vc.on(`jsdomError`, (e) => {
      const m = String(e?.detail?.stack || e?.stack || e);
      // jsdom no entiende algunas reglas modernas de CSS ni algunas API: no son fallos del juego.
      if (/Could not parse CSS|Not implemented/.test(m)) return;
      errores.push(m.split(`\n`).slice(0, 4).join(` | `));
    });
    vc.on(`error`, (...a) => errores.push(`console.error: ` + a.map(String).join(` `).slice(0, 400)));
    vc.on(`warn`, (...a) => avisos.push(a.map(String).join(` `).slice(0, 400)));
    const dom = new JSDOM(html, {
      url: `http://localhost/` + hash,
      runScripts: `dangerously`,
      pretendToBeVisual: true, // si no, document.hidden es true y el juego se queda en pausa
      virtualConsole: vc,
      beforeParse(win) {
        Object.defineProperty(win.navigator, `languages`, { value: [`es-ES`], configurable: !0 }); // las pruebas buscan los botones en español
        for (const [k, v] of Object.entries(almacen ?? {})) win.localStorage.setItem(k, v);
        instalarFalsos(win, W, H, movil);
      },
    });
    st.win = dom.window;
    await dormir(50);
    st.win.eval(AYUDAS);
    st.win.__pr.sinCss = true;
    await avanzar(500);
  }
  await cargar(opciones.almacen);
  const evaluar = async (fn, ...args) => {
    const f = st.win.eval(`(${fn.toString()})`);
    return JSON.parse(JSON.stringify((await f(...args)) ?? null));
  };
  const teclas = (tipo, code) => {
    const win = st.win;
    const key = code === `Space` ? ` ` : code.replace(/^(Key|Digit)/, ``).replace(/^(Shift)(Left|Right)$/, `$1`).toLowerCase();
    (win.document.activeElement ?? win.document.body).dispatchEvent(new win.KeyboardEvent(tipo, { code, key, bubbles: true, cancelable: true }));
  };
  const d = {
    motor: `sin navegador`,
    movil,
    ancho: W,
    alto: H,
    errores,
    avisos,
    evaluar,
    esperar: avanzar,
    async pulsar(q, { exacto = false, dentro } = {}) {
      const sel = await evaluar((q, e, d) => __pr.marcar(q, e, d), q, exacto, dentro);
      if (!sel) throw new Error(`No veo ningún botón «${q}». Hay: ${(await evaluar(() => __pr.botones())).slice(0, 60).join(` · `)}`);
      st.win.document.querySelector(sel).click();
      await avanzar(150);
    },
    async clic(sel) {
      const el = st.win.document.querySelector(sel);
      if (!el) throw new Error(`No encuentro ${sel}`);
      el.click();
      await avanzar(150);
    },
    async elegir(sel, valor) {
      const el = st.win.document.querySelector(sel);
      if (!el) throw new Error(`No encuentro el desplegable ${sel}`);
      el.value = valor;
      el.dispatchEvent(new st.win.Event(`input`, { bubbles: true }));
      el.dispatchEvent(new st.win.Event(`change`, { bubbles: true }));
      await avanzar(100);
    },
    async escribir(sel, texto) {
      const el = st.win.document.querySelector(sel);
      if (!el) throw new Error(`No encuentro el campo ${sel}`);
      el.focus();
      el.value = texto;
      el.dispatchEvent(new st.win.Event(`input`, { bubbles: true }));
      el.dispatchEvent(new st.win.Event(`change`, { bubbles: true }));
      await avanzar(100);
    },
    async tecla(code) {
      teclas(`keydown`, code);
      await avanzar(1000 / 30);
      teclas(`keyup`, code);
      await avanzar(100);
    },
    async mantener(codes, ms) {
      for (const c of codes) teclas(`keydown`, c);
      await avanzar(ms);
      for (const c of [...codes].reverse()) teclas(`keyup`, c);
      await avanzar(50);
    },
    // Arrastra la palanca táctil (dx, dy entre -1 y 1; dy negativo = hacia delante).
    async palanca(dx, dy, ms) {
      if (!(await evaluar((dx, dy) => __pr.palanca(dx, dy), dx, dy))) throw new Error(`No hay palanca táctil`);
      await avanzar(ms);
      await evaluar(() => __pr.soltarPalanca());
      await avanzar(50);
    },
    async hasta(fn, { ms = 8000, que = `la condición` } = {}, ...args) {
      for (let s = 0; s <= ms; s += 200) {
        if (await evaluar(fn, ...args)) return true;
        await avanzar(200);
      }
      throw new Error(`pasados ${ms / 1000} s de juego no se cumple: ${que}`);
    },
    diagnostico: () => evaluar(() => __pr.estado()),
    async recargar() {
      const almacen = {};
      const ls = st.win.localStorage;
      st.win.dispatchEvent(new st.win.Event(`pagehide`));
      for (let i = 0; i < ls.length; i++) almacen[ls.key(i)] = ls.getItem(ls.key(i));
      st.win.close();
      await cargar(almacen);
    },
    async captura() {},
    async cerrar() {
      st.win.close();
    },
  };
  return d;
}

function instalarFalsos(win, W, H, movil) {
  const stub = () =>
    new Proxy(function () {}, {
      get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === `then` ? undefined : k === `length` ? 0 : S()),
      apply: () => S(),
      construct: () => S(),
      set: () => true,
      has: () => true,
    });
  let c;
  const S = () => (c ??= stub());
  const names = new Map(), rev = new Map();
  let id = 0x2000;
  const K = (k) => (names.has(k) || (names.set(k, ++id), rev.set(id, k)), names.get(k));
  const fakeGL = (canvas) =>
    new Proxy(
      {
        canvas,
        drawingBufferWidth: W,
        drawingBufferHeight: H,
        getParameter: (p) => {
          const n = rev.get(p);
          return n === `VERSION` ? `WebGL 2.0` : n === `SHADING_LANGUAGE_VERSION` ? `WebGL GLSL ES 3.00` : n === `RENDERER` || n === `VENDOR` ? `falso` : n === `VIEWPORT` || n === `SCISSOR_BOX` ? new Int32Array([0, 0, W, H]) : 16;
        },
        getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
        getContextAttributes: () => ({ alpha: false, antialias: true, depth: true }),
        getExtension: (n) => ({ name: n }),
        getSupportedExtensions: () => [],
        getShaderParameter: () => true,
        getProgramParameter: (pr, p) => {
          const n = rev.get(p);
          return n === `ACTIVE_UNIFORMS` || n === `ACTIVE_ATTRIBUTES` ? 0 : true;
        },
        getShaderInfoLog: () => ``,
        getProgramInfoLog: () => ``,
        getError: () => 0,
        isContextLost: () => false,
        checkFramebufferStatus: () => K(`FRAMEBUFFER_COMPLETE`),
        getUniformLocation: () => ({}),
        getAttribLocation: () => 0,
        getUniformBlockIndex: () => 0,
        getActiveUniformBlockParameter: () => 0,
      },
      { get: (t, k) => (k in t ? t[k] : typeof k === `string` && /^[A-Z_0-9]+$/.test(k) ? K(k) : typeof k === `string` ? () => ({}) : undefined) },
    );
  const ctx2d = () =>
    new Proxy(
      {
        measureText: (s) => ({ width: String(s).length * 7, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
        getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h }),
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
        createConicGradient: () => ({ addColorStop() {} }),
        createPattern: () => ({}),
        getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
      },
      { get: (t, k) => (k in t ? t[k] : () => undefined), set: (t, k, v) => ((t[k] = v), true) },
    );
  win.HTMLCanvasElement.prototype.getContext = function (t) {
    return t === `webgl2` ? (this.__gl ??= fakeGL(this)) : t === `2d` ? (this.__c2 ??= ctx2d()) : null;
  };
  win.HTMLCanvasElement.prototype.toDataURL = () => `data:image/png;base64,`;
  win.HTMLCanvasElement.prototype.toBlob = (cb) => cb(new win.Blob([]));
  win.matchMedia = (q) => ({
    matches: movil ? /coarse|hover:\s*none/.test(q) : /fine|hover:\s*hover/.test(q),
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
  Object.defineProperty(win, `innerWidth`, { value: W, configurable: true });
  Object.defineProperty(win, `innerHeight`, { value: H, configurable: true });
  Object.defineProperty(win.navigator, `maxTouchPoints`, { value: movil ? 5 : 0, configurable: true });
  movil && (win.ontouchstart = null);
  win.HTMLElement.prototype.getBoundingClientRect = function () {
    return { left: 0, top: 0, right: W, bottom: H, width: W, height: H, x: 0, y: 0 };
  };
  Object.defineProperty(win.HTMLElement.prototype, `clientWidth`, { get: () => W, configurable: true });
  Object.defineProperty(win.HTMLElement.prototype, `clientHeight`, { get: () => H, configurable: true });
  win.__RAF = [];
  win.requestAnimationFrame = (f) => (win.__RAF.push(f), win.__RAF.length);
  win.cancelAnimationFrame = () => {};
  win.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
  win.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
  win.scrollTo = () => {};
  win.HTMLElement.prototype.scrollIntoView = function () {};
  win.HTMLElement.prototype.setPointerCapture = function () {};
  win.HTMLElement.prototype.releasePointerCapture = function () {};
  win.HTMLMediaElement.prototype.play = () => Promise.resolve();
  win.HTMLMediaElement.prototype.pause = () => {};
  // jsdom no trae showModal/close de <dialog>
  const D = win.HTMLDialogElement?.prototype;
  if (D) {
    D.showModal ??= function () { this.open = true; };
    D.show ??= function () { this.open = true; };
    D.close ??= function (v) {
      if (!this.open) return;
      this.open = false;
      v !== undefined && (this.returnValue = v);
      this.dispatchEvent(new win.Event(`close`));
    };
  }
  win.URL.createObjectURL = () => `blob:prueba`;
  win.URL.revokeObjectURL = () => {};
  win.fetch = () => Promise.reject(new Error(`sin red en las pruebas`));
  win.WebSocket = class { constructor() { throw new Error(`sin red en las pruebas`); } };
  win.navigator.clipboard ??= { writeText: () => Promise.resolve() };
}
