// Plugin: música por zonas
// ------------------------------------------------------------------------------
// Cada sitio con su propia música: 15 piezas originales por zona, compuestas por código
// al vuelo con el mismo compositor del juego (lvSong: intro, A, B, A' y final, acordes
// enlazados, melodía con motivo y respuesta, contracanto, arpegio y bajo). No hay archivos
// de audio: cada zona solo da sus títulos, sus escalas, su tempo y sus instrumentos.
//
// Antes, los once planetas tocaban las piezas de otra zona (Mercurio, Ceres y Plutón las
// del Jardín de la Luna; Venus, Marte, Júpiter, Saturno y Brío las de Ámbar; Urano y
// Neptuno las de Nácar; Ocaso las de Vega), y Belesar, la Ribeira Sacra, As Eiras, el río
// y la Estación Espacial, las de Burgueira. Ahora cada uno tiene las suyas:
//   · planetas: Mercurio, Venus, Marte, Júpiter, Saturno, Urano, Neptuno, Ceres, Plutón,
//     Brío y Ocaso (se sustituye la copia que tenían; las zonas de origen no se tocan);
//   · en la Tierra: Belesar (encoro, presa y puente), Ribeira Sacra (socalcos), As Eiras
//     (y su praia), Río Miño (Camiño do Miño y Baixo Miño), Estación Espacial y Fondo del
//     Miño (bajo el agua, con el plugin fondo-rio).
// Para que las 15 de una zona no se parezcan, cada zona combina cinco escalas con tres
// instrumentos de melodía: ninguna pieza repite la pareja escala e instrumento.
// Todo suave: tempos tranquilos, sin percusión o con un sonajero muy bajito, y de noche
// la melodía pasa a instrumentos más dulces.
//
// Necesita dos ganchos del juego: lv.music() (las tablas del compositor) y
// Evergrove._musicZone(zona, sitio), que el juego consulta en cada fotograma para saber qué
// zona de música toca. Al pasar de un sitio a otro de la Tierra se espera unos segundos
// antes de cambiar de pieza, para no saltar de canción al pisar una linde.
// Apagarlo: "plugins": { "musica-zonas": false } en evergrove.config.json.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;

  // Escalas (semitonos desde la tónica)
  const JONIO = [0, 2, 4, 5, 7, 9, 11],
    EOLIO = [0, 2, 3, 5, 7, 8, 10],
    DORIO = [0, 2, 3, 5, 7, 9, 10],
    MIXO = [0, 2, 4, 5, 7, 9, 10],
    LIDIO = [0, 2, 4, 6, 7, 9, 11],
    PENTA = [0, 2, 4, 7, 9],
    PENTA_m = [0, 3, 5, 7, 10];

  // Cada zona: nombre, títulos (palabra 1 + palabra 2 de la misma posición), cinco escalas,
  // tempo, compases, tónica (MIDI), densidad, bordón; y su estilo: melodía (tres), colchón,
  // arpegio, bajo, contracanto, percusión (0 nada, 1 sonajero), sala, nave, séptimas.
  // De noche, la melodía pasa a «noche».
  const Z = {
    mercury: {
      name: `Mercurio`,
      a: [`Mañana`, `Cráter`, `Cristal`, `Polvo`, `Horizonte`, `Sombra`, `Silencio`, `Órbita`, `Hielo`, `Ceniza`, `Sol`, `Piedra`, `Luz`, `Camino`, `Brillo`],
      b: [`de plata`, `sin nombre`, `de mediodía`, `gris`, `cercano`, `larga`, `de roca`, `breve`, `escondido`, `tibia`, `enorme`, `quieta`, `blanca`, `del borde`, `lejano`],
      modes: [MIXO, JONIO, DORIO, PENTA, LIDIO],
      tempo: [56, 70], metres: [4, 3], root: [60, 66], density: 0.45, drone: !1,
      style: { lead: [`piano`, `celesta`, `glass`], pad: [`choir`, `pad`, `strings`, `glass`, `pad`], arp: [`celesta`, `musicbox`], bass: `pad`, counter: `glass`, perc: 0, hall: 0.62, room: 0.08, sev: 0.55 },
      night: [`glass`, `piano`],
    },
    venus: {
      name: `Venus`,
      a: [`Lucero`, `Nube`, `Miel`, `Bruma`, `Perla`, `Velo`, `Tarde`, `Ámbar`, `Seda`, `Calor`, `Alba`, `Lluvia`, `Oro`, `Siesta`, `Rumor`],
      b: [`del alba`, `dorada`, `lenta`, `tibia`, `de nube`, `amarillo`, `sin fin`, `suave`, `caliente`, `de abrazo`, `al revés`, `que no llega`, `viejo`, `en las nubes`, `de viento`],
      modes: [LIDIO, DORIO, PENTA, JONIO, MIXO],
      tempo: [52, 66], metres: [3, 4], root: [55, 61], density: 0.5, drone: !1,
      style: { lead: [`flute`, `epiano`, `harp`], pad: [`choir`, `pad`, `strings`, `epiano`, `pad`], arp: [`harp`, `epiano`], bass: `cello`, counter: `clarinet`, perc: 0, hall: 0.5, room: 0.18, sev: 0.6 },
      night: [`epiano`, `harp`],
    },
    mars: {
      name: `Marte`,
      a: [`Duna`, `Cañón`, `Óxido`, `Polvo`, `Olimpo`, `Fobos`, `Rover`, `Atardecer`, `Roca`, `Remolino`, `Valle`, `Arena`, `Huella`, `Deimos`, `Llanura`],
      b: [`roja`, `profundo`, `dormido`, `que baila`, `lejano`, `al pasar`, `paciente`, `azul`, `antigua`, `pequeño`, `seco`, `fina`, `primera`, `en calma`, `de hierro`],
      modes: [MIXO, PENTA_m, DORIO, PENTA, EOLIO],
      tempo: [62, 78], metres: [4, 3], root: [52, 58], density: 0.5, drone: !1,
      style: { lead: [`ney`, `guitar`, `oud`], pad: [`pad`, `choir`, `strings`, `pad`, `strings`], arp: [`guitar`, `oud`], bass: `cello`, counter: `ney`, perc: 1, hall: 0.4, room: 0.25, sev: 0.3 },
      night: [`ney`, `guitar`],
    },
    jupiter: {
      name: `Júpiter`,
      a: [`Gigante`, `Tormenta`, `Banda`, `Mancha`, `Europa`, `Ío`, `Ganimedes`, `Calisto`, `Remolino`, `Corona`, `Trueno`, `Nubes`, `Aurora`, `Gravedad`, `Noventa`],
      b: [`amable`, `lejana`, `de crema`, `roja`, `helada`, `encendida`, `grande`, `oscura`, `de canela`, `de luz`, `sin ruido`, `en capas`, `polar`, `tranquila`, `lunas`],
      modes: [JONIO, MIXO, LIDIO, EOLIO, DORIO],
      tempo: [50, 62], metres: [4, 3], root: [50, 56], density: 0.45, drone: !1,
      style: { lead: [`piano`, `strings`, `clarinet`], pad: [`choir`, `strings`, `choir`, `pad`, `strings`], arp: [`harp`, `piano`], bass: `cello`, counter: `choir`, perc: 0, hall: 0.72, room: 0.08, sev: 0.4 },
      night: [`piano`, `clarinet`],
    },
    saturn: {
      name: `Saturno`,
      a: [`Anillo`, `Titán`, `Hielo`, `Hexágono`, `Encélado`, `Polvo`, `Crema`, `Lago`, `División`, `Mimas`, `Lluvia`, `Vals`, `Disco`, `Brillo`, `Bañera`],
      b: [`fino`, `de niebla`, `y roca`, `del norte`, `blanco`, `brillante`, `lenta`, `de metano`, `de Cassini`, `pequeño`, `de diamantes`, `de los anillos`, `de papel`, `de luna`, `grande`],
      modes: [MIXO, EOLIO, JONIO, LIDIO, PENTA],
      tempo: [60, 76], metres: [3, 4], root: [57, 63], density: 0.6, drone: !1,
      style: { lead: [`marimba`, `harp`, `celesta`], pad: [`glass`, `strings`, `pad`, `choir`, `pad`], arp: [`celesta`, `marimba`], bass: `marimba`, counter: `flute`, perc: 0, hall: 0.55, room: 0.15, sev: 0.45 },
      night: [`harp`, `celesta`],
    },
    uranus: {
      name: `Urano`,
      a: [`Rodando`, `Cristal`, `Polo`, `Metano`, `Inclinado`, `Miranda`, `Titania`, `Invierno`, `Verano`, `Aguamarina`, `Anillos`, `Giro`, `Viento`, `Noche`, `Espejo`],
      b: [`despacio`, `verde`, `dormido`, `azul`, `hacia el sol`, `escarpada`, `callada`, `largo`, `tumbado`, `clara`, `oscuros`, `de lado`, `frío`, `larguísima`, `de hielo`],
      modes: [PENTA, EOLIO, DORIO, LIDIO, JONIO],
      tempo: [54, 68], metres: [4, 3], root: [61, 67], density: 0.45, drone: !1,
      style: { lead: [`celesta`, `flute`, `glass`], pad: [`glass`, `choir`, `strings`, `choir`, `pad`], arp: [`musicbox`, `glass`], bass: `pad`, counter: `strings`, perc: 0, hall: 0.66, room: 0.08, sev: 0.5 },
      night: [`glass`, `celesta`],
    },
    neptune: {
      name: `Neptuno`,
      a: [`Océano`, `Viento`, `Tritón`, `Azul`, `Mancha`, `Lejos`, `Cálculo`, `Tormenta`, `Géiser`, `Corriente`, `Abismo`, `Nube`, `Frontera`, `Marea`, `Último`],
      b: [`sin orilla`, `veloz`, `al revés`, `profundo`, `oscura`, `de casa`, `exacto`, `de zafiro`, `helado`, `de fondo`, `tranquilo`, `de plata`, `del sistema`, `quieta`, `planeta`],
      modes: [PENTA_m, DORIO, EOLIO, JONIO, LIDIO],
      tempo: [50, 64], metres: [3, 4], root: [53, 59], density: 0.45, drone: !1,
      style: { lead: [`piano`, `glass`, `flute`], pad: [`glass`, `choir`, `strings`, `pad`, `choir`], arp: [`harp`, `glass`], bass: `cello`, counter: `strings`, perc: 0, hall: 0.75, room: 0.06, sev: 0.55 },
      night: [`piano`, `glass`],
    },
    ceres: {
      name: `Ceres`,
      a: [`Sal`, `Occator`, `Cinturón`, `Grano`, `Primera`, `Mancha`, `Pequeña`, `Roca`, `Ahuna`, `Asteroide`, `Diosa`, `Escarcha`, `Polvo`, `Paso`, `Luz`],
      b: [`brillante`, `dormido`, `de piedras`, `de luz`, `vista`, `blanca`, `reina`, `redonda`, `solitario`, `amigo`, `de la cosecha`, `temprana`, `de cometa`, `corto`, `pálida`],
      modes: [JONIO, MIXO, DORIO, PENTA, LIDIO],
      tempo: [64, 80], metres: [4, 3], root: [62, 68], density: 0.55, drone: !1,
      style: { lead: [`musicbox`, `harp`, `kalimba`], pad: [`epiano`, `pad`, `glass`, `pad`, `strings`], arp: [`kalimba`, `celesta`], bass: `pad`, counter: `flute`, perc: 0, hall: 0.48, room: 0.2, sev: 0.4 },
      night: [`musicbox`, `harp`],
    },
    pluto: {
      name: `Plutón`,
      a: [`Corazón`, `Caronte`, `Nitrógeno`, `Montañas`, `Lejanía`, `Invierno`, `Sputnik`, `Sol`, `Pequeño`, `Nieve`, `Crepúsculo`, `Paciencia`, `Órbita`, `Hielo`, `Viaje`],
      b: [`helado`, `cerca`, `blando`, `de agua`, `amable`, `eterno`, `en calma`, `pequeñito`, `y valiente`, `rosada`, `azul`, `de siglos`, `larga`, `que fluye`, `de nueve años`],
      modes: [PENTA, EOLIO, DORIO, JONIO, LIDIO],
      tempo: [46, 58], metres: [4, 3], root: [56, 62], density: 0.4, drone: !1,
      style: { lead: [`celesta`, `piano`, `clarinet`], pad: [`choir`, `pad`, `strings`, `glass`, `strings`], arp: [`harp`, `celesta`], bass: `cello`, counter: `strings`, perc: 0, hall: 0.7, room: 0.1, sev: 0.5 },
      night: [`piano`, `celesta`],
    },
    brio: {
      name: `Brío`,
      a: [`Salida`, `Slalom`, `Aro`, `Rampa`, `Túnel`, `Podio`, `Cuenco`, `Carrera`, `Salto`, `Vuelta`, `Ladrido`, `Premio`, `Zancada`, `Pelota`, `Meta`],
      b: [`tranquila`, `alegre`, `dorado`, `suave`, `de colores`, `compartido`, `de agua`, `corta`, `feliz`, `de honor`, `de ánimo`, `pequeño`, `ligera`, `perdida`, `juntos`],
      modes: [PENTA, JONIO, LIDIO, DORIO, MIXO],
      tempo: [84, 100], metres: [4, 4, 3], root: [57, 64], density: 0.65, drone: !1,
      style: { lead: [`guitar`, `marimba`, `flute`], pad: [`strings`, `pad`, `strings`, `pad`, `epiano`], arp: [`guitar`, `kalimba`], bass: `guitar`, counter: `clarinet`, perc: 1, hall: 0.25, room: 0.32, sev: 0.25 },
      night: [`guitar`, `flute`],
    },
    ocaso: {
      name: `Ocaso`,
      a: [`Farolillo`, `Columpio`, `Lavanda`, `Catalejo`, `Pozo`, `Banco`, `Sol`, `Árbol`, `Atardecer`, `Sombra`, `Rumor`, `Hora`, `Último`, `Brasa`, `Despedida`],
      b: [`encendido`, `lento`, `en flor`, `curioso`, `de deseos`, `de madera`, `que no se va`, `de luces`, `eterno`, `alargada`, `de hojas`, `dorada`, `rayo`, `del cielo`, `dulce`],
      modes: [PENTA, LIDIO, MIXO, JONIO, DORIO],
      tempo: [56, 70], metres: [4, 3], root: [55, 62], density: 0.5, drone: !1,
      style: { lead: [`harp`, `guitar`, `epiano`], pad: [`pad`, `choir`, `pad`, `strings`, `epiano`], arp: [`harp`, `guitar`], bass: `cello`, counter: `clarinet`, perc: 0, hall: 0.42, room: 0.25, sev: 0.55 },
      night: [`harp`, `epiano`],
    },
    // --- En la Tierra ---------------------------------------------------------
    belesar: {
      name: `Belesar`,
      a: [`Encoro`, `Presa`, `Puente`, `Catamarán`, `Orilla`, `Adega`, `Muelle`, `Reflejo`, `Barca`, `Niebla`, `Miradoiro`, `Garza`, `Remo`, `Bruma`, `Agua`],
      b: [`en calma`, `dormida`, `de piedra`, `de la tarde`, `de enfrente`, `fresca`, `de madera`, `del cañón`, `amarrada`, `del río`, `de Belesar`, `gris`, `lento`, `de la mañana`, `mansa`],
      modes: [DORIO, PENTA, JONIO, MIXO, EOLIO],
      tempo: [60, 76], metres: [3, 4], root: [55, 62], density: 0.55, drone: !1,
      style: { lead: [`harp`, `flute`, `clarinet`], pad: [`strings`, `pad`, `strings`, `pad`, `choir`], arp: [`harp`, `guitar`], bass: `cello`, counter: `flute`, perc: 0, hall: 0.45, room: 0.25, sev: 0.3 },
      night: [`harp`, `clarinet`],
    },
    sacra: {
      name: `Ribeira Sacra`,
      a: [`Socalco`, `Viña`, `Vendimia`, `Muro`, `Cepa`, `Ladera`, `Racimo`, `Cesto`, `Monasterio`, `Castaño`, `Mencía`, `Pizarra`, `Escalón`, `Bancal`, `Sendero`],
      b: [`al sol`, `vieja`, `de octubre`, `de piedra seca`, `retorcida`, `abierta`, `dorado`, `lleno`, `escondido`, `centenario`, `madura`, `caliente`, `tras escalón`, `en sombra`, `del monte`],
      modes: [PENTA_m, JONIO, MIXO, DORIO, EOLIO],
      tempo: [58, 74], metres: [3, 4], root: [52, 59], density: 0.5, drone: !1,
      style: { lead: [`guitar`, `flute`, `strings`], pad: [`choir`, `strings`, `choir`, `pad`, `strings`], arp: [`guitar`, `harp`], bass: `cello`, counter: `clarinet`, perc: 0, hall: 0.5, room: 0.2, sev: 0.25 },
      night: [`guitar`, `flute`],
    },
    eiras: {
      name: `As Eiras`,
      a: [`Praia`, `Gaviota`, `Toalla`, `Pasarela`, `Arena`, `Sombrilla`, `Paseo`, `Terraza`, `Campana`, `Lagar`, `Hórreo`, `Siesta`, `Brisa`, `Verano`, `Ola`],
      b: [`das Eiras`, `lejana`, `al viento`, `de madera`, `tibia`, `azul`, `de domingo`, `de Chapiñas`, `de San Bartolomé`, `antiguo`, `de granito`, `en la arena`, `del Miño`, `pequeño`, `mansa`],
      modes: [JONIO, MIXO, LIDIO, PENTA, DORIO],
      tempo: [70, 88], metres: [4, 3, 4], root: [58, 65], density: 0.6, drone: !1,
      style: { lead: [`flute`, `kalimba`, `epiano`], pad: [`strings`, `epiano`, `pad`, `strings`, `pad`], arp: [`kalimba`, `harp`], bass: `guitar`, counter: `clarinet`, perc: 1, hall: 0.3, room: 0.3, sev: 0.35 },
      night: [`kalimba`, `epiano`],
    },
    acevedo: {
      name: `Acevedo`,
      a: [`Fuente`, `Muíño`, `Parra`, `Rosal`, `Callejón`, `Galería`, `Higuera`, `Carretera`, `Tamuxe`, `Piedra`, `Corredor`, `Humo`, `Castaño`, `Valle`, `Portón`],
      b: [`del lugar`, `do Calán`, `en julio`, `encarnado`, `de la aldea`, `al sol`, `de la cuesta`, `de la Gándara`, `que baja`, `de musgo`, `de madera`, `de la tarde`, `de la Castiñeira`, `de verdes`, `verde`],
      modes: [DORIO, PENTA, MIXO, JONIO, LIDIO],
      tempo: [62, 80], metres: [3, 4, 3], root: [55, 62], density: 0.55, drone: !1,
      style: { lead: [`flute`, `harp`, `piano`], pad: [`strings`, `pad`, `strings`, `choir`, `pad`], arp: [`harp`, `kalimba`], bass: `cello`, counter: `clarinet`, perc: 0, hall: 0.35, room: 0.3, sev: 0.4 },
      night: [`piano`, `harp`],
    },
    rio: {
      name: `Río Miño`,
      a: [`Corriente`, `Remanso`, `Meandro`, `Junco`, `Nenúfar`, `Trucha`, `Reo`, `Pato`, `Pescador`, `Curva`, `Agua`, `Orilla`, `Sauce`, `Piedra`, `Camino`],
      b: [`amable`, `verde`, `largo`, `que se mece`, `blanco`, `plateada`, `viajero`, `madrugador`, `paciente`, `del Miño`, `que canta`, `de alisos`, `mojado`, `pulida`, `del río`],
      modes: [LIDIO, PENTA, DORIO, MIXO, JONIO],
      tempo: [62, 80], metres: [4, 3], root: [56, 63], density: 0.6, drone: !1,
      style: { lead: [`piano`, `flute`, `harp`], pad: [`pad`, `choir`, `strings`, `pad`, `strings`], arp: [`harp`, `piano`], bass: `cello`, counter: `clarinet`, perc: 0, hall: 0.4, room: 0.25, sev: 0.4 },
      night: [`piano`, `harp`],
    },
    estacion: {
      name: `Estación Espacial`,
      a: [`Módulo`, `Cúpula`, `Ventana`, `Órbita`, `Amanecer`, `Panel`, `Ingravidez`, `Escotilla`, `Tierra`, `Cápsula`, `Silencio`, `Señal`, `Vuelta`, `Pasillo`, `Noche`],
      b: [`tranquilo`, `sobre el mundo`, `redonda`, `baja`, `número dieciséis`, `solar`, `dulce`, `abierta`, `azul`, `de regreso`, `blanco`, `de casa`, `al mundo`, `flotante`, `de estrellas`],
      modes: [LIDIO, DORIO, PENTA, MIXO, JONIO],
      tempo: [54, 68], metres: [4, 3], root: [57, 64], density: 0.5, drone: !1,
      style: { lead: [`celesta`, `epiano`, `glass`], pad: [`pad`, `glass`, `pad`, `choir`, `epiano`], arp: [`musicbox`, `epiano`], bass: `pad`, counter: `glass`, perc: 0, hall: 0.35, room: 0.3, sev: 0.6 },
      night: [`epiano`, `glass`],
    },
    fondo: {
      name: `Fondo del Miño`,
      a: [`Burbuja`, `Canto`, `Alga`, `Banco`, `Barca`, `Luz`, `Arena`, `Corriente`, `Lecho`, `Verde`, `Pez`, `Eco`, `Raíz`, `Sueño`, `Cauce`],
      b: [`que sube`, `rodado`, `que se mece`, `de reos`, `hundida`, `quebrada`, `ondulada`, `del fondo`, `de piedras`, `profundo`, `curioso`, `del agua`, `sumergida`, `de río`, `antiguo`],
      modes: [LIDIO, DORIO, JONIO, PENTA_m, PENTA],
      tempo: [46, 58], metres: [4, 3], root: [55, 61], density: 0.4, drone: !1,
      style: { lead: [`kalimba`, `glass`, `celesta`], pad: [`glass`, `pad`, `strings`, `pad`, `choir`], arp: [`celesta`, `glass`], bass: `pad`, counter: `flute`, perc: 0, hall: 0.85, room: 0.05, sev: 0.5 },
      night: [`glass`, `celesta`],
    },
  };
  // Zonas de música del juego al aire libre en la Tierra, y las nuevas de la Tierra.
  const AIRE_LIBRE = new Set([`oak`, `ice`, `pool`, `burg`]),
    NUEVAS_TIERRA = new Set([`belesar`, `sacra`, `eiras`, `acevedo`, `rio`, `estacion`, `fondo`]);

  // Une los datos de una zona a las tablas del juego. A los planetas se les sustituye la
  // copia de otra zona que tenían; las zonas nuevas se añaden. No se toca ninguna otra.
  function instalar(M) {
    for (const [id, z] of Object.entries(Z)) {
      const st = z.style;
      M.zones[id] = {
        name: z.name,
        titles: [z.a, z.b],
        modes: z.modes,
        tempo: z.tempo,
        metres: z.metres,
        lead: st.lead,
        harmony: st.pad,
        bass: st.bass,
        drum: 0,
        drone: z.drone,
        root: z.root,
        density: z.density,
      };
      M.style[id] = { ...st };
      M.night[id] = z.night;
    }
  }

  // Del rótulo del sitio («Ribeira Sacra · Belesar», «As Eiras · Rúa…») a la zona de música.
  const BELESAR = new Set([`Belesar`, `Presa de Belesar`, `Encoro de Belesar`]),
    ACEVEDO = new Set([`Acevedo`, `Ponte colgante de Acevedo`]),
    EIRAS = new Set([`As Eiras`, `Praia das Eiras`]),
    SACRA = new Set([`Ribeira Sacra`, `Socalcos do Miño`, `Camiño de Burgueira`]),
    RIO = new Set([`Río Miño`, `Camiño do Miño`, `Baixo Miño`]);
  const porSitio = new Map();
  function zonaDelSitio(sitio) {
    if (!sitio) return null;
    let z = porSitio.get(sitio);
    if (z !== void 0) return z;
    const p = String(sitio).split(` · `);
    z = p[0].startsWith(`Estación Espacial`)
      ? `estacion`
      : p.some((s) => BELESAR.has(s))
        ? `belesar`
        : p.some((s) => ACEVEDO.has(s))
          ? `acevedo`
        : p.some((s) => EIRAS.has(s))
          ? `eiras`
          : p.some((s) => SACRA.has(s))
            ? `sacra`
            : p.some((s) => RIO.has(s))
              ? `rio`
              : null;
    porSitio.size > 400 && porSitio.clear();
    porSitio.set(sitio, z);
    return z;
  }

  // A la vista para poder probar la música fuera del juego.
  globalThis.__LV_MUSICA_ZONAS = { Z, zonaDelSitio, instalar };

  E?.use({
    id: `musica-zonas`,
    setup(E) {
      const lv = E.api?.lv,
        M = lv?.music?.();
      if (!M?.zones || !M.style || !M.night) return;
      instalar(M);

      // ¿Bajo el agua del Baixo Miño? (como fondo-rio: cabeza por debajo del agua, z > 4500)
      let rio = null,
        ultimaAgua = 0,
        bajoAgua = !1;
      function mirarAgua(p, ahora) {
        if (ahora - ultimaAgua < 400) return bajoAgua;
        ultimaAgua = ahora;
        if (!globalThis.__LV_BUCEO || p.z < 4500 || p.flying || p.deck) return (bajoAgua = !1);
        rio ??= lv.river?.() ?? [];
        let mejor = null,
          d2 = 1 / 0;
        for (const r of rio) {
          const dx = p.x - r.x,
            dz = p.z - r.z,
            q = dx * dx + dz * dz;
          q < d2 && ((d2 = q), (mejor = r));
        }
        return (bajoAgua = !!mejor && Math.sqrt(d2) < mejor.hw && p.y + 1.6 < mejor.wl);
      }

      // Zona que suena, con un poco de calma al cruzar lindes dentro de la Tierra.
      // Solo se mira al aire libre en la Tierra (zonas de partida oak, ice, pool y burg); en
      // casas, iglesia, santuarios y planetas suena lo que diga el juego, sin esperar.
      const ESPERA = 3500;
      let actual = null,
        candidata = null,
        desde = 0;
      E._musicZone = (base, sitio) => {
        if (!AIRE_LIBRE.has(base)) return ((actual = base), (candidata = null), base);
        const ahora = performance.now(),
          p = E.player?.() ?? lv.player?.();
        let quiere = base;
        if (p && p.space === `earth` && !p.inside) {
          if (p.deck && E._alt?.()) quiere = `estacion`;
          else if (base === `burg`) quiere = mirarAgua(p, ahora) ? `fondo` : (zonaDelSitio(sitio) ?? base);
        }
        if (quiere === actual) return ((candidata = null), actual);
        // Sin esperar: al llegar de una casa o de un planeta, y entre las zonas de siempre.
        if (!actual || (!AIRE_LIBRE.has(actual) && !NUEVAS_TIERRA.has(actual)) || (!NUEVAS_TIERRA.has(actual) && !NUEVAS_TIERRA.has(quiere)))
          return ((actual = quiere), (candidata = null), actual);
        if (candidata !== quiere) ((candidata = quiere), (desde = ahora));
        if (ahora - desde >= ESPERA) ((actual = quiere), (candidata = null));
        return actual;
      };
    },
  });
})();
