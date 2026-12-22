# Rendimiento en un móvil modesto (rama `duet/rendimiento`)

## Cómo se mide

`node --expose-gc tools/medir-rendimiento.mjs index.html` (después de `node tools/build.mjs`).

Corre el juego sin navegador, como `tools/comprobar-arranque.mjs`, con una pantalla de móvil
(360 × 780, densidad 2,6, Android con 4 GB y 8 núcleos, por lo que el juego elige calidad
media) y un WebGL de mentira que cuenta lo que se le pide a la tarjeta gráfica. Recorrido:
arranque, quieto y andando en casa, ir a Belesar y andar, cruzar el puente de Belesar, ir a
As Eiras y andar, ir a Burgueira y andar.

- Los tiempos son de JavaScript en el ordenador de pruebas **multiplicados por 4**, que es lo
  que usa Chrome para simular un móvil de gama media. Son una estimación.
- No mide el trabajo real de la tarjeta gráfica ni de su driver; por eso se cuentan las
  llamadas de dibujo y los triángulos.
- La memoria gráfica es una estimación a partir de lo que se sube (búferes y texturas).
- `--perfil=escritorio` mide un portátil (calidad alta, sin multiplicar).
- `--huella=archivo.json` guarda una huella del suelo y la hierba ya hechos, para comprobar
  que un cambio no altera lo que se ve.

## Antes y después (móvil, media de dos pasadas)

| Medida | `main` | Esta rama |
| --- | --- | --- |
| Peor fotograma al ir a Belesar | 21,1 s | 4,6 s |
| Peor fotograma al ir a As Eiras | 13,0 s | 2,2 s |
| Peor fotograma al ir a Burgueira | 11,5 s | 3,1 s |
| Peor fotograma andando en casa | 0,83 s | 0,25 s |
| Fotogramas de más de 50 ms andando en casa | 15 | 5 |
| Peor fotograma cruzando el puente de Belesar | 0,41 s | 0,15 s |
| Fotogramas de más de 50 ms cruzando el puente | 15 | 1 |
| Fotogramas de más de 100 ms durante el arranque | 38 | 2 |
| Primer fotograma | 11,2 s | 10,8 s |
| Paisaje de casa completo | 28 s | 33 s |
| Fotograma típico andando | 20 ms | 27 ms |
| Memoria JavaScript al final | 43 MB | 44 MB |
| Memoria gráfica estimada al final | 46 MB | 46 MB |
| Llamadas de dibujo en casa | 289 | 284 |

Descarga: 880 KB comprimida (unos 5 s con 4G lento), igual en las dos.

## Las cinco causas y qué se ha hecho

1. **Ir a un pueblo hacía todo el suelo de golpe** (unas 225 piezas en un solo fotograma). Ahora,
   tras un salto largo, el suelo entra poco a poco como al abrir el juego: lo de alrededor al
   momento y el resto en los fotogramas siguientes, tapando antes los huecos que afinando.
2. **Cada pieza de suelo de mucho detalle se hacía entera** (0,6–1 s en un móvil). Ahora se hace a
   trozos (media fila cada vez) dentro del tiempo que tiene cada fotograma.
3. **La hierba se hacía de golpe** cada vez que se cruzaban 12 m. Ahora entra a ratos, también
   a trozos, salvo la de debajo de los pies.
4. **Las casas de un pueblo entraban todas a la vez al llegar** (todas las de 45 m, y todas las
   del pueblo si venías de casa). Ahora entran al momento las de 22 m y las demás de una en una.
5. **Cálculos de golpe la primera vez**: las luces de Nadal miraban cada bombilla contra todas las
   casas (ahora con una rejilla, mismo resultado) y los cierres de granito de toda la parroquia se
   calculaban al llegar al primer pueblo (ahora se adelantan en los ratos libres, plugin `rendimiento`).

Comprobado con `--huella`: las 212 piezas de suelo y las 50 de hierba salen idénticas a `main`.

## Lo que cambia en el código

- `src/plugins/rendimiento.js` (nuevo) y `tools/medir-rendimiento.mjs` (nuevo).
- `src/evergrove.js`, cambios pequeños marcados con `// Rendimiento`: `sk` y `ck` se pueden hacer a
  trozos (siguen devolviendo la pieza entera igual que antes), cola de trabajo en el suelo,
  casas con tiempo tasado, `lvCierres` a ratos y el gancho `lv.warm()`.
- `src/plugins/nadal-aldeas.js`: `insideAny` con rejilla.

## Lo que queda

- Al llegar a un pueblo aún hay un fotograma de 2–5 s: casas muy grandes (una de Belesar tarda
  0,3 s sola), los muros de O Campo y lo que montan `rio-vida`, `aldea-detalle` y `nadal-aldeas`.
- Durante unos segundos tras llegar hay más tirones pequeños (50–100 ms) que antes, mientras
  entran las casas de una en una. A cambio, desaparece el gran parón.
- El arranque sigue tardando unos 11 s en un móvil modesto: casi todo es montar la escena de casa
  (`ro`), no leer el script.
- Unas 280 llamadas de dibujo y 730.000 triángulos en casa con calidad media; en un móvil de gama
  baja eso limita los fotogramas por segundo y no se ha tocado.
