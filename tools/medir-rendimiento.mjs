// Mide el rendimiento de Evergrove como si fuera un móvil modesto, sin navegador.
// ------------------------------------------------------------------------------
// Ejecuta el script de index.html con un DOM y un WebGL 2 de mentira (como
// comprobar-arranque.mjs) pero contando lo que el juego le pide a la tarjeta gráfica:
// llamadas de dibujo, triángulos, memoria de búferes y texturas, sombreadores, y el
// tiempo de cada fotograma y de cada tarea en los ratos libres.
//
// Recorrido: arranque → paisaje listo → paseo en casa → Belesar (cruza el puente) →
// As Eiras → Burgueira → vuelo corto. En cada tramo se anda empujando al paseante.
//
// Uso: node --expose-gc tools/medir-rendimiento.mjs [index.html] [--perfil=movil|escritorio] [--json=salida.json]
//
// Límites (léelos antes de fiarte de las cifras):
// - El tiempo es de CPU de JavaScript en esta máquina. Para el móvil se da también una
//   estimación ×4 (lo que usa Chrome para simular un móvil de gama media).
// - No mide el trabajo real de la GPU ni el del driver: por eso se cuentan las llamadas de
//   dibujo y los triángulos, que es lo que más pesa en un móvil.
// - La memoria de GPU es una estimación a partir de lo que se sube (búferes y texturas).
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import vm from "node:vm";

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith(`--`)).map((a) => a.slice(2).split(`=`)));
const file = args.find((a) => !a.startsWith(`--`)) || new URL("../index.html", import.meta.url).pathname;
const perfil = opt.perfil || `movil`;
const MOVIL = perfil === `movil`;
const W = MOVIL ? 360 : 1440,
  H = MOVIL ? 780 : 860,
  DPR = MOVIL ? 2.625 : 1;
const ESCALA = MOVIL ? 4 : 1; // estimación del móvil a partir de esta máquina

const html = readFileSync(file, "utf8");
const code = (/<script>([\s\S]*?)<\/script>/.exec(html) || [])[1];
if (!code) throw new Error("No hay script en index.html");
const errors = [];
const gc = globalThis.gc ?? (() => {});

// ---- WebGL de mentira que cuenta ----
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
let cache;
const stubs = () => (cache ??= stub());
const glNames = new Map(),
  glRev = new Map();
