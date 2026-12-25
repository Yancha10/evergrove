# Novedades de la rama `evergrove-mejoras`

Resumen para probar y para quien siga trabajando en el código (ver también `LAVADO.md`).

## Panteones por zona e invierno
- `src/ext/panteones.js`: `SITIOS` (zona, nombre, x, z, giro, colores). El motor llama a `monta` al hacer el mundo; la puerta usa `sn(1, {land, level, zona})` y `lvSale` devuelve a ella. Los números de nicho siguen siendo globales: es un solo edificio con siete puertas. `galeria.js`: `PRIMERO` elige el color del primer piso de cada zona.
- `lvHojas()` (0 entera, 1 a medias, 2 sin hojas; también `lv.hojas()`) y `lvRamas` en `evergrove.js`: `n7` hace otra malla según la estación y `uk` la cambia al vuelo. Jardín propio y viñas de Acevedo lo siguen.
- `lv.despejado(x, z, r)`: ¿cabe algo redondo aquí? Sirve para buscar sitio a cosas nuevas.

## Descansar solo en el panteón
- `src/plugins/recuerdos-panteon.js` y `api.memorials.enPanteon`: un recuerdo con `nicho` no tiene lápida fuera ni sale en `spots()`. Se crea desde un hueco libre, desde uno de muestra o en «Dónde descansará»; uno de fuera se puede llevar dentro (sin vuelta).
- Necesita `supabase/migrations/20261226100000_evergrove_panteon_elegir.sql`, aplicada el 25-12-2026. La página lo pregunta al arrancar (`eg_nicho_libre`) y, si el servidor no la tiene, no ofrece nada y todo sigue como antes.
- Pruebas: escenario `panteon-elegir`, `nube.mjs` y el recorrido de Safari.

## Razas y aspecto
- `src/ext/razas.js`: una línea por raza (nombre, inglés y aspecto en letras). Para añadir otra basta una línea.
- `src/plugins/raza-elegir.js`: los pasos «raza» y «cómo es» de «Crear su recuerdo», y la ventana de la ficha. `src/plugins/mascota.js` dibuja: dibujos nuevos (husky, puntas, merle, carey…), hocico, patas, un color por ojo (`eyes` derecho, `eye2` izquierdo) y `marks`.
- El recuerdo guarda `breed`, `aspecto` y, si el retrato es su figura, `dibujada`. `species` no cambia, así que la nube no necesita nada nuevo.

## Menús en Safari
- `menus.js` ya no reparte con columnas de CSS: Safari no respeta `break-inside` en las rejillas y partía las tarjetas. `corta()` mide las piezas y decide dónde acaba cada página; `clip-path` tapa lo de la siguiente.
- `pruebas/menus-safari.py` recorre todas las ventanas en WebKitGTK y falla si algo sale cortado o encima de otra cosa.

## Aspecto de noche
- `src/plugins/zz-noche.js`: solo colores, encima de todo lo demás. No se aplica con `html.lv-contraste`. Texto de todas las ventanas con contraste de 4,3 o más.

## Fichas en 3D, buscar, crear y elegir nicho
- `src/plugins/ficha-memorial.js`: portada de `card` y `nicho`. `E.memorial3d.escena(canvas, memorial, {nicho, velas, flores, siempre})` y `.miniatura(img, memorial)`. Dibuja con `lv.escena.pinta` (destino propio, sin tocar el lienzo del juego), solo con la portada a la vista; baja la resolución si un cuadro pasa de 26 ms. 14 fichas seguidas: mismas texturas y búferes al cerrar.
- `src/plugins/elegir-nicho.js` usa `pantheon.cerca/pick/open`. `lvMira` en la cámara levanta la vista hacia los nichos altos.
- `menus.js`: `data-corte` en un elemento lo hace empezar página; `dialog[data-mn-pag]` dice en cuál se está. Medidas comunes de botones al final del CSS.
- `EI` (panteón) y `aF` (Recuerdos) comparten `lvEspecies` y las tarjetas `.lv-carta`.
- Prueba nueva: `elegir-nicho`.

