// Vistas de «sentarse» (plugin src/plugins/sentarse.js): capturas en un navegador de verdad para
// mirarlas a ojo, en móvil y escritorio. Taburete del Bar Rocha con una birra, silla de una mesa
// con un café, banco de San Pedro rezando y en silencio, silla de la terraza y banco de aldea.
// No aprueba ni suspende; apunta lo que encuentra. Solo datos ficticios y sin red.
// Uso: npm i --no-save playwright && npx playwright install chromium
//      node tools/build.mjs && node pruebas/vistas-sentarse.mjs [--movil|--escritorio]
// Capturas en pruebas/resultados/vistas-sentarse/. Con EVERGROVE_IMPRIMIR=1 además salen en el
// registro en base64 (JPEG) entre «@@VISTA nombre@@» y «@@FIN@@».
// Con EVERGROVE_MOTOR=jsdom recorre lo mismo sin navegador (sin capturas).
import { mkdirSync, readFileSync } from "node:fs";
import * as navegador from "./lib/navegador.mjs";
import * as sinNavegador from "./lib/sin-navegador.mjs";
const jsdom = process.env.EVERGROVE_MOTOR === `jsdom`;
const abrir = jsdom ? (o) => sinNavegador.abrir({ ...o, html: readFileSync(new URL(`../index.html`, import.meta.url), `utf8`) }) : navegador.abrir;
const terminar = jsdom ? async () => {} : navegador.terminar;

const TAMANOS = { movil: { ancho: 390, alto: 844, movil: true }, escritorio: { ancho: 1280, alto: 800, movil: false } };
const pedidos = process.argv.includes(`--movil`) ? [`movil`] : process.argv.includes(`--escritorio`) ? [`escritorio`] : [`movil`, `escritorio`];
const dir = new URL(`./resultados/vistas-sentarse/`, import.meta.url);
mkdirSync(dir, { recursive: true });
const almacen = process.env.EVERGROVE_CALIDAD ? { "evergrove:ajustes": JSON.stringify({ quality: process.env.EVERGROVE_CALIDAD }) } : {};

let fallos = 0;
async function guardar(d, nombre) {
  if (!d.page) return console.log(`  (sin captura: ${nombre})`);
  await d.page.screenshot({ path: new URL(`${nombre}.png`, dir).pathname });
  console.log(`  📷 ${nombre}.png`);
  if (process.env.EVERGROVE_IMPRIMIR === `1`) {
    const b64 = (await d.page.screenshot({ type: `jpeg`, quality: 60 })).toString(`base64`);
    console.log(`@@VISTA ${nombre}@@`);
    for (let i = 0; i < b64.length; i += 3000) console.log(b64.slice(i, i + 3000));
    console.log(`@@FIN@@`);
  }
}
async function paso(nombre, fn) {
  try {
    const nota = await fn();
    console.log(`  ✓ ${nombre}${nota ? ` · ${nota}` : ``}`);
  } catch (e) {
    fallos++;
    console.log(`  ✗ ${nombre}: ${String(e?.message ?? e).split(`\n`)[0]}`);
  }
}
const estado = (d) => d.evaluar(() => ({ p: Evergrove.api.lv.player(), asiento: Evergrove.sentarse.seat(), cerca: Evergrove.sentarse.nearest(), accion: document.querySelector(`.action`)?.hidden ? `` : (document.querySelector(`.action`)?.textContent ?? ``).trim(), panel: document.querySelector(`.lv-sit`)?.hidden === false, ...Evergrove.sentarse.estado }));
async function andar(d, ms) {
  if (d.movil) await d.palanca(0, -0.7, ms);
  else await d.mantener([`KeyW`], ms);
}
// Pulsa el botón de acción si dice «Sentarse» (tecla E o tocarlo); si no, se sienta por el plugin.
async function sentarse(d) {
  await d.hasta(() => /Sentarse/.test(document.querySelector(`.action`)?.textContent ?? ``) || !!Evergrove.sentarse.nearest(), { ms: 15000, que: `un asiento libre cerca` });
  const boton = await d.evaluar(() => /Sentarse/.test(document.querySelector(`.action`)?.textContent ?? ``) && !document.querySelector(`.action`).hidden);
  if (boton) d.movil ? await d.clic(`.action`) : await d.tecla(`KeyE`);
  else await d.evaluar(() => Evergrove.sentarse.sit());
  await d.hasta(() => !!Evergrove.sentarse.seat(), { ms: 15000, que: `sentarse` });
  await d.esperar(1600);
  return boton ? `con el botón` : `sin botón a la vista`;
}
async function levantarse(d) {
  await d.evaluar(() => Evergrove.sentarse.stand());
  await d.esperar(1200);
}
async function salir(d) {
  await d.evaluar(() => Evergrove.api.go(`burgueira`));
  await d.esperar(2500);
}
// Para mirar a quien se sienta: el paseante se queda donde está y la cámara mira al asiento.
async function mirarAlAsiento(d, s) {
  await d.evaluar((s) => {
    const p = Evergrove.api.lv.player();
    if (p.inside) return;
    const r = (Math.atan2(s.x - p.x, -(s.z - p.z)) * 180) / Math.PI;
    Evergrove.api.lv.teleport(p.x, p.z, r);
  }, s);
  await d.esperar(400);
}

