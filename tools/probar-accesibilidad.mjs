// Prueba del plugin «accesibilidad» sin navegador: arranca index.html en jsdom con un
// WebGL de mentira (como comprobar-arranque.mjs) y comprueba las opciones de
// «A tu ritmo → Accesibilidad», en tamaño móvil y de escritorio.
// Uso: npm i --no-save esbuild jsdom && node tools/build.mjs && node tools/probar-accesibilidad.mjs
// No mide cómo se ve (jsdom no dibuja): eso hay que mirarlo en un móvil de verdad.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { JSDOM } = require("jsdom");
const root = new URL("..", import.meta.url).pathname;
const html = readFileSync(process.argv[2] || root + "index.html", "utf8");
const code = (/<script>([\s\S]*?)<\/script>/.exec(html) || [])[1];
if (!code) throw new Error("No hay script en index.html");
const sinScript = html.replace(/<script>[\s\S]*?<\/script>/, "");
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// --- WebGL 2 de mentira (mismo truco que comprobar-arranque.mjs) ---
const glNames = new Map(), glRev = new Map(); let glId = 0x2000;
const K = (k) => { if (!glNames.has(k)) { glNames.set(k, ++glId); glRev.set(glId, k); } return glNames.get(k); };
function fakeGL(canvas) {
  const t = {
    canvas, drawingBufferWidth: 1280, drawingBufferHeight: 800,
    getParameter: (p) => { const n = glRev.get(p); return n === "VERSION" ? "WebGL 2.0" : n === "SHADING_LANGUAGE_VERSION" ? "WebGL GLSL ES 3.00" : n === "RENDERER" || n === "VENDOR" ? "fake" : n === "VIEWPORT" || n === "SCISSOR_BOX" ? new Int32Array([0, 0, 1280, 800]) : 16; },
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getContextAttributes: () => ({ alpha: false, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "default" }),
    getExtension: (n) => ({ name: n }), getSupportedExtensions: () => [],
    getShaderParameter: () => true,
    getProgramParameter: (pr, p) => { const n = glRev.get(p); return n === "ACTIVE_UNIFORMS" || n === "ACTIVE_ATTRIBUTES" ? 0 : true; },
    getShaderInfoLog: () => "", getProgramInfoLog: () => "", getError: () => 0, isContextLost: () => false,
    checkFramebufferStatus: () => K("FRAMEBUFFER_COMPLETE"), getUniformLocation: () => ({}), getAttribLocation: () => 0,
    getUniformBlockIndex: () => 0, getActiveUniformBlockParameter: () => 0,
  };
  return new Proxy(t, { get: (o, k) => (k in o ? o[k] : typeof k === "string" && /^[A-Z_0-9]+$/.test(k) ? K(k) : typeof k === "string" ? () => ({}) : undefined) });
}
const ctx2d = () => new Proxy({}, { get: (o, k) => (k === "canvas" ? undefined : k === "measureText" ? () => ({ width: 10 }) : k === "getImageData" || k === "createImageData" ? () => ({ data: new Uint8ClampedArray(4) }) : k === "createLinearGradient" || k === "createRadialGradient" || k === "createPattern" ? () => ({ addColorStop() {} }) : typeof k === "string" ? () => {} : undefined), set: () => true });