## Lápidas talladas y girar
- `src/ext/lapidas.js` (`E.lapidas.talla`, `.grabado`): modelos `antigua`, `amor` y `guardian`. `pS` los llama antes que `f7`; las figuras salen de `C9(especie)`. Entre 6.000 y 7.000 triángulos y las mismas 5 piezas que `stone`. Un modelo desconocido se dibuja como `garland` en vez de fallar.
- `api.lv.lapida(recuerdo)`: un memorial suelto para vistas previas. `src/plugins/girar-lapida.js` usa `api.stoneTurn(rad)` (eligiendo sitio) y `memorials.turn(id, yaw)`; avisa con `recuerdo:girado`, que guarda en la nube sin volver a pasar por revisión.
- Seis recuerdos de ejemplo de los cementerios llevan ya los modelos nuevos.
- Pruebas: `lapidas-talladas`, `girar-lapida`, y «Forma lapida» en `menus-safari.py`.

## Panteón redondo (el principal)
- `src/ext/galeria.js` (`E.galeria`): `crea()` devuelve lo mismo que `ST` y el motor lo usa si `E.galeria.activa` (`panteon:redondo` en el aparato). En `evergrove.js`, busca `lvGal`. Se entra por «Más lugares» y se cambia desde la ventana del panteón (`cambia()`).
- 84 columnas × 7 filas = 588 nichos: una malla y una textura. Detalle (retrato a 256, mascota dormida, vela) solo en las 3 columnas de delante. Los otros pisos son un anillo pintado.
- Medido en la misma máquina: 26 llamadas de dibujo y 45.000 triángulos (el de siempre, 23 y 39.000); 19 ms por fotograma frente a 17.
- Datos: `eg_nicho_tramo((piso-1)*588, 588)` trae los nombres; los retratos se piden de 40 en 40, solo a menos de 7 m.
- En `ST`, los materiales con textura propia llevan `owned`: antes quedaban 2 texturas sin soltar por cada cambio de piso.
- Pruebas: `panteon-redondo` en `escenarios.mjs`, «Panteón con mucha gente» en `nube.mjs` y «Panteon redondo» en `menus-safari.py`.

## Panteón para mucha gente
- `supabase/migrations/20261225000000_evergrove_panteon.sql` (aplicada el 25-12): lista `eg_nichos` con número fijo, `eg_nicho_tramo(desde, cuantos)`, `eg_nicho_buscar`. Si un servidor no las tiene, el juego usa las de antes.
- Medido en un Postgres local con 200.000 recuerdos y 2 núcleos: piso 5000, de 4 s a menos de 1 ms; buscar «luna», de 1,7 s a menos de 1 ms. Con 40 conexiones a la vez: piso, de 43 s a 5 ms; buscar, de 69 s a 7 ms.
- Retratos a 160 px (unos 7 KB en vez de 18); se piden solo los del piso donde se está. Prueba: «Panteón con mucha gente» en `pruebas/nube.mjs`.

## Santuarios y panteón: cámara
- Entrada del santuario en z 15 (`ye`), delante del arco. `cn` pone al paseante un paso al lado del nicho y quita el giro de cámara que quedara; `nearest` devuelve el nicho señalado por la flecha mientras se siga delante. Prueba: `panteon-nicho`.

## Ver bien cada recuerdo
- `lvAnteParcela` puntúa varios sitios delante de la parcela (muros por detrás y en medio, vecinos cerca) y `lvVerParcela` ajusta la cámara al hueco. `lvFrente`: a igual distancia manda el que se tiene delante. En `zz-sin-solapes.js`, `.lv-sobra` esconde el rótulo si el botón ya dice el nombre.

## Visita guiada, regalos y fechas
- `src/ext/tarjeta.js`: `E.tarjeta.abrir({titulo, texto, botones, paso, sola})`, una tarjeta al pie, de una en una.
- `src/plugins/visita-guiada.js`: sale si no hay nada guardado y no se llega por un enlace (`visita:hecha`).
- `src/plugins/regalos.js`: usa `eg_mem_offer` y `eg_mem_offerings`, que ya existían; sin migraciones. En los de ejemplo se guarda solo en el aparato.
- `dx` en `evergrove.js`: el corro de flores de cada memorial va en 2 mallas en vez de 23. En la entrada de Burgueira, de 372 a unas 206 llamadas de dibujo. `TE` apaga el haz de cerca.
- Pruebas: `visita-guiada` y `fechas-y-regalos` en `escenarios.mjs`; en `nube.mjs`, lo que se cuenta al volver y dos familias en la misma parcela (`PLAYWRIGHT` y `CHROME` para decir dónde están).