let glId = 0x2000;
const K = (k) => {
  if (!glNames.has(k)) {
    glNames.set(k, ++glId);
    glRev.set(glId, k);
  }
  return glNames.get(k);
};
const PARAMS = {
  MAX_TEXTURE_SIZE: 4096,
  MAX_CUBE_MAP_TEXTURE_SIZE: 4096,
  MAX_RENDERBUFFER_SIZE: 4096,
  MAX_VERTEX_UNIFORM_VECTORS: 256,
  MAX_FRAGMENT_UNIFORM_VECTORS: 224,
  MAX_VARYING_VECTORS: 15,
  MAX_VERTEX_ATTRIBS: 16,
  MAX_TEXTURE_IMAGE_UNITS: 16,
  MAX_VERTEX_TEXTURE_IMAGE_UNITS: 16,
  MAX_COMBINED_TEXTURE_IMAGE_UNITS: 32,
  MAX_SAMPLES: 4,
  MAX_3D_TEXTURE_SIZE: 2048,
  MAX_ARRAY_TEXTURE_LAYERS: 256,
};
// contadores
const S = {
  draws: 0,
  tris: 0,
  points: 0,
  lines: 0,
  upload: 0,
  shaders: 0,
  programs: 0,
  buf: new Map(),
  tex: new Map(),
  rb: new Map(),
};
const bound = { buf: new Map(), tex: new Map(), rb: null };
const bpp = 4;
function prim(mode, count, inst = 1) {
  S.draws++;
  const m = glRev.get(mode);
  if (m === `TRIANGLES`) S.tris += (count / 3) * inst;
  else if (m === `TRIANGLE_STRIP` || m === `TRIANGLE_FAN`) S.tris += Math.max(0, count - 2) * inst;
  else if (m === `POINTS`) S.points += count * inst;
  else S.lines += count * inst;
}
function fakeGL(canvas) {
  const target = {
    canvas,
    get drawingBufferWidth() {
      return canvas.width || 1;
    },
    get drawingBufferHeight() {
      return canvas.height || 1;
    },
    getParameter: (p) => {
      const n = glRev.get(p);
      return n === "VERSION"
        ? "WebGL 2.0"
        : n === "SHADING_LANGUAGE_VERSION"
          ? "WebGL GLSL ES 3.00"
          : n === "RENDERER" || n === "VENDOR"
            ? "fake"
            : n === "VIEWPORT" || n === "SCISSOR_BOX"
              ? new Int32Array([0, 0, canvas.width, canvas.height])
              : n === "MAX_VIEWPORT_DIMS"
                ? new Int32Array([4096, 4096])
                : (PARAMS[n] ?? 16);
    },
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getContextAttributes: () => ({ alpha: false, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "default" }),
    getExtension: (n) => ({ name: n }),
    getSupportedExtensions: () => [],
    getShaderParameter: () => true,
    getProgramParameter: (pr, p) => {
      const n = glRev.get(p);
      return n === "ACTIVE_UNIFORMS" || n === "ACTIVE_ATTRIBUTES" ? 0 : true;
    },
    getShaderInfoLog: () => "",
    getProgramInfoLog: () => "",
    getError: () => 0,
    isContextLost: () => false,
    checkFramebufferStatus: () => K("FRAMEBUFFER_COMPLETE"),
    getUniformLocation: () => ({}),
    getAttribLocation: () => 0,
    getUniformBlockIndex: () => 0,
    getActiveUniformBlockParameter: () => 0,
    shaderSource: () => {},
    compileShader: () => void S.shaders++,
    linkProgram: () => void S.programs++,
    drawArrays: (m, f, c) => prim(m, c),
    drawElements: (m, c) => prim(m, c),
    drawArraysInstanced: (m, f, c, i) => prim(m, c, i),
    drawElementsInstanced: (m, c, t, o, i) => prim(m, c, i),
    createBuffer: () => ({}),
    deleteBuffer: (b) => S.buf.delete(b),
    bindBuffer: (t, b) => bound.buf.set(t, b),
    bufferData: (t, d) => {
      const n = typeof d === `number` ? d : (d?.byteLength ?? 0);
      const b = bound.buf.get(t);
      b && S.buf.set(b, n);
      S.upload += n;
    },
    bufferSubData: (t, o, d, so, len) => void (S.upload += len ? len * (d?.BYTES_PER_ELEMENT ?? 1) : (d?.byteLength ?? 0)),
    createTexture: () => ({}),
    deleteTexture: (x) => S.tex.delete(x),
    bindTexture: (t, x) => bound.tex.set(t, x),
    texStorage2D: (t, lv, f, w, h) => {
      const x = bound.tex.get(t);
      const cube = glRev.get(t) === `TEXTURE_CUBE_MAP` ? 6 : 1;
      x && S.tex.set(x, w * h * bpp * cube * (lv > 1 ? 4 / 3 : 1));
    },
    texStorage3D: (t, lv, f, w, h, d) => {
      const x = bound.tex.get(t);
      x && S.tex.set(x, w * h * d * bpp * (lv > 1 ? 4 / 3 : 1));
    },
    texImage2D: (...a) => {
      const t = a[0],
        lv = a[1];
      let w, h;
      if (a.length >= 8) ((w = a[3]), (h = a[4]));
      else ((w = a[5]?.width ?? 0), (h = a[5]?.height ?? 0));
      const x = bound.tex.get(t);
      if (x && lv === 0) S.tex.set(x, (S.tex.get(x) ?? 0) + w * h * bpp);
      S.upload += (w || 0) * (h || 0) * bpp;
    },
    texSubImage2D: (...a) => {
      let w, h;
      if (a.length >= 8) ((w = a[4]), (h = a[5]));
      else ((w = a[6]?.width ?? 0), (h = a[6]?.height ?? 0));
      S.upload += (w || 0) * (h || 0) * bpp;
    },
    createRenderbuffer: () => ({}),
    deleteRenderbuffer: (r) => S.rb.delete(r),
    bindRenderbuffer: (t, r) => (bound.rb = r),
    renderbufferStorage: (t, f, w, h) => bound.rb && S.rb.set(bound.rb, w * h * 4),
    renderbufferStorageMultisample: (t, s, f, w, h) => bound.rb && S.rb.set(bound.rb, w * h * 4 * Math.max(1, s)),
  };
  return new Proxy(target, {
    get: (t, k) => (k in t ? t[k] : typeof k === "string" && /^[A-Z_0-9]+$/.test(k) ? K(k) : typeof k === "string" ? () => ({}) : undefined),
  });
}
function fakeCanvas(w = 300, h = 150) {
  const c = {
    hidden: false,
    width: w,
    height: h,
    style: {},
    clientWidth: W,
    clientHeight: H,
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    setAttribute() {},
    getAttribute: () => null,
    append() {},
    appendChild() {},
    focus() {},
    toggleAttribute() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
  };
  c.getContext = (t) => (t === "webgl2" ? (c.__gl ??= fakeGL(c)) : stubs());
  c.toDataURL = () => "data:,";
  return c;
}
const nav = MOVIL
  ? { userAgent: "Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36", language: "es-ES", hardwareConcurrency: 8, deviceMemory: 4, maxTouchPoints: 5 }
  : { userAgent: "Mozilla/5.0 (Macintosh) Chrome/131.0", language: "es-ES", hardwareConcurrency: 8, deviceMemory: 8, maxTouchPoints: 0 };
