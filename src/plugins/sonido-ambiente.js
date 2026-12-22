// Plugin: sonido ambiente
// ------------------------------------------------------------------------------
// Sonidos de fondo hechos al vuelo con Web Audio, sin archivos de sonido:
//   · agua del Miño: rumor del río en el cañón de Belesar y chapoteo suave en el Baixo
//     Miño, más fuerte cuanto más cerca del agua (también cuenta la altura);
//   · de noche en la Tierra, coro de grillos en los campos y ranas cerca del agua;
//   · de día, algún mirlo y de vez en cuando un cuco; gaviotas lejanas por As Eiras y
//     la parte baja del río;
//   · en los planetas, viento muy bajito con un carácter distinto en cada uno (siseo
//     fino en Marte, rugido grave en los gigantes gaseosos).
// Va por el canal de ambiente del propio juego (lv.audio), así que sigue el volumen de
// «Ambiente», el silencio y las pausas sin hacer nada más. Si el sonido está apagado,
// no suena nada. Con «Reducir movimiento», las rachas de viento son más tranquilas.
// Coste: unos veinte nodos de audio, un búfer de ruido hecho una vez, y los volúmenes
// se recalculan diez veces por segundo como mucho.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `sonido-ambiente`,
    setup(E) {
      const lv = E.api?.lv;
      if (!lv?.audio) return;
      const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
      const rnd = Math.random;
      const EIRAS = { x: 1550, z: 4850 };
      const PLANETAS = {
        // frecuencia del filtro de banda, Q, paso bajo final, volumen, velocidad de las rachas
        mercury: [160, 0.5, 400, 0.025, 0.05],
        venus: [220, 0.6, 600, 0.11, 0.08],
        mars: [3600, 0.55, 9000, 0.05, 0.22],
        jupiter: [70, 0.7, 180, 0.16, 0.05],
        saturn: [85, 0.7, 210, 0.15, 0.06],
        uranus: [420, 1.6, 1200, 0.06, 0.11],
        neptune: [300, 1.1, 900, 0.08, 0.16],
        ceres: [140, 0.5, 350, 0.015, 0.04],
        pluto: [260, 1.2, 700, 0.03, 0.06],
      };

      // Puntos del agua: Baixo Miño, río del cañón de Belesar y embalse.
      // Cada punto: x, z, nivel del agua, media anchura, tipo (0 río que corre, 1 agua mansa)
      let pts = null;
      function buildPoints() {
        const a = [];
        for (const r of lv.river?.() ?? []) a.push(r.x, r.z, r.wl, r.hw, r.hw > 70 ? 1 : 0);
        const D = globalThis.__LV_RS;
        if (D) {
          const rows = (runs) => {
            const m = new Map();
            for (let q = 0; q < runs.length; q += 3) {
              const o = m.get(runs[q]);
              (!o || runs[q + 2] > o[1]) && m.set(runs[q], [runs[q + 1], runs[q + 2]]);
            }
            return m;
          };
          for (const [i, [c, n]] of rows(D.rivRuns)) a.push(3600 + (c + (n - 1) / 2) * D.step, 300 + i * D.step, D.riv, (n * D.step) / 2, 0);
          // el embalse: uno de cada dos tramos basta, es agua quieta
          for (const [i, [c, n]] of rows(D.resRuns)) i % 2 || a.push(3600 + (c + (n - 1) / 2) * D.step, 300 + i * D.step, D.res, (n * D.step) / 2, 1);
        }
        pts = new Float32Array(a);
      }
      // Distancia al agua más cercana (horizontal hasta la orilla y la mitad de la altura)
      function nearWater(x, y, z) {
        if (!pts) buildPoints();
        let best = 1e9,
          calm = 0,
          hw = 0;
        for (let k = 0; k < pts.length; k += 5) {
          const dx = pts[k] - x,
            dz = pts[k + 1] - z;
          if (Math.abs(dx) > 900 || Math.abs(dz) > 900) continue;
          const h = Math.max(0, Math.hypot(dx, dz) - pts[k + 3]),
            v = Math.max(0, y - pts[k + 2]) * 0.5,
            d = Math.hypot(h, v);
          d < best && ((best = d), (calm = pts[k + 4]), (hw = pts[k + 3]));
        }
        return { d: best, calm, hw };
      }

      // Grafo de audio (se monta en el primer fotograma con el sonido activado).
      let A = null;
      function build(ctx, out) {
        const sr = ctx.sampleRate,
          buf = ctx.createBuffer(1, (sr * 3) | 0, sr),
          ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = rnd() * 2 - 1;
        const gain = (v, to) => {
          const g = ctx.createGain();
          g.gain.value = v;
          to && g.connect(to);
          return g;
        };
        const filt = (type, f, q, to) => {
          const b = ctx.createBiquadFilter();
          b.type = type;
          b.frequency.value = f;
          b.Q.value = q;
          to && b.connect(to);
          return b;
        };
        const noise = (to, off) => {
          const s = ctx.createBufferSource();
          s.buffer = buf;
          s.loop = !0;
          s.connect(to);
          s.start(0, off);
          return s;
        };
        const bus = gain(1, out);
        // Río que corre: cuerpo grave y gorgoteo medio
        const rush = gain(0, bus),
          babble = gain(0, bus),
          babbleF = filt(`bandpass`, 2400, 1.3, babble);
        noise(filt(`bandpass`, 850, 0.45, rush), 0);
        noise(babbleF, 1.1);
        // Agua mansa: chapoteo muy grave que sube y baja
        const lap = gain(0, bus);
        noise(filt(`lowpass`, 420, 0.7, lap), 2.2);
        // Viento de los planetas
        const wind = gain(0, bus),
          windLP = filt(`lowpass`, 400, 0.5, wind),
          windBP = filt(`bandpass`, 200, 0.6, windLP);
        noise(windBP, 0.6);
        // Coro de grillos: dos portadoras agudas con pulsos rápidos agrupados en cantos
        const crickets = gain(0, bus);
        const cricket = (f, pulse, chirp) => {
          const c = ctx.createOscillator(),
            amp = gain(0.5),
            grp = gain(0.5, crickets),
            l1 = ctx.createOscillator(),
            l1g = gain(0.5, amp.gain),
            l2 = ctx.createOscillator(),
            l2g = gain(0.5, grp.gain);
          c.frequency.value = f;
          l1.type = l2.type = `square`;
          l1.frequency.value = pulse;
          l2.frequency.value = chirp;
          c.connect(amp);
          amp.connect(grp);
          l1.connect(l1g);
          l2.connect(l2g);
          c.start();
          l1.start();
          l2.start();
        };
        cricket(4650, 29, 1.7);
        cricket(4380, 33, 2.3);
        const ev = gain(1, bus); // llamadas sueltas (ranas, pájaros, gaviotas)
        A = { ctx, bus, rush, babble, babbleF, lap, wind, windLP, windBP, crickets, ev, planet: null };
      }
      const to = (p, v, tau = 0.6) => p.setTargetAtTime(v, A.ctx.currentTime, tau);
      const pan = (v) => {
        if (!A.ctx.createStereoPanner) return A.ev;
        const p = A.ctx.createStereoPanner();
        p.pan.value = v;
        p.connect(A.ev);
        return p;
      };
      // Nodo de vida corta: oscilador y volumen que van a «dest»; al terminar se
      // desconectan ellos y los nodos de «chain» (filtros y paneo de esa llamada).
      function voice(type, dest, t0, dur, chain = []) {
        const o = A.ctx.createOscillator(),
          g = A.ctx.createGain();
        o.type = type;
        g.gain.value = 0;
        o.connect(g);
        g.connect(dest);
        o.start(t0);
        o.stop(t0 + dur + 0.05);
        o.onended = () => {
          o.disconnect();
          g.disconnect();
          for (const n of chain) n !== A?.ev && n.disconnect();
        };
        return [o, g];
      }
      // Rana: dos o tres pulsos roncos («cro-ac»)
      function frog(level, delay = 0) {
        const t = A.ctx.currentTime + 0.02 + delay,
          n = 2 + ((rnd() * 2) | 0),
          f0 = 95 + rnd() * 70,
          bp = A.ctx.createBiquadFilter();
        bp.type = `bandpass`;
        bp.frequency.value = 650 + rnd() * 400;
        bp.Q.value = 2.5;
        const pn = pan(rnd() * 1.4 - 0.7);
        bp.connect(pn);
        const [o, g] = voice(`sawtooth`, bp, t, n * 0.09 + 0.1, [bp, pn]);
        for (let i = 0; i < n; i++) {
          const s = t + i * 0.09;
          o.frequency.setValueAtTime(f0, s);
          o.frequency.linearRampToValueAtTime(f0 * 1.25, s + 0.05);
          g.gain.setValueAtTime(0, s);
          g.gain.linearRampToValueAtTime(0.11 * level, s + 0.012);
          g.gain.linearRampToValueAtTime(0, s + 0.06);
        }
      }
      // Mirlo: una frase corta de silbidos que bajan y suben
      function blackbird(level) {
        let t = A.ctx.currentTime + 0.02;
        const dest = pan(rnd() * 1.6 - 0.8),
          n = 3 + ((rnd() * 4) | 0),
          base = 1500 + rnd() * 700;
        const [o, g] = voice(`sine`, dest, t, n * 0.21 + 0.1, [dest]);
        for (let i = 0; i < n; i++) {
          const d = 0.08 + rnd() * 0.1,
            f = base * (0.8 + rnd() * 0.8);
          o.frequency.setValueAtTime(f, t);
          o.frequency.exponentialRampToValueAtTime(f * (0.75 + rnd() * 0.6), t + d);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.03 * level, t + 0.015);
          g.gain.linearRampToValueAtTime(0, t + d);
          t += d + 0.03 + rnd() * 0.08;
        }
      }
      // Cuco lejano: dos notas que bajan, filtradas como si vinieran del monte
      function cuckoo(level) {
        const t = A.ctx.currentTime + 0.02,
          lp = A.ctx.createBiquadFilter();
        lp.type = `lowpass`;
        lp.frequency.value = 1400;
        const pn = pan(rnd() * 1.2 - 0.6);
        lp.connect(pn);
        const [o, g] = voice(`sine`, lp, t, 1.3, [lp, pn]);
        for (const [s, f] of [
          [0, 690],
          [0.42, 560],
        ]) {
          o.frequency.setValueAtTime(f, t + s);
          g.gain.setValueAtTime(0, t + s);
          g.gain.linearRampToValueAtTime(0.03 * level, t + s + 0.03);
          g.gain.linearRampToValueAtTime(0, t + s + 0.3);
        }
      }
      // Gaviotas: dos a cuatro «quiau» que suben y caen; lejos, más apagadas
      function gulls(level, far) {
        const t0 = A.ctx.currentTime + 0.02,
          n = 2 + ((rnd() * 3) | 0),
          lp = A.ctx.createBiquadFilter(),
          bp = A.ctx.createBiquadFilter();
        lp.type = `lowpass`;
        lp.frequency.value = 3200 - far * 2200;
        bp.type = `bandpass`;
        bp.frequency.value = 1500;
        bp.Q.value = 1.2;
        bp.connect(lp);
        const pn = pan(rnd() * 1.6 - 0.8);
        lp.connect(pn);
        const [o, g] = voice(`sawtooth`, bp, t0, n * 0.42 + 0.2, [bp, lp, pn]);
        for (let i = 0; i < n; i++) {
          const t = t0 + i * (0.34 + rnd() * 0.12),
            f = 950 + rnd() * 250;
          o.frequency.setValueAtTime(f, t);
          o.frequency.linearRampToValueAtTime(f * 1.6, t + 0.07);
          o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.3);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.05 * level, t + 0.03);
          g.gain.linearRampToValueAtTime(0.03 * level, t + 0.15);
          g.gain.linearRampToValueAtTime(0, t + 0.3);
        }
      }

      // Cada fotograma: volúmenes como mucho diez veces por segundo.
      let acc = 0,
        clock = 0,
        nextFrog = 0,
        nextBird = 0,
        nextGull = 0;
      E.bus.on(`frame`, ({ dt, env, player: p }) => {
        acc += dt ?? 0.016;
        if (acc < 0.1) return;
        const step = acc;
        acc = 0;
        const io = lv.audio();
        if (!io || io.ctx.state !== `running`) return;
        if (!A || A.ctx !== io.ctx) build(io.ctx, io.out);
        clock += step;
        // a bordo de la Estación Espacial (otra escena) no hay grillos, pájaros ni río
        const earth = p.space === `earth` && !p.inside && !(p.deck && E._alt?.()),
          spec = !p.inside && PLANETAS[p.space],
          light = env?.light ?? 1,
          night = clamp((0.32 - light) / 0.18),
          day = clamp((light - 0.35) / 0.2),
          rain = env?.weather === 2 ? 0.4 : 1,
          calm = lv.calm?.();

        // Agua
        let wr = 0,
          wl = 0,
          wd = 1e9;
        if (earth) {
          const w = nearWater(p.x, p.y, p.z);
          wd = w.d;
          const near = Math.pow(clamp(1 - (w.d - 6) / 190), 1.6);
          wl = near * (w.calm ? 1 : 0.35);
          wr = near * (w.calm ? 0.25 : 1) * (w.hw < 45 ? 1 : 0.7);
        } else if (p.inside && p.space === `earth` && !iss) {
          const w = nearWater(p.x, p.y, p.z);
          wr = Math.pow(clamp(1 - w.d / 120), 2) * 0.12;
        }
        to(A.rush.gain, 0.3 * wr, 0.8);
        to(A.babble.gain, 0.12 * wr * (0.7 + rnd() * 0.6), 0.08);
        to(A.babbleF.frequency, 1800 + rnd() * 1500, 0.06);
        to(A.lap.gain, 0.32 * wl * (0.65 + 0.35 * Math.sin(clock * 0.9) * Math.sin(clock * 0.37 + 1)), 0.4);

        // Grillos: de noche en los campos, menos encima del agua y bajo la lluvia
        to(A.crickets.gain, earth ? 0.007 * night * rain * (1 - 0.6 * clamp(1 - wd / 60)) : 0, 1.2);

        // Viento de los planetas
        if (spec) {
          const [f, q, lp, vol, sp] = spec;
          if (A.planet !== p.space) {
            A.planet = p.space;
            to(A.windBP.frequency, f, 0.8);
            to(A.windBP.Q, q, 0.8);
            to(A.windLP.frequency, lp, 0.8);
          }
          const depth = calm ? 0.15 : 0.4,
            gust = 1 - depth + depth * (0.5 + 0.5 * Math.sin(clock * sp * 6.3) * Math.sin(clock * sp * 2.1 + 0.7));
          to(A.wind.gain, vol * gust, 1.2);
        } else {
          A.planet = null;
          to(A.wind.gain, 0, 0.8);
        }

        // Llamadas sueltas (solo fuera, en la Tierra)
        const t = clock;
        if (!earth) return;
        // ranas: de noche cerca del agua mansa y de las orillas
        const frogs = night * clamp(1 - (wd - 10) / 140) * rain;
        if (frogs > 0.05 && t >= nextFrog) {
          frog(frogs);
          rnd() < 0.4 && frog(frogs * 0.6, 0.3 + rnd() * 0.5);
          nextFrog = t + (1.2 + rnd() * 3.5) / (0.4 + frogs);
        }
        // pájaros de día, menos con lluvia y donde el agua tapa
        const birds = day * rain * (1 - 0.5 * wr);
        if (birds > 0.1 && t >= nextBird) {
          rnd() < 0.12 ? cuckoo(birds) : blackbird(birds);
          nextBird = t + 7 + rnd() * 14;
        }
        // gaviotas lejanas: As Eiras y la parte baja del río, hacia la desembocadura
        const de = Math.hypot(p.x - EIRAS.x, p.z - EIRAS.z),
          gl = day * rain * Math.max(clamp(1 - de / 900), p.x < 1700 ? clamp(1 - wd / 260) * 0.7 : 0);
        if (gl > 0.05 && t >= nextGull) {
          gulls(0.4 + 0.6 * gl, 1 - gl);
          nextGull = t + 6 + rnd() * 16;
        }
      });
    },
  });
})();
