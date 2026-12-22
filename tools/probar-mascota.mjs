// Pruebas de la mascota a su imagen (src/plugins/mascota.js), sin navegador.
// Arranca el juego con el mismo WebGL de mentira que tools/comprobar-arranque.mjs y comprueba:
// que todas las especies y opciones se dibujan sin errores ni números raros, que el tamaño
// crece con «Tamaño», que el compañero del juego usa la figura guardada (y vuelve a la de
// siempre al quitarla), la ficha y el taller, y los colores sacados de fotos sintéticas.
// Uso: node tools/build.mjs && node tools/probar-mascota.mjs [index.html]
import { readFileSync } from "node:fs";
import vm from "node:vm";
const html = readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8");
const code = (/<script>([\s\S]*?)<\/script>/.exec(html) || [])[1];
if (!code) throw new Error("No hay script en index.html");
function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null };
}
const errors = [];
const stub = () => {
  const f = function () {};
  return new Proxy(f, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === "then" ? undefined : k === "length" ? 0 : stubs()),
    apply: () => stubs(),
    construct: () => stubs(),
    set: () => true,
    has: () => true,
  });
};
let cache; const stubs = () => (cache ??= stub());

const glNames = new Map(), glRev = new Map(); let glId = 0x2000;
const K = (k) => { if (!glNames.has(k)) { glNames.set(k, ++glId); glRev.set(glId, k); } return glNames.get(k); };
function fakeGL(canvas) {
  const target = {
    canvas, drawingBufferWidth: 1280, drawingBufferHeight: 800,
    getParameter: (p) => { const n = glRev.get(p); return n === "VERSION" ? "WebGL 2.0" : n === "SHADING_LANGUAGE_VERSION" ? "WebGL GLSL ES 3.00" : n === "RENDERER" || n === "VENDOR" ? "fake" : n === "VIEWPORT" || n === "SCISSOR_BOX" ? new Int32Array([0, 0, 1280, 800]) : 16; },
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getContextAttributes: () => ({ alpha: false, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "default" }),
    getExtension: (n) => new Proxy({ name: n }, { get: (t, k) => (k in t ? t[k] : () => {}) }), getSupportedExtensions: () => [],
    getShaderParameter: () => true,
    getProgramParameter: (pr, p) => { const n = glRev.get(p); return n === "ACTIVE_UNIFORMS" || n === "ACTIVE_ATTRIBUTES" ? 0 : true; },
    getShaderInfoLog: () => "", getProgramInfoLog: () => "", getError: () => 0, isContextLost: () => false,
    checkFramebufferStatus: () => K("FRAMEBUFFER_COMPLETE"), getUniformLocation: () => ({}), getAttribLocation: () => 0,
    shaderSource: (sh, src) => (globalThis.__SHADERS ??= []).push(src),
    getUniformBlockIndex: () => 0, getActiveUniformBlockParameter: () => 0,
  };
  return new Proxy(target, { get: (t, k) => (k in t ? t[k] : typeof k === "string" && /^[A-Z_0-9]+$/.test(k) ? K(k) : typeof k === "string" ? (() => ({})) : undefined) });
}
function fakeCanvas() {
  const c = { hidden: false, width: 1280, height: 800, style: {}, clientWidth: 1280, clientHeight: 800, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, setAttribute() {}, getAttribute: () => null, append() {}, appendChild() {}, focus() {}, toggleAttribute() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }) };
  c.getContext = (t) => (t === "webgl2" ? (c.__gl ??= fakeGL(c)) : stubs());
  c.toDataURL = () => "data:,";
  return c;
}