## Parcelas en los cementerios
- `lvCemSlots` en `evergrove.js`: 34 parcelas en Burgueira, 24 en As Eiras y 12 en Belesar, a 3,6 m o más (el mundo de todos pide 3,5). `lvParcelas`, `lvParcelaEn`, `lvVerParcela`; en la API, `memorials.parcelas(k)`, `verParcela(p)` y `move(id, x, z, yaw)`.
- `src/plugins/cementerios.js`: bordillos, farolillos, bancos, libro de la puerta y «Dónde descansa» en la ficha. `E.cementerios.elegir(k)` mira también en la nube qué parcelas están ocupadas.
- `crear-rapido.js` pregunta el cementerio; `nube-recuerdos.js`, si la parcela ya es de otro, busca otra en el mismo.
- Prueba: `node pruebas/sin-navegador.mjs cementerios`.

## Cámara, mascota al nadar y lápidas en la franja
- `camera()` en `evergrove.js`: `lvGiro`/`lvGiroA` giran la vista cuando detrás no hay sitio (sentado, hasta media vuelta; andando, poco).
- `lvFlota` en el compañero: flota donde hay agua. `lvCostura`: distancia a donde el mundo da la vuelta; `lvPon` repite allí la lápida al otro lado y `recuerdos-de-todos.js` pide también lo de enfrente.

## Hormiguero, tren, paseo espacial e interiores
- `src/ext/hormiguero.js`: cueva excavada con una función de distancia; de ella salen la malla, el suelo, las paredes y la cámara. La sala vieja sigue en `ES` como reserva.
- `src/ext/tren.js`: tren y estación (tablas pisables, asientos, choques). `lvEnEstacion` evita que crezca nada encima. El viejo queda en `vC`/`yC`.
- `estacion-espacial.js`: `E.iss.paseo` (traje, cable y rejilla de choques) sobre el mismo `libre` de la aldea; `E._flota` enseña subir/bajar y `E._quieto` impide dar la vuelta al mundo durante el viaje.
- `lvVia` en `evergrove.js`: nivela las calles de Acevedo. `src/plugins/interiores-mimo.js`: `E._rehace` y `E._viste`.
- Asientos en planetas: `E.asientosPlaneta[id]` y `lv.bancoPlaneta(id)`.

## Sentarse, bebidas e interiores
- `src/plugins/sentarse.js` (de Duet, ampliado): reconoce los asientos por sus piezas; bancos sueltos en `Evergrove.bancos` y `Evergrove.asientosDe`.
- `lvBarca` en `evergrove.js` y pose `remar` del viajero. Dentro de las casas se avanza a pasitos (`move`) para no saltarse tabiques.

## Embarcadoiros
- `src/plugins/embarcadoiros.js`: pasarela, pantalán y barcas en seis sitios. Suelo que se pisa con `lv.tabla(a, b, medioAncho, baranda)`.
- `aligerar.js` ya no esconde lo que va con el paseante (`userData.lvPropio`) y vuelve a medir al viajar de golpe.

## Aspecto de cine
- Color: `egCine` en `evergrove.js`, aplicado en pantalla a todo (cielo, niebla, agua); la fuerza va en `toneMappingExposure`.
- Relieve: `brush.x` negativo marca el material (`-1` sillar de granito, `-2` teja). Uniforme `relief`: 0 en calidad baja.
- `src/plugins/pies-de-casa.js`: sombra de contacto de las casas y tendales. La de los árboles está en `uk`.
- `src/plugins/agua-viva.js`: olas, reflejo, fondo y espuma en el Miño, el encoro y la ría. En calidad baja no actúa.

## Arreglos
- La escalera al piso de arriba funciona en todas las casas de dos plantas y en la iglesia
  (los muebles tapaban el hueco). Al pie aparece «Subir al piso de arriba» o «Subir por la
  escalera», y arriba «Bajar por la escalera».

## Acevedo
- **Acevedo** (Loureza, Oia), en el valle del Tamuxe, al sur de Burgueira: 62 edificios con su planta del Catastro,
  todas sus calles con nombre, la PO-354, el río y el relieve real de 5 m (`src/ext/zona-zacevedo.js`).
- Colores, plantas y portones de las casas principales, a la vista de la calle; diseño propio. El resto lleva piedra y teja.
- `src/plugins/acevedo.js`: la fuente con el panel de la Ruta dos Muíños do Calán, muros de piedra y celosía, parras,
  huertas, invernadero, postes con farola, parada del bus y el pontillón. Todas las casas se visitan.
- **Pasarela Colgante de Acevedo** (reconstruida en 2022) en su sitio sobre el Tamuxe: se cruza andando, con su comba.
  Sendero desde la PO-354, chincheta en el mapa y enlace `#ir=colgante`.
- La carretera enlaza con Burgueira al norte y con As Eiras al sur (este tramo no es el de verdad). Está más cerca de
  Burgueira que en la realidad (allí hay 4 km).
