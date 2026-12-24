# Pruebas automáticas de Evergrove

Arrancan el juego y recorren lo principal, en **móvil (390 × 844, táctil)** y en
**escritorio (1280 × 800)**:

| Escenario | Qué comprueba |
| --- | --- |
| `arranque` | Termina de cargar, dibuja fotogramas, arrancan los plugins y se ven Mapa, Recuerdos, Ajustes, Crear su recuerdo y Volar. En el navegador, además, que esos botones se puedan tocar (dentro de la pantalla y sin nada encima). |
| `recuerdo` | «Crear su recuerdo» en sus tres pasos: no deja seguir sin nombre, guarda nombre, especie, forma, piedra y palabras, y lo coloca cerca. |
| `mapa` | Abre el mapa, viaja a Belesar y a Burgueira desde sus botones y se cierra. |
| `ajustes` | En «A tu ritmo» baja la calidad y activa «Reducir movimiento»; al volver a abrir la página se recuerdan. |
| `volar` | Despega, sube, avanza volando y aterriza (en el móvil con los botones «Volar» y «Aterrizar» y la palanca táctil). |
| `casa-burgueira`, `casa-belesar`, `casa-eiras` | Llega a la puerta de una casa, aparece «Entrar · …», entra, encuentra «Salir a la calle» y sale junto a la puerta. |
| `puente` | Cruza andando el puente de Belesar de punta a punta sin caer al río (en el móvil, al revés). |

Todos los datos son ficticios («Toby (prueba)») y la página de prueba no tiene red: no se
conecta a Supabase ni a nada de fuera.

## Dos maneras de ejecutarlas

Antes hay que construir `index.html` (no hace falta subirlo):

```sh
npm i --no-save esbuild && node tools/build.mjs
```

**Sin navegador** (rápidas, unos 3 minutos; no pintan nada, pero ejecutan todo el juego y la
interfaz con un WebGL de mentira):

```sh
npm i --no-save jsdom
node pruebas/sin-navegador.mjs
```

**En un navegador de verdad** (Chromium; aquí se compilan los sombreadores, se aplica el CSS
del móvil y se pulsa con el ratón o con el dedo):

```sh
npm i --no-save playwright && npx playwright install chromium
node pruebas/navegador.mjs
```

Se puede pedir solo una parte: `node pruebas/navegador.mjs casa puente --movil`.
Con `EVERGROVE_VER=1` se abre la ventana del navegador para mirar. Las esperas se miden en
tiempo de juego, así que valen aunque el equipo vaya a pocos fotogramas por segundo; para que
vaya más rápido se puede empezar con la calidad baja: `EVERGROVE_CALIDAD=low` (así se hace en
GitHub, donde el WebGL es por software). Con `EVERGROVE_DPR=0.5` se pinta con la mitad de
píxeles sin cambiar la maquetación (en GitHub se hace en escritorio).

El resultado sale en pantalla con ✓ o ✗ y el motivo, y se guarda en `pruebas/resultados/`
(un `.json` por motor y, en el navegador, una captura por escenario). Esa carpeta no se sube.

**La nube, con un servidor de mentira** (`node pruebas/nube.mjs`, con Playwright): desactivar Amigos no toca la
identidad ni los recuerdos, la revisión enseña el retrato público y las fotos no se suben unas encima de otras.

## En GitHub

`.github/workflows/pruebas.yml` las ejecuta solas (las dos maneras) al subir una rama `duet/…`
o al abrir una petición de cambios, y a mano desde la pestaña *Actions*. El navegador se reparte
en seis tandas a la vez (móvil y escritorio × pantallas, casas y puente) y tarda unos 30 minutos. Las capturas quedan
como «artefacto» de cada ejecución. En un repositorio público no cuesta nada. No publica la web.

## Añadir una prueba

Los recorridos están en `pruebas/escenarios.mjs`, escritos una sola vez para los dos motores
(la lista de órdenes está al principio del archivo). Para comprobar algo del juego se usa lo que
ya ofrece `Evergrove.api` (`lv.player()`, `lv.houses()`, `lv.bridges()`, `memorials.mine()`…).
