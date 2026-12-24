// Ejecuta los escenarios en móvil y escritorio con el motor que se le dé y resume el resultado.
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { escenarios } from "../escenarios.mjs";

export const TAMANOS = {
  movil: { nombre: `móvil`, ancho: 390, alto: 844, movil: true },
  escritorio: { nombre: `escritorio`, ancho: 1280, alto: 800, movil: false },
};

// EVERGROVE_CALIDAD=low (o medium, high) empieza las pruebas con esa calidad gráfica.
// Alguien que ya ha paseado antes: sin la invitación a la visita guiada, que tiene su propia prueba
const partida = () => ({ "evergrove:visita:hecha": `true`, ...(process.env.EVERGROVE_CALIDAD ? { "evergrove:ajustes": JSON.stringify({ quality: process.env.EVERGROVE_CALIDAD }) } : {}) });

export async function ejecutar({ motor, abrir, args = process.argv.slice(2) }) {
  const raiz = new URL(`../../`, import.meta.url);
  const indice = new URL(`index.html`, raiz);
  if (!existsSync(indice)) throw new Error(`No hay index.html: constrúyelo antes con node tools/build.mjs`);
  const html = readFileSync(indice, `utf8`);
  const tamanos = Object.entries(TAMANOS).filter(([k]) => !args.some((a) => a.startsWith(`--`)) || args.includes(`--${k}`));
  const pedidos = args.filter((a) => !a.startsWith(`--`));
  const lista = escenarios.filter((e) => !pedidos.length || pedidos.some((p) => e.id.startsWith(p)));
  if (!lista.length) throw new Error(`No hay escenarios que se llamen ${pedidos.join(`, `)}. Hay: ${escenarios.map((e) => e.id).join(`, `)}`);
  const resultados = [];
  const dirRes = new URL(`pruebas/resultados/`, raiz);
  mkdirSync(dirRes, { recursive: true });
  console.log(`Evergrove · pruebas ${motor} · ${lista.length} escenarios × ${tamanos.length} tamaños\n`);
  for (const [clave, t] of tamanos) {
    console.log(`— ${t.nombre} (${t.ancho}×${t.alto})`);
    for (const e of lista) {
      const t0 = Date.now();
      let d, ok = false, nota = ``;
      try {
        d = await abrir({ html, ...t, dirResultados: dirRes, almacen: e.calidadPropia ? {} : partida() });
        nota = (await e.run(d)) ?? ``;
        const errores = d.errores.filter((m) => !/sin red en las pruebas|net::ERR_|Failed to load resource/.test(m));
        if (errores.length) throw new Error(`errores en la página:\n      ` + [...new Set(errores)].slice(0, 6).join(`\n      `));
        ok = true;
      } catch (err) {
        nota = String(err?.message ?? err).split(`\n`).slice(0, 4).join(`\n      `);
        try {
          nota += `\n      estado: ` + JSON.stringify(await d?.diagnostico?.());
        } catch {}
      }
      try {
        await d?.captura?.(`${clave}-${e.id}`);
      } catch {}
      await d?.cerrar?.().catch?.(() => {});
      const s = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`  ${ok ? `✓` : `✗`} ${e.nombre} · ${s} s${nota ? `\n      ${nota}` : ``}`);
      resultados.push({ tamano: clave, escenario: e.id, nombre: e.nombre, ok, nota, segundos: +s });
    }
  }
  const fallan = resultados.filter((r) => !r.ok);
  console.log(`\n${resultados.length - fallan.length} de ${resultados.length} bien${fallan.length ? `, fallan: ${fallan.map((r) => `${r.escenario} (${TAMANOS[r.tamano].nombre})`).join(`, `)}` : ``}.`);
  writeFileSync(new URL(`${motor.replace(/\s+/g, `-`)}.json`, dirRes), JSON.stringify({ motor, fecha: new Date().toISOString(), resultados }, null, 2));
  return fallan.length ? 1 : 0;
}
