// Plugin: sendeiros (caminos señalizados a pie)
// ------------------------------------------------------------------------------
// Tres caminos de tierra unen Burgueira, As Eiras y Belesar:
//   · Burgueira ⇄ As Eiras, bajando por el monte hasta la iglesia de San Bartolomé.
//   · As Eiras ⇄ Belesar, por la orilla norte del Miño y el puente de Belesar.
//   · Burgueira ⇄ el cruce del Miño, un atajo por el monte hacia Belesar.
// El trazado se calculó una vez fuera del juego con el relieve, las casas, el agua, los
// árboles y los muros de finca del propio juego: A* sobre una rejilla de 6 m evitando
// cuestas fuertes, suavizado, y cada paso cortado por un muro o un árbol se rehízo con
// un A* fino de 1 m que deja unos 65 cm de holgura (pasa por las aberturas de los cierres). Aquí va como puntos de paso
// (comprobados cada 40 cm). En el juego se pega al suelo y se dibuja como una cinta
// estrecha de tierra pisada, por tramos de 160 m que se construyen al acercarse (una
// malla fusionada por tramo).
// Postes de madera al estilo de los sendeiros gallegos (con la marca blanca y amarilla
// de pequeño recorrido) en cada pueblo, en el cruce y cada unos 500 m, con flechas que
// dicen a dónde lleva cada lado, la distancia real por el camino y el tiempo andando
// (4,8 km/h y un minuto más por cada 10 m de subida en ese sentido).
// Solo en la Tierra y fuera de las casas. Sustituye a los postes sueltos de eiras.js.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  E?.use({
    id: `sendeiros`,
    setup(E) {
      const T = E.three(),
        lv = E.api?.lv;
      if (!T?.BufferGeometry || !T.MeshLambertMaterial || !lv?.ground || !lv.houses) return;

      // Puntos de paso (x, z) de cada tramo. Nodos: B Burgueira, E As Eiras, J cruce, L Belesar.
      const WP = {
        be: [[798,3008],[801,3010],[807,3010],[808,3012],[816.3,3020.3],[816,3019],[818,3021],[818,3034],[822,3039],[822,3045],[835,3058],[835,3059],[839,3064],[839,3100],[844,3105],[845,3107],[846,3128.8],[845.2,3160.8],[843,3179],[843,3199],[842,3200],[842,3207],[839,3210],[839,3213],[832,3220],[832,3226],[810,3274],[799,3285],[799,3311],[804,3316],[804,3323],[807,3326],[807,3336],[808,3337],[808,3350],[810,3352],[810.3,3358.7],[814.9,3369.8],[854,3453],[854,3475],[861,3482],[861,3490],[862,3492],[873.3,3503.3],[874,3505.1],[874,3537],[875,3538],[875,3545],[877,3547],[877,3552],[882,3557],[882,3560],[888,3566],[888,3572],[889,3573],[889.2,3576.2],[909,3596.1],[909.6,3622],[930,3665.4],[930.3,3689.3],[951.5,3710.5],[977,3762],[981,3766],[981,3768],[982,3769],[982,3789],[984,3791],[984,3793],[988.4,3797.4],[994,3795],[993,3796],[993,3805],[1000,3812],[1000,3821],[1005,3826],[1005,3830],[1017.9,3842.7],[1033.7,3872.7],[1056.4,3895.4],[1057,3899],[1065,3907],[1065,3920],[1070,3925],[1070,3930],[1072,3932],[1072,3949],[1083,3960],[1083,3964],[1085,3966],[1085,3970],[1088.2,3972.7],[1098,3988],[1103,3993],[1104,3993],[1109,3998],[1110,3998],[1135.1,4023.5],[1157.1,4037.2],[1192.1,4056.6],[1211.8,4066.4],[1220.5,4074.5],[1242.3,4075.3],[1257.9,4090.3],[1263,4093],[1283,4093],[1306.9,4117.4],[1326.7,4130.9],[1335,4139.5],[1344.9,4152.1],[1362.1,4181.4],[1378,4202],[1394,4218],[1394,4220],[1403,4229],[1404,4235],[1400,4238],[1412,4250],[1412,4255],[1421,4264],[1421,4282],[1424.7,4285.4],[1429,4294],[1429,4318],[1445.8,4334.8],[1448,4334],[1448,4340],[1450,4342],[1450,4345],[1461,4357],[1461,4358],[1468,4365],[1468.3,4382],[1478.6,4412.3],[1485.2,4441.5],[1486,4443],[1486,4479],[1489,4482],[1488,4483],[1488,4507],[1486,4509],[1486,4515],[1488,4515],[1487,4516],[1487,4554],[1497,4564],[1497,4581.7],[1508.1,4593.1],[1510,4593],[1521.3,4604.3],[1522,4606.1],[1522,4612],[1524.9,4614.9],[1525,4626.8],[1528,4631.6],[1528,4637.6],[1528.9,4639.3],[1545,4656.8],[1545,4686.8],[1546,4696],[1542,4700],[1542,4702],[1543,4703],[1543,4715],[1546,4718],[1546,4721],[1548,4723],[1548,4745],[1549,4746],[1549,4748],[1551,4750],[1551,4777],[1548,4780],[1548,4789.9]],
        ej: [[1548,4790],[1548,4789],[1552,4785],[1585.4,4785],[1590.1,4782],[1618.1,4782],[1622.8,4784.6],[1624.7,4784],[1656.7,4784],[1658.5,4784.5],[1661.3,4787.3],[1663,4788],[1685,4788],[1700.4,4792.2],[1718.4,4793.6],[1720,4794],[1722,4796],[1735,4796],[1736,4797],[1768,4797],[1770.3,4795.3],[1810.3,4795.8],[1812,4796],[1813,4795],[1830,4795],[1834,4799],[1839,4799],[1842,4796],[1853,4796],[1854,4795],[1862,4795],[1898.2,4792.2],[1935.7,4786.1],[1949.2,4782.5],[1962.4,4777.8],[1993,4764],[2000,4757],[2006,4757],[2010,4753],[2030,4753],[2031,4754],[2042.1,4754],[2060.2,4753.4],[2070.1,4752],[2085.7,4748.6],[2104.6,4742.1],[2122.8,4733.7],[2134.1,4729.7],[2147.7,4726.3],[2171,4723],[2176,4718],[2220,4718],[2221.2,4718.9],[2245.2,4718],[2297.2,4718],[2299.1,4717.9],[2300.8,4717],[2317,4717],[2320,4719],[2322,4717],[2341,4717],[2343,4719],[2358.2,4719],[2358,4722],[2366,4722],[2368,4723],[2370,4721],[2379,4721],[2382,4724],[2388,4724],[2390,4725],[2397,4732],[2399,4732],[2422.7,4754.7],[2424.6,4755],[2431.8,4761.8],[2438.7,4765.7],[2474.4,4783.9],[2512.5,4801.4],[2538.6,4811.5],[2550.4,4813.9],[2577,4814],[2590,4801],[2595,4801],[2599,4797],[2621.1,4793.6],[2651,4791.2],[2693,4790],[2785,4790],[2789.3,4794],[2805.3,4794],[2810.5,4795.8],[2838.4,4796.6],[2860,4800.5],[2862,4801],[2864,4803],[2888,4803],[2889,4802],[2905,4802],[2906,4801],[2919,4801],[2924,4796],[2943.3,4796],[2940,4802],[2943,4802],[2944,4801],[2947,4801],[2951,4797],[2955,4797],[2956,4796],[2990,4796],[2991.1,4796.8],[3002.7,4793.8],[3023,4785.4],[3044.4,4780.5],[3064.3,4778],[3084.3,4778],[3086.2,4778.2],[3087.6,4779.6],[3089.5,4780],[3111.5,4780],[3115.1,4779.2],[3128.9,4781.3],[3140.1,4785.4],[3164,4806],[3184,4828],[3186,4828],[3196,4838],[3198,4838],[3204.3,4845.3],[3210.9,4848.9],[3240.6,4878.6],[3241.9,4881.9],[3344.5,4985.8],[3355.2,4997.7],[3366,5012],[3378.8,5024.8],[3382.7,5025],[3384.2,5026.2],[3420,5061],[3427,5061],[3429,5063],[3442,5063],[3446,5067],[3448,5067],[3450,5063],[3455,5068],[3474,5068],[3480,5074],[3488,5074],[3489,5075],[3493,5075],[3495,5074],[3496,5075],[3539,5075],[3541,5077],[3544,5077],[3544.7,5078.3],[3564.7,5078],[3567.9,5076],[3589.9,5076],[3615.1,5070.7],[3632.2,5064.9],[3661,5051],[3683.4,5042.5],[3718.1,5027],[3723,5023],[3735,5023],[3740,5018],[3744,5018],[3750,5012]],
        jl: [[3750,5012],[3757,5012],[3759,5010],[3767,5010],[3770,5007],[3781,5007],[3781.5,5005.9],[3809.5,5005.7],[3827.3,5003.1],[3831.2,5002.2],[3835.7,4998.3],[3845.5,4998],[3848.7,4995.9],[3854.4,4994.6],[3863.5,4987.5],[3875.3,4987],[3878,4984.5],[3898.5,4976.5],[3932.8,4960.2],[3946.1,4955.9],[3979.7,4942.9],[3991,4941],[3992,4940],[4015,4940],[4027,4928],[4039.6,4928.3],[4053.5,4927.3],[4068.9,4923.1],[4082.9,4922.1],[4094.6,4924.2],[4109.6,4929.7],[4127.8,4938.2],[4159.6,4955],[4185.6,4970],[4208,4986.7],[4214.3,4994.3],[4227.1,5007.1],[4228,5008.7],[4228.5,5038.5],[4229.9,5039.9],[4231.3,5047.7],[4235.5,5054.5],[4239.2,5063.8],[4241.3,5071.5],[4242.5,5081.4],[4246.1,5092.9],[4252.1,5107.7],[4257.7,5118.3],[4264.3,5128.3],[4271.9,5137.6],[4290.5,5155.9],[4295.3,5159.4],[4297,5158],[4310,5171],[4311,5171],[4314,5174],[4326,5174],[4353.1,5202],[4362.3,5215.1],[4372.5,5232.3],[4408.7,5301.4],[4409.8,5302.2],[4415.7,5296.8],[4430.4,5286.4],[4447.4,5275.8],[4468.4,5264.3],[4480,5256.5],[4517.6,5237.6],[4524.9,5234.5],[4530,5234]],
        bx: [[798,3008],[806,3010.5],[828,3010.5],[830,3009],[837,3009],[840,3012],[854,3012],[858,3016],[862,3016],[863,3017],[871,3017],[873.5,3019.9],[884.1,3025.5],[889.9,3030.9],[897.9,3031],[903.1,3034],[909.1,3034.1],[912,3036],[919,3036],[927.2,3043.2],[935,3052],[952,3052],[953,3053],[955,3052],[958.4,3054.6],[976.7,3062.7],[988.7,3069.9],[1001.3,3079.7],[1015.5,3093.8],[1024.5,3104.5],[1035.4,3121.3],[1044,3132.3],[1064.5,3154.3],[1090,3180],[1092,3180],[1126,3213],[1128,3213],[1178,3261.1],[1195.5,3274.4],[1212.9,3290.9],[1225.1,3306.7],[1236.5,3325.6],[1253,3342],[1253,3360],[1254.5,3361.5],[1257,3362],[1260,3365],[1260,3384],[1272,3396],[1273,3400],[1274,3401],[1274,3403],[1286.3,3420.1],[1288,3427.4],[1291,3427.3],[1291,3431.3],[1293.3,3434.3],[1296.1,3443.1],[1299,3446],[1299,3447.9],[1318.8,3467.7],[1351.7,3502.6],[1360.8,3513.3],[1367.2,3523.4],[1377.1,3543.1],[1379.3,3550.8],[1381.3,3562.6],[1397,3599],[1397,3612],[1401,3616],[1401,3621],[1414,3634],[1414,3639],[1419.4,3644],[1436.9,3673.2],[1453.1,3696],[1462.1,3706.7],[1465.6,3708.6],[1479.7,3722.7],[1481.4,3723.4],[1487.8,3730.8],[1490,3732],[1505,3747],[1514,3747],[1524,3757],[1524,3759],[1528.1,3763.3],[1566.3,3785.1],[1593.4,3797.9],[1610.2,3804.4],[1639,3812.8],[1650.8,3815.2],[1664.7,3816.8],[1666.5,3817.5],[1670.7,3821.7],[1714.5,3822.2],[1743.2,3830.9],[1756.4,3835.7],[1766,3836],[1781,3850],[1800,3850],[1815,3865],[1824,3865],[1835,3876],[1848,3876],[1849,3877],[1851.7,3877.1],[1894.7,3898.3],[1933.5,3914.5],[1973.2,3928.1],[2015.7,3939.5],[2058.8,3948.5],[2102.3,3955],[2122,3957],[2143,3957],[2147,3961],[2172,3960.7],[2200,3962],[2225,3962],[2226,3963],[2240,3963],[2240,3962],[2246,3962],[2251,3967],[2273,3967],[2277,3963],[2283,3963],[2284,3962],[2303,3962],[2304,3961],[2331,3961],[2333,3963],[2334,3962.3],[2353,3962],[2356,3964],[2367,3964],[2369,3966],[2371,3966],[2372,3967],[2378,3967],[2383,3962],[2384,3963],[2413,3963],[2414,3962],[2425,3962],[2427,3964],[2440,3964],[2444,3968],[2446,3967],[2460.6,3967],[2462.5,3967.5],[2479.7,3984.1],[2544,4016],[2558,4030],[2578,4030],[2586.6,4038.6],[2605.6,4049.4],[2632.6,4066.7],[2651.4,4081.5],[2656,4086],[2659,4086],[2661,4088],[2664,4088],[2698,4122],[2705,4122],[2708,4125],[2713,4125],[2718,4131],[2721,4131],[2726,4136],[2729,4136],[2736.9,4142.9],[2758,4164.2],[2758.1,4178.1],[2763.7,4183.9],[2773.2,4196.8],[2780.1,4204],[2791.3,4212.3],[2811.1,4232.1],[2812.8,4233],[2830.8,4233],[2832,4234],[2838,4234],[2854,4250],[2857,4250],[2866,4259],[2875.6,4258.7],[2893.2,4268.2],[2916,4290],[2924,4291],[2931,4298],[2942,4299],[2943,4302],[2945,4302],[2949,4306],[2952,4306],[2957,4311],[2960,4311],[2966,4317],[2966,4319],[2977.6,4330.6],[2979,4331],[2996,4348],[2998,4348],[3000,4350],[3000,4351],[3004,4355],[3004,4357],[3026.3,4380],[3040.7,4396.6],[3048.7,4408.1],[3049.8,4409.8],[3056,4420.1],[3058,4423.5],[3066.6,4434.5],[3100.6,4471.2],[3120.4,4496.3],[3130,4506],[3130,4523],[3135,4528],[3135,4533],[3148,4546],[3148.9,4550.8],[3160.2,4562.1],[3175.3,4580.7],[3194,4600],[3195,4603],[3200,4608],[3200,4609],[3219,4628],[3219,4630],[3221,4632],[3220.8,4637.8],[3226.4,4643.4],[3228.8,4650.8],[3234,4656.6],[3234.5,4664.4],[3237.2,4667.3],[3248.7,4688.4],[3312,4811],[3323.2,4829.9],[3334,4844],[3342,4852],[3342,4853],[3345,4856],[3345,4860],[3351,4866],[3351,4872],[3353,4874],[3353,4880],[3355,4882],[3355,4884],[3370.7,4899.7],[3371.4,4903.4],[3381.1,4913.4],[3382.3,4915],[3383.5,4916.6],[3384.6,4918.3],[3385.8,4919.9],[3387,4921.5],[3388.1,4923.1],[3389.3,4924.8],[3390.4,4926.4],[3391.6,4928],[3392.8,4929.6],[3394,4931.2],[3416.2,4954.2],[3423.7,4960.8],[3451.6,4980.4],[3481,4997.4],[3498.1,5014.1],[3501.8,5015],[3506.1,5019.1],[3507.7,5020],[3519.7,5020],[3522.9,5018.1],[3537.1,5032.1],[3538.7,5033],[3544.7,5033],[3547.8,5035],[3567.8,5035],[3576,5036],[3607,5036],[3609,5035],[3623,5021],[3625.1,5021],[3639.5,5014.2],[3655.1,5010.6],[3669.8,5004.3],[3677.5,5002.1],[3681.5,5002.1],[3690.9,5005.5],[3696.9,5006],[3702.8,5005.1],[3710.2,5002.1],[3716.1,5000.8],[3728,5000],[3734,5006],[3736,5007],[3741,5007],[3745,5012],[3750,5012]],
      };
      const EDGES = [
        { id: `be`, a: `B`, b: `E` },
        { id: `ej`, a: `E`, b: `J` },
        { id: `jl`, a: `J`, b: `L` },
        { id: `bx`, a: `B`, b: `J` },
      ];
      const NAME = { B: `Burgueira`, E: `As Eiras`, L: `Belesar` };
      const DEST = [`B`, `E`, `L`];
      const STEP = 2,
        CHUNK = 80; // muestras por tramo de cinta (160 m)

      const root = new T.Group();
      root.name = `Sendeiros`;
      root.visible = !1;
      E.world.add(root);

      const hash = (a, b) => {
        const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
        return s - Math.floor(s);
      };
      const g = (x, z) => lv.ground(x, z);

      // ---------- trazado: muestreo cada 2 m, alturas y tablas ----------
      function sample(P) {
        const xs = [],
          zs = [];
        let carry = 0;
        xs.push(P[0][0]), zs.push(P[0][1]);
        for (let i = 0; i < P.length - 1; i++) {
          const [ax, az] = P[i],
            [bx, bz] = P[i + 1],
            L = Math.hypot(bx - ax, bz - az);
          let s = STEP - carry;
          for (; s <= L; s += STEP) xs.push(ax + ((bx - ax) * s) / L), zs.push(az + ((bz - az) * s) / L);
          carry = L - (s - STEP);
        }
        const [lx, lz] = P[P.length - 1];
        Math.hypot(lx - xs[xs.length - 1], lz - zs[zs.length - 1]) > 0.3 && (xs.push(lx), zs.push(lz));
        return { xs, zs };
      }
      // puente de Belesar: allí la cinta no se dibuja (el puente tiene su tablero)
      let BR = null;
      function onBridge(x, z) {
        BR ??= lv.bridges?.() ?? [];
        for (const { a, b, w } of BR) {
          const dx = b[0] - a[0],
            dz = b[2] - a[2],
            L2 = dx * dx + dz * dz,
            t = ((x - a[0]) * dx + (z - a[2]) * dz) / L2;
          if (t < -0.02 || t > 1.02) continue;
          if (Math.abs((x - a[0]) * dz - (z - a[2]) * dx) / Math.sqrt(L2) < w / 2 + 1.2) return !0;
        }
        return !1;
      }
      function bridgeY(x, z) {
        BR ??= lv.bridges?.() ?? [];
        for (const { a, b } of BR) {
          const dx = b[0] - a[0],
            dz = b[2] - a[2],
            t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
          return a[1] + (b[1] - a[1]) * t;
        }
        return g(x, z);
      }

      // si alguna casa nueva pisa el camino, se aparta hacia un lado
      function nudge(xs, zs) {
        const n = xs.length,
          nx = new Float32Array(n),
          nz = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const a = Math.max(0, i - 1),
            b = Math.min(n - 1, i + 1),
            tx = xs[b] - xs[a],
            tz = zs[b] - zs[a],
            l = Math.hypot(tx, tz) || 1;
          (nx[i] = -tz / l), (nz[i] = tx / l);
        }
        const off = new Float32Array(n);
        for (let i = 1; i < n - 1; i++) {
          let x = xs[i] + nx[i] * off[i],
            z = zs[i] + nz[i] * off[i];
          if (inHouse(x, z, 0.6))
            for (const o of [1, -1, 2, -2, 3, -3, 4, -4])
              if (!inHouse(x + nx[i] * o, z + nz[i] * o, 0.6)) {
                off[i] += o;
                break;
              }
          (xs[i] += nx[i] * off[i]), (zs[i] += nz[i] * off[i]);
        }
      }

      let net = null;
      function buildNet() {
        const edges = EDGES.map((e) => {
          const { xs, zs } = sample(WP[e.id]),
            n = xs.length;
          nudge(xs, zs);
          const
            ys = new Float32Array(n),
            br = new Uint8Array(n),
            s = new Float32Array(n),
            up = new Float32Array(n), // subida acumulada de a hacia b
            dn = new Float32Array(n); // subida acumulada de b hacia a (bajada de a hacia b)
          for (let i = 0; i < n; i++) (br[i] = onBridge(xs[i], zs[i]) ? 1 : 0), (ys[i] = br[i] ? bridgeY(xs[i], zs[i]) : g(xs[i], zs[i]));
          for (let i = 1; i < n; i++) {
            const dy = ys[i] - ys[i - 1];
            s[i] = s[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1], dy);
            up[i] = up[i - 1] + Math.max(0, dy);
            dn[i] = dn[i - 1] + Math.max(0, -dy);
          }
          return { ...e, xs, zs, ys, br, s, up, dn, n, L: s[n - 1] };
        });
        // caminos más cortos entre nodos (cuatro nodos: Floyd con subida del recorrido elegido)
        const nodes = [`B`, `E`, `J`, `L`],
          D = {},
          A = {};
        for (const u of nodes) {
          D[u] = {};
          A[u] = {};
          for (const v of nodes) (D[u][v] = u === v ? 0 : 1 / 0), (A[u][v] = 0);
        }
        for (const e of edges) {
          const k = e.n - 1;
          e.L < D[e.a][e.b] && ((D[e.a][e.b] = e.L), (A[e.a][e.b] = e.up[k]));
          e.L < D[e.b][e.a] && ((D[e.b][e.a] = e.L), (A[e.b][e.a] = e.dn[k]));
        }
        for (const k of nodes)
          for (const i of nodes)
            for (const j of nodes)
              D[i][k] + D[k][j] < D[i][j] && ((D[i][j] = D[i][k] + D[k][j]), (A[i][j] = A[i][k] + A[k][j]));
        net = { edges, D, A };
        planPosts();
        globalThis.__LV_SENDEIROS = net; // para las pruebas
      }

      // ---------- carteles ----------
      const km = (m) => (m / 1000).toFixed(1).replace(`.`, `,`) + ` km`;
      const mins = (m, climb) => {
        const t = Math.max(1, Math.round((m / 1000 / 4.8) * 60 + climb / 10));
        return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ` ${t % 60} min` : ``}`;
      };
      // destinos de un punto del tramo e (índice i) en cada sentido: hacia b (+1) o hacia a (−1)
      function routes(e, i) {
        const { D, A } = net,
          k = e.n - 1,
          out = { 1: [], [-1]: [] };
        for (const d of DEST) {
          const viaB = e.L - e.s[i] + D[e.b][d],
            viaA = e.s[i] + D[e.a][d];
          if (Math.min(viaA, viaB) < 30) continue; // ya estás ahí
          if (viaB <= viaA) out[1].push({ d, m: viaB, climb: e.up[k] - e.up[i] + A[e.b][d] });
          else out[-1].push({ d, m: viaA, climb: e.dn[i] + A[e.a][d] });
        }
        return out;
      }
      let HS = null;
      function inHouse(x, z, m) {
        HS ??= lv.houses().map(([id, kind, ar, x, z, w, d, yaw]) => ({ x, z, w, d, c: Math.cos(yaw), s: Math.sin(yaw) }));
        for (const h of HS) {
          const dx = x - h.x,
            dz = z - h.z;
          if (dx * dx + dz * dz > 900) continue;
          if (Math.abs(dx * h.c - dz * h.s) < h.w / 2 + m && Math.abs(dx * h.s + dz * h.c) < h.d / 2 + m) return !0;
        }
        return !1;
      }
      const posts = [];
      function addPost(e, i, boards) {
        if (!boards.length) return;
        const j0 = Math.max(0, i - 3),
          j1 = Math.min(e.n - 1, i + 3),
          tx = e.xs[j1] - e.xs[j0],
          tz = e.zs[j1] - e.zs[j0],
          tl = Math.hypot(tx, tz) || 1;
        let px = null,
          pz = null;
        for (const off of [1.5, -1.5, 2.4, -2.4, 3.4, -3.4]) {
          const x = e.xs[i] + (-tz / tl) * off,
            z = e.zs[i] + (tx / tl) * off;
          if (!inHouse(x, z, 0.8) && !onBridge(x, z)) {
            px = x;
            pz = z;
            break;
          }
        }
        if (px == null) return;
        // no dos postes casi en el mismo sitio (los nodos comparten poste)
        const near = posts.find((p) => Math.hypot(p.x - px, p.z - pz) < 22);
        if (near) {
          for (const b of boards) near.boards.some((o) => o.d === b.d && Math.abs(o.yaw - b.yaw) < 0.3) || near.boards.push(b);
          return;
        }
        posts.push({ x: px, z: pz, boards, obj: null });
      }
      function boardsAt(e, i, only) {
        const r = routes(e, i),
          out = [];
        for (const dir of only ? [only] : [1, -1]) {
          const j = Math.max(0, Math.min(e.n - 1, i + dir * 6));
          if (j === i) continue;
          const dx = e.xs[j] - e.xs[i],
            dz = e.zs[j] - e.zs[i];
          for (const t of r[dir].sort((a, b) => a.m - b.m)) out.push({ d: t.d, yaw: Math.atan2(-dz, dx), text: [NAME[t.d], `${km(t.m)} · ${mins(t.m, t.climb)}`] });
        }
        return out;
      }
      function planPosts() {
        for (const e of net.edges) {
          // en los dos extremos (pueblos y cruce) y cada ~500 m
          addPost(e, Math.min(e.n - 1, 4), boardsAt(e, Math.min(e.n - 1, 4), 1));
          addPost(e, Math.max(0, e.n - 5), boardsAt(e, Math.max(0, e.n - 5), -1));
          const k = Math.max(1, Math.round(e.L / 500));
          for (let q = 1; q < k; q++) {
            const target = (e.L * q) / k;
            let i = 0;
            while (i < e.n - 1 && e.s[i] < target) i++;
            if (e.br[i]) continue;
            addPost(e, i, boardsAt(e, i));
          }
        }
        // poste suelto camino del este (antes en eiras.js), sin tramo dibujado
        posts.push({ x: 2440, z: 2000, boards: [{ d: `RS`, yaw: 0, text: [`Belesar`, `Ribeira Sacra, polo monte`] }], obj: null });
        net.posts = posts;
      }

      // ---------- geometría ----------
      const unit = (() => {
        const P = [],
          N = [],
          I = [];
        const F = [
          [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
          [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
          [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
          [[0, -1, 0], [0, 0, -1], [1, 0, 0]],
          [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
          [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
        ];
        for (const [n, u, v] of F) {
          const k = P.length / 3;
          for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            P.push(...[0, 1, 2].map((i) => n[i] * 0.5 + u[i] * a * 0.5 + v[i] * b * 0.5));
            N.push(...n);
          }
          I.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
        geo.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(N), 3));
        geo.setIndex(I);
        return geo;
      })();
      // tabla en forma de flecha (punta hacia +x), prisma de grosor th
      const arrowGeo = (() => {
        const L = 1.34,
          H = 0.34,
          tip = 0.2,
          th = 0.045;
        const o = [[-L / 2, -H / 2], [L / 2 - tip, -H / 2], [L / 2, 0], [L / 2 - tip, H / 2], [-L / 2, H / 2]];
        const P = [],
          N = [];
        const tri = (a, b, c, n) => (P.push(...a, ...b, ...c), N.push(...n, ...n, ...n));
        for (const [z, n] of [[th / 2, [0, 0, 1]], [-th / 2, [0, 0, -1]]]) {
          const v = o.map(([x, y]) => [x, y, z]);
          for (let i = 1; i < 4; i++) (n[2] > 0 ? tri(v[0], v[i], v[i + 1], n) : tri(v[0], v[i + 1], v[i], n));
        }
        for (let i = 0; i < 5; i++) {
          const [ax, ay] = o[i],
            [bx, by] = o[(i + 1) % 5],
            nl = Math.hypot(by - ay, ax - bx),
            n = [(by - ay) / nl, (ax - bx) / nl, 0];
          tri([ax, ay, th / 2], [ax, ay, -th / 2], [bx, by, -th / 2], n);
          tri([ax, ay, th / 2], [bx, by, -th / 2], [bx, by, th / 2], n);
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
        geo.setAttribute(`normal`, new T.BufferAttribute(new Float32Array(N), 3));
        return geo;
      })();
      const textGeo = new T.PlaneGeometry(1.08, 0.3);
      const mats = new Map();
      const mat = (c) => mats.get(c) ?? (mats.set(c, new T.MeshLambertMaterial({ color: new T.Color(c) })), mats.get(c));
      function textMat(lines, tipLeft) {
        if (typeof document === `undefined`) return null;
        const c = document.createElement(`canvas`);
        c.width = 512;
        c.height = 144;
        const x = c.getContext?.(`2d`);
        if (!x) return null;
        x.clearRect(0, 0, 512, 144);
        x.fillStyle = `#f4e7c2`;
        x.textBaseline = `middle`;
        x.textAlign = tipLeft ? `right` : `left`;
        const x0 = tipLeft ? 496 : 16;
        x.font = `700 56px Georgia, "Times New Roman", serif`;
        x.fillText(lines[0], x0, 44);
        x.font = `600 38px Georgia, "Times New Roman", serif`;
        x.fillStyle = `#ffd64a`;
        x.fillText(lines[1], x0, 108);
        const tx = new T.CanvasTexture(c);
        T.SRGB && (tx.colorSpace = T.SRGB);
        return new T.MeshLambertMaterial({ map: tx, transparent: !0, depthWrite: !1 });
      }
      function buildPost(p) {
        const grp = new T.Group(),
          y = g(p.x, p.z);
        if (!Number.isFinite(y)) return null;
        const box = (x, yy, z, sx, sy, sz, c) => {
          const m = new T.Mesh(unit, mat(c));
          m.scale.set(sx, sy, sz);
          m.position.set(x, yy, z);
          grp.add(m);
          return m;
        };
        const top = 1.1 + 0.4 * p.boards.length + 0.5;
        box(0, top / 2 - 0.3, 0, 0.14, top + 0.6, 0.14, `#6a4a30`);
        box(0, top + 0.03, 0, 0.18, 0.06, 0.18, `#4e3522`);
        // marca de pequeño recorrido: blanca sobre amarilla
        box(0, top - 0.25, 0, 0.145, 0.07, 0.145, `#f1efe8`);
        box(0, top - 0.34, 0, 0.145, 0.07, 0.145, `#e5c21c`);
        p.boards.forEach((b, k) => {
          const by = top - 0.62 - k * 0.4,
            arm = new T.Group();
          arm.position.set(0, by, 0);
          arm.rotation.y = b.yaw;
          const board = new T.Mesh(arrowGeo, mat(`#7b5634`));
          board.position.x = 0.72;
          arm.add(board);
          for (const side of [1, -1]) {
            const tm = textMat(b.text, side < 0);
            if (!tm) continue;
            const pl = new T.Mesh(textGeo, tm);
            pl.position.set(0.66, 0, side * 0.026);
            side < 0 && (pl.rotation.y = Math.PI);
            arm.add(pl);
          }
          grp.add(arm);
        });
        grp.position.set(p.x, y, p.z);
        return grp;
      }

      // cinta de tierra de un tramo [i0, i1] de una arista
      const trailMat = new T.MeshLambertMaterial({ vertexColors: !0, polygonOffset: !0, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      const C_EDGE = new T.Color(`#7b6a4a`),
        C_MID = new T.Color(`#a08763`),
        C_RUT = new T.Color(`#8a7353`);
      function buildChunk(e, i0, i1) {
        const P = [],
          C = [],
          I = [];
        let rows = 0,
          lastBreak = !0;
        const OFF = [-1, -0.45, 0, 0.45, 1];
        for (let i = i0; i <= i1; i++) {
          if (e.br[i]) {
            lastBreak = !0;
            continue;
          }
          const a = Math.max(0, i - 1),
            b = Math.min(e.n - 1, i + 1),
            tx = e.xs[b] - e.xs[a],
            tz = e.zs[b] - e.zs[a],
            tl = Math.hypot(tx, tz) || 1,
            nx = -tz / tl,
            nz = tx / tl,
            w = 0.62 + 0.16 * Math.sin(e.s[i] * 0.09 + e.n) + 0.08 * hash(i, e.n);
          const base = P.length / 3;
          for (let k = 0; k < OFF.length; k++) {
            const o = OFF[k] * (k === 0 || k === 4 ? w + 0.28 : w),
              x = e.xs[i] + nx * o,
              z = e.zs[i] + nz * o,
              y = g(x, z) + 0.05;
            P.push(x, y, z);
            const c = k === 0 || k === 4 ? C_EDGE : k === 2 ? C_MID : C_RUT,
              j = 0.9 + 0.2 * hash(i * 5 + k, e.n);
            C.push(c.r * j, c.g * j, c.b * j);
          }
          if (!lastBreak)
            for (let k = 0; k < OFF.length - 1; k++) {
              const p0 = base - OFF.length + k,
                p1 = p0 + 1,
                q0 = base + k,
                q1 = q0 + 1;
              I.push(p0, q0, p1, p1, q0, q1);
            }
          lastBreak = !1;
          rows++;
        }
        if (rows < 2) return new T.Group();
        const geo = new T.BufferGeometry();
        geo.setAttribute(`position`, new T.BufferAttribute(new Float32Array(P), 3));
        geo.setAttribute(`color`, new T.BufferAttribute(new Float32Array(C), 3));
        geo.setIndex(I);
        geo.computeVertexNormals();
        const m = new T.Mesh(geo, trailMat);
        m.name = `Sendeiro ${e.id} ${i0}`;
        return m;
      }

      let chunks = null,
        acc = 1;
      function update(px, pz) {
        if (!chunks) {
          chunks = [];
          for (const e of net.edges)
            for (let i0 = 0; i0 < e.n - 1; i0 += CHUNK) {
              const i1 = Math.min(e.n - 1, i0 + CHUNK),
                im = (i0 + i1) >> 1;
              chunks.push({ e, i0, i1, x: e.xs[im], z: e.zs[im], obj: null });
            }
          net.chunks = chunks;
        }
        for (const c of chunks) {
          const d = Math.hypot(c.x - px, c.z - pz);
          if (!c.obj && d < 420) root.add((c.obj = buildChunk(c.e, c.i0, c.i1)));
          c.obj && (c.obj.visible = d < 900);
        }
        for (const p of posts) {
          const d = Math.hypot(p.x - px, p.z - pz);
          if (!p.obj && d < 260) (p.obj = buildPost(p)) && root.add(p.obj);
          p.obj && (p.obj.visible = d < 420);
        }
      }

      E.bus.on(`frame`, ({ dt, player }) => {
        const p = player ?? E.player();
        const on = !!p && p.space === `earth` && !p.inside;
        root.visible = on;
        if (!on) return void (acc = 1);
        if (!net) {
          const y = g(800, 3008);
          if (!Number.isFinite(y) || y === 0) return;
          buildNet();
        }
        acc += Number.isFinite(dt) ? dt : 0.016;
        if (acc < 0.5) return;
        acc = 0;
        update(p.x, p.z);
      });
    },
  });
})();
