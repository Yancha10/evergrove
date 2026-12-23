// Cielo lejos del centro del mapa: capturas en un navegador de verdad, en bici por Burgueira y
// por Belesar (a más de 1,5 km del centro, donde antes el cielo se quedaba negro). Para cada
// sitio guarda una captura y mide qué parte de la franja de arriba de la pantalla sale casi negra.
// Uso: npm i --no-save playwright && npx playwright install chromium
//      node tools/build.mjs && node pruebas/cielo.mjs [--movil|--escritorio]
// EVERGROVE_ETIQUETA pone un prefijo a las capturas (por ejemplo «antes» o «despues»).
// Con EVERGROVE_IMPRIMIR=1 las capturas salen también en el registro en base64 (JPEG) entre
// «@@VISTA nombre@@» y «@@FIN@@». Solo datos ficticios y sin red.
import { mkdirSync } from "node:fs";
import * as navegador from "./lib/navegador.mjs";

const TAMANOS = { movil: { ancho: 390, alto: 844, movil: true }, escritorio: { ancho: 1280, alto: 800, movil: false } };
const pedidos = process.argv.includes(`--movil`) ? [`movil`] : process.argv.includes(`--escritorio`) ? [`escritorio`] : [`movil`, `escritorio`];
const dir = new URL(`./resultados/cielo/`, import.meta.url);
mkdirSync(dir, { recursive: true });
const almacen = process.env.EVERGROVE_CALIDAD ? { "evergrove:ajustes": JSON.stringify({ quality: process.env.EVERGROVE_CALIDAD }) } : {};
const etiqueta = process.env.EVERGROVE_ETIQUETA ? process.env.EVERGROVE_ETIQUETA + `-` : ``;

async function imprimir(d, nombre) {
  await d.page.screenshot({ path: new URL(`${nombre}.png`, dir).pathname });
  if (process.env.EVERGROVE_IMPRIMIR === `1`) {
    const b64 = (await d.page.screenshot({ type: `jpeg`, quality: 50 })).toString(`base64`);
    console.log(`@@VISTA ${nombre}@@`);
    for (let i = 0; i < b64.length; i += 3000) console.log(b64.slice(i, i + 3000));
    console.log(`@@FIN@@`);
  }
}
// Parte de la franja de arriba (30 % de la pantalla) que sale casi negra en la captura.
async function negro(d) {
  const b64 = (await d.page.screenshot({ type: `png` })).toString(`base64`);
  return d.evaluar(async (src) => {
    const img = new Image();
    img.src = `data:image/png;base64,` + src;
    await img.decode();
    const c = document.createElement(`canvas`);
    c.width = img.width;
    c.height = Math.round(img.height * 0.3);
    const g = c.getContext(`2d`);
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0, k = 0;
    for (let i = 0; i < px.length; i += 4 * 7) (k++, px[i] + px[i + 1] + px[i + 2] < 36 && n++);
    return n / k;
  }, b64);
}
const estado = (d) =>
  d.evaluar(() => {
    const lv = Evergrove.api.lv, sc = lv.scene(), p = lv.player();
    const cielo = sc.children.find((o) => o.renderOrder === -100 && o.material?.uniforms?.topSky);
    const ocultos = [];
    sc.traverse((o) => /\.xyww\b/.test(o.material?.vertexShader ?? ``) && o.layers.mask === 0 && ocultos.push(o.name || o.type));
    return { x: Math.round(p.x), z: Math.round(p.z), centro: Math.round(Math.hypot(p.x, p.z)), cielo: cielo ? cielo.layers.mask : null, ocultos };
  });

let peor = 0;
for (const t of pedidos) {
  console.log(`— ${t}`);
  const d = await navegador.abrir({ ...TAMANOS[t], almacen });
  await d.esperar(1500);
  for (const sitio of [`burgueira`, `belesar`]) {
    await d.evaluar((s) => Evergrove.api.go(s), sitio);
    await d.esperar(2000);
    await d.hasta(() => Evergrove.api.lv.player().space === `earth` && !Evergrove.api.lv.player().inside, { ms: 20000, que: `llegar a ${sitio}` });
    await d.tecla(`KeyX`); // bici
    // aligerar mira cada 0,7 s de reloj real y rehace su lista cada 15 s: se rueda un rato.
    const t0 = Date.now();
    while (Date.now() - t0 < 22000) await d.mantener([`KeyW`], 500);
    const n = await negro(d);
    peor = Math.max(peor, n);
    console.log(`  ${sitio}: franja negra ${(n * 100).toFixed(0)} %`, JSON.stringify(await estado(d)));
    await imprimir(d, `${etiqueta}${t}-${sitio}`);
    await d.tecla(`KeyX`);
  }
  const err = [...new Set(d.errores)].filter((m) => !/ERR_BLOCKED_BY_CLIENT/.test(m)).slice(0, 8);
  err.length && console.log(`  errores:`, err.join(`\n    `));
  await d.cerrar();
}
await navegador.terminar();
console.log(`peor franja negra: ${(peor * 100).toFixed(0)} %`);
process.exit(0);
