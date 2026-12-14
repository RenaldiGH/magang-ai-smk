/* Musik bawaan (Web Audio API), efek suara, volume, playlist, dan kontrol Media Session */
var Musik = (function () {
  "use strict";
  var ctx = null, master = null, sfxOut = null, timer = null;
  var aktif = false, suasana = 0, langkah = 0, pendengar = function () {};
  var vol = 0.7, acakOn = false, DURASI = 180, posAkum = 0, tMulai = 0;
  var SUASANA = [
    { nama: "Pagi Cerah",   dasar: 261.63, not: [0, 2, 4, 7, 9, 12, 14], akor: [0, 4, 7] },
    { nama: "Senja Hangat", dasar: 220,    not: [0, 3, 5, 7, 10, 12, 15], akor: [0, 3, 7] },
    { nama: "Malam Tenang", dasar: 196,    not: [0, 2, 3, 7, 8, 12, 14], akor: [0, 3, 7] }
  ];

  function frek(dasar, semiton) { return dasar * Math.pow(2, semiton / 12); }

  function pastikan() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    sfxOut = ctx.createGain(); sfxOut.gain.value = 0.2 + vol * 0.45; sfxOut.connect(ctx.destination);
  }

  function bunyi(f, t, dur, jenis, v, out) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = jenis; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function posisi() {
    if (!ctx) return 0;
    return aktif ? Math.min(DURASI, Math.max(0, ctx.currentTime - tMulai)) : posAkum;
  }

  function tik() {
    var s = SUASANA[suasana], t = ctx.currentTime + 0.05;
    if (langkah % 8 === 0) {
      s.akor.forEach(function (n) { bunyi(frek(s.dasar / 2, n), t, 5, "sine", 0.06, master); });
    }
    if (Math.random() < 0.7) {
      var n = s.not[Math.floor(Math.random() * s.not.length)];
      bunyi(frek(s.dasar, n), t, 1.8, "triangle", 0.09, master);
    }
    langkah++;
    if (posisi() >= DURASI) ganti(1);          // satu lagu berdurasi 3 menit, lalu lanjut ke lagu berikutnya
  }

  function sesi() {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: "Musik Santai · " + SUASANA[suasana].nama,
        artist: "Bumi Puzzle",
        album: "Planet Mungil"
      });
      navigator.mediaSession.playbackState = aktif ? "playing" : "paused";
      navigator.mediaSession.setActionHandler("play", nyalakan);
      navigator.mediaSession.setActionHandler("pause", matikan);
      navigator.mediaSession.setActionHandler("stop", matikan);
      navigator.mediaSession.setActionHandler("nexttrack", function () { ganti(1); });
      navigator.mediaSession.setActionHandler("previoustrack", function () { ganti(-1); });
    } catch (e) {}
  }

  function nyalakan() {
    pastikan();
    if (!ctx || aktif) return;
    aktif = true; langkah = 0;
    tMulai = ctx.currentTime - posAkum;
    master.gain.setTargetAtTime(vol * 1.15, ctx.currentTime, 0.4);
    tik();
    timer = setInterval(tik, 700);
    sesi(); pendengar(aktif);
  }

  function matikan() {
    if (!aktif) return;
    posAkum = ctx.currentTime - tMulai;
    aktif = false;
    clearInterval(timer);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    sesi(); pendengar(aktif);
  }

  function pilih(i) {
    suasana = (i + SUASANA.length) % SUASANA.length;
    langkah = 0; posAkum = 0;
    if (ctx) tMulai = ctx.currentTime;
    sesi(); pendengar(aktif);
  }

  function ganti(arah) {
    if (acakOn && arah > 0 && SUASANA.length > 1) {
      var j = suasana;
      while (j === suasana) j = Math.floor(Math.random() * SUASANA.length);
      pilih(j);
    } else pilih(suasana + (arah || 1));
  }

  function volume(v) {
    vol = Math.min(1, Math.max(0, v));
    if (ctx) {
      if (aktif) master.gain.setTargetAtTime(vol * 1.15, ctx.currentTime, 0.1);
      sfxOut.gain.value = 0.2 + vol * 0.45;
    }
  }

  function sfx(jenis) {
    pastikan();
    if (!ctx) return;
    var t = ctx.currentTime;
    if (jenis === "ok") {
      [523.25, 659.25, 783.99].forEach(function (f, i) { bunyi(f, t + i * 0.08, 0.5, "triangle", 0.25, sfxOut); });
    } else if (jenis === "pasang") {
      bunyi(620, t, 0.07, "sine", 0.22, sfxOut);
      bunyi(930, t + 0.015, 0.1, "sine", 0.1, sfxOut);
    } else if (jenis === "salah") {
      bunyi(170, t, 0.3, "sine", 0.3, sfxOut);
    } else if (jenis === "menang") {
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach(function (f, i) { bunyi(f, t + i * 0.12, 0.8, "triangle", 0.25, sfxOut); });
    } else {
      bunyi(440, t, 0.15, "sine", 0.18, sfxOut);
    }
  }

  return {
    nyalakan: nyalakan,
    matikan: matikan,
    toggle: function () { aktif ? matikan() : nyalakan(); },
    ganti: ganti,
    pilih: pilih,
    volume: volume,
    acak: function (b) { acakOn = !!b; pendengar(aktif); },
    acakAktif: function () { return acakOn; },
    sfx: sfx,
    sesi: sesi,
    posisi: posisi,
    durasi: function () { return DURASI; },
    aktif: function () { return aktif; },
    nama: function () { return SUASANA[suasana].nama; },
    daftar: function () { return SUASANA.map(function (s) { return s.nama; }); },
    indeks: function () { return suasana; },
    onubah: function (fn) { pendengar = fn; }
  };
})();