for (const t of pedidos) {
  console.log(`— ${t}`);
  const d = await abrir({ ...TAMANOS[t], almacen });
  await d.esperar(1500);

  await paso(`bar-taburete`, async () => {
    await d.evaluar(() => Evergrove.api.lv.enterHouse(219)); // Bar Rocha
    await d.esperar(1800);
    await andar(d, 2500);
    await d.esperar(400);
    const e0 = await estado(d);
    await guardar(d, `${t}-1-bar-cerca`);
    const como = await sentarse(d);
    await guardar(d, `${t}-2-bar-taburete`);
    await d.pulsar(`Birra`, { exacto: true });
    await d.esperar(1500);
    await guardar(d, `${t}-3-bar-birra`);
    await d.pulsar(`Birra`, { exacto: true }); // otra vez: un sorbo
    await d.esperar(1100);
    await guardar(d, `${t}-4-bar-birra-sorbo`);
    await d.pulsar(`Café`, { exacto: true });
    await d.esperar(1200);
    await d.pulsar(`Café`, { exacto: true });
    await d.esperar(1100);
    await guardar(d, `${t}-5-bar-cafe-sorbo`);
    const e1 = await estado(d);
    return `antes: botón «${e0.accion}», cerca ${e0.cerca?.kind}; ${como}; sentado en ${e1.asiento?.kind}, bebida ${e1.bebida}, panel ${e1.panel}`;
  });

  await paso(`bar-mesa`, async () => {
    await levantarse(d);
    // hacia atrás y a un lado, a una mesa
    if (d.movil) await d.palanca(-0.7, 0.7, 1800);
    else await d.mantener([`KeyS`, `KeyA`], 1800);
    await d.esperar(400);
    const como = await sentarse(d);
    await d.pulsar(`Refresco`, { exacto: true });
    await d.esperar(1500);
    await guardar(d, `${t}-6-bar-mesa-refresco`);
    await d.pulsar(`Refresco`, { exacto: true }); // otra vez: un sorbo
    await d.esperar(1100);
    await guardar(d, `${t}-6b-bar-mesa-refresco-sorbo`);
    const e = await estado(d);
    return `${como}; ${e.asiento?.kind}, ${e.bebida}`;
  });

  await paso(`iglesia`, async () => {
    await levantarse(d);
    await d.evaluar(() => Evergrove.api.places.church());
    await d.esperar(1800);
    await andar(d, 2600);
    await d.esperar(400);
    // si aún no hay un banco a mano, se sigue andando un poco por el pasillo
    for (let i = 0; i < 4 && !(await d.evaluar(() => !!Evergrove.sentarse.nearest())); i++) (await andar(d, 500), await d.esperar(300));
    const pos = await d.evaluar(() => Evergrove.api.lv.player());
    if (!(await d.evaluar(() => !!Evergrove.sentarse.nearest()))) throw new Error(`no hay banco libre a mano en (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)})`);
    const e0 = await estado(d);
    const como = await sentarse(d);
    await guardar(d, `${t}-7-iglesia-banco`);
    await d.pulsar(`Rezar`, { exacto: true });
    await d.esperar(2000);
    await guardar(d, `${t}-8-iglesia-rezar`);
    await d.pulsar(`Encender una vela`, { exacto: true });
    await d.esperar(800);
    await d.pulsar(`Silencio`, { exacto: true });
    await d.esperar(3000);
    await guardar(d, `${t}-9-iglesia-silencio`);
    const e = await estado(d);
    return `antes: botón «${e0.accion}», en (${e0.p.x.toFixed(1)}, ${e0.p.z.toFixed(1)}); ${como}; ${e.asiento?.kind}, ${e.iglesia}, velas ${await d.evaluar(() => Evergrove.velas?.count)}`;
  });

  await paso(`terraza`, async () => {
    await levantarse(d);
    await salir(d);
    const pu = await d.evaluar(() => Evergrove.api.lv.door(219));
    await d.evaluar((p) => Evergrove.api.lv.teleport(p[0], p[1]), pu);
    await d.esperar(2500);
    await d.hasta(() => Evergrove.sentarse.seats().some((s) => s.bar && !s.aldea), { ms: 8000, que: `las sillas de la terraza` });
    // delante de una silla, a 1,1 m (la primera a la que se pueda llegar)
    const ok = await d.evaluar(() => {
      for (const s of Evergrove.sentarse.seats().filter((s) => s.bar))
        for (const k of [1.1, 1.4, 0.9])
          for (const g of [0, 0.6, -0.6])
            if (Evergrove.api.lv.teleport(s.x + Math.sin(s.yaw + g) * k, s.z + Math.cos(s.yaw + g) * k)) {
              const p = Evergrove.api.lv.player();
              if (Math.hypot(p.x - s.x, p.z - s.z) < 1.6) return !0;
            }
      return !1;
    });
    await d.esperar(1500);
    const s = await d.evaluar(() => Evergrove.sentarse.nearest());
    if (!ok || !s) throw new Error(`no llego a ninguna silla de la terraza`);
    await mirarAlAsiento(d, s);
    const como = await sentarse(d);
    await guardar(d, `${t}-10-terraza`);
    await d.pulsar(`Café`, { exacto: true });
    await d.esperar(1500);
    await guardar(d, `${t}-11-terraza-cafe`);
    return como;
  });

  await paso(`banco-aldea`, async () => {
    await levantarse(d);
    const b = await d.evaluar(() => {
      const p = Evergrove.api.lv.player();
      return (Evergrove.bancos ?? []).map(([x, y, z, yaw]) => ({ x, z, yaw, d: Math.hypot(x - p.x, z - p.z) })).sort((a, b) => a.d - b.d)[0] ?? null;
    });
    if (!b) throw new Error(`no hay bancos de aldea apuntados`);
    // delante del banco, a 1,3 m
    const ok = await d.evaluar((b) => [1.3, -1.3].some((k) => Evergrove.api.lv.teleport(b.x + Math.sin(b.yaw) * k, b.z + Math.cos(b.yaw) * k)), b);
    await d.esperar(2500);
    const s = await d.evaluar(() => Evergrove.sentarse.nearest());
    if (!ok || !s) throw new Error(`no llego al banco (${b.x.toFixed(0)}, ${b.z.toFixed(0)})`);
    await mirarAlAsiento(d, s);
    const como = await sentarse(d);
    await guardar(d, `${t}-12-banco-aldea`);
    return como;
  });

  const errores = d.errores.filter((m) => !/sin red en las pruebas|net::ERR_|Failed to load resource/.test(m));
  errores.length && console.log(`  errores en la página:\n    ` + [...new Set(errores)].slice(0, 8).join(`\n    `));
  await d.cerrar?.().catch?.(() => {});
}
await terminar();
console.log(fallos ? `\n${fallos} pasos con problemas.` : `\nTodo recorrido.`);
process.exit(0);
