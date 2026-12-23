// Capturas de la presa de Belesar en un navegador de verdad (Chromium con Playwright).
// Uso: npm i --no-save esbuild playwright && npx playwright install chromium
//      node tools/build.mjs && node tools/capturas-presa.mjs [carpeta]
// Deja la cámara quieta en unos cuantos puntos de vista (río abajo, coronación, ladera,
// embalse, desde el aire), en escritorio y en móvil, y guarda un PNG de cada uno sin la interfaz.
// Con luz de día, cielo despejado y verano (reloj de la página fijado), para comparar.
// No toca el juego: solo mueve al paseante con lv.teleport y fija la cámara mientras dura la foto.
import { mkdirSync } from "node:fs";
import { abrir, terminar } from "../pruebas/lib/navegador.mjs";

const dir = new URL((process.argv[2] ?? `capturas-presa`).replace(/\/?$/, `/`), `file://${process.cwd()}/`);
mkdirSync(dir, { recursive: true });

// Cada vista: dónde se pone el paseante (x, z), la cámara a una altura h sobre el suelo de ese
// punto (o a una altura fija y) y hacia dónde mira. La cámara va junto al paseante para que el
// juego tenga cargado el suelo y el cielo alrededor. El embalse está a y = -210 y el río a -326.
export const VISTAS = [
  { nombre: `rio-abajo`, x: 5612, z: 1212, h: 2, mira: [5560, -255, 1100] },
  { nombre: `rio-lejos`, x: 5742, z: 1335, h: 3, mira: [5570, -250, 1100] },
  { nombre: `coronacion`, x: 5608, z: 1053, y: -205.1, mira: [5705, -206, 1040] },
  { nombre: `ladera`, x: 5480, z: 1318, h: 2.5, mira: [5650, -245, 1085] },
  { nombre: `aliviadero`, x: 5715, z: 1190, h: 3, mira: [5668, -245, 1075] },
  { nombre: `embalse`, x: 5745, z: 985, h: 3, mira: [5560, -222, 1110] },
  { nombre: `aire`, x: 5560, z: 1240, h: 60, mira: [5600, -262, 1110] },
  // control: en Burgueira, para ver si el cielo sale bien con WebGL por software
  { nombre: `control-burgueira`, x: 0, z: 11, h: 2, mira: [60, 25, -80] },
];

// en móvil, solo unas pocas (Chromium por software va lento)
const MOVIL = [`rio-abajo`, `coronacion`, `ladera`];
const TAMANOS = [
  [`escritorio`, 1280, 800, false],
  [`movil`, 390, 844, true],
];
const solo = process.env.VISTAS?.split(`,`);
for (const [tam, ancho, alto, movil] of TAMANOS) {
  const d = await abrir({ ancho, alto, movil, hash: `#ir=embalse`, almacen: { "evergrove:ajustes": JSON.stringify({ quality: process.env.EVERGROVE_CALIDAD || `medium` }) } });
  // Un día de junio a primera hora de la tarde, con cielo despejado (el tiempo del juego sale de la
  // fecha): se fija el reloj de la página y se recarga.
  // (solo Date: los fotogramas siguen corriendo con normalidad)
  await d.page.addInitScript(() => {
    const D0 = Date,
      base = D0.UTC(2026, 5, 18, 12, 0, 0),
      t0 = D0.now(),
      now = () => base + (D0.now() - t0);
    class F extends D0 {
      constructor(...a) {
        a.length ? super(...a) : super(now());
      }
      static now() {
        return now();
      }
    }
    globalThis.Date = F;
  });
  await d.recargar();
  await d.page.waitForTimeout(6000);
  await d.page.addStyleTag({ content: `*{visibility:hidden!important;transition:none!important}.lv-foto{visibility:visible!important}` });
  await d.evaluar(() => Evergrove.api.lv.renderer().domElement.classList.add(`lv-foto`));
  for (const { nombre, x: px, z: pz, h, y, mira } of VISTAS) {
    if ((solo && !solo.includes(nombre)) || (movil && !MOVIL.includes(nombre))) continue;
    const ok = await d.evaluar(
      (px, pz, h, y, m) => {
        const E = Evergrove, lv = E.api.lv;
        const llego = lv.teleport(px, pz, 0);
        // la cámara se fija justo antes de dibujar (después de que el juego la mueva)
        const sc = lv.scene();
        sc.onBeforeRender = () => {
          const cam = lv.camera(),
            g = lv.ground(px, pz);
          cam.position.set(px, y ?? (Number.isFinite(g) ? g : -200) + h, pz);
          cam.lookAt(...m);
          cam.updateMatrixWorld(!0);
        };
        return llego;
      },
      px, pz, h ?? 2, y ?? null, mira,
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