const g = {
  console, Math, Date, JSON, Object, Array, Map, Set, WeakMap, WeakSet, Symbol, Promise, Number, String, Boolean, Error, TypeError, RangeError,
  Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Uint8ClampedArray, ArrayBuffer, DataView,
  parseInt, parseFloat, isNaN, isFinite, Reflect, Proxy, Intl, encodeURIComponent, decodeURIComponent, BigInt, structuredClone, TextEncoder, TextDecoder, URL, URLSearchParams,
  setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, performance,
  requestAnimationFrame: (f) => ((g.__RAF ??= []).push(f), g.__RAF.length), cancelAnimationFrame: () => {},
  document: stubs(), window: undefined, navigator: { userAgent: "node", language: "es" }, localStorage: memStore(),
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: "", hash: "", href: "http://x/" }, history: stubs(),
  matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, removeEventListener() {}, getComputedStyle: () => stubs(),
  Image: function () { return stubs(); }, HTMLElement: function () {}, HTMLCanvasElement: function () {}, OffscreenCanvas: undefined, ImageData: function () {},
  AudioContext: undefined, fetch: undefined, crypto: globalThis.crypto, atob, btoa, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800,
};
g.AbortController = AbortController; g.Event = class { constructor(t) { this.type = t; } }; g.CustomEvent = g.Event; g.BroadcastChannel = BroadcastChannel; g.ResizeObserver = class { observe() {} disconnect() {} }; g.Option = function (t, v) { return { text: t, value: v }; };
g.document = new Proxy({}, { get: (t, k) => k === "hidden" ? false : k === "visibilityState" ? "visible" : k === "createElement" ? (tag) => (tag === "canvas" ? fakeCanvas() : stubs()) : stubs(), set: () => true });
g.window = g; g.globalThis = g; g.self = g;
vm.createContext(g);
try { vm.runInContext(code, g, { filename: "evergrove.js", timeout: Number(process.env.LV_TIMEOUT || 60000) }); } catch (e) { errors.push("al cargar: " + (e.stack || e)); }
// El juego cae a la lista de «Recuerdos» si no puede crear el mundo 3D: se detecta porque
// no llega a pedir fotogramas del bucle principal.
let frames = 0;
for (let k = 0; k < 60; k++) {
  const q = g.__RAF || [];
  g.__RAF = [];
  for (const f of q)
    try {
      f(16 * ++frames);
    } catch (e) {
      errors.length < 5 && errors.push("en un fotograma: " + String(e.stack || e).split("\n").slice(0, 2).join(" "));
    }
}

