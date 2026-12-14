/* Bumi Puzzle - pemutar musik (Modul Musik).
   Efek suara game tetap dari js/audio.js; volumenya mengikuti slider volume di sini (lihat js/game.js).
   Bumi Puzzle - music player.
   - Four built-in tracks are generated live with the Web Audio API (no audio files, no copyright).
   - "Cari Online" searches the public iTunes Search API and plays its 30-second previews.
   - "Acak" turns on shuffle and starts a random track right away. */
(function(){
'use strict';
function $(id){return document.getElementById(id)}
var KEY='bumi-music-v1',GEN_LEN=150;
var YT_KEY='AIzaSyD4TP_yFqRhvHg2PkydLv7d-RgmCm5SMbo';                                   // isi dengan API key YouTube Data API v3 (untuk cari lagu di YouTube)
var AUDIUS='https://api.audius.co/v1',APP='BumiPuzzle';   // Audius: gratis, tanpa key
var set={vol:.5,shuffle:false};
try{var sv=JSON.parse(localStorage.getItem(KEY));if(sv){if(typeof sv.vol==='number')set.vol=Math.min(1,Math.max(0,sv.vol));set.shuffle=!!sv.shuffle}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(set))}catch(e){}}
function fmt(s){s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function mtof(m){return 440*Math.pow(2,(m-69)/12)}

/* ---------- built-in tracks: chord progressions [rootOffset, intervals] ---------- */
var GEN=[
  {kind:'file',id:'reggae',title:'bertaut',artist:'Nadin amizah my bini',src:'musik/Nadin Amizah - Bertaut (Reggae Remix) by @pes.mp3.mp3',art:'musik/nadin-amizah-mybini.jpg'}, //tambah sendiri
  {kind:'gen',id:'pagi',title:'Pagi di Padang',artist:'Bumi Puzzle · bawaan',bpm:72,root:60,seed:3,hue:['#c9f08a','#4fb35a'],
   scale:[0,2,4,7,9],prog:[[0,[0,4,7,11]],[-3,[0,3,7,10]],[-7,[0,4,7,11]],[-5,[0,4,7,9]]]},
  {kind:'gen',id:'awan',title:'Awan Berarak',artist:'Bumi Puzzle · bawaan',bpm:64,root:62,seed:5,hue:['#d8ecff','#7cc3e8'],
   scale:[0,2,4,6,7,9,11],prog:[[0,[0,4,7,11]],[-3,[0,3,7,10]],[-7,[0,4,7,11]],[-5,[0,5,7,10]]]},
  {kind:'gen',id:'teluk',title:'Teluk Tenang',artist:'Bumi Puzzle · bawaan',bpm:60,root:57,seed:9,hue:['#9fece6','#1ca2c6'],
   scale:[0,3,5,7,10],prog:[[0,[0,3,7,10,14]],[-4,[0,4,7,11]],[3,[0,4,7,11]],[-5,[0,3,7,10]]]},
  {kind:'gen',id:'senja',title:'Senja Hangat',artist:'Bumi Puzzle · bawaan',bpm:68,root:65,seed:13,hue:['#ffd48a','#e0893c'],
   scale:[0,2,4,7,9],prog:[[0,[0,4,7,11]],[-3,[0,3,7,10]],[-7,[0,4,7,11]],[-5,[0,4,7,9]]]}
];

/* ---------- Web Audio engine ---------- */
var AC=null,master,rev,sched=null;
function ensureAudio(){
  if(AC)return;
  AC=new (window.AudioContext||window.webkitAudioContext)();
  master=AC.createGain();master.gain.value=set.vol;
  var comp=AC.createDynamicsCompressor();master.connect(comp);comp.connect(AC.destination);
  var len=Math.floor(AC.sampleRate*2.4),buf=AC.createBuffer(2,len,AC.sampleRate);
  for(var c=0;c<2;c++){var d=buf.getChannelData(c);for(var i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)}
  rev=AC.createConvolver();rev.buffer=buf;var rg=AC.createGain();rg.gain.value=.55;rev.connect(rg);rg.connect(master);
}
function voice(bus,freq,t,dur,type,peak,att,rel,lp){
  var o=AC.createOscillator(),g=AC.createGain(),f=AC.createBiquadFilter();
  o.type=type;o.frequency.value=freq;f.type='lowpass';f.frequency.value=lp;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+att);g.gain.setTargetAtTime(0,t+dur,rel);
  o.connect(f);f.connect(g);g.connect(bus);o.start(t);o.stop(t+dur+rel*7);
}
function playStep(s,step,t){
  var tr=s.tr,bar=Math.floor(step/8),pos=step%8,ch=tr.prog[bar%tr.prog.length],base=tr.root+ch[0],ints=ch[1],
      sd=s.stepDur,barDur=sd*8,rng=mulberry(tr.seed*1000+step*7+bar*3);
  if(pos===0){
    ints.slice(0,4).forEach(function(iv){
      voice(s.bus,mtof(base+iv),t,barDur+.3,'triangle',.03,1.1,.7,1300);
      voice(s.bus,mtof(base+iv)*1.005,t,barDur+.3,'sine',.025,1.3,.7,1100)});
  }
  if(pos===0||pos===4)voice(s.bus,mtof(base-24),t,sd*3.4,'sine',.14,.03,.3,420);
  if(pos%2===0&&rng()<.75)voice(s.bus,mtof(base+12+ints[(pos/2+bar)%ints.length]),t,.1,'triangle',.022,.005,.3,2400);
  if(rng()<.4){
    var m=rng()<.6?base+12+ints[Math.floor(rng()*ints.length)]+(rng()<.5?12:0):tr.root+12+tr.scale[Math.floor(rng()*tr.scale.length)]+(rng()<.4?12:0);
    voice(s.bus,mtof(m),t+(rng()<.3?sd*.5:0),.12,'triangle',.08,.005,.28,3200);
  }
  if(pos===0&&bar%2===0){voice(s.bus,mtof(tr.root+24+tr.scale[Math.floor(rng()*tr.scale.length)]),t+sd,.1,'sine',.045,.005,.9,5000)}
}
function tick(){if(!sched)return;while(sched.next<AC.currentTime+.4){playStep(sched,sched.step,sched.next);sched.next+=sched.stepDur;sched.step++}}
function startGen(tr){
  ensureAudio();stopGen();if(AC.state!=='running')AC.resume();
  var bus=AC.createGain();bus.gain.value=0;bus.gain.setTargetAtTime(1,AC.currentTime,.3);bus.connect(master);bus.connect(rev);
  sched={tr:tr,bus:bus,step:0,stepDur:60/tr.bpm/2,next:AC.currentTime+.15,t0:AC.currentTime,timer:setInterval(tick,80)};
}
function stopGen(){
  if(!sched)return;clearInterval(sched.timer);var b=sched.bus;
  b.gain.cancelScheduledValues(AC.currentTime);b.gain.setTargetAtTime(0,AC.currentTime,.12);
  setTimeout(function(){try{b.disconnect()}catch(e){}},1500);sched=null;
}

