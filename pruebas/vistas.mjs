// Vistas: capturas de lo nuevo de la semana en un navegador de verdad, para mirarlas a ojo.
// No es una prueba de aprobado o suspenso: recorre cada cosa, guarda una captura y apunta
// lo que encuentra (errores en la página, zona de música...). Solo datos ficticios y sin red.
// Uso: npm i --no-save playwright && npx playwright install chromium
//      node tools/build.mjs && node pruebas/vistas.mjs [--movil|--escritorio]
// Capturas en pruebas/resultados/vistas/. Con EVERGROVE_IMPRIMIR=1 además salen en el registro
// en base64 (JPEG) entre líneas «@@VISTA nombre@@» y «@@FIN@@», para verlas sin descargar nada.
import { mkdirSync, readFileSync } from "node:fs";
import * as navegador from "./lib/navegador.mjs";
import * as sinNavegador from "./lib/sin-navegador.mjs";
// EVERGROVE_MOTOR=jsdom recorre lo mismo sin navegador (sin capturas), para comprobar el recorrido.
const jsdom = process.env.EVERGROVE_MOTOR === `jsdom`;
const abrir = jsdom ? (o) => sinNavegador.abrir({ ...o, html: readFileSync(new URL(`../index.html`, import.meta.url), `utf8`) }) : navegador.abrir;
const terminar = jsdom ? async () => {} : navegador.terminar;

const TAMANOS = { movil: { ancho: 390, alto: 844, movil: true }, escritorio: { ancho: 1280, alto: 800, movil: false } };
const pedidos = process.argv.includes(`--movil`) ? [`movil`] : process.argv.includes(`--escritorio`) ? [`escritorio`] : [`movil`, `escritorio`];
const dir = new URL(`./resultados/vistas/`, import.meta.url);
mkdirSync(dir, { recursive: true });
const almacen = process.env.EVERGROVE_CALIDAD ? { "evergrove:ajustes": JSON.stringify({ quality: process.env.EVERGROVE_CALIDAD }) } : {};

let fallos = 0;
async function guardar(d, nombre) {
  if (!d.page) return console.log(`  (sin captura: ${nombre})`);
  const ruta = new URL(`${nombre}.png`, dir).pathname;
  await d.page.screenshot({ path: ruta });
  console.log(`  📷 ${nombre}.png`);
  if (process.env.EVERGROVE_IMPRIMIR === `1`) {
    const b64 = (await d.page.screenshot({ type: `jpeg`, quality: 55 })).toString(`base64`);
    console.log(`@@VISTA ${nombre}@@`);
    for (let i = 0; i < b64.length; i += 3000) console.log(b64.slice(i, i + 3000));
    console.log(`@@FIN@@`);
  }
}
// Cierra las ventanas abiertas con su botón «Cerrar» (como una persona), o con Escape.
const cerrarVentanas = async (d) => {
  for (let i = 0; i < 4 && (await d.evaluar(() => !!document.querySelector(`dialog[open]`))); i++) {
    const sel = await d.evaluar(() => __pr.marcar(/^(cerrar|listo|hecho|volver)$/, false, `dialog[open]`));
    if (sel) await d.clic(sel);
    else await d.evaluar(() => document.querySelector(`dialog[open]`)?.dispatchEvent(new Event(`cancel`)) && document.querySelector(`dialog[open]`)?.close?.());
    await d.esperar(300);
  }
};
const solo = process.env.EVERGROVE_VISTAS?.split(`,`);
async function paso(nombre, fn) {
  if (solo && !solo.includes(nombre)) return;
  try {
    const nota = await fn();
    console.log(`  ✓ ${nombre}${nota ? ` · ${nota}` : ``}`);
  } catch (e) {
    fallos++;
    console.log(`  ✗ ${nombre}: ${String(e?.message ?? e).split(`\n`)[0]}`);
  }
}

