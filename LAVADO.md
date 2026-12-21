# Rama evergrove-lavado

Esta rama guarda el código de Evergrove en un formato legible y editable:

- `src/evergrove.js`: el código del juego (formateado a partir de la versión publicada en main).
- `src/shell.html`: la página sin el script.
- `tools/build.mjs`: vuelve a generar `index.html` (minifica el script e inserta su huella en la política de seguridad de la página).

Para construir: `npm i --no-save esbuild && node tools/build.mjs`.

Los cambios de esta rama están anotados con comentarios `// Lavado:` en `src/evergrove.js`, para poder trasladarlos a otra versión si main cambia.