// rAF y ratos libres: se simulan con la cola de tareas de Node para que cuenten los tirones.
const raf = [];
const idle = [];
const g = {
  console: { ...console, log() {}, info() {}, debug() {}, warn: (...a) => errors.length < 40 && errors.push(`aviso: ` + a.map(String).join(` `).slice(0, 200)), error: (...a) => errors.push(`error: ` + a.map(String).join(` `).slice(0, 300)) },
  Math, Date, JSON, Object, Array, Map, Set, WeakMap, WeakSet, WeakRef, FinalizationRegistry, Symbol, Promise, Number, String, Boolean, Error, TypeError, RangeError, SyntaxError,
  Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Uint8ClampedArray, ArrayBuffer, DataView,
  parseInt, parseFloat, isNaN, isFinite, Reflect, Proxy, Intl, encodeURIComponent, decodeURIComponent, BigInt, structuredClone, TextEncoder, TextDecoder, URL, URLSearchParams,
  setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, performance,
  requestAnimationFrame: (f) => (raf.push(f), raf.length),
  cancelAnimationFrame: () => {},
  requestIdleCallback: (f) => (idle.push(f), idle.length),
  cancelIdleCallback: () => {},
  navigator: nav,
  localStorage: (() => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; })(),
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  location: { search: "", hash: "", href: "http://x/", origin: "http://x" },
  history: stubs(),
  matchMedia: (q) => ({ matches: MOVIL ? /coarse|hover:\s*none/.test(q) : /fine|hover:\s*hover/.test(q), addEventListener() {}, removeEventListener() {} }),
  addEventListener() {},
  removeEventListener() {},
  getComputedStyle: () => stubs(),
  Image: function () { return stubs(); },
  HTMLElement: function () {},
  HTMLCanvasElement: function () {},
  OffscreenCanvas: undefined,
  ImageData: function () {},
  AudioContext: undefined,
  fetch: undefined,
  crypto: globalThis.crypto,
  atob,
  btoa,
  devicePixelRatio: DPR,
  innerWidth: W,
  innerHeight: H,
  screen: { width: W, height: H },
};
g.AbortController = AbortController;
g.Event = class { constructor(t) { this.type = t; } };
g.CustomEvent = g.Event;
g.BroadcastChannel = BroadcastChannel;
g.ResizeObserver = class { observe() {} disconnect() {} };
g.MutationObserver = class { observe() {} disconnect() {} takeRecords() { return []; } };
g.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
g.Option = function (t, v) { return { text: t, value: v }; };
g.document = new Proxy({}, { get: (t, k) => (k === "hidden" ? false : k === "visibilityState" ? "visible" : k === "createElement" ? (tag) => (tag === "canvas" ? fakeCanvas() : stubs()) : stubs()), set: () => true });
g.window = g;
g.globalThis = g;
g.self = g;
vm.createContext(g);

// ---- medición ----
const now = () => performance.now();
const tasks = []; // duración de cada tarea (fotograma o rato libre), en ms de esta máquina
const sec = []; // tramos del recorrido
let tramo = null;
const mb = (b) => +(b / 1048576).toFixed(1);
const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);
function heap() {
  gc();
  gc();
  return process.memoryUsage().heapUsed;
}
const heap0 = heap();
const html0 = Buffer.byteLength(html),
  gz = gzipSync(html, { level: 9 }).length;

const tLoad0 = now();
try {
  vm.runInContext(code, g, { filename: "evergrove.js", timeout: 120000 });
} catch (e) {
  errors.push("al cargar: " + (e.stack || e));
}
const tEval = now() - tLoad0;
tasks.push({ ms: tEval, kind: `carga` });

let frame = 0,
  clock = 0;
