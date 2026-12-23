// Motor de pruebas en un navegador de verdad (Chromium con Playwright). Aquí sí se pinta:
// se compilan los sombreadores, se aplica el CSS de móvil y los botones se pulsan como lo
// haría una persona (con el ratón en escritorio y con el dedo en el móvil).
// Necesita: npm i --no-save playwright && npx playwright install chromium
// La página no tiene red: solo se sirve el propio Evergrove desde este equipo; cualquier otra
// dirección (por ejemplo Supabase) se corta, así que las pruebas no tocan datos de nadie.
import { readFileSync, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { join, normalize, extname } from "node:path";
const AYUDAS = readFileSync(new URL("./ayudas-pagina.js", import.meta.url), "utf8");
const RAIZ = new URL("../../", import.meta.url).pathname;
// Las esperas se miden en tiempo de juego (con WebGL por software el juego puede ir a pocos
// fotogramas por segundo). Para no quedarse colgado, cada espera tiene además un tope en tiempo
// real: lo pedido multiplicado por esto, más 30 s.
const ESCALA = Number(process.env.EVERGROVE_ESPERA || 30);
const tope = (ms) => Date.now() + ms * ESCALA + 30000;

let navegador = null, servidor = null, base = ``;
async function preparar() {
  if (navegador) return;
  const { chromium } = await import("playwright");
  navegador = await chromium.launch({
    headless: process.env.EVERGROVE_VER !== `1`,
    args: [`--use-gl=angle`, `--use-angle=swiftshader`, `--enable-unsafe-swiftshader`, `--ignore-gpu-blocklist`, `--autoplay-policy=no-user-gesture-required`],
  });
  const tipos = { ".html": `text/html; charset=utf-8`, ".js": `text/javascript`, ".json": `application/json`, ".png": `image/png`, ".svg": `image/svg+xml` };
  servidor = createServer((req, res) => {
    const ruta = normalize(decodeURIComponent(new URL(req.url, `http://x`).pathname)).replace(/^(\.\.[/\\])+/, ``);
    let f = join(RAIZ, ruta === `/` ? `index.html` : ruta);
    if (!f.startsWith(RAIZ) || !existsSync(f) || statSync(f).isDirectory()) return (res.writeHead(404), res.end());
    res.writeHead(200, { "content-type": tipos[extname(f)] ?? `application/octet-stream`, "cache-control": `no-store` });
    res.end(readFileSync(f));
  });
  await new Promise((r) => servidor.listen(0, `127.0.0.1`, r));
  base = `http://127.0.0.1:${servidor.address().port}/`;
}
export async function terminar() {
  await navegador?.close();
  servidor?.close();
  navegador = servidor = null;
}

export async function abrir({ ancho, alto, movil, hash = ``, dirResultados, almacen = {} }) {
  await preparar();
  const ctx = await navegador.newContext({
    viewport: { width: ancho, height: alto },
    // EVERGROVE_DPR=0.5 pinta con la mitad de píxeles (la maquetación es la misma): más rápido con WebGL por software
    deviceScaleFactor: Number(process.env.EVERGROVE_DPR || 1),
    isMobile: movil,
    hasTouch: movil,
    locale: `es-ES`,
    timezoneId: `Europe/Madrid`,
    ...(movil ? { userAgent: `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36` } : {}),
  });
  // Sin red: solo se deja pasar lo que sirve este equipo.
  await ctx.route(`**/*`, (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort(`blockedbyclient`)));
  await ctx.addInitScript(AYUDAS);
  // Ajustes de partida (por ejemplo, calidad baja para que vaya más rápido): solo la primera vez,
  // para no pisar lo que la prueba guarde antes de recargar.
  await ctx.addInitScript((a) => {
    for (const [k, v] of Object.entries(a)) localStorage.getItem(k) == null && localStorage.setItem(k, v);
  }, almacen);
  const page = await ctx.newPage();
  const errores = [], avisos = [];
  page.on(`pageerror`, (e) => errores.push(String(e?.stack || e).split(`\n`).slice(0, 3).join(` | `)));
  page.on(`console`, (m) => {
    const t = m.text();
    if (m.type() === `error`) errores.push(`console.error: ` + t.slice(0, 400));
    else if (m.type() === `warning`) avisos.push(t.slice(0, 400));
  });
  page.setDefaultTimeout(60000);
  const cdp = movil ? await ctx.newCDPSession(page) : null;
  const evaluar = (fn, ...args) => page.evaluate(`(${fn.toString()})(...${JSON.stringify(args)})`);
  const esperarJuego = async () => {
    await page.waitForFunction(() => !!globalThis.Evergrove?.api?.lv, null, { timeout: 300000 });
    await evaluar(() => (__pr.tiempo(), __pr.contarFotogramas()));
  };
  const juego = () => evaluar(() => __pr.tiempo());
  const esperar = async (ms) => {
    const t0 = await juego(), fin = tope(ms);
    while (Date.now() < fin && (await juego()) - t0 < ms) await page.waitForTimeout(Math.min(250, Math.max(40, ms / 4)));
  };
  // La página es grande (todo va dentro) y el mundo se construye al cargar: se espera solo a que
  // llegue y luego al juego, con plazos largos para el WebGL por software.
  await page.goto(base + `index.html` + hash, { waitUntil: `commit`, timeout: 300000 });
  await esperarJuego();
  const soltarFoco = () => page.evaluate(() => document.activeElement?.blur?.());
  const tocar = async (sel) => (movil ? page.locator(sel).tap() : page.locator(sel).click());
  const d = {
    motor: `navegador`,
    movil,
    ancho,
    alto,
    errores,
    avisos,
    page,
    evaluar,
    async pulsar(q, { exacto = false, dentro } = {}) {
      const sel = await evaluar((q, e, d) => __pr.marcar(q, e, d), q, exacto, dentro);
      if (!sel) throw new Error(`No veo ningún botón «${q}». Hay: ${(await evaluar(() => __pr.botones())).slice(0, 60).join(` · `)}`);
      await tocar(sel);
      await esperar(150);
    },
    async clic(sel) {
      await tocar(sel);
      await esperar(150);
    },
    async elegir(sel, valor) {
      await page.locator(sel).selectOption(valor);
      await page.waitForTimeout(200);
    },
    async escribir(sel, texto) {
      await page.locator(sel).fill(texto);
      await page.waitForTimeout(150);
    },
    async tecla(code) {
      await soltarFoco();
      await page.keyboard.down(code);
      await esperar(1000 / 30);
      await page.keyboard.up(code);
      await esperar(100);
    },
    async mantener(codes, ms) {
      await soltarFoco();
      for (const c of codes) await page.keyboard.down(c);
      await esperar(ms);
      for (const c of [...codes].reverse()) await page.keyboard.up(c);
      await esperar(50);
    },
    // Un dedo de verdad sobre la palanca táctil (eventos táctiles de Chromium).
    async palanca(dx, dy, ms) {
      const r = await page.locator(`.stick`).boundingBox();
      if (!r || !cdp) throw new Error(`No hay palanca táctil`);
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const toque = (type, px, py) => cdp.send(`Input.dispatchTouchEvent`, { type, touchPoints: type === `touchEnd` ? [] : [{ x: px, y: py, id: 1 }] });
      await toque(`touchStart`, x, y);
      for (let i = 1; i <= 4; i++) await toque(`touchMove`, x + (dx * 60 * i) / 4, y + (dy * 60 * i) / 4);
      await esperar(ms);
      await toque(`touchEnd`);
      await esperar(50);
    },
    esperar,
    async hasta(fn, { ms = 8000, que = `la condición` } = {}, ...args) {
      const t0 = await juego(), fin = tope(ms);
      while (Date.now() < fin && (await juego()) - t0 <= ms) {
        if (await evaluar(fn, ...args)) return true;
        await page.waitForTimeout(200);
      }
      if (await evaluar(fn, ...args)) return true;
      throw new Error(`pasados ${(((await juego()) - t0) / 1000).toFixed(1)} s de juego no se cumple: ${que}`);
    },
    diagnostico: () => evaluar(() => __pr.estado()),
    async recargar() {
      await page.evaluate(() => dispatchEvent(new Event(`pagehide`)));
      await page.reload({ waitUntil: `commit`, timeout: 300000 });
      await esperarJuego();
    },
    async captura(nombre) {
      if (dirResultados) await page.screenshot({ path: new URL(`${nombre}.png`, dirResultados).pathname });
    },
    async cerrar() {
      await ctx.close();
    },
  };
  return d;
}
