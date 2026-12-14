/* Bumi Puzzle: globe low poly 3D dengan potongan jigsaw (three.js r128, skrip global) */
(function () {
  "use strict";

  var KUNCI = "bumi-puzzle-v1";
  var LEVEL = [8, 12, 20, 32];
  var MODE = ["Mudah", "Sedang", "Sulit", "Ahli"];
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Progres (localStorage) ---------- */
  var state = { level: 0, placed: {} };
  try {
    var tersimpan = JSON.parse(localStorage.getItem(KUNCI));
    if (tersimpan && typeof tersimpan.level === "number" && tersimpan.placed) state = tersimpan;
  } catch (e) {}
  if (!state.waktu || typeof state.waktu !== "object") state.waktu = {};
  // level tertinggi yang sudah terbuka; dipisah dari level yang sedang dimainkan supaya main ulang level lama tidak mengunci level di atasnya
  if (typeof state.tertinggi !== "number" || state.tertinggi < state.level) state.tertinggi = state.level;
  var detikLevel = 0, selesaiLevel = false, detikTampil = -1;
  function formatWaktu(d) {
    d = Math.floor(d);
    var m = Math.floor(d / 60), sd = d % 60;
    return (m < 10 ? "0" : "") + m + ":" + (sd < 10 ? "0" : "") + sd;
  }
  function tampilWaktu(paksa) {
    var d = Math.floor(detikLevel);
    if (!paksa && d === detikTampil) return;
    detikTampil = d;
    $("waktu").textContent = formatWaktu(d);
  }
  function simpan() {
    state.waktu[state.level] = Math.floor(detikLevel); try { localStorage.setItem(KUNCI, JSON.stringify(state)); } catch (e) {} }

  /* ---------- Scene ---------- */
  var kanvas = $("kanvas");
  var renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true, alpha: true });
  var pr = Math.min(window.devicePixelRatio || 1, 2.5);   // resolusi tinggi; turun otomatis bila perangkat berat
  renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  var scene = new THREE.Scene();
  var kamera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  kamera.position.z = 15;
  var zAwal = 15, zDekat = 9, zJauh = 22;      // dihitung ulang di ukur() agar globe memenuhi layar
  scene.add(new THREE.HemisphereLight(0xfff3e8, 0xc4aed6, 0.8));
  var matahari = new THREE.DirectionalLight(0xfff6e8, 0.95);
  matahari.position.set(6, 8, 10);
  matahari.castShadow = true;
  matahari.shadow.mapSize.set(2048, 2048);
  matahari.shadow.camera.left = -8; matahari.shadow.camera.right = 8;
  matahari.shadow.camera.top = 8; matahari.shadow.camera.bottom = -8;
  matahari.shadow.camera.near = 1; matahari.shadow.camera.far = 40;
  matahari.shadow.bias = -0.0006;
  matahari.shadow.normalBias = 0.03;
  scene.add(matahari);
  var cahayaTepi = new THREE.DirectionalLight(0xbfd8ff, 0.35);   // cahaya tepi dari belakang untuk kesan volume
  cahayaTepi.position.set(-8, -3, -6);
  scene.add(cahayaTepi);

  var globe = new THREE.Group();
  scene.add(globe);
  var lubangG = new THREE.Group();
  globe.add(lubangG);

  /* ---------- Planet (dibuat ulang tiap level oleh js/planet.js) ---------- */
  var planetObj = null, planet = null;
  // Tema antarmuka mengikuti planet: urutannya sama dengan palet di planet.js
  var TEMA = [{ k: "padang", n: "Pulau Padang Hijau" }, { k: "lembah", n: "Lembah Emas" }, { k: "karang", n: "Pulau Karang" }, { k: "senja", n: "Pulau Senja" }];
  function terapkanTema() {
    var t = TEMA[state.level % TEMA.length];
    document.body.setAttribute("data-tema", t.k);
    return t;
  }

  /* ---------- Bentuk jigsaw: setiap lubang punya siluet sendiri, tidak bergantung pada warna ---------- */
  var GAYA = [{ w: 0.14, h: 0.3 }, { w: 0.16, h: 0.4 }, { w: 0.18, h: 0.34 }];   // lebar dasar dan tinggi tonjolan
  var POSISI = [0.4, 0.5, 0.6];
  var SISI = [[-0.5, -0.5, 0.5, -0.5], [0.5, -0.5, 0.5, 0.5], [0.5, 0.5, -0.5, 0.5], [-0.5, 0.5, -0.5, -0.5]];  // bawah, kanan, atas, kiri
  var matGelap = new THREE.MeshBasicMaterial({ color: 0x6e5a66, side: THREE.DoubleSide });
  var WARNA_RIM = new THREE.Color(0xfff6e6), WARNA_POTONG = new THREE.Color(0xffe9c9);
  var geoLubangL = [], geoPotongL = [];

  // t: 0 rata, 1 tonjolan keluar, 2 lekukan ke dalam
  function gambarSisi(pen, k, sp) {
    var A = SISI[k], ux = A[2] - A[0], uy = A[3] - A[1];
    if (!sp.t) { pen.lineTo(A[2], A[3]); return; }
    var nx = uy, ny = -ux, G = GAYA[sp.g], hk = (sp.t === 1 ? 1 : -1) * G.h;
    function P(sk, hh) { return [A[0] + ux * sk + nx * hh, A[1] + uy * sk + ny * hh]; }
    var p1 = P(sp.p - G.w, 0), p2 = P(sp.p + G.w, 0), c1 = P(sp.p - G.w * 3.3, hk), c2 = P(sp.p + G.w * 3.3, hk);
    pen.lineTo(p1[0], p1[1]);
    pen.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]);
    pen.lineTo(A[2], A[3]);
  }
  function lintasan(resep, pen) {
    pen.moveTo(-0.5, -0.5);
    for (var k = 0; k < 4; k++) gambarSisi(pen, k, resep[k]);
    pen.closePath();
  }
  function bedaSisi(a, b) {
    var n = 0;
    for (var k = 0; k < 4; k++) if (a[k].t !== b[k].t || (a[k].t && a[k].g !== b[k].g)) n++;
    return n;
  }
  // Resep unik: tiap potongan berbeda di minimal dua sisi dari potongan lain agar mudah dibedakan
  function buatResep(n, rnd) {
    var hasil = [], tanda = {}, coba = 0;
    while (hasil.length < n && coba < 20000) {
      coba++;
      var r = [], aktif = 0, k;
      for (k = 0; k < 4; k++) {
        var u = rnd(), t = u < 0.15 ? 0 : (u < 0.55 ? 1 : 2);
        if (t) aktif++;
        r.push({ t: t, g: Math.floor(rnd() * 3), p: POSISI[Math.floor(rnd() * 3)] });
      }
      var tabrak = false;
      for (k = 0; k < 4; k++) if (r[k].t === 2 && r[(k + 1) % 4].t === 2) tabrak = true;   // dua lekukan bersebelahan bisa saling potong
      if (aktif < 2 || tabrak) continue;
      var sig = r.map(function (e) { return e.t ? e.t + "." + e.g + "." + e.p : "0"; }).join("|");
      if (tanda[sig]) continue;
      var minBeda = coba < 10000 ? 2 : 1;
      if (hasil.some(function (o) { return bedaSisi(o, r) < minBeda; })) continue;
      tanda[sig] = 1;
      hasil.push(r);
    }
    return hasil;
  }
  // Ikon SVG potongan (sumbu y dibalik karena SVG menghadap ke bawah)
  function ikonSvg(resep) {
    var d = "";
    function f(v) { return Math.round(v * 1000) / 1000; }
    lintasan(resep, {
      moveTo: function (x, y) { d += "M" + f(x) + " " + f(-y); },
      lineTo: function (x, y) { d += "L" + f(x) + " " + f(-y); },
      bezierCurveTo: function (a1, b1, c1, e1, x, y) { d += "C" + f(a1) + " " + f(-b1) + " " + f(c1) + " " + f(-e1) + " " + f(x) + " " + f(-y); },
      closePath: function () { d += "Z"; }
    });
    return '<svg viewBox="-0.85 -0.85 1.7 1.7" aria-hidden="true" focusable="false"><path d="' + d +
      '" fill="#fff3dc" stroke="#4a3b45" stroke-width="0.05" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="#ffffff" stroke-width="0.025" stroke-linejoin="round" opacity="0.85" transform="scale(0.92)"/></svg>';
  }

  /* ---------- Level ---------- */
  var lubang = [], terpilih = null, animasi = [], fokusT = null;
  var hover = null, petunjukH = null, petunjukSampai = 0, getar = [], waktu = 0, abaiKlik = false, tarik = null;
  var EMAS = new THREE.Color(1.0, 0.72, 0.25);
  var menghitung = false, hitungT = null, tipT = null, tertunda = false, jedaLuar = false;
  var Z = new THREE.Vector3(0, 0, 1);

  function acakBenih(seed) {
    return function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  }
  function kocok(arr, rnd) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ---------- Gambar potongan: potret medan planet di sekitar lubang ---------- */
  var UKURAN_GAMBAR = 96, ikonToken = 0;
  function buatGambar(h) {
    if (h.gambar) return h.gambar;
    var N = UKURAN_GAMBAR, hasil = planetObj.potret(h.d, h.kanan, h.atasT, h.ukuran, N, h.i);
    var cv = document.createElement("canvas");
    cv.width = N; cv.height = N;
    var cx = cv.getContext("2d");
    var img = cx.createImageData(N, N);
    img.data.set(hasil.data);
    cx.putImageData(img, 0, 0);
    hasil.pohon.forEach(function (t) {                 // pohon-pohon kecil di daerah berumput
      cx.fillStyle = "rgba(40,60,50,0.28)";
      cx.beginPath(); cx.arc(t.x + t.r * 0.35, t.y + t.r * 0.5, t.r, 0, 6.2832); cx.fill();
      cx.fillStyle = t.c;
      cx.beginPath(); cx.arc(t.x, t.y, t.r, 0, 6.2832); cx.fill();
      cx.fillStyle = "rgba(255,255,255,0.35)";
      cx.beginPath(); cx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.4, 0, 6.2832); cx.fill();
    });
    h.gambar = cv;
    return cv;
  }
  // Ikon baki: gambar medan terpotong mengikuti siluet jigsaw, dengan tepi putih mengilap
  function buatIkon(h) {
    var S = 144, sk = S / 1.7, cv = document.createElement("canvas");
    cv.width = S; cv.height = S;
    var cx = cv.getContext("2d");
    var pen = {
      moveTo: function (x, y) { cx.moveTo(S / 2 + x * sk, S / 2 - y * sk); },
      lineTo: function (x, y) { cx.lineTo(S / 2 + x * sk, S / 2 - y * sk); },
      bezierCurveTo: function (a1, b1, c1, d1, x, y) {
        cx.bezierCurveTo(S / 2 + a1 * sk, S / 2 - b1 * sk, S / 2 + c1 * sk, S / 2 - d1 * sk, S / 2 + x * sk, S / 2 - y * sk);
      },
      closePath: function () { cx.closePath(); }
    };
    cx.save();
    cx.shadowColor = "rgba(74,59,69,0.35)"; cx.shadowBlur = S * 0.05; cx.shadowOffsetY = S * 0.025;
    cx.beginPath(); lintasan(h.resep, pen); cx.fillStyle = "#ffffff"; cx.fill();
    cx.restore();
    cx.save();
    cx.beginPath(); lintasan(h.resep, pen); cx.clip();
    cx.drawImage(buatGambar(h), 0, 0, S, S);
    var g = cx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, "rgba(255,255,255,0.38)"); g.addColorStop(0.45, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(60,40,70,0.12)");
    cx.fillStyle = g; cx.fillRect(0, 0, S, S);
    cx.lineWidth = S * 0.05; cx.strokeStyle = "rgba(255,255,255,0.9)";
    cx.beginPath(); lintasan(h.resep, pen); cx.stroke();
    cx.restore();
    cx.beginPath(); lintasan(h.resep, pen);
    cx.lineWidth = S * 0.012; cx.strokeStyle = "rgba(74,59,69,0.55)"; cx.stroke();
    return cv.toDataURL("image/png");
  }
  // Ikon dibuat satu per satu agar layar tidak tersendat; sementara itu tampil siluet polos
  function perbaruiIkon(daftar) {
    var tok = ++ikonToken, i = 0;
    (function langkah() {
      if (tok !== ikonToken || i >= daftar.length) return;
      var e = daftar[i++];
      if (e.b.isConnected) {
        try {
          var ik = e.b.querySelector(".ikonP");
          if (ik) ik.innerHTML = '<img alt="" draggable="false" src="' + buatIkon(e.h) + '">';
        } catch (err) {}
      }
      setTimeout(langkah, 0);
    })();
  }
  function texturPotong(h) {
    if (h.tex) return h.tex;
    var t = new THREE.CanvasTexture(buatGambar(h));
    t.repeat.set(1 / 1.7, 1 / 1.7);                  // UV cap Extrude = koordinat bentuk (-0.85..0.85)
    t.offset.set(0.5, 0.5);
    h.tex = t;
    return t;
  }

  function pasang(h, cepat) {
    h.terisi = true;
    var m = new THREE.Mesh(h.geoP, [
      new THREE.MeshLambertMaterial({ map: texturPotong(h) }),        // permukaan atas: potret medan
      new THREE.MeshLambertMaterial({ color: WARNA_POTONG })          // sisi dan tepi potongan
    ]);
    m.position.z = 0.07;
    m.castShadow = true;
    m.receiveShadow = true;
    h.grup.add(m);
    if (cepat) m.scale.setScalar(h.ukuran);
    else { m.scale.setScalar(0.01); animasi.push({ m: m, t: 0, s: h.ukuran }); }
  }

  function bangunInti() {
    while (lubangG.children.length) lubangG.remove(lubangG.children[0]);
    lubang.forEach(function (q) { if (q.tex) q.tex.dispose(); });
    lubang = []; terpilih = null; fokusT = null; hover = null; petunjukH = null; getar = [];
    var n = LEVEL[state.level];
    var sudah = state.placed[state.level] || (state.placed[state.level] = []);
    if (planetObj) planetObj.buang();
    planetObj = Planet.bangun(state.level, n);
    planet = planetObj.mesh;
    globe.add(planetObj.grup);
    terapkanTema();
    var rnd = acakBenih(state.level * 977 + 13);
    geoLubangL.forEach(function (g0) { g0.dispose(); });
    geoPotongL.forEach(function (g0) { g0.dispose(); });
    geoLubangL = []; geoPotongL = [];
    var resepL = buatResep(n, acakBenih(state.level * 131 + 5));
    var ukuran = planetObj.ukuran;

    for (var i = 0; i < n; i++) {
      var d = planetObj.titik[i].clone();
      var bentuk = new THREE.Shape();
      lintasan(resepL[i], bentuk);
      var geoL = new THREE.ShapeGeometry(bentuk, 24);
      var geoP = new THREE.ExtrudeGeometry(bentuk, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 2, curveSegments: 24 });
      geoLubangL.push(geoL); geoPotongL.push(geoP);

      var grup = new THREE.Group();
      grup.position.copy(d).multiplyScalar(planetObj.radiusDi(d) + 0.03);
      // Orientasi tetap: sisi atas potongan mengarah ke kutub utara planet, sama seperti ikon di baki
      var atas = Math.abs(d.y) > 0.98 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      var kanan = new THREE.Vector3().crossVectors(atas, d).normalize();
      var atasT = new THREE.Vector3().crossVectors(d, kanan);
      grup.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(kanan, atasT, d));

      var luar = new THREE.Mesh(geoL, new THREE.MeshBasicMaterial({ color: WARNA_RIM.clone(), side: THREE.DoubleSide }));
      luar.scale.setScalar(ukuran * 1.28);
      var dalam = new THREE.Mesh(geoL, matGelap);
      dalam.scale.setScalar(ukuran);
      dalam.position.z = 0.01;
      grup.add(luar); grup.add(dalam);
      lubangG.add(grup);

      var h = { i: i, d: d, grup: grup, warna: WARNA_RIM.clone(), ukuran: ukuran, terisi: false, hit: luar, s: 0, resep: resepL[i], geoP: geoP, kanan: kanan, atasT: atasT, jenis: planetObj.jenisMedan(d) };
      luar.userData.h = h;
      lubang.push(h);
      if (sudah.indexOf(i) >= 0) pasang(h, true);
    }
    bangunBaki(rnd);
    detikLevel = state.waktu[state.level] || 0;
    selesaiLevel = lubang.every(function (h) { return h.terisi; });
    tampilWaktu(true);
    perbaruiInfo();
  }

  /* ---------- Tip, hitung mundur 3-2-1-Mulai ---------- */
  function gimTerlihat() { var g = document.getElementById("gim"); return !g || g.offsetParent !== null; }
  function sembunyiTip() { clearTimeout(tipT); $("tip").classList.remove("tampil"); }
  function tampilTip() {
    $("tip").classList.add("tampil");
    clearTimeout(tipT);
    tipT = setTimeout(sembunyiTip, 7000);
  }
  function mulaiHitung() {
    var el = $("hitung"), angka = $("angkaHitung"), urut = ["3", "2", "1", "Mulai!"], i = 0;
    clearTimeout(hitungT);
    menghitung = true;
    el.classList.add("tampil");
    (function langkah() {
      if (i >= urut.length) {
        el.classList.remove("tampil");
        menghitung = false;
        tampilTip();
        return;
      }
      var akhir = i === urut.length - 1;
      angka.textContent = urut[i];
      angka.classList.toggle("kata", akhir);
      angka.classList.remove("pop");
      void angka.offsetWidth;                       // mulai ulang animasi
      angka.classList.add("pop");
      Musik.sfx(akhir ? "ok" : "klik");
      i++;
      hitungT = setTimeout(langkah, i === urut.length ? 800 : 900);
    })();
  }
  // Level baru atau diulang: hitung mundur. Melanjutkan progres: langsung main
  function mulaiAwal() {
    if (!gimTerlihat()) { tertunda = true; menghitung = true; return; }   // prototipe satu halaman: tunggu pemain masuk
    if (!selesaiLevel && (state.placed[state.level] || []).length === 0) mulaiHitung();
    else { menghitung = false; tampilTip(); }
  }
  window.addEventListener("bumi-masuk", function () {
    jedaLuar = false;
    if (tertunda) { tertunda = false; mulaiAwal(); }
  });
  window.addEventListener("bumi-keluar", function () { jedaLuar = true; });

  var membangun = false;
  function bangun() {
    if (membangun) return;
    membangun = true;
    $("memuat").classList.add("tampil");
    // beri browser kesempatan menggambar layar "memuat" sebelum pekerjaan berat dimulai
    setTimeout(function () {
      try { bangunInti(); } finally {
        $("memuat").classList.remove("tampil");
        membangun = false;
      }
      mulaiAwal();
    }, 50);
  }

  function bangunBaki(rnd) {
    var baki = $("baki");
    baki.textContent = "";
    var sisa = lubang.filter(function (h) { return !h.terisi; });
    var daftar = [];
    kocok(sisa, rnd || Math.random).forEach(function (h) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "kartuPotong";
      b.innerHTML = '<span class="ikonP">' + ikonSvg(h.resep) + '</span><span class="teksPotong"><strong>Potongan ' + (h.i + 1) +
        '</strong><small>' + h.jenis + '</small></span>';
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", "Potongan puzzle nomor " + (h.i + 1) + ", medan " + h.jenis);
      b.dataset.i = h.i;
      b.addEventListener("click", function () { if (!abaiKlik) pilih(h.i, b); });
      b.addEventListener("pointerdown", function (e) { mulaiTarik(e, h.i, b); });
      baki.appendChild(b);
      daftar.push({ b: b, h: h });
    });
    perbaruiIkon(daftar);
  }

  function pilih(i, tombol) {
    Musik.sfx("klik");
    var semua = $("baki").children;
    for (var k = 0; k < semua.length; k++) semua[k].setAttribute("aria-pressed", "false");
    if (terpilih === i) { terpilih = null; return; }
    terpilih = i;
    tombol.setAttribute("aria-pressed", "true");
  }

  function perbaruiInfo() {
    var tot = lubang.length, ada = lubang.filter(function (h) { return h.terisi; }).length;
    $("subjudul").textContent = TEMA[state.level % TEMA.length].n + " · Mode " + MODE[state.level % MODE.length];
    $("sisaBaki").textContent = (tot - ada) + " tersisa";
    $("teksProgres").textContent = ada + " / " + tot + " terpasang";
    var persen = Math.round(ada / tot * 100);
    $("barIsi").style.width = persen + "%";
    $("bar").setAttribute("aria-valuenow", persen);
  }

  var pesanT = null;
  function pesan(teks) {
    var el = $("pesan");
    el.textContent = teks;
    el.classList.add("tampil");
    clearTimeout(pesanT);
    pesanT = setTimeout(function () { el.classList.remove("tampil"); }, 2200);
  }

  /* ---------- Raycast ke bola satuan: lubang mana yang sedang disorot ---------- */
  var qInv = new THREE.Quaternion(), oL = new THREE.Vector3(), dL = new THREE.Vector3(), hitV = new THREE.Vector3();
  function lubangDi(x, y) {
    var t = Math.tan(kamera.fov * Math.PI / 360);
    var rk = kanvas.getBoundingClientRect();
    dL.set(((x - rk.left) / rk.width * 2 - 1) * t * kamera.aspect, -((y - rk.top) / rk.height * 2 - 1) * t, -1).normalize();
    qInv.copy(globe.quaternion).invert();                 // ke ruang lokal globe
    oL.copy(kamera.position).applyQuaternion(qInv);
    dL.applyQuaternion(qInv);
    var batas = Math.max(planetObj.ukuran * 1.5 / 5, 0.14), terbaik = null, sudutMin = 1e9;
    for (var i = 0; i < lubang.length; i++) {
      var h = lubang[i], rh = h.grup.position.length();   // radius tempat lubang berada
      var ox = oL.x / rh, oy = oL.y / rh, oz = oL.z / rh;  // sinar dinormalkan ke bola satuan
      var b = ox * dL.x + oy * dL.y + oz * dL.z, c = ox * ox + oy * oy + oz * oz - 1, disc = b * b - c;
      if (disc < 0) continue;
      var tt = -b - Math.sqrt(disc);                        // titik potong sisi depan
      if (tt < 0) continue;
      hitV.set(ox + dL.x * tt, oy + dL.y * tt, oz + dL.z * tt).normalize();
      var sudut = Math.acos(Math.min(1, hitV.dot(h.d)));
      if (sudut < batas && sudut < sudutMin) { sudutMin = sudut; terbaik = h; }
    }
    return terbaik;
  }
  function sobreKanvas(x, y) { return document.elementFromPoint(x, y) === kanvas; }
  function setHover(h) {
    if (h && h.terisi) h = null;
    hover = h;
    kanvas.style.cursor = h ? "pointer" : "grab";
  }
  kanvas.style.cursor = "grab";

  /* ---------- Memasang potongan ---------- */
  function salah(h) {
    pesan("Belum cocok");
    Musik.sfx("salah");
    getar.push({ h: h, t: 0 });
    if (navigator.vibrate) { try { navigator.vibrate(35); } catch (e) {} }
  }
  function coba(h, i) {
    if (h.terisi) return;
    if (i === null) { pesan("Pilih potongan di bawah dulu"); Musik.sfx("salah"); return; }
    if (i !== h.i) { salah(h); return; }
    pasang(h, false);
    Musik.sfx("pasang");
    state.placed[state.level].push(h.i);
    simpan();
    var tombol = $("baki").querySelector('[data-i="' + h.i + '"]');
    if (tombol) tombol.remove();
    terpilih = null;
    if (hover === h) setHover(null);
    perbaruiInfo();
    if (lubang.every(function (q) { return q.terisi; })) setTimeout(selesai, 700);
  }
  // Cara 1: ketuk potongan lalu ketuk lubang
  function ketuk(x, y) {
    var h = lubangDi(x, y);
    if (h) coba(h, terpilih);
  }

  // Cara 2: tarik potongan dari baki lalu lepas di atas lubang
  function tandaiBaki(i) {
    var semua = $("baki").children;
    for (var k = 0; k < semua.length; k++) semua[k].setAttribute("aria-pressed", String(parseInt(semua[k].dataset.i, 10) === i));
  }
  function mulaiTarik(e, i, tombol) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    tarik = { id: e.pointerId, i: i, b: tombol, x0: e.clientX, y0: e.clientY, aktif: false, hantu: null, geser: e.pointerType === "mouse" ? 0 : 48, vertikal: getComputedStyle($("baki")).flexDirection === "column" };
  }
  window.addEventListener("pointermove", function (e) {
    if (!tarik || e.pointerId !== tarik.id) return;
    var dx = e.clientX - tarik.x0, dy = e.clientY - tarik.y0;
    if (!tarik.aktif) {
      // Mouse: geser sedikit saja. Sentuh: tarik menjauhi baki (ke atas bila baki di bawah, ke kiri bila baki di kanan); arah lain menggulir baki
      var mulai = e.pointerType === "mouse" ? Math.hypot(dx, dy) > 8 :
        (tarik.vertikal ? (dx < -14 && Math.abs(dx) > Math.abs(dy)) : (dy < -14 && Math.abs(dy) > Math.abs(dx)));
      if (!mulai) return;
      tarik.aktif = true;
      terpilih = tarik.i;
      tandaiBaki(tarik.i);
      var g = document.createElement("div");
      g.className = "hantu";
      var ikG = tarik.b.querySelector(".ikonP");
      g.innerHTML = ikG ? ikG.innerHTML : "";
      document.body.appendChild(g);
      tarik.hantu = g;
    }
    var py = e.clientY - tarik.geser;
    tarik.hantu.style.transform = "translate(" + e.clientX + "px," + py + "px)";
    setHover(sobreKanvas(e.clientX, py) ? lubangDi(e.clientX, py) : null);
  });
  function akhiriTarik(e) {
    if (!tarik || e.pointerId !== tarik.id) return;
    var t = tarik;
    tarik = null;
    if (!t.aktif) return;
    abaiKlik = true;
    setTimeout(function () { abaiKlik = false; }, 0);
    if (t.hantu) t.hantu.remove();
    setHover(null);
    if (e.type !== "pointerup") return;
    var py = e.clientY - t.geser;
    if (!sobreKanvas(e.clientX, py)) return;
    var h = lubangDi(e.clientX, py);
    if (h) coba(h, t.i);
  }
  window.addEventListener("pointerup", akhiriTarik);
  window.addEventListener("pointercancel", akhiriTarik);

  function selesai() {
    Musik.sfx("menang");
    selesaiLevel = true;
    simpan();
    var akhir = state.level === LEVEL.length - 1;
    $("isiMenang").textContent = akhir
      ? "Semua planet sudah lengkap. Terima kasih sudah bermain!"
      : "Level " + (state.level + 1) + " selesai. Planet berikutnya punya " + LEVEL[state.level + 1] + " lubang.";
    $("isiMenang").textContent += " Waktu: " + formatWaktu(detikLevel) + ".";
    $("bLanjut").textContent = akhir ? "Main dari awal" : "Level berikutnya";
    $("tirai").classList.add("tampil");
    $("bLanjut").focus();
  }

  $("bLanjut").addEventListener("click", function () {
    var berikut = (state.level + 1) % LEVEL.length;
    // level tertinggi yang sedang dikerjakan tetap menyimpan progresnya
    if (berikut !== state.tertinggi || !state.placed[berikut]) { state.placed[berikut] = []; state.waktu[berikut] = 0; }
    state.level = berikut;
    state.tertinggi = Math.max(state.tertinggi, berikut);
    detikLevel = state.waktu[state.level] || 0;
    simpan();
    $("tirai").classList.remove("tampil");
    bangun();
  });

  $("bUlang").addEventListener("click", function () {
    state.placed[state.level] = [];
    detikLevel = 0;
    simpan();
    bangun();
    pesan("Level diulang dari awal");
  });

  function fokusKe(h) {
    var dunia = h.d.clone().applyQuaternion(globe.quaternion);
    fokusT = new THREE.Quaternion().setFromUnitVectors(dunia, Z).multiply(globe.quaternion);
    kecepatan.set(0, 0, 0);
  }
  function sorotPetunjuk(h, ms) { petunjukH = h; petunjukSampai = performance.now() + ms; }

  $("bPetunjuk").addEventListener("click", function () {
    var kosong = lubang.filter(function (h) { return !h.terisi; });
    if (!kosong.length) return;
    var tujuan = null;
    if (terpilih !== null) tujuan = kosong.filter(function (h) { return h.i === terpilih; })[0] || null;
    var untukTerpilih = !!tujuan;
    if (!tujuan) {
      var depan = new THREE.Vector3(0, 0, 1), terbaik = -2;
      kosong.forEach(function (h) {
        var dd = h.d.clone().applyQuaternion(globe.quaternion).dot(depan);
        if (dd > terbaik) { terbaik = dd; tujuan = h; }
      });
    }
    fokusKe(tujuan);
    sorotPetunjuk(tujuan, 3500);
    pesan(untukTerpilih ? "Lubang untuk potongan terpilih ada di sini" : "Ini lubang kosong terdekat");
  });

  /* ---------- Trackball 3D bebas, inersia halus, dan zoom ---------- */
  var ptr = {}, gerak = 0;
  var vA = new THREE.Vector3(), vB = new THREE.Vector3(), sumbu = new THREE.Vector3();
  var qPutar = new THREE.Quaternion();
  var kecepatan = new THREE.Vector3();      // kecepatan sudut (rad/detik), arah = sumbu putar
  var tGeser = 0;                           // waktu gerakan jari terakhir
  var MAKS_OMEGA = 9, REDAM = 2.6;          // batas kecepatan dan redaman inersia (per detik)

  // Radius bola virtual di layar mengikuti ukuran globe, sehingga titik di bawah jari ikut terbawa
  function jariBola() {
    var z = kamera.position.z, f = 1 / Math.tan(kamera.fov * Math.PI / 360);
    return Math.max(80, 5.4 / Math.sqrt(z * z - 5.4 * 5.4) * f * (kanvas.clientHeight || window.innerHeight) / 2);
  }
  // Pemetaan arcball hibrida: bola di tengah, hiperbola di tepi (memberi putaran roll di luar globe)
  function proyeksi(x, y, hasil) {
    var r = jariBola();
    var rk = kanvas.getBoundingClientRect();
    var px = (x - (rk.left + rk.width / 2)) / r, py = -(y - (rk.top + rk.height / 2)) / r, d2 = px * px + py * py;
    return hasil.set(px, py, d2 <= 0.5 ? Math.sqrt(1 - d2) : 0.5 / Math.sqrt(d2)).normalize();
  }
  function seret(x0, y0, x1, y1, dt) {
    proyeksi(x0, y0, vA);
    proyeksi(x1, y1, vB);
    sumbu.crossVectors(vA, vB);
    var s = sumbu.length(), sudut = Math.atan2(s, vA.dot(vB));
    if (sudut < 1e-5) return;
    sumbu.multiplyScalar(1 / s);
    qPutar.setFromAxisAngle(sumbu, sudut);
    globe.quaternion.premultiply(qPutar);
    var w = Math.min(MAKS_OMEGA, sudut / Math.max(dt, 0.008));
    kecepatan.multiplyScalar(0.4).addScaledVector(sumbu, w * 0.6);   // haluskan kecepatan
    if (kecepatan.length() > MAKS_OMEGA) kecepatan.setLength(MAKS_OMEGA);
  }
  function zoom(f) { kamera.position.z = Math.min(zJauh, Math.max(zDekat, kamera.position.z * f)); }
  function jarak(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  kanvas.addEventListener("pointerdown", function (e) {
    kanvas.setPointerCapture(e.pointerId);
    ptr[e.pointerId] = { x: e.clientX, y: e.clientY, t: performance.now() };
    gerak = 0; fokusT = null; kecepatan.set(0, 0, 0);
    setHover(null);
    sembunyiTip();
  });
  kanvas.addEventListener("pointermove", function (e) {
    var p = ptr[e.pointerId];
    if (!p) {
      if (e.pointerType === "mouse" && !tarik) setHover(lubangDi(e.clientX, e.clientY));
      return;
    }
    var sekarang = performance.now(), dt = (sekarang - p.t) / 1000;
    var ids = Object.keys(ptr);
    if (ids.length >= 2) {
      var lama = jarak(ptr[ids[0]], ptr[ids[1]]);
      p.x = e.clientX; p.y = e.clientY; p.t = sekarang;
      var baru = jarak(ptr[ids[0]], ptr[ids[1]]);
      if (baru > 0) zoom(lama / baru);
      gerak += 99;
      kecepatan.set(0, 0, 0);
    } else {
      gerak += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
      seret(p.x, p.y, e.clientX, e.clientY, dt);
      p.x = e.clientX; p.y = e.clientY; p.t = sekarang;
      tGeser = sekarang;
    }
  });
  function lepas(e) {
    if (!ptr[e.pointerId]) return;
    delete ptr[e.pointerId];
    var sisa = Object.keys(ptr).length;
    if (sisa > 0) { kecepatan.set(0, 0, 0); return; }
    // Jari berhenti dulu sebelum dilepas: tanpa inersia
    if (performance.now() - tGeser > 90) kecepatan.set(0, 0, 0);
    if (e.type === "pointerup" && gerak < 8) { kecepatan.set(0, 0, 0); ketuk(e.clientX, e.clientY); }
  }
  kanvas.addEventListener("pointerleave", function () { if (!tarik) setHover(null); });
  kanvas.addEventListener("pointerup", lepas);
  kanvas.addEventListener("pointercancel", lepas);
  kanvas.addEventListener("wheel", function (e) { e.preventDefault(); zoom(1 + e.deltaY * 0.001); }, { passive: false });

  /* ---------- Mini-map "Seluruh sisi" (proyeksi lintang-bujur semua lubang) ---------- */
  var peta = $("peta"), pctx = peta.getContext("2d");
    /* Tombol sembunyikan/tampilkan peta "Seluruh sisi"; pilihannya diingat */
  var bPeta = $("bPeta"), petaWrap = $("petaWrap");
  function aturPeta(tampil) {
    petaWrap.classList.toggle("tersembunyi", !tampil);
    bPeta.textContent = tampil ? "−" : "+";
    bPeta.setAttribute("aria-expanded", String(tampil));
    bPeta.setAttribute("aria-label", tampil ? "Sembunyikan peta" : "Tampilkan peta");
    bPeta.title = bPeta.getAttribute("aria-label");
    try { localStorage.setItem("bumi-peta-tampil", tampil ? "1" : "0"); } catch (e) {}
  }
  var petaAwal = true;
  try { petaAwal = localStorage.getItem("bumi-peta-tampil") !== "0"; } catch (e) {}
  aturPeta(petaAwal);
  bPeta.addEventListener("click", function () { aturPeta(petaWrap.classList.contains("tersembunyi")); });
  var PX = 8, PY = 12, PW = 168, PH = 84;
  var qBalik = new THREE.Quaternion(), vPandang = new THREE.Vector3(), titikP = { x: 0, y: 0 };
  function petaXY(d, out) {
    out.x = PX + (Math.atan2(d.x, d.z) / (2 * Math.PI) + 0.5) * PW;
    out.y = PY + (0.5 - Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI) * PH;
    return out;
  }
  function titikLegenda(c, x, y, jenis) {
    c.beginPath(); c.arc(x, y, 4.5, 0, 6.2832);
    if (jenis === "isi") { c.fillStyle = "#5fbf7f"; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.stroke(); }
    else { c.fillStyle = "#fff"; c.fill(); c.strokeStyle = "#4a3b45"; c.lineWidth = 1.5; c.stroke(); }
  }
  function gambarPeta() {
    var c = pctx, ada = 0, kini = performance.now();
    c.clearRect(0, 0, 184, 184);
    c.fillStyle = "rgba(255,255,255,.75)";
    c.fillRect(PX, PY, PW, PH);
    c.strokeStyle = "rgba(74,59,69,.16)"; c.lineWidth = 1; c.beginPath();
    for (var g = 1; g < 4; g++) { c.moveTo(PX + PW * g / 4, PY); c.lineTo(PX + PW * g / 4, PY + PH); }
    c.moveTo(PX, PY + PH / 2); c.lineTo(PX + PW, PY + PH / 2); c.stroke();
    lubang.forEach(function (h) {
      petaXY(h.d, titikP);
      var sor = !h.terisi && (h === hover || (h === petunjukH && kini < petunjukSampai));
      c.beginPath(); c.arc(titikP.x, titikP.y, sor ? 6.5 : 4.5, 0, 6.2832);
      if (h.terisi) { ada++; c.fillStyle = "#5fbf7f"; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.stroke(); }
      else { c.fillStyle = "#fff"; c.fill(); c.strokeStyle = sor ? "#ff8a66" : "#4a3b45"; c.lineWidth = sor ? 3 : 1.5; c.stroke(); }
    });
    qBalik.copy(globe.quaternion).invert();                  // sisi globe yang sedang menghadap layar
    vPandang.set(0, 0, 1).applyQuaternion(qBalik);
    petaXY(vPandang, titikP);
    c.strokeStyle = "#3f6f77"; c.lineWidth = 2; c.beginPath();
    c.arc(titikP.x, titikP.y, 9, 0, 6.2832);
    c.moveTo(titikP.x - 13, titikP.y); c.lineTo(titikP.x + 13, titikP.y);
    c.moveTo(titikP.x, titikP.y - 13); c.lineTo(titikP.x, titikP.y + 13);
    c.stroke();
    c.fillStyle = "#4a3b45"; c.font = "700 13px Nunito, 'Segoe UI', sans-serif"; c.textBaseline = "middle";
    titikLegenda(c, 18, 116, "isi");   c.fillText("Terisi: " + ada, 32, 116);
    titikLegenda(c, 18, 136, "kosong"); c.fillText("Kosong: " + (lubang.length - ada), 32, 136);
    c.strokeStyle = "#3f6f77"; c.lineWidth = 2; c.beginPath();
    c.arc(18, 156, 4.5, 0, 6.2832); c.moveTo(10, 156); c.lineTo(26, 156); c.moveTo(18, 148); c.lineTo(18, 164); c.stroke();
    c.fillStyle = "#4a3b45"; c.fillText("Arah pandangmu", 32, 156);
    c.font = "600 11px Nunito, 'Segoe UI', sans-serif"; c.fillStyle = "#7a6a74";
    c.fillText("Ketuk titik untuk menuju ke sana", 10, 175);
  }
  peta.addEventListener("click", function (e) {
    var r = peta.getBoundingClientRect(), sk = 184 / r.width;
    var mx = (e.clientX - r.left) * sk, my = (e.clientY - r.top) * sk, terdekat = null, jmin = 16;
    lubang.forEach(function (h) {
      petaXY(h.d, titikP);
      var j = Math.hypot(titikP.x - mx, titikP.y - my);
      if (j < jmin) { jmin = j; terdekat = h; }
    });
    if (terdekat) { fokusKe(terdekat); sorotPetunjuk(terdekat, 2500); }
  });

  /* ---------- Menu ---------- */
  var menu = $("menu"), bMenu = $("bMenu");
  function bukaMenu(buka) {
    menu.hidden = !buka;
    bMenu.setAttribute("aria-expanded", String(buka));
  }
  bMenu.addEventListener("click", function () { bukaMenu(menu.hidden); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !menu.hidden) { bukaMenu(false); bMenu.focus(); }
  });
  document.addEventListener("pointerdown", function (e) {
    if (!menu.hidden && !menu.contains(e.target) && !bMenu.contains(e.target)) bukaMenu(false);
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden) simpan(); });
  window.addEventListener("pagehide", simpan);

  /* ---------- Pemutar musik ada di js/musik.js (Modul Musik). Volume efek suara mengikuti slider volume musik ---------- */
  var sliderVol = $("mVol");
  if (sliderVol) {
    Musik.volume(sliderVol.value / 100);
    sliderVol.addEventListener("input", function () { Musik.volume(sliderVol.value / 100); });
  }

  /* ---------- Loop ---------- */
  function ukur() {
    var w = kanvas.clientWidth || window.innerWidth, h = kanvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    kamera.aspect = w / h;
    kamera.fov = w / h < 1 ? 62 : 45;
    kamera.updateProjectionMatrix();
    // Jarak kamera dihitung agar globe memenuhi sekitar 90% sisi terpendek layar, di ponsel maupun desktop
    var rasio = kamera.position.z / zAwal;
    var halfV = kamera.fov * Math.PI / 360, halfH = Math.atan(Math.tan(halfV) * kamera.aspect);
    zAwal = 5.95 / (0.9 * Math.sin(Math.min(halfV, halfH)));
    zDekat = Math.max(7.6, zAwal * 0.62);
    zJauh = zAwal * 1.45;
    kamera.position.z = Math.min(zJauh, Math.max(zDekat, zAwal * rasio));
  }
  window.addEventListener("resize", ukur);
  window.addEventListener("orientationchange", ukur);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", ukur);
  ukur();
  if (window.ResizeObserver) new ResizeObserver(function () { ukur(); }).observe(kanvas);

  var tLoop = performance.now(), pemanasan = 150, fpsN = 0, fpsJ = 0;
  function gambar() {
    requestAnimationFrame(gambar);
    var kini = performance.now(), raw = Math.min(0.25, (kini - tLoop) / 1000), dt = Math.min(0.05, raw);
    tLoop = kini;
    // Kualitas adaptif: bila rata-rata frame lambat, turunkan resolusi bertahap
    if (pemanasan > 0) pemanasan--;
    else {
      fpsN++; fpsJ += dt;
      if (fpsN >= 120) {
        if (fpsJ / fpsN > 0.036 && pr > 1) { pr = Math.max(1, pr - 0.5); renderer.setPixelRatio(pr); ukur(); }
        fpsN = 0; fpsJ = 0;
      }
    }
    if (Object.keys(ptr).length === 0) {
      if (fokusT) {
        kecepatan.set(0, 0, 0);
        globe.quaternion.slerp(fokusT, 1 - Math.exp(-dt * 7));
        if (globe.quaternion.angleTo(fokusT) < 0.005) fokusT = null;
      } else {
        var omega = kecepatan.length();
        if (omega > 0.02) {
          qPutar.setFromAxisAngle(sumbu.copy(kecepatan).multiplyScalar(1 / omega), omega * dt);
          globe.quaternion.premultiply(qPutar);
          kecepatan.multiplyScalar(Math.exp(-REDAM * dt));    // melambat halus, tidak bergantung frame rate
        } else if (omega > 0) {
          kecepatan.set(0, 0, 0);
        }
      }
    }
    for (var i = animasi.length - 1; i >= 0; i--) {
      var a = animasi[i];
      a.t += 0.05;
      var s = a.t < 0.7 ? (a.t / 0.7) * 1.2 : Math.max(1, 1.2 - ((a.t - 0.7) / 0.3) * 0.2);
      a.m.scale.setScalar(a.s * s);
      if (a.t >= 1) { a.m.scale.setScalar(a.s); animasi.splice(i, 1); }
    }
    waktu += dt;
    if (!membangun && !selesaiLevel && !menghitung && !jedaLuar) { detikLevel += raw; tampilWaktu(false); }
    if (planetObj) planetObj.update(dt);
    lubang.forEach(function (h) {
      var aktifSorot = !h.terisi && (h === hover || (h === petunjukH && kini < petunjukSampai));
      h.s += ((aktifSorot ? 1 : 0) - h.s) * Math.min(1, dt * 12);
      h.hit.scale.setScalar(h.ukuran * (1.28 + 0.2 * h.s + 0.05 * h.s * Math.sin(waktu * 8)));
      h.hit.material.color.copy(h.warna).lerp(EMAS, 0.9 * h.s);
    });
    for (var gi = getar.length - 1; gi >= 0; gi--) {
      var ga = getar[gi];
      ga.t += dt;
      var kg = ga.t / 0.4, off = kg >= 1 ? 0 : Math.sin(kg * Math.PI * 7) * (1 - kg) * 0.1;
      ga.h.grup.children.forEach(function (ch) { ch.position.x = off; });
      if (kg >= 1) getar.splice(gi, 1);
    }
    gambarPeta();
    globe.quaternion.normalize();
    renderer.render(scene, kamera);
  }

  bangun();
  gambar();
})();