/* ---------- library: playlists saved in localStorage ---------- */
var LKEY='bumi-playlists-v1',lib={lists:[]};
try{var lj=JSON.parse(localStorage.getItem(LKEY));if(lj&&Array.isArray(lj.lists))lib=lj}catch(e){}
if(!lib.lists.length)lib.lists.push({id:'fav',name:'Favoritku',tracks:[]});
function saveLib(){try{localStorage.setItem(LKEY,JSON.stringify(lib))}catch(e){}}
function listById(id){return lib.lists.filter(function(l){return l.id===id})[0]}
function newList(name){var l={id:'p'+Date.now().toString(36)+Math.floor(Math.random()*99),name:name,tracks:[]};lib.lists.push(l);saveLib();return l}
function addTrack(listId,it){
  var l=listById(listId);if(!l)return'';
  if(l.tracks.some(function(t){return t.id===it.id}))return'ada';
   l.tracks.push({kind:it.kind||'url',id:it.id,title:it.title,artist:it.artist,src:it.src||'',art:it.art||'',len:it.len||0,tid:it.tid,vid:it.vid});saveLib();return'ok';
}
function allTracks(){
  var a=GEN.slice();
  lib.lists.forEach(function(l){l.tracks.forEach(function(t){if(!a.some(function(x){return x.id===t.id}))a.push(t)})});
  return a;
}


/* ---------- player state ---------- */
var audio=new Audio();audio.preload='none';audio.volume=set.vol;
var results=[],cur=null,playing=false,queue=null,gagal=0;
function same(a,b){return!!a&&!!b&&a.id===b.id}
function q(){return queue&&queue.length?queue:allTracks()}