- En el mapa general, en «A dónde ir» y con el enlace `#ir=acevedo`. Tiene su propia música.

## Su jardín
- Cada recuerdo puede tener **un mundo propio** (`src/plugins/jardin-propio.js`): claro del bosque, playa,
  prado nevado o casa al sol, de día, al atardecer o de noche. Se entra desde su ficha o por el arco de
  flores que hay detrás de su piedra, y se sale con «Salir del jardín».
- **Ya viene preparado** con sus fotos en marcos, sus cosas y sus plantas. «Decorar» deja poner, girar,
  mover, quitar y deshacer, con hasta 80 objetos de unos 40 tipos. Los marcos se cuelgan si se
  acercan a una pared de la casa.
- **Su figura vive allí**: sale a recibirte, pasea, curiosea, se tumba en su cama y juega con la pelota.
  Se le puede acariciar y lanzarle la pelota. También se puede quitar.
- **Sus huellas** recorren los momentos de «Su vida» en orden; al acercarse a cada luz sale su texto y su foto.
- **En familia**: quien cuida el recuerdo con el código decora el mismo jardín. Los cambios se mezclan objeto
  a objeto y llegan en unos 20 segundos.
- **Enlace directo**: `#jardin=<id>`. Otras personas solo lo ven si el recuerdo es público.
- Sin tareas, niveles ni objetos que fabricar, y nada se marchita.
- Decorar el jardín de un recuerdo público no lo manda a revisión: el servidor solo admite claves y números
  (`supabase/migrations/20261223000000_evergrove_jardin.sql`, ya aplicada).

## Con otras personas
- **Chat de cercanía** (botón «Charlar»): hablas por escrito con quien esté a menos de 40 m.
  Se ven sus figuras andando, o un farolillo si están en otra zona. Filtro de enlaces,
  teléfonos y tacos, límite de mensajes, silenciar a alguien, frases rápidas, campanita
  opcional y el botón indica cuánta gente hay cerca.
- **Cada cual lee en su idioma** (`src/plugins/traductor.js`): los mensajes del chat y de «Amigos» se
  traducen con el traductor que llevan dentro Chrome y Edge, sin mandar el texto a ningún servicio.
  Si el navegador de quien lee no sabe (iPhone, Firefox), en el chat traduce el de quien escribe. Las
  frases rápidas van traducidas de serie a ocho idiomas. Siempre se puede «Ver original».
- **Saludar** a quien tienes al lado (tu paseante hace el gesto).
- **Voz de cercanía** (experimental, en «A tu ritmo»): mantén pulsado para hablar con quien
  esté a menos de 20 m; la música baja mientras alguien habla.
- **Momentos compartidos**: los pájaros de papel, las luciérnagas y las velas de San Pedro
  los ve quien esté cerca.
- **Enlace a un sitio**: «···» del chat → «Copiar enlace a este sitio» para quedar en un punto.
- Para que funcione entre personas de verdad hace falta conectar Supabase (ver `LAVADO.md`).

## Idiomas
- La app sale en **30 idiomas** (`src/i18n/*.txt`, motor en `src/ext/idiomas.js`): español, inglés, chino,
  hindi, árabe, francés, bengalí, portugués, ruso, urdu, indonesio, alemán, japonés, maratí, telugu, turco,
  tamil, vietnamita, filipino, coreano,
  italiano, gallego, catalán, euskera, neerlandés, polaco, ucraniano, rumano, sueco y noruego. Se elige solo según el navegador y se cambia en Ajustes sin recargar.
- `es.txt` manda: cada idioma lleva las mismas filas y casillas (si no cuadran, `build.mjs` se para). Los textos
  menos usados están en `resto-en.tsv` y salen en inglés; en gallego, catalán y euskera, en español.
- Para decidir algo por el texto de un botón, usa `E.es(elemento)`, no `textContent`: en pantalla puede estar
  traducido. Lo que no deba traducirse lleva `data-sin-traducir`.

## Topes y privacidad
- Tope de recuerdos: 12 por persona y 5 al día, 12 al día por conexión y 400 al día en total. Lo
  comprueba el servidor (`supabase/migrations/20261222120000_evergrove_topes.sql`); se cambia con
  `update public.eg_mem_limits set …`, sin publicar nada. `pausado = true` corta los nuevos.
- **Privacidad** en «A tu ritmo», y un resumen antes de guardar en la nube por primera vez. Quién
  responde y cómo escribirle: `"privacidad"` en `evergrove.config.json`.

