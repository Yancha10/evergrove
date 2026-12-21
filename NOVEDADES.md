# Novedades de la rama `evergrove-mejoras`

Resumen para probar y para quien siga trabajando en el código (ver también `LAVADO.md`).

## Arreglos
- La escalera al piso de arriba funciona en todas las casas de dos plantas y en la iglesia
  (los muebles tapaban el hueco). Al pie aparece «Subir al piso de arriba» o «Subir por la
  escalera», y arriba «Bajar por la escalera».

## Con otras personas
- **Chat de cercanía** (botón «Charlar»): hablas por escrito con quien esté a menos de 40 m.
  Se ven sus figuras andando, o un farolillo si están en otra zona. Filtro de enlaces,
  teléfonos y tacos, límite de mensajes, silenciar a alguien, frases rápidas, campanita
  opcional y el botón indica cuánta gente hay cerca.
- **Saludar** a quien tienes al lado (tu paseante hace el gesto).
- **Voz de cercanía** (experimental, en «A tu ritmo»): mantén pulsado para hablar con quien
  esté a menos de 20 m; la música baja mientras alguien habla.
- **Momentos compartidos**: los pájaros de papel, las luciérnagas y las velas de San Pedro
  los ve quien esté cerca.
- **Enlace a un sitio**: «···» del chat → «Copiar enlace a este sitio» para quedar en un punto.
- Para que funcione entre personas de verdad hace falta conectar Supabase (ver `LAVADO.md`).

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