const yieldNode = () => new Promise((r) => setImmediate(r));
async function step() {
  // 1) ratos libres pendientes (hasta 8 ms cada uno, como un navegador ocupado)
  for (const f of idle.splice(0)) {
    const hr0 = Number(process.hrtime.bigint() / 1000n);
    const t0 = now(),
      end = t0 + 8;
    try {
      f({ didTimeout: false, timeRemaining: () => Math.max(0, end - now()) });
    } catch (e) {
      errors.length < 40 && errors.push(`en rato libre: ` + String(e.stack || e).split(`\n`).slice(0, 2).join(` `));
    }
    const d = now() - t0;
    tasks.push({ ms: d, kind: `libre`, at: hr0, tramo: tramo?.name });
    tramo && tramo.idle.push(d);
  }
  // 2) temporizadores de Node (setTimeout de los plugins)
  const t1 = now();
  await yieldNode();
  const dt = now() - t1;
  if (dt > 1) {
    tasks.push({ ms: dt, kind: `temporizador` });
    tramo && tramo.idle.push(dt);
  }
  // 3) un fotograma
  const q = raf.splice(0);
  const d0 = S.draws,
    t0 = S.tris,
    u0 = S.upload,
    s0 = S.programs;
  clock += 16.7;
  const hr0f = Number(process.hrtime.bigint() / 1000n);
  const f0 = now();
  for (const f of q)
    try {
      f(clock);
    } catch (e) {
      errors.length < 40 && errors.push(`en un fotograma: ` + String(e.stack || e).split(`\n`).slice(0, 2).join(` `));
    }
  const ms = now() - f0;
  frame++;
  tasks.push({ ms, kind: `fotograma`, at: hr0f, tramo: tramo?.name });
  if (tramo) {
    tramo.ms.push(ms);
    tramo.draws.push(S.draws - d0);
    tramo.tris.push(S.tris - t0);
    tramo.upload += S.upload - u0;
    tramo.progs += S.programs - s0;
  }
}
const pct = (a, p) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
function begin(name) {
  tramo = { name, ms: [], idle: [], draws: [], tris: [], upload: 0, progs: 0 };
}
function end() {
  const t = tramo;
  tramo = null;
  const all = [...t.ms, ...t.idle];
  const hz = (x) => +(x * ESCALA).toFixed(1);
  const r = {
    tramo: t.name,
    fotogramas: t.ms.length,
    ms_p50: hz(pct(t.ms, 50)),
    ms_p95: hz(pct(t.ms, 95)),
    ms_max: hz(Math.max(0, ...all)),
    tirones_50ms: all.filter((x) => x * ESCALA > 50).length,
    tirones_100ms: all.filter((x) => x * ESCALA > 100).length,
    dibujos_p50: pct(t.draws, 50),
    dibujos_max: Math.max(0, ...t.draws),
    triangulos_k_p50: Math.round(pct(t.tris, 50) / 1000),
    subido_mb: mb(t.upload),
    programas_nuevos: t.progs,
    gpu_mb: mb(sum(S.buf) + sum(S.tex) + sum(S.rb)),
    heap_mb: mb(heap() - heap0),
  };
  sec.push(r);
  return r;
}
const E = () => g.Evergrove;
const lv = () => g.Evergrove?.api?.lv;
async function frames(n, walk) {
  for (let i = 0; i < n; i++) {
    if (walk) {
      const p = lv()?.player?.();
      if (p && !p.flying) {
        const a = walk.yaw ?? p.yaw;
        const ok = lv().push(Math.sin(a) * walk.v, Math.cos(a) * walk.v);
        if (!ok) walk.yaw = (walk.yaw ?? p.yaw) + 0.9; // gira si choca
      }
    }
    await step();
  }
}

// Arranque: hasta el primer fotograma y hasta que el paisaje está listo.
begin(`arranque`);
let tFirst = null,
  tReady = null;
