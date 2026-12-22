// Pruebas rápidas sin navegador (jsdom + WebGL de mentira).
// Uso: npm i --no-save jsdom && node pruebas/sin-navegador.mjs [escenario...] [--movil|--escritorio]
import { abrir } from "./lib/sin-navegador.mjs";
import { ejecutar } from "./lib/ejecutar.mjs";
process.exit(await ejecutar({ motor: `sin navegador`, abrir }));
