# Cómo está organizado Evergrove

El juego se publica como un único `index.html` (GitHub Pages), pero se edita aquí:

| Archivo | Qué es |
| --- | --- |
| `src/evergrove.js` | El juego (código legible). Los cambios hechos con Claude Duet llevan comentarios `// Lavado:`. |
| `src/shell.html` | La página sin el script (estilos, cargador, política de seguridad). |
| `src/ext/*.js` | La capa de extensiones: bus de eventos, registro de plugins, almacenamiento. |
| `src/plugins/*.js` | Funciones añadidas como plugins (por ejemplo, el chat de cercanía). |
| `evergrove.config.json` | Configuración: servicio de chat, plugins activados. |
| `tools/build.mjs` | Genera `index.html`. |

Construir: `npm i --no-save esbuild && node tools/build.mjs`.

Al construir se ejecuta `tools/comprobar-arranque.mjs`: corre el juego sin navegador (con un
WebGL de mentira) y falla si no llega a dibujar fotogramas. **No subas un `index.html` si esa
comprobación falla**: la web saldría en blanco. No sustituye a probar en un navegador de verdad
(los sombreadores solo se compilan de verdad allí).

> **Importante para Opus/Astra:** a partir de ahora hay que editar estos archivos y construir
> con `tools/build.mjs`. Si se sube un `index.html` compilado desde otra copia, se pierden
> todos los cambios de aquí.

## Añadir una función nueva (plugin)

Crea un archivo en `src/plugins/`, por ejemplo `src/plugins/mi-funcion.js`:

```js
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `mi-funcion`,
    setup(E) {
      const T = E.three();           // clases de Three.js del juego (Group, Mesh, Color...)
      const g = new T.Group();
      E.world.add(g);                // se mantiene en la escena aunque cambie el lugar
      E.bus.on(`frame`, ({ dt, env, player }) => {
        // env: hora, luz, clima, estación... player: lugar, posición, si vuela...
      });
      E.bus.on(`space`, ({ from, to }) => {});
      const b = E.ui.button(`Mi función`, () => E.ui.notify(`Hola`), `leaf`, `tool`);
      E.ui.railLeft.append(b);       // botón en la columna izquierda
    },
  });
})();
```

Eventos del bus: `ready`, `frame`, `scene`, `space`, `release` (alguien suelta los pájaros de papel
o las luciérnagas), `chat:message`, `chat:sent`, `voice:talking`.
Del juego (`E.api.lv`): `scene()`, `camera`, `player()`, `three`, `ground(x, z)`, `floor()`,
`quality()` (0 baja, 1 media, 2 alta), `chime()` (campanita), `toll(volumen, retraso)` (campanada),
`church()` (dónde está la iglesia), `release(pájaro)`, `duck(volumen)` (baja la música),
`gesture(nombre)` (saludar, sentarse, flor), `teleport(x, z)` (ir a un punto de la Tierra).
Si un oyente falla 20 veces seguidas, el bus lo desconecta solo para no frenar el juego.
Utilidades: `E.storage.get/set` (guarda en el navegador), `E.player()`, `E.config`.
Un plugin se puede apagar sin borrarlo con `"plugins": { "mi-funcion": false }` en la configuración.

## Plugins incluidos

| Plugin | Qué hace |
| --- | --- |
| `chat-cercania` | Chat escrito con quien esté cerca (ver abajo). |
| `voz-cercania` | Voz experimental, pulsar para hablar. |
| `neblina` | Bancos de niebla baja al amanecer y en días de niebla. |
| `bandadas` | Bandadas lejanas al amanecer y al atardecer; en uve en primavera y otoño. |
| `huellas` | Huellas en la nieve que se borran solas. |
| `campanas` | La iglesia da las horas (8 a 21) con campanadas graves que se oyen según la distancia. |
| `velas` | «Encender una vela a San Pedro» deja una vela encendida en la barandilla del altar; con el chat, la ven los demás. |
| `compartir-sitio` | Enlaces `…/#ir=x,z` que llevan a un punto concreto; en el chat, «···» → «Copiar enlace a este sitio». |
| `motas` | Motas de polvo doradas flotando dentro de casas e iglesia durante el día. |
| `guardar-lapidas` | Opción en «A tu ritmo» para guardar tus lápidas (con fotos si caben) en el navegador. Apagada por defecto. |
| `pistas` | Avisos breves la primera vez que entras en una casa con escalera o en la iglesia. |
| `panel-dev` | Panel técnico con `?dev` al final de la dirección (F3 lo oculta). |
| `cuevas` | Cova da Moura y Cova das Fontes, y el motor de lugares cerrados `E.lugares` (ver abajo). |
| `fondos-agua` | O bosque somerxido, bajo el agua (usa `E.lugares`), y las piezas comunes `E.fondos`. |
| `fondos-aldea` | A aldea asolagada: valle abierto, a pie y a nado, con ruinas en las que se entra. |

