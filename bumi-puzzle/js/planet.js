/* Generator planet realistis-stylized: mesh sangat rapat, fbm + gunung ridged, laut transparan,
   atmosfer, awan, bayangan, plot lubang datar, dekorasi (pohon, bunga, rumput, batu), elemen khas tiap map, 4 palet. */
var Planet = (function () {
  "use strict";
  var R = 5, UP = new THREE.Vector3(0, 1, 0), DETAIL = 36;   // 36 => sekitar 27 ribu segitiga

  var PALET = [
    { nama: "Padang Hijau", freq: 1.4, okt: 5, amp: 0.8, air: 0.38, atmos: "#9fe0ff",
      dalam: "#4fa8c4", dangkal: "#b4e6ee", pasir: "#f7e7c1", terang: "#bfe8a6", gelap: "#8fcf94", batu: "#b9b2b8", puncak: "#fbf8f4", plot: "#e2f4c8",
      batang: "#b08a6e", daun: ["#7fc58a", "#9bd89a", "#6fb88a"], bunga: ["#ffb3c7", "#ffe08a", "#ffffff", "#c9b3ff"], batuDeko: ["#bdb6bd", "#a8a2ac"],
      latar: ["#ffeadb", "#d3efe4", "#e6dcf7"] },
    { nama: "Lembah", freq: 1.9, okt: 6, amp: 1.1, air: 0.3, atmos: "#ffe0a8",
      dalam: "#5a9fb5", dangkal: "#b5dde0", pasir: "#efdcb0", terang: "#d9e8a0", gelap: "#a9c98a", batu: "#c4b0a2", puncak: "#fff6ee", plot: "#efe9b8",
      batang: "#a98467", daun: ["#98c48a", "#c3d58a", "#8fb88f"], bunga: ["#ffd08a", "#ffa8a0", "#f4e4ff"], batuDeko: ["#c9b8aa", "#b3a395"],
      latar: ["#fff0d8", "#e7efd3", "#f2e1d6"] },
    { nama: "Karang", freq: 1.2, okt: 4, amp: 0.6, air: 0.52, atmos: "#ffb3d1",
      dalam: "#3fa7bf", dangkal: "#a5ebe3", pasir: "#ffe9d2", terang: "#ffd1c9", gelap: "#ffb8bf", batu: "#d6b6d6", puncak: "#fff4f0", plot: "#ffe3d6",
      batang: "#d9a38f", daun: ["#ff9fb0", "#ffc2a8", "#c8a2e0"], bunga: ["#ffffff", "#ffe58f", "#9fe0ff"], batuDeko: ["#e8b7c8", "#c7a9dd"],
      latar: ["#ffe4e4", "#d6f1f0", "#ffeed9"] },
    { nama: "Senja", freq: 1.6, okt: 5, amp: 0.9, air: 0.4, atmos: "#d9b3ff",
      dalam: "#6377b8", dangkal: "#b9c4ea", pasir: "#f6d9b8", terang: "#f0c9b5", gelap: "#c9a7c9", batu: "#b4a2bf", puncak: "#fff0f0", plot: "#f9ddc9",
      batang: "#9c7a8c", daun: ["#b79ad0", "#e6a8b6", "#f2b88a"], bunga: ["#ffd27f", "#ff9db5", "#ffffff"], batuDeko: ["#b9a9c6", "#a395b3"],
      latar: ["#ffd9c9", "#e1d4f2", "#c9d7f2"] }
  ];

  /* ---------- Acak & noise ---------- */
  function rng(seed) {
    seed = seed >>> 0;
    return function () { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  }
  function hash(x, y, z, s) {
    var h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 2147483629);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ss(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function vnoise(x, y, z, s) {
    var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    var fx = x - ix, fy = y - iy, fz = z - iz;
    var u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    function c(a, b, d) { return hash(ix + a, iy + b, iz + d, s); }
    var x00 = lerp(c(0, 0, 0), c(1, 0, 0), u), x10 = lerp(c(0, 1, 0), c(1, 1, 0), u);
    var x01 = lerp(c(0, 0, 1), c(1, 0, 1), u), x11 = lerp(c(0, 1, 1), c(1, 1, 1), u);
    return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
  }
  function fbm(x, y, z, p) {
    var a = 0.5, f = p.freq, total = 0, norm = 0;
    for (var o = 0; o < p.okt; o++) {
      total += a * vnoise(x * f + o * 17.1, y * f + o * 5.3, z * f + o * 11.7, p.seed + o);
      norm += a; a *= 0.5; f *= 2;
    }
    return total / norm;
  }
  // Punggungan gunung (ridged noise), hanya mempengaruhi daerah tinggi
  function ridge(x, y, z, p) {
    var a = 0.5, f = p.freq * 2.2, total = 0, norm = 0;
    for (var o = 0; o < 3; o++) {
      var v = 1 - Math.abs(2 * vnoise(x * f + 31.7 + o * 7.1, y * f + 9.3, z * f + 4.1 + o * 3.3, p.seed + 50 + o) - 1);
      total += a * v * v; norm += a; a *= 0.5; f *= 2;
    }
    return total / norm;
  }
  function mentah(x, y, z, p) {
    var e = fbm(x, y, z, p);
    if (e <= 0.52) return e;                       // punggungan hanya dihitung di daerah tinggi
    return e + 0.14 * ridge(x, y, z, p) * ss(0.52, 0.68, e);
  }

  /* ---------- Titik lubang (fibonacci sphere) ---------- */
  function titik(n) {
    var hasil = [];
    for (var i = 0; i < n; i++) {
      var y = 1 - (i + 0.5) * 2 / n, rad = Math.sqrt(1 - y * y), th = i * 2.39996;
      hasil.push(new THREE.Vector3(Math.cos(th) * rad, y, Math.sin(th) * rad));
    }
    return hasil;
  }
  function ukuran(n) { return 2.4 / Math.sqrt(n); }

  /* ---------- Fungsi tinggi: daratan naik, dasar laut turun, plot datar di sekitar lubang ---------- */
  function buatMuat(pal, seed, tl, rIn, rOut) {
    var P = { freq: pal.freq, okt: pal.okt, seed: seed };
    var es = [], N = 2000;
    for (var i = 0; i < N; i++) {
      var y = 1 - (i + 0.5) * 2 / N, rad = Math.sqrt(1 - y * y), th = i * 2.39996;
      es.push(mentah(Math.cos(th) * rad, y, Math.sin(th) * rad, P));
    }
    es.sort(function (a, b) { return a - b; });
    var laut = es[Math.floor(pal.air * N)], emax = es[Math.floor(0.97 * N)], emin = es[Math.floor(0.02 * N)];

    function elev(x, y, z) {
      var e = mentah(x, y, z, P);
      return e >= laut ? Math.min(1.3, (e - laut) / (emax - laut)) : Math.max(-1.2, -(laut - e) / (laut - emin));
    }
    function hBase(el) { return el > 0 ? Math.pow(el, 1.25) * pal.amp : el * 0.28; }
    var hp = tl.map(function (t) { return Math.max(hBase(elev(t.x, t.y, t.z)), 0.07); });

    var cosOut = Math.cos(rOut);
    var fn = function (x, y, z, o) {
      var el = elev(x, y, z), h = hBase(el), md = -2, mi = 0;
      for (var k = 0; k < tl.length; k++) {
        var d = x * tl[k].x + y * tl[k].y + z * tl[k].z;
        if (d > md) { md = d; mi = k; }
      }
      var a = 1;                                   // jauh dari semua lubang
      if (md > cosOut) {
        a = Math.acos(Math.min(1, md));
        h = hp[mi] + (h - hp[mi]) * ss(rIn, rOut, a);
      }
      o.h = h; o.el = el; o.a = a;
    };
    fn.elev = elev;
    return fn;
  }

  /* ---------- Bangun planet ---------- */
  function bangun(level, n) {
    var pal = PALET[level % PALET.length], seed = level * 101 + 7, rnd = rng(seed + 1);
    var tl = titik(n), uk = ukuran(n);
    var rIn = uk * 1.2 / R, rOut = uk * 2.0 / R;
    var muat = buatMuat(pal, seed, tl, rIn, rOut);
    var o = { h: 0, el: 0, a: 0 }, v = new THREE.Vector3();
    var C = {};
    ["dalam", "dangkal", "pasir", "terang", "gelap", "batu", "puncak", "plot"].forEach(function (k) { C[k] = new THREE.Color(pal[k]); });
    function elEff(h, el) { return h > 0.0005 ? Math.pow(h / pal.amp, 0.8) : el; }

    /* 1) Geometri non-indexed; tinggi dihitung sekali per titik unik */
    var g = new THREE.IcosahedronGeometry(1, DETAIL);
    if (g.index) g = g.toNonIndexed();
    var p = g.attributes.position, nV = p.count, nF = nV / 3;
    var ee = new Float32Array(nV), aa = new Float32Array(nV), uid = new Int32Array(nV);
    var uh = [], uee = [], ua = [], cache = new Map();
    for (var i = 0; i < nV; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= l; y /= l; z /= l;
      var key = ((Math.round(x * 40000) + 40000) * 80001 + (Math.round(y * 40000) + 40000)) * 80001 + (Math.round(z * 40000) + 40000);
      var u = cache.get(key);
      if (u === undefined) {
        muat(x, y, z, o);
        u = uh.length; uh.push(o.h); uee.push(elEff(o.h, o.el)); ua.push(o.a);
        cache.set(key, u);
      }
      uid[i] = u; ee[i] = uee[u]; aa[i] = ua[u];
      var rr = R + uh[u];
      p.setXYZ(i, x * rr, y * rr, z * rr);
    }

    /* 2) Normal: campuran halus dan per-face supaya tetap berkesan low-poly tapi lembut */
    var fn = new Float32Array(nF * 3), sn = new Float32Array(uh.length * 3);
    for (var f = 0; f < nF; f++) {
      var i0 = f * 3, ax = p.getX(i0), ay = p.getY(i0), az = p.getZ(i0);
      var bx = p.getX(i0 + 1) - ax, by = p.getY(i0 + 1) - ay, bz = p.getZ(i0 + 1) - az;
      var cx2 = p.getX(i0 + 2) - ax, cy2 = p.getY(i0 + 2) - ay, cz2 = p.getZ(i0 + 2) - az;
      var nx = by * cz2 - bz * cy2, ny = bz * cx2 - bx * cz2, nz2 = bx * cy2 - by * cx2;
      for (var k = 0; k < 3; k++) {
        var uu = uid[i0 + k] * 3;
        sn[uu] += nx; sn[uu + 1] += ny; sn[uu + 2] += nz2;
      }
      var ln = Math.sqrt(nx * nx + ny * ny + nz2 * nz2) || 1;
      fn[f * 3] = nx / ln; fn[f * 3 + 1] = ny / ln; fn[f * 3 + 2] = nz2 / ln;
    }
    var normal = new Float32Array(nV * 3);
    for (var j = 0; j < nV; j++) {
      var us = uid[j] * 3, fj = Math.floor(j / 3) * 3;
      var sl = Math.sqrt(sn[us] * sn[us] + sn[us + 1] * sn[us + 1] + sn[us + 2] * sn[us + 2]) || 1;
      var mx = (sn[us] / sl) * 0.72 + fn[fj] * 0.28, my = (sn[us + 1] / sl) * 0.72 + fn[fj + 1] * 0.28, mz = (sn[us + 2] / sl) * 0.72 + fn[fj + 2] * 0.28;
      var lm = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
      normal[j * 3] = mx / lm; normal[j * 3 + 1] = my / lm; normal[j * 3 + 2] = mz / lm;
    }
    g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));

    /* 3) Warna per-face: ketinggian, lereng curam jadi batu, variasi noise halus */
    var warna = new Float32Array(nV * 3), c = new THREE.Color();
    for (var q = 0; q < nF; q++) {
      var t0 = q * 3;
      var e = (ee[t0] + ee[t0 + 1] + ee[t0 + 2]) / 3, a = (aa[t0] + aa[t0 + 1] + aa[t0 + 2]) / 3;
      var px = (p.getX(t0) + p.getX(t0 + 1) + p.getX(t0 + 2)) / 3, py = (p.getY(t0) + p.getY(t0 + 1) + p.getY(t0 + 2)) / 3, pz = (p.getZ(t0) + p.getZ(t0 + 1) + p.getZ(t0 + 2)) / 3;
      var lp = Math.sqrt(px * px + py * py + pz * pz) || 1;
      px /= lp; py /= lp; pz /= lp;
      var lereng = 1 - (fn[q * 3] * px + fn[q * 3 + 1] * py + fn[q * 3 + 2] * pz);
      if (a < rIn) c.copy(C.plot);
      else if (e <= 0) c.copy(C.pasir).lerp(C.dalam, ss(0, -0.7, e));      // dasar laut: pasir dangkal ke biru dalam
      else {
        if (e < 0.05) c.copy(C.pasir);
        else if (e < 0.3) c.copy(C.terang);
        else if (e < 0.55) c.copy(C.gelap);
        else if (e < 0.78) c.copy(C.batu);
        else c.copy(C.puncak);
        if (e > 0.04) c.lerp(C.batu, ss(0.05, 0.2, lereng) * 0.8);
      }
      var nz = vnoise(px * 26, py * 26, pz * 26, seed + 9);
      c.offsetHSL(0, 0, (nz - 0.5) * 0.09 + (rnd() - 0.5) * 0.02);
      for (var m = 0; m < 3; m++) { warna[(t0 + m) * 3] = c.r; warna[(t0 + m) * 3 + 1] = c.g; warna[(t0 + m) * 3 + 2] = c.b; }
    }
    g.setAttribute("color", new THREE.BufferAttribute(warna, 3));
    var mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = true; mesh.receiveShadow = true;

    var grup = new THREE.Group();
    grup.add(mesh);

    /* 4) Laut transparan (kilap), atmosfer bercahaya, dan awan */
    var laut = new THREE.Mesh(
      new THREE.SphereGeometry(R, 96, 64),
      new THREE.MeshPhongMaterial({ color: pal.dalam, transparent: true, opacity: 0.6, shininess: 110, specular: 0x9fb4c4, depthWrite: false })
    );
    laut.renderOrder = 1;
    grup.add(laut);

    var atmos = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.24, 64, 48),
      new THREE.ShaderMaterial({
        uniforms: { warna: { value: new THREE.Color(pal.atmos) } },
        vertexShader: "varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform vec3 warna; varying vec3 vN; void main(){ float i = pow(max(0.0, 0.64 - dot(vN, vec3(0.0, 0.0, 1.0))), 3.0); gl_FragColor = vec4(warna * i * 1.5, i); }",
        side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
      })
    );
    grup.add(atmos);

    var dummy = new THREE.Object3D(), qs = new THREE.Quaternion();
    var awan = new THREE.Group();
    var puff = [];
    for (var ck = 0; ck < 12; ck++) {
      var cz = rnd() * 2 - 1, cph = rnd() * 6.2832, cr = Math.sqrt(1 - cz * cz);
      var cd = new THREE.Vector3(cr * Math.cos(cph), cz, cr * Math.sin(cph));
      var banyak = 4 + Math.floor(rnd() * 3);
      for (var cj = 0; cj < banyak; cj++) {
        puff.push({ d: cd, dx: (rnd() - 0.5) * 1.1, dy: (rnd() - 0.5) * 0.4, dz: (rnd() - 0.5) * 1.1, s: 0.3 + rnd() * 0.3 });
      }
    }
    var awanMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, flatShading: true, depthWrite: false }),
      puff.length
    );
    puff.forEach(function (t, k) {
      dummy.position.copy(t.d).multiplyScalar(R + 1.9);
      dummy.position.x += t.dx; dummy.position.y += t.dy; dummy.position.z += t.dz;
      dummy.quaternion.setFromUnitVectors(UP, t.d);
      dummy.scale.set(t.s * 1.4, t.s * 0.75, t.s * 1.1);
      dummy.updateMatrix();
      awanMesh.setMatrixAt(k, dummy.matrix);
    });
    awanMesh.instanceMatrix.needsUpdate = true;
    awan.add(awanMesh);
    grup.add(awan);

    /* Potret medan alami di sekitar lubang (tanpa plot datar) untuk tekstur potongan puzzle */
    var elevAlam = muat.elev, P255 = {};
    ["dalam", "dangkal", "pasir", "terang", "gelap", "batu", "puncak"].forEach(function (k) { P255[k] = [C[k].r * 255, C[k].g * 255, C[k].b * 255]; });
    var TANGGA = [[0.0, "pasir"], [0.1, "terang"], [0.3, "gelap"], [0.52, "batu"], [1.15, "puncak"]];
    function campur(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
    function warnaEl(e) {
      if (e <= 0) return campur(P255.dangkal, P255.dalam, ss(0, -0.6, e));
      for (var k = 0; k < TANGGA.length - 1; k++) {
        if (e < TANGGA[k + 1][0]) return campur(P255[TANGGA[k][1]], P255[TANGGA[k + 1][1]], ss(TANGGA[k][0], TANGGA[k + 1][0], e));
      }
      return P255.puncak;
    }
    // Tabel warna per ketinggian supaya pengisian piksel cepat
    var LUT = new Uint8ClampedArray(512 * 3);
    for (var li = 0; li < 512; li++) {
      var cl = warnaEl(-0.8 + li / 511 * 2.1);
      LUT[li * 3] = cl[0]; LUT[li * 3 + 1] = cl[1]; LUT[li * 3 + 2] = cl[2];
    }
    // Mengembalikan piksel RGBA N x N yang mencakup area [-0.85, 0.85] satuan bentuk di sekitar lubang
    function potret(d, kanan, atasT, uk, N, idx) {
      var G = 20, ext = 0.85, grid = new Float32Array((G + 1) * (G + 1)), gx, gy;
      for (gy = 0; gy <= G; gy++) {
        for (gx = 0; gx <= G; gx++) {
          var xs = (gx / G * 2 - 1) * ext * uk, ys = (1 - gy / G * 2) * ext * uk;
          var vx = d.x * R + kanan.x * xs + atasT.x * ys, vy = d.y * R + kanan.y * xs + atasT.y * ys, vz = d.z * R + kanan.z * xs + atasT.z * ys;
          var lv = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
          grid[gy * (G + 1) + gx] = elevAlam(vx / lv, vy / lv, vz / lv);
        }
      }
      function bil(fx, fy) {          // interpolasi halus agar tidak terlihat kotak-kotak
        fx = Math.min(G - 1e-6, Math.max(0, fx)); fy = Math.min(G - 1e-6, Math.max(0, fy));
        var x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, i0 = y0 * (G + 1) + x0;
        tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        return lerp(lerp(grid[i0], grid[i0 + 1], tx), lerp(grid[i0 + G + 1], grid[i0 + G + 2], tx), ty);
      }
      var E = new Float32Array(N * N), px, py;
      for (py = 0; py < N; py++) for (px = 0; px < N; px++) E[py * N + px] = bil((px + 0.5) / N * G, (py + 0.5) / N * G);
      var data = new Uint8ClampedArray(N * N * 4), gain = 12;
      for (py = 0; py < N; py++) {
        var yA = Math.max(0, py - 2), yB = Math.min(N - 1, py + 2);
        for (px = 0; px < N; px++) {
          var xA = Math.max(0, px - 2), xB = Math.min(N - 1, px + 2), e = E[py * N + px];
          var dEx = E[py * N + xB] - E[py * N + xA], dEy = E[yA * N + px] - E[yB * N + px];
          var shade = 1 + Math.max(-0.2, Math.min(0.2, (0.6 * dEx - 0.7 * dEy) * gain * (e > 0 ? 1 : 0.25)));
          var mm = shade * (0.95 + hash(px, py, idx + 3, seed + 77) * 0.1);
          var li2 = Math.min(511, Math.max(0, ((e + 0.8) / 2.1 * 511) | 0)) * 3, o4 = (py * N + px) * 4;
          data[o4] = LUT[li2] * mm; data[o4 + 1] = LUT[li2 + 1] * mm; data[o4 + 2] = LUT[li2 + 2] * mm; data[o4 + 3] = 255;
        }
      }
      var pohon = [], rr = rng(seed * 7 + idx * 31 + 5);
      for (var k = 0; k < 24; k++) {
        var tx2 = rr() * N, ty2 = rr() * N, te = E[Math.min(N - 1, ty2 | 0) * N + Math.min(N - 1, tx2 | 0)];
        var rad = N * (0.016 + rr() * 0.016), wr = pal.daun[Math.floor(rr() * pal.daun.length)];
        if (te > 0.12 && te < 0.55) pohon.push({ x: tx2, y: ty2, r: rad, c: wr });
      }
      return { data: data, pohon: pohon };
    }

    /* 5) Dekorasi: tidak di air, tidak di plot lubang */
    function sebar(maks, coba, cek) {
      var hasil = [];
      for (var k = 0; k < coba && hasil.length < maks; k++) {
        var z = rnd() * 2 - 1, ph = rnd() * 6.2832, r = Math.sqrt(1 - z * z);
        v.set(r * Math.cos(ph), z, r * Math.sin(ph));
        muat(v.x, v.y, v.z, o);
        if (o.h > 0.02 && o.a > rOut * 1.1 && cek(elEff(o.h, o.el))) hasil.push({ d: v.clone(), h: o.h });
      }
      return hasil;
    }
    function matriks(t, smin, smax, tinggiRel) {
      var s = smin + rnd() * (smax - smin);
      dummy.position.copy(t.d).multiplyScalar(R + t.h - 0.02);
      dummy.quaternion.setFromUnitVectors(UP, t.d);
      qs.setFromAxisAngle(UP, rnd() * 6.2832);
      dummy.quaternion.multiply(qs);
      dummy.scale.set(s, s * (tinggiRel ? 0.7 + rnd() * 0.7 : 1), s);
      dummy.updateMatrix();
      return dummy.matrix;
    }
    function lambert(col) { return new THREE.MeshLambertMaterial({ color: col || 0xffffff, flatShading: true }); }
    function geo(g0, tx, ty, tz) { g0.translate(tx || 0, ty || 0, tz || 0); return g0; }
    function siapkan(im, bayang) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = !!bayang; im.receiveShadow = true;
      if (im.count > 0) grup.add(im);
    }
    var col = new THREE.Color();

    /* pohon: batang + tajuk dua lapis (pinus berupa dua kerucut, pohon bulat berupa dua bola) */
    var pohon = sebar(150, 1000, function (e) { return e > 0.1 && e < 0.7; });
    var batangIm = new THREE.InstancedMesh(geo(new THREE.CylinderGeometry(0.045, 0.06, 0.26, 6), 0, 0.13), lambert(pal.batang), pohon.length || 1);
    var cone1 = new THREE.InstancedMesh(geo(new THREE.ConeGeometry(0.26, 0.5, 8), 0, 0.41), lambert(), pohon.length || 1);
    var cone2 = new THREE.InstancedMesh(geo(new THREE.ConeGeometry(0.19, 0.42, 8), 0, 0.64), lambert(), pohon.length || 1);
    var bola1 = new THREE.InstancedMesh(geo(new THREE.IcosahedronGeometry(0.27, 1), 0, 0.42), lambert(), pohon.length || 1);
    var bola2 = new THREE.InstancedMesh(geo(new THREE.IcosahedronGeometry(0.18, 1), 0.12, 0.6, 0.05), lambert(), pohon.length || 1);
    var ci = 0, cb = 0;
    pohon.forEach(function (t, i) {
      var m = matriks(t, 0.8, 1.35, false);
      batangIm.setMatrixAt(i, m);
      col.set(pal.daun[Math.floor(rnd() * pal.daun.length)]);
      if (i % 2 === 0) {
        cone1.setMatrixAt(ci, m); cone1.setColorAt(ci, col);
        cone2.setMatrixAt(ci, m); col.offsetHSL(0, 0, 0.05); cone2.setColorAt(ci, col); ci++;
      } else {
        bola1.setMatrixAt(cb, m); bola1.setColorAt(cb, col);
        bola2.setMatrixAt(cb, m); col.offsetHSL(0, 0, 0.05); bola2.setColorAt(cb, col); cb++;
      }
    });
    batangIm.count = pohon.length; cone1.count = ci; cone2.count = ci; bola1.count = cb; bola2.count = cb;
    [batangIm, cone1, cone2, bola1, bola2].forEach(function (im) { siapkan(im, true); });

    /* rumput: kerucut kecil agar padang terlihat berumput */
    var rumput = sebar(400, 1600, function (e) { return e > 0.06 && e < 0.55; });
    if (rumput.length) {
      var rim = new THREE.InstancedMesh(geo(new THREE.ConeGeometry(0.045, 0.15, 4), 0, 0.075), lambert(), rumput.length);
      rumput.forEach(function (t, i) {
        rim.setMatrixAt(i, matriks(t, 0.8, 1.5, true));
        col.set(rnd() < 0.5 ? pal.terang : pal.gelap).offsetHSL(0, 0.05, -0.08 + rnd() * 0.05);
        rim.setColorAt(i, col);
      });
      siapkan(rim, false);
    }

    /* bunga kecil berwarna: tangkai + kepala */
    var bunga = sebar(250, 1200, function (e) { return e > 0.08 && e < 0.6; });
    if (bunga.length) {
      var tangkai = new THREE.InstancedMesh(geo(new THREE.CylinderGeometry(0.01, 0.012, 0.12, 4), 0, 0.06), lambert(0x8fcf94), bunga.length);
      var kepala = new THREE.InstancedMesh(geo(new THREE.IcosahedronGeometry(0.055, 0), 0, 0.13), lambert(), bunga.length);
      bunga.forEach(function (t, i) {
        var m = matriks(t, 0.8, 1.2, false);
        tangkai.setMatrixAt(i, m);
        kepala.setMatrixAt(i, m);
        col.set(pal.bunga[Math.floor(rnd() * pal.bunga.length)]);
        kepala.setColorAt(i, col);
      });
      siapkan(tangkai, false); siapkan(kepala, false);
    }

    /* batu */
    var batu = sebar(70, 700, function (e) { return e > 0.03 && e < 0.9; });
    if (batu.length) {
      var bim = new THREE.InstancedMesh(geo(new THREE.DodecahedronGeometry(0.11, 0), 0, 0.04), lambert(), batu.length);
      batu.forEach(function (t, i) {
        bim.setMatrixAt(i, matriks(t, 0.7, 1.5, true));
        col.set(pal.batuDeko[Math.floor(rnd() * pal.batuDeko.length)]);
        bim.setColorAt(i, col);
      });
      siapkan(bim, true);
    }

    /* 6) Elemen khas tiap map: setiap planet punya ciri sendiri, bukan hanya beda warna.
          Padang Hijau: kincir angin, domba, gulungan jerami.
          Lembah Emas: tumpukan emas, kristal emas, kilau berkedip.
          Pulau Karang: karang di laut dangkal, pohon kelapa, bintang laut dan kerang di pantai.
          Pulau Senja: lentera bertiang, kristal ungu, lampion terbang, kunang-kunang. */
    var animasi = [], waktu = 0, jenis = level % PALET.length;
    function sebarBebas(maks, coba, cek) {       // seperti sebar(), tetapi boleh di bawah air (untuk karang)
      var hasil = [];
      for (var k = 0; k < coba && hasil.length < maks; k++) {
        var z = rnd() * 2 - 1, ph = rnd() * 6.2832, r = Math.sqrt(1 - z * z);
        v.set(r * Math.cos(ph), z, r * Math.sin(ph));
        muat(v.x, v.y, v.z, o);
        if (o.a > rOut * 1.15 && cek(elEff(o.h, o.el), o.h)) hasil.push({ d: v.clone(), h: o.h });
      }
      return hasil;
    }
    function phong(c, emis, kilap) {
      return new THREE.MeshPhongMaterial({ color: c, emissive: emis || 0x000000, shininess: kilap || 30, specular: kilap ? 0xfff3c4 : 0x222222, flatShading: true });
    }
    function dasar(c) { return new THREE.MeshBasicMaterial({ color: c }); }   // tidak terpengaruh cahaya: kesan menyala
    /* satu matriks per objek dipakai semua bagiannya, supaya bagian-bagian tetap menyatu */
    function rakit(daftar, smin, smax, bagian, bayang) {
      if (!daftar.length) return [];
      var ims = bagian.map(function (b) { return new THREE.InstancedMesh(b.g, b.m, daftar.length); });
      daftar.forEach(function (t, i) {
        var m = matriks(t, smin, smax, false);
        ims.forEach(function (im, j) {
          im.setMatrixAt(i, m);
          var w = bagian[j].w;
          if (w) { col.set(w[Math.floor(rnd() * w.length)]); im.setColorAt(i, col); }
        });
      });
      ims.forEach(function (im) { siapkan(im, bayang); });
      return ims;
    }
    function miring(g0, rx, rz) { g0.rotateX(rx || 0); g0.rotateZ(rz || 0); return g0; }
    function pasang(obj, t, yaw) {               // letakkan Object3D tegak di permukaan planet
      obj.position.copy(t.d).multiplyScalar(R + t.h - 0.02);
      obj.quaternion.setFromUnitVectors(UP, t.d);
      qs.setFromAxisAngle(UP, yaw); obj.quaternion.multiply(qs);
      grup.add(obj);
    }
    function bayangi(obj) { obj.traverse(function (x) { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); }

    if (jenis === 0) {
      /* kincir angin dengan baling-baling yang berputar */
      var kincir = sebar(8, 800, function (e) { return e > 0.12 && e < 0.4; });
      var mTubuh = phong(0xfbf4e6), mAtap = phong(0xe58f7a), mBaling = phong(0xfffdf8), mPoros = phong(0x8a6b5c);
      kincir.forEach(function (t) {
        var g = new THREE.Group(), s = 1.4 + rnd() * 0.35;
        g.add(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.1, 0.16, 0.62, 8), 0, 0.31), mTubuh));
        g.add(new THREE.Mesh(geo(new THREE.ConeGeometry(0.15, 0.2, 8), 0, 0.72), mAtap));
        g.add(new THREE.Mesh(geo(new THREE.BoxGeometry(0.08, 0.12, 0.02), 0, 0.12, 0.14), mPoros));
        var baling = new THREE.Group();
        baling.position.set(0, 0.56, 0.15);
        baling.add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mPoros));
        for (var b = 0; b < 4; b++) {
          var bilah = new THREE.Mesh(geo(new THREE.BoxGeometry(0.07, 0.34, 0.012), 0, 0.2, 0.01), mBaling);
          bilah.rotation.z = b * Math.PI / 2;
          baling.add(bilah);
        }
        g.add(baling);
        g.scale.setScalar(s);
        bayangi(g);
        pasang(g, t, rnd() * 6.2832);
        var laju = 1.2 + rnd() * 0.8;
        animasi.push(function (dt) { baling.rotation.z += dt * laju; });
      });
      /* domba: badan berbulu, kepala gelap, empat kaki */
      var gKaki = function (x, z) { return { g: geo(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 4), x, 0.035, z), m: lambert(0x5a4a50) }; };
      rakit(sebar(46, 1000, function (e) { return e > 0.08 && e < 0.32; }), 1.6, 1.9, [
        { g: geo(new THREE.IcosahedronGeometry(0.075, 1).scale(1.35, 1, 1), 0, 0.11), m: lambert(), w: ["#ffffff", "#fbf6ee", "#f3ece6"] },
        { g: geo(new THREE.IcosahedronGeometry(0.038, 0), 0.11, 0.14), m: lambert(0x4a3b45) },
        gKaki(0.05, 0.03), gKaki(0.05, -0.03), gKaki(-0.05, 0.03), gKaki(-0.05, -0.03)
      ], true);
      /* gulungan jerami */
      rakit(sebar(30, 800, function (e) { return e > 0.08 && e < 0.3; }), 1.5, 1.9, [
        { g: geo(miring(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), 0, Math.PI / 2), 0, 0.068), m: lambert(), w: ["#f2d27a", "#e8c36a", "#f6dd94"] }
      ], true);
    }

    if (jenis === 1) {
      /* tumpukan emas: gundukan berkilau dengan bongkahan di atasnya */
      var mEmas = phong(0xf2bf3f, 0x4a2c00, 90);
      var bongkah = function (x, y, z, r) { return { g: geo(new THREE.OctahedronGeometry(r, 0), x, y, z), m: mEmas }; };
      var tumpukan = sebar(40, 1000, function (e) { return e > 0.1 && e < 0.6; });
      rakit(tumpukan, 1.7, 2.5, [
        { g: geo(new THREE.ConeGeometry(0.2, 0.15, 9), 0, 0.075), m: mEmas },
        bongkah(0, 0.17, 0, 0.055), bongkah(0.09, 0.07, 0.05, 0.045), bongkah(-0.08, 0.06, 0.07, 0.05),
        bongkah(0.03, 0.06, -0.12, 0.045), bongkah(-0.12, 0.03, -0.05, 0.04)
      ], true);
      /* kristal emas yang mencuat dari bukit dan gunung */
      var mKristal = phong(0xffd66b, 0x6a4300, 110);
      var kristal = function (h, rx, rz, x, z) { return { g: geo(miring(new THREE.OctahedronGeometry(0.06, 0).scale(1, h, 1), rx, rz), x, 0.06 * h * 0.8, z), m: mKristal }; };
      rakit(sebar(30, 1000, function (e) { return e > 0.35 && e < 0.95; }), 1.6, 2.4, [
        kristal(4.2, 0, 0, 0, 0), kristal(3, 0.35, 0.25, 0.06, 0.05), kristal(2.6, -0.4, -0.3, -0.06, -0.03), kristal(2.2, 0.2, -0.45, -0.04, 0.07)
      ], true);
      /* kilau kecil yang berkedip di atas tumpukan emas */
      var kilau = [new THREE.MeshBasicMaterial({ color: 0xfffbe0, transparent: true }), new THREE.MeshBasicMaterial({ color: 0xfffbe0, transparent: true })];
      [0, 1].forEach(function (f) {
        var daftar = tumpukan.filter(function (t, i) { return i % 2 === f; });
        if (!daftar.length) return;
        var im = new THREE.InstancedMesh(geo(new THREE.OctahedronGeometry(0.028, 0).scale(0.5, 1.6, 0.5), 0, 0.32), kilau[f], daftar.length);
        daftar.forEach(function (t, i) { im.setMatrixAt(i, matriks(t, 1.8, 2.4, false)); });
        siapkan(im, false);
        animasi.push(function (dt, w) { kilau[f].opacity = Math.max(0, Math.sin(w * 2.6 + f * 3.1)); });
      });
    }

    if (jenis === 2) {
      /* karang bercabang dan karang otak di laut dangkal (terlihat menembus air) */
      var cabang = function (r, h, rx, rz) { return { g: geo(miring(geo(new THREE.CylinderGeometry(r * 0.7, r, h, 6), 0, h / 2), rx, rz), 0, 0), m: lambert(), w: ["#ff8fa8", "#ff9f7a", "#c99cf0", "#ffb3c9"] }; };
      var dasarAir = function (e, h) { return e < -0.01 && e > -0.32 && h > -0.16; };
      rakit(sebarBebas(70, 1600, dasarAir), 1.5, 2.3, [
        { g: new THREE.SphereGeometry(0.07, 8, 5, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.6, 1), m: lambert(), w: ["#ff8fa8", "#ff9f7a", "#c99cf0"] },
        cabang(0.03, 0.3, 0, 0), cabang(0.022, 0.22, 0.5, 0.3), cabang(0.022, 0.22, -0.45, -0.35), cabang(0.018, 0.18, 0.2, -0.6)
      ], false);
      rakit(sebarBebas(45, 1600, dasarAir), 1.5, 2.2, [
        { g: new THREE.SphereGeometry(0.1, 10, 6, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.75, 1), m: lambert(), w: ["#ffd08a", "#ff9fb0", "#9fe0ff"] }
      ], false);
      /* pohon kelapa: batang melengkung dan daun yang terkulai */
      var mBatang = lambert(0xc99a78);
      var ruas = function (y, x, r) { return { g: geo(miring(new THREE.CylinderGeometry(r * 0.85, r, 0.16, 6), 0, -0.18), x, y), m: mBatang }; };
      var daun = function (a) {
        var g0 = new THREE.ConeGeometry(0.06, 0.4, 4).scale(1, 1, 0.25);
        g0.translate(0, 0.2, 0); g0.rotateX(1.95); g0.rotateY(a);
        return { g: geo(g0, 0.1, 0.62), m: lambert(), w: ["#6fc98f", "#8fd89a", "#5fb88a"] };
      };
      rakit(sebar(32, 1000, function (e) { return e > 0.0 && e < 0.14; }), 1.3, 1.65, [
        ruas(0.08, 0, 0.04), ruas(0.23, 0.025, 0.036), ruas(0.38, 0.055, 0.032), ruas(0.53, 0.085, 0.028),
        { g: geo(new THREE.IcosahedronGeometry(0.035, 0), 0.1, 0.6, 0.03), m: lambert(0x8a6250) },
        daun(0), daun(1.26), daun(2.51), daun(3.77), daun(5.03)
      ], true);
      /* bintang laut dan kerang di pantai */
      var bintang = new THREE.Shape();
      for (var p = 0; p < 10; p++) {
        var sud = p * Math.PI / 5 - Math.PI / 2, jr = p % 2 ? 0.026 : 0.065;
        if (p) bintang.lineTo(Math.cos(sud) * jr, Math.sin(sud) * jr); else bintang.moveTo(Math.cos(sud) * jr, Math.sin(sud) * jr);
      }
      var gBintang = new THREE.ExtrudeGeometry(bintang, { depth: 0.018, bevelEnabled: false });
      gBintang.rotateX(-Math.PI / 2);
      rakit(sebar(40, 900, function (e) { return e > 0.0 && e < 0.08; }), 1.5, 2.1, [
        { g: geo(gBintang, 0, 0.025), m: lambert(), w: ["#ff8f7a", "#ffb35a", "#ff9fc0"] }
      ], false);
      rakit(sebar(40, 900, function (e) { return e > 0.0 && e < 0.08; }), 1.5, 2.1, [
        { g: geo(new THREE.SphereGeometry(0.05, 8, 4, 0, Math.PI).scale(1, 0.55, 1), 0, 0.012), m: lambert(), w: ["#fff4f0", "#ffe3d6", "#f7d2e8"] }
      ], false);
    }

    if (jenis === 3) {
      /* lentera bertiang yang menyala */
      var mTiang = lambert(0x6c5470);
      var lentera = sebar(34, 1000, function (e) { return e > 0.06 && e < 0.45; });
      rakit(lentera, 1.4, 1.7, [
        { g: geo(new THREE.CylinderGeometry(0.012, 0.016, 0.42, 5), 0, 0.21), m: mTiang },
        { g: geo(new THREE.BoxGeometry(0.1, 0.012, 0.1), 0, 0.48), m: mTiang },
        { g: geo(new THREE.BoxGeometry(0.075, 0.09, 0.075), 0, 0.43), m: dasar(0xffd98a) },
        { g: geo(new THREE.ConeGeometry(0.075, 0.06, 4).rotateY(Math.PI / 4), 0, 0.51), m: mTiang }
      ], true);
      /* kristal ungu yang berpendar lembut */
      var mUngu = phong(0xc8a2f0, 0x3a1d5c, 80);
      var kUngu = function (h, rx, rz, x, z) { return { g: geo(miring(new THREE.CylinderGeometry(0, 0.05, 0.1 * h, 6), rx, rz), x, 0.05 * h, z), m: mUngu }; };
      rakit(sebar(32, 1000, function (e) { return e > 0.3 && e < 0.95; }), 1.7, 2.5, [
        kUngu(4, 0, 0, 0, 0), kUngu(2.8, 0.4, 0.2, 0.05, 0.05), kUngu(2.4, -0.35, -0.35, -0.05, -0.02), kUngu(2, 0.1, -0.5, -0.03, 0.06)
      ], true);
      /* lampion terbang yang melayang mengelilingi planet */
      var langit = new THREE.Group(), mLampion = dasar(0xffc48a);
      var gLampion = new THREE.CylinderGeometry(0.11, 0.085, 0.2, 8), lampion = [];
      for (var l = 0; l < 16; l++) {
        var zz = rnd() * 1.6 - 0.8, pp = rnd() * 6.2832, rr2 = Math.sqrt(1 - zz * zz);
        var arah = new THREE.Vector3(rr2 * Math.cos(pp), zz, rr2 * Math.sin(pp));
        var lm = new THREE.Mesh(gLampion, mLampion);
        lm.quaternion.setFromUnitVectors(UP, arah);
        lampion.push({ m: lm, d: arah, r: R + 1.2 + rnd() * 0.9, f: rnd() * 6.2832 });
        langit.add(lm);
      }
      grup.add(langit);
      animasi.push(function (dt, w) {
        langit.rotation.y -= dt * 0.04;
        lampion.forEach(function (x) { x.m.position.copy(x.d).multiplyScalar(x.r + Math.sin(w * 0.9 + x.f) * 0.12); });
      });
      /* kunang-kunang di sekitar hutan */
      var kunang = sebar(140, 1400, function (e) { return e > 0.1 && e < 0.6; });
      if (kunang.length) {
        var pos = new Float32Array(kunang.length * 3);
        kunang.forEach(function (t, i) {
          var tinggi = R + t.h + 0.15 + rnd() * 0.45;
          pos[i * 3] = t.d.x * tinggi; pos[i * 3 + 1] = t.d.y * tinggi; pos[i * 3 + 2] = t.d.z * tinggi;
        });
        var gk = new THREE.BufferGeometry();
        gk.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        var mk = new THREE.PointsMaterial({ color: 0xfff2a8, size: 0.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        var titikKunang = new THREE.Points(gk, mk);
        grup.add(titikKunang);
        animasi.push(function (dt, w) { mk.opacity = 0.55 + 0.45 * Math.sin(w * 1.7); titikKunang.rotation.y = Math.sin(w * 0.2) * 0.01; });
      }
    }

    return {
      mesh: mesh, grup: grup, palet: pal, titik: tl, ukuran: uk, potret: potret,
      jenisMedan: function (d) {
        var e = elevAlam(d.x, d.y, d.z);
        return e <= -0.35 ? "Laut dalam" : e <= 0 ? "Laut dangkal" : e < 0.1 ? "Pantai" : e < 0.3 ? "Padang rumput" : e < 0.55 ? "Hutan" : e < 0.8 ? "Perbukitan" : "Pegunungan";
      },
      radiusDi: function (d) { muat(d.x, d.y, d.z, o); return R + o.h; },
      update: function (dt) {
        awan.rotation.y += dt * 0.025; awan.rotation.x += dt * 0.006;
        waktu += dt;
        for (var k = 0; k < animasi.length; k++) animasi[k](dt, waktu);
      },
      buang: function () {
        grup.traverse(function (x) {
          if (x.geometry) x.geometry.dispose();
          if (x.material) x.material.dispose();
        });
        if (grup.parent) grup.parent.remove(grup);
      }
    };
  }

  return { bangun: bangun, titik: titik, ukuran: ukuran, palet: PALET };
})();
