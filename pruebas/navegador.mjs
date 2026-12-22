// Pruebas en un navegador de verdad (Chromium + Playwright), en tamaño móvil y escritorio.
// Uso: npm i --no-save playwright && npx playwright install chromium
//      node pruebas/navegador.mjs [escenario...] [--movil|--escritorio]
// Con EVERGROVE_VER=1 se abre la ventana para ver lo que hace. Capturas en pruebas/resultados/.
import { abrir, terminar } from "./lib/navegador.mjs";
import { ejecutar } from "./lib/ejecutar.mjs";
const codigo = await ejecutar({ motor: `navegador`, abrir });
await terminar();
process.exit(codigo);