for (const t of pedidos) {
  console.log(`— ${t}`);
  const d = await abrir({ ...TAMANOS[t], almacen });
  // Apunta la última zona de música que elige el plugin (no cambia lo que suena).
  await d.evaluar(() => {
    const E = Evergrove, f = E._musicZone;
    if (f) E._musicZone = (b, s) => ((globalThis.__zonaMusica = f(b, s) || b), globalThis.__zonaMusica);
  });
  await d.esperar(1500);
  await paso(`inicio`, async () => (await guardar(d, `${t}-1-inicio`), ``));

  await paso(`accesibilidad`, async () => {
    await d.pulsar(`Ajustes`, { exacto: true });
    await d.evaluar(() => { const x = document.querySelector(`dialog[open] details.lv-acc`); if (x) { x.open = true; x.scrollIntoView(); } });
    await d.esperar(300);
    const sel = await d.evaluar(() => __pr.campo(`Tamaño de la letra`));
    if (sel) await d.elegir(sel, `2`).catch(() => {});
    const con = await d.evaluar(() => __pr.campo(`Más contraste`));
    if (con && !(await d.evaluar((s) => __pr.valor(s), con))) await d.clic(con);
    await d.evaluar(() => document.querySelector(`dialog[open] details.lv-acc`)?.scrollIntoView());
    await d.esperar(400);
    await guardar(d, `${t}-2-accesibilidad`);
    // Se deja como estaba
    if (sel) await d.elegir(sel, `0`).catch(() => {});
    if (con && (await d.evaluar((s) => __pr.valor(s), con))) await d.clic(con);
    await cerrarVentanas(d);
    return sel && con ? `letra muy grande y más contraste` : `no encuentro ${sel ? `` : `«Tamaño de la letra» `}${con ? `` : `«Más contraste»`}`;
  });

  await paso(`mascota`, async () => {
    const m = await d.evaluar(async () => {
      const api = Evergrove.api;
      let m = api.memorials.mine()[0];
      if (!m && api.memorials.add) m = await api.memorials.add({ name: `Luna (prueba)`, species: `Perro`, design: `heart`, epitaph: `Dato ficticio` });
      return m ? { id: m.id, name: m.name } : null;
    });
    if (!m) {
      // Si no hay forma directa, se crea con la ventana como lo haría una persona.
      await d.pulsar(`Crear su recuerdo`, { exacto: true });
      await d.escribir(`dialog[open] input[placeholder^="Por ejemplo"]`, `Luna (prueba)`);
      await d.pulsar(`Perro`, { exacto: true, dentro: `dialog` });
      await d.pulsar(`Siguiente`, { dentro: `dialog` });
      await d.pulsar(`Siguiente`, { dentro: `dialog` });
      await d.pulsar(`Crear su recuerdo`, { exacto: true, dentro: `dialog` });
      await d.hasta(() => Evergrove.api.memorials.mine().length > 0, { ms: 10000, que: `que aparezca el recuerdo` });
    }
    await cerrarVentanas(d);
    const ok = await d.evaluar(() => { const m = Evergrove.api.memorials.mine()[0]; if (!m || !Evergrove.mascota?.open) return false; Evergrove.mascota.open(m); return true; });
    if (!ok) throw new Error(`no se puede abrir el taller de la mascota`);
    await d.esperar(800);
    await guardar(d, `${t}-3-mascota`);
    await cerrarVentanas(d);
    return ``;
  });

  await paso(`interior`, async () => {
    const sitios = [`burgueira`, `belesar`, `eiras`];
    const vistos = [];
    for (const s of sitios) {
      await d.evaluar((x) => Evergrove.api.go(x), s);
      await d.esperar(1500);
      await d.hasta(() => Evergrove.api.lv.player().space === `earth` && !Evergrove.api.lv.player().inside, { ms: 20000, que: `llegar a ${s}` });
      const casas = await d.evaluar(() => {
        const lv = Evergrove.api.lv, p = lv.player();
        return lv.houses().map((h) => ({ id: h[0], x: h[3], z: h[4], puerta: lv.door(h[0]) })).filter((h) => h.puerta)
          .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 8);
      });
      let dentro = null;
      for (const c of casas) {
        let [px, pz] = c.puerta, ux = px - c.x, uz = pz - c.z;
        const L = Math.hypot(ux, uz) || 1;
        ((ux /= L), (uz /= L));
        if (!(await d.evaluar((x, z, r) => Evergrove.api.lv.teleport(x, z, r), px + ux * 3, pz + uz * 3, (Math.atan2(-ux, uz) * 180) / Math.PI))) continue;
        await d.esperar(400);
        let texto = ``;
        for (let i = 0; i < 14 && !texto.startsWith(`Entrar`); i++) {
          if (d.movil) await d.palanca(0, -0.7, 350);
          else await d.mantener([`KeyW`], 350);
          texto = await d.evaluar(() => { const a = document.querySelector(`.action`); return a && !a.hidden ? a.textContent.trim() : ``; });
        }
        if (!texto.startsWith(`Entrar`)) continue;
        if (d.movil) await d.clic(`.action`);
        else await d.tecla(`KeyE`);
        try { await d.hasta(() => Evergrove.api.lv.player().inside, { ms: 6000, que: `estar dentro` }); } catch { continue; }
        // Un paso adentro y mirando al fondo del cuarto
        if (d.movil) await d.palanca(0, -0.6, 500); else await d.mantener([`KeyW`], 500);
        await d.esperar(800);
        dentro = texto.replace(/^Entrar\s*·?\s*/, ``);
        break;
      }
      if (!dentro) { vistos.push(`${s}: no se pudo entrar`); continue; }
      await guardar(d, `${t}-4-interior-${s}`);
      vistos.push(`${s}: ${dentro}`);
      await d.evaluar(() => Evergrove.api.go(`burgueira`));
      await d.esperar(1500);
    }
    return vistos.join(` | `);
  });

  // Cuevas y fondos bajo el agua: se entra, se anda un poco, se mira que la cámara siga dentro
  // y que no estén los botones de volar, bici, lápida ni crear recuerdo.
  for (const [id, nombre] of [[`moura`, `cueva-moura`], [`fontes`, `cueva-fontes`], [`aldea`, `fondo-aldea`], [`bosque`, `fondo-bosque`]])
    await paso(nombre, async () => {
      await d.evaluar(() => Evergrove.api.go(`burgueira`));
      await d.esperar(1500);
      await d.hasta(() => !Evergrove.api.lv.player().inside && !Evergrove.api.lv.player().flying, { ms: 20000, que: `estar en la calle` });
      const ok = await d.evaluar((x) => !!Evergrove.lugares?.go?.(x), id);
      if (!ok) throw new Error(`no se puede entrar en «${id}»`);
      await d.esperar(2500);
      if (d.movil) await d.palanca(0, -0.7, 1500); else await d.mantener([`KeyW`], 1500);
      await d.esperar(800);
      await guardar(d, `${t}-5-${nombre}`);
      const r = await d.evaluar(() => ({
        sala: Evergrove.lugares?.sala,
        botones: [...document.querySelectorAll(`.flight-panel, .lv-crear`)].filter((e) => getComputedStyle(e).display !== `none` && !e.hidden).length,
      }));
      await d.evaluar(() => Evergrove.lugares?.leave?.());
      await d.esperar(1500);
      if (r.botones) throw new Error(`dentro siguen a la vista ${r.botones} botones de volar o crear (sala «${r.sala}»)`);
      return `sala «${r.sala}», sin botones de volar ni crear`;
    });

  // Cielo en Belesar (lejos del centro del mapa, donde antes salía negro): se rueda en bici un rato
  // y se mide qué parte de la franja de arriba de la pantalla sale casi negra.
  await paso(`cielo belesar`, async () => {
    await d.evaluar(() => Evergrove.api.go(`belesar`));
    await d.esperar(2000);
    await d.hasta(() => Evergrove.api.lv.player().space === `earth` && !Evergrove.api.lv.player().inside, { ms: 20000, que: `llegar a Belesar` });
    if (!d.movil) await d.tecla(`KeyX`);
    const t0 = Date.now();
    while (Date.now() - t0 < 20000) {
      if (d.movil) await d.palanca(0, -0.8, 500);
      else await d.mantener([`KeyW`], 500);
    }
    await guardar(d, `${t}-6-cielo-belesar`);
    if (!d.movil) await d.tecla(`KeyX`);
    if (!d.page) return ``;
    const b64 = (await d.page.screenshot({ type: `png` })).toString(`base64`);
    const negro = await d.evaluar(async (src) => {
      const img = new Image();
      img.src = `data:image/png;base64,` + src;
      await img.decode();
      const c = document.createElement(`canvas`);
      ((c.width = img.width), (c.height = Math.round(img.height * 0.3)));
      const g = c.getContext(`2d`);
      g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      let n = 0, k = 0;
      for (let i = 0; i < px.length; i += 28) (k++, px[i] + px[i + 1] + px[i + 2] < 36 && n++);
      return n / k;
    }, b64);
    if (negro >= 0.2) throw new Error(`la franja de arriba sale negra en un ${(negro * 100).toFixed(0)} %`);
    return `franja de arriba negra en un ${(negro * 100).toFixed(0)} %`;
  });

  // Presa de Belesar: dos puntos de vista con la cámara quieta (río abajo y desde la coronación),
  // como tools/capturas-presa.mjs. Se suelta la cámara al acabar.
  await paso(`presa`, async () => {
    const vistas = [
      [`rio-abajo`, 5612, 1212, 2, null, [5560, -255, 1100]],
      [`coronacion`, 5608, 1053, 0, -205.1, [5705, -206, 1040]],
      // desde la coronación, asomándose hacia el embalse y hacia el vacío de aguas abajo
      [`coronacion-embalse`, 5620, 1049, 0, -205, [5560, -212, 960]],
      [`coronacion-vacio`, 5620, 1049, 0, -205, null, `vacio`],
    ];
    await d.evaluar(() => Evergrove.api.go(`embalse`));
    await d.esperar(2000);
    const notas = [];
    for (const [nombre, px, pz, h, y, mira, especial] of vistas) {
      const llego = await d.evaluar(
        (px, pz, h, y, m, especial) => {
          const lv = Evergrove.api.lv;
          let cx = px, cz = px, cy = null, look = m, llego;
          if (especial === `vacio`) {
            // asomado a la baranda de aguas abajo, mirando el paramento y el río al fondo
            const G = __LV_PRESA, n = G.nearest(px, pz), p = G.along(n.a);
            llego = lv.teleport(p.x - p.nx * 1.5, p.z - p.nz * 1.5, 0);
            ((cx = p.x + p.nx * 4.4), (cz = p.z + p.nz * 4.4), (cy = G.TOP + 1.7));
            look = [p.x + p.nx * 45, G.TOP - 75, p.z + p.nz * 45];
          } else ((llego = lv.teleport(px, pz, 0)), (cx = px), (cz = pz));
          lv.scene().onBeforeRender = () => {
            const cam = lv.camera(), g = lv.ground(cx, cz);
            cam.position.set(cx, cy ?? y ?? (Number.isFinite(g) ? g : -200) + h, cz);
            cam.lookAt(...look);
            cam.updateMatrixWorld(!0);
          };
          return llego;
        },
        px, pz, h, y, mira, especial ?? null,
      );
      if (d.page) {
        await d.page.waitForTimeout(8000);
        for (let i = 0; i < 15 && (await d.evaluar(() => Evergrove.api.lv.paisaje?.() ?? 0)) > 0; i++) await d.page.waitForTimeout(2000);
        await d.page.waitForTimeout(2000);
      } else await d.esperar(2000);
      await guardar(d, `${t}-7-presa-${nombre}`);
      notas.push(`${nombre}${llego ? `` : ` (sin teleport)`}`);
    }
    await d.evaluar(() => { Evergrove.api.lv.scene().onBeforeRender = () => {}; return true; });
    const plugin = await d.evaluar(() => Evergrove.plugins.find((p) => p.id === `presa-belesar`)?.started ?? null);
    if (!plugin) throw new Error(`el plugin presa-belesar no ha arrancado (${plugin})`);
    const c = await d.evaluar(() => Evergrove.presaCoronacion ? { q: Evergrove.presaCoronacion.quitados, v: Evergrove.presaCoronacion.murosViejos } : null);
    return notas.join(`, `) + (c ? ` · vegetación quitada de la coronación: ${c.q}, muros viejos ocultos: ${c.v ? `sí` : `no`}` : ``);
  });

  await paso(`musica por zonas`, async () => {
    const zonas = [];
    for (const s of [`burgueira`, `belesar`, `eiras`]) {
      await d.evaluar((x) => Evergrove.api.go(x), s);
      await d.esperar(6000); // el plugin espera 3,5 s (de reloj) antes de cambiar de zona
      await new Promise((r) => setTimeout(r, 4000));
      await d.esperar(300);
      zonas.push(`${s} → ${await d.evaluar(() => globalThis.__zonaMusica ?? `?`)}`);
    }
    return zonas.join(`, `);
  });

  // La página de prueba no tiene red: los avisos de peticiones cortadas no son fallos del juego.
  const errores = d.errores.filter((e) => !/ERR_BLOCKED_BY_CLIENT/.test(e));
  if (errores.length) {
    fallos++;
    console.log(`  ✗ errores en la página (${errores.length}):`);
    for (const e of [...new Set(errores)].slice(0, 12)) console.log(`      ${e}`);
  } else console.log(`  ✓ sin errores en la página`);
  const avisos = [...new Set(d.avisos)].filter((a) => /Evergrove/.test(a)).slice(0, 12);
  if (avisos.length) console.log(`  · avisos del juego:\n      ${avisos.join(`\n      `)}`);
  await d.cerrar();
}
await terminar();
console.log(fallos ? `\n${fallos} cosas que mirar.` : `\nTodo se ha podido ver.`);
process.exit(0);
