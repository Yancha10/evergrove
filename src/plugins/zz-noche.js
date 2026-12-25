// Plugin: noche
// ------------------------------------------------------------------------------
// Un solo aspecto para todas las ventanas, el de la ficha de cada recuerdo: azul de noche, letras
// crema y dorado para lo elegido y lo importante. Solo cambia colores; las medidas y los sitios
// están en menus.js. Con «Más contraste» no se aplica: ahí manda accesibilidad.js.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `noche`,
    setup() {
      if (typeof document === `undefined` || !document.head) return;
      const H = `html:not(.lv-contraste)`,
        D = `${H} dialog[open]`,
        T = `${H} .taller`,
        P = `${H} :is(dialog[open],.taller)`;
      const css = document.createElement(`style`);
      css.textContent = `
${P}{--ink:#f7ecd4;--paper:#13233b;--pale:#1d3350;--line:#ffffff2b;--forest:#e9c57c;--gold:#e9c57c;color:#f7ecd4!important;color-scheme:dark}
${D}{background:radial-gradient(130% 75% at 50% 30%,#2a4463,#13233b 52%,#0a1424)!important;box-shadow:0 24px 80px #000a,inset 0 0 0 1px #e9c57c55!important}
${H} dialog::backdrop{background:#060d1a8c}
${T}{background:linear-gradient(#1f3653f5,#0e1a2df7)!important;box-shadow:0 18px 50px #0009,inset 0 0 0 1px #e9c57c55!important}
${P} :is(h2,.taller-head strong){color:#f3d592!important}
${P} :is(h3,h4,summary,.chip-title,.mn-campo,legend){color:#e9c57c!important;opacity:1!important}
${P} :is(p,li,label,dt,dd,time,em,blockquote,output){color:inherit}
${P} :is(.muted,.fineprint,.kicker,.kind,.dates,.lv-que,.match-note,small,.credit-map){color:#c9d3e2!important;opacity:1!important}
${P} a{color:#f3d592!important}
${D}>:is(.close,.mn-volver){background:#ffffff1f!important;color:#fff!important}
${D} .mn-pie{color:#f3d592}
/* fichas, tarjetas y botones */
${P} :is(button.line,.mn-ficha,.mn-ops>button,.lv-chips>button,.look-chips>button,.look-chips button,.vault-chips>button,.vault-tabs>button,.lv-carta,.match,.maplist button,.map-switch,.photo-drop,.lv-shape button,.mn-fila,.guest-notes button,.lv-rapidos button){background:#ffffff14!important;border:1px solid #ffffff26!important;color:#f7ecd4!important;box-shadow:none!important}
${D} .matches>.match{background:none!important;border:0!important}
${D} .mn-fila{background:none!important;border-width:0 0 1px!important}
${P} :is(button.line,.mn-ficha,.lv-carta,.maplist button,.look-chips button,.mn-ops>button,.lv-chips>button):hover{background:#ffffff24!important}
${P} :is(button.primary,.mn-ops>button[aria-pressed=true],.lv-chips>button.on,.look-chips button.on,.vault-chips>button.on,.vault-chips>button.primary,.taller-tabs button.on,.outfit-tabs>button.primary,.outfit-tabs>button.on,.outfit-tabs>button[aria-pressed=true],.mn-tabs button[aria-pressed=true],.lv-piso){background:#e9c57c!important;border-color:#e9c57c!important;color:#16233a!important}
${P} :is(button.primary,.lv-piso) :is(span,small,input){color:#16233a!important}
${P} button:disabled{opacity:.5}
${P} :is(.outfit-tabs,.taller-tabs,.mn-tabs){background:#ffffff12!important}
${P} :is(.outfit-tabs>button:not(.primary):not(.on),.taller-tabs button:not(.on),.mn-tabs button:not([aria-pressed=true])){background:none!important;border-color:#0000!important;color:#f7ecd4!important}
/* recuadros con sus cosas dentro */
${P} :is(.lv-rc,.guestbook,.companion-choice,.songbook-box,.lv-aviso,details.story,.notice){background:#ffffff0d!important;border:1px solid #ffffff1f!important;color:#f7ecd4!important}
${P} :is(.guestbook,.lv-rc,.companion-choice){padding:16px!important}
/* escribir */
${P} :is(input:not([type=range],[type=checkbox],[type=color],[type=file],[type=radio]),textarea,select){background-color:#ffffff17!important;border:1px solid #e9c57c66!important;color:#fff!important;outline-color:#e9c57c}
${P} .lv-piso input{background:none!important;border:0!important}
${P} select option{background:#13233b;color:#f7ecd4}
${P} ::placeholder{color:#ffffffa6!important;opacity:1}
${P} :is(.search,.vault-search){background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23e9c57c' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='6.5'/%3E%3Cpath d='M15.5 15.5L21 21'/%3E%3C/svg%3E")!important}
${P} input[type=range]{accent-color:#e9c57c}
${D} .toggle input[type=checkbox]{background:#ffffff33!important}${D} .toggle input[type=checkbox]:checked{background:#e9c57c!important}
${D} .mn-hoja .toggle,${D} .guest-notes li,${D} .vault-list li{border-color:#ffffff1f!important}
/* dibujos redondos */
${P} :is(.lv-especie img,.lv-carta>img,.lv-carta .thumb,.match .thumb,.portrait){box-shadow:0 0 0 2px #13233b,0 0 0 3px #e9c57c99!important}
${D} .lv-especie{color:#f7ecd4!important}${D} .lv-especie[aria-pressed=true]{background:#e9c57c26!important}${D} .lv-especie[aria-pressed=true] img{box-shadow:0 0 0 2px #13233b,0 0 0 5px #e9c57c!important}
${D} .mn-ficha svg{stroke:#16233a}
${D} .outfitter .mannequin{background:radial-gradient(90% 90% at 50% 40%,#34547a,#1a2e49)!important}
${D} .outfitter .mannequin .spin{background:#ffffff1a!important;border:1px solid #ffffff33!important;color:#fff!important}
${D} .map{border-radius:18px;overflow:hidden;box-shadow:0 0 0 1px #e9c57c55}
${P} :is(.lv-cam-pie,.lv-cam-pie *,.no,.no *){opacity:1!important;color:#c9d3e2!important}
${D} .mn-hoja>button:not(.mn-fila){background:#ffffff14!important;border:1px solid #ffffff26!important;color:#f7ecd4!important;box-shadow:none!important}
${D} .mn-fila{border-radius:0!important;color:#f7ecd4!important}
${D} .outfitter .mannequin .spin{border-radius:14px!important;right:8px!important}
${D} .finder-area{align-items:center;gap:8px}${D} select:not([aria-hidden]){border-radius:14px!important;min-height:44px;padding:0 14px!important}
${P} :focus-visible,${H} .hud :focus-visible{outline-color:#f3d592!important}
${D}>section>:is(p,blockquote,details){text-align:center}${D}>section>details>p{text-align:center}
/* ---- encima del paisaje: los botones y las tarjetas ---- */
${H} .hud.hud.hud header nav button.tool{background:none!important}
${H} .hud{--n:#13233bb8;--b:#e9c57c66}
${H} .hud header nav,${H} .hud :is(.tool,.action):not(.lv-crear){background:var(--n)!important;border-color:var(--b)!important;color:#fbf1da!important}
${H} .hud header nav{box-shadow:inset 0 0 0 1px var(--b)}
${H} .hud.hud.hud header nav button:is(.tool,.bare,button){background:none!important;border-color:#0000!important;box-shadow:none!important}
${H} .hud :is(.tool,header nav,.action) svg{color:#f3d592}
${P} :is(.lv-formas,.lv-crea-formas) img:not([src]){background:#ffffff14!important}
${H} .hud .action{background:#13233be0!important}
${H} .hud .lv-crear{background:#e9c57ceb!important;border-color:#f6dea0!important;color:#16233a!important;text-shadow:none!important}
${H} .hud .lv-crear :is(svg,span){color:#16233a!important}
${H} .hud .stick{border-color:#f3d592b3!important;background:#13233b4d!important}${H} .hud .stick>div{background:#f7ecd4!important}
${H} :is(.lv-nichos,.lv-girar){background:#13233be6!important;box-shadow:0 6px 20px #0006,inset 0 0 0 1px #e9c57c66!important}
${H} :is(.lv-nicho-f,.lv-gira){color:#f3d592!important}
${H} .lv-girar .line{background:#ffffff1f!important}${H} .lv-girar .line,${H} .lv-girar .line *{color:#fbf1da!important}${H} .lv-girar .primary{background:#e9c57c!important;color:#16233a!important}
${H} .notice:not(dialog *){background:#13233bf2!important;color:#fbf1da!important;box-shadow:0 8px 26px #0006,inset 0 0 0 1px #e9c57c66!important}
${H} :is(.lv-tarjeta,.lv-am,.lv-chat-card,.lv-chat-form,.lv-chat-line,.lv-sit-card,.lv-jd-momento){--ink:#f7ecd4;--paper:#13233b;background:linear-gradient(#1f3653fa,#0f1c31fa)!important;color:#f7ecd4!important;color-scheme:dark;box-shadow:0 14px 44px #0008,inset 0 0 0 1px #e9c57c55!important}
${H} :is(.lv-tarjeta,.lv-am,.lv-sit-card,.lv-jd-momento,.lv-chat-card) :is(h2,h3,h4,strong){color:#f3d592!important}
${H} :is(.lv-tarjeta,.lv-am,.lv-chat-card,.lv-chat-form,.lv-sit-card,.lv-jd-momento) button{background:#ffffff17!important;border:1px solid #ffffff2b!important;color:#f7ecd4!important}
${H} :is(.lv-tarjeta,.lv-am,.lv-chat-card,.lv-chat-form,.lv-sit-card,.lv-jd-momento) button:is(.primary,[aria-pressed=true],[aria-selected=true],.on){background:#e9c57c!important;border-color:#e9c57c!important;color:#16233a!important}
${H} :is(.lv-tarjeta,.lv-am,.lv-chat-card,.lv-chat-form,.lv-sit-card,.lv-jd-momento) button.primary *{color:#16233a!important}
${H} .lv-am{font-family:DM,system-ui,sans-serif!important;padding-top:4px}${H} .lv-am header{position:static!important;inset:auto!important;width:auto!important;background:none!important;padding:8px 14px 4px!important;margin:0!important}
${H} .lv-am header h3{font:500 1.2rem Fraunces,Georgia,serif!important}${H} .lv-am button{min-height:44px;font-weight:600}
${H} .lv-am .row:has(>button+button):not(:has(>span,>input)){display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
${H} :is(.lv-chat,.lv-sit-card){font-family:DM,system-ui,sans-serif!important}
${H} .lv-am .msg{background:#ffffff1f!important}${H} .lv-am .msg.mine{background:#e9c57c!important;color:#16233a!important}
${H} .lv-jd.abierto{background:linear-gradient(#1f3653fa,#0f1c31fa)!important;color:#f7ecd4!important;box-shadow:0 14px 44px #0008,inset 0 0 0 1px #e9c57c55!important}
${H} .lv-jd .lv-jd-b{background:#13233be0!important;color:#fbf1da!important;box-shadow:inset 0 0 0 1px #e9c57c55!important}${H} .lv-jd.abierto .lv-jd-b{background:#ffffff17!important}${H} .lv-jd .lv-jd-b.on{background:#e9c57c!important;color:#16233a!important}
${H} .lv-jd :is(h2,h3,strong){color:#f3d592}
${H} .lv-tarjeta .cerrar{background:none!important;border:0!important}
${H} .lv-tarjeta .botones{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
${H} .lv-tarjeta .pasos i{background:#ffffff2b}${H} .lv-tarjeta .pasos i.on{background:#e9c57c}
${H} :is(.lv-am,.lv-chat-card,.lv-chat-form) :is(input,textarea,select){background:#ffffff17!important;border:1px solid #e9c57c66!important;color:#fff!important}
${H} :is(.lv-am,.lv-chat-card,.lv-chat-form) ::placeholder{color:#ffffffa6!important;opacity:1}
${H} :is(.lv-am,.lv-chat-card,.lv-tarjeta) :is(small,.muted){color:#c9d3e2!important;opacity:1!important}
${D} :is(.credit-map,.credit-map *){text-shadow:none!important}`;
      document.head.append(css);
    },
  });
})();
