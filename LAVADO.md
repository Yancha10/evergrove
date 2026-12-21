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
- Limpieza de identidades anónimas viejas (no es automática en Supabase):
  `delete from auth.users where is_anonymous and created_at < now() - interval '90 days';`
