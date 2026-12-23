// Cielo en bici por Torroña: recorre la zona en bici en un navegador de verdad y mira si el
// cielo se queda negro. Cada poco hace una captura, mide qué parte de la franja de arriba de la
// pantalla está casi negra y apunta el estado del cielo del juego.
// Uso: npm i --no-save playwright && npx playwright install chromium
//      node tools/build.mjs && node pruebas/cielo.mjs [--movil|--escritorio]
// Con EVERGROVE_IMPRIMIR=1 las capturas salen también en el registro en base64 (JPEG) entre
// «@@VISTA nombre@@» y «@@FIN@@». Solo datos ficticios y sin red.
import { mkdirSync } from "node:fs";
import * as navegador from "./lib/navegador.mjs";

const TAMANOS = { movil: { ancho: 390, alto: 844, movil: true }, escritorio: { ancho: 1280, alto: 800, movil: false } };
const pedidos = process.argv.includes(`--movil`) ? [`movil`] : process.argv.includes(`--escritorio`) ? [`escritorio`] : [`movil`, `escritorio`];
const dir = new URL(`./resultados/cielo/`, import.meta.url);
mkdirSync(dir, { recursive: true });
const almacen = process.env.EVERGROVE_CALIDAD ? { "evergrove:ajustes": JSON.stringify({ quality: process.env.EVERGROVE_CALIDAD }) } : {};
const PASOS = Number(process.env.EVERGROVE_PASOS || 14);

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
    const lv = Evergrove.api.lv, sc = lv.scene(), cam = lv.camera(), p = lv.player(), gl = lv.renderer().getContext();
    const skies = sc.children.filter((o) => o.renderOrder === -100 && o.material?.uniforms?.topSky);
    const s = skies[0], u = s?.material.uniforms;
    let vis = !!s;
    for (let o = s; o; o = o.parent) if (!o.visible) vis = false;
    // Mallas visibles que envuelven la cámara (podrían tapar el cielo)
    const tapan = [];
    const v = new lv.three.Vector3();
    sc.traverseVisible((o) => {
      if (!o.isMesh || o === s || !o.geometry) return;
      const g = o.geometry;
      g.boundingSphere || g.computeBoundingSphere?.();
      const bs = g.boundingSphere;
      if (!bs || !Number.isFinite(bs.radius)) return;
      v.copy(bs.center).applyMatrix4(o.matrixWorld);
      const r = bs.radius * o.matrixWorld.getMaxScaleOnAxis();
      if (r > 40 && v.distanceTo(cam.position) < r) tapan.push(`${o.name || o.type}·${Math.round(r)}·o${o.renderOrder}`);
    });
    return {
      x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), bici: !!document.body.className.match(/bike/) || undefined,
      cam: [cam.position.x, cam.position.y, cam.position.z].map((n) => +n.toFixed(1)), near: cam.near, far: cam.far, fov: +cam.fov.toFixed(1),
      cielos: skies.length, visible: vis, dia: u && +u.day.value.toFixed(2), arriba: u && `#` + u.topSky.value.getHexString(), alt: !!Evergrove._alt?.(),
      fondo: sc.background ? `#` + sc.background.getHexString?.() : null, glError: gl.getError(), llamadas: lv.renderer().info.render.calls,
      tapan: tapan.slice(0, 8),
    };
  });

let peor = 0;
for (const t of pedidos) {
  console.log(`— ${t}`);
  const d = await navegador.abrir({ ...TAMANOS[t], almacen });
  await d.esperar(1500);
  await d.evaluar(() => Evergrove.api.go(`torrona`));
  await d.esperar(2500);
  await d.hasta(() => Evergrove.api.lv.player().space === `earth` && !Evergrove.api.lv.player().inside, { ms: 20000, que: `llegar a Torroña` });
  await d.tecla(`KeyX`);
  await d.esperar(600);
  console.log(`  llegada`, JSON.stringify(await estado(d)), `negro`, (await negro(d)).toFixed(2));
  await imprimir(d, `${t}-00-llegada`);
  const giros = [[], [`KeyA`], [], [`KeyD`], [], [`KeyD`], [], [`KeyA`], [], [`KeyA`], [`KeyA`], [], [`KeyD`], []];
  let impresas = 0;
  for (let i = 0; i < PASOS; i++) {
    await d.mantener([`KeyW`, ...giros[i % giros.length]], 2500);
    const n = await negro(d);
    const e = await estado(d);
    peor = Math.max(peor, n);
    console.log(`  ${String(i + 1).padStart(2, `0`)} negro ${n.toFixed(2)}`, JSON.stringify(e));
    if (n > 0.25 ? impresas++ < 6 : i % 5 === 4) await imprimir(d, `${t}-${String(i + 1).padStart(2, `0`)}${n > 0.25 ? `-NEGRO` : ``}`);
  }
  const err = [...new Set(d.errores)].slice(0, 8), av = [...new Set(d.avisos)].filter((a) => /shader|program|webgl|THREE/i.test(a)).slice(0, 8);
  err.length && console.log(`  errores:`, err.join(`\n    `));
  av.length && console.log(`  avisos:`, av.join(`\n    `));
  await d.cerrar();
}
await navegador.terminar();
console.log(`peor franja negra: ${(peor * 100).toFixed(0)} %`);
process.exit(0);
