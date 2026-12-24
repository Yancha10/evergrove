// Plugin: sus fechas
// ------------------------------------------------------------------------------
// En su cumpleaños (el día que llegó) y en el aniversario del día que se fue, su
// recuerdo florece: un corro de flores de luz, pétalos que caen y una luz cálida, solo
// ese día. Al entrar al paseo ese día aparece un aviso breve y amable, una sola vez.
// En la ficha se pueden añadir sus fechas al calendario del móvil (un archivo .ics que
// se repite cada año). No hay notificaciones insistentes ni cuentas atrás.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `fechas-especiales`,
    setup(E, ui = E.ui) {
      const R = E.recuerdos,
        api = E.api,
        T = E.three?.();
      if (!R || !ui?.button || !T) return;
      const md = (iso) => (/^\d{4}-(\d{2})-(\d{2})/.exec(iso ?? ``) ?? []).slice(1).map(Number);
      const hoyEs = (iso) => {
        const [m, d] = md(iso),
          h = R.hoy();
        return m === h.m && d === h.d;
      };
      const motivo = (m) => (hoyEs(m.born) ? `cumple` : hoyEs(m.died) ? `aniversario` : null);
      const flores = new Map(); // id -> group
      function florecer(id, x, z, y, yaw = 0) {
        if (flores.has(id)) return;
        const g = new T.Group();
        const cols = [0xffd27a, 0xf6b8c8, 0xc9a6ff, 0xfff2c4];
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2,
            r = 1.6 + (i % 2) * 0.25;
          const f = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), new T.MeshBasicMaterial({ color: cols[i % 4] }));
          (f.position.set(Math.cos(a) * r, 0.25 + (i % 3) * 0.05, Math.sin(a) * r), g.add(f));
        }
        // y un corro de velas encendidas
        const cera = new T.MeshLambertMaterial({ color: 0xfbf0d4 }),
          fuego = new T.MeshBasicMaterial({ color: 0xffce4b }),
          cil = new T.CylinderGeometry(0.05, 0.055, 0.2, 9),
          lla = new T.SphereGeometry(0.045, 7, 6),
          velas = new T.InstancedMesh(cil, cera, 9),
          llamas = new T.InstancedMesh(lla, fuego, 9),
          mat = new T.Matrix4();
        for (let i = 0; i < 9; i++) {
          // en semicírculo por delante, dentro de la parcela
          const a = yaw + ((i - 4) / 4) * 1.15,
            r = 1.18;
          velas.setMatrixAt(i, mat.makeTranslation(Math.sin(a) * r, 0.24, Math.cos(a) * r));
          llamas.setMatrixAt(i, mat.makeTranslation(Math.sin(a) * r, 0.4, Math.cos(a) * r));
        }
        g.add(velas, llamas);
        const light = new T.PointLight(0xffd9a0, 3, 6);
        (light.position.set(0, 1.6, 0), g.add(light));
        const n = 60,
          pos = new Float32Array(n * 3),
          seed = Array.from({ length: n }, () => [Math.random() * 3 - 1.5, Math.random() * 3, Math.random() * 3 - 1.5, Math.random() * 6]);
        const pts = new T.Points(new T.BufferGeometry().setAttribute(`position`, new T.BufferAttribute(pos, 3)), new T.PointsMaterial({ color: 0xf6b8c8, size: 0.08, transparent: !0, opacity: 0.9, depthWrite: !1 }));
        pts.frustumCulled = !1;
        pts.onBeforeRender = () => {
          const t = performance.now() / 1e3;
          seed.forEach(([sx, sy, sz, p], i) => pos.set([sx + Math.sin(t + p) * 0.3, 3 - ((t * 0.3 + sy) % 3), sz + Math.cos(t * 0.8 + p) * 0.3], i * 3));
          pts.geometry.attributes.position.needsUpdate = !0;
        };
        (g.add(pts), g.position.set(x, y, z), E.world.add(g), flores.set(id, g));
      }
      let avisado = [].concat(E.storage.get(`fechas:avisado`, []) || []), // antes era uno solo: con dos mascotas el mismo día se repetía sin parar
        acc = 9;
      E.bus.on(`frame`, ({ dt }) => {
        acc += dt ?? 0.016;
        if (acc < 10) return;
        acc = 0;
        const hoy = Object.values(R.hoy()).join(`-`);
        for (const s of api.memorials.spots?.() ?? []) {
          const m = api.memorials.get(s.id);
          const why = m && motivo(m);
          if (why) florecer(s.id, s.x, s.z, api.lv.ground?.(s.x, s.z) ?? 0, s.yaw);
          else if (flores.has(s.id)) (E.world.remove(flores.get(s.id)), flores.delete(s.id));
          if (why && !m.ajeno && !avisado.includes(hoy + s.id)) {
            ((avisado = [...avisado.filter((e) => e.startsWith(hoy)), hoy + s.id]), E.storage.set(`fechas:avisado`, avisado));
            const years = R.hoy().y - +(why === `cumple` ? m.born : m.died).slice(0, 4);
            const texto =
              why === `cumple`
                ? `Hoy es el día de ${m.name}. Su rincón ha florecido.`
                : `Hoy hace ${years === 1 ? `un año` : years + ` años`} que ${m.name} se fue. Su rincón está lleno de velas por si quieres pasar.`;
            E.tarjeta ? E.tarjeta.abrir({ titulo: m.name, texto, botones: [[`Ir a verle`, () => E.regalos?.visitar(m.id), `primary`], [`Hoy no`]] }) : ui.notify(texto);
          }
        }
      });
      // Archivo de calendario con sus fechas, cada año.
      function ics(m) {
        const ev = [];
        const pad = (n) => String(n).padStart(2, `0`);
        for (const [iso, title] of [
          [m.born, `El día de ${m.name}`],
          [m.died, `Recordando a ${m.name}`],
        ]) {
          const [mm, dd] = md(iso);
          if (!mm) continue;
          const y = R.hoy().y;
          ev.push(
            `BEGIN:VEVENT`,
            `UID:${m.id}-${mm}${dd}@evergrove`,
            `DTSTAMP:${y}0101T000000Z`,
            `DTSTART;VALUE=DATE:${y}${pad(mm)}${pad(dd)}`,
            `RRULE:FREQ=YEARLY`,
            `SUMMARY:${title.replace(/[,;\\]/g, ` `)}`,
            `DESCRIPTION:Su rincón en Evergrove: ${R.link(m)}`,
            // un aviso a las nueve de ese día, con el enlace para volver
            `BEGIN:VALARM`,
            `ACTION:DISPLAY`,
            `TRIGGER:PT9H`,
            `DESCRIPTION:${title.replace(/[,;\\]/g, ` `)}`,
            `END:VALARM`,
            `END:VEVENT`,
          );
        }
        if (!ev.length) return null;
        return [`BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID:-//Evergrove//ES`, ...ev, `END:VCALENDAR`].join(`\r\n`);
      }
      E.bus.on(`card`, ({ memorial: m, mine, content }) => {
        const why = motivo(m);
        if (!mine && !why) return;
        const box = ui.el(`section`, ``, `lv-rc`);
        box.append(ui.el(`h3`, `Sus fechas`));
        why && box.append(ui.el(`p`, why === `cumple` ? `Hoy es su día. Su rincón ha florecido.` : `Hoy se cumple un año más desde que se fue.`));
        if (mine) {
          const cal = ics(m);
          cal
            ? box.append(
                ui.button(`Añadir sus fechas a mi calendario`, () => (R.download(`${m.name} · Evergrove.ics`, `data:text/calendar;charset=utf-8,` + encodeURIComponent(cal)), ui.notify(`Abre el archivo para añadirlo a tu calendario. Te avisará cada año, a las nueve de la mañana.`)), `sun`, `line`),
                ui.el(`p`, `En esos días su rincón florece solo.`, `muted`),
              )
            : box.append(ui.el(`p`, `Pon en el taller («Textos») el día que llegó y el día que se fue: en esas fechas su rincón florecerá.`, `muted`));
        }
        content.append(box);
      });
    },
  });
})();
