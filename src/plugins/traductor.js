// Plugin: traductor del chat
// ------------------------------------------------------------------------------
// Cada persona lee los mensajes en su idioma. Se usa el traductor que llevan dentro algunos
// navegadores (Translator API: Chrome y Edge de ordenador, y Chrome de Android según el móvil):
// es gratis y el texto no sale del dispositivo para traducirse.
//  * Quien recibe traduce, si su navegador sabe.
//  * Si no sabe (iPhone, Firefox), traduce quien envía, si el suyo sabe: el mensaje viaja con su
//    traducción. Basta con que uno de los dos lo tenga.
//  * Las frases rápidas van traducidas de serie a los idiomas de la app: funcionan siempre.
//  * Si nadie puede, se lee el original. Siempre se puede ver el original.
// La primera vez que hace falta un idioma, el navegador tiene que descargarlo y exige una
// pulsación: por eso aparece el botón «Traducir».
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;
  const IDIOMAS = { es: `Español`, gl: `Galego`, ca: `Català`, eu: `Euskara`, en: `English`, pt: `Português`, fr: `Français`, de: `Deutsch`, it: `Italiano`, hi: `हिन्दी`, bn: `বাংলা`, ur: `اردو`, id: `Bahasa Indonesia`, mr: `मराठी`, te: `తెలుగు`, tr: `Türkçe`, ta: `தமிழ்`, vi: `Tiếng Việt`, tl: `Filipino`, nl: `Nederlands`, no: `Norsk`, sv: `Svenska`, da: `Dansk`, pl: `Polski`, ro: `Română`, uk: `Українська`, ru: `Русский`, ar: `العربية`, zh: `中文`, ja: `日本語`, ko: `한국어` };
  // es, gl, ca, en, pt, fr, de, it
  const ORDEN = [`es`, `gl`, `ca`, `en`, `pt`, `fr`, `de`, `it`];
  const FRASES = [
    [`Hola`, `Ola`, `Hola`, `Hello`, `Olá`, `Bonjour`, `Hallo`, `Ciao`],
    [`Qué bonito`, `Que bonito`, `Que bonic`, `How beautiful`, `Que bonito`, `Que c'est beau`, `Wie schön`, `Che bello`],
    [`Un abrazo`, `Unha aperta`, `Una abraçada`, `A big hug`, `Um abraço`, `Je t'embrasse`, `Eine Umarmung`, `Un abbraccio`],
    [`Te acompaño`, `Acompáñote`, `T'acompanyo`, `I'm here with you`, `Estou contigo`, `Je suis avec toi`, `Ich bin bei dir`, `Ti sono vicino`],
    [`¿Paseamos?`, `Paseamos?`, `Passegem?`, `Shall we walk?`, `Vamos passear?`, `On se promène ?`, `Gehen wir spazieren?`, `Passeggiamo?`],
    [`Buen paseo`, `Bo paseo`, `Bon passeig`, `Enjoy your walk`, `Bom passeio`, `Bonne promenade`, `Schönen Spaziergang`, `Buona passeggiata`],
    [`Gracias`, `Grazas`, `Gràcies`, `Thank you`, `Obrigado`, `Merci`, `Danke`, `Grazie`],
  ];
  const base = (l) => {
    const b = String(l ?? ``).toLowerCase().split(/[-_]/)[0];
    if (b === `fil`) return `tl`;
    return b === `nb` || b === `nn` ? `no` : /^[a-z]{2,3}$/.test(b) ? b : ``;
  };
  const llano = (t) => t.toLowerCase().normalize(`NFD`).replace(/[^\p{L}\p{N} ]/gu, ``).replace(/\s+/g, ` `).trim();
  let mio = base(E.storage.get(`idioma`, ``)) || (E.storage.get(`idioma-app`, null) ?? base(globalThis.navigator?.language)) || `es`;
  let on = E.storage.get(`traducir`, !0) !== !1;
  const T = () => globalThis.Translator,
    D = () => globalThis.LanguageDetector;
  const puede = () => typeof T()?.create === `function`;

  function frase(texto, de, a) {
    const x = E.idiomas?.frase(texto, de, a);
    if (x) return x;
    const k = llano(texto),
      j = ORDEN.indexOf(a);
    if (j < 0) return null;
    const i = ORDEN.indexOf(de);
    const f = FRASES.find((f) => (i >= 0 ? llano(f[i]) === k : f.some((x) => llano(x) === k)));
    return f ? f[j] : null;
  }
  let detector = null;
  async function idiomaDe(texto, dicho, gesto) {
    try {
      if (typeof D()?.create === `function` && [...texto].length >= 14) {
        if (!detector && (gesto || (await D().availability()) === `available`)) detector = await D().create();
        const r = (await detector?.detect(texto))?.[0];
        if (r && r.confidence > 0.7) return base(r.detectedLanguage);
      }
    } catch {
      detector = null;
    }
    return base(dicho);
  }
  const hechos = new Map(); // «de>a» -> promesa del traductor
  // { texto, de } traducido · { falta: true } hay que descargar el idioma (pide una pulsación) · null no hace falta o no se puede
  async function traducir(texto, { de = ``, a = mio, gesto = !1 } = {}) {
    if (!on && !gesto) return null;
    const f = de && de !== a && frase(texto, de, a);
    if (f) return { texto: f, de };
    if (!puede() || !/\p{L}{2}/u.test(texto)) return null;
    const d = await idiomaDe(texto, de, gesto);
    if (!d || d === a) return null;
    const k = d + `>` + a;
    try {
      if (!hechos.has(k)) {
        const par = { sourceLanguage: d, targetLanguage: a },
          v = await T().availability(par);
        if (v === `unavailable`) return null;
        if (v !== `available` && !gesto) return { falta: !0, de: d };
        const p = T().create(par);
        (p.catch(() => hechos.delete(k)), hechos.set(k, p));
      }
      const t = String(await (await hechos.get(k)).translate(texto)).trim();
      return t && llano(t) !== llano(texto) ? { texto: t, de: d } : null;
    } catch {
      hechos.delete(k);
      return null;
    }
  }
  // Traducciones para acompañar un mensaje: solo para idiomas de gente cercana que no puede traducir
  async function paraOtros(texto, idiomas, limite = 1800) {
    const out = {};
    const de = mio;
    await Promise.race([
      Promise.all([...new Set(idiomas)].filter((l) => l && l !== de).slice(0, 3).map(async (l) => {
        const r = await traducir(texto, { de, a: l, gesto: !0 });
        r?.texto && (out[l] = r.texto);
      })),
      new Promise((k) => setTimeout(k, limite)), // si aún se está descargando el idioma, el mensaje no espera
    ]);
    return { ...out };
  }

  E.traductor = { traducir, paraOtros, puede, base, IDIOMAS, idioma: () => mio, poner: (l) => ((mio = base(l)), E.storage.set(`idioma`, mio)), activo: () => on };
  E.use({
    id: `traductor`,
    setup(E, ui = E.ui) {
      if (!ui?.el) return;
      const css = document.createElement(`style`);
      css.textContent = `.lv-tr{display:inline;border:0;background:none;padding:2px 4px;margin-left:4px;font:inherit;font-size:12px;opacity:.75;text-decoration:underline;color:inherit;cursor:pointer;pointer-events:auto;min-height:0;width:auto}`;
      document.head.append(css);
      // Escribe un mensaje en «nodo», traducido si se puede, con su botón. Devuelve lo que se lee.
      E.traductor.escribir = async (nodo, texto, { de = ``, traido = null } = {}, limpiar = (t) => t) => {
        nodo.textContent = texto;
        const boton = (t, fn) => {
          const b = ui.el(`button`, t, `lv-tr`);
          ((b.type = `button`), (b.onclick = (e) => (e.stopPropagation(), fn(b))));
          return b;
        };
        const poner = (t) => {
          let original = !1;
          const pintar = () => {
            nodo.replaceChildren(document.createTextNode(original ? texto : t), boton(original ? `Ver traducción` : `Ver original`, () => ((original = !original), pintar())));
          };
          return (pintar(), t);
        };
        if (!on) return texto;
        let r = await traducir(texto, { de });
        if (r?.texto) return poner(limpiar(r.texto));
        if (traido && de !== mio) return poner(limpiar(traido));
        if (r?.falta)
          nodo.append(
            boton(`Traducir`, async (b) => {
              b.textContent = `Preparando el idioma…`;
              r = await traducir(texto, { de, gesto: !0 });
              r?.texto ? poner(limpiar(r.texto)) : (b.textContent = `No se puede traducir`);
            }),
          );
        return texto;
      };
      E.settings.add(() => {
        const l = ui.el(`label`, `Idioma en el que leo los mensajes`),
          s = ui.el(`select`);
        s.dataset.sinTraducir = `1`;
        const op = IDIOMAS[mio] ? IDIOMAS : { [mio]: mio, ...IDIOMAS };
        for (const [k, v] of Object.entries(op)) s.add(new Option(v, k, !1, k === mio));
        s.onchange = () => ((mio = s.value), E.storage.set(`idioma`, mio), E.bus.emit(`idioma`, { idioma: mio }));
        l.append(s);
        return [
          ui.toggle(`Traducir los mensajes del chat`, on, (v) => {
            ((on = v), E.storage.set(`traducir`, v));
            v && !puede() && ui.notify(`Este navegador no traduce por sí mismo. Verás la traducción cuando el de la otra persona pueda, y siempre en las frases rápidas.`);
          }),
          l,
        ];
      });
    },
  });
})();