/* ---------- YouTube IFrame Player (video kecil, wajib terlihat minimal 200x200 px) ---------- */
var yt={p:null,siap:false,muat:false,antri:null};
function ytLoad(cb){
  if(yt.siap){cb();return}
  yt.antri=cb;if(yt.muat)return;yt.muat=true;
  var lama=window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady=function(){
    if(typeof lama==='function')lama();
    var pv={playsinline:1,rel:0};if(location.origin&&location.origin!=='null')pv.origin=location.origin;
    yt.p=new YT.Player('ytPlayer',{width:240,height:200,playerVars:pv,events:{
      onReady:function(){yt.siap=true;yt.p.setVolume(Math.round(set.vol*100));var f=yt.antri;yt.antri=null;if(f)f()},
      onStateChange:function(e){
        if(!cur||cur.kind!=='yt')return;
        if(e.data===1){playing=true;gagal=0}else if(e.data===2)playing=false;else if(e.data===0){next();return}
        ui();
      },
      onError:function(e){
        if(!cur||cur.kind!=='yt')return;
        $('mTitle').textContent=(e.data===101||e.data===150)?'Video ini tidak boleh diputar di luar YouTube':e.data===153?'Buka game lewat localhost agar YouTube bisa diputar':'Video ini tidak bisa diputar';
        skip();
      }}});
  };
  var s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';
  s.onerror=function(){yt.muat=false;playing=false;ui();$('mTitle').textContent='YouTube tidak bisa dimuat'};
  document.head.appendChild(s);
}
/* lagu gagal diputar: lompat ke berikutnya, berhenti kalau semua lagu di antrean gagal */
function skip(){gagal++;if(gagal<q().length)setTimeout(next,1200);else{gagal=0;playing=false;ui()}}
function stopAll(){stopGen();audio.pause();if(yt.siap)yt.p.pauseVideo()}
function play(item,ctx){
  if(ctx)queue=ctx;
  stopAll();cur=item;playing=true;
  $('ytMini').hidden=item.kind!=='yt';
  if(item.kind==='gen')startGen(item);
  else if(item.kind==='yt')ytLoad(function(){if(same(cur,item)){yt.p.loadVideoById(item.vid);yt.p.setVolume(Math.round(set.vol*100))}});
  else{
    audio.src=item.kind==='au'?AUDIUS+'/tracks/'+encodeURIComponent(item.tid)+'/stream?app_name='+APP:item.src;
    var p=audio.play();if(p&&p.catch)p.catch(function(){playing=false;ui()});
  }
  ui();media();
}
function pick(dir){
  var L=q();if(!L.length)return null;var i=-1;L.forEach(function(x,k){if(same(x,cur))i=k});
  if(set.shuffle&&L.length>1){var j;do{j=Math.floor(Math.random()*L.length)}while(j===i);return L[j]}
  if(i<0)i=dir>0?-1:0;return L[(i+dir+L.length)%L.length];
}
function next(){var n=pick(1);if(n)play(n)}
function prev(){var n=pick(-1);if(n)play(n)}
function toggle(){
  if(!cur){var L=q();play(set.shuffle?L[Math.floor(Math.random()*L.length)]:L[0]);return}
  if(playing){
    playing=false;
    if(cur.kind==='gen'&&AC)AC.suspend();else if(cur.kind==='yt'){if(yt.siap)yt.p.pauseVideo()}else audio.pause();
  }else{
    playing=true;
    if(cur.kind==='gen'){ensureAudio();AC.resume()}
    else if(cur.kind==='yt'){if(yt.siap)yt.p.playVideo()}
    else audio.play().catch(function(){playing=false;ui()});
  }
  ui();
}
audio.addEventListener('ended',next);
audio.addEventListener('playing',function(){gagal=0});
audio.addEventListener('error',function(){if(cur&&(cur.kind==='url'||cur.kind==='au')){$('mTitle').textContent='Gagal memutar lagu ini';skip()}});
function elapsed(){
  if(!cur)return{t:0,d:0};
  if(cur.kind==='gen')return{t:sched&&AC?AC.currentTime-sched.t0:0,d:GEN_LEN};
  if(cur.kind==='yt'){
    if(yt.siap&&yt.p.getCurrentTime)return{t:yt.p.getCurrentTime()||0,d:yt.p.getDuration()||cur.len||0};
    return{t:0,d:cur.len||0};
  }
  return{t:audio.currentTime||0,d:audio.duration&&isFinite(audio.duration)?audio.duration:(cur.len||30)};
}
setInterval(function(){
  if(!cur)return;var e=elapsed();
  $('mCur').textContent=fmt(e.t);$('mDur').textContent=fmt(e.d);$('mFill').style.width=(e.d?Math.min(100,e.t/e.d*100):0)+'%';
  if(playing&&cur.kind==='gen'&&e.t>=GEN_LEN)next();
},250);

