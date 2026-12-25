# El filtro que opina (apagado)

Ayuda a quien revisa: mira los textos y las fotos de cada recuerdo por revisar y dice «nada raro», «dudas» o «no lo publicaría», con el motivo. **No publica, devuelve ni retira nada.** Solo ve recuerdos que alguien ha pedido hacer públicos.

## Cómo va
1. Quien revisa abre `#revisar`. La página pide opinión de los pendientes que no la tengan, uno a uno.
2. `supabase/functions/opinar` pide el recuerdo con la sesión de quien revisa (sin llave maestra), lo manda al moderador de OpenAI (`omni-moderation-latest`) y guarda la opinión para esa versión.
3. Si algo falla, no hay opinión y se revisa a mano. Al decidir, se suma si coincidió; no se guarda de quién era.

No sabe si en la foto hay una mascota o una persona, y el sonido no lo escucha: lo avisa.

## Para encenderlo (nada de esto está hecho)
1. Aplicar `supabase/migrations/20261226000000_evergrove_opinion.sql`.
2. Desplegar la función `opinar` (con comprobación de sesión, como viene de fábrica).
3. Dani crea la clave en platform.openai.com y la guarda él en Supabase → Edge Functions → Secrets, con el nombre `OPENAI_API_KEY`. Nunca en el repositorio ni en un chat.
4. `"opina": true` en `recuerdos` de `evergrove.config.json`, compilar y publicar. La página de privacidad lo explica sola.

Para apagarlo basta `"opina": false`. Para quitarlo del todo, las órdenes están al principio de la migración.

Pruebas: `node pruebas/opinar.mjs` (la función) y `node pruebas/nube.mjs` (la pantalla). Todo con servidores de mentira.