## Chat de cercanía

Archivo: `src/plugins/chat-cercania.js`. Cada paseante elige si lo activa. Al activarlo,
quienes estén a menos de `chat.radius` metros (40 por defecto) ven su nombre de paseante,
un farolillo donde está y lo que escribe. No hay cuentas ni se guarda nada en servidores.

Moderación incluida (en el navegador): mensajes de 140 caracteres como máximo, se tapan
enlaces, correos, teléfonos y menciones, se tapan palabras malsonantes, límite de mensajes
por minuto, y botón para silenciar a una persona (pulsando su nombre).

También: frases rápidas para no tener que teclear (se cambian con `chat.quick` en la
configuración), campanita suave al llegar un mensaje (se quita en «···»), botón para saludar
a quien está al lado, y quien suelta los pájaros de papel o las luciérnagas lo comparte con
quien esté cerca.

### Conectarlo de verdad (Supabase Realtime)

GitHub Pages solo sirve archivos; para hablar en directo hace falta un servicio. El chat
usa **Supabase Realtime (Broadcast)**, que tiene plan gratuito y no necesita servidor propio.

1. Crea una cuenta y un proyecto en supabase.com (lo haces tú).
2. En el proyecto, en *Project Settings → API*, copia la **Project URL** (`https://xxxx.supabase.co`)
   y la clave pública **anon / publishable**. Esa clave está pensada para ir en la web; nunca
   pases la clave `service_role` ni contraseñas.
3. Pon esos dos datos en `evergrove.config.json`:
   ```json
   "chat": { "provider": "supabase", "url": "https://xxxx.supabase.co", "anonKey": "…", "radius": 40, "maxLength": 140 }
   ```
4. `node tools/build.mjs`. El script añade la dirección de Supabase a la política de seguridad
   de la página; sin configurar, la página no puede conectarse a nada.

Para probar sin servicio: `EVERGROVE_CHAT=local node tools/build.mjs` (habla entre pestañas
del mismo navegador).

Cuota: el plan gratuito de Supabase limita las conexiones a la vez y los mensajes al mes.
Para gastar poco, el mundo se divide en celdas de 80 m y cada paseante solo escucha las 4 de su
alrededor; la posición solo se envía al andar (cada 650 ms con Supabase, ajustable con
`chat.posInterval`) y nada si el chat está apagado. Si la cuota se queda corta, se sube
`posInterval` o se pasa a un plan de pago (eso lo decides tú en Supabase).

Comprobación en *Realtime → Settings*: que esté permitido el acceso público a los canales
(*Allow public access*); el chat usa canales públicos de Broadcast, sin base de datos.

## Voz de cercanía (experimental)

Archivo: `src/plugins/voz-cercania.js`. Se activa en «A tu ritmo → Voz de cercanía». Con la
voz activada aparece el botón «Mantén para hablar» (o la tecla T): mientras se mantiene,
quien esté a menos de 20 m te oye, más bajo cuanto más lejos. La voz va directa entre
navegadores (WebRTC); el servicio de chat solo sirve para que se encuentren. No se graba.

Sin un servidor TURN, algunas redes no logran conectarse; se puede añadir uno en la
configuración: `"voice": { "iceServers": [{ "urls": "turn:…", "username": "…", "credential": "…" }] }`.
Para apagar la voz: `"voice": { "enabled": false }`.

## Red en directo

`src/ext/net.js` abre una sola conexión para todos los plugins (`E.net.acquire()` /
`release()`), reparte el mundo en celdas de cercanía y ofrece `E.net.send(evento, datos)` y
`E.net.on(evento, fn)`. Cualquier función nueva en directo (saludos, regalar una flor a quien
está al lado, paseos en grupo...) puede usarla igual que el chat.

### Siguiente paso de moderación (cuando haya gente)

- Guardar denuncias en una tabla de Supabase con una función que limite por persona.
- Pasar los mensajes por una Edge Function con filtro en servidor antes de reenviarlos.
- Canales privados de Realtime con autorización, para que nadie pueda escribir directamente.

