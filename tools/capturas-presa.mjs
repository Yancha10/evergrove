// Capturas de la presa de Belesar en un navegador de verdad (Chromium con Playwright).
// Uso: npm i --no-save esbuild playwright && npx playwright install chromium
//      node tools/build.mjs && node tools/capturas-presa.mjs [carpeta]
// Deja la cámara quieta en unos cuantos puntos de vista (río abajo, coronación, ladera,
// embalse, desde el aire), en escritorio y en móvil, y guarda un PNG de cada uno sin la interfaz.
// No toca el juego: solo mueve al paseante con lv.teleport y fija la cámara mientras dura la foto.
import { mkdirSync } from "node:fs";
import { abrir, terminar } from "../pruebas/lib/navegador.mjs";

const dir = new URL((process.argv[2] ?? `capturas-presa`).replace(/\/?$/, `/`), `file://${process.cwd()}/`);
mkdirSync(dir, { recursive: true });

// [nombre, paseante x, z, cámara x, y, z, mira x, y, z]  (y en metros del mundo; el embalse está a -210)
export const VISTAS = [
  [`rio-abajo`, 5660, 1300, 5664, -318, 1322, 5585, -262, 1118],
  [`coronacion`, 5600, 1103, 5596, -204.9, 1108, 5700, -212, 1040],
  [`ladera`, 5470, 1300, 5476, -190, 1302, 5660, -250, 1085],
  [`aliviadero`, 5800, 1200, 5810, -225, 1215, 5690, -245, 1080],
  [`embalse`, 5600, 1103, 5390, -203, 930, 5590, -228, 1110],
  [`aire`, 5660, 1300, 5800, -40, 1600, 5590, -260, 1110],
];

// en móvil, solo unas pocas (Chromium por software va lento)
const MOVIL = [`rio-abajo`, `coronacion`, `aire`];
const TAMANOS = [
  [`escritorio`, 1280, 800, false],
  [`movil`, 390, 844, true],
];
const solo = process.env.VISTAS?.split(`,`);
for (const [tam, ancho, alto, movil] of TAMANOS) {
  const d = await abrir({ ancho, alto, movil, hash: `#ir=embalse`, almacen: { "evergrove:ajustes": JSON.stringify({ quality: process.env.EVERGROVE_CALIDAD || `medium` }) } });
  await d.page.waitForTimeout(6000);
  await d.page.addStyleTag({ content: `*{visibility:hidden!important;transition:none!important}.lv-foto{visibility:visible!important}` });
  await d.evaluar(() => Evergrove.api.lv.renderer().domElement.classList.add(`lv-foto`));
  for (const [nombre, px, pz, cx, cy, cz, mx, my, mz] of VISTAS) {
    if ((solo && !solo.includes(nombre)) || (movil && !MOVIL.includes(nombre))) continue;
    const ok = await d.evaluar(
      (px, pz, c, m) => {
        const E = Evergrove, lv = E.api.lv;
        const llego = lv.teleport(px, pz, 0);
        // la cámara se fija justo antes de dibujar (después de que el juego la mueva)
        const sc = lv.scene();
        sc.onBeforeRender = () => {
          const cam = lv.camera();
          cam.position.set(...c);
          cam.lookAt(...m);
          cam.far = Math.max(cam.far, 4000);
          cam.updateProjectionMatrix();
          cam.updateMatrixWorld(!0);
        };
        return llego;
      },
      px, pz, [cx, cy, cz], [mx, my, mz],
    );
    // que se construya el suelo y los plugins de la zona (tiempo real: con WebGL por software
    // el juego va a pocos fotogramas por segundo)
    await d.page.waitForTimeout(8000);
    for (let i = 0; i < 15 && (await d.evaluar(() => Evergrove.api.lv.paisaje())) > 0; i++) await d.page.waitForTimeout(2000);
    await d.page.waitForTimeout(3000);
    await d.page.screenshot({ path: new URL(`${tam}-${nombre}.png`, dir).pathname });
    console.log(`${tam}-${nombre}${ok ? `` : ` (sin teleport)`}`, JSON.stringify(await d.evaluar(() => Evergrove.api.lv.player())));
  }
  if (d.errores.length) console.log(`errores:`, [...new Set(d.errores)].slice(0, 8).join(`\n  `));
  await d.cerrar();
}
await terminar();