## Pueblos reales
- **Iglesias por dentro**: San Bartolomé das Eiras y San Bartolomeu de Belesar (antes se dibujaba como
  una casa más). Interiores de diseño propio; cada una guarda sus velas.
- **Cementerios de As Eiras y de Belesar**, en su sitio de verdad (situación: © colaboradores de
  OpenStreetMap). El arco del fondo es un santuario con sus pisos y su panteón, como los otros cuatro.
- **Belesar** y **As Eiras** siguen el plano del Catastro: edificios de las dos orillas con su
  planta y su número de pisos, y las calles por donde van. Se puede entrar en todos. Las
  fachadas, los colores y los interiores son diseño propio.
- El Miño pasa entre sus orillas de verdad y el **puente de Belesar** está en su sitio: se
  cruza andando y no se puede pasar por debajo.
- **Bar Chapiñas** en el Camiño do Río, con terraza, sombrillas y barra por dentro, y la
  **Praia das Eiras** con arena, sombrillas, toallas, tumbonas y pasarela de madera.
- **Burgueira**: cada casa con los pisos que le da el Catastro (si desde la calle se ven más, se
  dejan los que se ven) y carteles de carretera a la entrada. También en As Eiras y Belesar.
- As Eiras completa: también el norte (carretera arriba) y el oeste, 98 edificios más con sus calles.
- Al volar se puede **aterrizar en el puente** y en la presa; sobre el agua no se baja al fondo.
- **Embalse de Belesar** en «A dónde ir», y enlaces directos: `#ir=embalse`, `#ir=belesar`,
  `#ir=eiras`, `#ir=burgueira`.
- Menos tirones al andar: el suelo junto al río se calcula mucho más rápido y las casas entran
  poco a poco. En consolas se empieza en calidad media.
- **As Eiras mira al norte de verdad**: el pueblo entero estaba girado 50°. Se han girado casas,
  calles, iglesia, playa y Chapiñas, y el Miño pasa de nordeste a suroeste.
- **Calles con nombre** en As Eiras (25) y carreteras de Belesar: placas en la calle, en el rótulo de
  arriba y en el mapa al acercarlo. Burgueira y Belesar no tienen calles con nombre en la
  cartografía pública.
- **Buscador** del mapa con calles, bares y adegas, y «Esta es mi casa» para volver a la tuya.
- Fuente de las plantas, alturas y calles: © D. G. del Catastro (`src/ext/zona-pueblos.js`).

## El mundo
- Bandadas de pájaros al amanecer y al atardecer (en uve en primavera y otoño).
- Neblina de madrugada en los llanos y sombras de nubes en los días nublados.
- Huellas en la nieve que se borran solas.
- La hierba y las flores se apartan al pasar.
- Velas que se quedan encendidas en la barandilla del altar de San Pedro.
- Motas de polvo doradas dentro de casas e iglesia de día.

## Sonido
- Pisadas distintas en hierba, nieve y agua.
- La iglesia da las horas (de 8 a 21) con campanadas graves, más fuertes cuanto más cerca.

## Comodidad
- Se recuerdan entre visitas la calidad, los volúmenes, la sensibilidad, invertir cámara y
  reducir movimiento.
- Opción «Guardar mis lápidas en este dispositivo» (apagada por defecto).
- El chat se esconde en el modo cine.
- Avisos breves la primera vez que entras en una casa con escalera, en el desván o en la iglesia.

## Para programar
- Capa de extensiones (`src/ext/core.js`) y plugins sueltos en `src/plugins/`.
- Red compartida (`src/ext/net.js`): local entre pestañas o Supabase Realtime.
- Panel técnico con `?dev` al final de la dirección (F3 lo oculta).
- Los efectos nuevos se ajustan a la calidad gráfica.

## Noche del 21 de diciembre
- **Planetas al detalle** (`planetas-detalle.js`): cráteres en Mercurio, bruma y lava en Venus,
  rocas, rover, remolinos de polvo y monte Olimpo en Marte, bandas, Gran Mancha Roja, hexágono
  de Saturno y auroras; la Tierra y el Sol en el cielo de cada planeta y un cartel con un dato real.
- **Vida en el río** (`rio-vida.js`): catamarán con horario real entre Belesar y la curva del Miño,
  barcas amarradas, juncos, nenúfares, patos, garzas, pescadores, brillos al atardecer y el
  Miradoiro de Belesar.