/* ---------- UI helpers ---------- */
var ICON={
  folder:'<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  back:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  x:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  edit:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  trash:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  plus:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
};
function el(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
function cover(e,item){
  e.textContent='';e.style.backgroundImage='';
  if(item.kind==='gen'){e.style.background='linear-gradient(135deg,'+item.hue[0]+','+item.hue[1]+')';e.textContent='♪'}
  else{e.style.background='#dfeee6';if(item.art)e.style.backgroundImage='url("'+item.art+'")'}
}
/* a track row. opts: ctx (queue when played), remove (fn), save (true) */
function row(item,opts){
  opts=opts||{};
  var li=el('li','rw'),b=el('button','tr','<span class="cv"></span><span class="tx"><b></b><small></small></span><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>');
  b.type='button';cover(b.querySelector('.cv'),item);b.querySelector('b').textContent=item.title;
    b.querySelector('small').textContent=item.artist+({url:' · pratinjau 30 dtk',au:' · Audius',yt:' · YouTube'}[item.kind]||'');
  b.addEventListener('click',function(){if(same(cur,item))toggle();else play(item,opts.ctx)});
  b._item=item;li.appendChild(b);
  if(opts.remove){var r=el('button','act',ICON.x);r.type='button';r.setAttribute('aria-label','Hapus dari playlist');r.addEventListener('click',function(){opts.remove()});li.appendChild(r)}
  if(opts.save){
    var s=el('button','act txt','Simpan');s.type='button';li.appendChild(s);
    var ch=null;
    s.addEventListener('click',function(){
      if(ch){ch.remove();ch=null;return}
      ch=el('div','chooser','<span>Simpan ke:</span>');
      lib.lists.forEach(function(l){
        var c=el('button','pill');c.type='button';c.textContent=l.name;
        c.addEventListener('click',function(){var r=addTrack(l.id,item);note(r==='ada'?'Sudah ada di "'+l.name+'".':'Disimpan ke "'+l.name+'".');ch.remove();ch=null;renderLib()});
        ch.appendChild(c)});
      var f=el('form','newl','<input type="text" maxlength="30" placeholder="Playlist baru" aria-label="Nama playlist baru"><button class="pill pri" type="submit">'+ICON.plus+'Buat</button>');
      f.addEventListener('submit',function(e){e.preventDefault();var n=f.querySelector('input').value.trim();if(!n)return;var l=newList(n);addTrack(l.id,item);note('Disimpan ke "'+l.name+'".');ch.remove();ch=null;renderLib()});
      ch.appendChild(f);li.appendChild(ch);f.querySelector('input').focus();
    });
  }
  return li;
}
function mark(){
  document.querySelectorAll('#music .tr').forEach(function(b){
    var on=same(b._item,cur);b.classList.toggle('now',on);b.classList.toggle('run',on&&playing);
  });
}

/* ---------- Playlist tab: folders, then the songs inside one ---------- */
var view={id:null,edit:false,del:false},delT=0;
function builtinFolder(){return{id:'builtin',name:'Bawaan Bumi Puzzle',tracks:GEN,fixed:true}}
function renderLib(){
  var box=$('lib');box.innerHTML='';
  if(!view.id){
    var ul=el('ul','tl');
    function folder(l){
      var li=el('li'),b=el('button','fd',ICON.folder+'<span class="tx"><b></b><small></small></span><span class="chev">›</span>');b.type='button';
      b.querySelector('b').textContent=l.name;
      b.querySelector('small').textContent=l.tracks.length+' lagu'+(l.fixed?' · bawaan, tidak bisa diubah':'');
      b.addEventListener('click',function(){view={id:l.id,edit:false,del:false};renderLib()});li.appendChild(b);ul.appendChild(li)}
    folder(builtinFolder());lib.lists.forEach(folder);box.appendChild(ul);
    var f=el('form','newl','<input type="text" maxlength="30" placeholder="Nama playlist baru" aria-label="Nama playlist baru"><button class="pill pri" type="submit">'+ICON.plus+'Buat</button>');
    f.addEventListener('submit',function(e){e.preventDefault();var n=f.querySelector('input').value.trim();if(!n)return;var l=newList(n);view={id:l.id,edit:false,del:false};renderLib()});
    box.appendChild(f);
  }else{
    var l=view.id==='builtin'?builtinFolder():listById(view.id);
    if(!l){view.id=null;renderLib();return}
    var head=el('div','dhead'),back=el('button','act',ICON.back+'<span>Playlist</span>');back.type='button';
    back.addEventListener('click',function(){view={id:null,edit:false,del:false};renderLib()});head.appendChild(back);
    if(view.edit){
      var inp=el('input','ren');inp.type='text';inp.maxLength=30;inp.value=l.name;inp.setAttribute('aria-label','Nama playlist');head.appendChild(inp);
      var done=false;function fin(ok){if(done)return;done=true;if(ok&&inp.value.trim()){l.name=inp.value.trim();saveLib()}view.edit=false;renderLib()}
      inp.addEventListener('keydown',function(e){if(e.key==='Enter')fin(true);if(e.key==='Escape')fin(false)});inp.addEventListener('blur',function(){fin(true)});
      setTimeout(function(){inp.focus();inp.select()},0);
    }else{var h=el('h3');h.textContent=l.name;head.appendChild(h)}
    var pa=el('button','pill pri','Putar');pa.type='button';
    pa.addEventListener('click',function(){if(!l.tracks.length)return;var L=l.tracks;play(set.shuffle?L[Math.floor(Math.random()*L.length)]:L[0],L)});head.appendChild(pa);
    if(!l.fixed){
      var ed=el('button','act',ICON.edit);ed.type='button';ed.setAttribute('aria-label','Ubah nama');ed.addEventListener('click',function(){view.edit=true;renderLib()});head.appendChild(ed);
      var dl=el('button','act'+(view.del?' txt warn':''),view.del?'Yakin hapus?':ICON.trash);dl.type='button';dl.setAttribute('aria-label','Hapus playlist');
      dl.addEventListener('click',function(){
        if(!view.del){view.del=true;renderLib();clearTimeout(delT);delT=setTimeout(function(){view.del=false;if(view.id===l.id)renderLib()},3000);return}
        lib.lists=lib.lists.filter(function(x){return x.id!==l.id});if(!lib.lists.length)lib.lists.push({id:'fav',name:'Favoritku',tracks:[]});saveLib();view={id:null,edit:false,del:false};renderLib();
      });head.appendChild(dl);
    }
    box.appendChild(head);
    if(!l.tracks.length){box.appendChild(el('p','note','Belum ada lagu. Buka tab Cari Online, cari lagu, lalu tekan Simpan.'))}
    else{var tl=el('ul','tl');l.tracks.forEach(function(t){tl.appendChild(row(t,{ctx:l.tracks,remove:l.fixed?null:function(){l.tracks=l.tracks.filter(function(x){return x.id!==t.id});saveLib();renderLib()}}))});box.appendChild(tl)}
  }
  mark();
}
function renderSearch(){
  var sl=$('slist');sl.innerHTML='';results.forEach(function(r){sl.appendChild(row(r,{ctx:results,save:true}))});mark();
}

/* ---------- player bar ---------- */
function ui(){
  var pb=$('mPlay');pb.setAttribute('aria-label',playing?'Jeda':'Putar');pb.classList.toggle('on',playing);
  $('mTitle').textContent=cur?cur.title:'Pilih musik';
  $('mArtist').textContent=cur?cur.artist:'Playlist bawaan siap diputar';
  cover($('mArt'),cur||GEN[0]);
  $('mShuffle').setAttribute('aria-pressed',String(set.shuffle));
  mark();
}
function media(){
  try{
    if(!('mediaSession' in navigator)||!cur)return;
    navigator.mediaSession.metadata=new MediaMetadata({title:cur.title,artist:cur.artist});
    navigator.mediaSession.setActionHandler('play',toggle);navigator.mediaSession.setActionHandler('pause',toggle);
    navigator.mediaSession.setActionHandler('nexttrack',next);navigator.mediaSession.setActionHandler('previoustrack',prev);
  }catch(e){}
}
$('mPlay').addEventListener('click',toggle);
$('mNext').addEventListener('click',next);
$('mPrev').addEventListener('click',prev);
$('mShuffle').addEventListener('click',function(){
  set.shuffle=!set.shuffle;save();
  if(set.shuffle){var L=q();play(L[Math.floor(Math.random()*L.length)],queue||L)}else ui();
});
var vol=$('mVol');vol.value=Math.round(set.vol*100);
vol.addEventListener('input',function(){set.vol=vol.value/100;save();audio.volume=set.vol;if(master)master.gain.value=set.vol;if(yt.siap)yt.p.setVolume(+vol.value)});
function openPanel(open,tab){
  $('mpanel').hidden=!open;$('mList').setAttribute('aria-expanded',String(open));
  if(open&&tab)setTab(tab);
}
function setTab(t){
  document.querySelectorAll('#mpanel [role=tab]').forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.tab===t))});
  $('tabList').hidden=t!=='list';$('tabSearch').hidden=t!=='search';
  if(t==='search')setTimeout(function(){$('sq').focus()},30);
}
$('mList').addEventListener('click',function(){openPanel($('mpanel').hidden)});
document.querySelectorAll('#mpanel [role=tab]').forEach(function(b){b.addEventListener('click',function(){setTab(b.dataset.tab);if(b.dataset.tab==='list')renderLib()})});
document.addEventListener('pointerdown',function(e){var m=$('music');if(!$('mpanel').hidden&&!m.contains(e.target))openPanel(false)});

