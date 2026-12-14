/* Bumi Puzzle - latar alam beranda: burung, daun gugur, kupu-kupu, rumput, serta suara burung dan angin (Web Audio, tanpa berkas suara). */
(function () {
  var alam = document.getElementById("alam");
  if (!alam) return;
  var langit = document.getElementById("alamLangit"), rumput = document.getElementById("alamRumput");
  var hemat = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var NS = "http://www.w3.org/2000/svg";
  function acak(a, b) { return a + Math.random() * (b - a); }
  function pilih(d) { return d[Math.floor(Math.random() * d.length)]; }
  function aktif() { return !document.hidden && !document.body.classList.contains("game"); }

  /* ---------- Rumput dan bunga di tepi bawah ---------- */
  function tanamRumput() {
    rumput.innerHTML = "";
    var n = Math.round(window.innerWidth / 34);
    for (var i = 0; i < n; i++) {
      var bunga = Math.random() < 0.3, s = document.createElementNS(NS, "svg"), u = document.createElementNS(NS, "use");
      u.setAttribute("href", bunga ? "#bunga" : "#rumputT");
      s.appendChild(u);
      var t = bunga ? acak(18, 26) : acak(16, 30);
      s.setAttribute("width", t); s.setAttribute("height", bunga ? t * 1.33 : t);
      s.style.left = (i / n * 100 + acak(-1, 1)) + "%";
      s.style.setProperty("--w", acak(3, 5.5).toFixed(1) + "s");
      s.style.setProperty("--d", (-acak(0, 5)).toFixed(1) + "s");
      if (bunga) s.style.setProperty("--kelopak", pilih(["#ffc1d0", "#fff1a8", "#d9c8f5", "#ffd6b0", "#ffffff"]));
      else s.style.setProperty("--d1", pilih(["#8fcf98", "#9fd8a2", "#7fc59a", "#a8dca0"]));
      rumput.appendChild(s);
    }
  }
  tanamRumput();
  var tundaUkur;
  window.addEventListener("resize", function () { clearTimeout(tundaUkur); tundaUkur = setTimeout(tanamRumput, 200); });

  /* ---------- Suara: angin di pepohonan dan kicau burung ---------- */
  var ctx = null, master = null, gerisik = null, nyala = false;
  function siapkanSuara() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    // derau untuk angin (lembut, rendah) dan gerisik daun (tinggi)
    var len = ctx.sampleRate * 3, bufCoklat = ctx.createBuffer(1, len, ctx.sampleRate), bufPutih = ctx.createBuffer(1, len, ctx.sampleRate);
    var dc = bufCoklat.getChannelData(0), dp = bufPutih.getChannelData(0), akhir = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      akhir = (akhir + 0.02 * w) / 1.02; dc[i] = akhir * 3.5; dp[i] = w;
    }
    function lingkar(buf) { var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }
    // angin: derau coklat lewat lowpass yang frekuensinya diayun pelan
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420; lp.Q.value = 0.6;
    var gAngin = ctx.createGain(); gAngin.gain.value = 0.35;
    lingkar(bufCoklat).connect(lp); lp.connect(gAngin); gAngin.connect(master);
    var lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.08; lfoG.gain.value = 220;
    lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    var lfo2 = ctx.createOscillator(), lfo2G = ctx.createGain(); lfo2.frequency.value = 0.05; lfo2G.gain.value = 0.12;
    lfo2.connect(lfo2G); lfo2G.connect(gAngin.gain); lfo2.start();
    // gerisik daun: derau putih bandpass dengan hembusan sesekali
    var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2600; bp.Q.value = 0.8;
    gerisik = ctx.createGain(); gerisik.gain.value = 0.01;
    lingkar(bufPutih).connect(bp); bp.connect(gerisik); gerisik.connect(master);
    return true;
  }
  function hembusan() {
    if (!nyala || !ctx) return;
    var t = ctx.currentTime, puncak = acak(0.04, 0.09), lama = acak(1.5, 3.5);
    gerisik.gain.cancelScheduledValues(t);
    gerisik.gain.setValueAtTime(gerisik.gain.value, t);
    gerisik.gain.linearRampToValueAtTime(puncak, t + lama * 0.4);
    gerisik.gain.linearRampToValueAtTime(0.01, t + lama);
  }
  function nada(t, f0, f1, lama, keras, panNode) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + lama);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(keras, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + lama);
    o.connect(g); g.connect(panNode); o.start(t); o.stop(t + lama + 0.02);
  }
  // beberapa jenis kicauan: cuit naik, getar cepat, siulan panjang
  function kicau(pan) {
    if (!nyala || !ctx) return;
    var t = ctx.currentTime + 0.02, p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = pan == null ? acak(-0.8, 0.8) : pan;
    p.connect(master);
    var jenis = Math.floor(Math.random() * 3), dasar = acak(0.85, 1.2), keras = acak(0.04, 0.08), i;
    if (jenis === 0) {
      for (i = 0; i < 2 + Math.floor(Math.random() * 3); i++) nada(t + i * 0.12, 2900 * dasar, 4300 * dasar, 0.07, keras, p);
    } else if (jenis === 1) {
      for (i = 0; i < 9; i++) nada(t + i * 0.045, (i % 2 ? 4100 : 3500) * dasar, (i % 2 ? 3700 : 3900) * dasar, 0.035, keras * 0.8, p);
    } else {
      nada(t, 2200 * dasar, 2900 * dasar, 0.28, keras, p);
      nada(t + 0.34, 2900 * dasar, 2300 * dasar, 0.32, keras, p);
    }
  }
  function setSuara(on) {
    if (on && !ctx && !siapkanSuara()) return;
    nyala = on;
    if (ctx) {
      if (on && aktif()) ctx.resume();
      var t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(on ? 0.9 : 0, t + (on ? 1.5 : 0.4));
    }
  }
  // browser hanya mengizinkan suara setelah interaksi pertama: nyalakan saat itu
  function interaksiPertama() {
    window.removeEventListener("pointerdown", interaksiPertama, true);
    window.removeEventListener("keydown", interaksiPertama, true);
    if (!nyala && aktif()) setSuara(true);
  }
  window.addEventListener("pointerdown", interaksiPertama, true);
  window.addEventListener("keydown", interaksiPertama, true);
  function jedaSuara() { if (ctx) { if (aktif() && nyala) ctx.resume(); else ctx.suspend(); } }
  document.addEventListener("visibilitychange", jedaSuara);
  window.addEventListener("bumi-masuk", jedaSuara);    // prototipe satu halaman: diam saat game tampil
  window.addEventListener("bumi-keluar", jedaSuara);
  (function jadwalKicau() { if (aktif()) kicau(); setTimeout(jadwalKicau, acak(2500, 7000)); })();
  (function jadwalHembus() { if (aktif()) hembusan(); setTimeout(jadwalHembus, acak(3000, 8000)); })();

  if (hemat) return;   // tanpa burung terbang, daun gugur, dan kupu-kupu bila pengguna meminta gerakan dikurangi

  /* ---------- Burung terbang melintas ---------- */
  function buatBurung(warna) {
    var b = document.createElement("div");
    b.className = "burung";
    b.innerHTML = '<svg viewBox="0 0 40 30"><g fill="' + warna + '">' +
      '<path class="sayap" d="M20 15 Q11 3 1 9 Q10 11 20 18Z"/>' +
      '<path class="sayap" d="M20 15 Q29 3 39 9 Q30 11 20 18Z"/>' +
      '<ellipse cx="20" cy="17" rx="6" ry="3.4"/><circle cx="26" cy="15.5" r="2.6"/></g>' +
      '<path d="M28.3 15 L31.5 15.8 L28.3 16.6Z" fill="#ffb86b"/></svg>';
    return b;
  }
  function kawanan() {
    if (!aktif()) return;
    var lebar = window.innerWidth, tinggi = window.innerHeight, kanan = Math.random() < 0.7;
    var y = acak(0.06, 0.42) * tinggi, n = 1 + Math.floor(Math.random() * 3), lama = acak(11000, 18000);
    var warna = pilih(["#e05a5a", "#f2b632", "#7a8db8", "#5f7f86"]);
    for (var i = 0; i < n; i++) {
      var b = buatBurung(warna), dx = i * acak(36, 60), dy = (i % 2 ? 1 : -1) * i * acak(10, 18), sk = acak(0.75, 1.1);
      if (!kanan) b.classList.add("balik");
      b.style.scale = sk;
      langit.appendChild(b);
      var x0 = kanan ? -60 - dx : lebar + 60 + dx, x1 = kanan ? lebar + 80 - dx : -80 + dx, y1 = y + dy + acak(-60, 30);
      var anim = b.animate([{ transform: "translate(" + x0 + "px," + (y + dy) + "px)" }, { transform: "translate(" + x1 + "px," + y1 + "px)" }],
        { duration: lama, delay: i * 140, easing: "linear", fill: "both" });
      anim.onfinish = (function (el) { return function () { el.remove(); }; })(b);
    }
    kicau(kanan ? -0.6 : 0.6);
  }
  setTimeout(kawanan, 1200);
  (function jadwalBurung() { setTimeout(function () { kawanan(); jadwalBurung(); }, acak(6000, 12000)); })();

  /* ---------- Daun gugur dari pepohonan ---------- */
  var pohon = Array.prototype.slice.call(alam.querySelectorAll(".pohon"));
  function daunGugur() {
    if (!aktif()) return;
    var p = pilih(pohon), r = p.getBoundingClientRect();
    if (!r.width) return;
    var d = document.createElement("div");
    d.className = "daun-gugur";
    d.style.setProperty("--warna", pilih(["#a9d8a0", "#c9e6a0", "#f3d38c", "#f5b9a8", "#b8e0c0"]));
    langit.appendChild(d);
    var x = r.left + acak(0.2, 0.8) * r.width, y = r.top + acak(0.15, 0.5) * r.height, arah = acak(-1, 1) * 120, turun = window.innerHeight - y + 20;
    var a = d.animate([
      { transform: "translate(" + x + "px," + y + "px) rotate(0deg)", opacity: 0 },
      { transform: "translate(" + (x + arah * 0.4 + 30) + "px," + (y + turun * 0.3) + "px) rotate(160deg)", opacity: 1, offset: 0.25 },
      { transform: "translate(" + (x + arah * 0.7 - 30) + "px," + (y + turun * 0.65) + "px) rotate(320deg)", opacity: 1, offset: 0.6 },
      { transform: "translate(" + (x + arah) + "px," + (y + turun) + "px) rotate(480deg)", opacity: 0.2 }
    ], { duration: acak(6000, 9500), easing: "ease-in-out" });
    a.onfinish = function () { d.remove(); };
  }
  (function jadwalDaun() { setTimeout(function () { daunGugur(); jadwalDaun(); }, acak(1800, 3800)); })();

  /* ---------- Kupu-kupu berkeliaran di dekat rumput ---------- */
  function kupu(warna, kiri) {
    var k = document.createElement("div");
    k.className = "kupu";
    k.innerHTML = '<svg viewBox="0 0 22 18" width="22" height="18"><g fill="' + warna + '">' +
      '<path class="s1" d="M11 9 Q2 -2 1 6 Q0 12 11 10Z"/><path class="s2" d="M11 9 Q20 -2 21 6 Q22 12 11 10Z"/></g>' +
      '<rect x="10.2" y="5" width="1.6" height="9" rx=".8" fill="#6b5a6a"/></svg>';
    langit.appendChild(k);
    var x = kiri ? acak(0.03, 0.25) : acak(0.72, 0.95), y = acak(0.72, 0.9);
    (function terbang() {
      if (!k.isConnected) return;
      var w = window.innerWidth, h = window.innerHeight;
      var nx = Math.min(0.97, Math.max(0.02, x + acak(-0.12, 0.12))), ny = Math.min(0.94, Math.max(0.62, y + acak(-0.08, 0.08)));
      var a = k.animate([
        { transform: "translate(" + x * w + "px," + y * h + "px)" },
        { transform: "translate(" + ((x + nx) / 2 * w + acak(-30, 30)) + "px," + ((y + ny) / 2 * h - acak(20, 50)) + "px)" },
        { transform: "translate(" + nx * w + "px," + ny * h + "px)" }
      ], { duration: acak(2600, 4200), easing: "ease-in-out", fill: "forwards" });
      x = nx; y = ny;
      a.onfinish = terbang;
    })();
  }
  kupu("#ffc1d0", true);
  kupu("#fff0a0", false);
  kupu("#d9c8f5", false);
})();