- **Paseos** (`paseos-rio.js`): subir y bajar del catamarán (gancho `lv.deck` en el juego para ir
  sobre una cubierta que se mueve) y pescar desde la orilla (cuenta en `evergrove:pesca`).
- **Aldeas** (`aldea-detalle.js`): farolas que se encienden de noche, faroles en las puertas,
  cruceiros, lavadoiros, bancos de granito, buzones, leña y gatos dormidos.
- **Nadal en las aldeas** (`nadal-aldeas.js`, del 1 de diciembre a Reyes): luces en los aleros,
  guirnaldas con estrella y belenes junto a San Pedro y San Bartolomé de Eiras.
- **Fauna del monte** (`fauna-monte.js`): tres manadas de bestas galegas y corzos al atardecer.
- **Adegas de Belesar** (`belesar-adegas.js`): adegas, bocoys, lagares, cestos y el monorraíl de
  los socalcos.
- **Cielo de noche** (`ceo-noite.js`): Vía Láctea, constelaciones, fases reales de la luna y
  lluvias de estrellas (Gemínidas, Perseidas).
- **Sonido de ambiente** (`sonido-ambiente.js`, gancho `lv.audio`): agua del Miño, ranas y grillos,
  mirlo y cuco, gaviotas en As Eiras y viento distinto en cada planeta, todo por el canal Ambiente.

## Rama `memorial-esencial` (22 de diciembre)
- **Crear su recuerdo en dos minutos** desde el móvil: foto, nombre, forma y piedra; se coloca
  solo y sube su estrella.
- **Su enlace, su QR y una placa para imprimir** desde su ficha.
- **Su sonido**: un ladrido o maullido que suena suave al acercarte.
- **Su vida**: línea del tiempo con fechas, palabras y fotos.
- **Sus fechas**: su rincón florece el día que llegó y en el aniversario; se pueden añadir al
  calendario.
- **Un momento de calma**: un rincón para el duelo, con carta que no se envía y ayuda.
- **Nube** (activa desde el 22 de diciembre; migraciones aplicadas): guardar de verdad, público con
  revisión, familia, visitas, velas y flores de otros, avisos y borrar mis datos.
- **Más ligero**: lo lejano de los plugins no se dibuja y el chat envía menos mensajes.
- **Pantalla más clara** (plugin `interfaz-clara`): nombres bajo los iconos, «Crear su recuerdo»
  siempre visible con texto, «A tu ritmo» por apartados plegables y mapa con buscador,
  «Tus recuerdos» y destinos en tarjetas con su descripción. No se ha quitado ninguna opción.
- **Planetas enanos**: Ceres y Plutón (con Caronte en el cielo), en el menú Planetas.
- **Arreglos**: llegada a Burgueira en el prado (antes dentro de una casa), cartel de salida
  del fondo del mar que ya no tapa la cámara y rótulo correcto en la Estación Espacial.
- **Dos planetitas inventados**: **Brío**, con un circuito de agilidad (salida, slalom, aros, rampa,
  túnel, podio y cuenco de agua) para correr con tu mascota, y **Ocaso**, un planeta diminuto con
  el sol siempre bajo, un árbol de farolillos con columpio, un banco, un catalejo, un pozo y lavanda.
- Ceres y Plutón con cráteres propios; Plutón con su corazón de hielo y Ceres con sus manchas de sal.
- **Mando** (plugin `mando`): se juega con mando de Xbox, PlayStation, Switch, Steam Deck o genérico.
  Andar, mirar, correr, volar, bici, acciones y todos los menús. La palanca táctil se esconde al
  usarlo y vuelve al tocar la pantalla. Ayuda y ajustes en «A tu ritmo».

## Seguridad y revisión (22 de diciembre)
- **Revisar desde el móvil** en `…/#revisar`: aprobar, devolver con motivo, retirar, ver avisos y
  pausar los recuerdos nuevos. Se entra autorizando un código en Supabase, sin contraseñas. Los
  recuerdos privados no se ven desde ahí. No se puede aprobar algo que ha cambiado mientras se miraba.
- **Llave de recuperación** para no perder los recuerdos al cambiar de móvil.
- **Copia descargable** que se abre como una página y se puede volver a cargar.
- **Servidor**: comprueba lo que se guarda, avisos por conexiones distintas, intentos de códigos
  limitados y limpieza diaria (`20261222140000_evergrove_seguridad.sql`; aplicada el 22 de diciembre).

## Trabajo de Duet, revisado y unido (22 de diciembre)
- **Tu compañero, a su imagen**: especie, tamaño, orejas, cola, pelo, manchas y colores sugeridos
  desde una foto que no sale del dispositivo.
