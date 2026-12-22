// Tope de recuerdos por persona. Es un mundo gratis y para todos: nadie debería poder llenarlo.
// ------------------------------------------------------------------------------
// Aquí solo se avisa con buenas palabras antes de empezar; quien manda es el servidor
// (supabase/migrations/20261222120000_evergrove_topes.sql), que lo comprueba siempre.
//   "recuerdos": { "maximo": 12, "porDia": 5 } en evergrove.config.json (igual que en la
//   tabla eg_mem_limits).
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove,
    R = E?.recuerdos;
  if (!R) return;
  const c = E.config.recuerdos ?? {},
    MAX = +(c.maximo ?? 12),
    DIA = +(c.porDia ?? 5);
  const hoy = () => new Date().toISOString().slice(0, 10);
  const leer = () => {
    const d = E.storage.get(`cupo`, null);
    return d?.dia === hoy() ? d : { dia: hoy(), n: 0 };
  };
  // Texto si no se puede crear otro ahora; si se puede, nada.
  R.cupo = () => {
    const mios = (E.api?.memorials?.mine?.() ?? []).filter((m) => (m.role ?? `owner`) === `owner`).length;
    if (mios >= MAX) return `Cada persona puede cuidar hasta ${MAX} recuerdos, para que haya sitio para todos.`;
    if (leer().n >= DIA) return `Hoy ya has creado ${DIA} recuerdos. Mañana podrás añadir más.`;
    return ``;
  };
  R.topes = {
    tope_dia: `Hoy ya has creado ${DIA} recuerdos. Este se queda en tu dispositivo y mañana podrá guardarse en la nube.`,
    tope_total: `Has llegado a ${MAX} recuerdos en la nube. Este se queda solo en tu dispositivo.`,
    tope_red: `Desde tu conexión se han creado muchos recuerdos hoy. Este se queda en tu dispositivo y mañana podrá guardarse.`,
    tope_global: `Hoy se han creado muchísimos recuerdos en Evergrove. Este se queda en tu dispositivo y mañana podrá guardarse.`,
    tope_pausado: `Ahora mismo no se guardan recuerdos nuevos en la nube. Este se queda en tu dispositivo.`,
  };
  E.bus.on(`recuerdo:creado`, () => {
    const d = leer();
    (d.n++, E.storage.set(`cupo`, d));
  });
})();