## Amigos y mensajes (plugin `amigos`)
- Botón «Amigos»: código de amigo, peticiones que hay que aceptar, mensajes guardados entre amigos, quitar y bloquear.
  En el chat, al tocar el nombre de alguien cercano aparece «Añadir amigo».
- Necesita Supabase con **Authentication → Sign In / Providers → Allow anonymous sign-ins** activado: cada navegador
  tiene una identidad anónima (sin correo ni contraseña). Si se borran los datos del navegador se pierde la lista.
- Base de datos (migración `evergrove_amigos`): tablas `eg_profiles`, `eg_friendships`, `eg_messages` con RLS y sin
  acceso directo; todo pasa por funciones `eg_*` que comprueban `auth.uid()` (solo se escribe a amigos aceptados, sin
  enlaces, máximo 15 mensajes por minuto, 300 caracteres).
- Limpieza de identidades anónimas viejas: **no hace falta** y es peligrosa. Los recuerdos, los amigos y los mensajes
  se borran en cascada con su dueño. No filtrar nunca por `created_at` (es la antigüedad, no la última visita) ni por
  `last_sign_in_at` (en una identidad anónima no cambia al volver: solo se renueva su sesión, en `auth.sessions`).
  Si algún día sobran identidades vacías, esta consulta **solo cuenta** las que no tienen nada y llevan un año sin
  aparecer:
  ```sql
  select count(*) from auth.users u
   where u.is_anonymous and u.created_at < now() - interval '1 year'
     and not exists (select 1 from auth.sessions s where s.user_id = u.id
                      and greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'utc') > now() - interval '1 year')
     and not exists (select 1 from public.eg_mem m where m.owner = u.id)
     and not exists (select 1 from public.eg_mem_family f where f.member = u.id)
     and not exists (select 1 from public.eg_mem_llaves k where k.owner = u.id)
     and not exists (select 1 from public.eg_admins a where a.id = u.id)
     and not exists (select 1 from public.eg_friendships f where strpos(to_jsonb(f)::text, u.id::text) > 0);
  ```
  Para borrar esas mismas, antes copia de seguridad del proyecto y mirar el número: si no cuadra, no seguir.

## Rama `memorial-esencial`: el recuerdo en el centro

Todo va en plugins y en dos archivos de `src/ext/`; en `src/evergrove.js` solo hay cuatro
ganchos pequeños marcados con `// Esencial:`.

Ganchos nuevos del juego:
- `E.api.memorials.spots()` → `[{ id, x, z, yaw }]` de los recuerdos propios.
- `E.api.memorials.free(x, z)` → si se puede poner un recuerdo ahí.
- `E.api.memorials.add(recuerdo, { x, z, yaw, star })` → lo coloca en el sitio libre más
  cercano a `x, z` (o delante del paseante) y devuelve su id; con `star` sube su estrella.
- Evento del bus `card` → `{ memorial, mine, content, near, close, taller }` al abrir una
  ficha: los plugins añaden sus secciones a `content`.
- `E.ui.show(título)` abre la ventana y devuelve su contenido; `E.ui.card(recuerdo)` abre su ficha.
- `E.three()` incluye ahora `PointsMaterial` y `Box3`.

| Archivo | Qué hace |
| --- | --- |
| `src/ext/recuerdos.js` | Utilidades: fotos y sonidos reducidos en el móvil, fechas, enlaces, QR y cliente de Supabase con identidad anónima (la misma que «amigos»). |
| `src/ext/qr.js` | Generador de códigos QR (qrcode-generator, MIT), sin conexión. |
| `src/ext/ver-ficha.js` | `…/#ficha=<id>`: ficha 2D al instante, sin esperar al 3D (necesita la nube). |
| `crear-rapido` | «Crear su recuerdo» en tres pasos (foto y nombre, forma y piedra, palabras); se coloca solo en un sitio libre cerca. |
| `recuerdo-enlace` | En la ficha: copiar su enlace, código QR y placa de 10 × 15 cm con QR para imprimir; abre `#recuerdo=<id>`. |
| `voz-mascota` | Subir su sonido (ladrido, maullido; < 15 s); suena suave al acercarte a 5 m. |
| `linea-vida` | «Su vida»: momentos con fecha, texto y foto, en orden. |
| `fechas-especiales` | Su rincón florece el día que llegó y el aniversario; sus fechas al calendario (.ics). |
| `rincon-calma` | «Un momento de calma»: luz para respirar, palabras para el duelo, carta que no se envía y dónde pedir ayuda. |
| `nube-recuerdos` | Guardado en la nube, público con revisión, familia con código, visitas, velas y flores de otros, avisos y «Borrar mis datos». Apagado por defecto. |
| `aligerar` | Deja de dibujar lo que ponen los plugins cuando está a más de 380 m (capas de Three; no toca su visibilidad). |