- **Menos parones** al llegar a los pueblos y al andar (medidas en `RENDIMIENTO.md`).
- **Accesibilidad**: letra grande, contraste, lector de pantalla y uso con una sola mano.
- **Pruebas automáticas** en `pruebas/` (móvil y escritorio).
  limitados y limpieza diaria (`20261222140000_evergrove_seguridad.sql`; hay que aplicarla antes de publicar).

## Rama `duet/cuevas`: cuevas y fondos bajo el agua
- **Cova da Moura**, junto al sendeiro de As Eiras a Belesar: la boca con luz de día, la sala de las
  gotas (estalactitas y charcas que tiemblan), el lago de la moura con su pasarela de tablas, la sala
  de los gusanos de luz (se puede sentar a mirar el techo) y el hilo de oro, donde se pueden dejar
  hasta doce velas encendidas (se guardan en el navegador).
- **Cova das Fontes**, junto al atajo de Burgueira al cruce del Miño: helechos y musgo en la boca,
  un regato que corre por dentro con murciélagos dormidos, la dolina (entra el sol de verdad según la
  hora, o la luz de la luna) y una fuente vieja que brota en una pila de piedra.
- **A aldea asolagada**, en el fondo del encoro de Belesar (se baja por una cuerda desde la presa): ver abajo.
- **O bosque somerxido**, delante de la Praia das Eiras: un souto de castaños y robles bajo el agua,
  muros de finca, algas que cuelgan, un castaño viejo hueco, un carro medio enterrado y una anguila
  dormida en un tronco.
- Cada sitio con su luz (faroles que tiemblan, luz del agua, haces de sol que se mecen, cáusticas y
  un farolillo suave que lleva el paseante) y su sonido (rumor, eco, gotas, agua, burbujas, alguna
  campana lejana, crujidos de madera y pájaros por la dolina de día). Respeta «Reducir movimiento».
- Se entra con el botón junto a cada boca (salen en el mapa) y se sale por donde se entró o con
  «Volver a casa». Dentro no se vuela.
## Rama `duet/aldea-asolagada` (24 de diciembre)
- **A aldea asolagada, abierta** (plugin `fondos-aldea`): antes se andaba por seis franjas rectas; ahora se
  recorre todo el valle, andando por el fondo o nadando arriba y abajo, y se sale desde cualquier
  sitio con solo llegar a la superficie.
- **Quince edificios en los que se entra**, por la puerta, por un muro caído o por el tejado: las casas del
  pescador, de la costurera, de la lareira y del balcón (con su patín), la taberna, el horno, la escuela,
  la adega, la herrería, la corte, el pazo, el molino, la alvariza, la iglesia y el campanario, que se
  sube nadando por dentro hasta la campana.
- **La cámara no se pega** (rama `duet/camara-aldea`): junto a un muro sube por encima o se queda detrás, y en el
  muro se abre un hueco redondo por el que se te sigue viendo. Flotando arriba del todo tampoco se acerca.
- **Catorce recuerdos** de quienes vivían allí (todo inventado), un farol en cada casa que se enciende al
  entrar, un armonio, la rueda del molino y una sorpresa al encontrarlos todos. Se guardan en el navegador.
- También: puente con arcos por los que se pasa, barca hundida, hórreos, souto, garganta, pie de la presa
  con su camión y su vía.
- **Controles**: botones «Subir» y «Bajar» (Espacio y C en el teclado; el mando, sus gatillos). Los muros
  bajos se pasan solos por encima. Respeta «Reducir movimiento».

## Rama `duet/musica` (22 de diciembre)
- **Música propia en cada sitio** (plugin `musica-zonas`): 15 piezas originales por zona,
  compuestas por código al vuelo con el mismo compositor del juego, sin archivos de audio.
- Los **planetas** ya no repiten la música de otra zona: Mercurio, Venus, Marte, Júpiter,
  Saturno, Urano, Neptuno, Ceres, Plutón, Brío y Ocaso tienen sus títulos y sus instrumentos.
- En la Tierra suenan aparte **Belesar** (encoro, presa y puente), la **Ribeira Sacra**
  (socalcos), **As Eiras** (y la praia), el **Río Miño**, la **Estación Espacial** y el
  **fondo del Miño** al bucear. Burgueira, casas, iglesia y el resto siguen como estaban.
- Dentro de cada zona, ninguna pieza repite escala e instrumento de melodía; de noche la
  melodía pasa a instrumentos más dulces. Al cruzar de un pueblo a otro se espera unos
  segundos antes de cambiar de pieza.