const fails = [...errors];
let checks = 0;
const ok = (c, msg) => (checks++, c || fails.push(msg));
const step = (n = 20) => {
  for (let k = 0; k < n; k++) {
    const q = g.__RAF || [];
    g.__RAF = [];
    for (const f of q)
      try { f(16 * ++frames); } catch (e) { fails.push("fotograma: " + String(e.stack || e).split("\n").slice(0, 3).join(" ")); }
  }
};
const E = g.Evergrove, api = E?.api, lv = api?.lv, M = E?.mascota;
ok(E?.plugins?.some((p) => p.id === "mascota" && p.started), "el plugin mascota no ha arrancado");
ok(!!lv?.pet?.Shape && !!M, "faltan lv.pet o Evergrove.mascota");
const T = lv.three, mats = lv.uniforms();
function measure(fig) {
  const box = new T.Box3().setFromObject(fig.root.children[0]);
  let verts = 0, bad = 0;
  fig.root.traverse((o) => {
    const p = o.geometry?.attributes?.position;
    if (!p) return;
    verts += p.count;
    for (let i = 0; i < p.array.length; i++) Number.isFinite(p.array[i]) || bad++;
  });
  const size = box.getSize(new T.Vector3());
  return { verts, bad, h: size.y, w: Math.max(size.x, size.z), min: box.min.y };
}
function tryLook(L, label) {
  let fig;
  try { fig = M.build(M.clean(L), mats, "prueba"); } catch (e) { return fails.push(`${label}: no se dibuja (${e.message})`); }
  for (const [t, p, s, look, calm] of [[0, 0, 0, 0.3, false], [1.3, 1, 0, 0.9, false], [2.1, 0.5, 1, 0.3, false], [3, 1, 0.5, 0.5, true]])
    try { fig.animate(t, p, s, look, calm); } catch (e) { fails.push(`${label}: falla al moverse (${e.message})`); }
  fig.animate(0, 0, 0, 0.3, false);
  const r = measure(fig);
  ok(r.verts > 50, `${label}: figura vacía`);
  ok(r.bad === 0, `${label}: ${r.bad} coordenadas no numéricas`);
  ok(r.h > 0.08 && r.h < 2.6, `${label}: alto raro ${r.h.toFixed(2)}`);
  ok(r.verts < 40000, `${label}: demasiados vértices (${r.verts})`);
  fig.root.traverse((o) => o.geometry?.dispose?.());
  return r;
}
// 1) Cada opción de cada especie, una a una
const SP = M.ESPECIES;
let combos = 0;
for (const sp of Object.keys(SP)) {
  const d = M.defaults(sp);
  const dims = {
    ears: Object.keys(SP[sp].ears), tail: Object.keys(SP[sp].tails), pattern: SP[sp].patterns,
    coat: Object.keys(M.PELO), build: Object.keys(M.COMPLEXION), eyes: Object.keys(M.OJOS), collar: Object.keys(M.COLLAR), size: [0, 1, 2, 3, 4], earsPatch: [true, false],
  };
  for (const [k, vals] of Object.entries(dims)) for (const v of vals) (tryLook({ ...d, [k]: v }, `${sp} ${k}=${v}`), combos++);
  // tamaño creciente
  const hs = [0, 1, 2, 3, 4].map((s) => tryLook({ ...d, size: s }, `${sp} tamaño ${s}`)?.h ?? 0);
  ok(hs.every((h, i) => !i || h > hs[i - 1]), `${sp}: el alto no crece con el tamaño (${hs.map((h) => h.toFixed(2)).join(" ")})`);
}
// 2) Combinaciones al azar (semilla fija)
let s = 12345;
const rnd = (a) => a[((s = (s * 48271) % 2147483647), s) % a.length];
for (let i = 0; i < 250; i++) {
  const sp = rnd(Object.keys(SP));
  const L = { species: sp, size: rnd([0, 1, 2, 3, 4]), build: rnd(Object.keys(M.COMPLEXION)), ears: rnd(Object.keys(SP[sp].ears)), tail: rnd(Object.keys(SP[sp].tails)),
    coat: rnd(Object.keys(M.PELO)), pattern: rnd(SP[sp].patterns), eyes: rnd(Object.keys(M.OJOS)), collar: rnd(Object.keys(M.COLLAR)), earsPatch: rnd([true, false]),
    colors: [rnd(["#c38146", "#1f1b1d", "#f4f1ea", "#8b5a3c"]), rnd(["#77402c", "#ffffff", "#3a3a4a"]), rnd(["#fff0cb", "#d9c2a0"])] };
  (tryLook(L, `azar ${i} ${JSON.stringify(L)}`), combos++);
}
// 3) Mismo tamaño que la figura de siempre con los valores por defecto
for (const [sp, kind] of [["perro", "dog"], ["gato", "cat"], ["conejo", "rabbit"], ["pajaro", "bird"], ["pez", "fish"], ["tortuga", "turtle"]]) {
  const base = lv.pet.base(mats, kind); base.animate(0, 0, 0, 0.3, false);
  const a = measure(base), b = tryLook(M.defaults(sp), `${sp} por defecto`);
  ok(b && Math.abs(b.h - a.h) / a.h < 0.25, `${sp}: alto por defecto ${b?.h.toFixed(2)} lejos del de siempre ${a.h.toFixed(2)}`);
}
// 4) Datos raros → aspecto válido
for (const bad of [null, 5, "x", { species: "dragón", size: 99, colors: ["rojo", 3] }, { species: "gato", ears: "caidas", pattern: "rayas", eyes: "?" }]) {
  const c = M.clean(bad, { species: "Gato" });
  ok(SP[c.species] && c.colors.every((h) => /^#[0-9a-f]{6}$/.test(h)) && SP[c.species].patterns.includes(c.pattern) && SP[c.species].ears[c.ears], `clean no arregla ${JSON.stringify(bad)}`);
}
ok(M.speciesFor({ species: "Hurón" }) === "huron" && M.speciesFor({ species: "Yegua" }) === "caballo" && M.speciesFor({ species: "Periquito" }) === "pajaro" && M.speciesFor({ species: "Cobaya" }) === "roedor", "especie desde el recuerdo mal");
// 5) El compañero del juego usa la figura guardada
const m = { id: "prueba-mascota-1", name: "Lúa", species: "Perro", status: "published", visibility: "public", plot: "oak-prueba" };
const named = (n) => { let f = false; lv.scene().traverse((o) => o.name === n && (f = true)); return f; };
ok(E._petBuild(m) === undefined, "sin aspecto guardado debería salir la figura de siempre");
api.accompany(m); step(10);
ok(api.companion() === m.id, "no acompaña el recuerdo de prueba");
ok(named("Compañero") && !named("Mascota a su imagen"), "sin aspecto no sale la figura de siempre");
M.save(m, { ...M.defaults("gato"), pattern: "atigrado", colors: ["#d9822b", "#a0521a", "#fff0cb"], size: 3 });
api.accompany(m); step(30);
ok(named("Mascota a su imagen"), "con aspecto guardado no sale la figura nueva");
for (const sp of Object.keys(SP)) { M.save(m, M.defaults(sp)); api.accompany(m); step(4); ok(named("Mascota a su imagen"), `compañero ${sp} no sale`); }
M.forget(m); api.accompany(m); step(5);
ok(named("Compañero") && !named("Mascota a su imagen"), "al olvidar no vuelve la figura de siempre");
// 6) Ficha y taller (con el DOM de mentira solo se comprueba que no fallan)
try { E.bus.emit("card", { memorial: m, mine: m, content: g.document.createElement("div") }); } catch (e) { fails.push("ficha: " + e.message); }
try { M.open(m); step(3); } catch (e) { fails.push("taller: " + (e.stack || e)); }
try {
  const cv = { width: 360, height: 250, getContext: () => g.document.createElement("x") };
  const fig = M.build(M.defaults("perro"), mats, "x");
  lv.pet.render(cv, fig.root, 0.7, 1, 0.35);
  ok(!fig.root.parent, "la vista previa deja la figura colgada de su escena");
} catch (e) { fails.push("vista previa: " + (e.stack || e)); }
// 7) Colores desde fotos sintéticas
function img(w, h, paint) {
  const d = new Uint8ClampedArray(w * h * 4);
  let q = 99;
  const n = () => ((q = (q * 16807) % 2147483647), (q / 2147483647 - 0.5) * 18);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = paint(x / w, y / h), i = (y * w + x) * 4;
    d[i] = c[0] + n(); d[i + 1] = c[1] + n(); d[i + 2] = c[2] + n(); d[i + 3] = 255;
  }
  return d;
}
const H = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hue = (hex) => { const [r, g2, b] = H(hex).map((v) => v / 255), mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), d = mx - mn; if (!d) return -1; return (mx === r ? ((g2 - b) / d + 6) % 6 : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4) * 60; };
const lum = (hex) => { const [r, g2, b] = H(hex); return (0.299 * r + 0.587 * g2 + 0.114 * b) / 255; };
const inEl = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
const isGreen = (hx) => { const h = hue(hx); return h > 75 && h < 165 && lum(hx) > 0.15; };
const isBlue = (hx) => { const h = hue(hx); return h > 185 && h < 250; };
// Perro marrón con pecho blanco en la hierba
let r = M.fromPixels(img(96, 96, (x, y) => (inEl(x, y, 0.5, 0.58, 0.1, 0.12) ? [242, 239, 230] : inEl(x, y, 0.5, 0.5, 0.33, 0.34) ? [139, 90, 43] : [88, 138, 58])), 96, 96);
ok(r && hue(r.base) > 15 && hue(r.base) < 45 && lum(r.base) < 0.55, `perro en la hierba: base ${r?.base}`);
ok(r && lum(r.light) > 0.8, `perro en la hierba: claro ${r?.light}`);
ok(r && ![r.base, r.patch, r.light].some(isGreen), `perro en la hierba: se cuela el verde ${JSON.stringify(r)}`);
// Gato blanco y negro en una pared beige
r = M.fromPixels(img(96, 96, (x, y) => (inEl(x, y, 0.5, 0.52, 0.34, 0.36) ? (x < 0.5 || y < 0.35 ? [26, 24, 26] : [246, 245, 242]) : [216, 200, 168])), 96, 96);
ok(r && [r.base, r.patch, r.light].some((h) => lum(h) < 0.25) && [r.base, r.patch, r.light].some((h) => lum(h) > 0.8), `gato blanco y negro: ${JSON.stringify(r)}`);
ok(r && !(Math.abs(hue(r.base) - 40) < 15 && lum(r.base) > 0.65 && lum(r.base) < 0.85), `gato blanco y negro: la base es la pared ${r?.base}`);
// Gato naranja atigrado con el cielo detrás
r = M.fromPixels(img(96, 96, (x, y) => (inEl(x, y, 0.5, 0.55, 0.36, 0.33) ? (Math.floor(x * 20) % 3 === 0 ? [160, 82, 26] : [217, 130, 43]) : [120, 175, 230])), 96, 96);
ok(r && hue(r.base) > 18 && hue(r.base) < 42, `gato naranja: base ${r?.base}`);
ok(r && ![r.base, r.patch, r.light].some(isBlue), `gato naranja: se cuela el cielo ${JSON.stringify(r)}`);
// Foto vacía (transparente)
ok(M.fromPixels(new Uint8ClampedArray(16 * 16 * 4), 16, 16) === null, "foto transparente debería dar null");
// Tiempo de análisis
const pic = img(96, 96, (x, y) => (inEl(x, y, 0.5, 0.5, 0.3, 0.3) ? [139, 90, 43] : [88, 138, 58]));
const t0 = performance.now();
for (let i = 0; i < 5; i++) M.fromPixels(pic, 96, 96);
const ms = (performance.now() - t0) / 5;
ok(ms < 400, `análisis lento: ${ms.toFixed(0)} ms`);
console.log(`combinaciones dibujadas ${combos} · comprobaciones ${checks} · análisis de foto ${ms.toFixed(0)} ms (Node)`);
if (fails.length) { console.error("FALLA:\n- " + fails.slice(0, 40).join("\n- ")); process.exit(1); }
console.log("OK: la mascota a su imagen funciona.");
process.exit(0);