/* ---------- online search: Audius dan YouTube (lagu penuh) ---------- */
function note(t){$('snote').textContent=t}
function teks(s){var t=document.createElement('textarea');t.innerHTML=s||'';return t.value}
function done(list,sumber){
  results=list;renderSearch();
  note(results.length?results.length+' hasil dari '+sumber+'. Tekan Simpan untuk memasukkan ke playlist.':'Tidak ada hasil. Coba kata kunci lain.');
}
function cariAudius(qy){
  return fetch(AUDIUS+'/tracks/search?query='+encodeURIComponent(qy)+'&limit=15&app_name='+APP)
    .then(function(r){if(!r.ok)throw r;return r.json()})
    .then(function(j){
      done((j.data||[]).filter(function(t){return t.is_streamable!==false}).map(function(t){
        return{kind:'au',id:'au'+t.id,tid:t.id,title:t.title,artist:(t.user&&t.user.name)||'Audius',
               art:(t.artwork&&(t.artwork['150x150']||t.artwork['480x480']))||'',len:t.duration||0}}),'Audius');
    });
}
function cariYouTube(qy){
  if(!YT_KEY){note('Pencarian YouTube belum aktif: isi YT_KEY di bagian atas musik.js. Sementara ini pakai Audius.');return Promise.resolve()}
  return fetch('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=12&q='+encodeURIComponent(qy)+'&key='+encodeURIComponent(YT_KEY))
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw j;return j})})
    .then(function(j){
      done((j.items||[]).filter(function(it){return it.id&&it.id.videoId}).map(function(it){
        var s=it.snippet,v=it.id.videoId;
        return{kind:'yt',id:'yt'+v,vid:v,title:teks(s.title),artist:teks(s.channelTitle),art:'https://i.ytimg.com/vi/'+v+'/default.jpg',len:0}}),'YouTube');
    });
}
$('sform').addEventListener('submit',function(e){
  e.preventDefault();var qy=$('sq').value.trim();if(!qy)return;
  var src=$('sSrc').value;note('Mencari di '+(src==='yt'?'YouTube':'Audius')+'...');
  (src==='yt'?cariYouTube(qy):cariAudius(qy)).catch(function(err){
    var r=err&&err.error&&err.error.errors&&err.error.errors[0]?err.error.errors[0].reason:'';
    note(r==='quotaExceeded'?'Kuota pencarian YouTube hari ini habis. Coba lagi besok atau pakai Audius.'
      :(r==='keyInvalid'||r==='forbidden'||r==='accessNotConfigured')?'YT_KEY tidak valid atau YouTube Data API v3 belum diaktifkan.'
      :'Pencarian gagal. Pastikan internet aktif dan game dibuka lewat server (localhost).');
  });
});
renderLib();ui();
})();