const tStart = now();
for (let i = 0; i < 1500; i++) {
  await step();
  if (tFirst == null && frame >= 1) tFirst = now() - tStart + tEval;
  if (lv() && (lv().paisaje?.() ?? 0) === 0 && frame > 5) {
    tReady = now() - tStart + tEval;
    break;
  }
}
const arr = end();
// Huella del suelo y la hierba ya hechos (para comprobar que hacerlos a trozos da lo mismo).
if (opt.huella) {
  const { createHash } = await import("node:crypto");
  const root = lv()?.scene?.()?.getObjectByName?.(`Terreno y bosque`);
  const suelo = [],
    hierba = [];
  root?.traverse?.((o) => {
    if (o.isMesh && /^Suelo /.test(o.name ?? ``)) {
      const h = createHash(`sha1`);
      for (const k of [`position`, `color`, `normal`]) h.update(Buffer.from(o.geometry.attributes[k].array.buffer));
      suelo.push(o.name + ` ` + o.geometry.attributes.position.count + ` ` + h.digest(`hex`).slice(0, 12));
    } else if (o.isInstancedMesh && o.userData?.full != null) {
      const h = createHash(`sha1`);
      h.update(Buffer.from(o.instanceMatrix.array.buffer, 0, o.userData.full * 64));
      hierba.push(o.userData.full + ` ` + h.digest(`hex`).slice(0, 12));
    }
  });
  suelo.sort();
  hierba.sort();
  writeFileSync(opt.huella, JSON.stringify({ suelo, hierba }, null, 1));
}
await frames(60); // asentar
begin(`casa: quieto`);
await frames(120);
end();
begin(`casa: andando`);
await frames(300, { v: 0.09 });
end();
const go = async (name, n = 260) => {
  begin(`${name}: llegar y andar`);
  try {
    E().api.go(name);
  } catch (e) {
    errors.push(`ir a ${name}: ` + e);
  }
  await frames(40);
  await frames(n, { v: 0.09 });
  end();
};
await go(`belesar`);
// Puente de Belesar: se cruza andando por el tablero
begin(`belesar: cruzar el puente`);
try {
  const b = lv().bridges?.();
  const br = Array.isArray(b) ? b[0] : null;
  const pts = br?.pts ?? br?.points ?? (Array.isArray(br) ? br : null);
  if (pts && pts.length >= 2) {
    const [a, z] = [pts[0], pts[pts.length - 1]];
    const ax = a.x ?? a[0],
      az = a.z ?? a[1],
      zx = z.x ?? z[0],
      zz = z.z ?? z[1];
    lv().teleport(ax, az);
    await frames(20);
    const yaw = Math.atan2(zx - ax, zz - az),
      n = Math.ceil(Math.hypot(zx - ax, zz - az) / 0.09);
    for (let i = 0; i < n; i++) {
      lv().push(Math.sin(yaw) * 0.09, Math.cos(yaw) * 0.09);
      await step();
    }
  } else await frames(200, { v: 0.09 });
} catch (e) {
  errors.push(`puente: ` + e);
}
end();
await go(`eiras`);
await go(`burgueira`);
const fin = { heap_mb: mb(heap() - heap0), gpu_mb: mb(sum(S.buf) + sum(S.tex) + sum(S.rb)), buffers_mb: mb(sum(S.buf)), texturas_mb: mb(sum(S.tex)), programas: S.programs, sombreadores: S.shaders };

// Las tareas más largas de todo el recorrido (con su tipo).
const largas = tasks
  .map((t, i) => ({ ...t, i }))
  .sort((a, b) => b.ms - a.ms)
  .slice(0, 8)
  .map((t) => `${t.kind} ${(t.ms * ESCALA).toFixed(0)} ms`);
const out = {
  perfil,
  pantalla: `${W}×${H} @${DPR}`,
  calidad: [`baja`, `media`, `alta`][lv()?.quality?.() ?? -1] ?? `?`,
  escala_cpu: ESCALA,
  html_kb: Math.round(html0 / 1024),
  html_gzip_kb: Math.round(gz / 1024),
  descarga_s_4g_lento: +((gz * 8) / 1.6e6 + 0.6).toFixed(1), // 1,6 Mbit/s y 150 ms ×4 de latencia
  evaluar_ms: +(tEval * ESCALA).toFixed(0),
  primer_fotograma_ms: +((tFirst ?? 0) * ESCALA).toFixed(0),
  paisaje_listo_ms: tReady == null ? null : +(tReady * ESCALA).toFixed(0),
  arranque: arr,
  tramos: sec.slice(1),
  final: fin,
  tareas_mas_largas: largas,
  errores: errors.slice(0, 12),
};

if (opt.json) writeFileSync(opt.json, JSON.stringify(out, null, 2));
if (opt.largas) writeFileSync(opt.largas, JSON.stringify(tasks.filter((t) => t.ms * ESCALA > +(opt.umbral ?? 100) && t.at).map((t) => ({ ...t, ms: +(t.ms * ESCALA).toFixed(0) }))));
console.log(JSON.stringify(out, null, 2));
process.exit(0);
