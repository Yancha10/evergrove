// Plugin: visita guiada
// ------------------------------------------------------------------------------
// La primera vez, una invitación corta: en un minuto se ve qué es Evergrove, un memorial,
// cómo dejarle una flor y dónde crear el de uno. Se puede saltar en cualquier momento y
// repetir desde Ajustes. No sale si se llega por un enlace, si ya se tiene algún recuerdo o
// si ya se había paseado antes.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `visita-guiada`,
    setup(E, ui = E.ui) {
      const api = E.api,
        M = api?.memorials,
        lv = api?.lv;
      if (!M?.verParcela || !E.tarjeta || !E.cementerios || !ui?.settings && !E.settings) return;
      const EJEMPLO = `burg-01`,
        LUGAR = `burgueira`;
      const hecha = () => E.storage.get(`visita:hecha`, !1),
        marcar = () => E.storage.set(`visita:hecha`, !0);
      const nueva = !hecha() && !E.storage.get(`pistas`, null) && !M.mine().length && !(globalThis.location?.hash ?? ``).slice(1);
      let paso = -1;
      const parcela = (f) => M.parcelas(LUGAR).find(f);
      const fin = (f) => () => (marcar(), (paso = -1), E.tarjeta.cerrar(), f?.());
      const PASOS = [
        {
          ir: () => api.go(`cem-` + LUGAR),
          titulo: `Esto es Evergrove`,
          texto: `Un mundo tranquilo para recordar a las mascotas que quisimos. Estás en el cementerio de Burgueira, una aldea de Galicia.`,
        },
        {
          ir: () => M.verParcela(parcela((p) => p.id === EJEMPLO)),
          titulo: `Cada una tiene su rincón`,
          texto: `Este es el de Fento, un ejemplo. En el tuyo puedes poner sus fotos, su historia y hasta su sonido.`,
        },
        {
          ir: () => M.verParcela(parcela((p) => p.id === EJEMPLO)),
          titulo: `Quien pasa puede dejarle algo`,
          texto: `Una flor, una vela, un hueso… Se queda una semana delante de su piedra, y su familia lo ve al volver.`,
          accion: [`Dejarle una flor`, async () => (await E.regalos?.dejar(parcela((p) => p.id === EJEMPLO).quien, `flor`), setTimeout(() => paso === 2 && ver(3), 2200))],
        },
        {
          ir: () => api.go(`lake`),
          titulo: `Lo demás es para pasear`,
          texto: `Anda, vuela, coge la bici, pesca, entra en las casas o sube al tren de estrellas. En «Mapa» están todos los sitios.`,
        },
        {
          ir: () => M.verParcela(parcela((p) => !p.quien)),
          titulo: `Esta parcela está libre`,
          texto: `¿Quieres crear aquí un recuerdo? Con su nombre basta para empezar, y es gratis.`,
        },
      ];
      function ver(i) {
        const s = PASOS[(paso = i)],
          ultimo = i === PASOS.length - 1;
        s.ir();
        const botones = ultimo
          ? [[`Crear su recuerdo`, fin(() => E.crear?.(LUGAR)), `primary`], [`Pasear a mi aire`, fin()]]
          : s.accion
            ? [[s.accion[0], pulsar(s.accion[1]), `primary`], [`Seguir`, () => ver(i + 1)]]
            : [[`Seguir`, () => ver(i + 1), `primary`]];
        E.tarjeta.abrir({ sola: !0, titulo: s.titulo, texto: s.texto, paso: [i, PASOS.length], botones, alCerrar: () => (marcar(), (paso = -1)) });
      }
      // un solo toque: que no se dejen tres flores por pulsar deprisa
      const pulsar = (f) => {
        let ya = !1;
        return () => ya || ((ya = !0), f());
      };
      E.visita = { empezar: () => (ui.close(), ver(0)), ver, pasos: PASOS.length, nueva, get paso() { return paso; } };
      E.settings.add(() => [ui.button(`Ver la visita guiada`, () => E.visita.empezar(), `leaf`, `line`)]);

      if (!nueva) return;
      let t = 0;
      const off = E.bus.on(`frame`, ({ dt = 0.016 }) => {
        t += dt;
        if (t < 2.5 || document.querySelector(`dialog[open]`) || !(document.getElementById(`loader`)?.classList.contains(`done`) ?? !0)) return;
        off();
        if (hecha()) return;
        E.tarjeta.abrir({
          titulo: `¿Te lo enseño en un minuto?`,
          texto: `Un paseo corto para ver qué es Evergrove y cómo crear el recuerdo de tu mascota.`,
          botones: [[`Sí, vamos`, () => ver(0), `primary`], [`Ahora no`, marcar]],
          alCerrar: marcar,
        });
      });
    },
  });
})();
