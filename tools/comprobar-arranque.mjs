// Comprueba que el juego arranca y dibuja fotogramas sin errores, sin navegador:
// ejecuta el script de index.html con un DOM y un WebGL 2 de mentira (no pinta nada,
// pero ejecuta todo el código del juego y de los plugins, y avisa de cualquier error).
// Uso: node tools/comprobar-arranque.mjs [index.html]
// Úsalo siempre antes de fusionar en main: un error aquí deja la web en blanco.
import { readFileSync } from "node:fs";
import vm from "node:vm";
const html = readFileSync(process.argv[2] || new URL("../index.html", import.meta.url), "utf8");
const code = (/<script>([\s\S]*?)<\/script>/.exec(html) || [])[1];
if (!code) throw new Error("No hay script en index.html");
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
    getExtension: (n) => ({ name: n }), getSupportedExtensions: () => [],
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
  document: stubs(), window: undefined, navigator: { userAgent: "node", language: "es" }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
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
const plugins = g.Evergrove?.plugins?.filter((p) => p.started).map((p) => p.id) ?? [];
if (frames < 30) errors.push(`solo ${frames} fotogramas: el mundo 3D no ha arrancado`);
console.log(`fotogramas ${frames} · plugins ${plugins.join(", ") || "ninguno"}`);
if (errors.length) {
  console.error("FALLA:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("OK: el juego arranca y dibuja sin errores.");
process.exit(0);