### Activar la nube de recuerdos

1. Aplicar `supabase/migrations/20261222000000_evergrove_recuerdos.sql` en el proyecto (solo
   añade tablas `eg_mem*`, funciones y el depósito privado `recuerdos`).
2. Comprobar que las altas anónimas están permitidas (*Authentication → Sign In / Providers*),
   igual que para «amigos». Recomendado: activar el captcha de altas.
3. Poner `"recuerdos": { "nube": true }` en `evergrove.config.json` y construir.
4. Revisar recuerdos públicos desde el panel (consultas al final de la migración).

### Para mucha gente a la vez

- Con Supabase la posición se envía cada 1,2 s al andar (más espaciado con mucha gente
  cerca) y un latido cada 15 s parado, en vez de 0,65 s y 6 s.
- `"chat": { "shards": 4 }` reparte a la gente en 4 copias de cada zona; cada navegador cae
  siempre en la misma. Para 1.000 personas: plan de pago de Supabase sin tope de gasto o un
  servidor de presencia propio (ver la auditoría).

## Rama memorial-esencial: estación, auroras, botones y planetitas

- `auroras.js`: cortinas más altas, resplandor ancho y `gain`. En la Tierra se ven en todo el mapa las noches despejadas; `env.aurora` indica que se ha elegido el tiempo «Aurora».
- `interfaz-clara.js`: botones de cristal con el nombre dentro y los tres de arriba en una sola pastilla.
- `planetas-detalle.js`: Brío (sendero con lomas, vallas y refugio) y Ocaso (cielo de atardecer y farolillos por visita, guardados en `ocaso-farolillos`).

## Rama `duet/cuevas`: lugares para explorar (`E.lugares`)

`src/plugins/cuevas.js` lleva un pequeño motor para sitios cerrados que se recorren a pie, igual que
la Estación Espacial: el paseante sigue en la Tierra, en el aire y lejos de todo, sobre una cubierta
(`lv.deck` con techo), y el juego dibuja la escena del plugin (`E._alt`, encadenado con el de la
estación) con el nombre de la sala (`E._place`).

- `E.lugares.add({ id, nombre, origen, entrada, salas, tuneles, luces, ambiente, sonido, acciones, construir })`:
  cada sala es una cúpula de roca con su rectángulo pisable y cada túnel un medio tubo entre dos
  salas; con `abierto: true` no hay paredes (bajo el agua la niebla hace de pared). Al llegar al
  borde de un rectángulo se pasa al de al lado si se camina hacia él.
- `E.lugares.go(id)`, `leave()`, `on`, `id`, `sala`, `tris`, `local()`, `rects()` y `pisar(rect, [x, z], cara)`
  (para pruebas automáticas).
- Un lugar con `libre` (lo usa `fondos-aldea`) no va por rectángulos: `lv.deck({ ..., libre })` pregunta al plugin
  por el suelo (`suelo(p)`), si se cabe (`puede(p)`), qué tapa la cámara (`tapa(x, y, z)`), la altura al nadar
  (`nadar(sube, dt, anda, f)`), la postura (`peso`) y, si quiere, el encuadre de la cámara (`encuadre`). Se prueba con `node pruebas/aldea.mjs`.
- Evento del bus `cuevas` → `{ id, dentro }` al entrar y salir.
- Guarda en el navegador `cuevas:visitas` y `cuevas:velas-moura`.
- Único cambio en `src/evergrove.js` (marcado `// Cuevas:`): el aviso de «no se vuela» pregunta antes a
  `Evergrove._noFly?.()`, para que dentro de una cueva no diga que se está en la estación.

## Registro de cambios

Al publicar cualquier cosa, añade una línea en `CAMBIOS.md` (el formato está arriba del archivo) y vuelve a construir.
Es lo que se ve en Ajustes → «Cambios» y en `#cambios`; vale para cualquiera que trabaje en el repositorio.