async function probar(nombre, ancho, alto, tactil) {
  const fallos = [], bien = [];
  const ok = (c, msg) => (c ? bien.push(msg) : fallos.push(msg));
  const dom = new JSDOM(sinScript, { url: "https://evergrove.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  const w = dom.window;
  Object.defineProperty(w.navigator, "languages", { value: ["es-ES"], configurable: true }); // los botones se buscan en español
  Object.defineProperty(w, "innerWidth", { value: ancho, configurable: true });
  Object.defineProperty(w, "innerHeight", { value: alto, configurable: true });
  w.matchMedia = (q) => ({
    matches: tactil ? /pointer: ?coarse|max-width: ?760px|width ?<= ?760px/.test(q) : false,
    media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  });
  w.HTMLCanvasElement.prototype.getContext = function (t) { return t === "webgl2" ? (this.__gl ??= fakeGL(this)) : t === "2d" ? ctx2d() : null; };
  w.HTMLCanvasElement.prototype.toDataURL = () => "data:,";
  w.HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  w.HTMLDialogElement.prototype.close ??= function () { this.open = false; };
  w.HTMLElement.prototype.setPointerCapture = () => {};
  w.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
  w.AudioContext = undefined;
  w.fetch = undefined;
  let raf = [];
  w.requestAnimationFrame = (f) => (raf.push(f), raf.length);
  w.cancelAnimationFrame = () => {};
  const errores = [];
  w.addEventListener("error", (e) => errores.push(String(e.error?.stack || e.message)));
  const consola = w.console.error;
  w.console.warn = (...a) => /accesibilidad/.test(a.join(" ")) && errores.push(a.join(" "));
  w.console.error = (...a) => (/accesibilidad/.test(a.join(" ")) && errores.push(a.join(" ")), consola);
  try { w.eval(code); } catch (e) { errores.push("al cargar: " + (e.stack || e)); }
  let n = 0;
  const pasos = async (k) => { for (let i = 0; i < k; i++) { await espera(0); const q = raf; raf = []; for (const f of q) try { f(16 * ++n); } catch (e) { errores.length < 5 && errores.push(String(e.stack || e).split("\n").slice(0, 2).join(" ")); } } };
  let framesBus = 0;
  w.Evergrove?.bus?.on("frame", () => framesBus++);
  await pasos(60);
  const d = w.document, E = w.Evergrove;
  const p = E?.plugins?.find((q) => q.id === "accesibilidad");
  ok(p?.started, "el plugin arranca");
  ok(framesBus >= 20, `el juego dibuja (${framesBus} fotogramas del mundo)`);

  // --- Botón oculto ¿Dónde estoy? y etiqueta del mundo ---
  const donde = d.querySelector(".hud header .lv-donde");
  ok(donde && donde.textContent.includes("Dónde estoy"), "botón «¿Dónde estoy?» al principio para el tabulador");
  ok(/tecla O/.test(d.querySelector("canvas.world")?.getAttribute("aria-label") ?? ""), "el mundo 3D dice que la tecla O describe el lugar");

  // --- Abrir «A tu ritmo» ---
  const ajustes = [...d.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Ajustes");
  ajustes?.click();
  await espera(30);
  const dlg = d.querySelector("dialog");
  const acc = dlg?.querySelector("details.lv-acc");
  ok(acc && acc.querySelector("summary")?.textContent === "Accesibilidad", "apartado «Accesibilidad» en A tu ritmo");
  ok(dlg?.querySelectorAll(".mn-hoja").length >= 9, "los apartados de Ajustes están en sus páginas (menus)");
  const sel = (t) => [...(acc?.querySelectorAll("label") ?? [])].find((l) => l.textContent.startsWith(t))?.querySelector("select, input");
  const cambiar = (el, v) => { if (el.type === "checkbox") el.checked = v; else el.value = String(v); el.dispatchEvent(new w.Event("change")); };

  // Letra grande
  const letra = sel("Tamaño de la letra");
  ok(letra, "selector «Tamaño de la letra»");
  letra && cambiar(letra, 2);
  await espera(400);
  const H = d.documentElement;
  ok(H.classList.contains("lv-letra-2") && H.style.getPropertyValue("--lv-k") === "1.5", "Muy grande: clase y escala 1,5");
  const hoja = d.getElementById("lv-acc-letra");
  const txt = hoja?.textContent ?? "";
  const reglas = (txt.match(/\{/g) || []).length;
  ok(reglas > 80, `se escalan las letras de las hojas (${reglas} reglas)`);
  ok(/html\.lv-letra body\{font-size:calc\(16px \* var\(--lv-k\)\)/.test(txt), "letra base del cuerpo ×1,5");
  ok(/html\.lv-letra h2\{font-size:calc\(2\.12rem \* var\(--lv-k\)\)/.test(txt), "títulos de las ventanas ×1,5");
  ok(/html\.lv-letra \.lv-chat\{font-size:calc\(15px \* var\(--lv-k\)\)/.test(txt), "también el chat de cercanía (plugin que se carga después)");
  ok(/\.tool\.lv-etq ?> ?span:first-of-type\{font-size:calc\(10px \* var\(--lv-kh\)\)!important/.test(txt), "nombres de los botones con la escala de pantalla (×1,3) y !important");
  ok(!/html\.lv-letra \.brand\{/.test(txt), "el rótulo «Evergrove» no crece");
  ok(d.head.lastElementChild === hoja, "la hoja de letra va la última");
  ok(hoja?.sheet?.cssRules?.length > 50, `jsdom entiende la hoja generada (${hoja?.sheet?.cssRules?.length} reglas)`);
  ok(w.localStorage.getItem("evergrove:acc:letra") === "2", "se recuerda el tamaño");

  // Contraste
  const con = sel("Más contraste");
  con && cambiar(con, true);
  ok(H.classList.contains("lv-contraste"), "Más contraste se enciende");
  ok(w.localStorage.getItem("evergrove:acc:contraste") === "true", "se recuerda el contraste");

  // Una mano
  const mano = sel("Uso con una sola mano");
  const girar = [...acc.querySelectorAll("label")].find((l) => l.textContent.startsWith("Girar con la palanca"));
  ok(girar?.hidden, "«Girar con la palanca» oculto con las dos manos");
  mano && cambiar(mano, "i");
  ok(H.classList.contains("lv-mano-i") && H.classList.contains("lv-mano") && !H.classList.contains("lv-mano-d"), "una mano: izquierda");
  ok(girar && !girar.hidden, "«Girar con la palanca» aparece con una mano");
  mano && cambiar(mano, "d");
  ok(H.classList.contains("lv-mano-d") && !H.classList.contains("lv-mano-i"), "una mano: derecha");

  // Girar con la palanca: se suma a lo que ponga el plugin «mando»
  let mandoLlamado = 0;
  E._mando = () => mandoLlamado++;
  const stick = d.querySelector(".hud .stick");
  stick?.style.setProperty("--x", "32px");
  const t = { x: 1, y: 0, yaw: 0, pitch: 0, rise: 0, zoom: 0, fast: false };
  E._mando(t, 0.1);
  ok(mandoLlamado === 1, "el plugin «mando» sigue recibiendo los fotogramas");
  ok(Math.abs(t.x) < 1e-9 && t.yaw > 0.1, `palanca a la derecha: gira a la derecha sin andar de lado (yaw ${t.yaw.toFixed(3)})`);
  const t2 = { x: 0, y: 1, yaw: 0 };
  stick?.style.setProperty("--x", "2px");
  E._mando(t2, 0.1);
  ok(t2.yaw === 0 && t2.y === 1, "palanca hacia delante: anda recto, sin giro");
  mano && cambiar(mano, "");
  stick?.style.setProperty("--x", "32px");
  const t3 = { x: 1, y: 0, yaw: 0 };
  E._mando(t3, 0.1);
  ok(t3.x === 1 && t3.yaw === 0, "con las dos manos, la palanca vuelve a andar de lado");
  stick?.style.setProperty("--x", "0px");

  // Cerrar y probar ¿Dónde estoy?
  dlg?.querySelector("button.close")?.click();
  await espera(20);
  w.dispatchEvent(new w.KeyboardEvent("keydown", { code: "KeyO", key: "o", bubbles: true }));
  await espera(20);
  const aviso = d.querySelector(".notice")?.textContent ?? "";
  ok(/^Estás en .+\./.test(aviso) && /Miras hacia el /.test(aviso) && /Son las \d\d:\d\d/.test(aviso), "tecla O: describe lugar, rumbo y hora");
  ok(/Cerca: .+, (a pocos pasos|a [\d,]+ k?m)/.test(aviso), "tecla O: sitios cercanos con distancia");
  bien.push("   «" + aviso + "»");

  // Anuncios para el lector
  const voz = d.querySelector(".lv-sr[role=status]");
  const loc = d.querySelector(".brand .location");
  loc && (loc.textContent = "Prueba de lugar");
  await espera(1200);
  ok(voz?.textContent === "Estás en Prueba de lugar.", "anuncia el cambio de lugar");
  const accion = d.querySelector(".hud > button.action");
  if (accion) {
    accion.querySelector("span").textContent = "Entrar en la casa";
    accion.hidden = false;
    await espera(1400);
    ok(voz?.textContent === "Cerca: Entrar en la casa. Tecla E o botón de acción.", "anuncia la acción cercana");
    accion.hidden = true;
  } else fallos.push("no se encuentra el botón de acción");

  // Nombres y estados de los botones
  const pulsable = d.querySelector(".tool[data-on]");
  await espera(1700);
  ok(pulsable ? pulsable.getAttribute("aria-pressed") === pulsable.dataset.on : true, "los botones de encender y apagar dicen si están pulsados");
  const sinNombre = [...d.querySelectorAll("button")].filter((b) => !b.textContent.trim() && !b.getAttribute("aria-label") && !b.getAttribute("aria-labelledby"));
  ok(sinNombre.length === 0, `botones sin nombre: ${sinNombre.length}`);
  ok(d.querySelector("canvas.minimap")?.tabIndex === 0, "el minimapa se alcanza con el tabulador");

  ok(errores.length === 0, "sin errores del plugin" + (errores.length ? ": " + errores.join(" | ") : ""));
  console.log(`\n${nombre} (${ancho}×${alto}${tactil ? ", táctil" : ""})`);
  for (const b of bien) console.log((b.startsWith("   ") ? "" : "  ✓ ") + b);
  for (const f of fallos) console.log("  ✗ " + f);
  w.close();
  return fallos.length;
}

let total = 0;
total += await probar("Móvil", 390, 844, true);
total += await probar("Escritorio", 1280, 800, false);
console.log(total ? `\nFALLAN ${total} comprobaciones.` : "\nOK: todas las comprobaciones de accesibilidad pasan.");
process.exit(total ? 1 : 0);