- Todas aparecen en el **Cancionero** (29 zonas, 435 piezas).
- En el juego: `lv.music()` da las tablas del compositor y `Evergrove._musicZone(zona, sitio)`
  deja que un plugin elija la zona de música (cambio mínimo en `src/evergrove.js`).

## Rama `rincon-vivo`
- **Su rincón, vivo** (plugin `rincon-vivo`): en su ficha se eligen hasta cuatro cosas que le gustaban
  y hasta cuatro plantas. Cada planta trae su vida (mariposas, abejas, pájaros, luciérnagas…) y su
  figura se va a sus cosas cuando te paras cerca. Sin niveles ni esperas, y nada se marchita.
- **Arreglo**: los detalles de la aldea, las adegas de Belesar y las luces de Nadal tenían piezas que
  no llegaban a dibujarse (índices guardados con decimales).
- El rótulo del recuerdo ya no queda debajo del botón «Gente» en el móvil.
- **Sin solapes en el móvil** (plugin `zz-sin-solapes`): el botón de acción, los avisos, el rótulo del
  recuerdo y el chat buscan un hueco libre; la palanca queda siempre despejada. Medido en seis tamaños
  de pantalla, con las dos manos y con una. «Charlar» ya no abre dos tarjetas.

## Recuerdos de todos (rama `recuerdos-de-todos`)
- **Los recuerdos aprobados se ven en el mundo de todos**, en el buscador del mapa y en el panteón
  (cuarenta por piso). Mirar no crea ninguna identidad. En Ajustes se pueden ocultar.
- **Cada sitio es de una sola familia**: lo comprueba el servidor; si está ocupado, el recuerdo se
  pone en el hueco libre más cercano y se avisa.
- Migración `20261222190000_evergrove_mundo.sql`: hay que aplicarla **antes** de publicar.
- `aligerar`: lo que queda más allá del alcance de la cámara ya no se repasa en cada fotograma.
- **Ratón libre** (plugin `raton-libre`): en el ordenador, la tecla P gira la cámara al mover el
  ratón, sin pinchar. Clic = acción; Esc suelta el ratón. Apagado por defecto; se recuerda.

## Repaso de los pueblos (rama `repaso`)
- **Rellanos** (`lvPisar`): toda casa con más de 1,3 m de desnivel bajo la planta se asienta a la altura
  de su puerta y el terreno se funde en 3,6 m. Así ninguna casa enseña ya un muro ciego bajo sus ventanas.
- **Ladera oeste de Belesar** suavizada (el ajuste del cauce la comprimía a más del 100 %).
- **Fachadas** comprobadas con Street View y satélite: 28 en Belesar, 13 en As Eiras y 5 en Burgueira.
- **Cámara**: con una pared detrás sube por encima en vez de pegarse a la nuca. Bici más visible.
- **Interiores**: tipo `nave`, y casa de piedra para las de bajo de piedra y planta encalada.
- `Evergrove.api.lv.vias()`: trazado de calles y caminos, para las pruebas.

## Mundo sin fin (rama `mundo-sin-fin`)
- El mapa es un **toro** de 9240 × 7392 m (`LVM`). Entre extremos, una franja de monte cose los dos relieves
  (`lvCose`, `lvFila`); a mitad de franja `lvDaVuelta` pasa al paseante al otro lado y `vuelta()` se lleva el
  suelo ya dibujado. `Tn` ya no limita nada. Al norte, el jardín se abre al monte.
- **Paso** (`lvPaso`, `lvRodea`): trepar en vez de parar, rodear troncos y muros, y nadar (`lvAgua`, `lvPiso`).
  Se corrigen tres escalones de terreno de hasta 269 m junto al codo del Miño.
- Se quita el «te sacamos del agua» de `pueblos.js` (sigue si el motor no da `lv.agua`).
- **Pesca por zonas** (`pesca.js`): sustituye al botón de `paseos-rio.js`, que queda de reserva. Mismo guardado (`pesca`).
- **Tus pasos** (`contador.js`): tiempo, pasos y distancia de hoy y en total, solo en el dispositivo.

## Menús (rama `menus-nuevos`)
- `menus.js`: plantilla única de ventana, Ajustes en cuadrícula de nueve apartados con segundo nivel, `<select>`
  a botones (el `<select>` sigue debajo y emite `input`/`change`) y páginas con columnas CSS en vez de scroll.
- `interfaz-clara.js` ya no pliega Ajustes si está `E.menus`. No se quita ninguna opción.
