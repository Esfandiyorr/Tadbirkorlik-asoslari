/* AVTOMATIK YARATILGAN FAYL — tahrirlamang. Manba: _reyting-manba/ (inject.py) */
try{
/* ================== AVP — tayyor rasm avatarlar (taqdimotlar va Arena uchun umumiy) ==================
   Rasmlar: fayllar/avatarlar/a001.webp … a211.webp (160×160). Bazada: students/<id>/av = "p17".
   Avatar tanlamagan talabada ism bosh harflari ko'rinadi.
   AVP.html(kod, {size, name, seed, status, badge, cls}) — yagona komponent; AVP.picker({...}) — tanlash oynasi.
   Bu fayl _reyting-manba/inject.py orqali taqdimotlarga va arena.html ga qo'shiladi. */
(function(root){
"use strict";
var N=211, DIR="fayllar/avatarlar/";
var COLS=["#2563eb","#7c3aed","#0f9d58","#e11d48","#f59e0b","#0891b2","#db2777","#65a30d","#ea580c","#334155"];
function num(v){ if(typeof v==="string"&&/^p\d{1,3}$/.test(v)){ var n=+v.slice(1); if(n>=1&&n<=N) return n; } return 0; }
function src(n){ return DIR+"a"+("00"+n).slice(-3)+".webp"; }
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function h32(s){ var h=2166136261>>>0; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h; }
function initials(nm){ var p=String(nm||"?").trim().split(/\s+/); return ((p[0]||"?").charAt(0)+((p[1]||"").charAt(0))).toUpperCase(); }
function html(v,o){
  o=o||{}; css();
  var sz=o.size||40, nm=o.name||"", n=num(v);
  var extra=(o.status?'<i class="avp-st avp-'+esc(o.status)+'" aria-hidden="true"></i>':'')+(o.badge?'<b class="avp-bd">'+esc(o.badge)+'</b>':'');
  var w='<span class="avp'+(o.cls?" "+esc(o.cls):"")+'" style="--avs:'+sz+'px" role="img" aria-label="'+esc(nm?nm+" — avatar":"avatar")+'">';
  var ini='<span class="avp-in" style="background:'+COLS[h32(o.seed||nm)%COLS.length]+'">'+esc(initials(nm))+'</span>';
  if(!n) return w+ini+extra+'</span>';
  return w+'<img src="'+src(n)+'" alt="" width="'+sz+'" height="'+sz+'" loading="lazy" decoding="async" onerror="this.style.display=\'none\';this.nextSibling.style.display=\'grid\'">'+
    ini.replace('<span class="avp-in" style="','<span class="avp-in" style="display:none;')+extra+'</span>';
}
var CSSDONE=false;
function css(){
  if(CSSDONE||typeof document==="undefined") return; CSSDONE=true;
  var st=document.createElement("style"); st.id="avpCss";
  st.textContent=
  ".avp{position:relative;display:inline-block;width:var(--avs);height:var(--avs);flex:0 0 auto;vertical-align:middle;line-height:0}"+
  ".avp>img,.avp>.avp-in{width:100%;height:100%;border-radius:50%;display:block;object-fit:cover;box-shadow:0 0 0 1.5px color-mix(in srgb,var(--line,#e1e8f4) 80%,transparent)}"+
  ".avp>.avp-in{display:grid;place-items:center;color:#fff;font-weight:800;font-size:calc(var(--avs)*.38);line-height:1;font-family:inherit}"+
  ".avp-st{position:absolute;right:3%;bottom:3%;width:clamp(8px,calc(var(--avs)*.2),18px);height:clamp(8px,calc(var(--avs)*.2),18px);border-radius:50%;border:2px solid var(--panel,#fff);background:#94a3b8}"+
  ".avp-st.avp-online{background:#22c55e}"+
  ".avp-bd{position:absolute;right:-4%;top:-4%;min-width:16px;padding:0 4px;height:16px;border-radius:999px;background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;font:800 10px/16px system-ui,sans-serif;text-align:center}"+
  ".avp-ed{position:fixed;inset:0;z-index:300;display:grid;place-items:center;padding:14px;background:rgba(8,15,29,.62);backdrop-filter:blur(4px)}"+
  ".avp-box{width:min(920px,100%);max-height:calc(100vh - 28px);display:flex;flex-direction:column;background:var(--panel,#fff);color:var(--ink,#0d1b2a);border:1px solid var(--line,#e1e8f4);border-radius:22px;overflow:hidden;box-shadow:0 30px 70px -20px rgba(0,0,0,.5)}"+
  ".avp-hd{display:flex;align-items:center;gap:14px;padding:14px 18px;color:#fff;background:linear-gradient(135deg,#7c3aed,#2563eb 60%,#06b6d4)}"+
  ".avp-hd .avp>img,.avp-hd .avp>.avp-in{box-shadow:0 0 0 3px #fff,0 8px 20px -6px rgba(0,0,0,.5)}"+
  ".avp-hd b{display:block;font-size:17px}.avp-hd small{opacity:.9;font-size:12.5px}"+
  ".avp-x{margin-left:auto;width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.22);color:#fff;cursor:pointer;font:inherit;flex:0 0 auto}"+
  ".avp-grid{flex:1 1 auto;min-height:0;display:grid;grid-auto-rows:max-content;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:10px;padding:14px;overflow:auto}"+
  ".avp-op{position:relative;display:block;width:100%;border-radius:18px;border:3px solid transparent;padding:0;background:var(--panel2,#f7f9fe);cursor:pointer;overflow:hidden;transition:transform .15s,border-color .15s}"+
  ".avp-op img{width:100%;height:auto;aspect-ratio:1/1;object-fit:cover;display:block}"+
  ".avp-op:hover{transform:translateY(-2px) scale(1.03);border-color:#a78bfa}"+
  ".avp-op[aria-checked=true]{border-color:#7c3aed;box-shadow:0 0 0 3px rgba(124,58,237,.3)}"+
  ".avp-op[aria-checked=true]::after{content:'✓';position:absolute;right:5px;bottom:5px;width:22px;height:22px;border-radius:50%;background:#7c3aed;color:#fff;font:900 14px/22px system-ui;text-align:center}"+
  ".avp-op:focus-visible,.avp-btn:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}"+
  ".avp-ft{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 16px;border-top:1px solid var(--line,#e1e8f4)}"+
  ".avp-btn{border:1.5px solid var(--line,#e1e8f4);background:var(--panel2,#f7f9fe);color:var(--ink,#0d1b2a);border-radius:12px;padding:9px 14px;font:700 13.5px/1.2 inherit;cursor:pointer}"+
  ".avp-btn.pri{background:linear-gradient(135deg,#12a150,#0d9488);color:#fff;border-color:transparent}"+
  ".avp-row{display:flex;gap:8px;flex-wrap:wrap}"+
  "@media(max-width:600px){.avp-grid{grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:8px;padding:10px}}";
  document.head.appendChild(st);
}
/* tanlash oynasi: opts {value, name, seed, t(uz,en), onSave(kod|null)} */
function picker(opts){
  css(); opts=opts||{};
  var T=opts.t||function(u){ return u; }, cur=num(opts.value), prev=document.activeElement;
  var old=document.getElementById("avpEd"); if(old) old.remove();
  var d=document.createElement("div"); d.className="avp-ed"; d.id="avpEd";
  d.setAttribute("role","dialog"); d.setAttribute("aria-modal","true"); d.setAttribute("aria-label",T("Avatar tanlash","Choose an avatar"));
  var g=""; for(var i=1;i<=N;i++) g+='<button type="button" class="avp-op" role="radio" data-n="'+i+'" aria-checked="'+(i===cur)+'" tabindex="'+((i===cur||(!cur&&i===1))?0:-1)+'" aria-label="'+T("Avatar","Avatar")+' '+i+'"><img src="'+src(i)+'" alt="" width="160" height="160" loading="lazy" decoding="async"></button>';
  d.innerHTML='<div class="avp-box"><div class="avp-hd"><span id="avpPv"></span><div><b>🎭 '+T("Avatar tanlang","Choose your avatar")+'</b><small>'+esc(opts.name||"")+' · '+N+' '+T("ta avatar","avatars")+'</small></div>'+
    '<button type="button" class="avp-x" data-a="x" aria-label="'+T("Yopish","Close")+'">✕</button></div>'+
    '<div class="avp-grid" role="radiogroup" aria-label="'+T("Avatarlar","Avatars")+'">'+g+'</div>'+
    '<div class="avp-ft"><button type="button" class="avp-btn" data-a="rm">🚫 '+T("Avatarsiz","No avatar")+'</button>'+
    '<span class="avp-row"><button type="button" class="avp-btn" data-a="cancel">'+T("Bekor qilish","Cancel")+'</button>'+
    '<button type="button" class="avp-btn pri" data-a="save">💾 '+T("Saqlash","Save")+'</button></span></div></div>';
  document.body.appendChild(d);
  function pv(){ document.getElementById("avpPv").innerHTML=html(cur?"p"+cur:null,{size:64,name:opts.name,seed:opts.seed}); }
  function sel(n){
    cur=n; [].forEach.call(d.querySelectorAll(".avp-op"),function(b){ var on=+b.dataset.n===n; b.setAttribute("aria-checked",on); b.tabIndex=on?0:-1; });
    pv();
  }
  pv();
  setTimeout(function(){ var b=d.querySelector('.avp-op[tabindex="0"]'); if(b){ b.focus(); b.scrollIntoView({block:"center"}); } },40);
  function close(save){ d.remove(); try{ if(prev&&prev.focus) prev.focus(); }catch(e){} if(save&&opts.onSave) opts.onSave(cur?"p"+cur:null); }
  d.addEventListener("click",function(e){
    if(e.target===d){ close(false); return; }
    var b=e.target.closest("button"); if(!b) return;
    if(b.dataset.n){ sel(+b.dataset.n); return; }
    var a=b.dataset.a;
    if(a==="save") close(true); else if(a==="rm"){ cur=0; close(true); } else close(false);
  });
  d.addEventListener("dblclick",function(e){ var b=e.target.closest(".avp-op"); if(b){ sel(+b.dataset.n); close(true); } });
  d.addEventListener("keydown",function(e){
    if(e.key==="Escape"){ e.preventDefault(); close(false); return; }
    var t=e.target;
    if(t.classList&&t.classList.contains("avp-op")&&/^Arrow/.test(e.key)){
      e.preventDefault();
      var cols=Math.max(1,Math.round(d.querySelector(".avp-grid").clientWidth/(t.offsetWidth+10)));
      var n=+t.dataset.n, step={ArrowRight:1,ArrowLeft:-1,ArrowDown:cols,ArrowUp:-cols}[e.key];
      n=Math.min(N,Math.max(1,n+step)); sel(n); var nb=d.querySelector('.avp-op[data-n="'+n+'"]'); nb.focus(); return;
    }
    if(e.key==="Enter"&&t.classList&&t.classList.contains("avp-op")){ e.preventDefault(); sel(+t.dataset.n); close(true); }
  });
}
root.AVP={n:N,num:num,src:src,html:html,picker:picker,css:css,initials:initials};
if(typeof module!=="undefined"&&module.exports) module.exports=root.AVP;
})(typeof window!=="undefined"?window:globalThis);
}catch(e){ if(window.console) console.error("rt-engine:",e); }
try{
/* ================== TerDU REYTING TIZIMI ================== */
var RT=(function(){
"use strict";
var CFG=window.RT_CFG||{};
var GUEST=false;              /* 👀 mehmon: hisobsiz kirgan — taqdimotni faqat o'qiydi; test/krossvord/masala uchun kirish kerak */
var HOME=!!CFG.home;          /* 🏠 bosh sahifalar: mavzu yo'q — ball, vaqt va qulf ishlamaydi */
var PORTAL=CFG.home==="portal";   /* 🌐 index.html: sayt haqida + fanlar ro'yxati; "course" — bitta fanning mavzular sahifasi */
var LS={stu:"terdu_student", prog:"terdu_progress_v1"};
var S=null, P=null, cloudOn=false, fb=null, listCache=[], listAt=0;
/* Arena ochiq/yopiq: false bo'lsa 🎮 Arena tugmasi ko'rinmaydi */
var ARENA_OPEN=true;
var tcList=[], isTc=false;
var independentList=[];
/* Google orqali kirish yoqilgan bo'lsa, o'qituvchi holati faqat Google hisobidan olinadi, brauzer xotirasidan emas */
if(!fbOn()){ try{ isTc=sessionStorage.getItem("terdu_tc")==="1"; }catch(e){} }
var TC_OPEN_APPROVED={}, TC_OPEN_MARKS={};   /* qaysi guruh kvadratchasi ochilgan — o'qituvchi panelida */
var TC_SEARCH_Q="";                           /* talaba qidiruv matni */

/* Explicit learning paths; records without a type remain university students. */
function independent(st){ return !!st&&st.learnerType==="independent"; }
function learnerType(st){ return independent(st)?"independent":"university"; }
function accountReady(st){ return st==="ok"||(independent(S)&&st==="pending"); }
function learnerLabel(st){ return independent(st)?T("Mustaqil o‘quvchi","Independent learner"):T("Universitet talabasi","University student"); }
function readingProgress(id){
  var r=(P.reading||{})[id]||{}, count=Object.keys(r.sl||{}).length, max=metaOf(id).slides;
  return {seen:count,max:max,pct:Math.min(100,Math.round(count/Math.max(1,max)*100)),last:+r.last||0};
}
function readingHtml(){
  return '<p class="rt-note">'+T("Ochiq darslarni o‘z tezligingizda o‘qing. O‘qigan joyingiz saqlanadi.","Read open lessons at your own pace. Your place is saved.")+'</p>'+ liveTopics().map(function(t){
    var r=readingProgress(t.id),open=topicOpen(t);
    return '<div class="rt-topic"><div class="t"><b>'+esc(t.title)+'</b><span>'+ (open?T("O‘qilgan slaydlar","Slides read")+": "+r.seen+" / "+r.max:T("Hozircha ochiq emas","Not open yet"))+'</span></div>'+
      (open?'<a class="btn" href="'+esc(t.file)+'#'+(r.last+1)+'">'+T(r.seen?"Davom etish":"O‘qish",r.seen?"Continue":"Read")+'</a>':'🔒')+'</div>';
  }).join("");
}
/* ---------- saqlash ---------- */
function lget(k,d){ try{var v=localStorage.getItem(k); return v?JSON.parse(v):d;}catch(e){return d;} }
function lset(k,v){ try{localStorage.setItem(k,JSON.stringify(v));}catch(e){} }
function uid(){ return "s"+Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
/* har bir brauzer/qurilmaning o'z belgisi: vaqt shu belgi bo'yicha alohida yoziladi va keyin jamlanadi */
var DEV=(function(){ try{ var d=localStorage.getItem("terdu_dev");
  if(!d){ d="d"+Date.now().toString(36)+Math.random().toString(36).slice(2,6); localStorage.setItem("terdu_dev",d); } return d; }catch(e){ return "d0"; } })();
function load(){
  S=lget(LS.stu,null);
  P=lget(LS.prog,{total:0,topics:{},log:{}});
  /* brauzerdagi natijalar egasiga bog'langan (P.sid): boshqa talabaniki bo'lsa — shu hisobga o'tkazilmaydi */
  if(S&&P.sid&&P.sid!==S.id) P={total:0,topics:{},log:{}};
  if(!P.topics) P.topics={};
  if(!P.log) P.log={};
  for(var k in P.topics){ var x=P.topics[k];              /* eski yozuvlarni yangi tuzilishga o'tkazish */
    if(!x.slides) x.slides={}; if(!x.acts) x.acts={};
    if(x.tOwn==null) x.tOwn=x.t||0; }
  recalc();
}
function save(){ if(DEAD) return; if(staleTab()){ acctSwitched(); return; } recalc(); lset(LS.stu,S); lsetP(); cloudSave(); }
/* bitta brauzerda boshqa oynada boshqa hisobga kirilgan bo'lsa, bu oyna eskirgan: u endi hech narsa yozmaydi
   (aks holda oldingi talabaning natijalari yangi talabaga o'tib qoladi) va sahifa qayta yuklanadi */
function staleTab(){ var cur=lget(LS.stu,null); return !!(S&&cur&&cur.id&&cur.id!==S.id); }
function acctSwitched(){
  if(DEAD) return; DEAD=true;
  toast(T("Bu brauzerda boshqa hisobga kirildi — sahifa yangilanmoqda","Another account was opened in this browser — reloading"));
  setTimeout(function(){ location.reload(); },1200);
}
function lsetP(){ if(!S||DEAD) return; if(staleTab()){ acctSwitched(); return; } P.sid=S.id; lset(LS.prog,P); }
window.addEventListener("storage",function(e){
  if(e.key!==LS.stu||!S||DEAD) return;
  var v=null; try{ v=JSON.parse(e.newValue||"null"); }catch(x){}
  if(v&&v.id&&v.id!==S.id) acctSwitched();
});

/* ---------- bulut (Firebase RTDB, REST) ---------- */
var BASE=null, cloudErr="", DEAD=false, RESET=0;

/* ---------- o'qituvchi: Google orqali kirish (Firebase Authentication) ---------- */
var FBV="10.12.2", FB_AUTH=null, fbWaiters=null, TC_USER=null;
var TC_AUTH_STATE="idle", TC_NOT_TEACHER="", TCG="terdu_tcg";
function fbOn(){ var w=CFG.fbWeb; return !!(w&&w.apiKey&&w.authDomain&&CFG.teacherH); }
/* o'qituvchi kirgan bo'lsa, bazaga har bir so'rovga uning tokeni qo'shiladi —
   Firebase qoidalari o'qituvchi amallarini faqat shu token bilan qabul qiladi */
function fetch(u,o){
  function withTok(t){ return t?window.fetch(u+(u.indexOf("?")<0?"?":"&")+"auth="+encodeURIComponent(t),o):window.fetch(u,o); }
  if(BASE&&typeof u==="string"&&u.indexOf(BASE+"/")===0){
    if(TC_USER) return TC_USER.getIdToken().then(withTok,function(){ return window.fetch(u,o); });
    if(SA) return new Promise(function(res){ saToken(false,res); }).then(withTok);   /* talabaning yashirin kaliti */
  }
  return window.fetch(u,o);
}
/* ---------- talabaning yashirin kaliti: Firebase anonim kirish (REST, SDK'siz) ----------
   Har bir brauzer o'z anonim hisobini oladi. Talaba yozuviga faqat "owners/<id>/<uid>" da
   tasdiqlangan brauzer yoza oladi — tasdiq uchun ism+familiya+PIN izini bilish kerak, u esa
   yopiq "keys/<id>" da turadi. Shu bilan boshqa talabaning ballari va hisobiga tegib bo'lmaydi. */
var SA=null, SEC=false, saWait=null;
try{ SA=JSON.parse(localStorage.getItem("terdu_sa")||"null"); }catch(e){ SA=null; }
function tmo(pr,ms){ return Promise.race([pr,new Promise(function(_,rej){ setTimeout(function(){ rej(0); },ms); })]); }
function saToken(make,cb){
  var k=(CFG.fbWeb||{}).apiKey;
  if(!k){ cb(null); return; }
  if(SA&&SA.tok&&SA.exp>Date.now()+120000){ cb(SA.tok); return; }
  if(!SA&&!make){ cb(null); return; }
  if(saWait){ saWait.push(cb); return; }
  saWait=[cb];
  function fin(t){ var w=saWait; saWait=null; w.forEach(function(f){ f(t); }); }
  function keep(a){ SA=a; try{ localStorage.setItem("terdu_sa",JSON.stringify(a)); }catch(e){} fin(a.tok); }
  function fresh(){
    tmo(window.fetch("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key="+k,{method:"POST",
        headers:{"Content-Type":"application/json"},body:'{"returnSecureToken":true}'}),9000)
      .then(function(r){ return r.json(); })
      .then(function(j){ if(!j||!j.idToken) throw 0;
        keep({uid:j.localId,tok:j.idToken,ref:j.refreshToken,exp:Date.now()+(+j.expiresIn||3600)*1000}); })
      .catch(function(){ fin(null); });
  }
  if(SA&&SA.ref){
    tmo(window.fetch("https://securetoken.googleapis.com/v1/token?key="+k,{method:"POST",
        headers:{"Content-Type":"application/x-www-form-urlencoded"},
        body:"grant_type=refresh_token&refresh_token="+encodeURIComponent(SA.ref)}),9000)
      .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
      .then(function(x){ var j=x.j;
        if(!x.ok||!j||!j.id_token){            /* kalit bekor qilingan — yangisini olamiz */
          SA=null; try{ localStorage.removeItem("terdu_sa"); }catch(e){}
          if(make) fresh(); else fin(null); return; }
        keep({uid:j.user_id,tok:j.id_token,ref:j.refresh_token,exp:Date.now()+(+j.expires_in||3600)*1000}); })
      .catch(function(){ fin(null); });           /* tarmoq xatosi — kalitni saqlab qolamiz */
    return;
  }
  fresh();
}
/* shu brauzerni talaba yozuvining egasi sifatida tasdiqlash. cb(true) — tasdiqlandi */
function claimOwn(id,pk,cb){
  if(!cloudOn||!BASE||!id||!pk){ cb(false); return; }
  saToken(true,function(t){
    if(!t){ cb(false); return; }
    tmo(window.fetch(BASE+"/owners/"+id+"/"+SA.uid+".json?auth="+encodeURIComponent(t),{method:"PUT",
        headers:{"Content-Type":"application/json"},body:JSON.stringify(pk)}),9000)
      .then(function(r){ if(r.ok) SEC=true; cb(r.ok); }).catch(function(){ cb(false); });
  });
}
function loadJs(src,cb){
  var s=document.createElement("script"); s.src=src; s.async=true;
  s.onload=function(){ cb(true); }; s.onerror=function(){ cb(false); };
  document.head.appendChild(s);
}
/* Google SDK faqat o'qituvchi bo'limi ochilganda yuklanadi — talabalar uchun sayt og'irlashmaydi */
function fbAuth(cb){
  if(FB_AUTH){ cb(FB_AUTH); return; }
  if(fbWaiters){ fbWaiters.push(cb); return; }
  fbWaiters=[cb];
  function done(a){ FB_AUTH=a; var w=fbWaiters; fbWaiters=null; w.forEach(function(f){ f(a); }); }
  function init(){
    try{ if(!firebase.apps.length) firebase.initializeApp(CFG.fbWeb); done(firebase.auth()); }
    catch(e){ done(null); }
  }
  if(window.firebase&&window.firebase.auth){ init(); return; }
  var u="https://www.gstatic.com/firebasejs/"+FBV+"/";
  loadJs(u+"firebase-app-compat.js",function(ok){
    if(!ok){ done(null); return; }
    loadJs(u+"firebase-auth-compat.js",function(ok2){ if(ok2) init(); else done(null); });
  });
}
function sha256hex(txt,cb){
  try{
    crypto.subtle.digest("SHA-256",new TextEncoder().encode(txt)).then(function(b){
      cb(Array.prototype.map.call(new Uint8Array(b),function(x){ return ("0"+x.toString(16)).slice(-2); }).join(""));
    },function(){ cb(""); });
  }catch(e){ cb(""); }
}
/* ochiq kodda o'qituvchining emaili emas, faqat uning SHA-256 izi saqlanadi */
function isTeacherUser(u,cb){
  if(!u||!u.email||u.emailVerified===false){ cb(false); return; }
  sha256hex(String(u.email).trim().toLowerCase(),function(h){ cb(!!h&&h===CFG.teacherH); });
}
function tcAuthStart(){
  if(!fbOn()||TC_AUTH_STATE!=="idle") return;
  TC_AUTH_STATE="loading";
  fbAuth(function(a){
    if(!a){ TC_AUTH_STATE="error"; tcAuthRedraw(); return; }
    a.onAuthStateChanged(function(u){
      isTeacherUser(u,function(ok){
        TC_USER=ok?u:null; isTc=ok; tbBgBtn();
        if(!S&&typeof chipUpdate==="function") chipUpdate();
        if(ok) TC_NOT_TEACHER=""; else if(u) TC_NOT_TEACHER=u.email||"?";
        try{ if(ok) localStorage.setItem(TCG,"1"); else localStorage.removeItem(TCG); }catch(e){}
        TC_AUTH_STATE="ready";
        if(u&&!ok) a.signOut();          /* boshqa hisob — darhol chiqarib yuboramiz */
        tcAuthRedraw();
      });
    });
  });
}
function tcAuthRedraw(){
  var box=document.getElementById("rtTc");
  if(box){ box.dataset.on=""; renderTc(); }
  var mb=document.getElementById("rtMaintTc"); if(mb&&!isTc) renderTcGoogle(mb);    /* «texnik ishlar» ekranidagi o'qituvchi kirishi */
  maintApply();
}
/* shu qurilmada o'qituvchi avval kirgan bo'lsa, sahifa ochilganda holatini tiklaymiz */
function tcRestore(){ try{ if(fbOn()&&localStorage.getItem(TCG)==="1") tcAuthStart(); }catch(e){} }
function bases(){
  var f=CFG.firebase||{}, out=[];
  if(f.url) out.push(f.url.replace(/\/+$/,""));
  if(f.db){
    (f.regions||["asia-southeast1","europe-west1","us-central1","europe-west4","asia-east1"]).forEach(function(r){
      if(r) out.push("https://"+f.db+"."+r+".firebasedatabase.app");
    });
    out.push("https://"+f.db+".firebaseio.com");
  }
  return out;
}
function probe(b,cb){
  var done=false, t=setTimeout(function(){ if(!done){done=true;cb(0);} },5000);
  fetch(b+"/students.json?shallow=true",{method:"GET"})
    .then(function(r){ if(!done){done=true;clearTimeout(t);cb(r.status);} })
    .catch(function(){ if(!done){done=true;clearTimeout(t);cb(0);} });
}
function cloudInit(done){
  var f=CFG.firebase;
  if(!f||(!f.db&&!f.url)||typeof fetch!=="function"){ done(false); return; }
  var saved=null; try{ saved=localStorage.getItem("terdu_base"); }catch(e){}
  var list=bases();
  if(saved && list.indexOf(saved)<0) list.unshift(saved);
  else if(saved){ list.splice(list.indexOf(saved),1); list.unshift(saved); }
  var i=0;
  (function next(){
    if(i>=list.length){ cloudErr=cloudErr||"topilmadi"; done(false); return; }
    var b=list[i++];
    probe(b,function(st){
      if(st===200){ BASE=b; cloudOn=true; try{localStorage.setItem("terdu_base",b);}catch(e){} done(true); }
      else if(st===401||st===403){ BASE=b; cloudErr="qoida"; done(false); }
      else next();
    });
  })();
}
/* 📅 kunlik reyting: dd — bugungi sana (Toshkent), d0 — shu kun boshidagi umumiy ball. Kunlik ball = total − d0.
   Kun boshi — bazadagi kechagi oxirgi ball (boshqa qurilmada bugun allaqachon yozilgan bo'lsa — o'sha kun boshi). */
function dayMark(){
  var today=khDay(Date.now()), tot=+P.total||0;
  if(P.dd!==today){
    P.dd=today;
    P.d0=(P.cDd===today&&P.cD0!=null)?+P.cD0:Math.max(+P.cT||0,+P.ct||0);
  }
  P.d0=Math.min(+P.d0||0,tot);
  return {dd:P.dd,d0:Math.round(P.d0*10)/10};
}
function rec(){
  /* guruh bu yerda yo'q: uni o'qituvchi o'zgartiradi, talabaning eski nusxasi ustidan yozib yubormasin */
  /* PIN izi va email bu yerda yo'q: ular faqat ro'yxatdan o'tishda (yoki alohida) yoziladi */
  var dm=dayMark();
  return {id:S.id,name:S.name,surname:S.surname,
          total:P.total||0,topics:topicSummary(),at:S.at||Date.now(),updated:Date.now(),
          dd:dm.dd,d0:dm.d0,
          authVersion:S.authVersion||1,pwSalt:S.pwSalt||""};
}
function cloudSave(withGroup){   /* status maydoniga tegmaydi — uni faqat o'qituvchi o'zgartiradi */
  if(!cloudOn||!BASE||!S||DEAD) return;   /* o'chirilgan hisob qayta tiklanmasin */
  if(staleTab()){ acctSwitched(); return; }
  var r=rec(); if(withGroup) r.group=S.group;   /* guruh faqat talaba o'zi profilini tahrirlaganda yuboriladi */
  /* 🔑 parol turi va tuzi (authVersion, pwSalt) bu yerda yuborilmaydi: ularni faqat ro'yxatdan o'tish va server
     (parol almashtirish/tiklash) yozadi. Aks holda eski nusxa ochiq qolgan sahifa yangi parolni eskisiga qaytarib,
     talaba hisobiga kira olmay qolardi. */
  delete r.authVersion; delete r.pwSalt;
  P.ct=r.total;                                  /* shu qurilma bazaga yozgan oxirgi ball (kunlik reyting kun boshi uchun) */
  var pp=progPaths(); for(var k in pp) r[k]=pp[k];
  try{
    fetch(BASE+"/students/"+S.id+".json",{method:"PATCH",headers:{"Content-Type":"application/json"},
      body:JSON.stringify(r)}).then(function(x){ if(x.status===401||x.status===403) ownLost(); }).catch(function(){});
  }catch(e){}
}
/* yozish rad etildi: brauzerni qayta tasdiqlaymiz; bo'lmasa (PIN o'zgargan) — qayta kirish so'raladi */
var olAt=0;
function ownLost(){
  if(!S||DEAD||Date.now()-olAt<60000) return; olAt=Date.now();
  claimOwn(S.id,S.pk,function(ok){
    if(ok){ cloudSave(); return; }
    if(document.getElementById("rtRelog")) return;
    var g=el('<div class="rt-gate" id="rtRelog"><div class="rt-box" style="text-align:center">'+
      '<div style="font-size:44px">🔐</div>'+
      '<h2 style="margin:6px 0 4px">'+T("Hisobingizga qayta kiring","Please log in again")+'</h2>'+
      '<p class="rt-note">'+T("Xavfsizlik uchun bu brauzerni qayta tasdiqlash kerak (masalan, parol o\'zgartirilgan). Ism, familiya va parol bilan kiring — ballaringiz saqlanib qolgan.",
        "For security this browser must be confirmed again (for example, the password was changed). Log in with your name, surname and PIN — your points are kept.")+'</p>'+
      '<button class="btn accent" id="rtRelogGo" style="justify-content:center;margin-top:10px">🔑 '+T("Qayta kirish","Log in again")+'</button>'+
      '</div></div>');
    document.body.appendChild(g);
    document.getElementById("rtRelogGo").onclick=function(){
      DEAD=true; try{ localStorage.removeItem(LS.stu); localStorage.removeItem(LS.prog); }catch(e){} location.reload(); };
  });
}
/* email ochiq ro'yxatda emas, yopiq "priv" bo'limida saqlanadi (eski qoidalarda — avvalgidek) */
function cloudSetEmail(){
  if(!cloudOn||!BASE||!S) return;
  var v=JSON.stringify(S.email||""), H={"Content-Type":"application/json"};
  fetch(BASE+"/priv/"+S.id+"/email.json",{method:"PUT",headers:H,body:v}).then(function(r){
    if(!r.ok) return fetch(BASE+"/students/"+S.id+"/email.json",{method:"PUT",headers:H,body:v});
  }).catch(function(){});
}
function cloudCreate(cb){
  cb=cb||function(){};
  if(!cloudOn||!BASE||!S){ cb(false); return; }
  FSYNC=true;
  var me=S;
  function put(sec){
    if(S!==me){ cb(false); return; }
    var r=rec(); r.status="pending"; r.group=independent(S)?"":S.group; r.learnerType=learnerType(S);
    if(!sec){ r.pk=S.pk||""; r.email=S.email||""; }
    fetch(BASE+"/students/"+S.id+".json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(r)})
      .then(function(x){ if(x.ok&&sec&&S===me&&S.email) cloudSetEmail(); cb(x.ok); }).catch(function(){ cb(false); });
  }
  saToken(true,function(t){
    if(!t){ if(me.authVersion===2) cb(false); else put(false); return; }
    var b={}; b["keys/"+S.id]=S.pk; b["owners/"+S.id+"/"+SA.uid]=S.pk;
    tmo(window.fetch(BASE+"/.json?auth="+encodeURIComponent(t),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}),9000)
      .then(function(x){ SEC=x.ok; if(!x.ok&&me.authVersion===2) cb(false); else put(x.ok); },function(){ if(me.authVersion===2) cb(false); else put(false); });
  });
}
/* o'qituvchi talabani o'chirganda: yopiq kalit, egalar va email ham o'chiriladi */
function cloudDropPriv(id){
  if(!cloudOn||!BASE) return;
  var b={}; b["owners/"+id]=null; b["keys/"+id]=null; b["priv/"+id]=null;
  fetch(BASE+"/.json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).catch(function(){});
}
function cloudDrop(id){
  if(!cloudOn||!BASE) return;
  try{ fetch(BASE+"/students/"+id+".json",{method:"DELETE"}).catch(function(){}); }catch(e){}
}
function cloudList(cb,kh){
  if(!cloudOn||!BASE){ cb(null); return; }
  if(kh){ khTotals(function(){ cloudList(cb,false); }); return; }     /* reyting: jonli test sovrinlari bilan */
  fetch(BASE+"/students.json").then(function(r){ return r.ok?r.json():null; })
    .then(function(v){
      if(!v){ cb(null); return; }
      var a=[]; for(var k in v){ var x=v[k];
        if(x&&x.name&&x.status&&(independent(x)||(x.at||0)>=RESET)) a.push(normRec(x)); }
      if(!isTc){ cb(a); return; }
      /* o'qituvchi: yopiq bo'limdagi emaillarni qo'shamiz */
      fetch(BASE+"/priv.json").then(function(r){ return r.ok?r.json():null; }).then(function(pv){
        if(pv) a.forEach(function(x){ var q=pv[x.id]; if(q&&q.email) x.email=q.email; });
        cb(a);
      }).catch(function(){ cb(a); });
    }).catch(function(){ cb(null); });
}
function cloudStatus(){
  if(cloudOn) return {ok:true,txt:T("ulangan","connected")+": "+BASE};
  if(cloudErr==="qoida") return {ok:false,txt:T("baza topildi, lekin qoidalar yopiq — Rules bo'limida ruxsat bering",
    "the database was found but the rules deny access — allow it in Rules")};
  if(CFG.firebase) return {ok:false,txt:T("bazaga ulanib bo'lmadi","could not connect to the database")};
  return {ok:false,txt:T("baza ulanmagan","no database configured")};
}
function cloudStatusOf(id,cb){
  if(!cloudOn||!BASE){ cb(null); return; }
  fetch(BASE+"/students/"+id+"/status.json").then(function(r){return r.ok?r.json():null;})
    .then(function(v){ cb(v); }).catch(function(){ cb(null); });
}
function cloudSetStatus(id,st,cb){
  if(!cloudOn||!BASE){ cb&&cb(false); return; }
  fetch(BASE+"/students/"+id+"/status.json",{method:"PUT",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(st)}).then(function(r){ cb&&cb(r.ok); }).catch(function(){ cb&&cb(false); });
}
/* ---------- hisobni tozalash va tekshirish ---------- */
function wipeLocal(msg){
  try{ localStorage.removeItem(LS.stu); localStorage.removeItem(LS.prog); }catch(e){}
  try{ localStorage.removeItem("terdu_tc"); sessionStorage.removeItem("terdu_tc"); }catch(e){}
  try{ sessionStorage.setItem("terdu_wiped",msg||"1"); }catch(e){}
  location.reload();
}
/* cb(true)=bazada bor, cb(false)=aniq o'chirilgan, cb(null)=bilib bo'lmadi (tarmoq) */
function cloudHas(id,cb){
  if(!cloudOn||!BASE){ cb(null); return; }
  fetch(BASE+"/students/"+id+".json").then(function(r){
    if(!r.ok){ cb(null); return; }
    /* haqiqiy yozuvda doim status bo'ladi (cloudCreate qo'yadi).
       Statussiz yozuv — yopilayotgan sahifa PATCH bilan tiklab qo'ygani, uni yo'q deb hisoblaymiz. */
    return r.json().then(function(v){
      if(v&&v.group&&S&&S.id===id&&v.group!==S.group){ S.group=v.group; lset(LS.stu,S); }   /* o'qituvchi o'zgartirgan guruh */
      if(v&&S&&S.id===id){ S.learnerType=learnerType(v); S.status=v.status||"pending"; if(independent(S)) S.group=""; lset(LS.stu,S); mergeCloud(v); lsetP(); }   /* boshqa brauzerlardagi natijalar bilan birlashtirish */
      cb(v&&v.name&&v.status?true:false);
    });
  }).catch(function(){ cb(null); });
}
/* o'qituvchi "hammasini o'chirish" bosganda qo'yiladigan belgi */
function resetAt(cb){
  if(!cloudOn||!BASE){ cb(0); return; }
  fetch(BASE+"/meta/reset.json").then(function(r){ return r.ok?r.json():null; })
   .then(function(v){ cb(+v||0); }).catch(function(){ cb(0); });
}
function approved(){ return !cloudOn || (S&&accountReady(S.status)); }
/* 🔐 Firebase qoidalari — yagona manba: studyquest/database.rules.json (inject.py shu yerga qo'yadi). Hech bir bo'limga
   hisobsiz yozib bo'lmaydi; talabalar ro'yxati, chat va media faqat o'qituvchiga ochiq; arena — platforma kaliti bilan. */
function rulesSecureTxt(){ return JSON.stringify({"rules":{"students":{".read":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true","$sid":{".write":"auth != null && root.child('owners').child($sid).child(auth.uid).exists() && (!data.exists() || (!newData.exists() && data.child('status').val() === 'pending'))",".validate":"$sid.length <= 64 && newData.child('name').isString() && newData.child('name').val().length >= 1 && newData.child('name').val().length <= 80 && newData.child('surname').isString() && newData.child('surname').val().length <= 80 && (!newData.child('group').exists() || (newData.child('group').isString() && newData.child('group').val().length <= 60)) && (!newData.child('learnerType').exists() || (newData.child('learnerType').isString() && newData.child('learnerType').val().length <= 30)) && (!newData.child('pwSalt').exists() || (newData.child('pwSalt').isString() && newData.child('pwSalt').val().length <= 128))","status":{".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".validate":"(auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true) || (newData.val() === 'pending' && !data.exists())"},"media":{".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".validate":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"manual":{".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".validate":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"pk":{".validate":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"email":{".validate":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"prog":{"$t":{"qx":{".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".validate":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"fx":{".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".validate":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"$f":{".write":"auth != null && root.child('owners').child($sid).child(auth.uid).exists() && root.child('students').child($sid).child('status').exists()"}}},"$other":{".write":"auth != null && root.child('owners').child($sid).child(auth.uid).exists() && root.child('students').child($sid).child('status').exists()"}}},"owners":{".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true","$sid":{"$uid":{".write":"auth != null && auth.uid === $uid && newData.isString() && newData.val().length <= 200 && (newData.val() === root.child('keys').child($sid).val() || (!root.child('keys').child($sid).exists() && ((!root.child('students').child($sid).exists() && newData.val() === newData.parent().parent().parent().child('keys').child($sid).val()) || (root.child('students').child($sid).child('pk').exists() && newData.val() === root.child('students').child($sid).child('pk').val()))))"}}},"keys":{".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true","$sid":{".write":"auth != null && !data.exists() && !root.child('students').child($sid).exists() && newData.isString() && newData.val().length <= 200 && newData.val() === newData.parent().parent().child('owners').child($sid).child(auth.uid).val()"}},"priv":{".read":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true","$sid":{".read":"auth != null && root.child('owners').child($sid).child(auth.uid).exists()",".write":"auth != null && root.child('owners').child($sid).child(auth.uid).exists()","email":{".validate":"newData.isString() && newData.val().length <= 120"},"$other":{".validate":false}}},"meta":{".read":true,".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"kahoot":{"cfg":{".read":true,".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"idx":{".read":true,".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"res":{".read":true,".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"bank":{".read":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"clock":{"$uid":{".write":"auth != null && auth.uid === $uid && newData.val() === now"}},"games":{".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true","$d":{".read":"data.child('meta').child('end').val() <= now","meta":{".read":true},"q":{"$i":{".read":"data.child('at').val() <= now"}},"k":{"$i":{".read":"data.child('cl').val() + 1500 <= now"}},"p":{".read":true,"$sid":{".write":"auth != null && root.child('owners').child($sid).child(auth.uid).exists() && root.child('students').child($sid).child('status').val() === 'ok' && !data.exists() && newData.exists() && now >= root.child('kahoot').child('games').child($d).child('meta').child('open').val() && now < root.child('kahoot').child('games').child($d).child('meta').child('start').val()",".validate":"newData.hasChildren(['n','at']) && newData.child('at').val() === now && newData.child('n').isString() && newData.child('n').val().length <= 60","n":{".validate":true},"g":{".validate":"newData.isString() && newData.val().length <= 30"},"at":{".validate":true},"$x":{".validate":false}}},"a":{"$i":{".read":"root.child('kahoot').child('games').child($d).child('k').child($i).child('cl').val() + 1500 <= now","$sid":{".write":"auth != null && root.child('owners').child($sid).child(auth.uid).exists() && root.child('kahoot').child('games').child($d).child('p').child($sid).exists() && !data.exists() && newData.exists() && root.child('kahoot').child('games').child($d).child('q').child($i).child('at').val() <= now && now <= root.child('kahoot').child('games').child($d).child('k').child($i).child('cl').val()",".validate":"newData.hasChildren(['c','t']) && newData.child('t').val() === now && newData.child('c').isNumber() && newData.child('c').val() >= 0 && newData.child('c').val() <= 3","c":{".validate":true},"t":{".validate":true},"$x":{".validate":false}}}}}}},"chat":{".read":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"media":{".read":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true",".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true"},"arena":{".read":"(auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true) || (auth != null && auth.token.sq != null)",".write":"auth != null && auth.token.email === 'SIZNING_GMAIL@gmail.com' && auth.token.email_verified === true","$sec":{"$id":{".write":"auth != null && auth.token.sq != null && $sec.matches(/^(on|inv|binv|einv|rooms|public|yz|yzr|yzrec|biz|bizidx|edu|eduidx|meta)$/) && $id.length <= 64"}}}}},null,2); }
function tcTest(){
  var out=document.getElementById("rtTcDiag"); if(!out) return;
  if(!cloudOn||!BASE){ out.innerHTML='<p class="rt-note">🟠 '+T("Baza ulanmagan.","No database connected.")+'</p>'; return; }
  out.innerHTML='<p class="rt-note">'+T("Tekshirilmoqda…","Testing…")+'</p>';
  var nodes=["students","chat","media","meta"], res=[], i=0;
  (function next(){
    if(i>=nodes.length){
      var bad=res.filter(function(x){ return !x.ok; });
      out.innerHTML='<div class="rt-diag">'+
        res.map(function(x){ return '<div>'+(x.ok?"✅ ":"❌ ")+'<i>'+x.n+'</i>'+(x.ok?"":" — "+esc(x.e))+'</div>'; }).join("")+
        (bad.length?'<p class="rt-note" style="margin-top:8px">'+T("Yechim: Firebase → Realtime Database → Rules ga faqat shuni qo'ying va Publish qiling:",
          "Fix: put only this into Firebase → Realtime Database → Rules and publish:")+
          '<br><code style="display:block;margin-top:6px;font-size:11px;word-break:break-all;background:var(--chip);padding:8px;border-radius:9px">'+
          esc(rulesSecureTxt())+'</code></p>'
         :'<p class="rt-note" style="margin-top:8px">✅ '+T("Hammasi joyida — rasm va video yuborish ishlaydi.",
           "Everything is fine — sending images and videos works.")+'</p>')+'</div>';
      return;
    }
    var n=nodes[i++];
    fetch(BASE+"/"+n+"/_test.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(Date.now())})
    .then(function(r){
      if(r.ok){ res.push({n:n,ok:true}); fetch(BASE+"/"+n+"/_test.json",{method:"DELETE"}).catch(function(){}); next(); return; }
      return r.text().then(function(t){
        res.push({n:n,ok:false,e:(r.status===401||r.status===403)?T("qoidalarda ruxsat yo'q","denied by rules"):(r.status+" "+String(t).slice(0,40))});
        next();
      });
    }).catch(function(){ res.push({n:n,ok:false,e:T("tarmoq xatosi","network error")}); next(); });
  })();
}
/* PIN izlari va emaillarni ochiq ro'yxatdan yopiq bo'limlarga ko'chirish (yangi qoidalar joylangandan keyin bir marta) */
/* 📋 Firebase qoidalari — o'qituvchining Gmail manzili bilan tayyor: nusxa olib, Firebase → Realtime Database → Rules ga
   qo'yiladi */
function tcRulesShow(){
  var out=document.getElementById("rtTcDiag"); if(!out) return;
  var em=TC_USER&&TC_USER.email?String(TC_USER.email):"", txt=rulesSecureTxt();
  if(em) txt=txt.split("SIZNING_GMAIL@gmail.com").join(em);
  out.innerHTML='<div class="rt-diag rt-rules"><b>📋 '+T("Firebase qoidalari (xavfsiz rejim)","Firebase rules (secure mode)")+'</b>'+
    '<ol class="rt-note"><li>'+T("«Nusxa olish» ni bosing.","Press «Copy».")+'</li>'+
    '<li>'+T("console.firebase.google.com → loyihangiz → <b>Realtime Database → Rules</b>.","console.firebase.google.com → your project → <b>Realtime Database → Rules</b>.")+'</li>'+
    '<li>'+T("Eski matnni to'liq o'chirib, nusxani qo'ying va <b>Publish</b> ni bosing.","Replace the whole old text with the copy and press <b>Publish</b>.")+'</li></ol>'+
    (em?'':'<p class="rt-note" style="color:var(--red)">⚠️ '+T("Matndagi SIZNING_GMAIL@gmail.com o'rniga o'z Gmail manzilingizni yozing.","Replace SIZNING_GMAIL@gmail.com with your Gmail address.")+'</p>')+
    '<p class="rt-note">🔐 '+T("Bu qoidalar bilan hech bir bo'limga hisobsiz yozib bo'lmaydi. Talabalar ro'yxati, chat va rasmlar faqat o'qituvchiga ochiq, o'yinlar bo'limi esa faqat platforma kaliti bilan ishlaydi.",
      "With these rules no section accepts writes without an account. The student list, chat and images are open only to the teacher; the games section works only with a platform key.")+'</p>'+
    '<button type="button" class="btn accent sm" id="rtRulesCp">📋 '+T("Nusxa olish","Copy")+'</button>'+
    '<textarea id="rtRulesTx" readonly spellcheck="false" style="width:100%;height:220px;margin-top:8px;font:11px/1.4 ui-monospace,Consolas,monospace;border:1px solid var(--line);border-radius:10px;padding:8px;background:var(--chip);color:var(--ink)">'+esc(txt)+'</textarea></div>';
  document.getElementById("rtRulesCp").onclick=function(){
    var ta=document.getElementById("rtRulesTx"), b=this;
    var ok=function(){ b.textContent="✅ "+T("Nusxa olindi","Copied"); };
    if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(ta.value).then(ok,function(){ ta.select(); try{ document.execCommand("copy"); ok(); }catch(e){} });
    else { ta.select(); try{ document.execCommand("copy"); ok(); }catch(e){} }
  };
  out.scrollIntoView({behavior:"smooth",block:"center"});
}
function tcSecure(){
  var out=document.getElementById("rtTcDiag"); if(!out||!cloudOn||!BASE) return;
  if(!confirm(T("PIN izlari va emaillar yopiq bo'limga ko'chirilsinmi?\nAvval Firebase'da Anonymous kirishni yoqib, yangi qoidalarni joylagan bo'lishingiz kerak.",
    "Move PIN hashes and emails to the private section?\nYou must first enable Anonymous sign-in and publish the new rules in Firebase."))) return;
  out.innerHTML='<p class="rt-note">'+T("Ko\'chirilmoqda…","Moving…")+'</p>';
  fetch(BASE+"/students.json").then(function(r){ return r.ok?r.json():null; }).then(function(v){
    if(!v) throw 0;
    var b={owners:null}, n=0, nopk=[];
    for(var id in v){ var x=v[id]; if(!x||typeof x!=="object") continue;
      if(x.pk){ b["keys/"+id]=x.pk; b["students/"+id+"/pk"]=null; n++; }
      else if(x.name&&x.status) nopk.push(x.surname+" "+x.name);
      if(x.email){ b["priv/"+id+"/email"]=x.email; b["students/"+id+"/email"]=null; } }
    return fetch(BASE+"/.json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)})
      .then(function(r){
        if(!r.ok){ out.innerHTML='<p class="rt-note">❌ '+T("Bo\'lmadi — yangi qoidalar joylanmagan bo\'lishi mumkin. Quyidagilarni Firebase → Realtime Database → Rules ga qo\'ying (gmailingizni yozib) va Publish qiling:",
            "Failed — the new rules may not be published yet. Put this into Firebase → Realtime Database → Rules (with your Gmail) and publish:")+
            '<code style="display:block;margin-top:6px;font-size:11px;white-space:pre-wrap;word-break:break-all;background:var(--chip);padding:8px;border-radius:9px">'+esc(rulesSecureTxt())+'</code></p>'; return; }
        out.innerHTML='<p class="rt-note">✅ '+T("Tayyor: ","Done: ")+n+T(" ta talabaning PIN izi va emaillari yopiq bo\'limga ko\'chirildi."," students' PIN hashes and emails were moved to the private section.")+
          (nopk.length?'<br>⚠️ '+T("PIN izi yo\'q talabalar (ularga 🔑 bilan yangi PIN qo\'ying): ","Students without a PIN hash (give them a new PIN with 🔑): ")+esc(nopk.join(", ")):"")+'</p>';
        tcLoad();
      });
  }).catch(function(){ out.innerHTML='<p class="rt-note">❌ '+T("Tarmoq xatosi","Network error")+'</p>'; });
}
function cloudSetMedia(id,v,cb){
  if(!cloudOn||!BASE){ cb&&cb(false); return; }
  fetch(BASE+"/students/"+id+"/media.json",{method:"PUT",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(!!v)}).then(function(r){ cb&&cb(r.ok); }).catch(function(){ cb&&cb(false); });
}
/* o'qituvchi qo'lda qo'ygan baho (masalan darsdagi topshiriq uchun) — talabaning o'z sinxronlanishiga bog'liq emas */
/* 🔓 olgan talabalar: eski sahifa qx/fx ni ham yuborgani uchun ularning saqlashi rad etilgan va ballari
   🔓 bosilgan paytda qotib qolgan bo'lishi mumkin. Belgi: 🔓 dan keyin yozuv bir marta ham yangilanmagan */
function stuckList(list){
  return (list||[]).map(function(x){
    var pr=x.prog||{}, up=+x.updated||0, w=[];
    for(var t in pr){ var fx=+((pr[t]||{}).fx)||0; if(fx&&up<fx-3*86400000) w.push(t.replace(/^m/,"M")); }
    return w.length?{x:x,t:w}:null;
  }).filter(Boolean);
}
function stuckBox(list){
  var s=stuckList(list); if(!s.length) return "";
  return '<div class="card" style="--c:var(--orange,#f59e0b);margin:16px 0">'+
    '<h3 style="margin:0 0 6px">⚠️ '+T("Ballari bazaga yetib bormagan bo'lishi mumkin","Points may not have reached the database")+
      ' <span class="rt-badge">'+s.length+'</span></h3>'+
    '<p class="rt-note" style="margin:0 0 8px">'+T("Bu talabalarga 🔓 berilgan, lekin shundan keyin ularning yozuvi bazada bir marta ham yangilanmagan. Ular saytni o\'z telefoni yoki brauzerida qayta ochsin — telefondagi ballari shunda bazaga yoziladi va bu ro\'yxatdan chiqib ketadi.",
      "These students got 🔓 but their record has not been updated since. Ask them to reopen the site on their own phone or browser — their saved points will then be written to the database and they will leave this list.")+'</p>'+
    '<ol style="margin:0;padding-left:20px">'+s.map(function(o){
      return '<li><b>'+esc(o.x.surname+" "+o.x.name)+'</b>'+(o.x.group?' · '+esc(o.x.group):'')+
        ' · <span style="color:var(--muted)">'+T("Mavzu","Topic")+': '+esc(o.t.join(", "))+'</span></li>';
    }).join("")+'</ol></div>';
}
function cloudSetManual(id,topicId,val,cb){
  if(!cloudOn||!BASE){ cb&&cb(false); return; }
  fetch(BASE+"/students/"+id+"/manual/"+topicId+".json",{method:"PUT",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(val)}).then(function(r){ cb&&cb(r.ok); }).catch(function(){ cb&&cb(false); });
}


/* ---------- email, CV va o'qituvchi maxfiy kirishi ---------- */
function okMail(x){ return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(x||"").trim()); }
function kb(n){ return n>=1048576 ? (n/1048576).toFixed(1)+" MB" : Math.max(1,Math.round(n/1024))+" KB"; }

/* ---------- ballar ---------- */
/* talabaga hozir yopiq mavzu (masalan, adashib ochilib keyin yopilgan): bu brauzerdagi eski nusxasi bazaga yozilmaydi —
   o'qituvchi o'chirgan ballar boshqa sahifadan qaytib tushmasin. Bazadagi mavjud yozuvga tegilmaydi */
function topicShut(k){
  if(!S||isTc||!ACC) return false;
  var t=(CFG.topics||[]).filter(function(x){ return x.id===k; })[0];
  return !!(t&&!topicOpenFor(t,S));
}
function topicSummary(){
  var o={};
  if(independent(S)) return o;
  for(var t in P.topics){
    if(topicShut(t)) continue;
    var x=P.topics[t], m=markOf(t,x);
    o[t]={p:x.p||0,s:seenOf(x),t:Math.round(x.t||0),
          q:testsOf(x),b:(m.b||0),z:Math.round(m.z*100)};
  }
  return o;
}
/* --- dars bahosi: slayd + vaqt + test --- */
function metaOf(id){
  var a=(CFG.topics||[]).filter(function(x){ return x.id===id; })[0]||{};
  return {slides:a.slides||CFG.slides||18, quiz:a.quiz||CFG.quiz||15, task:Math.max(0,Math.min(50,+a.task||0))};
}
/* 🎨 o'qituvchi baholaydigan topshiriq (masalan, 8-mavzu logotipi): ball bazada students/<id>/task/<mavzu> da,
   faqat server (o'qituvchi) yozadi. Mavzuda task bo'lsa, test 50 o'rniga (50 − task) ball beradi. */
function taskOf(id,x){
  if(x&&x.tk!=null) return Math.max(0,+x.tk||0);
  return (P&&P.task&&x&&P.topics&&x===P.topics[id])?Math.max(0,+P.task[id]||0):0;
}
/* test o'rnidagi mashqlar ham hisoblanadi: krossvord so'zlari (xw) va masalalar (task) */
function testCount(x){
  var n=0, ac=(x&&x.acts)||{};
  for(var k in ac){ if(k.indexOf("test")===0||k.indexOf("task")===0||(k.indexOf("xw")===0&&k!=="xwAll")) n++; }
  return n;
}
/* ===== BALL QOIDALARI (har mavzu = 100 ball) =====
   20 ball — faol o'qish vaqti: 1 soat va undan ko'p = to'liq 20, kamroq bo'lsa ulushiga qarab
   30 ball — ko'rilgan slaydlar ulushi
   50 ball — to'g'ri javoblar ulushi
   Har bir slayd va savol faqat bir marta sanaladi — nechta brauzerdan kirilmasin (bazada bitta ro'yxat) */
var ACTIVE_SEC=3600;
/* ball muddati yo'q: taqdimot talabaga ochiq bo'lsa (LOCKED emas), ko'rilmagan slayd va ishlanmagan savol uchun
   ball istalgan vaqtda beriladi. f — mavzu birinchi ochilgan sana (faqat ma'lumot uchun saqlanadi) */
var FSYNC=false;
/* 🔓 testni hammaga qayta ochish: RT_CFG.reopen = {mavzu: {id, until}} (config.json). Shu id dan keyin boshlangan
   urinishlar alohida sanaladi (prog/<mavzu>/qg/<id>) — "until" gacha har kimga 2 ta yangi ball beriladigan urinish.
   Muddat o'tgach odatdagi hisob qaytadi. */
function rgLive(tid){ var g=(CFG.reopen||{})[tid]; return g&&g.id&&Date.now()<Date.parse(g.until)?g:null; }
function qUsed(){
  var x=P.topics[CFG.topic]||{}, u=Math.max(0,(x.qAtt||0)-(x.qx||0)), g=rgLive(CFG.topic);   /* qx — o'qituvchi 🔓 */
  return g?Math.min(u,+((x.qg||{})[g.id])||0):u;
}
/* taqdimotdagi izoh uchun: muddatning oxirgi kuni (Toshkent vaqti) */
function qGrant(){
  var g=rgLive(CFG.topic); if(!g) return null;
  var d=new Date(Date.parse(g.until)+5*3600000), m=d.getUTCMonth();
  return {id:g.id,until:g.until,uz:d.getUTCDate()+"-"+["yanvar","fevral","mart","aprel","may","iyun","iyul","avgust","sentabr","oktabr","noyabr","dekabr"][m],
    en:d.getUTCDate()+" "+["January","February","March","April","May","June","July","August","September","October","November","December"][m]};
}
function qBump(){
  if(independent(S)) return;
  if(RO) return;                        /* o'qish rejimida urinish sanalmaydi */
  var t=CFG.topic, x=P.topics[t]||(P.topics[t]={p:0,slides:{},acts:{}}), g=rgLive(t);
  x.qAtt=(x.qAtt||0)+1;
  if(g){ x.qg=x.qg||{}; x.qg[g.id]=(+x.qg[g.id]||0)+1; }
  save();
}
/* sF/qF — eski tizimdan qolgan (kalitlari noma'lum) slayd/test soni. nw — shundan keyin qo'shilgan yangi kalitlar:
   yangi javob eski son ichida "yo'qolib" ketmasligi uchun eski son ustiga qo'shiladi */
function nwCount(x,isSl){
  var n=0, w=(x&&x.nw)||{};
  for(var k in w){ if((k.indexOf("slide")===0)===isSl) n++; }
  return n;
}
function seenOf(x){ return Math.max(Object.keys((x&&x.slides)||{}).length,((x&&x.sF)||0)+nwCount(x,true)); }
function testsOf(x){ return Math.max(testCount(x),((x&&x.qF)||0)+nwCount(x,false)); }
function markOf(id,x){
  x=x||P.topics[id]||{};
  var M=metaOf(id);
  var seen=seenOf(x), qn=testsOf(x);
  var rd=Math.min(1,seen/Math.max(1,M.slides));                      /* o'qilgan slayd ulushi */
  var tm=Math.min(1,(x.t||0)/ACTIVE_SEC);                            /* faol vaqt ulushi (1 soat = 100%) */
  var ts=Math.min(1,qn/Math.max(1,M.quiz));                          /* to'g'ri javob ulushi */
  var tkp=M.task?Math.min(M.task,taskOf(id,x)):0;                  /* topshiriq bahosi (ball) */
  var z=0.30*rd+0.20*tm+((50-M.task)/100)*ts+tkp/100;
  var pc=Math.round(z*100);            /* baho ko'rsatilgan foizdan chiqadi */
  var b=0;
  if(seen||x.t||qn||tkp){
    b=(pc>=90)?5:((pc>=75)?4:((pc>=60)?3:((pc>=40)?2:1)));
  }
  return {z:z,b:b,rd:rd,tm:tm,ts:ts,seen:seen,sec:Math.round(x.t||0),
          q:qn,qn:M.quiz,sn:M.slides,tw:M.task,qw:50-M.task,tkp:tkp};
}
function fmtP(v){ return String(Math.round((v||0)*10)/10); }
/* o'qituvchining qo'lda qo'ygan bahosi umumiy ballga qo'shiladi: har bir birlik — MAN_PTS ball (5 = +10) */
var MAN_PTS=+CFG.manualPts||2;
function manPts(man){ var s=0; for(var k in (man||{})){ var v=+man[k]; if(v>0) s+=v*MAN_PTS; } return s; }
/* umumiy ball = mavzular ballari yig'indisi; qo'shib borilmaydi, har safar holatdan qayta hisoblanadi */
function recalc(){
  if(independent(S)){ P.total=0; return; }
  var sum=0;
  for(var j in (P.task||{})) if(!P.topics[j]&&metaOf(j).task) P.topics[j]={p:0,slides:{},acts:{}};
  for(var k in P.topics){ var x=P.topics[k]; x.tk=(P.task||{})[k]; x.p=Math.round(markOf(k,x).z*1000)/10; sum+=x.p; }
  P.total=Math.round((sum+manPts(P.man)+(+P.kh||0))*10)/10;     /* + jonli test sovrinlari */
}
/* bazadagi bitta mavzu yozuvidan (prog + eski qisqa yozuv) hisoblash uchun ob'ekt */
function topicFromCloud(c,s){
  c=c||{}; s=s||{};
  var y={slides:{},acts:{},nw:{},t:0,qAtt:+c.qa||0}, k, tm=c.tm||{}, sum=0, has=!!(c.sl||c.ac||c.tm);
  for(k in (c.sl||{})) y.slides[k]=1;
  for(k in (c.ac||{})) y.acts[k]=c.ac[k];
  for(k in (c.nw||{})) y.nw[k]=1;
  y.f=+c.f||0;
  for(k in tm) sum+=(+tm[k]||0);
  /* umumiy s/q faqat yangi tizimga hali o'tmagan (prog yo'q) yozuvlar uchun eski son hisoblanadi */
  y.sF=Math.max(+c.sF||0,has?0:(+s.s||0)); y.qF=Math.max(+c.qF||0,has?0:(+s.q||0));
  y.t=Math.max(sum,+s.t||0);
  return y;
}
/* o'qituvchi va reyting uchun: ball bazadagi birlashgan ro'yxatdan hisoblanadi */
function normRec(x){
  var ids={}, k, pr=x.prog||{}, sm=x.topics||{}, tk=x.task||{}, tops={}, tot=0;
  for(k in pr) ids[k]=1; for(k in sm) ids[k]=1; for(k in tk) ids[k]=1;
  for(k in ids){
    var y=topicFromCloud(pr[k],sm[k]); y.tk=tk[k];
    var m=markOf(k,y), pts=Math.round(m.z*1000)/10;
    tops[k]={p:pts,s:m.seen,t:Math.round(y.t),q:m.q,b:m.b,z:Math.round(m.z*100)}; tot+=pts;
  }
  x.topics=tops; x.autoTotal=Math.round(tot*10)/10;
  x.manPts=manPts(x.manual); x.khPts=+KH_P[x.id]||0;
  x.total=Math.round((tot+x.manPts+x.khPts)*10)/10;
  return x;
}
/* sahifa ochilganda: bazadagi (boshqa brauzerlardagi) natijalarni shu brauzerdagisi bilan birlashtirish */
function mergeCloud(v){
  if(!v) return;
  if(independent(S)){
    P.reading=P.reading||{};
    for(var id in (v.reading||{})){
      var incoming=v.reading[id]||{},local=P.reading[id]||(P.reading[id]={sl:{}});
      local.sl=local.sl||{};
      for(var slide in (incoming.sl||{})) local.sl[slide]=1;
      if((+incoming.at||0)>(+local.at||0)){ local.at=incoming.at; local.last=incoming.last; }
    }
    FSYNC=true; recalc(); return;
  }
  P.man=v.manual||{};                    /* o'qituvchi qo'ygan baholar — faqat bazadan olinadi */
  P.task=v.task||{};                     /* 🎨 o'qituvchi baholagan topshiriqlar (8-mavzu logotipi) — faqat bazadan */
  P.cT=+v.total||0; P.cDd=v.dd||""; P.cD0=v.d0;   /* kunlik reyting: bazadagi oxirgi umumiy ball va kun boshi */
  var pr=v.prog||{}, sm=v.topics||{}, ids={}, k, x;
  for(k in pr) ids[k]=1; for(k in sm) ids[k]=1;
  for(k in ids){
    var c=pr[k]||{}, s=sm[k]||{};
    var L=P.topics[k]||(P.topics[k]={p:0,slides:{},acts:{},t:0,tOwn:0});
    /* o'qituvchi bu mavzuni tozalagan (rs — vaqti): bu brauzerdagi eski nusxa tashlanadi, bazadagisi olinadi */
    if(+c.rs>(+L.rs||0)) L=P.topics[k]={p:0,slides:{},acts:{},nw:{},t:0,tOwn:0,rs:+c.rs};
    if(!L.slides) L.slides={}; if(!L.acts) L.acts={}; if(!L.nw) L.nw={};
    var has=!!(c.sl||c.ac||c.tm);
    for(x in (c.nw||{})) L.nw[x]=1;
    for(x in (c.sl||{})) L.slides[x]=1;
    for(x in (c.ac||{})) if(!(x in L.acts)) L.acts[x]=c.ac[x];
    var tm=c.tm||{}, other=0;
    for(x in tm) if(x!==DEV) other+=(+tm[x]||0);
    L.tOwn=Math.max(L.tOwn||0,+tm[DEV]||0);
    /* eski tizimdagi vaqt: bir marta "legacy" ulushi sifatida saqlanadi, keyin yangi vaqt ustiga qo'shiladi */
    if(!("legacy" in tm)&&(+s.t||0)>L.tOwn+other){ L.tLeg=(+s.t)-(L.tOwn+other); other+=L.tLeg; }
    L.tOther=other; L.t=L.tOwn+other;
    L.qAtt=Math.max(L.qAtt||0,+c.qa||0);
    for(x in (c.qg||{})){ L.qg=L.qg||{}; L.qg[x]=Math.max(+L.qg[x]||0,+c.qg[x]||0); }
    if(+c.f) L.f=L.f?Math.min(L.f,+c.f):+c.f;
    L.qx=Math.max(L.qx||0,+c.qx||0); L.fx=Math.max(L.fx||0,+c.fx||0);   /* o'qituvchi bergan qo'shimcha urinish / muddat */     /* birinchi kirish — eng erta sana */
    L.sF=Math.max(L.sF||0,+c.sF||0,has?0:(+s.s||0));
    L.qF=Math.max(L.qF||0,+c.qF||0,has?0:(+s.q||0));
  }
  FSYNC=true;
  recalc();
  try{ window.dispatchEvent(new Event("rt:sync")); }catch(e){}   /* taqdimot (masalan test urinishlari) yangilansin */
}
/* bazaga yozish uchun: faqat o'z kalitlarimiz (boshqa brauzer yozganlari o'chmaydi) */
function progPaths(){
  var o={}, k, x, b, n;
  if(independent(S)){
    for(k in (P.reading||{})){
      x=P.reading[k]; b="reading/"+k+"/";
      for(n in (x.sl||{})) o[b+"sl/"+n]=1;
      o[b+"last"]=+x.last||0; o[b+"at"]=+x.at||0;
    }
    return o;
  }
  for(k in P.topics){ x=P.topics[k]; b="prog/"+k+"/";
    if(topicShut(k)) continue;
    for(n in (x.slides||{})) o[b+"sl/"+n]=1;
    for(n in (x.acts||{})) o[b+"ac/"+n]=x.acts[n];
    for(n in (x.nw||{})) o[b+"nw/"+n]=1;
    o[b+"tm/"+DEV]=Math.round(x.tOwn||0);
    if(x.tLeg) o[b+"tm/legacy"]=Math.round(x.tLeg);
    if(x.qAtt) o[b+"qa"]=x.qAtt;
    for(n in (x.qg||{})) o[b+"qg/"+n]=x.qg[n];
    if(x.f&&FSYNC) o[b+"f"]=x.f;
    /* qx/fx (o'qituvchi 🔓) bu yerda YUBORILMAYDI: ularga faqat o'qituvchi yoza oladi. Ular qo'shilsa,
       qoidalar butun PATCH ni rad etadi va 🔓 olgan talabaning ballari bazaga umuman yetib bormaydi */
    if(x.sF) o[b+"sF"]=x.sF; if(x.qF) o[b+"qF"]=x.qF;
  }
  return o;
}
/* talabaning barcha mavzulardagi o'rtacha bahosi (bulutdagi qisqa yozuvdan) */
function avgMark(x){
  /* faqat ma'ruza (taqdimot) baholari; qo'lda qo'yilgan amaliy dars bahosi o'rtachaga kirmaydi — u faqat ballga qo'shiladi */
  var ts=(x&&x.topics)||{}, sum=0, n=0;
  for(var k in ts){ var b=ts[k]&&ts[k].b; if(b>0){ sum+=b; n++; } }
  return n?{a:sum/n,n:n}:{a:0,n:0};
}
function mkTag(b){ return b>0?'<span class="rt-mk b'+Math.round(b)+'">'+(b%1?b.toFixed(1):b)+'</span>':'<span class="rt-mk0">—</span>'; }
function markName(b){
  return [T("baholanmagan","not marked"),T("qoniqarsiz","poor"),T("qoniqarli","fair"),
          T("o'rta","average"),T("yaxshi","good"),T("a'lo","excellent")][b]||"";
}
function hms(sec){
  sec=Math.max(0,Math.round(sec));
  var m=Math.floor(sec/60), h=Math.floor(m/60);
  return h? (h+" soat "+(m%60)+" daq") : (m? (m+" daq "+(sec%60)+" son") : (sec+" son"));
}
function topicObj(){
  if(HOME||independent(S)) return {p:0,slides:{},acts:{},t:0,tOwn:0};      /* bosh sahifada mavzu yo'q — hech narsa saqlanmaydi */
  var t=CFG.topic||"m0";
  if(!P.topics[t]) P.topics[t]={p:0,slides:{},acts:{},t:0,tOwn:0};
  return P.topics[t];
}
function award(key,pts,label){
  if(!S||independent(S)||!approved()||LOCKED||RO||HOME) return;              /* RO — 📖 o'qish rejimi: ball berilmaydi */
  /* bulutdagi ma'lumot (birinchi kirish sanasi) birlashtirilmaguncha ball navbatda turadi */
  if(!started){ (window.RT_pending=window.RT_pending||[]).push([key,pts,label]); return; }
  var t=topicObj(), isSl=key.indexOf("slide")===0, bag=isSl?t.slides:t.acts;
  if(bag[key]) return;                  /* shu slayd/savol allaqachon hisoblangan — qaysi brauzerda bo'lmasin */
  var before=t.p||0;
  bag[key]=isSl?1:(pts||1);
  if(!t.nw) t.nw={}; t.nw[key]=1;
  save(); chipUpdate();
  var d=Math.round(((t.p||0)-before)*10)/10;
  if(d>0){
    /* 📑 slayd uchun ball — ekran o'rtasida katta animatsiya (pastki qatordagi «Bu slayd: +N» bilan bir xil son) */
    if(isSl){ var sn=metaOf(CFG.topic).slides; bigPts(Math.round(3000/Math.max(1,sn))/100,t.p||0,Object.keys(t.slides).length>=sn); }
    else toast("+"+d+" ball"+(label?" · "+label:""));
  }
}
/* ---------- o'qishga sarflangan vaqt ---------- */
var TMR=null, tmrAt=0, tmrSave=0, lastAct=Date.now();
function timeStart(){
  if(TMR||HOME) return;
  tmrAt=Date.now();
  ["pointerdown","keydown","wheel","touchstart","scroll","mousemove"].forEach(function(e){
    window.addEventListener(e,function(){ lastAct=Date.now(); },{passive:true,capture:true}); });
  TMR=setInterval(function(){
    if(!S||!approved()||LOCKED||RO) return;
    /* faol seans: sahifa ekranda va so'nggi 5 daqiqada biror harakat bo'lgan */
    if(document.hidden||Date.now()-lastAct>300000){ tmrAt=Date.now(); return; }
    var now=Date.now(), d=(now-tmrAt)/1000; tmrAt=now;
    if(d<=0||d>30) return;                 /* uzilishlarni hisobga olmaymiz */
    var t=topicObj();
    if((t.t||0)>=ACTIVE_SEC*3) return;     /* 3 soatdan keyin sanash to'xtaydi (ball 1 soatda to'ladi) */
    t.tOwn=(t.tOwn||0)+d; t.t=t.tOwn+(t.tOther||0);
    tmrSave+=d;
    if(tmrSave>=30){ tmrSave=0; recalc(); chipUpdate(); lsetP(); cloudSave(); }
  },5000);
  document.addEventListener("visibilitychange",function(){ tmrAt=Date.now(); });
  window.addEventListener("beforeunload",function(){ if(!S||DEAD) return; recalc(); lsetP(); cloudSave(); });   /* chiqilgan hisob qayta yozilmasin */
}
function slideSeen(n){
  if(independent(S)){
    if(!started||!approved()||LOCKED||HOME||!Number.isInteger(n)||n<0||n>=metaOf(CFG.topic).slides) return;
    if(!topicOpen(todoCur())) return;
    P.reading=P.reading||{};
    var r=P.reading[CFG.topic]||(P.reading[CFG.topic]={sl:{}});
    if(r.sl["slide"+n]&&r.last===n) return;
    r.sl["slide"+n]=1; r.last=n; r.at=Date.now(); save(); chipUpdate(); return;
  }
  award("slide"+n,1,"slayd");
}

/* ---------- interfeys ---------- */
function el(html){ var d=document.createElement("div"); d.innerHTML=html.trim(); return d.firstChild; }
function esc(x){ return String(x==null?"":x).replace(/[<>&"]/g,function(c){return {"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;"}[c];}); }
/* 🎉 Katta ball animatsiyasi: «+1,36 ball» ekran o'rtasida paydo bo'lib, yuqoriga suzib yo'qoladi (bosishga xalaqit bermaydi). */
function bigPts(v,total,full){
  var f=function(x){ return String(Math.round(x*100)/100).replace(".",","); };
  var b=document.getElementById("rtBig");
  if(!b){ b=el('<div class="rt-big" id="rtBig" role="status" aria-live="polite"><div class="rt-big-in"><i aria-hidden="true">✨</i><b></b><span></span><small></small></div></div>'); document.body.appendChild(b); }
  b.querySelector("b").textContent="+"+f(v);
  b.querySelector("span").textContent=T("ball","points");
  b.querySelector("small").textContent=full
    ? "🎉 "+T("Barcha slaydlar ko'rildi — 30 ball to'liq!","All slides seen — the full 30 points!")
    : "📑 "+T("Slayd uchun","For the slide")+" · "+T("mavzu bali","topic score")+": "+f(total)+" / 100";
  b.classList.toggle("full",!!full);
  b.classList.remove("show"); void b.offsetWidth; b.classList.add("show");
  clearTimeout(b._h); b._h=setTimeout(function(){ b.classList.remove("show"); },full?2600:1900);
}
function toast(txt){
  var t=document.getElementById("rtToast");
  if(!t){ t=el('<div class="rt-toast" id="rtToast"></div>'); document.body.appendChild(t); }
  t.textContent=txt; t.classList.add("show");
  clearTimeout(t._h); t._h=setTimeout(function(){ t.classList.remove("show"); },1800);
}
function arenaShut(){
  var old=document.getElementById("rtShut"); if(old) old.remove();
  var o=el('<div id="rtShut" style="position:fixed;inset:0;z-index:200;background:rgba(8,15,29,.62);'+
    'display:grid;place-items:center;padding:18px;backdrop-filter:blur(3px)"></div>');
  o.innerHTML='<div style="background:var(--panel,#fff);color:var(--ink,#0d1b2a);border-radius:22px;max-width:420px;'+
    'padding:26px 22px;text-align:center;box-shadow:0 24px 60px -20px rgba(0,0,0,.55);font-family:inherit">'+
    '<div style="font-size:56px;line-height:1">📚</div>'+
    '<h2 style="margin:14px 0 8px;font-size:22px">'+T("O'yin emas — dars vaqti!","Lessons now, games later!")+'</h2>'+
    '<p style="margin:0;font-size:15px;line-height:1.6;opacity:.85">'+
      T("Arena vaqtincha yopiq. Avval mavzuni o'qing va testlarni ishlang — o'yin keyin bo'ladi.",
        "The arena is closed for now. Read the topic and finish the quizzes first — the games can wait.")+'</p>'+
    '<button id="rtShutOk" style="margin-top:18px;border:0;border-radius:14px;padding:12px 26px;font-size:14.5px;'+
      'font-weight:800;cursor:pointer;font-family:inherit;color:#fff;'+
      'background:linear-gradient(135deg,var(--green,#12a150),var(--teal,#0d9488))">'+T("Tushunarli","Got it")+'</button></div>';
  document.body.appendChild(o);
  function bye(){ o.remove(); }
  o.querySelector("#rtShutOk").onclick=bye;
  o.onclick=function(e){ if(e.target===o) bye(); };
}
/* topbar balandligini o'lchab beradi — yon tugmalar aynan uning ostida tursin */
function tbHeight(){
  var tb=document.querySelector(".topbar");
  var h=tb?Math.ceil(tb.getBoundingClientRect().height):64;
  document.documentElement.style.setProperty("--tbh",h+"px");
}
/* ---------- telefonda topbarni yig'ib-yozish ---------- */
var TBK="terdu_tb_collapsed";
function tbCollapsed(){ try{ return localStorage.getItem(TBK)==="1"; }catch(e){ return false; } }
function tbSetCollapsed(v){
  document.body.classList.toggle("tb-collapsed",v);
  try{ localStorage.setItem(TBK,v?"1":"0"); }catch(e){}
  var b=document.getElementById("tbToggle");
  if(b){ b.textContent=v?"⌄":"⌃";
    b.title=v?T("Panelni ochish","Show the toolbar"):T("Panelni yig'ish","Hide the toolbar"); }
  setTimeout(tbHeight,350);         /* animatsiya tugagach --tbh ni qayta o'lchaymiz */
}
function tbToggleInit(){
  if(document.getElementById("tbToggle")) return;
  var b=el('<button class="tb-toggle" id="tbToggle" type="button"></button>');
  b.onclick=function(){ tbSetCollapsed(!document.body.classList.contains("tb-collapsed")); };
  document.body.appendChild(b);
  tbSetCollapsed(tbCollapsed());
}
function tbWatch(){
  tbToggleInit();

  tbHeight();
  window.addEventListener("resize",tbHeight);
  window.addEventListener("orientationchange",function(){ setTimeout(tbHeight,250); });
  if(window.ResizeObserver){
    var tb=document.querySelector(".topbar");
    if(tb) new ResizeObserver(tbHeight).observe(tb);
  }
  setTimeout(tbHeight,600); setTimeout(tbHeight,1800);
}
/* ---------- telefonda yon tugmalarni barmoq bilan siljitish ---------- */
var DRAGK="terdu_tabpos_v1";
function isPhone(){ return window.matchMedia("(max-width:640px)").matches; }
function dragPos(){ return lget(DRAGK,{}) || {}; }
function dragSave(k,x,y){ var o=dragPos(); o[k]={x:x,y:y}; lset(DRAGK,o); }
function clampTab(el,x,y){
  var w=el.offsetWidth||42, h=el.offsetHeight||42;
  var mx=Math.max(0,window.innerWidth-w), my=Math.max(0,window.innerHeight-h);
  return {x:Math.min(Math.max(0,x),mx), y:Math.min(Math.max(0,y),my)};
}
function placeTab(el,x,y){
  var p=clampTab(el,x,y);
  /* tugmada 0.2s animatsiya bor — siljitishda u kechikish beradi, shuning uchun o'chiramiz */
  el.style.transition="none";
  el.style.left=p.x+"px"; el.style.top=p.y+"px";
  el.style.right="auto"; el.style.bottom="auto"; el.style.transform="none";
  return p;
}
function makeDrag(el,key){
  if(!el||el._drag) return; el._drag=true;
  var sx=0, sy=0, ox=0, oy=0, moved=false, on=false;
  /* saqlangan joyini tiklaymiz */
  var sv=dragPos()[key];
  if(sv&&isPhone()) placeTab(el,sv.x,sv.y);
  el.addEventListener("pointerdown",function(e){
    if(!isPhone()||e.button===2) return;
    var r=el.getBoundingClientRect();
    ox=r.left; oy=r.top; sx=e.clientX; sy=e.clientY; moved=false; on=true;
    el.setPointerCapture&&el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove",function(e){
    if(!on) return;
    var dx=e.clientX-sx, dy=e.clientY-sy;
    if(!moved && (Math.abs(dx)+Math.abs(dy))<7) return;     /* kichik tebranish — bosish deb hisoblanadi */
    if(!moved){ moved=true; el.classList.add("rt-dragging"); }
    e.preventDefault();
    placeTab(el,ox+dx,oy+dy);
  });
  function done(e){
    if(!on) return; on=false;
    el.classList.remove("rt-dragging");
    if(!moved) return;
    var r=el.getBoundingClientRect();
    var p=clampTab(el,r.left,r.top); placeTab(el,p.x,p.y);
    dragSave(key,p.x,p.y);
    /* siljitishdan keyingi "bosish" hodisasini bekor qilamiz */
    el.addEventListener("click",function stop(ev){ ev.stopPropagation(); ev.preventDefault();
      el.removeEventListener("click",stop,true); },true);
  }
  el.addEventListener("pointerup",done);
  el.addEventListener("pointercancel",done);
  el.addEventListener("dragstart",function(e){ e.preventDefault(); });
}
function dragTabs(){
  if(!isPhone()) return;
  makeDrag(document.querySelector(".ch-tab"),"chat");
  makeDrag(document.getElementById("mzTab"),"music");
}
function dragWatch(){
  dragTabs();
  var n=0, iv=setInterval(function(){ dragTabs(); if(++n>25) clearInterval(iv); },900);
  window.addEventListener("resize",function(){
    if(!isPhone()){
      [".ch-tab","#mzTab"].forEach(function(q){
        var e=document.querySelector(q);
        if(e){ e.style.left=e.style.top=e.style.right=e.style.bottom=e.style.transform=""; }
      });
      return;
    }
    var o=dragPos();
    [[".ch-tab","chat"],["#mzTab","music"]].forEach(function(x){
      var e=document.querySelector(x[0]), v=o[x[1]];
      if(e&&v) placeTab(e,v.x,v.y);
    });
    dragTabs();
  });
}
function chipUpdate(){
  var c=document.getElementById("rtChip"); if(!c) return;
  if(!S){ guestChipSet(c); return; }
  if(independent(S)){ c.innerHTML='📖 '+esc(S.name)+' · '+T("O‘qishim","My learning"); c.title=learnerLabel(S); return; }
  c.innerHTML='<i class="tb-ic a-shine">🏆</i> '+esc(S.name)+" · <b>"+fmtP(P.total)+"</b>";
  if(!document.getElementById("rtBell")) bellChip();
  if(document.getElementById("rtTodo")){ todoChip(); todoDraw(); }   /* 📋 qolgan ishlar yangilanadi */
}
function T(uz,en){ var l=(document.documentElement.getAttribute("lang")||"uz"); return (l==="en"&&en)?en:uz; }

/* 📚 fanlar: CFG.courses — [{id,icon,title,desc,first}], mavzuda ixtiyoriy «course» (fan id si; berilmasa — birinchi fan) */
function courseOf(x){ var cs=CFG.courses||[]; return cs.filter(function(c){ return x&&c.id===x.course; })[0]||cs[0]||null; }
function courseTopics(c){ return (CFG.topics||[]).filter(function(x){ return courseOf(x)===c; }); }
/* 🔒 yopiq fan (courses[].closed — hali tayyorlanayotgan fan): fanlar ro'yxatida va talaba jadvallarida ko'rinmaydi,
   mavzulari o'rtacha baho hisobiga kirmaydi. Mavzularining o'zi ham yopiq (open:false) turadi. */
function courseClosed(x){ var c=courseOf(x); return !!(c&&(c.closed||c.paid)&&x&&x.course===c.id); }   /* pullik fan (paid) — yangi platformada administrator ruxsati bilan; bu dvigatel hisobiga kirmaydi */
function liveTopics(){ return (CFG.topics||[]).filter(function(x){ return !courseClosed(x); }); }
function curTopicObj(){ return (CFG.topics||[]).filter(function(x){ return x.id===CFG.topic; })[0]||null; }
function pageCourse(){        /* shu sahifa qaysi fanga tegishli (mavzu sahifasi yoki fan sahifasi) */
  var here=location.pathname.split("/").pop()||"index.html", cs=CFG.courses||[];
  return cs.filter(function(c){ return c.first===here; })[0]||courseOf(curTopicObj());
}
function coursePage(){ var c=pageCourse(); return (c&&c.first)||"index.html"; }

function pinOk(x){ return /^\d{4}$/.test(String(x||"")); }
function nrm(x){ return String(x||"").toLowerCase().replace(/[^a-z\u0400-\u04ff']/g,""); }
/* PIN bazaga ochiq yozilmaydi — faqat ism+familiya+PIN dan chiqqan xesh saqlanadi */
function hash32(str,seed){
  var h=seed>>>0;
  for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619)>>>0; }
  return ("0000000"+h.toString(16)).slice(-8);
}
function pkey(n,sn,pin){
  var b="terdu:"+nrm(n)+"|"+nrm(sn)+"|"+String(pin);
  return hash32(b,2166136261)+hash32(b+"#2",3323198485);
}
function passwordOk(v){ return typeof v==="string"&&v.trim().length>=8&&v.length<=128; }
function passwordKey(n,sn,password,salt){
  if(!window.crypto||!crypto.subtle) return Promise.reject(new Error("crypto unavailable"));
  return crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"])
    .then(function(key){ return crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",iterations:600000,
      salt:new TextEncoder().encode("terdu-password-v2|"+nrm(n)+"|"+nrm(sn)+"|"+salt)},key,256); })
    .then(function(bits){ return "p2:"+Array.prototype.map.call(new Uint8Array(bits),function(x){ return ("0"+x.toString(16)).slice(-2); }).join(""); });
}
function newPassword(n,sn,password){
  var bytes=new Uint8Array(16); crypto.getRandomValues(bytes);
  var salt=Array.prototype.map.call(bytes,function(x){ return ("0"+x.toString(16)).slice(-2); }).join("");
  return passwordKey(n,sn,password,salt).then(function(key){ return {key:key,salt:salt}; });
}
function findMe(n,sn,password,cb){
  if(!cloudOn||!BASE){ cb(null); return; }
  cloudList(function(a){
    if(!a){ cb(null); return; }
    var cand=a.filter(function(x){ return nrm(x.name)===nrm(n)&&nrm(x.surname)===nrm(sn); });
    (function next(i){
      if(i>=cand.length){ cb(null); return; }
      var h=cand[i],modern=+h.authVersion===2;
      if((modern&&!passwordOk(password))||(!modern&&!pinOk(password))){ next(i+1); return; }
      var key=modern?passwordKey(n,sn,password,h.pwSalt):Promise.resolve(pkey(n,sn,password));
      key.then(function(k){
        if(h.pk&&h.pk!==k){ next(i+1); return; }
        claimOwn(h.id,k,function(ok){
          if(!ok){ next(i+1); return; }
          fetch(BASE+"/priv/"+h.id+".json").then(function(r){ return r.ok?r.json():null; })
            .then(function(pv){ if(pv&&pv.email) h.email=pv.email; cb(h,k); },function(){ cb(h,k); });
        });
      }).catch(function(){ cb(null); });
    })(0);
  });
}
/* ---------- fanlar ro'yxati (ro'yxatdan o'tgach / kirgach ko'rsatiladi) ---------- */
function groupField(id,cur){
  var opts=(CFG.groups||[]).map(function(g){
    return '<option value="'+esc(g)+'"'+(g===cur?" selected":"")+'>'+esc(g)+'</option>';
  }).join("");
  return '<select id="'+id+'" class="rt-gsel"><option value="">'+T("— tanlang —","— choose —")+'</option>'+opts+'</select>';
}
function courseGate(next){
  var list=(CFG.courses||[]).filter(function(c){ return !c.closed&&!c.paid; });
  if(!list.length){ next(); return; }
  var here=(location.pathname.split("/").pop()||"index.html");
  var g=el('<div class="rt-gate" id="rtCourseGate"><div class="rt-box">'+
    '<h2 style="margin:4px 0 2px">📚 '+T("Fanlar ro\'yxati","Course list")+'</h2>'+
    '<p style="color:var(--muted);margin-top:4px">'+T("Davom etish uchun fanni tanlang.","Choose a course to continue.")+'</p>'+
    '<div class="rt-courses">'+list.map(function(c,i){
      return '<button class="rt-course" data-i="'+i+'">'+
        '<span class="ic">'+esc(c.icon||"📘")+'</span>'+
        '<span class="t"><b>'+esc(c.title||"")+'</b><span>'+esc(c.desc||"")+'</span></span>'+
        '<span class="ar">→</span></button>';
    }).join("")+'</div>'+
    '</div></div>');
  document.body.appendChild(g);
  g.querySelectorAll(".rt-course").forEach(function(b){
    b.onclick=function(){
      var c=list[+b.dataset.i]||{};
      g.remove();
      var first=c.first||"index.html";
      if(!first||first===here){ next(); }
      else { location.href=first; }     /* boshqa sahifa — ro'yxatga olingan ma'lumot saqlanib qoladi */
    };
  });
}
/* Login design library: public selection, teacher-authenticated writes to meta/design. */
var AUTH_DESIGNS=[{id:"workspace",uz:"Raqamli ta’lim",en:"Digital learning",image:"fayllar/auth-workspace-poster.webp?v=0f9dbb5fda"},
  {id:"rocket",uz:"Biznes start",en:"Business startup",image:"fayllar/auth-rocket-preview.webp"}];
function authDesignKnown(id){ return AUTH_DESIGNS.some(function(d){ return d.id===id; }); }
var AUTH_DESIGN=lget("terdu_login_design","workspace");
if(!authDesignKnown(AUTH_DESIGN)) AUTH_DESIGN="workspace";
function authDesignDecorate(g,id){
  g.dataset.design=authDesignKnown(id)?id:"workspace";
  var caption=g.querySelector(".rt-auth-visual>p");
  if(caption) caption.textContent=id==="rocket"?T("Tadbirkorlik asoslari","Entrepreneurship fundamentals"):T("Bilimdan biznes sari.","From learning to building.");
  var sub=g.querySelector(".rt-auth-subtitle"); if(sub) sub.textContent=T("TerDU o‘quv platformasi","TerDU learning platform");
  if(g._motionSync) g._motionSync();
}
/* Decorative video loads only while the desktop workspace design is visible. */
function authMotionSetup(g){
  var video=g.querySelector(".rt-auth-video"),button=g.querySelector(".rt-auth-motion");
  var desktop=matchMedia("(min-width:901px)"),reduced=matchMedia("(prefers-reduced-motion:reduce)");
  var paused=false,manual=false,disposed=false;
  function label(){
    var playing=!video.paused;
    button.textContent=playing?T("Ⅱ Pauza","Ⅱ Pause"):T("▶ Ijro","▶ Play");
    button.setAttribute("aria-label",playing?T("Animatsiyani to‘xtatish","Pause animation"):T("Animatsiyani davom ettirish","Play animation"));
  }
  function sync(){
    var visible=g.dataset.design==="workspace"&&desktop.matches;
    button.hidden=!visible;
    if(!visible||document.hidden||paused||(reduced.matches&&!manual)) { video.pause(); label(); return; }
    if(!video.dataset.loaded){
      video.querySelectorAll("source").forEach(function(src){ src.src=src.dataset.src; });
      video.dataset.loaded="true"; video.load();
    }
    video.muted=true; video.autoplay=true;
    var play=video.play(); if(play) play.catch(function(){ if(!disposed) label(); });
  }
  button.onclick=function(){ paused=!video.paused; manual=!paused; sync(); };
  video.addEventListener("play",label); video.addEventListener("pause",label);
  function preference(){ manual=false; sync(); }
  desktop.addEventListener("change",sync); reduced.addEventListener("change",preference);
  document.addEventListener("visibilitychange",sync);
  var observer=new MutationObserver(function(){
    if(g.isConnected) return;
    disposed=true; video.pause(); observer.disconnect();
    desktop.removeEventListener("change",sync); reduced.removeEventListener("change",preference);
    document.removeEventListener("visibilitychange",sync); delete g._motionSync;
  });
  observer.observe(document.body,{childList:true});
  g._motionSync=sync; sync(); label();
}
function authDesignApply(id){
  AUTH_DESIGN=authDesignKnown(id)?id:"workspace"; lset("terdu_login_design",AUTH_DESIGN);
  var g=document.getElementById("rtGate"); if(g&&!g.dataset.preview) authDesignDecorate(g,AUTH_DESIGN);
}
function authDesignLoad(cb){
  if(!cloudOn||!BASE){ if(cb) cb(); return; }
  tmo(fetch(BASE+"/meta/design.json").then(function(r){ if(!r.ok) throw 0; return r.json(); }),3000)
    .then(function(v){ authDesignApply(v&&v.login); }).catch(function(){}).then(function(){ if(cb) cb(); });
}
function designLibraryRender(){
  var box=document.getElementById("rtDesignLibrary"); if(!box||!isTc) return;
  box.innerHTML='<h3>'+T("Dizayn kutubxonasi","Design library")+'</h3><p class="rt-note">'+T("Kirish oynasi uchun dizayn tanlang. Qo‘llangan dizayn talaba va mehmonlarga ko‘rinadi.","Choose the login design shown to students and visitors.")+'</p><div class="rt-design-grid">'+
    AUTH_DESIGNS.map(function(d){ var active=d.id===AUTH_DESIGN;
      return '<article class="rt-design-card'+(active?' on':'')+'"><div class="rt-design-thumb rt-design-thumb-'+d.id+'" aria-hidden="true"><div class="rt-design-thumb-art"><img src="'+d.image+'" alt=""></div><div class="rt-design-thumb-form"><span class="terdu-logo"></span><i></i><i></i><i></i><b></b></div></div><div class="rt-design-card-body"><h4>'+esc(T(d.uz,d.en))+(active?' <span class="rt-design-active">'+T("Faol","Active")+'</span>':'')+'</h4><div class="rt-design-actions">'+
      '<button type="button" class="btn rt-design-preview" data-design="'+d.id+'">'+T("Ko‘rib chiqish","Preview")+'</button><button type="button" class="btn accent rt-design-apply" data-design="'+d.id+'"'+(active?' disabled':'')+'>'+T("Qo‘llash","Apply")+'</button></div></div></article>';
    }).join("")+'</div><p class="rt-note" id="rtDesignStatus" role="status" aria-live="polite"></p>';
  box.querySelectorAll(".rt-design-preview").forEach(function(b){ b.onclick=function(){ gate({guest:true,mode:"log",preview:b.dataset.design}); }; });
  box.querySelectorAll(".rt-design-apply").forEach(function(b){ b.onclick=function(){
    if(!isTc||!authDesignKnown(b.dataset.design)) return;
    var status=document.getElementById("rtDesignStatus"),id=b.dataset.design;
    if(!cloudOn||!BASE){ status.textContent=T("Baza ulanmagan. Qayta urining.","Not connected. Try again."); return; }
    box.querySelectorAll(".rt-design-apply").forEach(function(x){ x.disabled=true; });
    status.textContent=T("Saqlanmoqda…","Saving…");
    fetch(BASE+"/meta/design.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({login:id,at:Date.now()})})
      .then(function(r){ if(!r.ok) throw 0; authDesignApply(id); designLibraryRender(); var status=document.getElementById("rtDesignStatus"); if(status) status.textContent=T("Dizayn saqlandi.","Design saved."); })
      .catch(function(){ designLibraryRender(); var status=document.getElementById("rtDesignStatus"); if(status) status.textContent=T("Saqlanmadi. O‘qituvchi sifatida kirganingizni tekshiring.","Not saved. Check your teacher sign-in."); });
  }; });
}
function gate(opts){
  var guest=!!(opts&&opts.guest),regType="university";   /* talaba bo'limi: faqat universitet talabasi — o'qituvchi/administrator tasdiqlagach ochiladi (talaba bo'lmaganlar — email/Google yo'li) */
  if(S&&!guest){
    if(!cloudOn||accountReady(S.status)){ start(); return; }
    cloudStatusOf(S.id,function(st){
      if(accountReady(st)){ S.status=st; save(); start(); }
      else { S.status=st||"pending"; save(); waitScreen(); }
    });
    return;
  }
  var mode=(opts&&opts.mode)||"reg";
  var preview=!!(isTc&&opts&&authDesignKnown(opts.preview));
  var oldG=document.getElementById("rtGate"); if(oldG) oldG.remove();
  var g=el('<div class="rt-gate rt-auth-page'+(guest?' rt-authg':'')+'" id="rtGate" role="dialog" aria-modal="true" aria-labelledby="rtAuthTitle"><div class="rt-box rt-auth-layout">'+
    (guest?'<button type="button" class="rt-gx" id="rtGateX" aria-label="'+T("Yopish","Close")+'">✕</button>':'')+
    '<aside class="rt-auth-visual" aria-hidden="true"><video class="rt-auth-video" muted loop playsinline preload="none" poster="fayllar/auth-workspace-poster.webp?v=0f9dbb5fda" tabindex="-1"><source data-src="fayllar/auth-workspace.webm?v=9c741dba2d" type="video/webm"><source data-src="fayllar/auth-workspace.mp4?v=d2173ba67c" type="video/mp4"></video><div class="rt-auth-scenes">'+
    '<img class="rt-auth-scene rt-auth-scene-login" src="fayllar/auth-laptop.svg" alt="" width="680" height="460">'+
    '<img class="rt-auth-scene rt-auth-scene-register" src="fayllar/auth-desktop.svg" alt="" width="680" height="460">'+
    '</div><p>'+T("Bilimdan biznes sari.","From learning to building.")+'</p><span class="rt-auth-subtitle"></span></aside><button type="button" class="rt-auth-motion" hidden>Ⅱ Pauza</button>'+
    '<div class="rt-auth-main"><div class="rt-auth-brand"><span class="terdu-logo" role="img" aria-label="TerDU"></span><span>TerDU</span></div>'+
    '<div class="rt-auth-content"><div id="rtGateBody"></div><div class="rt-gtabs" role="group" aria-label="'+T("Hisobga kirish usuli","Account access")+'">'+
    '<button type="button" class="rt-gt" data-m="log">'+T("Kirish","Log in")+'</button>'+
    '<button type="button" class="rt-gt" data-m="reg">'+T("Ro\'yxatdan o\'tish","Register")+'</button></div>'+
    (guest?'<div class="rt-gate-why rt-sr-only">'+esc((opts&&opts.why)||T("Hisobingizga kiring.","Log in to your account."))+'</div>':'')+
    '<button class="rt-tclink" id="rtGateTc">'+T("O\'qituvchi","Teacher")+'</button>'+
    '</div></div></div></div>');
  if(preview) g.dataset.preview="true";
  authDesignDecorate(g,preview?opts.preview:AUTH_DESIGN);
  document.body.appendChild(g);
  authMotionSetup(g);
  g.addEventListener("keydown",function(e){
    if(e.key!=="Tab") return;
    var items=[].slice.call(g.querySelectorAll("button,input,select,a[href]")).filter(function(x){ return !x.disabled&&x.getClientRects().length; });
    var first=items[0],last=items[items.length-1];
    if(e.shiftKey&&document.activeElement===first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey&&document.activeElement===last){ e.preventDefault(); first.focus(); }
  });
  setTimeout(function(){
    if(!g.isConnected||g.contains(document.activeElement)) return;
    var f=g.querySelector("#rtGateBody input:not(:disabled)")||g.querySelector("button:not(:disabled)");
    if(f) f.focus();
  },0);
  g.querySelectorAll(".rt-gt").forEach(function(b){ b.classList.toggle("on",b.dataset.m===mode); });
  if(guest){
    var shut=function(){ g.remove(); document.removeEventListener("keydown",esc2); };
    var esc2=function(e){ if(e.key==="Escape") shut(); };
    document.addEventListener("keydown",esc2);
    document.getElementById("rtGateX").onclick=shut;
    g.addEventListener("click",function(e){ if(e.target===g) shut(); });
  }
  /* muvaffaqiyatli kirgach: mehmon bo'lsa — joyida davom etadi (sahifa qayta yuklanmaydi, fanlar ro'yxati ochilmaydi) */
  function done(){
    if(guest){ var w=document.getElementById("rtGate"); if(w) w.remove(); guestOff(); if(approved()) start(); else waitScreen(); }
    else courseGate(function(){ if(approved()) start(); else waitScreen(); });
  }
  function fields(pre){
    return '<label>'+T("Ism","First name")+'<input id="'+pre+'N" autocomplete="given-name" placeholder="'+T("Ismingiz","First name")+'"></label>'+
      '<label>'+T("Familiya","Surname")+'<input id="'+pre+'S" autocomplete="family-name" placeholder="'+T("Familiyangiz","Surname")+'"></label>'+
      '<label>'+T("Maxsus parol","Password")+'<input id="'+pre+'B" type="password" maxlength="128" autocomplete="'+(pre==="rt"?"new-password":"current-password")+'" placeholder="'+T(pre==="rt"?"Kamida 8 belgi":"Parolingiz",pre==="rt"?"At least 8 characters":"Your password")+'"></label>';
  }
  function draw(){
    var b=document.getElementById("rtGateBody"),reg=mode==="reg",pre=reg?"rt":"lg";
    g.dataset.mode=mode;
    b.innerHTML='<h2 id="rtAuthTitle">'+T(reg?"Ro\'yxatdan o\'tish":"Kirish",reg?"Register":"Log in")+'</h2>'+
      '<p class="rt-auth-welcome">'+T("Xush kelibsiz!","Welcome!")+'</p>'+
      (reg?'<p class="rt-note rt-regnote">🎓 '+T("Talaba sifatida ro‘yxatdan o‘tasiz. O‘qituvchi tasdiqlagach hisobingiz ochiladi.","You register as a student. Your account opens once the teacher approves it.")+'</p>':'')+
      '<div class="rt-form">'+fields(pre)+'<p role="alert" id="'+pre+'Err" style="color:var(--red);display:none;margin:0"></p>'+
      '<button class="btn accent" id="'+(reg?"rtGo":"lgGo")+'" style="justify-content:center">'+T(reg?"Hisob yaratish":"Kirish",reg?"Create account":"Log in")+'</button></div>';
    document.getElementById(reg?"rtGo":"lgGo").onclick=reg?doReg:doLog;
    [pre+"N",pre+"S",pre+"B"].forEach(bindEnter(reg?doReg:doLog));
    b.querySelectorAll("[data-learner]").forEach(function(choice){ choice.onclick=function(){
      regType=choice.dataset.learner;
      b.querySelectorAll("[data-learner]").forEach(function(x){ x.setAttribute("aria-pressed",x.dataset.learner===regType?"true":"false"); });
    }; });
    if(preview){ b.querySelectorAll("input,button").forEach(function(x){ x.disabled=true; }); document.getElementById("rtGateTc").hidden=true; }
    g.querySelectorAll(".rt-gt").forEach(function(x){ x.setAttribute("aria-pressed",x.dataset.m===mode?"true":"false"); });
  }
  function bindEnter(fn){
    return function(id){
      var e=document.getElementById(id);
      if(e) e.addEventListener("keydown",function(ev){ if(ev.key==="Enter") fn(); });
    };
  }
  function err(id,txt){ var e=document.getElementById(id); if(!e) return; e.style.display="block"; e.textContent=txt; }
  function doReg(){
    if(preview) return;
    var n=document.getElementById("rtN").value.trim(),sn=document.getElementById("rtS").value.trim(),password=document.getElementById("rtB").value,selectedType=regType;
    if(n.length<2||sn.length<2) return err("rtErr",T("Ism va familiyani kiriting.","Enter your name and surname."));
    if(!passwordOk(password)) return err("rtErr",T("Parol 8–128 belgidan iborat bo‘lsin.","Use a password of 8–128 characters."));
    if(!cloudOn) return err("rtErr",T("Internetga ulanib qayta urining.","Connect to the internet and try again."));
    var btn=document.getElementById("rtGo"); btn.disabled=true;
    findMe(n,sn,password,function(hit){
      if(hit){ btn.disabled=false; return err("rtErr",T("Bu hisob mavjud. Kirish bo‘limidan foydalaning.","This account exists. Use Log in.")); }
      newPassword(n,sn,password).then(function(credentials){
        var previous=S,previousProgress=P;
        S={id:uid(),name:n,surname:sn,learnerType:selectedType,group:"",email:"",pk:credentials.key,authVersion:2,pwSalt:credentials.salt,at:Date.now(),status:"pending"};
        P={total:0,topics:{},log:{}};
        cloudCreate(function(ok){
          if(!ok){ S=previous; P=previousProgress; btn.disabled=false; err("rtErr",T("Hisob saqlanmadi. Qayta urining.","Account could not be saved. Try again.")); return; }
          lset(LS.stu,S); lsetP(); g.remove(); done();
        });
      }).catch(function(){ btn.disabled=false; err("rtErr",T("Hisob yaratib bo‘lmadi. Qayta urining.","Could not create the account. Try again.")); });
    });
  }
  function doLog(){
    if(preview) return;
    var n=document.getElementById("lgN").value.trim(),
        sn=document.getElementById("lgS").value.trim(),
        pin=document.getElementById("lgB").value;
    if(n.length<2||sn.length<2) return err("lgErr",T("Ism va familiyani kiriting.","Enter your name and surname."));
    if(!pinOk(pin)&&!passwordOk(pin)) return err("lgErr",T("Parolingizni kiriting.","Enter your password."));
    if(!cloudOn) return err("lgErr",T("Server ulanmagan — kirish imkonsiz.","No server connection — cannot log in."));
    var btn=document.getElementById("lgGo"); btn.disabled=true; btn.textContent=T("Qidirilmoqda…","Searching…");
    findMe(n,sn,pin,function(hit,key){
      btn.disabled=false; btn.textContent=T("Kirish →","Log in →");
      if(!hit) return err("lgErr",T("Ism, familiya yoki parol noto‘g‘ri.",
        "The name, surname or password is incorrect."));
      if(hit.status==="blocked") return err("lgErr",T("Hisobingiz bloklangan. O'qituvchiga murojaat qiling.","Your account is blocked. Contact the teacher."));
      S={id:hit.id,name:hit.name,surname:hit.surname,learnerType:learnerType(hit),group:independent(hit)?"":hit.group,email:hit.email||"",
         pk:key,authVersion:hit.authVersion||1,pwSalt:hit.pwSalt||"",at:hit.at||Date.now(),status:hit.status||"pending"};
      P={total:0,topics:{},log:{}};
      mergeCloud(hit);
      lset(LS.stu,S); lsetP();
      g.remove(); toast(T("Xush kelibsiz, ","Welcome back, ")+hit.name+"!");
      done();
    });
  }
  g.querySelectorAll(".rt-gt").forEach(function(b){
    b.onclick=function(){
      g.querySelectorAll(".rt-gt").forEach(function(x){ x.classList.remove("on"); });
      b.classList.add("on"); mode=b.dataset.m; draw();
    };
  });
  draw();
  document.getElementById("rtGateTc").onclick=function(){ openOv("tc"); };
}

/* ---------- 👀 MEHMON REJIMI: hisobsiz kirgan har kim taqdimotni o'qiy oladi; ball, test, krossvord, masala, chat — hisob bilan ---------- */
function isGuest(){ return GUEST&&!S&&!tcHere(); }
function authOpen(why,mode,type){ gate({guest:true,why:why,mode:mode||"log",learnerType:type}); }
function guestMsg(){
  document.body.style.setProperty("--rt-guest-msg",JSON.stringify("🔑 "+T("Testni ishlash va ball olish uchun hisobingizga kiring yoki ro'yxatdan o'ting","Log in or register to take the test and earn points")));
}
function guestOff(){
  GUEST=false; document.body.classList.remove("rt-guest");
  var a=document.getElementById("rtGuestBar"); if(a) a.remove();
  var g=document.getElementById("rtReg"); if(g) g.remove();
  var c=document.getElementById("rtChip"); if(c){ c.classList.remove("rt-guestbtn"); c.onclick=openOv; }
  askBar();                                   /* «Savol va takliflar» yana chapdan birinchi */
}
/* mehmon topbarda ikkita tugma ko'radi: «🔑 Kirish» va «🎓 Ro'yxatdan o'tish» — ikkalasi ham chapdan birinchi */
function guestChipSet(c){
  if(!c) return;
  var rg=document.getElementById("rtReg");
  if(tcHere()){      /* o'qituvchi: 🏆 Reyting + «🎓 Talaba hisobi» (talaba sifatida kirish yoki ro'yxatdan o'tish — sinash uchun) */
    c.classList.remove("rt-guestbtn"); c.innerHTML='<i class="tb-ic a-shine">🏆</i> <b>'+T("Reyting","Rating")+'</b>'; c.onclick=openOv; c.title=T("Reyting va o'qituvchi bo'limi","Rating and the teacher panel");
    if(!rg){ rg=el('<button type="button" class="rt-chip rt-guestreg" id="rtReg"></button>'); }
    rg.title=T("Talaba sifatida kirish yoki ro'yxatdan o'tish (sinab ko'rish uchun)","Log in or register as a student (to try it out)");
    rg.innerHTML='<i class="tb-ic a-bob">🎓</i> <b>'+T("Talaba hisobi","Student account")+'</b>';
    rg.onclick=function(){ authOpen(T("Talaba sifatida kiring yoki ro'yxatdan o'ting (o'qituvchi ko'rinishi talaba hisobi bilan almashadi).","Log in or register as a student (the teacher view switches to the student account)."),"log"); };
    if(c.parentNode) c.parentNode.insertBefore(rg,c.nextSibling);
    return; }
  c.classList.add("rt-guestbtn"); c.title=T("Hisobingiz bor bo'lsa — kiring","Already have an account? Log in");
  c.innerHTML='<i class="tb-ic a-wiggle">🔑</i> <b>'+T("Kirish","Log in")+'</b>';
  c.onclick=function(){ authOpen(T("Ball to'plash, test ishlash va reytingda qatnashish uchun hisobingizga kiring.","Log in to earn points, take tests and join the rating."),"log"); };
  if(!rg){ rg=el('<button type="button" class="rt-chip rt-guestreg" id="rtReg"></button>'); }
  rg.title=T("Yangi hisob yarating — bir daqiqa","Create an account — it takes a minute");
  rg.innerHTML='<i class="tb-ic a-bob">🎓</i> <b>'+T("Ro'yxatdan o'tish","Register")+'</b>';
  rg.onclick=function(){ authOpen(T("Ro'yxatdan o'ting — bir daqiqa. Shundan so'ng test ishlab, ball to'plashingiz mumkin.","Register — it takes a minute. Then you can take tests and earn points."),"reg"); };
  var tools=c.parentNode; if(!tools) return;
  tools.insertBefore(c,tools.firstChild); tools.insertBefore(rg,c.nextSibling);
}
function guestStart(){
  if(started||GUEST) return;
  GUEST=true; document.body.classList.add("rt-guest"); guestMsg();
  chip(); tbWatch(); dragWatch();
  window.RT_ready=true;
  accApply(); accLoad(accApply);
  try{ if(!sessionStorage.getItem("terdu_guest")){ sessionStorage.setItem("terdu_guest","1");
    setTimeout(function(){ toast("👀 "+T("Mehmon rejimi: o'qishingiz mumkin. Test va ball uchun yuqoridan «🔑 Kirish» yoki «🎓 Ro'yxatdan o'tish» ni bosing.","Guest mode: you can read. For tests and points use «🔑 Log in» or «🎓 Register» at the top.")); },900); } }catch(e){}
}
function waitScreen(){
  var old=document.getElementById("rtWait"); if(old) old.remove();
  var w=el('<div class="rt-gate" id="rtWait"><div class="rt-box" style="text-align:center">'+
    '<div style="font-size:44px">⏳</div>'+
    '<h2 style="margin:6px 0 4px">'+(independent(S)?T("Hisobingiz bloklangan","Your account is blocked"):T("O\'qituvchi tasdig\'ini kuting","Waiting for the teacher\'s approval"))+'</h2>'+
    '<p style="color:var(--muted);margin-top:0">'+(independent(S)?T("Hisobga ruxsatni tiklash uchun administratorga murojaat qiling.","Contact the administrator to restore account access."):T(
      "So\'rovingiz yuborildi. O\'qituvchi ro\'yxatdan tasdiqlagach, taqdimot va testlar ochiladi.",
      "Your request has been sent. Once the teacher approves you, the slides and the tests will open."))+'</p>'+
    '<div class="rt-card" style="text-align:left;margin:14px 0"><span>'+T("Yuborilgan ma\'lumot","Submitted data")+'</span>'+
      '<b style="font-size:17px">'+esc(S.name)+" "+esc(S.surname)+'</b>'+
      '<p class="rt-note" style="margin:2px 0 0">'+(independent(S)?learnerLabel(S):T("Guruh","Group")+": "+esc(S.group||T("Tanlanmagan","Not selected")))+
        (S.email?" \u00b7 "+esc(S.email):"")+'</p></div>'+
    '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">'+
      '<button class="btn accent" id="rtChk">🔄 '+T("Tekshirish","Check")+'</button>'+
      '<button class="btn" id="rtEdit">✏️ '+T("O‘zim haqimda","About me")+'</button>'+
      '<button class="btn" id="rtTcOpen">🔑 '+T("O\'qituvchi","Teacher")+'</button></div>'+
    '<p class="rt-note" id="rtWaitMsg"></p>'+
    '</div></div>');
  document.body.appendChild(w);
  var iv=null;
  function check(quiet){
    cloudStatusOf(S.id,function(st){
      if(accountReady(st)){ S.status=st; save(); clearInterval(iv); w.remove(); start(); return; }
      if(st==="blocked"){ document.getElementById("rtWaitMsg").textContent=T("Ro\'yxatdan o\'tishingiz rad etilgan. O\'qituvchiga murojaat qiling.","Your registration was rejected. Please contact the teacher."); return; }
      if(!quiet) document.getElementById("rtWaitMsg").textContent=T("Hali tasdiqlanmagan. Biroz kuting va qayta tekshiring.","Not approved yet. Please wait a moment and check again.");
    });
  }
  document.getElementById("rtChk").onclick=function(){ check(false); };
  document.getElementById("rtTcOpen").onclick=function(){ openOv("tc"); };
  document.getElementById("rtEdit").onclick=function(){ openOv("cv"); };
  iv=setInterval(function(){ check(true); },12000);
  cloudSave();
}
function overlay(){
  var o=document.getElementById("rtOv");
  if(o) return o;
  o=el('<div class="rt-ov" id="rtOv"><div class="rt-box">'+
    '<div class="rt-head"><h2>🏆 '+T("Eng faol talabalar","Most active students")+'</h2>'+
      '<button class="btn" id="rtClose">✕ '+T("Yopish","Close")+'</button></div>'+
    '<div class="rt-tabs">'+
      '<button class="rt-tab on" data-p="top">👑 '+T("Reyting","Rating")+'</button>'+
      '<button class="rt-tab" data-p="me">📊 '+T("Mening natijam","My result")+'</button>'+
      '<button class="rt-tab" data-p="tp">📚 '+T("Mavzular","Topics")+'</button>'+
      '<button class="rt-tab" data-p="cv">📄 '+T("O‘zim haqimda","My profile")+'</button>'+
      '<button class="rt-tab" data-p="tc">🔑 '+T("O\'qituvchi","Teacher")+'</button>'+
    '</div>'+
    '<div class="rt-pane on" id="rtTop"></div>'+
    '<div class="rt-pane" id="rtMe"></div>'+
    '<div class="rt-pane" id="rtTp"></div>'+
    '<div class="rt-pane" id="rtCv"></div>'+
    '<div class="rt-pane" id="rtTc"></div>'+
  '</div></div>');
  document.body.appendChild(o);
  o.querySelector("#rtClose").onclick=closeOv;
  o.addEventListener("click",function(e){ if(e.target===o) closeOv(); });
  o.querySelectorAll(".rt-tab").forEach(function(b){
    b.onclick=function(){
      o.querySelectorAll(".rt-tab").forEach(function(x){x.classList.remove("on");});
      o.querySelectorAll(".rt-pane").forEach(function(x){x.classList.remove("on");});
      b.classList.add("on");
      document.getElementById({top:"rtTop",me:"rtMe",tp:"rtTp",cv:"rtCv",tc:"rtTc"}[b.dataset.p]).classList.add("on");
    };
  });
  return o;
}
/* reytingdagi top-10 sovrinlari: o'rin qanchalik yuqori bo'lsa, buyum shunchalik qimmat va nodir.
   Rasmlar SVG'da chizilgan — har qanday ekranda tiniq, yaltiraydi va jonli harakatlanadi */
function przSpark(x,y,s,d){
  return '<g transform="translate('+x+' '+y+') scale('+s+')"><path class="rt-sp" style="animation-delay:'+d+'s" '+
    'd="M0-7L1.6-1.6 7 0 1.6 1.6 0 7-1.6 1.6-7 0-1.6-1.6Z" fill="#fff"/></g>';
}
function przGem(id,a,b,c,d){   /* brilliant kesimli olmos: a — eng och, d — eng to'q */
  return '<defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+d+'"/></linearGradient></defs>'+
    '<path d="M21 13h22l9 11-20 31-20-31z" fill="url(#'+id+')"/>'+
    '<path d="M21 13l-9 11h40l-9-11z" fill="'+a+'"/>'+
    '<path d="M21 13l4 11 7-11zM43 13l-4 11-7-11z" fill="'+b+'"/>'+
    '<path d="M12 24l20 31-7-31z" fill="'+b+'"/>'+
    '<path d="M25 24l7 31 7-31z" fill="'+c+'"/>'+
    '<path d="M52 24L32 55l7-31z" fill="'+d+'"/>'+
    '<path d="M21 13h22l9 11-20 31-20-31z" fill="none" stroke="'+d+'" stroke-width="1.4" stroke-linejoin="round"/>'+
    '<path d="M16 22l6-7" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>';
}
var PRZ_SVG=[
  /* 1. oltin toj */
  '<defs><linearGradient id="pz1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7c2"/><stop offset=".45" stop-color="#fbbf24"/><stop offset="1" stop-color="#b45309"/></linearGradient>'+
   '<radialGradient id="pz1r" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#fecaca"/><stop offset="1" stop-color="#b91c1c"/></radialGradient></defs>'+
  '<path d="M9 45L5 19l14 12 13-19 13 19 14-12-4 26z" fill="url(#pz1)" stroke="#92400e" stroke-width="1.6" stroke-linejoin="round"/>'+
  '<rect x="8" y="44" width="48" height="10" rx="3.5" fill="url(#pz1)" stroke="#92400e" stroke-width="1.6"/>'+
  '<circle cx="5" cy="19" r="3.6" fill="#fde68a" stroke="#92400e" stroke-width="1.2"/><circle cx="32" cy="11" r="4" fill="#fde68a" stroke="#92400e" stroke-width="1.2"/><circle cx="59" cy="19" r="3.6" fill="#fde68a" stroke="#92400e" stroke-width="1.2"/>'+
  '<circle cx="32" cy="35" r="5.2" fill="url(#pz1r)" stroke="#7f1d1d" stroke-width="1"/><circle cx="30.3" cy="33.2" r="1.6" fill="#fff" opacity=".85"/>'+
  '<circle cx="18" cy="49" r="2.6" fill="#3b82f6"/><circle cx="32" cy="49" r="2.6" fill="#ef4444"/><circle cx="46" cy="49" r="2.6" fill="#10b981"/>'+
  '<path d="M12 42l-3-17 9 8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55"/>'+
  przSpark(55,8,.75,0)+przSpark(10,7,.55,1.1),
  /* 2. olmos */
  przGem("pz2","#e0f7ff","#7dd3fc","#38bdf8","#0369a1")+przSpark(50,10,.8,0)+przSpark(15,40,.5,.9),
  /* 3. pushti olmos */
  przGem("pz3","#ffe4f1","#f9a8d4","#f472b6","#be185d")+przSpark(50,10,.8,.4)+przSpark(14,38,.5,1.3),
  /* 4. zumrad (zumrad kesimi) */
  '<defs><linearGradient id="pz4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a7f3d0"/><stop offset=".5" stop-color="#10b981"/><stop offset="1" stop-color="#065f46"/></linearGradient></defs>'+
  '<path d="M19 6h26l9 9v34l-9 9H19l-9-9V15z" fill="#047857"/>'+
  '<path d="M19 6h26l-4 8H23z" fill="#6ee7b7"/><path d="M54 15v34l-8-4V19z" fill="#065f46"/><path d="M19 58h26l-4-8H23z" fill="#064e3b"/><path d="M10 15v34l8-4V19z" fill="#34d399"/>'+
  '<path d="M45 6l9 9-8 4-5-5zM10 15l9-9 4 8-5 5zM54 49l-9 9-4-8 5-5zM19 58l-9-9 8-4 5 5z" fill="#059669"/>'+
  '<rect x="18" y="14" width="28" height="36" rx="3" fill="url(#pz4)"/>'+
  '<path d="M22 18v12" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>'+
  '<path d="M19 6h26l9 9v34l-9 9H19l-9-9V15z" fill="none" stroke="#064e3b" stroke-width="1.4" stroke-linejoin="round"/>'+
  przSpark(50,9,.75,.7)+przSpark(14,52,.5,1.6),
  /* 5. brilliant uzuk */
  '<defs><linearGradient id="pz5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f59e0b"/><stop offset="1" stop-color="#92400e"/></linearGradient>'+
   '<linearGradient id="pz5g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5f3ff"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs>'+
  '<ellipse cx="32" cy="42" rx="17" ry="15" fill="none" stroke="url(#pz5)" stroke-width="6.5"/>'+
  '<ellipse cx="32" cy="42" rx="17" ry="15" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="14 80" stroke-dashoffset="-58" opacity=".8"/>'+
  '<path d="M25 25l3 4M39 25l-3 4" stroke="#b45309" stroke-width="2.4" stroke-linecap="round"/>'+
  '<path d="M26 12h12l5 6-11 13-11-13z" fill="url(#pz5g)" stroke="#6d28d9" stroke-width="1.2" stroke-linejoin="round"/>'+
  '<path d="M21 18h22M26 12l3 6 3-6 3 6 3-6M29 18l3 13 3-13" fill="none" stroke="#6d28d9" stroke-width=".9" opacity=".7"/>'+
  przSpark(46,9,.75,.2)+przSpark(18,10,.5,1.2),
  /* 6. oltin kubok */
  '<defs><linearGradient id="pz6" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b45309"/><stop offset=".35" stop-color="#fde68a"/><stop offset=".6" stop-color="#f59e0b"/><stop offset="1" stop-color="#92400e"/></linearGradient></defs>'+
  '<path d="M17 12c-9 0-11 14 2 18M47 12c9 0 11 14-2 18" fill="none" stroke="url(#pz6)" stroke-width="4.5" stroke-linecap="round"/>'+
  '<path d="M16 8h32v10c0 12-7 19-16 19S16 30 16 18z" fill="url(#pz6)" stroke="#92400e" stroke-width="1.4"/>'+
  '<path d="M28 37h8l2 8H26z" fill="url(#pz6)"/><rect x="19" y="45" width="26" height="6" rx="2" fill="url(#pz6)" stroke="#92400e" stroke-width="1.2"/>'+
  '<rect x="15" y="51" width="34" height="7" rx="2.5" fill="#7c2d12"/><rect x="25" y="53" width="14" height="3" rx="1" fill="#fbbf24"/>'+
  '<path d="M32 14l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z" fill="#fff7c2" stroke="#b45309" stroke-width=".8"/>'+
  '<path d="M21 12v8" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>'+
  przSpark(53,8,.7,.5)+przSpark(10,46,.45,1.4),
  /* 7. marvarid */
  '<defs><radialGradient id="pz7" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#f1f5f9"/><stop offset=".8" stop-color="#cbd5e1"/><stop offset="1" stop-color="#94a3b8"/></radialGradient>'+
   '<radialGradient id="pz7b" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e9d5ff" stop-opacity=".9"/><stop offset="1" stop-color="#e9d5ff" stop-opacity="0"/></radialGradient></defs>'+
  '<ellipse cx="32" cy="56" rx="16" ry="3.5" fill="#000" opacity=".12"/>'+
  '<circle cx="32" cy="32" r="21" fill="url(#pz7)"/>'+
  '<circle cx="38" cy="40" r="12" fill="url(#pz7b)"/>'+
  '<ellipse cx="24" cy="22" rx="6.5" ry="4" fill="#fff" transform="rotate(-30 24 22)" opacity=".95"/>'+
  '<circle cx="32" cy="32" r="21" fill="none" stroke="#94a3b8" stroke-width="1"/>'+
  przSpark(50,12,.7,.3)+przSpark(14,46,.45,1.2),
  /* 8. oltin tanga */
  '<defs><linearGradient id="pz8" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f59e0b"/><stop offset="1" stop-color="#92400e"/></linearGradient></defs>'+
  '<circle cx="32" cy="34" r="23" fill="#b45309"/>'+
  '<circle cx="32" cy="31" r="23" fill="url(#pz8)" stroke="#92400e" stroke-width="1.4"/>'+
  '<circle cx="32" cy="31" r="17" fill="none" stroke="#fef3c7" stroke-width="1.6" stroke-dasharray="2.2 2.4" opacity=".9"/>'+
  '<path d="M32 19l3.5 7.2 7.9 1.1-5.7 5.6 1.4 7.8L32 37l-7.1 3.7 1.4-7.8-5.7-5.6 7.9-1.1z" fill="#fde68a" stroke="#92400e" stroke-width="1.1" stroke-linejoin="round"/>'+
  '<path d="M17 22a18 18 0 0 1 9-8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>'+
  przSpark(52,10,.7,.8),
  /* 9. chig'anoq */
  '<defs><linearGradient id="pz9" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe4d6"/><stop offset=".55" stop-color="#fb923c"/><stop offset="1" stop-color="#c2410c"/></linearGradient></defs>'+
  '<path d="M32 54L8 28c0-12 11-20 24-20s24 8 24 20z" fill="url(#pz9)" stroke="#9a3412" stroke-width="1.5" stroke-linejoin="round"/>'+
  '<path d="M32 54L14 14M32 54L23 10M32 54V8M32 54l9-44M32 54l18-40" stroke="#9a3412" stroke-width="1.2" opacity=".55"/>'+
  '<path d="M24 50h16l-3 7h-10z" fill="#ea580c" stroke="#9a3412" stroke-width="1.2" stroke-linejoin="round"/>'+
  '<path d="M14 24c3-8 9-12 15-13" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".75"/>'+

  przSpark(52,10,.65,.6),
  /* 10. gul */
  '<defs><radialGradient id="pz10" cx=".5" cy=".85" r=".9"><stop offset="0" stop-color="#9f1239"/><stop offset=".5" stop-color="#f43f5e"/><stop offset="1" stop-color="#fecdd3"/></radialGradient>'+
   '<radialGradient id="pz10c" cx=".4" cy=".4" r=".6"><stop offset="0" stop-color="#fef9c3"/><stop offset="1" stop-color="#eab308"/></radialGradient></defs>'+
  '<path d="M32 40c0 8 0 12-1 18" stroke="#15803d" stroke-width="3" stroke-linecap="round" fill="none"/>'+
  '<path d="M31 52c-8-1-13-6-14-11 7 0 12 4 14 11zM33 49c6-1 11-5 12-10-6 0-10 4-12 10z" fill="#22c55e" stroke="#15803d" stroke-width="1"/>'+
  '<g transform="translate(32 25)">'+
    [0,72,144,216,288].map(function(r){ return '<ellipse cx="0" cy="-11" rx="8" ry="12" fill="url(#pz10)" stroke="#be123c" stroke-width="1" transform="rotate('+r+')"/>'; }).join("")+
    '<circle r="6" fill="url(#pz10c)" stroke="#a16207" stroke-width="1"/>'+
    '<circle cx="-2" cy="-2" r="1" fill="#a16207"/><circle cx="2" cy="1" r="1" fill="#a16207"/><circle cx="-1" cy="2.5" r="1" fill="#a16207"/>'+
  '</g>'+
  przSpark(53,8,.6,.9)
];
/* 👤 reytingda ball ustiga bosilganda: talabaning profili — qaysi taqdimotdan necha ball olgani
   (slaydlar, vaqt, test, baho), amaliy dars baholari va jonli test sovrinlari. Ma'lumot reyting ro'yxatidagi yozuvdan olinadi */
function profOpen(x,rank){
  if(!x) return;
  var old=document.getElementById("rtProf"); if(old) old.remove();
  var tp=x.topics||{}, man=x.manual||{}, ids=[];
  (CFG.topics||[]).forEach(function(t,i){
    var y=tp[t.id]||{};
    if((+y.p||0)>0||(+y.s||0)>0||(+y.t||0)>0||(+man[t.id]||0)>0) ids.push({t:t,i:i+1,y:y,m:+man[t.id]||0});
  });
  var av=avgMark(x), auto=x.autoTotal!=null?x.autoTotal:ids.reduce(function(a,o){ return a+(+o.y.p||0); },0);
  var nk=nkOf(x), st=nsOf(x);
  var tile=function(ic,lb,v,sub){ return '<div class="rt-pft"><span>'+ic+' '+lb+'</span><b>'+v+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</div>'; };
  var rows=ids.map(function(o){
    var M=metaOf(o.t.id), y=o.y, p=Math.round((+y.p||0)*10)/10, kind=o.t.id==="m4"?T("krossvord","crossword"):o.t.id==="m5"?T("masala","tasks"):T("test","test");
    return '<tr><td><b>'+T(o.i+"-mavzu","Topic "+o.i)+'</b><small>'+esc(String(o.t.title||"").replace(/^M\d+\s*·\s*/,""))+'</small></td>'+
      '<td class="rt-pfp"><b>'+fmtP(p)+'</b><span class="rt-pfbar"><i style="width:'+Math.min(100,Math.max(0,p))+'%"></i></span></td>'+
      '<td>'+(+y.s||0)+' / '+M.slides+'</td><td>'+(y.t?hms(+y.t):"—")+'</td>'+
      '<td>'+(+y.q||0)+' / '+M.quiz+' <small>'+kind+'</small></td><td>'+mkTag(+y.b||0)+'</td>'+
      '<td>'+(o.m?mkTag(o.m)+' <small>+'+(o.m*MAN_PTS)+'</small>':'—')+'</td></tr>';
  }).join("");
  var g=el('<div class="rt-gate rt-prof" id="rtProf"><div class="rt-box">'+
    '<button type="button" class="rt-pfx" id="rtProfX" aria-label="'+T("Yopish","Close")+'">✕</button>'+
    '<div class="rt-pfh"><span class="rt-tav">'+avHtml(x,{size:54,name:nkDisp(x)})+'</span><div>'+
      '<div class="'+nsRow(st,rank)+' rt-pfname"><span class="rt-nn">'+esc(nkDisp(x))+'</span></div>'+
      '<div class="rt-pfmeta">'+(isTc&&nk?'🏷 '+esc(nk)+' · ':'')+'👥 '+esc(x.group||"—")+' · 🏆 '+rank+T("-o\'rin"," place")+'</div></div></div>'+
    '<div class="rt-pftiles">'+tile("⭐",T("Umumiy ball","Total"),fmtP(x.total||0))+
      tile("📚",T("Taqdimotlardan","From presentations"),fmtP(auto),ids.length+" "+T("ta mavzu","topics"))+
      tile("✍️",T("Amaliy dars","Practical class"),"+"+fmtP(x.manPts||0))+
      tile("⚡",T("Jonli test","Live quiz"),"+"+fmtP(x.khPts||0))+
      tile("🎓",T("O\'rtacha baho","Average mark"),av.a?(Math.round(av.a*10)/10):"—",av.n+" / "+(liveTopics().length||15)+" "+T("dars","lessons"))+'</div>'+
    (ids.length?'<div class="tw"><table class="rt-table rt-pft-t"><thead><tr><th>'+T("Taqdimot","Presentation")+'</th><th>'+T("Ball (100 dan)","Points (of 100)")+'</th><th>'+
      T("Slaydlar","Slides")+'</th><th>'+T("Vaqt","Time")+'</th><th>'+T("Test","Test")+'</th><th>'+T("Baho","Mark")+'</th><th>'+T("Amaliy","Practical")+'</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
      :'<p class="rt-note" style="text-align:center;margin:14px 0">'+T("Hali taqdimotlardan ball olinmagan.","No points from presentations yet.")+'</p>')+
    '<p class="rt-note" style="margin:10px 0 0">'+T("Har mavzu 100 ball: slaydlar 30 + o\'qish vaqti 20 + test 50. Umumiy ballga amaliy dars baholari (har baho × ","Each topic is 100 points: slides 30 + reading time 20 + test 50. The total also includes practical-class marks (each mark × ")+MAN_PTS+T(") va jonli test sovrinlari ham qo\'shiladi.",") and live-quiz prizes.")+'</p>'+
    '</div></div>');
  document.body.appendChild(g);
  var close=function(){ g.remove(); document.removeEventListener("keydown",esc1); };
  var esc1=function(e){ if(e.key==="Escape") close(); };
  document.addEventListener("keydown",esc1);
  g.addEventListener("click",function(e){ if(e.target===g) close(); });
  document.getElementById("rtProfX").onclick=close;
}
var PRIZES=[
  {n:["Oltin toj","Golden crown"],c:"#f59e0b",a:"float"},
  {n:["Olmos","Diamond"],c:"#0ea5e9",a:"glow"},
  {n:["Pushti olmos","Pink diamond"],c:"#ec4899",a:"glow"},
  {n:["Zumrad","Emerald"],c:"#10b981",a:"glow"},
  {n:["Brilliant uzuk","Diamond ring"],c:"#8b5cf6",a:"tilt"},
  {n:["Oltin kubok","Golden cup"],c:"#eab308",a:"tilt"},
  {n:["Marvarid","Pearl"],c:"#94a3b8",a:"glow"},
  {n:["Oltin tanga","Gold coin"],c:"#d97706",a:"spin"},
  {n:["Chig'anoq","Seashell"],c:"#f97316",a:"tilt"},
  {n:["Gul","Flower"],c:"#f43f5e",a:"sway"}
];
function prizeCell(i){
  var z=PRIZES[i];
  if(!z) return '<span class="rt-rank">'+(i+1)+'</span>';
  return '<div class="rt-prize" style="--pc:'+z.c+'"><svg class="rt-pz rt-a-'+z.a+'" viewBox="0 0 64 64" aria-hidden="true">'+PRZ_SVG[i]+'</svg>'+
    '<small>'+(i+1)+'. '+T(z.n[0],z.n[1])+'</small></div>';
}
/* umumiy reytingda ko'rsatilmaydigan hisoblar (masalan, o'qituvchining sinov hisobi) — RT_CFG.hideRating: [{name,surname}] */
function ratingHidden(x){
  if(independent(x)) return true;
  function nk(v){ return String(v||"").toLowerCase().replace(/[^a-z0-9\u0400-\u04ff]/g,""); }
  var n=nk(x&&x.name), s=nk(x&&x.surname);
  return (CFG.hideRating||[]).some(function(h){ return nk(h.name)===n&&nk(h.surname)===s; });
}
/* ---------- 🏷 reytingdagi nik va qator foni ----------
   Nik: talaba students/<id>/nkReq = {n, at} ga so'rov yozadi → o'qituvchi tasdiqlasa meta/nick/<id> = nik
   (meta ga faqat o'qituvchi yoza oladi). Reytingda boshqalar tasdiqlangan nikni, niki yo'qlarning esa
   ism-familiyasini ko'radi; o'qituvchi doim haqiqiy ism (+ nik) ni ko'radi.
   Qator foni: faqat reytingda 1–10-o'rinda turgan talaba ta'limga oid fonlardan birini tanlaydi —
   students/<id>/ns = {g: "eg<n>"}. 10-o'rindan tushsa fon ko'rinmaydi (tanlovi saqlanadi, top-10 ga qaytsa yana chiqadi).
   O'qituvchi istalgan talabaga fon qo'ya oladi: meta/tcg/<id> = "eg<n>" (meta ga faqat o'qituvchi yozadi) — bu fon
   o'rindan qat'i nazar doim ko'rinadi va talabaning o'z tanlovidan ustun turadi.
   O'qituvchi kartasi ham shu fonlardan birini oladi (meta/tcv/ns). Ism dizayni va ramkalar yo'q (olib tashlangan). */
var NICK={}, NICK_AT=0, TCV=null, TCG={}, TC_AV=null, TC_ME=null, NS_ED=false, NS_TAB="nk", NS_CAT="all", NS_RANK=0, NS_TOP=10, NS_CSS="", NS_G=[];
var NS_CATS=[["all","Hammasi","All"],["bk","📚 Daftar va kitob","📚 Notebooks & books"],["sc","🔬 Fan","🔬 Science"],["mt","🧮 Matematika","🧮 Maths"],
  ["bz","💼 Biznes","💼 Business"],["ac","🎓 Yutuqlar","🎓 Achievements"]];
(function(){
  var css=[], n=0;
  function svg(w,h,inner){ return 'url("data:image/svg+xml,'+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='"+w+"' height='"+h+"'>"+inner+"</svg>")+'") 0 0/'+w+'px '+h+'px'; }
  function G(uz,en,cat,bg){ var id="eg"+(++n); NS_G.push([id,uz,en,cat]); css.push(".rt-row."+id+"{background:"+bg+"}"); }
  var T2=function(f,c,a,items){ return "<g font-family='"+f+"' fill='"+c+"' fill-opacity='"+a+"'>"+items+"</g>"; };
  /* 📚 daftar va kitob */
  G("Katak daftar","Grid notebook","bk","linear-gradient(rgba(59,130,246,.2) 1px,transparent 1px) 0 0/14px 14px,linear-gradient(90deg,rgba(59,130,246,.2) 1px,transparent 1px) 0 0/14px 14px,rgba(59,130,246,.04)");
  G("Chiziqli daftar","Lined notebook","bk","linear-gradient(90deg,transparent 40px,rgba(239,68,68,.5) 40px 42px,transparent 42px),repeating-linear-gradient(180deg,transparent 0 15px,rgba(59,130,246,.25) 15px 16px),rgba(254,243,199,.18)");
  G("Kitob javoni","Bookshelf","bk",svg(120,22,"<g fill-opacity='.42'><rect x='0' y='6' width='9' height='16' fill='#dc2626'/><rect x='10' y='2' width='8' height='20' fill='#2563eb'/><rect x='19' y='8' width='11' height='14' fill='#16a34a'/><rect x='31' y='4' width='7' height='18' fill='#ca8a04'/><rect x='39' y='9' width='10' height='13' fill='#7c3aed'/><rect x='50' y='3' width='9' height='19' fill='#0d9488'/><rect x='60' y='7' width='12' height='15' fill='#ea580c'/><rect x='73' y='2' width='8' height='20' fill='#db2777'/><rect x='82' y='10' width='10' height='12' fill='#1d4ed8'/><rect x='93' y='5' width='9' height='17' fill='#15803d'/><rect x='103' y='8' width='11' height='14' fill='#b45309'/></g>").replace("0 0/120px 22px","left bottom/96px 18px repeat-x")+",rgba(253,230,138,.16)");
  G("Ochiq kitob","Open book","bk",svg(120,56,"<g fill='none' stroke='#b45309' stroke-opacity='.35' stroke-width='1.6'><path d='M20 18q14-6 28 0v24q-14-6-28 0z'/><path d='M48 18q14-6 28 0v24q-14-6-28 0z'/><path d='M26 24h14M26 30h14M54 24h14M54 30h14'/></g>")+",rgba(251,191,36,.08)");
  G("Rangli qalamlar","Coloured pencils","bk",svg(160,56,"<g transform='rotate(-24 80 28)' fill-opacity='.38'><rect x='18' y='12' width='64' height='8' fill='#ef4444'/><polygon points='82,12 93,16 82,20' fill='#fbbf24'/><rect x='56' y='34' width='64' height='8' fill='#2563eb'/><polygon points='120,34 131,38 120,42' fill='#fbbf24'/></g>")+",rgba(255,255,255,.04)");
  G("Ruchka va siyoh","Pen & ink","bk",svg(140,56,"<g fill='#1d4ed8' fill-opacity='.28'><path d='M30 10l10 22-5 4-10-22z'/><circle cx='70' cy='38' r='5'/><circle cx='82' cy='30' r='3'/><circle cx='92' cy='42' r='2.5'/><circle cx='112' cy='16' r='4'/></g>")+",rgba(59,130,246,.05)");
  G("Stikerlar","Sticky notes","bk",svg(150,56,"<g fill-opacity='.32'><rect x='12' y='10' width='22' height='22' fill='#facc15' transform='rotate(-8 23 21)'/><rect x='62' y='26' width='22' height='22' fill='#f472b6' transform='rotate(6 73 37)'/><rect x='112' y='8' width='22' height='22' fill='#4ade80' transform='rotate(-4 123 19)'/></g>")+",rgba(253,224,71,.06)");
  G("Alifbo","Alphabet","bk",svg(180,56,T2("Georgia,serif","#7c3aed",.24,"<text x='8' y='24' font-size='20'>A</text><text x='44' y='46' font-size='18'>b</text><text x='78' y='22' font-size='18'>C</text><text x='112' y='48' font-size='20'>Aa</text><text x='150' y='26' font-size='16'>Z</text>"))+",rgba(139,92,246,.05)");
  /* 🔬 fan */
  G("Atom","Atom","sc",svg(150,56,"<g fill='none' stroke='#0d9488' stroke-opacity='.32' stroke-width='1.5'><ellipse cx='34' cy='28' rx='22' ry='8'/><ellipse cx='34' cy='28' rx='22' ry='8' transform='rotate(60 34 28)'/><ellipse cx='34' cy='28' rx='22' ry='8' transform='rotate(120 34 28)'/></g><circle cx='34' cy='28' r='3.5' fill='#0d9488' fill-opacity='.45'/>")+",rgba(20,184,166,.06)");
  G("Kimyo kolbasi","Flask","sc",svg(130,56,"<g fill='none' stroke='#2563eb' stroke-opacity='.34' stroke-width='1.6'><path d='M26 8h12M29 8v14l-10 22h26l-10-22V8'/></g><g fill='#22c55e' fill-opacity='.3'><circle cx='80' cy='40' r='4'/><circle cx='92' cy='28' r='3'/><circle cx='104' cy='42' r='2.5'/></g>")+",rgba(59,130,246,.05)");
  G("DNK","DNA","sc",svg(120,56,"<g fill='none' stroke-width='1.6' stroke-opacity='.35'><path d='M0 28q15-20 30 0t30 0 30 0 30 0' stroke='#db2777'/><path d='M0 28q15 20 30 0t30 0 30 0 30 0' stroke='#2563eb'/></g>")+",rgba(236,72,153,.04)");
  G("Globus","Globe","sc",svg(140,56,"<g fill='none' stroke='#0284c7' stroke-opacity='.32' stroke-width='1.4'><circle cx='34' cy='28' r='18'/><ellipse cx='34' cy='28' rx='8' ry='18'/><path d='M16 28h36M19 19h30M19 37h30'/></g>")+",rgba(14,165,233,.06)");
  G("Bilim osmoni","Sky of knowledge","sc","radial-gradient(circle,rgba(234,179,8,.6) 1.2px,transparent 1.8px) 0 0/27px 19px,radial-gradient(circle,rgba(99,102,241,.5) 1px,transparent 1.6px) 13px 9px/31px 23px,rgba(99,102,241,.08)");
  G("Raketa","Rocket","sc",svg(150,56,"<g transform='rotate(40 40 28)' fill='#ef4444' fill-opacity='.3'><path d='M40 8q8 8 8 22h-16q0-14 8-22z'/><path d='M32 30l-6 8h6zM48 30l6 8h-6z'/></g><g fill='#f59e0b' fill-opacity='.35'><circle cx='24' cy='44' r='3'/><circle cx='16' cy='50' r='2'/></g>")+",rgba(239,68,68,.04)");
  G("G'oyalar","Ideas","sc",svg(140,56,"<g fill='#f59e0b' fill-opacity='.25' stroke='#d97706' stroke-opacity='.35' stroke-width='1.4'><circle cx='26' cy='22' r='10'/><rect x='21' y='32' width='10' height='7' rx='2'/><circle cx='96' cy='36' r='8'/><rect x='92' y='44' width='8' height='6' rx='2'/></g>")+",rgba(253,224,71,.08)");
  G("Kod","Code","sc",svg(160,56,T2("Consolas,Courier New,monospace","#16a34a",.32,"<text x='6' y='22' font-size='15'>&lt;/&gt;</text><text x='70' y='44' font-size='15'>{ }</text><text x='118' y='24' font-size='14'>01</text>"))+",rgba(22,163,74,.05)");
  /* 🧮 matematika */
  G("Formulalar","Formulas","mt",svg(220,56,T2("Georgia,serif","#2563eb",.26,"<text x='6' y='22' font-size='17'>Σ</text><text x='40' y='48' font-size='16'>√x</text><text x='84' y='24' font-size='17'>π</text><text x='112' y='50' font-size='17'>∞</text><text x='146' y='26' font-size='15'>f(x)</text><text x='192' y='48' font-size='17'>∫</text>"))+",rgba(99,102,241,.05)");
  G("Bo'r doskasi","Chalkboard","mt",svg(260,56,T2("Segoe Print,Comic Sans MS,cursive","#14532d",.34,"<text x='8' y='20' font-size='13'>a²+b²=c²</text><text x='112' y='44' font-size='13'>E=mc²</text><text x='196' y='20' font-size='13'>√16=4</text><text x='56' y='50' font-size='13'>π≈3,14</text>"))+",rgba(21,128,61,.12)");
  G("Geometriya","Geometry","mt",svg(160,56,"<g fill='none' stroke='#7c3aed' stroke-opacity='.32' stroke-width='1.5'><path d='M14 44l16-28 16 28z'/><circle cx='78' cy='28' r='13'/><rect x='112' y='16' width='24' height='24' transform='rotate(12 124 28)'/></g>")+",rgba(124,58,237,.05)");
  G("Raqamlar","Numbers","mt",svg(180,56,T2("Arial,sans-serif","#ea580c",.26,"<text x='6' y='24' font-size='18' font-weight='700'>1</text><text x='40' y='48' font-size='16' font-weight='700'>2</text><text x='74' y='22' font-size='18' font-weight='700'>3</text><text x='110' y='46' font-size='17' font-weight='700'>7</text><text x='146' y='26' font-size='18' font-weight='700'>9</text>"))+",rgba(249,115,22,.05)");
  G("Hisob-kitob","Arithmetic","mt",svg(160,56,T2("Arial,sans-serif","#0d9488",.3,"<text x='8' y='24' font-size='20'>+</text><text x='46' y='48' font-size='20'>−</text><text x='84' y='24' font-size='20'>×</text><text x='120' y='48' font-size='20'>÷</text>"))+",rgba(20,184,166,.05)");
  G("Chizg'ich","Ruler","mt","repeating-linear-gradient(90deg,rgba(161,98,7,.4) 0 1px,transparent 1px 8px) left bottom/100% 7px no-repeat,repeating-linear-gradient(90deg,rgba(161,98,7,.45) 0 1.5px,transparent 1.5px 40px) left bottom/100% 13px no-repeat,rgba(250,204,21,.1)");
  G("Shaxmat","Chess","mt","repeating-conic-gradient(rgba(71,85,105,.1) 0 25%,transparent 0 50%) 0 0/22px 22px");
  /* 💼 biznes */
  G("O'sish grafigi","Growth chart","bz",svg(200,56,"<g fill='#16a34a' fill-opacity='.14'><rect x='12' y='38' width='12' height='18'/><rect x='32' y='30' width='12' height='26'/><rect x='52' y='34' width='12' height='22'/><rect x='72' y='22' width='12' height='34'/><rect x='92' y='14' width='12' height='42'/></g><polyline points='0,50 30,40 60,44 90,28 120,30 150,16 180,20 200,8' fill='none' stroke='#16a34a' stroke-opacity='.4' stroke-width='2'/>")+",rgba(34,197,94,.05)");
  G("Tangalar","Coins","bz",svg(120,56,"<g fill='#eab308' fill-opacity='.3' stroke='#a16207' stroke-opacity='.35' stroke-width='1.2'><circle cx='22' cy='20' r='9'/><circle cx='72' cy='38' r='9'/><circle cx='104' cy='16' r='7'/></g>")+",rgba(250,204,21,.07)");
  G("Diagramma","Pie charts","bz",svg(140,56,"<g fill-opacity='.3'><path d='M30 28V12a16 16 0 0 1 14 24z' fill='#2563eb'/><path d='M30 28l14 8A16 16 0 1 1 30 12z' fill='#f59e0b'/><path d='M100 36V24a12 12 0 0 1 10 18z' fill='#16a34a'/><path d='M100 36l10 6A12 12 0 1 1 100 24z' fill='#db2777'/></g>")+",rgba(37,99,235,.04)");
  G("Startap","Startup","bz",svg(150,56,"<g fill='none' stroke='#9333ea' stroke-opacity='.32' stroke-width='1.6'><circle cx='30' cy='28' r='9'/><path d='M30 13v5M30 38v5M15 28h5M40 28h5M19 17l4 4M37 35l4 4M19 39l4-4M37 21l4-4'/></g><g fill='#9333ea' fill-opacity='.22'><circle cx='100' cy='34' r='6'/></g>")+",rgba(147,51,234,.05)");
  G("Kalkulyator","Calculator","bz",svg(120,56,"<g fill='none' stroke='#475569' stroke-opacity='.32' stroke-width='1.4'><rect x='16' y='8' width='26' height='38' rx='4'/><rect x='21' y='13' width='16' height='8'/></g><g fill='#475569' fill-opacity='.3'><circle cx='23' cy='28' r='1.6'/><circle cx='29' cy='28' r='1.6'/><circle cx='35' cy='28' r='1.6'/><circle cx='23' cy='35' r='1.6'/><circle cx='29' cy='35' r='1.6'/><circle cx='35' cy='35' r='1.6'/></g>")+",rgba(100,116,139,.06)");
  /* 🎓 yutuqlar */
  G("Bitiruv","Graduation","ac",svg(150,56,"<g fill='#6d28d9' fill-opacity='.28'><polygon points='30,12 50,20 30,28 10,20'/><rect x='21' y='23' width='18' height='8' rx='2'/><polygon points='104,28 124,36 104,44 84,36'/><rect x='95' y='39' width='18' height='8' rx='2'/></g><g stroke='#eab308' stroke-opacity='.5' stroke-width='1.4'><line x1='48' y1='20' x2='48' y2='31'/><line x1='122' y1='36' x2='122' y2='47'/></g>")+",rgba(124,58,237,.06)");
  G("Diplom","Diploma","ac",svg(140,56,"<g fill='#fde68a' fill-opacity='.45' stroke='#b45309' stroke-opacity='.35' stroke-width='1.3'><rect x='14' y='16' width='40' height='20' rx='6'/></g><g fill='#dc2626' fill-opacity='.4'><circle cx='46' cy='34' r='5'/><path d='M43 38l-2 8 5-3 5 3-2-8z'/></g>")+",rgba(251,191,36,.06)");
  G("A'lo baho","Excellent mark","ac",svg(160,56,T2("Georgia,serif","#dc2626",.3,"<text x='8' y='28' font-size='22' font-weight='700'>5</text><text x='62' y='48' font-size='18' font-weight='700'>A+</text><text x='122' y='26' font-size='20' font-weight='700'>5</text>"))+",rgba(239,68,68,.04)");
  G("Kubok","Trophy","ac",svg(130,56,"<g fill='#eab308' fill-opacity='.32' stroke='#a16207' stroke-opacity='.35' stroke-width='1.2'><path d='M22 10h20v8a10 10 0 0 1-20 0z'/><rect x='29' y='28' width='6' height='8'/><rect x='24' y='36' width='16' height='5' rx='2'/></g><g fill='#eab308' fill-opacity='.25'><circle cx='92' cy='34' r='6'/></g>")+",rgba(250,204,21,.08)");
  G("Yulduzlar","Stars","ac",svg(130,56,"<g fill='#f59e0b' fill-opacity='.32'><path d='M22 10l3.5 7.5 8 1-6 5.5 1.6 8-7.1-4-7.1 4 1.6-8-6-5.5 8-1z'/><path d='M88 26l2.6 5.4 6 .8-4.4 4.1 1.1 5.8-5.3-2.9-5.3 2.9 1.1-5.8-4.4-4.1 6-.8z'/></g>")+",rgba(245,158,11,.06)");
  G("TerDU","TerDU","ac",svg(160,56,T2("Arial,sans-serif","#15803d",.2,"<text x='8' y='24' font-size='15' font-weight='900'>TerDU</text><text x='86' y='48' font-size='15' font-weight='900'>TerDU</text>"))+",linear-gradient(90deg,rgba(21,128,61,.14),rgba(34,197,94,.05))");
  NS_CSS=css.join("\n");
})();
function nsCss(){
  if(document.getElementById("rtNsCss")) return;
  var s=document.createElement("style"); s.id="rtNsCss"; s.textContent=NS_CSS; document.head.appendChild(s);
}
function nkClean(v){ return String(v||"").replace(/[<>&"\u0000-\u001f]/g,"").replace(/\s+/g," ").trim().slice(0,20); }
function nkOf(x){ var v=NICK&&x&&NICK[x.id]; return typeof v==="string"&&v?v:""; }
function nsOk(g){ return NS_G.some(function(z){ return z[0]===g; }); }
function nsName(g){ var z=NS_G.filter(function(z){ return z[0]===g; })[0]; return z?T(z[1],z[2]):""; }
/* g — talabaning o'z tanlovi, t — o'qituvchi qo'ygan fon */
function nsOf(x){ var g=((x&&x.ns)||{}).g, t=x&&!x.tc&&TCG?TCG[x.id]:""; return {g:nsOk(g)?g:"",t:nsOk(t)?t:""}; }
/* qator klassi: o'qituvchi qo'ygan fon — doim; o'zi tanlagani — faqat 1–10-o'rinda;
   rank=0 — namuna yoki o'qituvchi kartasi (fon doim), rank<0 — o'rni yo'q */
function nsRow(st,rank){ return "rt-row"+(st.t?" "+st.t:(st.g&&(!rank||(rank>0&&rank<=NS_TOP))?" "+st.g:"")); }
function nkLoad(cb,force){
  if(!cloudOn||!BASE){ cb(); return; }
  if(!force&&Date.now()-NICK_AT<60000){ cb(); return; }
  var get=function(p){ return window.fetch(BASE+p).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }); };
  Promise.all([get("/meta/nick.json"),get("/meta/tcv.json"),get("/meta/tcg.json")]).then(function(v){ NICK=v[0]||{}; TCV=v[1]||{}; TCG=v[2]||{}; NICK_AT=Date.now(); cb(); });
}
function nkReal(x){ return ((x.name||"")+" "+(x.surname||"")).trim(); }
/* reytingdagi ko'rinadigan ism: o'qituvchi — doim haqiqiy ism, boshqalar — nik, niki yo'q bo'lsa ism-familiya */
function nkDisp(x){ return isTc?nkReal(x):(nkOf(x)||nkReal(x)); }
function nkName(x,me){
  var nk=nkOf(x);
  return '<span class="rt-nn">'+esc(nkDisp(x))+'</span>'+
    (isTc&&nk?' <span class="rt-nk-sub">🏷 '+esc(nk)+'</span>':'')+(me&&!isTc?' <span class="rt-nk-sub">('+T("siz","you")+')</span>':'');
}
/* kichik qator namunasi (tepadagi ko'rinish va tanlash oynasi) */
function nkMini(st,me,rank){
  return '<div class="'+nsRow(st,rank)+' rt-rmini"><b class="rt-rm-r">'+(me.tc?'👨‍🏫':(rank>0?rank:'#'))+'</b><span class="rt-nn">'+esc(nkDisp(me))+'</span>'+
    (me.tc?'':'<b class="rt-rm-p">'+(+me.total||0)+'</b>')+'</div>';
}
/* 👨‍🏫 o'qituvchi kartasi (reyting jadvali ustida). Fon hali tanlanmagan bo'lsa — «TerDU» */
var TC_NS0={g:"eg34"};
function tcvMe(){
  var n=String(CFG.teacherName||"").split(" ");
  return {id:"tc",tc:1,name:n[0],surname:n.slice(1).join(" "),av:TC_AV,ns:(TCV&&TCV.ns)||TC_NS0};
}
function tcCardHtml(){
  if(!cloudOn||!CFG.teacherName) return "";
  var me=TC_ME=tcvMe(), st=nsOf(me);
  return '<div class="rt-tccard"><div class="rt-tchead"><span>👨‍🏫 '+T("Fan o'qituvchisi","Course teacher")+'</span>'+
    (isTc?'<button type="button" class="btn sm" id="nkEdit">🎨 '+(NS_ED?T("Yopish","Close"):T("Fonni tanlash","Choose background"))+'</button>':'')+'</div>'+
    '<div class="'+nsRow(st,0)+' rt-tcrow"'+(isTc?' data-nkme="1" data-bc="rt-tcrow" data-rk="0"':'')+'>'+
      '<span class="rt-tav">'+avHtml(me,{size:42,name:nkReal(me)})+'</span><span class="rt-nn">'+esc(nkReal(me))+'</span>'+
      '<span class="rt-tcsub">'+T("O'qituvchi","Teacher")+'</span></div>'+
    (isTc&&NS_ED?'<div class="rt-nked" id="nkEd">'+nkEdHtml(me)+'</div>':'')+'</div>';
}
/* talaba: o'z niki va (top-10 bo'lsa) qator foni — reyting oynasi tepasida */
var NS_TABS=[["nk","🏷 Nik","🏷 Nickname"],["g","🎨 Qator foni","🎨 Row background"]];
function nkMeHtml(me,rank){
  if(!S||!approved()||!cloudOn) return "";
  me=me||{id:S.id,name:S.name,surname:S.surname};
  NS_RANK=rank||0; nsCss();
  return '<div class="rt-nkbox"><div class="rt-nkhead"><span class="rt-nk-sub">'+T("Reytingda qatoringiz shunday ko'rinadi:","Your row in the rating looks like this:")+'</span>'+
    '<button type="button" class="btn sm" id="nkEdit">'+(NS_ED?"✕ "+T("Yopish","Close"):"🏷 "+T("Nik va fon","Nickname & background"))+'</button></div>'+
    '<div id="nkPrev">'+nkMini(nsOf(me),me,NS_RANK||-1)+'</div>'+
    (NS_ED?'<div class="rt-nked" id="nkEd">'+nkEdHtml(me)+'</div>':'')+'</div>';
}
function nkEdHtml(me){
  var st=nsOf(me), nk=nkOf(me), rq=me.nkReq||{}, pend=rq.n&&!rq.rej&&rq.n!==nk, top=me.tc||(NS_RANK>=1&&NS_RANK<=NS_TOP);
  if(me.tc) NS_TAB="g";                          /* o'qituvchida nik yo'q — haqiqiy ism */
  var h='<div class="rt-nktabs">'+NS_TABS.filter(function(t){ return !(me.tc&&t[0]==="nk"); }).map(function(t){
    return '<button type="button" class="rt-nktab'+(t[0]===NS_TAB?" on":"")+'" data-t="'+t[0]+'">'+T(t[1],t[2])+(t[0]==="g"?(st.t?' 🎁':(!top?' 🔒':'')):'')+'</button>'; }).join("")+'</div>';
  if(NS_TAB==="nk"){
    h+='<p class="rt-note" style="margin:0 0 6px">'+T("Nik qo'ysangiz, reytingda boshqalar ismingiz o'rniga nikingizni ko'radi. Nik o'qituvchi tasdiqlagach paydo bo'ladi; nik qo'ymasangiz, ism-familiyangiz turadi.",
        "With a nickname, others see it in the rating instead of your name. It appears after the teacher approves it; without one your name is shown.")+'</p>'+
      '<div class="rt-khrow"><input type="text" id="nkIn" maxlength="20" placeholder="'+T("Masalan: Biznes_Sher","For example: Business_Lion")+'" value="'+esc(pend?rq.n:(nk||""))+'">'+
      '<button type="button" class="btn accent sm" id="nkSend">📨 '+T("Tasdiqqa yuborish","Send for approval")+'</button></div>'+
      '<p class="rt-note" id="nkSt" style="margin:4px 0 0;font-weight:700">'+
        (pend?"⏳ "+T("Tasdiq kutilmoqda: «","Waiting for approval: «")+esc(rq.n)+"»":(rq.rej&&rq.n?"❌ "+T("«"+esc(rq.n)+"» rad etildi — boshqa nik yozing","«"+esc(rq.n)+"» was rejected — try another"):(nk?"✅ "+T("Tasdiqlangan nik: «","Approved nickname: «")+esc(nk)+"»":"")))+'</p>';
  } else if(st.t){
    h+='<div class="rt-nslock"><b>🎁 '+T("O'qituvchi qatoringizga «"+nsName(st.t)+"» fonini qo'ygan.","The teacher gave your row the «"+nsName(st.t)+"» background.")+'</b>'+
      '<span>'+T("Bu fon reytingdagi o'rningizdan qat'i nazar doim ko'rinadi. O'qituvchi uni olib tashlasa, 1–10-o'rinda bo'lsangiz, o'zingiz tanlay olasiz.",
        "It is always shown, whatever your place. If the teacher removes it, you can choose your own while you are in the top 10.")+'</span>'+
      '<div class="rt-nsg rows rt-nsgift"><div class="rt-nso on">'+nkMini({t:st.t},me,0)+'<small>'+esc(nsName(st.t))+'</small></div></div></div>';
  } else if(!top){
    h+='<div class="rt-nslock"><b>🔒 '+T("Qator fonini faqat reytingda 1–10-o'rinda turgan talabalar qo'ya oladi.","Only students ranked 1–10 can set a row background.")+'</b>'+
      '<span>'+(NS_RANK?T("Hozir siz "+NS_RANK+"-o'rindasiz — ball yig'ib, o'ntalikka kiring! ","You are now in place "+NS_RANK+" — earn points and reach the top ten! "):"")+
      T("10-o'rindan tushsangiz, tanlagan foningiz yashiriladi va qaytsangiz yana chiqadi.","If you drop below 10th place your background is hidden, and it returns when you are back.")+'</span>'+
      '<div class="rt-nsg rows rt-nsdemo">'+NS_G.slice(0,6).map(function(z){ return '<div class="rt-nso">'+nkMini({g:z[0]},me,0)+'<small>'+T(z[1],z[2])+'</small></div>'; }).join("")+'</div></div>';
  } else {
    var L=NS_G.filter(function(z){ return NS_CAT==="all"||z[3]===NS_CAT; });
    h+='<div class="rt-nkcats">'+NS_CATS.map(function(c){
        var n=c[0]==="all"?NS_G.length:NS_G.filter(function(z){ return z[3]===c[0]; }).length;
        return '<button type="button" class="rt-nkcat'+(c[0]===NS_CAT?" on":"")+'" data-c="'+c[0]+'">'+T(c[1],c[2])+' <small>'+n+'</small></button>'; }).join("")+'</div>'+
      '<div class="rt-nsg rows">'+(NS_CAT==="all"?'<button type="button" class="rt-nso'+(st.g?"":" on")+'" data-g="">'+nkMini({g:""},me,0)+'<small>'+T("Fonsiz","No background")+'</small></button>':'')+
        L.map(function(z){ return '<button type="button" class="rt-nso'+(z[0]===st.g?" on":"")+'" data-g="'+z[0]+'">'+nkMini({g:z[0]},me,0)+'<small>'+T(z[1],z[2])+'</small></button>'; }).join("")+'</div>';
  }
  return h;
}
/* o'zgarish darhol: tepadagi namuna va jadvaldagi o'z qatori (yoki o'qituvchi kartasi) */
function nkPaint(me){
  var st=nsOf(me), pv=document.getElementById("nkPrev");
  if(pv) pv.innerHTML=nkMini(st,me,NS_RANK||-1);
  [].forEach.call(document.querySelectorAll("[data-nkme]"),function(e){ e.className=e.dataset.bc+" "+nsRow(st,+e.dataset.rk||0); });
}
function nkEdRe(me){ var e=document.getElementById("nkEd"); if(!e) return; e.innerHTML=nkEdHtml(me); nkEdBind(me); }
function nsSave(me,ns){
  me.ns=ns; nkPaint(me);
  if(me.tc){ TCV=TCV||{}; TCV.ns=ns; }
  fetch(BASE+(me.tc?"/meta/tcv/ns.json":"/students/"+S.id+"/ns.json"),{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(ns)})
    .then(function(r){ if(!r.ok) throw 0; toast(T("Saqlandi ✅","Saved ✅")); }).catch(function(){ toast(T("Saqlanmadi","Not saved")); });
}
function nkMeBind(box,me,redraw){
  var q=document.getElementById("nkEdit");
  if(q) q.onclick=function(){ NS_ED=!NS_ED; redraw(); };
  if(document.getElementById("nkEd")) nkEdBind(me);
}
function nkEdBind(me){
  var box=document.getElementById("nkEd"), q=function(id){ return document.getElementById(id); };
  var all=function(sel,fn){ [].forEach.call(box.querySelectorAll(sel),fn); };
  all(".rt-nktab",function(b){ b.onclick=function(){ NS_TAB=b.dataset.t; nkEdRe(me); }; });
  all(".rt-nkcat",function(b){ b.onclick=function(){ NS_CAT=b.dataset.c; nkEdRe(me); }; });
  all("button.rt-nso[data-g]",function(b){ b.onclick=function(){
    if(!me.tc&&(nsOf(me).t||!(NS_RANK>=1&&NS_RANK<=NS_TOP))) return;
    all(".rt-nso.on",function(o){ o.classList.remove("on"); }); b.classList.add("on");
    nsSave(me,{g:b.dataset.g});
  }; });
  if(q("nkSend")) q("nkSend").onclick=function(){
    var v=nkClean(q("nkIn").value);
    if(v.length<3){ toast(T("Nik kamida 3 ta belgidan iborat bo'lsin","The nickname must be at least 3 characters")); return; }
    this.disabled=true;
    var o={n:v,at:Date.now()};
    fetch(BASE+"/students/"+S.id+"/nkReq.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)})
      .then(function(r){ if(!r.ok) throw 0; me.nkReq=o; toast(T("Yuborildi — o'qituvchi tasdiqlashini kuting ✅","Sent — wait for the teacher's approval ✅")); nkEdRe(me); })
      .catch(function(){ toast(T("Yuborilmadi — internetni tekshiring","Not sent — check the connection")); nkEdRe(me); });
  };
}
/* 👨‍🏫 o'qituvchi: talaba qatoriga fon qo'yish (reyting jadvalidagi 🎨 tugmasi) */
function nsTcPick(x,rank,done){
  var old=document.getElementById("rtNsPk"); if(old) old.remove();
  var cat="all";
  var g=el('<div class="rt-gate rt-prof rt-nspk" id="rtNsPk"><div class="rt-box">'+
    '<button type="button" class="rt-pfx" id="rtNsPkX" aria-label="'+T("Yopish","Close")+'">✕</button>'+
    '<h3 style="margin:0 40px 4px 0">🎨 '+T("Qator foni","Row background")+': '+esc(nkReal(x))+'</h3>'+
    '<p class="rt-note" style="margin:0 0 10px">'+(rank?'🏆 '+rank+T("-o\'rin · "," place · "):'')+
      T("Siz qo'ygan fon talabaning o'rnidan qat'i nazar doim ko'rinadi va uning o'z tanlovidan ustun turadi.",
        "The background you set is always shown, whatever the student's place, and overrides the student's own choice.")+'</p>'+
    '<div id="rtNsPkB"></div></div></div>');
  function body(){
    var st=nsOf(x), L=NS_G.filter(function(z){ return cat==="all"||z[3]===cat; });
    document.getElementById("rtNsPkB").innerHTML=
      (st.g?'<p class="rt-note" style="margin:0 0 8px">'+T("Talabaning o'z tanlovi: «","The student's own choice: «")+esc(nsName(st.g))+'»'+
        (st.t?'':(rank>0&&rank<=NS_TOP?'':T(" (11-o'rindan pastda — ko'rinmaydi)"," (below 10th place — hidden)")))+'</p>':'')+
      '<div class="rt-nkcats">'+NS_CATS.map(function(c){
        var n=c[0]==="all"?NS_G.length:NS_G.filter(function(z){ return z[3]===c[0]; }).length;
        return '<button type="button" class="rt-nkcat'+(c[0]===cat?" on":"")+'" data-c="'+c[0]+'">'+T(c[1],c[2])+' <small>'+n+'</small></button>'; }).join("")+'</div>'+
      '<div class="rt-nsg rows">'+(cat==="all"?'<button type="button" class="rt-nso'+(st.t?"":" on")+'" data-g="">'+nkMini({g:""},x,0)+'<small>'+
        T("O'qituvchi foni yo'q","No teacher background")+'</small></button>':'')+
        L.map(function(z){ return '<button type="button" class="rt-nso'+(z[0]===st.t?" on":"")+'" data-g="'+z[0]+'">'+nkMini({t:z[0]},x,0)+'<small>'+T(z[1],z[2])+'</small></button>'; }).join("")+'</div>';
    [].forEach.call(g.querySelectorAll(".rt-nkcat"),function(b){ b.onclick=function(){ cat=b.dataset.c; body(); }; });
    [].forEach.call(g.querySelectorAll("button.rt-nso[data-g]"),function(b){ b.onclick=function(){
      var v=b.dataset.g||null, o={}, prev=TCG[x.id];
      o["meta/tcg/"+x.id]=v;
      if(v) TCG[x.id]=v; else delete TCG[x.id];
      body(); done();
      fetch(BASE+"/.json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)})
        .then(function(r){ if(!r.ok) throw 0; toast(v?T("Fon qo'yildi ✅","Background set ✅"):T("O'qituvchi foni olib tashlandi","Teacher background removed")); })
        .catch(function(){ if(prev) TCG[x.id]=prev; else delete TCG[x.id]; body(); done();
          toast(T("Saqlanmadi — Google bilan kirganingizni tekshiring","Not saved — check that you are signed in with Google")); });
    }; });
  }
  document.body.appendChild(g); nsCss(); body();
  var close=function(){ g.remove(); document.removeEventListener("keydown",esc1); };
  var esc1=function(e){ if(e.key==="Escape") close(); };
  document.addEventListener("keydown",esc1);
  g.addEventListener("click",function(e){ if(e.target===g) close(); });
  document.getElementById("rtNsPkX").onclick=close;
}
/* o'qituvchi: nik so'rovlari (Talabalar bo'limida) */
function nkPending(list){ return (list||[]).filter(function(x){ var r=x.nkReq||{}; return (x.status||"")==="ok"&&r.n&&!r.rej&&r.n!==nkOf(x); }); }
function nkTcRender(okl){
  var box=document.getElementById("nkTc"); if(!box) return;
  nkLoad(function(){
    var pend=nkPending(okl), have=(okl||[]).filter(function(x){ return nkOf(x); });
    var used={}; have.forEach(function(x){ used[nkOf(x).toLowerCase()]=x.id; });
    box.innerHTML='<div class="rt-sec rt-nktc"><h4>🏷 '+T("Nik so'rovlari","Nickname requests")+' <span class="rt-badge">'+pend.length+'</span></h4>'+
      (pend.length?'<div class="tw"><table class="rt-table"><tbody>'+pend.map(function(x){
        var dup=used[nkClean(x.nkReq.n).toLowerCase()];
        return '<tr><td><b>'+esc(x.surname+" "+x.name)+'</b><br><span class="rt-note">'+esc(x.group||"")+'</span></td><td>→ <b>«'+esc(nkClean(x.nkReq.n))+'»</b>'+
          (dup&&dup!==x.id?' <span class="rt-note" style="color:var(--red)">⚠️ '+T("bu nik band","already taken")+'</span>':'')+(nkOf(x)?'<br><span class="rt-note">'+T("hozirgi: ","current: ")+esc(nkOf(x))+'</span>':'')+'</td>'+
          '<td style="white-space:nowrap"><button type="button" class="btn accent sm nk-ok" data-id="'+esc(x.id)+'">✅ '+T("Tasdiqlash","Approve")+'</button> '+
          '<button type="button" class="btn warn sm nk-no" data-id="'+esc(x.id)+'">❌ '+T("Rad etish","Reject")+'</button></td></tr>'; }).join("")+'</tbody></table></div>'
        :'<p class="rt-note">'+T("Yangi nik so'rovi yo'q.","No new nickname requests.")+'</p>')+
      (have.length?'<details style="margin-top:8px"><summary class="rt-note" style="cursor:pointer">'+T("Tasdiqlangan niklar","Approved nicknames")+' ('+have.length+')</summary><div class="rt-nkall">'+
        have.map(function(x){ return '<span class="rt-gchip">'+esc(x.surname+" "+x.name)+' → <b>'+esc(nkOf(x))+'</b> <button type="button" class="nk-del" data-id="'+esc(x.id)+'" title="'+T("Bekor qilish","Remove")+'">✕</button></span>'; }).join("")+'</div></details>':'')+
      '<p class="rt-note" style="margin-top:6px">'+T("Reytingda talabalar nik qo'yganlarni nik bilan, qolganlarni ism-familiyasi bilan ko'radi. Siz doim haqiqiy ism va nikni ko'rasiz.","In the rating students see nicknames where approved and real names otherwise. You always see real names and nicknames.")+'</p></div>';
    var byId={}; (okl||[]).forEach(function(x){ byId[x.id]=x; });
    function act(b,o,msg){ b.disabled=true;
      fetch(BASE+"/.json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)})
        .then(function(r){ if(!r.ok) throw 0; toast(msg); nkLoad(function(){ nkTcRender(okl); tcTabsBadge(); },true); })
        .catch(function(){ b.disabled=false; toast(T("Saqlanmadi — Google bilan kirganingizni tekshiring","Not saved — check that you are signed in with Google")); }); }
    [].forEach.call(box.querySelectorAll(".nk-ok"),function(b){ b.onclick=function(){ var x=byId[b.dataset.id], o={}; o["meta/nick/"+x.id]=nkClean(x.nkReq.n); NICK[x.id]=o["meta/nick/"+x.id]; act(b,o,T("Tasdiqlandi ✅","Approved ✅")); }; });
    [].forEach.call(box.querySelectorAll(".nk-no"),function(b){ b.onclick=function(){ var x=byId[b.dataset.id], o={}; o["students/"+x.id+"/nkReq/rej"]=Date.now(); x.nkReq.rej=o["students/"+x.id+"/nkReq/rej"]; act(b,o,T("Rad etildi","Rejected")); }; });
    [].forEach.call(box.querySelectorAll(".nk-del"),function(b){ b.onclick=function(){ if(!confirm(T("Bu nik bekor qilinsinmi?","Remove this nickname?"))) return; var o={}; o["meta/nick/"+b.dataset.id]=null; delete NICK[b.dataset.id]; act(b,o,T("Bekor qilindi","Removed")); }; });
  });
}
function tcTabsBadge(){
  var b=document.querySelector('.rt-stab[data-p="stu"]'); if(!b) return;
  var n=(tcList||[]).filter(function(x){ return (x.status||"pending")==="pending"; }).length+nkPending(tcList).length, bd=b.querySelector(".rt-sbd");
  if(n){ if(!bd){ bd=document.createElement("span"); bd.className="rt-sbd"; b.appendChild(bd); } bd.textContent=n; } else if(bd) bd.remove();
}
var TOP_G=""; try{ TOP_G=localStorage.getItem("terdu_topg")||""; }catch(e){}
function renderTop(){
  var box=document.getElementById("rtTop");
  if(independent(S)&&!isTc){ box.innerHTML=""; return; }
  box.innerHTML='<p style="color:var(--muted)">'+T("Yuklanmoqda…","Loading…")+'</p>';
  function draw(list){
    nsCss();
    list.sort(function(a,b){ return (b.total||0)-(a.total||0); });
    var cur=CFG.topic||"m0";
    /* 👥 guruh filtri: talaba — «Hammasi» yoki o'z guruhi; o'qituvchi — istalgan guruh. O'rin guruh ichida sanaladi,
       qator foni (top-10) va sovrinlar esa umumiy o'rin bo'yicha qoladi */
    var rk={}; list.forEach(function(x,i){ rk[x.id]=i+1; });
    var gcnt={}; list.forEach(function(x){ var g=gkey(x.group); if(g) gcnt[g]=(gcnt[g]||0)+1; });
    var myG=S&&S.group?gkey(S.group):"", gsel=TOP_G;
    if(gsel&&!(isTc?gcnt[gsel]:gsel===myG)) gsel="";
    var view=gsel?list.filter(function(x){ return gkey(x.group)===gsel; }):list;
    var gChips=(isTc?Object.keys(gcnt).sort():(myG&&gcnt[myG]?[myG]:[]));
    var filt=gChips.length?'<div class="rt-topf"><button type="button" class="rt-gchip rt-topg'+(gsel?"":" on")+'" data-g="">🌐 '+T("Hammasi","Everyone")+' <span class="rt-badge">'+list.length+'</span></button>'+
      gChips.map(function(g){ return '<button type="button" class="rt-gchip rt-topg'+(gsel===g?" on":"")+'" data-g="'+esc(g)+'">👥 '+(isTc?"":T("Mening guruhim · ","My group · "))+esc(g)+' <span class="rt-badge">'+gcnt[g]+'</span></button>'; }).join("")+'</div>':'';
    var rows=view.map(function(x,j){
      var i=rk[x.id]-1, m=gsel?'<span class="rt-rank">'+(j+1)+'</span><small class="rt-rk-all">'+T("umumiy ","overall ")+(i+1)+'</small>':prizeCell(i), pc=gsel?null:PRIZES[i];
      var av=avgMark(x), nt=liveTopics().length||15;
      var me=S&&x.id===S.id, bc=(me?"me ":"")+(pc?"rt-ptop rt-p"+(i+1):""), bs=pc?"--pc:"+pc.c+";":"";
      return '<tr class="'+bc+' '+nsRow(nsOf(x),i+1)+'"'+(bs?' style="'+bs+'"':'')+(me&&!isTc?' data-nkme="1" data-bc="'+bc+'" data-rk="'+(i+1)+'"':'')+'><td class="rt-medal">'+m+'</td><td><span class="rt-tav">'+avHtml(x,{size:28,name:nkDisp(x)})+'</span>'+nkName(x,me)+
        '</td><td>'+esc(x.group)+'</td><td><button type="button" class="rt-pts" data-i="'+i+'" title="'+T("Mavzular bo\'yicha ballari","Points by topic")+'">'+(x.total||0)+' <span>›</span></button></td>'+
        '<td title="'+T("o\'rtacha baho","average mark")+'" data-l="'+T("baho","mark")+'">'+mkTag(av.a?+av.a.toFixed(1):0)+'</td>'+
        '<td data-l="'+T("dars","lessons")+'">'+av.n+' / '+nt+'</td>'+
        (isTc?'<td class="rt-tcb"><button type="button" class="btn rt-nsb" data-i="'+i+'" title="'+T("Qator fonini tanlash","Choose the row background")+'">🎨</button>'+
          '<button class="btn rt-del" data-id="'+esc(x.id)+'" data-nm="'+esc(x.name+" "+x.surname)+
          '" title="'+T("Reytingdan o\'chirish","Remove from the rating")+'">🗑</button></td>':'')+'</tr>';
    }).join("");
    var meX=S&&list.filter(function(x){ return x.id===S.id; })[0], meR=meX?list.indexOf(meX)+1:0;
    box.innerHTML=(isTc?'':nkMeHtml(meX,meR))+tcCardHtml()+filt+(gsel?'<p class="rt-note rt-topgn">👥 '+T("<b>"+esc(gsel)+"</b> guruhi reytingi — o'rin guruh ichida, «umumiy» — butun reytingdagi o'rni.","Ranking of group <b>"+esc(gsel)+"</b> — places within the group, «overall» — place in the whole ranking.")+'</p>':'')+
      '<div class="tw"><table class="rt-table rt-topt'+(isTc?' tc':'')+'"><thead><tr><th>#</th><th>'+T("Talaba","Student")+'</th><th>'+
      T("Guruh","Group")+'</th><th>'+T("Ball","Points")+'</th><th>'+T("O\'rtacha baho","Average")+'</th><th>'+
      T("Baholangan dars","Lessons marked")+'</th>'+(isTc?'<th></th>':'')+'</tr></thead><tbody>'+
      (rows||'<tr><td colspan="7">'+T("Hozircha ro\'yxat bo\'sh.","The list is empty for now.")+'</td></tr>')+'</tbody></table></div>'+
      (isTc?'<p class="rt-note">🎨 '+T("— talaba qatoriga fon qo\'yish (o\'rnidan qat\'i nazar ko\'rinadi). ","— set a row background for a student (shown whatever the place). ")+
        '🗑 '+T("— talabani reytingdan butunlay o\'chirish.","— delete a student from the rating completely.")+'</p>':'')+
      (cloudOn?'':'<p class="rt-note">⚠️ '+T(
        "Umumiy reyting hali ulanmagan — hozir faqat sizning natijangiz ko\'rinadi.",
        "The shared rating is not connected yet — only your own result is shown.")+'</p>');
    box.querySelectorAll(".rt-pts").forEach(function(b2){ b2.onclick=function(){ profOpen(list[+b2.dataset.i],+b2.dataset.i+1); }; });
    box.querySelectorAll(".rt-topg").forEach(function(b2){ b2.onclick=function(){
      TOP_G=b2.dataset.g; try{ localStorage.setItem("terdu_topg",TOP_G); }catch(e){} draw(list); }; });
    box.querySelectorAll(".rt-nsb").forEach(function(b2){
      b2.onclick=function(){ var i=+b2.dataset.i, x=list[i];
        nsTcPick(x,i+1,function(){ var tr=b2.closest("tr"); if(tr) tr.className=tr.className.replace(/\s*\brt-row\b.*$/,"")+" "+nsRow(nsOf(x),i+1); }); };
    });
    box.querySelectorAll(".rt-del").forEach(function(b2){
      b2.onclick=function(){ tcDel(b2.dataset.id,b2.dataset.nm,renderTop); };
    });
    if(!isTc&&meX) nkMeBind(box,meX,function(){ draw(list); });
    if(isTc&&TC_ME) nkMeBind(box,TC_ME,function(){ draw(list); });
  }
  cloudList(function(a){ nkLoad(function(){
    /* o'qituvchi kartasidagi rasm — o'qituvchining (reytingda yashirilgan) talaba hisobidagi avatar */
    var tn=String(CFG.teacherName||"").toLowerCase();
    (a||[]).forEach(function(x){ if(tn&&nkReal(x).toLowerCase()===tn&&x.av!=null) TC_AV=x.av; });
    /* tasdiq kutayotgan va bloklanganlar reytingda ko'rinmaydi */
    if(a) a=a.filter(function(x){ return (x.status||"pending")==="ok"&&!ratingHidden(x); });
    if(a&&a.length) draw(a);
    else draw((S&&approved()&&!ratingHidden(S))?[{id:S.id,name:S.name,surname:S.surname,group:S.group,
      total:P.total,status:"ok",topics:topicSummary()}]:[]);
  }); },true);
}

function renderMe(){
  var box=document.getElementById("rtMe"); if(!S) return;
  if(independent(S)){ box.innerHTML=readingHtml(); return; }
  if(HOME){ var av0=avgMark({topics:topicSummary()});
    box.innerHTML='<div class="rt-grid"><div class="rt-card"><span>'+T("Umumiy ball","Total points")+'</span><b>'+fmtP(P.total)+'</b></div>'+
      '<div class="rt-card"><span>'+T("O\'rtacha baho","Average mark")+'</span><b>'+(av0.a?(Math.round(av0.a*10)/10):"—")+'</b></div>'+
      '<div class="rt-card"><span>⚡ '+T("Jonli test ballari","Live quiz points")+'</span><b>+'+fmtP(+P.kh||0)+'</b></div></div>'+
      '<h3 style="margin:18px 0 8px;font-size:15px">'+T("Barcha mavzular","All topics")+'</h3>'+myTopics(); return; }
  var id=CFG.topic||"m0", t=topicObj(), m=markOf(id,t);
  var pct=Math.round(m.z*100);
  box.innerHTML=(!AV_ON?'':'<div class="rt-mehead"><button type="button" class="rt-meav" title="'+T("Avatarni o'zgartirish","Edit avatar")+'">'+avHtml(S,{size:72})+'</button>'+
      '<div><b>'+esc(S.name+" "+S.surname)+'</b><span>'+esc(S.group||"")+'</span></div></div>')+
    '<div class="rt-mark b'+m.b+'"><div class="n">'+(m.b||"—")+'</div>'+
      '<div class="t"><b>'+T("Shu dars uchun baho","Mark for this lesson")+'</b>'+
      '<span>'+(m.b?markName(m.b):T("hali yetarli ish bajarilmadi","not enough work yet"))+' · '+pct+'%</span></div></div>'+
    '<div class="rt-grid" style="margin-top:12px">'+
    '<div class="rt-card"><span>'+T("Ko\'rilgan slayd","Slides viewed")+'</span><b>'+m.seen+" / "+m.sn+'</b></div>'+
    '<div class="rt-card"><span>'+T("O\'qishga sarflangan vaqt","Time spent reading")+'</span><b style="font-size:19px">'+hms(m.sec)+'</b></div>'+
    '<div class="rt-card"><span>'+T("To\'g\'ri javoblar","Correct answers")+'</span><b>'+m.q+" / "+m.qn+'</b></div>'+
    '<div class="rt-card"><span>'+T("Umumiy ball","Total points")+'</span><b>'+fmtP(P.total)+'</b></div>'+
    (manPts(P.man)?'<div class="rt-card"><span>✍️ '+T("O\'qituvchi baholari","Teacher\'s marks")+'</span><b>+'+fmtP(manPts(P.man))+'</b></div>':'')+
    '<div class="rt-card"><span>⚡ '+T("Jonli test ballari","Live quiz points")+'</span><b>+'+fmtP(+P.kh||0)+'</b></div>'+
    '</div>'+khMineHtml()+
    '<h3 style="margin:18px 0 8px;font-size:15px">'+T("Baho nimalardan chiqadi?","How is the mark made up?")+'</h3>'+
    part(T("Slaydlarni ko\'rish","Slides viewed"),m.rd,30)+
    part(T("O\'qishga sarflangan vaqt","Time spent reading"),m.tm,20)+
    part(T("Test natijasi","Test result"),m.ts,m.qw)+
    (m.tw?part(T("🎨 Logotip topshirig\'i (o\'qituvchi bahosi)","🎨 Logo assignment (teacher\'s mark)"),m.tkp/m.tw,m.tw):'')+
    '<div class="rt-sec" style="margin-top:10px"><h4>📏 '+T("Ball qoidalari (har mavzu — 100 ball)","Scoring rules (each topic — 100 points)")+'</h4>'+
    '<p class="rt-note" style="margin:0;line-height:1.7">'+T(
      "🕐 <b>20 ball</b> — taqdimotni faol o\'qish vaqti: <b>1 soat</b> va undan ko\'p = to\'liq 20 ball, kamroq bo\'lsa ulushiga qarab (30 daqiqa = 10 ball). Vaqt faqat sahifa ekranda ochiq turganda va siz so\'nggi 5 daqiqada biror harakat qilgan bo\'lsangiz sanaladi.<br>"+
      "📑 <b>30 ball</b> — ko\'rilgan slaydlar ulushi (hammasi ko\'rilsa — 30 ball).<br>"+
      "📝 <b>"+m.qw+" ball</b> — testdagi to\'g\'ri javoblar ulushi. Test faqat dastlabki 2 urinishda ball beradi.<br>"+
      (m.tw?"🎨 <b>"+m.tw+" ball</b> — logotip topshirig\'i: o\'qituvchi ishingizni ko\'rib, 0–"+m.tw+" ball qo\'yadi.<br>":"")+
      "✍️ O\'qituvchi amaliy darsda qo\'ygan baho umumiy reytingga qo\'shimcha ball beradi (o\'rtacha bahoga kirmaydi): har bir baho × "+MAN_PTS+" ball (masalan, 5 = +"+(5*MAN_PTS)+" ball).<br>"+
      "⚡ Kundalik <b>jonli testda</b> 1–3-o\'rin (20 kishidan ko\'p bo\'lsa 1–5-o\'rin) egallasangiz, umumiy reytingga +5, +4, +3 (+2, +1) ball qo\'shiladi.<br>"+
      "📂 Ball o\'qituvchi mavzuni ochgan haftaning <b>yakshanba kuni 23:59</b> gacha beriladi; keyin mavzu 📖 o\'qish rejimida (o\'qish mumkin, ball berilmaydi).<br>"+
      "🔒 Har bir slayd va savol <b>faqat bir marta</b> hisoblanadi: nechta brauzer yoki telefondan kirsangiz ham ballaringiz bitta hisobda jamlanadi, qayta berilmaydi va yo\'qolmaydi.",
      "🕐 <b>20 points</b> — active reading time: <b>1 hour</b> or more = the full 20, less gives a proportional share (30 minutes = 10). Time counts only while the page is on screen and you have done something in the last 5 minutes.<br>"+
      "📑 <b>30 points</b> — the share of slides viewed (all slides = 30).<br>"+
      "📝 <b>"+m.qw+" points</b> — the share of correct test answers. The test gives points only in the first 2 attempts.<br>"+
      (m.tw?"🎨 <b>"+m.tw+" points</b> — the logo assignment: the teacher reviews your work and gives 0–"+m.tw+" points.<br>":"")+
      "✍️ Marks the teacher gives in the practical class add bonus points to the overall rating (they do not count in the average mark): each mark × "+MAN_PTS+" points (e.g. 5 = +"+(5*MAN_PTS)+").<br>"+
      "⚡ Taking 1st–3rd place in the daily <b>live quiz</b> (1st–5th with more than 20 players) adds +5, +4, +3 (+2, +1) points to your overall rating.<br>"+
      "📂 Points are given until <b>23:59 on Sunday</b> of the week the teacher opens the topic; after that the topic is in 📖 reading mode (you can read, no points).<br>"+
      "🔒 Every slide and question counts <b>only once</b>: whichever browsers or phones you use, your points are combined in one account — never given twice and never lost.")+'</p></div>'+
    '<h3 style="margin:18px 0 8px;font-size:15px">'+T("Baholash shkalasi","Marking scale")+'</h3>'+
    '<div class="rt-scale">'+[[5,"90–100%"],[4,"75–89%"],[3,"60–74%"],[2,"40–59%"],[1,"0–39%"]].map(function(x){
      return '<span class="rt-mk b'+x[0]+'">'+x[0]+'</span> '+x[1];
    }).join(' &nbsp;·&nbsp; ')+'</div>'+
    '<h3 style="margin:18px 0 8px;font-size:15px">'+T("Barcha mavzular","All topics")+'</h3>'+
    myTopics()+
    '<p class="rt-note">'+esc(S.name)+" "+esc(S.surname)+" · "+esc(S.group)+
      ' <button class="btn" style="padding:4px 10px;font-size:12px;margin-left:6px" '+
      'onclick="var t=document.querySelector(\'.rt-tab[data-p=cv]\'); if(t) t.click();">✏️ '+
      T("Guruhni o'zgartirish","Change group")+'</button></p>';
}
function part(name,v,w){
  var pc=Math.round(v*100);
  return '<div class="rt-part"><div class="row2"><span>'+esc(name)+' <i>('+w+'%)</i></span><b>'+pc+'%</b></div>'+
    '<div class="rt-bar"><i style="width:'+pc+'%"></i></div></div>';
}
function myTopics(){
  /* barcha mavzular ko'rsatiladi — hozir yopilgan mavzular ham (natija saqlanib qoladi, 🔒 belgisi bilan) */
  var list=liveTopics();
  if(!list.length) return '<p class="rt-note">'+T("Hozircha mavzu yo\'q.","No topics yet.")+'</p>';
  var rows=list.map(function(x){
    var d=P.topics[x.id]||{}, m=markOf(x.id,d), lk=!topicOpen(x), ro=!lk&&topicRead(x);
    return '<tr'+(lk?' style="opacity:.8"':'')+'><td><b>'+(lk?'🔒 ':ro?'📖 ':'')+esc(x.title)+'</b></td>'+
      '<td>'+m.seen+"/"+m.sn+'</td><td>'+m.q+"/"+m.qn+'</td><td>'+hms(m.sec)+'</td>'+
      '<td>'+(m.b?'<span class="rt-mk b'+m.b+'">'+m.b+'</span>':'—')+'</td></tr>';
  }).join("");
  return '<div class="tw"><table class="rt-table"><thead><tr><th>'+T("Mavzu","Topic")+'</th><th>'+
    T("Slayd","Slides")+'</th><th>'+T("Test","Test")+'</th><th>'+T("Vaqt","Time")+'</th><th>'+
    T("Baho","Mark")+'</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}

function renderTp(){
  var box=document.getElementById("rtTp");
  if(independent(S)){ box.innerHTML=readingHtml(); return; }
  var list=liveTopics().map(function(x){
    var mine=(P.topics[x.id]||{}), p=mine.p||0;
    var open=topicOpen(x), cur=(x.id===CFG.topic), ro=open&&topicRead(x), at=open&&!ro&&S?accLiveAt(x,S):0;
    return '<div class="rt-topic'+(open?"":" locked")+(ro?" ro":"")+'"><div style="font-size:22px">'+(ro?"📖":open?"📗":"🔒")+'</div>'+
      '<div class="t"><b>'+esc(x.title)+(cur?' · <span style="color:var(--green)">'+T("hozirgi","current")+'</span>':'')+'</b>'+
      '<span>'+(ro?T("📖 O'qish rejimi — o'qish mumkin, ball berilmaydi","📖 Reading mode — you can read it, no points"):
        open?T("Ochiq","Open")+(at?" · ⏳ "+T("ball "+accDue(at)+" gacha","points until "+accDue(at)):""):x.open?T("Guruhingiz uchun hali ochilmagan — o'qituvchi darsda ochadi","Not open for your group yet — the teacher opens it in class"):T("Yopiq — o'qituvchi darsda ochadi","Locked — the teacher will open it in class"))+
      ' · '+T("ballingiz","your points")+": "+p+'</span></div>'+
      (open&&!cur?'<a class="btn accent" href="'+x.file+'">'+T("Ochish","Open")+'</a>':'')+
      (x.pdf&&!ro&&(open||x.open)?'<a class="btn" href="'+esc(x.pdf)+'" download>📥 PDF</a>':'')+'</div>';
  }).join("");
  box.innerHTML=list+'<p class="rt-note">'+T(
    "Yopiq mavzular saytga umuman yuklanmagan — ular o'qituvchi darsni o'tgach ochiladi.",
    "Locked topics are not published on the site at all — they open once the teacher has given the lesson.")+'</p>';
}
function emailAsk(){
  if(!S||S.email||document.getElementById("rtEm")) return;
  var g=el('<div class="rt-gate" id="rtEm"><div class="rt-box">'+
    '<div style="font-size:42px;text-align:center">📧</div>'+
    '<h2 style="margin:8px 0 4px;text-align:center">'+T("Email manzilingizni qo'shing","Add your email")+'</h2>'+
    '<p style="color:var(--muted);margin-top:0;text-align:center">'+T(
      "Dars e'lonlari va topshiriqlar shu manzilga yuboriladi. Uni faqat o'qituvchi ko'radi.",
      "Class announcements and tasks are sent there. Only the teacher can see it.")+'</p>'+
    '<div class="rt-form"><label>Email<input id="emIn" type="email" inputmode="email" autocomplete="email" placeholder="ism@gmail.com"></label>'+
      '<p id="emErr" style="color:var(--red);font-weight:700;display:none;margin:0"></p>'+
      '<button class="btn accent" id="emGo" style="justify-content:center;padding:12px">'+T("Saqlash","Save")+'</button></div>'+
    '</div></div>');
  document.body.appendChild(g);
  function ok(){
    var v=document.getElementById("emIn").value.trim();
    if(!okMail(v)){ var e=document.getElementById("emErr"); e.style.display="block";
      e.textContent=T("Email manzilni to'g'ri kiriting.","Please enter a valid email address."); return; }
    S.email=v; lset(LS.stu,S); cloudSave(); cloudSetEmail(); g.remove(); toast(T("Rahmat! ✅","Thank you! ✅"));
  }
  document.getElementById("emGo").onclick=ok;
  document.getElementById("emIn").addEventListener("keydown",function(e){ if(e.key==="Enter") ok(); });
  document.getElementById("emIn").focus();
}
/* hisobdan chiqish: avval natijalar bazaga yuboriladi, keyin shu brauzerdagi hisob va yashirin kalit o'chiriladi
   (kalit o'chmasa, keyingi talaba shu brauzerda oldingi hisobga yoza olardi) */
function logout(){
  if(!S) return;
  if(!confirm(T("Hisobdan chiqasizmi? Keyin ism, familiya va parol bilan qayta kirishingiz mumkin.",
    "Log out? You can log back in later with your name, surname and password."))) return;
  try{ if(cloudOn) cloudSave(); }catch(e){}
  setTimeout(function(){
    DEAD=true; S=null;
    try{ localStorage.removeItem(LS.stu); localStorage.removeItem(LS.prog); localStorage.removeItem("terdu_sa"); }catch(e){}
    location.reload();
  },900);
}
/* "Mening baholarim": har bir mavzu bo'yicha avtomatik baho, ball va o'qituvchi qo'ygan baho */
function myJur(){
  var box=document.getElementById("myJur"); if(!box) return;
  if(independent(S)){ box.innerHTML=readingHtml(); return; }
  var man=P.man||{}, rows=(CFG.topics||[]).filter(function(t){ return P.topics[t.id]||man[t.id]; }).map(function(t){
    var x=P.topics[t.id], m=x?markOf(t.id,x):{b:0}, mv=+man[t.id]||0;
    return '<tr><td>'+esc(t.title)+'</td><td class="rt-mc">'+mkTag(m.b)+'</td><td class="rt-mc">'+fmtP(x?x.p:0)+'</td>'+
      '<td class="rt-mc">'+(mv?mkTag(mv)+' <span class="rt-note">+'+(mv*MAN_PTS)+'</span>':'—')+'</td></tr>';
  });
  box.innerHTML=rows.length
    ?'<div class="tw"><table class="rt-table"><thead><tr><th>'+T("Mavzu","Topic")+'</th><th>'+T("Baho","Mark")+'</th><th>'+T("Ball","Points")+'</th><th>✍️ '+T("O\'qituvchi","Teacher")+'</th></tr></thead><tbody>'+rows.join("")+'</tbody></table></div>'+
      '<p class="rt-note">'+T("Umumiy ball","Total points")+': <b>'+fmtP(P.total)+'</b></p>'
    :'<p class="rt-note" style="margin:0">'+T("Hali baho yo\'q.","No marks yet.")+'</p>';
}
function renderCv(){
  var box=document.getElementById("rtCv"); if(!box) return;
  if(!S){ box.innerHTML='<p class="rt-note">'+T("Avval ro'yxatdan o'ting.","Register first.")+'</p>'; return; }
  box.innerHTML=(independent(S)?'':'<div class="rt-sec" style="margin-top:0"><h4>🔔 '+T("Telefonga bildirishnoma","Phone notifications")+'</h4><div id="cvPush"></div></div>')+
    '<div class="rt-sec"><h4>👤 '+T("Shaxsiy ma'lumotlarim","My details")+'</h4>'+
      '<div class="rt-form" style="max-width:420px;margin:0">'+
        '<label>'+T("Ism","First name")+'<input id="cvN" value="'+esc(S.name)+'" disabled></label>'+
        '<label>'+T("Familiya","Surname")+'<input id="cvS" value="'+esc(S.surname)+'" disabled></label>'+
        '<p class="rt-note" style="margin:-4px 0 4px">'+T("Ism va familiya bilan hisobga kirasiz, shuning uchun ularni o\'zgartirib bo\'lmaydi.",
          "You log in with your name and surname, so they cannot be changed.")+'</p>'+
        '<p class="rt-note">'+esc(learnerLabel(S))+'</p>'+(independent(S)?'':'<label>'+T("Guruh","Group")+groupField("cvG",S.group)+'</label>')+
        '<label>'+T("Email","Email")+'<input id="cvE" type="email" inputmode="email" value="'+esc(S.email||"")+'" placeholder="ism@gmail.com"></label>'+
        '<button class="btn accent" id="cvSaveB" style="justify-content:center">💾 '+T("Saqlash","Save")+'</button>'+
        '<button class="btn" id="cvOutB" style="justify-content:center">🚪 '+T("Hisobdan chiqish","Log out")+'</button>'+
        '<p class="rt-note" style="margin:0">'+(independent(S)?T("Hisobdan chiqsangiz ham o‘qish jarayoningiz saqlanadi.","Your reading progress is kept when you log out."):T("Chiqqandan keyin shu brauzerda boshqa hisobga kirish yoki yangi ro\'yxatdan o\'tish mumkin. Ballaringiz saqlanib qoladi — qayta ism, familiya va parol bilan kirasiz.",
          "After logging out you can log in to another account or register on this browser. Your points are kept — log back in with your name, surname and password."))+'</p>'+
      '</div></div>'+
    '<div class="rt-sec"><h4>📋 '+(independent(S)?T("Mening o‘qishim","My learning"):T("Mening baholarim","My marks"))+'</h4>'+
      '<div id="myJur"><p class="rt-note" style="margin:0">'+T("Yuklanmoqda…","Loading…")+'</p></div></div>';
  document.getElementById("cvOutB").onclick=logout;
  myJur();
  if(!independent(S)) pushBox(document.getElementById("cvPush"),"cv");      /* 🔔 bildirishnoma holati va yoqish */
  document.getElementById("cvSaveB").onclick=function(){
    var n=document.getElementById("cvN").value.trim(), sn=document.getElementById("cvS").value.trim(),
        g=independent(S)?"":document.getElementById("cvG").value.trim(), em=document.getElementById("cvE").value.trim();
    if(n.length<2||sn.length<2||(!independent(S)&&!g)){ toast(T("Maydonlarni to'ldiring","Fill in the fields")); return; }
    if(em&&!okMail(em)){ toast(T("Email noto'g'ri","Invalid email")); return; }
    var emCh=(em!==(S.email||""));
    S.group=g; S.email=em; lset(LS.stu,S); cloudSave(true); if(emCh) cloudSetEmail();
    chipUpdate();
    var pending=document.querySelector("#rtWait .rt-card .rt-note");
    if(pending) pending.textContent=T("Guruh","Group")+": "+g+(em?" · "+em:"");
    toast(T("Saqlandi ✅","Saved ✅"));
  };
}


/* ---------- guruh va sana yordamchilari ---------- */
function today(){ var d=new Date(); return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2); }
function dfmt(d){
  var m=/^(\d{4})-(\d\d)-(\d\d)(?:-y(\d\d)(\d\d))?$/.exec(String(d||""));       /* "2026-10-11-y1500" — Yozuv Marafoni poygasi kaliti */
  return m?(m[3]+"."+m[2]+"."+m[1]+(m[4]?" ⌨️ "+m[4]+":"+m[5]:"")):String(d||"");
}
function gkey(g){ return String(g||"\u2014").trim().replace(/\s+/g," ").slice(0,60)||"\u2014"; }
/* "ap-123", "Ap_123" kabi yozilishlarni ro'yxatdagi to'g'ri guruh nomiga solishtirish uchun */
function normG(g){ return String(g||"").toUpperCase().replace(/[^A-Z0-9]/g,""); }
/* ro'yxatdagi guruhlar (CFG.groups) bilan bir xil, lekin boshqacha yozilgan guruhlarni topadi */
function strayGroups(okl){
  var canon={}; (CFG.groups||[]).forEach(function(g){ canon[normG(g)]=g; });
  var out=[];
  groupsOf(okl).forEach(function(G){
    var right=canon[normG(G.g)]||(CFG.groupRenames||{})[G.g];   /* adashib yozilgan nom (masalan T-232 → T-223) */
    if(right&&right!==G.g) out.push({from:G.g,to:right,list:G.list});
  });
  return out;
}
/* 🔤 o'qituvchi ro'yxatlari alifbo tartibida: ism (yoki familiya) bo'yicha — o'qituvchi tanlaydi, brauzerda eslab qolinadi.
   Ism-familiya ham shu tartibda yoziladi (familiya bo'yicha bo'lsa — «Familiya Ism») */
var NM_SORT="n"; try{ NM_SORT=localStorage.getItem("terdu_nmsort")==="s"?"s":"n"; }catch(e){}
function nmKey(v){ return String(v||"").toLowerCase().replace(/[ʻʼ'‘’`]/g,"").trim(); }
function nmFull(x){ return NM_SORT==="s"?((x.surname||"")+" "+(x.name||"")).trim():((x.name||"")+" "+(x.surname||"")).trim(); }
function nmCmp(a,b){
  var f=NM_SORT==="s"?["surname","name"]:["name","surname"];
  for(var i=0;i<2;i++){ var c=nmKey(a[f[i]]).localeCompare(nmKey(b[f[i]]),"uz"); if(c) return c; }
  return 0;
}
function nmSortHtml(){
  return '<div class="rt-nmsort"><span>🔤 '+T("Alifbo tartibi:","Alphabetical by:")+'</span>'+
    '<button type="button" class="rt-gchip rt-nms'+(NM_SORT==="n"?" on":"")+'" data-v="n">'+T("Ism bo'yicha","First name")+'</button>'+
    '<button type="button" class="rt-gchip rt-nms'+(NM_SORT==="s"?" on":"")+'" data-v="s">'+T("Familiya bo'yicha","Surname")+'</button></div>';
}
function groupsOf(list){
  var by={}, out=[];
  list.forEach(function(x){ var g=gkey(x.group); (by[g]=by[g]||[]).push(x); });
  Object.keys(by).sort().forEach(function(g){
    by[g].sort(nmCmp);
    out.push({g:g,list:by[g]});
  });
  return out;
}
/* guruhlarni alohida bosiladigan kvadratchalar qilib ko'rsatadi — bosilganda o'sha guruh ochiladi/yopiladi */
function groupTiles(groups,openMap,prefix){
  if(!groups.length) return "";
  return '<div class="rt-gtiles">'+groups.map(function(G){
    var on=!!openMap[G.g];
    return '<button type="button" class="rt-gtile'+(on?" on":"")+'" data-p="'+esc(prefix)+'" data-g="'+esc(G.g)+'">'+
      '<span class="ic">👥</span><b>'+esc(G.g)+'</b><span class="rt-badge">'+G.list.length+'</span></button>';
  }).join("")+'</div>';
}
function dl(name,txt){
  var a=document.createElement("a");
  a.href="data:text/csv;charset=utf-8,"+encodeURIComponent(txt); a.download=name;
  document.body.appendChild(a); a.click(); a.remove();
}


function renderTcGoogle(box){
  if(isTc&&TC_USER){
    if(box.dataset.on!=="1"){ box.dataset.on="1"; box.innerHTML='<div id="rtTcOut"></div>'; }
    tcLoad(); return;
  }
  box.dataset.on="";
  tcAuthStart();
  var st=TC_AUTH_STATE;
  box.innerHTML='<div class="rt-form" style="max-width:380px;margin:0">'+
    '<p class="rt-note" style="margin:0">🔐 '+T("O'qituvchi bo'limiga faqat o'qituvchining Google hisobi bilan kiriladi.",
      "The teacher section opens only with the teacher's Google account.")+'</p>'+
    (st==="error"?'<p style="color:var(--red);font-weight:700;margin:0">'+T("Google xizmatini yuklab bo'lmadi — internetni tekshirib, sahifani yangilang.",
      "Could not load Google sign-in — check the connection and reload the page.")+'</p>':'')+
    (TC_NOT_TEACHER?'<p style="color:var(--red);font-weight:700;margin:0" id="rtNotTc">'+esc(TC_NOT_TEACHER)+' — '+
      T("bu hisob o'qituvchi hisobi emas.","this is not the teacher's account.")+'</p>':'')+
    '<button class="btn accent" id="rtGgl" style="justify-content:center"'+(st==="ready"?'':' disabled')+'>'+
      (st==="ready"?T("Google bilan kirish","Sign in with Google"):T("Yuklanmoqda…","Loading…"))+'</button>'+
    '</div><div id="rtTcOut" style="margin-top:14px"></div>';
  var g=document.getElementById("rtGgl");
  if(g&&st==="ready") g.onclick=function(){
    g.disabled=true;
    var p=new firebase.auth.GoogleAuthProvider();
    p.setCustomParameters({prompt:"select_account"});
    FB_AUTH.signInWithPopup(p).catch(function(e){
      g.disabled=false;
      var c=(e&&e.code)||"";
      if(c==="auth/popup-closed-by-user"||c==="auth/cancelled-popup-request") return;
      toast(c==="auth/popup-blocked"?T("Brauzer oynani to'sib qo'ydi — ruxsat bering va qayta bosing","The browser blocked the window — allow pop-ups and try again")
        :c==="auth/unauthorized-domain"?T("Bu sayt Firebase'dagi ruxsat etilgan domenlar ro'yxatida yo'q","This site is not in Firebase's authorised domains")
        :T("Kirib bo'lmadi","Sign-in failed")+(c?" ("+c+")":""));
    });
  };
}
function renderTc(){
  var box=document.getElementById("rtTc"); if(!box) return;
  if(fbOn()){ renderTcGoogle(box); return; }
  if(box.dataset.on==="1"){ tcLoad(); return; }
  box.innerHTML='<div class="rt-form" style="max-width:340px;margin:0"><label>'+T("O\'qituvchi kodi","Teacher code")+
    '<input id="rtCode" type="password" placeholder="••••••"></label>'+
    '<button class="btn accent" id="rtCodeGo" style="justify-content:center">'+T("Kirish","Enter")+'</button></div>'+
    '<div id="rtTcOut" style="margin-top:14px"></div>';
  document.getElementById("rtCodeGo").onclick=function(){
    var v=document.getElementById("rtCode").value;
    if(!CFG.teacher||v!==CFG.teacher){
      document.getElementById("rtTcOut").innerHTML='<p style="color:var(--red);font-weight:700">'+T("Kod noto\'g\'ri.","Wrong code.")+'</p>';
      return;
    }
    isTc=true; try{ sessionStorage.setItem("terdu_tc","1"); }catch(e){}
    tbBgBtn();
    box.dataset.on="1";
    box.innerHTML='<div id="rtTcOut"></div>';
    tcLoad();
  };
  if(isTc){ box.dataset.on="1"; box.innerHTML='<div id="rtTcOut"></div>'; tcLoad(); }
}
function tcLoad(){
  var out=document.getElementById("rtTcOut"); if(!out) return;
  if(!out.innerHTML) out.innerHTML='<p style="color:var(--muted)">'+T("Yuklanmoqda…","Loading…")+'</p>';
  cloudList(function(a){
    tcList=a&&a.length?a:(S?[{id:S.id,name:S.name,surname:S.surname,group:S.group,email:S.email,total:P.total,status:S.status||"ok",learnerType:learnerType(S),topics:topicSummary()}]:[]);
    independentList=tcList.filter(independent).sort(nmCmp); tcList=tcList.filter(function(x){ return !independent(x); });
    tcDraw();
  },true);
  khTcLoad(true);
}
function tcAct(id,st,btn){
  if(btn){ btn.disabled=true; btn.textContent="…"; }
  cloudSetStatus(id,st,function(ok){
    if(!ok){ toast(T("Xatolik — qayta urining","Error — please try again")); tcLoad(); return; }
    var who=null;
    tcList.concat(independentList).forEach(function(x){ if(x.id===id){ x.status=st; who=x; } });
    tcDraw();
    toast(st==="ok"?T("Tasdiqlandi","Approved"):st==="pending"?T("Ruxsat tiklandi","Access restored"):T("Bloklandi","Blocked"));
    if(st==="ok"&&who) okBanner(who);
  });
}
function tcRow(x,btns){
  var av=avgMark(x);
  return '<tr><td><span class="rt-tav">'+avHtml(x,{size:28})+'</span><b>'+esc(nmFull(x))+'</b>'+
      '<div style="font-size:11.5px;color:var(--muted)">'+esc(x.email||"")+
        '</div></td>'+
    '<td>'+esc(x.group)+'</td>'+
    '<td><b>'+(x.total||0)+'</b></td>'+
    '<td>'+mkTag(av.a?+av.a.toFixed(1):0)+
      '<div style="font-size:11px;color:var(--muted)">'+av.n+' '+T("dars","lessons")+'</div></td>'+
    '<td style="white-space:nowrap">'+btns+
      ' <button class="btn rt-del" data-id="'+esc(x.id)+'" data-nm="'+esc(x.name+" "+x.surname)+
      '" title="'+T("Ro\'yxatdan butunlay o\'chirish","Delete from the list")+'">\ud83d\uddd1</button></td></tr>';
}

function dupGroups(){
  var by={}, out=[];
  tcList.forEach(function(x){
    var k=((x.name||"")+" "+(x.surname||"")).toLowerCase().replace(/\s+/g," ").trim();
    (by[k]=by[k]||[]).push(x);
  });
  for(var k in by) if(by[k].length>1) out.push(by[k]);
  return out;
}
function tcDedupe(){
  var gr=dupGroups(); if(!gr.length) return;
  var kill=[], names=[];
  gr.forEach(function(a){
    a.sort(function(x,y){                       /* eng ko'p ballik, keyin eng yangisi qoladi */
      return (y.total||0)-(x.total||0) || (y.updated||y.at||0)-(x.updated||x.at||0);
    });
    names.push(a[0].name+" "+a[0].surname+" ("+(a.length-1)+")");
    kill=kill.concat(a.slice(1));
  });
  if(!confirm(T("Takroriy yozuvlar o'chirilsinmi","Delete duplicate records")+"?\n"+names.join("\n")+
     "\n\n"+T("Har biridan eng ko'p ballisi qoldiriladi.","The one with the most points is kept for each."))) return;
  kill.forEach(function(x){ cloudDrop(x.id); cloudDropPriv(x.id); });
  var ids=kill.map(function(x){return x.id;});
  tcList=tcList.filter(function(x){ return ids.indexOf(x.id)<0; });
  tcDraw(); toast(T("Tozalandi","Cleaned")+": "+kill.length);
  if(S&&ids.indexOf(S.id)>=0){ lset(LS.stu,null); setTimeout(function(){ location.reload(); },700); }
}
/* "ap-123" kabi noto'g'ri yozilgan guruhdagi hamma talabani bir yo'la to'g'ri guruhga ko'chiradi */
function tcFixGroup(from,to,list,btn){
  if(!confirm(T('"'+from+'" guruhidagi '+list.length+' ta talaba "'+to+'" guruhiga ko\'chirilsinmi?',
    'Move '+list.length+' students from "'+from+'" to "'+to+'"?'))) return;
  if(btn){ btn.disabled=true; btn.textContent="…"; }
  var left=list.length, failed=0;
  function done(){
    left--;
    if(left>0) return;
    list.forEach(function(x){ x.group=to; });
    if(S&&list.some(function(x){ return x.id===S.id; })){ S.group=to; lset(LS.stu,S); }
    toast(failed?T("Qisman bajarildi — ba'zilarida xato","Partially done — some failed")
                :T("Ko'chirildi","Moved")+": "+list.length);
    tcDraw();
  }
  list.forEach(function(x){
    if(!cloudOn||!BASE){ done(); return; }
    fetch(BASE+"/students/"+x.id+"/group.json",{method:"PUT",headers:{"Content-Type":"application/json"},
      body:JSON.stringify(to)}).then(function(r){ if(!r.ok) failed++; done(); }).catch(function(){ failed++; done(); });
  });
}
function tcDel(id,nm,after){
  if(!confirm(T("Ro\'yxatdan o\'chirilsinmi","Delete from the list")+": "+nm+"?")) return;
  cloudDrop(id); cloudDropPriv(id);
  tcList=tcList.filter(function(x){ return x.id!==id; }); independentList=independentList.filter(function(x){ return x.id!==id; });
  (after||tcDraw)(); toast(T("O\'chirildi","Deleted"));
  if(S&&S.id===id){ lset(LS.stu,null); lset(LS.prog,{total:0,topics:{},log:{}}); setTimeout(function(){ location.reload(); },700); }
}
/* ---------- 🔍 talaba ballini tekshirish ----------
   Ball talabaning o'z brauzeridan yoziladi, shuning uchun bilimli talaba konsol orqali soxta yozuv qo'shishi mumkin.
   Bu yerda har bir mavzu bo'yicha ball nimadan yig'ilgani ko'rsatiladi va sayt o'zi hech qachon yozmaydigan yozuvlar
   (noto'g'ri kalit/qiymat, imkonsiz vaqt, «tayyor» eski sonlar) qizil bilan, shubhali holatlar sariq bilan belgilanadi. */
var AUD={id:"",v:null,busy:false};
var AUD_XW=18, AUD_TASK={task0:1,task1:1,task2:1,tasks1:1,tasks2:1,tasks3:1,tasks4:1,taskk1:1,taskk2:1,taskk3:1,taskk4:1,taskt1:1,taskt2:1,taskt3:1,taskt4:1};
function audTopic(t,c,sm,st){
  c=c||{}; sm=sm||{};
  var M=metaOf(t.id), red=[], yel=[], sl=Object.keys(c.sl||{}), ac=c.ac||{}, tm=c.tm||{}, tsum=0, ndev=0, k;
  /* slaydlar: faqat slide0 … slide(N-1) */
  var badSl=sl.filter(function(x){ var m=/^slide(\d+)$/.exec(x); return !m||+m[1]>=M.slides; });
  if(badSl.length) red.push(T("mavjud bo'lmagan slayd belgilari: ","non-existent slide marks: ")+badSl.slice(0,5).join(", ")+(badSl.length>5?" …":""));
  /* test / krossvord / masala kalitlari va qiymatlari */
  var badAc=[], badVal=[], nT=0;
  for(k in ac){
    var v=+ac[k], ok=false, want=0;
    if(t.id==="m4"){ var mx=/^xw(\d+)$/.exec(k); if(mx&&+mx[1]<AUD_XW){ ok=true; want=4; } else if(k==="xwAll"){ ok=true; want=15; } }
    else if(t.id==="m5"){ if(AUD_TASK[k]){ ok=true; want=15; } }
    else { var mt=/^test(\d+)$/.exec(k); if(mt&&+mt[1]<M.quiz){ ok=true; want=5; } }
    if(!ok) badAc.push(k); else { if(v!==want) badVal.push(k+"="+ac[k]); if(k!=="xwAll") nT++; }
  }
  if(badAc.length) red.push(T("mavjud bo'lmagan savol belgilari: ","non-existent question marks: ")+badAc.slice(0,5).join(", ")+(badAc.length>5?" …":""));
  if(badVal.length) red.push(T("noto'g'ri qiymatlar: ","wrong values: ")+badVal.slice(0,4).join(", ")+(badVal.length>4?" …":""));
  /* vaqt: taymer 3 soatdan keyin to'xtaydi — bitta qurilmada undan ko'p bo'lishi mumkin emas */
  for(k in tm){ var sv=+tm[k]||0; tsum+=sv; if(sv>0) ndev++; if(sv>ACTIVE_SEC*3+120) red.push(T("imkonsiz vaqt bitta qurilmada: ","impossible time on one device: ")+hms(sv)); }
  if((+sm.t||0)>tsum+120&&!("legacy" in tm)) yel.push(T("qisqa yozuvdagi vaqt batafsilidan ko'p: ","summary time exceeds the detail: ")+hms(+sm.t)+" > "+hms(tsum));
  /* eski tizimdan qolgan «tayyor» sonlar (yangi talabada bo'lmasligi kerak) */
  if(+c.sF||+c.qF) yel.push(T("eski formatdagi tayyor sonlar: slayd ","legacy ready-made counts: slides ")+(+c.sF||0)+T(", test ",", tests ")+(+c.qF||0));
  if(!sl.length&&!Object.keys(ac).length&&(+sm.s||+sm.q)) yel.push(T("batafsil yozuvsiz qisqa son: slayd ","short counts without details: slides ")+(+sm.s||0)+T(", test ",", tests ")+(+sm.q||0));
  /* test javoblari bor, lekin test bir marta ham boshlanmagan (m4 krossvord va m5 masalalarda urinish boshqacha) */
  if(t.id!=="m4"&&t.id!=="m5"&&nT>0&&!(+c.qa)) yel.push(T("test javoblari bor, lekin test boshlangani yozilmagan","test answers exist but no test start was recorded"));
  var y=topicFromCloud(c,sm), m=markOf(t.id,y), pts=Math.round(m.z*1000)/10;
  if(m.ts>=0.8&&(y.t||0)<240&&pts>40) yel.push(T("juda tez: ","very fast: ")+hms(y.t||0)+T(" ichida test ","for test ")+Math.round(m.ts*100)+"%");
  var op=topicOpenFor(t,st);
  if(!op&&pts>0) yel.push(T("bu mavzu talabaga ochilmagan","this topic is not open to the student"));
  return {id:t.id,pts:pts,seen:m.seen,sn:M.slides,q:m.q,qn:M.quiz,t:y.t||0,qa:+c.qa||0,f:+c.f||0,dev:ndev,open:op,red:red,yel:yel};
}
function audHtml(list){
  var opts='<option value="">—</option>'+list.slice().sort(nmCmp).map(function(x){
    return '<option value="'+esc(x.id)+'"'+(x.id===AUD.id?" selected":"")+'>'+esc(nmFull(x))+' · '+esc(x.group||"")+' · '+fmtP(x.total||0)+' '+T("ball","pts")+'</option>'; }).join("");
  var h='<div class="rt-sec rt-aud"><h4>🔍 '+T("Talaba ballini tekshirish","Check a student's points")+'</h4>'+
    '<p class="rt-note" style="margin:0 0 8px">'+T("Ball nimadan yig'ilganini va sayt o'zi hech qachon yozmaydigan (qo'lda qo'shilgan) yozuvlarni ko'rsatadi.","Shows what the points are made of and any records the site itself never writes (added by hand).")+'</p>'+
    '<div class="rt-khrow"><label>'+T("Talaba","Student")+' <select id="audSel">'+opts+'</select></label></div>';
  var v=AUD.v;
  if(AUD.busy) return h+'<p class="rt-note">'+T("Yuklanmoqda…","Loading…")+'</p></div>';
  if(!v) return h+'</div>';
  var R=v.rows, nr=R.reduce(function(a,r){ return a+r.red.length; },0), ny=R.reduce(function(a,r){ return a+r.yel.length; },0);
  h+='<div class="rt-aud-v '+(nr?"bad":(ny?"warn":"ok"))+'">'+(nr
      ?'❗ <b>'+T("Qo'lda qo'shilgan yozuvlar topildi","Hand-added records found")+'</b> — '+T("bunday yozuvlarni sayt o'zi hech qachon yozmaydi. Ball sun'iy oshirilgan.","the site never writes such records itself. The points were inflated artificially.")
      :ny?'⚠️ <b>'+T("Aniq buzish izi yo'q, lekin shubhali joylar bor","No clear tampering, but some suspicious points")+'</b> — '+T("pastdagi sariq belgilarni ko'ring.","see the yellow notes below.")
      :'✅ <b>'+T("Buzish belgilari topilmadi","No signs of tampering")+'</b> — '+T("ball sayt orqali odatdagidek yig'ilgan.","the points were earned through the site normally."))+'</div>'+
    '<p class="rt-note">'+T("Jami","Total")+': <b>'+fmtP(v.total)+'</b> = '+T("mavzular","topics")+' '+fmtP(v.tp)+' + '+T("o'qituvchi baholari","teacher marks")+' '+fmtP(v.man)+' + '+T("jonli test","live quiz")+' '+fmtP(v.kh)+'</p>'+
    '<div class="tw"><table class="rt-table rt-aud-t"><thead><tr><th>'+T("Mavzu","Topic")+'</th><th>'+T("Ball","Pts")+'</th><th>'+T("Slayd","Slides")+'</th><th>'+T("Vaqt","Time")+'</th><th>'+T("Test","Test")+'</th><th>'+T("Urinish","Tries")+'</th><th>'+T("Birinchi kirish","First open")+'</th><th>'+T("Qurilma","Devices")+'</th><th>'+T("Belgilar","Notes")+'</th></tr></thead><tbody>'+
    R.map(function(r){
      return '<tr class="'+(r.red.length?"bad":(r.yel.length?"warn":""))+'"><td><b>'+r.id.toUpperCase()+'</b>'+(r.open?"":" 🔒")+'</td><td><b>'+fmtP(r.pts)+'</b></td><td>'+r.seen+' / '+r.sn+'</td><td>'+hms(r.t)+'</td><td>'+r.q+' / '+r.qn+'</td><td>'+(r.qa||"—")+'</td>'+
        '<td>'+(r.f?dfmt2(r.f):"—")+'</td><td>'+(r.dev||"—")+'</td><td>'+
        r.red.map(function(x){ return '<div class="rt-aud-r">❗ '+esc(x)+'</div>'; }).join("")+r.yel.map(function(x){ return '<div class="rt-aud-y">⚠️ '+esc(x)+'</div>'; }).join("")+(r.red.length||r.yel.length?"":"✅")+'</td></tr>';
    }).join("")+'</tbody></table></div>'+
    '<p class="rt-note">'+T("Har mavzu ko'pi bilan 100 ball: slaydlar 30 + vaqt 20 (1 soat) + test 50. Qurilma — vaqt yozilgan brauzer/telefonlar soni.","Each topic is at most 100 points: slides 30 + time 20 (1 hour) + test 50. Devices — the number of browsers/phones that recorded time.")+'</p>';
  return h+'</div>';
}
function audRender(list){
  var box=document.getElementById("audTc"); if(!box) return;
  box.innerHTML=audHtml(list||[]);
  var sel=document.getElementById("audSel");
  sel.onchange=function(){ AUD.id=this.value; AUD.v=null; if(!AUD.id){ audRender(list); return; } AUD.busy=true; audRender(list); audLoad(list); };
}
function audLoad(list){
  var id=AUD.id, x=(list||[]).filter(function(z){ return z.id===id; })[0]||{};
  accLoad(function(){
    fetch(BASE+"/students/"+id+".json").then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }).then(function(V){
      if(AUD.id!==id) return;
      AUD.busy=false;
      if(!V){ AUD.v=null; audRender(list); toast(T("Ma'lumot yuklanmadi","Could not load the data")); return; }
      V.id=id;
      var pr=V.prog||{}, sm=V.topics||{}, rows=[], tp=0;
      (CFG.topics||[]).forEach(function(t){
        if(!pr[t.id]&&!sm[t.id]) return;
        var r=audTopic(t,pr[t.id],sm[t.id],V); if(r.pts>0||r.red.length||r.yel.length){ rows.push(r); tp+=r.pts; }
      });
      Object.keys(pr).forEach(function(k){ if(!(CFG.topics||[]).some(function(t){ return t.id===k; })) rows.push({id:k,pts:0,seen:0,sn:0,q:0,qn:0,t:0,qa:0,f:0,dev:0,open:false,red:[T("mavjud bo'lmagan mavzu yozuvi","a record for a non-existent topic")],yel:[]}); });
      var man=manPts(V.manual), kh=+KH_P[id]||+x.khPts||0;
      AUD.v={rows:rows,tp:Math.round(tp*10)/10,man:man,kh:kh,total:Math.round((tp+man+kh)*10)/10};
      audRender(list);
    });
  });
}
/* ---------- 🩹 aralashib ketgan ballarni ajratish ----------
   Bitta brauzerda ikki talaba ketma-ket kirganda (eski oyna ochiq qolganda) birinchisining natijalari ikkinchisiga
   o'tib qolishi mumkin edi. Bu yerda o'qituvchi «kimga» va «kimdan» o'tganini tanlaydi: har mavzu bo'yicha ikkala yozuvda
   bir xil bo'lgan slayd/test belgilari, «kimdan»nikiga teng vaqt yozuvlari va kirish sanasi olib tashlanadi.
   Mavzuga rs (vaqt) qo'yiladi — talabaning o'z qurilmalaridagi eski nusxa ham shu bilan almashadi. */
var FIX={v:"",s:"",rows:null,busy:false,msg:"",lk:null};
/* talabaga ochilmagan mavzular (mavzu umuman yopiq yoki faqat boshqa guruh/talabalarga ochilgan) */
/* mavzu talabaga ko'rinadimi (ball beriladigan yoki 📖 o'qish rejimida) */
function topicOpenFor(x,st){ return !!accState(x,st); }
/* tanlangan talabaning ball olgan mavzulari — o'qituvchi o'tilmagan (yoki ochilmagan) mavzulardagi ballarni belgilab o'chiradi.
   Talabaga ochilmagan mavzular oldindan belgilanadi (u yerdagi ball boshqa birovniki bo'lishi aniq) */
function fixLocked(list){
  FIX.lk=null; if(!FIX.v) return;
  var vid=FIX.v;
  accLoad(function(){
    fetch(BASE+"/students/"+vid+".json").then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }).then(function(V){
      if(!V||FIX.v!==vid) return;
      V.id=vid;
      var pr=V.prog||{}, sm=V.topics||{}, tkv=V.task||{}, ids={}, out=[];
      for(var k in pr) ids[k]=1; for(k in sm) ids[k]=1; for(k in tkv) ids[k]=1;
      Object.keys(ids).sort(function(a,b){ return (+a.slice(1)||0)-(+b.slice(1)||0); }).forEach(function(k){
        var t=(CFG.topics||[]).filter(function(x){ return x.id===k; })[0];
        if(!t) return;
        var y=topicFromCloud(pr[k],sm[k]); y.tk=tkv[k];
        var m=markOf(k,y), pts=Math.round(m.z*1000)/10, op=topicOpenFor(t,V);
        if(pts>0||m.b>0) out.push({k:k,p:pts,open:op,on:!op});
      });
      var was={}; (FIX.lkOld||[]).forEach(function(x){ was[x.k]=x.on; }); FIX.lkOld=null;
      out.forEach(function(x){ if(x.k in was) x.on=was[x.k]; });
      FIX.lk=out; fixTcRender(list);
    });
  });
}
function fixLockedPatch(L){
  var o={}, now=Date.now();
  L.forEach(function(x){ o["prog/"+x.k]={rs:now}; o["topics/"+x.k]=null; });     /* rs — talabaning qurilmalaridagi nusxa ham tozalanadi */
  return fetch(BASE+"/students/"+FIX.v+".json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)});
}
function fixLockedApply(list){
  var L=(FIX.lk||[]).filter(function(x){ return x.on; });
  if(!L.length){ FIX.msg=T("O'chiriladigan mavzuni belgilang","Tick the topics to clear"); fixTcRender(list); return; }
  var vn=(list.filter(function(x){ return x.id===FIX.v; })[0]||{}), names=L.map(function(x){ return x.k.toUpperCase(); }).join(", ");
  if(!confirm(T(vn.name+" "+vn.surname+": "+names+" mavzulardagi barcha ballar o'chirilsinmi? (slaydlar, vaqt, test javoblari)",
    "Delete all points of "+vn.name+" "+vn.surname+" in "+names+"? (slides, time, test answers)"))) return;
  fixLockedPatch(L).then(function(r){
    if(!r.ok) throw 0;
    FIX.msg=T("✅ O'chirildi: ","✅ Deleted: ")+names; toast(FIX.msg);
    var lk=L.map(function(x){ return x.k; }), vid=FIX.v;
    fixLocked(list);
    /* talaba shu payt saytda bo'lsa, ochiq sahifasi eski nusxani yozib yuborishi mumkin — 2 daqiqadan keyin yana tekshiramiz */
    setTimeout(function(){
      if(!document.getElementById("fixTc")||FIX.v!==vid) return;
      fixLocked(list);
      setTimeout(function(){ var again=(FIX.lk||[]).filter(function(x){ return lk.indexOf(x.k)>=0&&x.p>0; }); if(again.length&&FIX.v===vid) fixLockedPatch(again).then(function(){ fixLocked(list); }).catch(function(){}); },5000);
    },120000);
  }).catch(function(){ FIX.msg=T("Saqlanmadi — Google bilan kirganingizni tekshiring","Not saved — check that you are signed in with Google"); fixTcRender(list); });
}
/* 🔒 yopiq mavzuda ball olganlar: mavzu talabaga hozir ochiq emas, lekin unda ball bor (masalan, mavzu guruhga adashib
   ochilib, keyin yopilgan). Mavzu + guruh bo'yicha bir bosishda o'chiriladi: prog/<mavzu> = {rs} (talabaning qurilmalaridagi
   nusxa ham tozalanadi), topics/<mavzu> o'chadi; reytingdagi ball va baholangan darslar soni darhol kamayadi */
var LK={msg:""};
function lkFind(okl){
  var rows={};
  (okl||[]).forEach(function(x){
    var tp=x.topics||{};
    for(var k in tp){
      var t=(CFG.topics||[]).filter(function(z){ return z.id===k; })[0], y=tp[k]||{};
      if(!t||!((+y.p||0)>0||(+y.b||0)>0)||topicOpenFor(t,x)) continue;
      var g=gkey(x.group||"")||"—", key=k+"|"+g;
      (rows[key]=rows[key]||{k:k,i:(CFG.topics||[]).indexOf(t)+1,g:g,list:[],sum:0}).list.push(x);
      rows[key].sum+=+y.p||0;
    }
  });
  return Object.keys(rows).map(function(k){ return rows[k]; }).sort(function(a,b){ return a.i-b.i||(a.g<b.g?-1:1); });
}
function lkRender(okl){
  var box=document.getElementById("lkTc"); if(!box) return;
  accLoad(function(){
    var R=lkFind(okl);
    box.innerHTML='<div class="rt-sec rt-lk"><h4>🔒 '+T("Yopiq mavzuda ball olganlar","Points in closed topics")+(R.length?' <span class="rt-badge">'+R.reduce(function(n,r){ return n+r.list.length; },0)+'</span>':'')+'</h4>'+
      '<p class="rt-note" style="margin:0 0 8px">'+T("Mavzu talabaga hozir yopiq, lekin unda ball bor — masalan, mavzu guruhga adashib ochilib, keyin yopilgan. «O'chirish» shu guruhdagi talabalarning shu mavzudagi barcha ballarini (slaydlar, vaqt, test) o'chiradi; reytingdagi ball va baholangan darslar soni darhol kamayadi.",
        "The topic is closed for these students now, but they have points in it — e.g. it was opened for a group by mistake and closed again. «Delete» clears all their points in that topic (slides, time, test); the rating total and lessons-marked count drop at once.")+'</p>'+
      (R.length?'<div class="tw"><table class="rt-table"><tbody>'+R.map(function(r,j){
        return '<tr><td><b>'+T(r.i+"-mavzu","Topic "+r.i)+'</b></td><td><b>'+esc(r.g)+'</b></td>'+
          '<td>'+r.list.length+' '+T("talaba","students")+' · '+T("jami ","total ")+fmtP(Math.round(r.sum*10)/10)+' '+T("ball","pts")+
          '<details><summary>'+T("Kimlar","Who")+'</summary><div class="rt-lknames">'+r.list.map(function(x){ return esc(x.surname+" "+x.name)+" — "+fmtP((x.topics[r.k]||{}).p||0); }).join("<br>")+'</div></details></td>'+
          '<td style="white-space:nowrap"><button type="button" class="btn warn sm lk-go" data-j="'+j+'">🗑 '+T("O'chirish","Delete")+'</button></td></tr>'; }).join("")+'</tbody></table></div>'
       :'<p class="rt-note">✅ '+T("Yopiq mavzularda ball yo'q.","No points in closed topics.")+'</p>')+
      (LK.msg?'<p class="rt-note" style="font-weight:700;margin-top:6px">'+esc(LK.msg)+'</p>':'')+'</div>';
    [].forEach.call(box.querySelectorAll(".lk-go"),function(b){ b.onclick=function(){
      var r=R[+b.dataset.j]; if(!r) return;
      if(!confirm(T(r.g+" guruhidagi "+r.list.length+" ta talabaning "+r.i+"-mavzudagi barcha ballari o'chirilsinmi?\n(slaydlar, vaqt, test javoblari — qaytarib bo'lmaydi)",
        "Delete all "+r.i+"-topic points of "+r.list.length+" students in "+r.g+"?\n(slides, time, test answers — cannot be undone)"))) return;
      b.disabled=true; lkWipe(r.k,r.list.map(function(x){ return x.id; }),function(ok){
        LK.msg=ok?T("✅ O'chirildi: ","✅ Deleted: ")+r.i+"-"+T("mavzu","topic")+" · "+r.g+" ("+r.list.length+")":T("Saqlanmadi — Google bilan kirganingizni tekshiring","Not saved — check that you are signed in with Google");
        toast(LK.msg); if(ok) tcLoad(); else { b.disabled=false; lkRender(okl); }
      });
    }; });
  });
}
function lkWipe(k,ids,cb,again){
  var o={}, now=Date.now();
  ids.forEach(function(id){ o["students/"+id+"/prog/"+k]={rs:now}; o["students/"+id+"/topics/"+k]=null; });
  fetch(BASE+"/.json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)})
    .then(function(r){ if(!r.ok) throw 0; cb&&cb(true);
      /* o'sha paytda ochiq turgan eski sahifa nusxani qayta yozgan bo'lsa — 2 daqiqadan keyin yana bir marta tozalaymiz */
      if(!again) setTimeout(function(){
        Promise.all(ids.map(function(id){ return fetch(BASE+"/students/"+id+"/prog/"+k+".json").then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; })
          .then(function(v){ return v&&Object.keys(v).some(function(f){ return f!=="rs"; })?id:null; }); }))
          .then(function(a){ a=a.filter(Boolean); if(a.length) lkWipe(k,a,null,true); });
      },120000);
    })
    .catch(function(){ cb&&cb(false); });
}
function fixTopic(k,V,Sx){
  V=V||{}; Sx=Sx||{};
  var r={k:k,sl:[],ac:[],nw:[],tm:[],uq:0,uqAc:0,other:0,f:false,qa:false};
  ["sl","ac","nw"].forEach(function(f){ for(var x in (V[f]||{})){ if(Sx[f]&&(x in Sx[f])) r[f].push(x); else if(f!=="nw"){ r.uq++; if(f==="ac") r.uqAc++; } } });
  for(var d in (V.tm||{})){ var vt=+V.tm[d]||0; if(Sx.tm&&(d in Sx.tm)&&vt<=(+Sx.tm[d]||0)) r.tm.push(d); else r.other+=vt; }
  r.f=!!(+V.f&&+V.f===+Sx.f);
  r.qa=!!(+V.qa&&+V.qa<=(+Sx.qa||0)&&!r.uqAc);       /* test urinishlari soni — o'zining test javobi bo'lmasa, o'tgan deb hisoblanadi */
  r.n=r.sl.length+r.ac.length+r.nw.length+r.tm.length;
  r.own=r.uq>0||r.other>=120;                    /* talabaning o'zi ham ishlagani ko'rinib turibdi */
  var W=JSON.parse(JSON.stringify(V));
  ["sl","ac","nw"].forEach(function(f){ r[f].forEach(function(x){ delete (W[f]||{})[x]; }); });
  r.tm.forEach(function(d){ delete W.tm[d]; }); if(r.f) delete W.f; if(r.qa) delete W.qa;
  var pt=function(y){ return Math.round(markOf(k,topicFromCloud(y,{})).z*1000)/10; };
  r.now=pt(V); r.after=pt(W); r.src=pt(Sx); r.on=!r.own;
  return r;
}
function fixTcHtml(list){
  var opts=function(cur){ return '<option value="">—</option>'+list.map(function(x){
    return '<option value="'+esc(x.id)+'"'+(x.id===cur?" selected":"")+'>'+esc(nmFull(x))+(x.group?" · "+esc(x.group):"")+'</option>'; }).join(""); };
  var h='<div class="rt-sec rt-fix"><h4>🩹 '+T("Aralashib ketgan ballarni ajratish","Separate mixed-up points")+'</h4>'+
    '<p class="rt-note" style="margin:0 0 8px">'+T("Bitta brauzerda ikki talaba ketma-ket kirsa, birinchisining natijalari ikkinchisiga o'tib qolishi mumkin edi (endi bunday bo'lmaydi). Kimning bali buzilganini va kimniki o'tib qolganini tanlang.",
      "When two students logged in one after another in the same browser, the first one's results could pass to the second (this no longer happens). Choose whose points are wrong and whose passed to them.")+'</p>'+
    '<div class="rt-khrow"><label>'+T("Bali buzilgan","Wrong points")+' <select id="fixV">'+opts(FIX.v)+'</select></label>'+
    '<label>'+T("Kimniki o'tgan","Passed from")+' <select id="fixS">'+opts(FIX.s)+'</select></label>'+
    '<button type="button" class="btn sm" id="fixGo">🔎 '+T("Solishtirish","Compare")+'</button></div>';
  if(FIX.v&&FIX.lk) h+=FIX.lk.length?('<div class="rt-fixlk"><p style="margin:0 0 6px"><b>📚 '+T("Ball olgan mavzulari","Topics with points")+' ('+FIX.lk.length+')</b> — '+
      T("o'tilmagan mavzularni belgilang, ulardagi barcha ballar o'chiriladi:","tick the topics not taught yet; all points in them will be deleted:")+'</p>'+
      '<div class="rt-fixtp">'+FIX.lk.map(function(x,i){
        return '<label class="'+(x.on?"on":"")+'"><input type="checkbox" class="fix-tp" data-i="'+i+'"'+(x.on?" checked":"")+'> <b>'+x.k.toUpperCase()+'</b> · '+x.p+' '+T("ball","pts")+
          (x.open?'':' · 🔒 '+T("ochilmagan","not open"))+'</label>'; }).join("")+'</div>'+
      '<button type="button" class="btn warn sm" id="fixLk" style="margin-top:8px">🗑 '+T("Belgilangan mavzulardagi ballarni o'chirish","Delete points in the ticked topics")+'</button></div>')
    :'<p class="rt-note">'+T("Bu talabada mavzu ballari yo'q.","This student has no topic points.")+'</p>';
  if(FIX.rows){
    var rows=FIX.rows.filter(function(r){ return r.n>0; });
    var vn=(list.filter(function(x){ return x.id===FIX.v; })[0]||{}), sn=(list.filter(function(x){ return x.id===FIX.s; })[0]||{});
    h+=rows.length?('<div class="tw"><table class="rt-table"><thead><tr><th>'+T("Mavzu","Topic")+'</th><th>'+esc(vn.name||"")+': '+T("hozir","now")+'</th><th>'+T("tuzatilgach","after")+'</th><th>'+esc(sn.name||"")+'</th><th>'+T("Holat","Status")+'</th><th>'+T("Tuzatish","Fix")+'</th></tr></thead><tbody>'+
      rows.map(function(r,i){
        return '<tr><td><b>'+esc(r.k.toUpperCase())+'</b></td><td>'+r.now+'</td><td><b>'+r.after+'</b></td><td>'+r.src+'</td><td class="rt-note">'+
          (r.own?T("o'zi ham ishlagan","also did own work"):T("faqat o'tgan ma'lumot","only copied data"))+'</td>'+
          '<td><input type="checkbox" class="fix-on" data-i="'+FIX.rows.indexOf(r)+'"'+(r.on?" checked":"")+'></td></tr>';
      }).join("")+'</tbody></table></div>'+
      '<p class="rt-note">'+T("Belgilangan mavzularda ikkala talabada bir xil bo'lgan slayd va test belgilari hamda o'tib qolgan vaqt olib tashlanadi. «O'zi ham ishlagan» mavzularda talabaning o'zi ko'rgan slaydlar ham ketishi mumkin — shuning uchun ular belgilanmagan; kerak bo'lsa o'zingiz belgilang.",
        "In the ticked topics, slide and test marks that both students have, and the copied time, are removed. In «also did own work» topics the student's own slides might go too — so they are not ticked; tick them yourself if needed.")+'</p>'+
      '<button type="button" class="btn accent" id="fixApply">🩹 '+T("Belgilanganlarni tuzatish","Fix the ticked ones")+'</button>')
      :'<p class="rt-note">✅ '+T("Bu ikki talaba orasida o'tib qolgan ma'lumot topilmadi.","No copied data found between these two students.")+'</p>';
  }
  return h+'<p class="rt-note" id="fixMsg" style="font-weight:700">'+esc(FIX.msg)+'</p></div>';
}
function fixTcRender(list){
  var box=document.getElementById("fixTc"); if(!box) return;
  list=(list||[]).slice().sort(nmCmp);
  box.innerHTML=fixTcHtml(list);
  var q=function(id){ return document.getElementById(id); };
  q("fixV").onchange=function(){ FIX.v=this.value; FIX.rows=null; FIX.msg=""; FIX.lk=null; fixTcRender(list); fixLocked(list); };
  q("fixS").onchange=function(){ FIX.s=this.value; FIX.rows=null; FIX.msg=""; fixTcRender(list); };
  q("fixGo").onclick=function(){ fixCompare(list); };
  [].forEach.call(box.querySelectorAll(".fix-on"),function(c){ c.onchange=function(){ FIX.rows[+c.dataset.i].on=c.checked; }; });
  if(q("fixApply")) q("fixApply").onclick=function(){ fixApply(list,false); };
  if(q("fixLk")) q("fixLk").onclick=function(){ fixLockedApply(list); };
  [].forEach.call(box.querySelectorAll(".fix-tp"),function(c){ c.onchange=function(){ var x=FIX.lk[+c.dataset.i]; x.on=c.checked; c.parentNode.classList.toggle("on",c.checked); }; });
}
function fixLoad(cb){
  Promise.all([FIX.v,FIX.s].map(function(id){ return fetch(BASE+"/students/"+id+".json").then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }); }))
    .then(function(v){ cb(v[0],v[1]); });
}
function fixCompare(list,then){
  if(!FIX.v||!FIX.s||FIX.v===FIX.s){ FIX.msg=T("Ikki xil talabani tanlang","Choose two different students"); fixTcRender(list); return; }
  FIX.msg=T("Yuklanmoqda…","Loading…"); fixTcRender(list);
  fixLoad(function(V,Sx){
    if(!V||!Sx){ FIX.msg=T("Ma'lumot yuklanmadi","Could not load the data"); fixTcRender(list); return; }
    var pv=V.prog||{}, ps=Sx.prog||{}, old={};
    (FIX.rows||[]).forEach(function(r){ old[r.k]=r.on; });
    FIX.rows=Object.keys(pv).sort().map(function(k){ var r=fixTopic(k,pv[k],ps[k]); if(k in old) r.on=old[k]; return r; });
    FIX.msg=""; fixTcRender(list);
    if(then) then();
  });
}
function fixApply(list,again){
  var rows=(FIX.rows||[]).filter(function(r){ return r.on&&r.n>0; });
  if(!rows.length){ if(!again){ FIX.msg=T("Hech narsa belgilanmagan","Nothing is ticked"); fixTcRender(list); } return; }
  if(!again&&!confirm(T("Belgilangan ","Fix ")+rows.length+T(" ta mavzu tuzatilsinmi?"," topic(s)?"))) return;
  var o={}, now=Date.now();
  rows.forEach(function(r){
    var b="prog/"+r.k+"/";
    ["sl","ac","nw","tm"].forEach(function(f){ r[f].forEach(function(x){ o[b+f+"/"+x]=null; }); });
    if(r.f) o[b+"f"]=null; if(r.qa) o[b+"qa"]=null;
    o[b+"rs"]=now; o["topics/"+r.k]=null;               /* qisqa yozuv ham (talabaning keyingi saqlashida qayta yoziladi) */
  });
  fetch(BASE+"/students/"+FIX.v+".json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)}).then(function(r){
    if(!r.ok) throw 0;
    var done=rows.map(function(r){ return r.k; });
    FIX.msg=T("✅ Tuzatildi: ","✅ Fixed: ")+done.join(", ").toUpperCase()+(again?T(" (qayta tekshiruvdan keyin)"," (after the re-check)"):"");
    fixCompare(list);
    toast(FIX.msg);
    /* talaba shu payt saytda bo'lsa, ochiq sahifasi eski nusxani yana yozib yuborishi mumkin — 2 daqiqadan keyin qayta tekshiramiz */
    if(!again) setTimeout(function(){
      if(!document.getElementById("fixTc")) return;
      var keep={}; done.forEach(function(k){ keep[k]=1; });
      fixCompare(list,function(){ (FIX.rows||[]).forEach(function(r){ r.on=!!keep[r.k]; }); fixApply(list,true); });
    },120000);
  }).catch(function(){ FIX.msg=T("Saqlanmadi — Google bilan kirganingizni tekshiring","Not saved — check that you are signed in with Google"); fixTcRender(list); });
}
/* o'qituvchi paneli bo'limlarga bo'lingan: bir vaqtda faqat bittasi ko'rinadi (tanlov shu brauzerda eslab qolinadi).
   Hamma bo'lim sahifada turadi — faqat yashiriladi, shuning uchun ularning tugmalari va yangilanishlari avvalgidek ishlaydi. */
var TC_TABS=[["stu","👥","Talabalar","Students"],["mk","📊","Baholash va reyting","Marks and rating"],["ann","📢","E'lon yuborish","Announcements"],["kh","⚡","Jonli test","Live quiz"],["design","▦","Dizaynlar","Design library"]];
function tcTabCur(){ var v=""; try{ v=localStorage.getItem("terdu_tctab")||""; }catch(e){} return TC_TABS.some(function(t){ return t[0]===v; })?v:"stu"; }
function tcTabsHtml(pend,stk){
  var cur=tcTabCur(), bd={stu:pend,mk:stk};
  return '<div class="rt-stabs" role="tablist">'+TC_TABS.map(function(t){
    return '<button type="button" role="tab" class="rt-stab'+(t[0]===cur?" on":"")+'" data-p="'+t[0]+'">'+t[1]+' '+T(t[2],t[3])+
      (bd[t[0]]?' <span class="rt-sbd">'+bd[t[0]]+'</span>':'')+'</button>';
  }).join("")+'</div>';
}
function tcTabShow(out,p){
  out.classList.toggle("rt-design-open",p==="design");
  [].forEach.call(out.querySelectorAll(".rt-stab"),function(b){ b.classList.toggle("on",b.dataset.p===p); b.setAttribute("aria-selected",b.dataset.p===p?"true":"false"); });
  [].forEach.call(out.querySelectorAll(".rt-tcpane"),function(x){ x.classList.toggle("on",x.dataset.p===p); });
}
function tcTabsBind(out){
  tcTabShow(out,tcTabCur());
  [].forEach.call(out.querySelectorAll(".rt-stab"),function(b){
    b.onclick=function(){ try{ localStorage.setItem("terdu_tctab",b.dataset.p); }catch(e){} tcTabShow(out,b.dataset.p); };
  });
}
function tcDraw(){
  var out=document.getElementById("rtTcOut"); if(!out) return;
  var st=function(x){ return x.status||"pending"; };
  var pend=tcList.filter(function(x){return st(x)==="pending";});
  var okl=tcList.filter(function(x){return st(x)==="ok";});
  var blk=tcList.filter(function(x){return st(x)==="blocked";});
  okl.sort(nmCmp); blk.sort(nmCmp);                /* alifbo tartibida */
  var cs=cloudStatus(), stk=stuckList(okl).length;
  var h=tcTabsHtml(pend.length,stk)+'<div class="rt-tcpane" data-p="stu">'+
    '<p class="rt-note" style="margin-top:0">'+(cs.ok?"🟢 ":"🟠 ")+esc(cs.txt)+'</p>'+
    '<div class="rt-head" style="margin:4px 0 10px"><h3 style="margin:0">⏳ '+T("Tasdiq kutmoqda","Waiting for approval")+
    ' <span class="rt-badge">'+pend.length+'</span></h3><button class="btn" id="rtTcRef">🔄 '+T("Yangilash","Refresh")+'</button></div>';
  h+= pend.length ? '<div class="tw"><table class="rt-table"><tbody>'+pend.map(function(x){
        return tcRow(x,'<button class="btn accent rt-a" data-id="'+esc(x.id)+'" data-st="ok">✅ '+T("Tasdiqlash","Approve")+'</button> '+
                       '<button class="btn warn rt-a" data-id="'+esc(x.id)+'" data-st="blocked">❌ '+T("Rad etish","Reject")+'</button>');
      }).join("")+'</tbody></table></div>'
      : '<p class="rt-note">'+T("Yangi so\'rov yo\'q.","No new requests.")+'</p>';
  h+='<div id="nkTc"></div><div id="accTc"></div>';
  h+='<h3 style="margin:18px 0 8px">✅ '+T("Tasdiqlangan talabalar","Approved students")+' <span class="rt-badge">'+okl.length+'</span></h3>'+(okl.length?nmSortHtml():'');
  var strays=okl.length?strayGroups(okl):[];
  if(strays.length){
    h+='<div class="rt-strayban">'+strays.map(function(s,i){
      return '<div class="rt-stray-item"><span>⚠️ <b>"'+esc(s.from)+'"</b> → <b>"'+esc(s.to)+'"</b> ('+
        s.list.length+' '+T("talaba","students")+')</span>'+
        '<button type="button" class="btn accent sm rt-stray-fix" data-i="'+i+'">🔀 '+T("Tuzatish","Fix")+'</button></div>';
    }).join("")+'</div>';
  }
  h+= okl.length ? ('<div class="rt-gsearch"><input type="text" id="tcSearch" autocomplete="off" placeholder="🔎 '+
      T("Talaba qidirish (ism yoki familiya)…","Search a student (first or last name)…")+'" value="'+esc(TC_SEARCH_Q)+'">'+
      '<div id="tcSearchRes"></div></div>'+
      groupTiles(groupsOf(okl),TC_OPEN_APPROVED,"appr")+
      '<p class="rt-note" style="margin:0 0 10px">'+T("Guruh ustiga bosing — o'sha guruh talabalari ochiladi.","Click a group — that group's students will open.")+'</p>'+
      groupsOf(okl).filter(function(G){ return TC_OPEN_APPROVED[G.g]; }).map(function(G){
        return '<div class="rt-gsec"><h4>👥 '+esc(G.g)+' <span class="rt-badge">'+G.list.length+'</span></h4>'+
          '<div class="tw"><table class="rt-table"><thead><tr><th>'+T("Talaba","Student")+'</th><th>'+
          T("Guruh","Group")+'</th><th>'+T("Ball","Points")+'</th><th>'+T("O\'rtacha","Average")+
          '</th><th></th></tr></thead><tbody>'+G.list.map(function(x){
          var on=(x.media===true);
          return tcRow(x,'<button class="btn rt-g2" data-id="'+esc(x.id)+'" data-g="'+esc(x.group||"")+
            '" title="'+T("Guruhini o\'zgartirish","Change the group")+'">🔀</button> '+
            '<button class="btn rt-pin2" data-id="'+esc(x.id)+'" data-n="'+esc(x.name)+'" data-s="'+esc(x.surname)+
            '" title="'+T("Parolni tiklash","Reset password")+'">🔑</button> '+
            '<button class="btn rt-m'+(on?" accent":"")+'" data-id="'+esc(x.id)+'" data-v="'+(on?"0":"1")+
            '" title="'+T("Rasm va video yuborish huquqi","Permission to send images and videos")+'">'+
            (on?"🖼":"🔒")+'</button> '+
            (okMail(x.email)?'<button class="btn rt-ml" data-id="'+esc(x.id)+
              '" title="'+T("Tasdiq haqida xabar yuborish","Send the approval message")+'">✉️</button> ':'')+
            '<button class="btn rt-a" data-id="'+esc(x.id)+'" data-st="blocked">🚫</button>');
        }).join("")+'</tbody></table></div></div>';
      }).join(""))
      : '<p class="rt-note">'+T("Hali tasdiqlangan talaba yo\'q.","No approved students yet.")+'</p>';
  if(blk.length){
    h+='<h3 style="margin:18px 0 8px">🚫 '+T("Bloklanganlar","Blocked")+' <span class="rt-badge">'+blk.length+'</span></h3>'+
      '<div class="tw"><table class="rt-table"><tbody>'+blk.map(function(x){
        return tcRow(x,'<button class="btn accent rt-a" data-id="'+esc(x.id)+'" data-st="ok">♻️ '+T("Tiklash","Restore")+'</button>');
      }).join("")+'</tbody></table></div>';
  }
  h+='<details class="rt-sec" id="rtIndependentList"><summary>'+T("Mustaqil o‘quvchilar","Independent learners")+' ('+independentList.length+')</summary><p class="rt-note">'+T("Bu hisoblar universitet guruhi, baholash va reytingiga kiritilmaydi.","These accounts are separate from university groups, marks and ranking.")+'</p>'+independentList.map(function(x){
    return '<div class="rt-topic"><div class="t"><b>'+esc(nmFull(x))+'</b><span>'+T(x.status==="blocked"?"Bloklangan":"Faol",x.status==="blocked"?"Blocked":"Active")+'</span></div><button class="btn rt-a" data-id="'+esc(x.id)+'" data-st="'+(x.status==="blocked"?'pending':'blocked')+'">'+T(x.status==="blocked"?"Tiklash":"Bloklash",x.status==="blocked"?"Restore":"Block")+'</button><button class="btn rt-del" data-id="'+esc(x.id)+'" data-nm="'+esc(nmFull(x))+'">'+T("O‘chirish","Delete")+'</button></div>';
  }).join("")+'</details>';
  h+='</div><div class="rt-tcpane" data-p="mk">' +stuckBox(okl)+marksTable(okl)+'<div id="lkTc"></div><div id="audTc"></div><div id="fixTc"></div></div>'+
     '<div class="rt-tcpane" data-p="ann"><div class="rt-ann-holder">'+(ANN_LOADED?annBox():'<p class="rt-note">'+T("Yuklanmoqda…","Loading…")+'</p>')+'</div>'+
     '<div id="pushTc"></div>'+tcMailBox(okl)+'</div>'+
     '<div class="rt-tcpane" data-p="kh"><div id="khTc"></div></div>';
  h+='<div class="rt-tc-common">';
  var dn=dupGroups().reduce(function(a,g){ return a+g.length-1; },0);
  h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">'+
     (dn?'<button class="btn warn" id="rtDup">🧹 '+T("Takrorlarni tozalash","Clean duplicates")+' ('+dn+')</button>':'')+
     '<button class="btn warn" id="rtCsv">⬇ CSV</button>'+
     '<button class="btn warn" id="rtWipe" style="background:linear-gradient(135deg,var(--red),#9f1239)">🧹 '+
       T("Talabalarni tozalash","Clear university students")+'</button>'+
     '<button class="btn" id="rtTcDiagGo">🔎 '+T("Chat tekshiruvi","Chat self-test")+'</button>'+
     '<button class="btn" id="rtSecGo">🔐 '+T("Xavfsiz rejimga o\'tkazish","Switch to secure mode")+'</button>'+
     (fbOn()?'<button class="btn" id="rtRulesGo">📋 '+T("Firebase qoidalari","Firebase rules")+'</button>':'')+
     '<button class="btn" id="rtTcOut2">🚪 '+T("Chiqish","Log out")+'</button></div>'+
     '<div id="rtTcDiag"></div>'+
     '<p class="rt-note">'+T("Jami talaba","Total students")+": "+tcList.length+" · "+T("guruhlar","groups")+": "+groupsOf(okl).length+(cloudOn?"":" · "+T("(faqat shu qurilma)","(this device only)"))+'</p>'+
     '<p class="rt-note">'+T("Talaba faqat siz tasdiqlagandan keyin taqdimot va testlarga kira oladi.",
       "A student can open the slides and the tests only after you approve them.")+'</p>';
  h+='</div>';
  var mw=document.getElementById("mkWrap"), msc=mw?[mw.scrollTop,mw.scrollLeft]:null;
  h+='<div class="rt-tcpane" data-p="design"><div id="rtDesignLibrary"></div></div>';
  out.innerHTML=h;
  designLibraryRender();
  mw=document.getElementById("mkWrap"); if(mw&&msc){ mw.scrollTop=msc[0]; mw.scrollLeft=msc[1]; }
  tcTabsBind(out);
  pushTcRender();                            /* telefonga bildirishnoma sozlamasi */
  lkRender(okl);                             /* yopiq mavzuda ball olganlar */
  fixTcRender(okl);                          /* aralashib ketgan ballarni ajratish */
  nkTcRender(okl);                           /* nik so'rovlari */
  nkLoad(tcTabsBadge);
  audRender(okl);                            /* talaba ballini tekshirish */
  accTcRender(okl);                          /* mavzularni guruhlarga ochish */
  khTcRender();                              /* jonli test bo'limi (ma'lumot keshdan) */
  out.querySelectorAll(".rt-gtile").forEach(function(b){
    b.onclick=function(){
      var map=b.dataset.p==="marks"?TC_OPEN_MARKS:TC_OPEN_APPROVED;
      map[b.dataset.g]=!map[b.dataset.g];
      tcDraw();
    };
  });
  out.querySelectorAll(".rt-stray-fix").forEach(function(b){
    b.onclick=function(){
      var s=strays[+b.dataset.i]; if(!s) return;
      tcFixGroup(s.from,s.to,s.list,b);
    };
  });
  out.querySelectorAll(".rt-manual:not(.rt-unlock)").forEach(function(b){ b.onclick=function(){ mkPop(b); }; });
  out.querySelectorAll(".rt-mkpick .rt-mkb").forEach(function(x){
    x.onclick=function(){ var w=x.parentNode; mkSave(w.dataset.id,w.dataset.t,x.dataset.v?+x.dataset.v:null,x); };
  });
  out.querySelectorAll(".rt-mkt").forEach(function(b){ b.onclick=function(){ MK_T=b.dataset.mt; tcDraw(); }; });
  out.querySelectorAll(".rt-nms").forEach(function(b){ b.onclick=function(){
    NM_SORT=b.dataset.v; try{ localStorage.setItem("terdu_nmsort",NM_SORT); }catch(e){} tcDraw(); }; });
  function tcSearchRender(){
    var box=document.getElementById("tcSearchRes"); if(!box) return;
    var q=TC_SEARCH_Q.trim().toLowerCase();
    if(!q){ box.innerHTML=""; return; }
    var matches=okl.filter(function(x){ return ((x.name||"")+" "+(x.surname||"")).toLowerCase().indexOf(q)>=0||((x.surname||"")+" "+(x.name||"")).toLowerCase().indexOf(q)>=0; });
    box.innerHTML=matches.length
      ? matches.map(function(x){
          return '<button type="button" class="rt-gsearch-item" data-g="'+esc(gkey(x.group))+'">'+
            '<b>'+esc(nmFull(x))+'</b><span>👥 '+esc(x.group||"—")+'</span></button>';
        }).join("")
      : '<p class="rt-note" style="margin:6px 0 0">'+T("Hech kim topilmadi.","No one found.")+'</p>';
    box.querySelectorAll(".rt-gsearch-item").forEach(function(b){
      b.onclick=function(){
        var g=b.dataset.g;
        TC_OPEN_APPROVED[g]=true;
        tcDraw();
        setTimeout(function(){
          var t=out.querySelector('.rt-gtile[data-p="appr"][data-g="'+g.replace(/"/g,'\\"')+'"]');
          if(t) t.scrollIntoView({behavior:"smooth",block:"center"});
        },60);
      };
    });
  }
  var si=document.getElementById("tcSearch");
  if(si) si.oninput=function(){ TC_SEARCH_Q=si.value; tcSearchRender(); };
  tcSearchRender();
  out.querySelectorAll(".rt-a").forEach(function(b){
    b.onclick=function(){ tcAct(b.dataset.id,b.dataset.st,b); };
  });
  out.querySelectorAll(".rt-del").forEach(function(b){
    b.onclick=function(){ tcDel(b.dataset.id,b.dataset.nm); };
  });
  out.querySelectorAll(".rt-m").forEach(function(b){
    b.onclick=function(){
      var v=b.dataset.v==="1"; b.disabled=true; b.textContent="…";
      cloudSetMedia(b.dataset.id,v,function(ok){
        if(!ok){ toast(T("Xatolik","Error")); tcLoad(); return; }
        for(var i=0;i<tcList.length;i++) if(tcList[i].id===b.dataset.id) tcList[i].media=v;
        tcDraw();
        if(S&&S.id===b.dataset.id&&window.CH&&CH.sync) CH.sync();
        toast(v?T("Rasm/video ochildi","Media enabled"):T("Rasm/video yopildi","Media disabled"));
      });
    };
  });
  out.querySelectorAll(".rt-g2").forEach(function(b){
    b.onclick=function(){
      if(b.dataset.busy) return;
      var gs=(CFG.groups||[]).slice(); if(b.dataset.g&&gs.indexOf(b.dataset.g)<0) gs.unshift(b.dataset.g);
      var sel=el('<select class="rt-gmove"><option value="">'+T("— guruhni tanlang —","— choose a group —")+'</option>'+
        gs.map(function(g){ return '<option value="'+esc(g)+'"'+(g===b.dataset.g?' selected':'')+'>'+esc(g)+'</option>'; }).join("")+'</select>');
      b.style.display="none"; b.parentNode.insertBefore(sel,b); sel.focus();
      sel.onblur=function(){ if(!b.dataset.busy){ sel.remove(); b.style.display=""; } };
      sel.onchange=function(){
      var v=sel.value;
      if(!v||v===b.dataset.g){ sel.remove(); b.style.display=""; return; }
      b.dataset.busy="1"; sel.disabled=true;
      var done=function(ok){
        if(!ok){ toast(T("Saqlanmadi","Not saved")); delete b.dataset.busy; sel.remove(); b.style.display=""; return; }
        for(var i=0;i<tcList.length;i++) if(tcList[i].id===b.dataset.id) tcList[i].group=v;
        if(S&&S.id===b.dataset.id){ S.group=v; lset(LS.stu,S); }
        toast(T("Guruh o'zgardi","Group changed")); tcDraw();
      };
      if(!cloudOn||!BASE){ done(true); return; }
      fetch(BASE+"/students/"+b.dataset.id+"/group.json",{method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(v)}).then(function(r){ done(r.ok); }).catch(function(){ done(false); });
      };
    };
  });
  out.querySelectorAll(".rt-pin2").forEach(function(b){
    b.onclick=function(){
      var v=prompt(T("Yangi parol (kamida 8 belgi):","New password (at least 8 characters):"),"");
      if(v===null) return;
      if(!passwordOk(v)){ toast(T("Parol 8–128 belgidan iborat bo‘lsin.","Use 8–128 characters.")); return; }
      b.disabled=true;
      newPassword(b.dataset.n,b.dataset.s,v).then(function(c){
        var id=b.dataset.id,nb={}; nb["keys/"+id]=c.key; nb["owners/"+id]=null; nb["students/"+id+"/pk"]=null;
        nb["students/"+id+"/authVersion"]=2; nb["students/"+id+"/pwSalt"]=c.salt;
        return fetch(BASE+"/.json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(nb)})
          .then(function(r){
            if(!r.ok) throw 0;
            for(var i=0;i<tcList.length;i++) if(tcList[i].id===id){ tcList[i].pk=null; tcList[i].authVersion=2; tcList[i].pwSalt=c.salt; }
            if(S&&S.id===id){ S.pk=c.key; S.authVersion=2; S.pwSalt=c.salt; lset(LS.stu,S); }
            toast(T("Parol yangilandi.","Password updated."));
          });
      }).catch(function(){ toast(T("Parol saqlanmadi.","Could not save the password.")); }).then(function(){ b.disabled=false; });
    };
  });
  out.querySelectorAll(".rt-ml").forEach(function(b){
    b.onclick=function(){
      var x=tcList.filter(function(y){ return y.id===b.dataset.id; })[0];
      if(x) openMail(x,"gmail");
    };
  });
  var mc=document.getElementById("rtMcsv");
  if(mc) mc.onclick=function(){ marksCsv(okl); };
  tcMailBind(okl);
  document.getElementById("rtWipe").onclick=wipeAll;
  annBind();
  if(!ANN_LOADED){
    annListGet(function(all){ ANN_LIST=all; ANN_LOADED=true; refreshAnn(out); });
  }
  document.getElementById("rtTcRef").onclick=tcLoad;
  document.getElementById("rtTcDiagGo").onclick=tcTest;
  document.getElementById("rtSecGo").onclick=tcSecure;
  var rg=document.getElementById("rtRulesGo"); if(rg) rg.onclick=tcRulesShow;
  var db=document.getElementById("rtDup"); if(db) db.onclick=tcDedupe;
  document.getElementById("rtTcOut2").onclick=function(){
    isTc=false; TC_USER=null; tbBgBtn();
    try{ sessionStorage.removeItem("terdu_tc"); localStorage.removeItem(TCG); }catch(e){}
    if(fbOn()&&FB_AUTH) FB_AUTH.signOut();
    var box=document.getElementById("rtTc"); box.dataset.on=""; renderTc();
  };
  document.getElementById("rtCsv").onclick=function(){
    var cur=CFG.topic||"m0";
    var rows=tcList.map(function(x,i){
      var tp=(x.topics||{})[cur]||{};
      return (i+1)+";"+x.name+";"+x.surname+";"+x.group+";"+(x.email||"")+";"+
        (x.total||0)+";"+(tp.b||"")+";"+(tp.q||0)+";"+Math.round((tp.t||0)/60)+";"+(x.status||"pending");
    }).join("\n");
    var a2=document.createElement("a");
    a2.href="data:text/csv;charset=utf-8,"+encodeURIComponent("﻿#;Ism;Familiya;Guruh;Email;Ball;Baho;Test;Daqiqa;Holat\n"+rows);
    a2.download="terdu-reyting.csv"; a2.click();
  };
}

/* ---------- o'qituvchi: CV, pochta, maxfiy kalit ---------- */

/* 📊 baholash jadvali: ism ustuni va sarlavha qotirilgan (mavzular o'ngga surilganda ham ism-familiya ko'rinib turadi).
   Faqat ochilgan guruhlarga tegishli mavzular ko'rsatiladi. Mavzu tanlansa — o'sha mavzu bo'yicha keng jadval va
   amaliy dars bahosi bir bosishda (1–5) qo'yiladi */
var MK_T="all";
function mkTopics(openGs){
  return (CFG.topics||[]).filter(function(t){
    return openGs.some(function(G){
      return !!accState(t,{group:G.g})||G.list.some(function(x){ var tp=(x.topics||{})[t.id]||{}; return tp.b||tp.q||tp.t||tp.s||(x.manual||{})[t.id]; });
    });
  });
}
function mkIc(t,openGs){
  var st=openGs.map(function(G){ return accState(t,{group:G.g}); });
  return st.indexOf("score")>=0?"🟢":st.indexOf("read")>=0?"📖":"🔒";
}
function mkPick(x,t){
  var man=+((x.manual||{})[t.id])||0;
  return '<div class="rt-mkpick" data-id="'+esc(x.id)+'" data-t="'+esc(t.id)+'">'+[1,2,3,4,5].map(function(v){
      return '<button type="button" class="rt-mkb b'+v+(man===v?" on":"")+'" data-v="'+v+'" title="'+esc(markName(v)||String(v))+'">'+v+'</button>'; }).join("")+
    (man?'<button type="button" class="rt-mkb x" data-v="" title="'+T("Bahoni o'chirish","Clear the mark")+'">✕</button>':'')+'</div>';
}
function marksTable(okl){
  var all=(CFG.topics||[]);
  if(!all.length||!okl.length) return "";
  var gs=groupsOf(okl);
  var openGs=gs.filter(function(G){ return TC_OPEN_MARKS[G.g]; });
  var tops=openGs.length?mkTopics(openGs):[];
  if(MK_T!=="all"&&!tops.some(function(t){ return t.id===MK_T; })) MK_T="all";
  var one=MK_T==="all"?null:tops.filter(function(t){ return t.id===MK_T; })[0];
  var n=0, tbl="";
  if(openGs.length&&one){
    var M=metaOf(one.id);
    tbl='<tr><th class="rt-mstk">№ · '+T("Talaba","Student")+'</th><th class="rt-mc">'+T("Baho","Mark")+'</th><th class="rt-mc">'+T("Slaydlar","Slides")+'</th><th class="rt-mc">'+T("Test","Test")+
      '</th><th class="rt-mc">'+T("Vaqt","Time")+'</th><th class="rt-mc">'+T("Amaliy dars bahosi","Practical-class mark")+'</th></tr>';
    tbl='<thead>'+tbl+'</thead><tbody>'+openGs.map(function(G){
      return '<tr class="rt-grow"><td colspan="6"><span class="rt-gl">👥 '+esc(G.g)+' <span class="rt-badge">'+G.list.length+'</span></span></td></tr>'+
        G.list.map(function(x){
          var tp=(x.topics||{})[one.id]||{};
          return '<tr><td class="rt-mstk"><span class="rt-mno">'+(++n)+'</span><b>'+esc(nmFull(x))+'</b></td>'+
            '<td class="rt-mc">'+mkTag(tp.b||0)+'</td><td class="rt-mc">'+(+tp.s||0)+' / '+M.slides+'</td><td class="rt-mc">'+(+tp.q||0)+' / '+M.quiz+'</td>'+
            '<td class="rt-mc">'+(tp.t?hms(+tp.t):'—')+'</td><td class="rt-mc">'+mkPick(x,one)+'</td></tr>';
        }).join("");
    }).join("")+'</tbody>';
  } else if(openGs.length){
    var head='<tr><th class="rt-mstk">№ · '+T("Talaba","Student")+'</th>'+tops.map(function(t){
        return '<th class="rt-mc" title="'+esc(t.title)+'">'+mkIc(t,openGs)+' '+esc(t.id.toUpperCase())+'</th>';
      }).join("")+'<th class="rt-mc">'+T("O'rtacha","Avg")+'</th></tr>';
    tbl='<thead>'+head+'</thead><tbody>'+openGs.map(function(G){
      return '<tr class="rt-grow"><td colspan="'+(tops.length+2)+'"><span class="rt-gl">👥 '+esc(G.g)+' <span class="rt-badge">'+G.list.length+'</span></span></td></tr>'+
        G.list.map(function(x){
          var av=avgMark(x);
          return '<tr><td class="rt-mstk"><span class="rt-mno">'+(++n)+'</span><b>'+esc(nmFull(x))+'</b></td>'+
            tops.map(function(t){
              var tp=(x.topics||{})[t.id]||{}, b=tp.b||0, M=metaOf(t.id);
              var sub=(b||tp.q||tp.t||tp.s)?('📝'+(tp.q||0)+'/'+M.quiz+' · ⏱'+hms(tp.t||0)):T("hali yo'q","not yet");
              var man=(x.manual||{})[t.id];
              return '<td class="rt-mc" title="'+esc(nmFull(x)+" · "+t.title)+'">'+
                '<div class="rt-mkcell">'+mkTag(b)+'<span class="rt-mksub">'+esc(sub)+'</span>'+
                '<button type="button" class="rt-manual'+(man?' on':'')+'" data-id="'+esc(x.id)+'" data-t="'+esc(t.id)+'" data-n="'+esc(nmFull(x))+
                  '" title="'+T("Amaliy dars bahosi (1–5)","Practical-class mark (1–5)")+'">'+(man?('✅ '+man):'➕')+'</button>'+
                '</div></td>';
            }).join("")+
            '<td class="rt-mc">'+mkTag(av.a?+av.a.toFixed(1):0)+'</td></tr>';
        }).join("");
    }).join("")+'</tbody>';
  }
  return '<h3 style="margin:20px 0 4px">📊 '+T("Mavzular bo'yicha baholar","Marks by topic")+'</h3>'+
    '<p class="rt-note" style="margin:0 0 8px">'+T(
      "Har bir mavzu uchun alohida baho: slaydlar 30% + o'qish vaqti 20% + test 50%. Qo'lda qo'ygan amaliy dars bahongiz (➕) o'rtacha bahoga kirmaydi — faqat umumiy reytingga qo'shimcha ball beradi: har bir baho × "+MAN_PTS+" ball (5 = +"+(5*MAN_PTS)+"). Guruh ustiga bosing — o'sha guruh baholari ochiladi.",
      "A separate mark for each topic: slides 30% + reading time 20% + test 50%. Your manual practical-class mark (➕) does not count in the average — it only adds bonus points to the overall rating: each mark × "+MAN_PTS+" points (5 = +"+(5*MAN_PTS)+"). Click a group — that group's marks will open.")+'</p>'+
    '<p class="rt-note" style="margin:0 0 8px">🔁 '+T("Testga ikkinchi urinish berish endi «Talabalar va baholar» bo'limida.","Giving a second test attempt is now in “Students and grades”.")+'</p>'+
    groupTiles(gs,TC_OPEN_MARKS,"marks")+
    (openGs.length?nmSortHtml()+
      '<div class="rt-mktops"><span>📚 '+T("Mavzu:","Topic:")+'</span><button type="button" class="rt-gchip rt-mkt'+(one?"":" on")+'" data-mt="all">'+T("Hammasi","All")+'</button>'+
        tops.map(function(t){ return '<button type="button" class="rt-gchip rt-mkt'+(one&&one.id===t.id?" on":"")+'" data-mt="'+t.id+'" title="'+esc(t.title)+'">'+mkIc(t,openGs)+' '+esc(t.id.toUpperCase())+'</button>'; }).join("")+'</div>'+
      (one?'<p class="rt-note rt-mkone">'+esc(one.title)+' · '+T("Amaliy dars bahosini raqamni bosib qo'ying (yana bosilsa — o'zgaradi, ✕ — o'chadi).","Click a number to set the practical-class mark (click another to change it, ✕ clears it).")+'</p>':'')+
      '<div class="tw rt-mwrap" id="mkWrap"><table class="rt-table rt-mtab'+(one?" one":"")+'">'+tbl+'</table></div>':'')+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'+
      '<button class="btn" id="rtMcsv">⬇ '+T("Baholar CSV","Marks CSV")+'</button></div>';
}
/* amaliy dars bahosini saqlash (bazaga) — jadval o'rni (surilgan joyi) saqlanib qayta chiziladi */
function mkSave(id,tid,num,b){
  if(b) b.disabled=true;
  cloudSetManual(id,tid,num,function(ok){
    if(b) b.disabled=false;
    if(!ok){ toast(T("Saqlanmadi","Not saved")); return; }
    for(var i=0;i<tcList.length;i++){
      if(tcList[i].id===id){
        tcList[i].manual=tcList[i].manual||{};
        if(num===null) delete tcList[i].manual[tid]; else tcList[i].manual[tid]=num;
        tcList[i].manPts=manPts(tcList[i].manual);
        tcList[i].total=Math.round(((tcList[i].autoTotal||0)+tcList[i].manPts+(tcList[i].khPts||0))*10)/10;
      }
    }
    toast(num===null?T("O'chirildi","Cleared"):T("Saqlandi: ","Saved: ")+num);
    tcDraw();
  });
}
/* «Hammasi» ko'rinishida ➕ bosilganda: kichik tanlov (1–5, ✕) */
function mkPop(b){
  var old=document.getElementById("rtMkPop"); if(old){ old.remove(); if(old.dataset.k===b.dataset.id+b.dataset.t) return; }
  var cur=+b.textContent.replace(/\D/g,"")||0;
  var p=el('<div class="rt-mkpop" id="rtMkPop" data-k="'+esc(b.dataset.id+b.dataset.t)+'"><b>'+esc(b.dataset.n||"")+' · '+esc(b.dataset.t.toUpperCase())+'</b><div class="rt-mkpick">'+
    [1,2,3,4,5].map(function(v){ return '<button type="button" class="rt-mkb b'+v+(cur===v?" on":"")+'" data-v="'+v+'">'+v+'</button>'; }).join("")+
    (cur?'<button type="button" class="rt-mkb x" data-v="">✕</button>':'')+'</div></div>');
  document.body.appendChild(p);
  var r=b.getBoundingClientRect(), w=p.offsetWidth;
  p.style.top=Math.round(r.bottom+p.offsetHeight+14>window.innerHeight?r.top-p.offsetHeight-6:r.bottom+6)+"px";
  p.style.left=Math.round(Math.max(8,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-8)))+"px";
  [].forEach.call(p.querySelectorAll(".rt-mkb"),function(x){ x.onclick=function(){ p.remove(); mkSave(b.dataset.id,b.dataset.t,x.dataset.v?+x.dataset.v:null,b); }; });
}
document.addEventListener("click",function(e){ var p=document.getElementById("rtMkPop"); if(p&&!p.contains(e.target)&&!(e.target.closest&&e.target.closest(".rt-manual"))) p.remove(); },true);
document.addEventListener("keydown",function(e){ if(e.key==="Escape"){ var p=document.getElementById("rtMkPop"); if(p) p.remove(); } });
document.addEventListener("scroll",function(e){ var p=document.getElementById("rtMkPop"); if(p&&!p.contains(e.target)) p.remove(); },true);
function marksCsv(okl){
  var tops=liveTopics();
  var head="#;Familiya;Ism;Guruh;"+tops.map(function(t){ return t.id.toUpperCase(); }).join(";")+";O'rtacha";
  var rows=[], i=0;
  groupsOf(okl).forEach(function(G){
    G.list.forEach(function(x){
      var av=avgMark(x);
      rows.push((++i)+";"+x.surname+";"+x.name+";"+G.g+";"+
        tops.map(function(t){ var b=((x.topics||{})[t.id]||{}).b||0; return b||""; }).join(";")+";"+
        (av.a?av.a.toFixed(1):""));
    });
  });
  dl("terdu-baholar-"+today()+".csv","﻿"+head+"\n"+rows.join("\n"));
}
/* ---------- tasdiqlangan talabaga tayyor xat ---------- */
function siteUrl(){
  try{ return location.href.replace(/[^\/]*$/,"").replace(/#.*$/,""); }catch(e){ return ""; }
}
function okMailText(x){
  var nm=(x.name||"")+" "+(x.surname||"");
  return {
    s:T("Tadbirkorlik asoslari — hisobingiz tasdiqlandi","Fundamentals of Entrepreneurship — your account is approved"),
    b:T(
      "Assalomu alaykum, "+nm+"!\n\n"+
      "\"Tadbirkorlik asoslari\" fani platformasida hisobingiz tasdiqlandi. Endi taqdimotlar va testlar siz uchun ochiq.\n\n"+
      "Kirish havolasi: "+siteUrl()+"\n"+
      "Kirish uchun: ism, familiya va o'zingiz tanlagan parol.\n\n"+
      "Har bir mavzu uchun baho avtomatik qo'yiladi: slaydlarni o'qish, sarflangan vaqt va test natijasi hisobga olinadi.\n\n"+
      "Omad tilayman,\nTermiz davlat universiteti · Tadbirkorlik asoslari",
      "Hello "+nm+"!\n\n"+
      "Your account on the \"Fundamentals of Entrepreneurship\" platform has been approved. The slides and the tests are now open to you.\n\n"+
      "Link: "+siteUrl()+"\n"+
      "Log in with your first name, surname and your password.\n\n"+
      "Best regards,\nTermez State University")
  };
}
var FROMK="terdu_from";
function fromMail(){ try{ return localStorage.getItem(FROMK)||""; }catch(e){ return ""; } }
function setFrom(v){ try{ if(v) localStorage.setItem(FROMK,v); else localStorage.removeItem(FROMK); }catch(e){} }
/* Gmail havolasiga authuser qo'shamiz — xat aynan shu hisobdan yoziladi */
function gmailUrl(to,su,body){
  var f=fromMail();
  return "https://mail.google.com/mail/"+(f?"?authuser="+encodeURIComponent(f)+"&":"?")+
    "view=cm&fs=1&to="+encodeURIComponent(to)+"&su="+encodeURIComponent(su)+"&body="+encodeURIComponent(body);
}
function openMail(x,how){
  var e=String(x.email||"").trim();
  if(!okMail(e)){ toast(T("Bu talabada email yo'q","This student has no email")); return; }
  var t=okMailText(x);
  var u=(how==="mailto")
    ? "mailto:"+e+"?subject="+encodeURIComponent(t.s)+"&body="+encodeURIComponent(t.b)
    : gmailUrl(e,t.s,t.b);
  window.open(u,"_blank");
}
/* tasdiqlangandan keyin panel tepasida chiqadigan eslatma */
function okBanner(x){
  var out=document.getElementById("rtTcOut"); if(!out||!x) return;
  var old=document.getElementById("rtOkBan"); if(old) old.remove();
  var has=okMail(x.email);
  var b=el('<div class="rt-okban" id="rtOkBan"><span class="ic">✅</span>'+
    '<div class="t"><b>'+esc(x.name+" "+x.surname)+' — '+T("tasdiqlandi","approved")+'</b>'+
    '<span>'+(has?esc(x.email)+' · '+T("xabar berasizmi?","let them know?")
                 :T("bu talabada email yo'q","this student has no email"))+'</span></div>'+
    (has?'<button class="btn accent" id="rtOkGm">✉️ Gmail</button>'+
         '<button class="btn" id="rtOkMt">📮 '+T("Pochta","Mail")+'</button>':'')+
    '<button class="btn ghost" id="rtOkX">✕</button></div>');
  out.insertBefore(b,out.firstChild);
  var g=document.getElementById("rtOkGm"); if(g) g.onclick=function(){ openMail(x,"gmail"); };
  var m=document.getElementById("rtOkMt"); if(m) m.onclick=function(){ openMail(x,"mailto"); };
  document.getElementById("rtOkX").onclick=function(){ b.remove(); };
}
/* ---------- o'qituvchi paneli: e'lon yuborish ---------- */
var ANN_LIST=[], ANN_LOADED=false, ANN_RES={};
var ANN_POLL_ON=false, ANN_POLL_Q="", ANN_POLL_OPTS=["",""];
var ANN_PICK=null;   /* tanlangan rasm (data URL) — hali yuborilmagan */
function ordWord(n){
  var w=["","Birinchi","Ikkinchi","Uchinchi","To'rtinchi","Beshinchi","Oltinchi","Yettinchi","Sakkizinchi","To'qqizinchi","O'ninchi"];
  var wEn=["","First","Second","Third","Fourth","Fifth","Sixth","Seventh","Eighth","Ninth","Tenth"];
  if(n>=1&&n<w.length) return T(w[n]+" e'lon",wEn[n]+" announcement");
  return T(n+"-e'lon","Announcement "+n);
}
function annItemBox(a,ord){
  var res=ANN_RES[a.at];
  return '<div class="rt-annitem">'+
    '<div class="rt-annitem-head"><b>📢 '+ordWord(ord)+'</b>'+
      '<span class="rt-note" style="margin:0">'+dfmt2(a.at)+'</span>'+
      '<button type="button" class="btn warn sm rt-ann-del" data-at="'+a.at+'">🗑 '+T("O'chirish","Delete")+'</button>'+
    '</div>'+
    (a.img?'<img class="rt-annimg-sm" src="'+esc(a.img)+'" alt="">':'')+
    (a.text?'<div class="rt-anntxt-sm">'+esc(a.text).replace(/\n/g,"<br>")+'</div>':'')+
    (a.poll?('<div class="rt-pollq"><b>📊 '+esc(a.poll.q)+'</b></div>'+
      (res?pollResBox(a.poll,res,a.at):'<p class="rt-note" style="margin-top:4px">'+T("Natijalar yuklanmoqda…","Loading results…")+'</p>')
    ):'')+
  '</div>';
}
function annListBox(){
  if(!ANN_LIST.length) return '<p class="rt-note">'+T("Hali e'lon yuborilmagan.","No announcement sent yet.")+'</p>';
  return ANN_LIST.slice().reverse()
    .map(function(a){ return annItemBox(a,ANN_LIST.indexOf(a)+1); }).join("");
}
function annBox(){
  return '<div class="rt-sec rt-ann"><h4>📢 '+T("Taqdimotga e'lon yuborish","Send an announcement")+'</h4>'+
    '<p class="rt-note" style="margin:0 0 10px">'+T(
      "Talaba taqdimotni ochganda shu yerdagi barcha yangi e'lonlarni ko'radi (birinchi, ikkinchi va h.k.) — \"O'qidim\" deb bosgach taqdimotga o'tadi. Har birini alohida bir marta ko'radi.",
      "The moment a student opens the presentation they see every new announcement here (first, second, and so on) — pressing \"I've read it\" lets them through. Each one is shown separately, once.")+'</p>'+
    (ANN_PICK?'<div class="rt-annprev"><img src="'+esc(ANN_PICK)+'" alt=""><button type="button" id="annImgX" title="'+
      T("Rasmni olib tashlash","Remove the image")+'">✕</button></div>':'')+
    '<textarea id="annTxt" placeholder="'+T("Masalan: Ertaga dars 09:00 da boshlanadi, prezentatsiyani oldindan ko'rib keling.","For example: Tomorrow's class starts at 9:00, please look through the slides beforehand.")+'"></textarea>'+
    '<input type="file" id="annImgIn" accept="image/*" style="display:none">'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'+
      '<button class="btn accent" id="annGo">📢 '+T("Yangi e'lon yuborish","Send a new announcement")+'</button>'+
      '<button class="btn" id="annImgGo">📷 '+(ANN_PICK?T("Rasmni almashtirish","Change the image"):T("Rasm biriktirish","Attach an image"))+'</button>'+
      '<button class="btn'+(ANN_POLL_ON?" accent":"")+'" id="annPollTgl">📊 '+
        (ANN_POLL_ON?T("So'rovnomani olib tashlash","Remove the poll"):T("So'rovnoma qo'shish","Add a poll"))+'</button>'+
    '</div>'+
    (ANN_POLL_ON?pollBuildBox():'')+
    '<div class="rt-annlist" style="margin-top:16px">'+
      '<h4 style="margin:0 0 8px;font-size:13.5px;color:var(--muted)">'+T("Yuborilgan e'lonlar","Sent announcements")+
        (ANN_LIST.length?' <span class="rt-badge">'+ANN_LIST.length+'</span>':'')+'</h4>'+
      annListBox()+
    '</div>'+
    '</div>';
}
function pollBuildBox(){
  return '<div class="rt-pollbuild">'+
    '<label class="rt-note" style="display:block;margin-bottom:4px;font-weight:800">'+T("Savol","Question")+'</label>'+
    '<input type="text" class="rt-poll-in" id="pollQ" value="'+esc(ANN_POLL_Q)+'" placeholder="'+
      T("Masalan: Hammani jamlaydigan Telegram guruh kerakmi?","For example: Do we need a Telegram group for everyone?")+'">'+
    '<label class="rt-note" style="display:block;margin:8px 0 4px;font-weight:800">'+T("Variantlar","Options")+'</label>'+
    ANN_POLL_OPTS.map(function(o,i){
      return '<div class="rt-poll-row"><input type="text" class="rt-poll-in" data-oi="'+i+'" value="'+esc(o)+
        '" placeholder="'+T("Variant","Option")+' '+(i+1)+'">'+
        (ANN_POLL_OPTS.length>2?'<button type="button" class="rt-poll-del" data-oi="'+i+'" title="'+T("O\\'chirish","Remove")+'">✕</button>':'')+
        '</div>';
    }).join("")+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">'+
      (ANN_POLL_OPTS.length<6?'<button type="button" class="btn sm" id="pollAddOpt">➕ '+T("Variant qo'shish","Add option")+'</button>':'')+
      '<button type="button" class="btn sm" id="pollYesNo">⚡ '+T("Tez shablon: Ha / Yo'q","Quick: Yes / No")+'</button>'+
    '</div></div>';
}
function pollResBox(poll,res,at){
  var max=Math.max(1,res.total);
  return '<div class="rt-pollres"><h4 style="margin:8px 0 8px;font-size:14px">📊 '+T("Natijalar","Results")+
    ' <span class="rt-badge">'+res.total+'</span></h4>'+
    poll.opts.map(function(o,i){
      var c=res.counts[i]||0, pc=Math.round(c/max*100);
      return '<div class="row"><span>'+esc(o)+'</span><b>'+c+' ('+pc+'%)</b></div>'+
        '<div class="bar"><i style="width:'+pc+'%"></i></div>';
    }).join("")+
    '<button type="button" class="btn sm rt-poll-res-ref" data-at="'+at+'" style="margin-top:6px">🔄 '+T("Yangilash","Refresh")+'</button></div>';
}
function pollFromState(){
  if(!ANN_POLL_ON) return null;
  var q=(ANN_POLL_Q||"").trim();
  var opts=ANN_POLL_OPTS.map(function(o){ return (o||"").trim(); }).filter(function(o){ return o; });
  if(!q||opts.length<2) return null;
  return {q:q,opts:opts};
}
function annBind(){
  var go=document.getElementById("annGo"); if(!go) return;
  go.onclick=function(){
    var t=document.getElementById("annTxt").value.trim();
    var poll=pollFromState();
    if(ANN_POLL_ON&&!poll){ toast(T("So'rovnoma uchun savol va kamida 2 ta variant kiriting","For the poll, enter a question and at least 2 options")); return; }
    if(!t&&!ANN_PICK&&!poll){ toast(T("Matn yozing, rasm biriktiring yoki so'rovnoma qo'shing","Write a message, attach an image, or add a poll")); return; }
    go.disabled=true;
    annAdd(t,ANN_PICK,poll,function(ok,at){
      go.disabled=false;
      if(!ok){ toast(T("Yuborilmadi — bazani tekshiring","Not sent — check the database")); return; }
      ANN_LIST.push({text:t,img:ANN_PICK,poll:poll,at:at||Date.now()});
      ANN_PICK=null; ANN_POLL_ON=false; ANN_POLL_Q=""; ANN_POLL_OPTS=["",""];
      toast(T("E'lon yuborildi ✅","Announcement sent ✅"));
      if(!pushOn(PUSH.cfg)) setTimeout(function(){ toast("🔕 "+T("Telefonga bildirishnoma sozlanmagan — 📢 E'lon yuborish → 🔔 Telefonga bildirishnoma bo'limida sozlang","Phone notifications are not set up — set them up in 📢 Announcements → 🔔 Phone notifications")); },1800);
      else if(pushAuto()) pushSend(T("📢 Yangi e'lon","📢 New announcement"),t||(poll?"📊 "+poll.q:T("📷 Rasmli e'lon","📷 Announcement with a picture")),null,function(j){ pushReport(j); });
      var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
    });
  };
  var ig=document.getElementById("annImgGo"), inp=document.getElementById("annImgIn");
  if(ig&&inp){
    ig.onclick=function(){ inp.click(); };
    inp.onchange=function(){
      var f=inp.files&&inp.files[0]; if(!f) return;
      if(!/^image\//.test(f.type)){ toast(T("Faqat rasm tanlang","Choose an image only")); return; }
      ig.disabled=true; ig.textContent=T("Tayyorlanmoqda…","Preparing…");
      annShrink(f,function(d){
        ig.disabled=false; ig.textContent="📷 "+T("Rasm biriktirish","Attach an image");
        if(!d){ toast(T("Rasmni o'qib bo'lmadi","Could not read the image")); return; }
        ANN_PICK=d;
        var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
      });
    };
  }
  var ix=document.getElementById("annImgX");
  if(ix) ix.onclick=function(){
    ANN_PICK=null;
    var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
  };
  var pt=document.getElementById("annPollTgl");
  if(pt) pt.onclick=function(){
    ANN_POLL_ON=!ANN_POLL_ON;
    if(ANN_POLL_ON&&ANN_POLL_OPTS.length<2) ANN_POLL_OPTS=["",""];
    var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
  };
  var pq=document.getElementById("pollQ");
  if(pq) pq.oninput=function(){ ANN_POLL_Q=pq.value; };
  document.querySelectorAll(".rt-poll-in[data-oi]").forEach(function(oi){
    oi.oninput=function(){ ANN_POLL_OPTS[+oi.dataset.oi]=oi.value; };
  });
  document.querySelectorAll(".rt-poll-del[data-oi]").forEach(function(b){
    b.onclick=function(){
      if(ANN_POLL_OPTS.length<=2) return;
      ANN_POLL_OPTS.splice(+b.dataset.oi,1);
      var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
    };
  });
  var pa=document.getElementById("pollAddOpt");
  if(pa) pa.onclick=function(){
    if(ANN_POLL_OPTS.length>=6) return;
    ANN_POLL_OPTS.push("");
    var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
  };
  var py=document.getElementById("pollYesNo");
  if(py) py.onclick=function(){
    ANN_POLL_OPTS=[T("Ha","Yes"),T("Yo'q","No")];
    var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
  };
  document.querySelectorAll(".rt-ann-del").forEach(function(b){
    b.onclick=function(){
      var at=b.dataset.at;
      if(!confirm(T("Bu e'lon o'chirilsinmi?","Delete this announcement?"))) return;
      b.disabled=true;
      annDelete(at,function(ok){
        if(!ok){ b.disabled=false; toast(T("Bajarilmadi","Failed")); return; }
        ANN_LIST=ANN_LIST.filter(function(x){ return String(x.at)!==String(at); });
        delete ANN_RES[at];
        toast(T("O'chirildi","Deleted"));
        var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
      });
    };
  });
  document.querySelectorAll(".rt-poll-res-ref").forEach(function(b){
    b.onclick=function(){
      var at=b.dataset.at;
      var item=ANN_LIST.filter(function(x){ return String(x.at)===String(at); })[0];
      if(!item||!item.poll) return;
      b.disabled=true;
      pollResults(at,item.poll.opts.length,function(res){
        ANN_RES[at]=res;
        var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
      });
    };
  });
  ANN_LIST.forEach(function(a){
    if(a.poll&&!ANN_RES[a.at]){
      pollResults(a.at,a.poll.opts.length,function(res){
        ANN_RES[a.at]=res;
        var box=document.getElementById("rtTcOut"); if(box) refreshAnn(box);
      });
    }
  });
}
function refreshAnn(out){
  var holder=out.querySelector(".rt-ann-holder"); if(!holder) return;
  holder.innerHTML=annBox(); annBind();
}
function dfmt2(ts){ var d=new Date(ts); return dfmt(d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2))+" "+
  ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2); }
function mails(list){
  var seen={}, out=[];
  list.forEach(function(x){
    var e=String(x.email||"").trim().toLowerCase();
    if(okMail(e)&&!seen[e]){ seen[e]=1; out.push(e); }
  });
  return out;
}
function tcMailBox(okl){
  var m=mails(okl), no=okl.length-m.length;
  return '<div class="rt-sec rt-mail"><h4>📧 '+T("Hammaga bitta xabar yuborish","Send one message to everyone")+
    ' <span class="rt-badge">'+m.length+'</span></h4>'+
    '<p class="rt-note" style="margin:0 0 10px">'+T(
      "Matnni yozing va pochtangizda oching — barcha talabalar BCC (yashirin nusxa) da bo'ladi, ya'ni bir-birining manzilini ko'rmaydi.",
      "Write the text and open it in your mail app — every student goes into BCC, so they cannot see each other's addresses.")+
      (no>0?' <b>'+no+'</b> '+T("talabada email yo'q.","students have no email yet."):'')+'</p>'+
    '<div class="rt-from"><label>'+T("Xat yuboriladigan pochtangiz","Your sending address")+
      '<input id="mlFrom" type="email" placeholder="siz@gmail.com" value="'+esc(fromMail())+'"></label>'+
      '<span class="rt-note">'+T("Gmail aynan shu hisobda ochiladi. Bo'sh qoldirsangiz — brauzerda ochiq turgan hisob ishlatiladi.",
        "Gmail will open in this account. If left empty, whichever account is signed in will be used.")+'</span></div>'+
    '<div class="rt-form" style="max-width:none;margin:0 0 10px">'+
      '<label>'+T("Mavzu","Subject")+'<input id="mlSub" placeholder="'+T("Masalan: Ertangi dars haqida","For example: About tomorrow\'s class")+'"></label></div>'+
    '<textarea id="mlBody" placeholder="'+T("Xabar matni…","Message text…")+'"></textarea>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'+
      '<button class="btn accent" id="mlGm">✉️ Gmail</button>'+
      '<button class="btn vio" id="mlMt">📮 '+T("Pochta ilovasi","Mail app")+'</button>'+
      '<button class="btn" id="mlCp">📋 '+T("Emaillarni nusxalash","Copy addresses")+'</button>'+
    '</div><p class="rt-note" id="mlMsg"></p></div>';
}
function tcMailBind(okl){
  var ff=document.getElementById("mlFrom");
  if(ff) ff.onchange=function(){
    var v=ff.value.trim();
    if(v&&!okMail(v)){ toast(T("Email noto'g'ri","Invalid email")); return; }
    setFrom(v); toast(v?T("Saqlandi: ","Saved: ")+v:T("Bekor qilindi","Cleared"));
  };
  var gm=document.getElementById("mlGm"); if(!gm) return;
  var m=mails(okl);
  function txt(){
    return {s:(document.getElementById("mlSub")||{}).value||"",
            b:(document.getElementById("mlBody")||{}).value||""};
  }
  function note(t){ var n=document.getElementById("mlMsg"); if(n) n.textContent=t; }
  function guard(){
    if(!m.length){ note(T("Hech kimda email yo'q.","Nobody has an email yet.")); return false; }
    return true;
  }
  /* uzun ro'yxatni bo'laklarga bo'lamiz — havola uzunligi cheklangan */
  function parts(){
    var out=[], step=45;
    for(var i=0;i<m.length;i+=step) out.push(m.slice(i,i+step));
    return out;
  }
  function open1(mk){
    if(!guard()) return;
    var t=txt(), ps=parts();
    ps.forEach(function(chunk,i){
      setTimeout(function(){ window.open(mk(chunk,t),"_blank"); },i*700);
    });
    note(ps.length>1
      ? T("Ro'yxat uzun — "+ps.length+" ta oyna ochiladi (har birida 45 tagacha manzil).",
          ps.length+" windows will open (up to 45 addresses each).")
      : T("Pochta oynasi ochildi. Yuborishni o'zingiz tasdiqlaysiz.","The mail window is open. You send it yourself."));
  }
  gm.onclick=function(){ open1(function(c,t){
    var f=fromMail();
    return "https://mail.google.com/mail/"+(f?"?authuser="+encodeURIComponent(f)+"&":"?")+
      "view=cm&fs=1&to=&bcc="+encodeURIComponent(c.join(","))+
      "&su="+encodeURIComponent(t.s)+"&body="+encodeURIComponent(t.b); }); };
  document.getElementById("mlMt").onclick=function(){ open1(function(c,t){
    return "mailto:?bcc="+encodeURIComponent(c.join(","))+
      "&subject="+encodeURIComponent(t.s)+"&body="+encodeURIComponent(t.b); }); };
  document.getElementById("mlCp").onclick=function(){
    if(!guard()) return;
    var str=m.join(", ");
    function done(){ note(T("Nusxalandi: ","Copied: ")+m.length+" "+T("ta manzil","addresses")); toast(T("Nusxalandi ✅","Copied ✅")); }
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(str).then(done,function(){ note(str); });
    } else { note(str); }
  };
}

function wipeAll(){
  var n=tcList.length;
  if(!confirm(T("DIQQAT! Barcha talabalar ro'yxati butunlay o'chiriladi ("+n+" ta). Ballar, natijalar va emaillar qaytarib bo'lmaydi.\n\nDavom etasizmi?",
    "WARNING! The whole student list will be deleted ("+n+" records). Points, results and emails cannot be restored.\n\nContinue?"))) return;
  var word=T("O'CHIR","DELETE");
  var v=prompt(T("Tasdiqlash uchun shu so'zni yozing: ","Type this word to confirm: ")+word,"");
  if(String(v||"").trim().toUpperCase()!==word) { toast(T("Bekor qilindi","Cancelled")); return; }
  var b=document.getElementById("rtWipe"); if(b){ b.disabled=true; b.textContent=T("O'chirilmoqda…","Deleting…"); }
  if(!cloudOn||!BASE){ tcList=[]; wipeLocal("reset"); return; }
  /* avval zaxira: CSV faylini yuklab beramiz */
  var back=tcList.map(function(x,i){
    return (i+1)+";"+x.name+";"+x.surname+";"+x.group+";"+(x.email||"")+";"+(x.total||0)+";"+(x.status||"");
  }).join("\n");
  if(tcList.length) dl("terdu-zaxira-"+today()+".csv","\ufeff#;Ism;Familiya;Guruh;Email;Ball;Holat\n"+back);
  var ids=tcList.filter(function(x){ return !independent(x); }).map(function(x){ return x.id; }),updates={};
  ids.forEach(function(id){ ["students","owners","keys","priv"].forEach(function(node){ updates[node+"/"+id]=null; }); });
  fetch(BASE+"/.json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(updates)}).then(function(r){
    if(!r.ok) throw 0;
    tcList=[]; toast(T("Talabalar ro‘yxati tozalandi","University student list cleared"));
    if(S&&ids.indexOf(S.id)>=0){ DEAD=true; setTimeout(function(){ wipeLocal("reset"); },900); }
    else tcLoad();
  }).catch(function(){
    if(b){ b.disabled=false; b.textContent="\ud83e\uddf9 "+T("Talabalarni tozalash","Clear university students"); }
    toast(T("O'chirib bo'lmadi — qoidalarni tekshiring","Could not delete — check the rules"));
  });
}
function under(hide){            /* ro'yxat/kutish ekrani ustidan ochilganda uni yashiradi */
  ["rtGate","rtWait","rtSplash"].forEach(function(id){
    var d=document.getElementById(id); if(d) d.style.visibility=hide?"hidden":"";
  });
}
function closeOv(){
  var o=document.getElementById("rtOv"); if(o) o.classList.remove("show");
  under(false);
}
function openOv(tab){
  if(independent(S)&&typeof tab!=="string") tab="me";
  if(independent(S)&&tab==="top") tab="me";
  var o=overlay();
  if(independent(S)){
    o.querySelector(".rt-head h2").textContent=T("Mening o‘qishim","My learning");
    o.querySelector('[data-p="top"]').hidden=true;
    o.querySelector('[data-p="me"]').textContent=T("O‘qish jarayoni","Reading progress");
  } o.classList.add("show"); under(true);
  renderTop(); renderMe(); renderTp(); renderCv(); renderTc();
  if(tab){
    var t=o.querySelector('.rt-tab[data-p="'+tab+'"]');
    if(t) t.click();
  }
}

/* ---------- ishga tushirish ---------- */
/* ---------- ustozga xabar (Telegram) ---------- */
function askBar(){
  if(!CFG.teacherTg) return;
  var tools=document.querySelector(".topbar .tools"); if(!tools) return;
  var old=document.getElementById("rtAsk"); if(old) old.remove();
  var b=el('<a class="rt-ask" id="rtAsk" href="'+esc(CFG.teacherTg)+'" target="_blank" rel="noopener" '+
    'title="'+T("Telegram orqali to\'g\'ridan-to\'g\'ri yozing","Write directly on Telegram")+'">'+
    '<i class="tb-ic a-wave">🙋</i> <b>'+T("Savol va takliflar","Questions & ideas")+'</b></a>');
  var rg=document.getElementById("rtReg");   /* mehmonda «Kirish» va «Ro'yxatdan o'tish» undan oldin turadi */
  tools.insertBefore(b,rg&&rg.parentNode===tools?rg.nextSibling:tools.firstChild);   /* aks holda eng birinchi o'rinda tursin */
}
/* 📚 topbardagi mavzular: bitta tugma («📖 3-mavzu ▾») — bosilganda hamma mavzular ro'yxati ochiladi, talaba keragini tanlaydi.
   Ro'yxat body ga qo'yiladi (topbarning blur effekti ichida fixed oyna noto'g'ri joylashadi) */
function navClose(){ var m=document.getElementById("rtNavMenu"), b=document.getElementById("rtNavBtn"); if(m) m.remove(); if(b) b.setAttribute("aria-expanded","false"); }
function navBuild(){
  var tools=document.querySelector(".topbar .tools"); if(!tools) return;
  var old=document.getElementById("rtNav"); if(old) old.remove(); navClose();
  var pc=pageCourse(), tops=pc?courseTopics(pc):(CFG.topics||[]), ci=-1;
  tops.forEach(function(x,i){ if(x.id===CFG.topic) ci=i; });
  var wrap=el('<span id="rtNav"></span>');
  var btn=el('<button type="button" class="rt-nav cur rt-navbtn" id="rtNavBtn" aria-haspopup="true" aria-expanded="false" title="'+T("Mavzular ro\'yxati","Topics")+'">'+
    (ci>=0?'<i class="tb-ic a-flip">📖</i> '+T((ci+1)+"-mavzu","Topic "+(ci+1)):'<i class="tb-ic a-flip">📚</i> '+T("Mavzular","Topics"))+' <span class="rt-navcar">▾</span></button>');
  wrap.appendChild(btn);
  btn.onclick=function(e){
    e.stopPropagation();
    if(document.getElementById("rtNavMenu")){ navClose(); return; }
    var nOpen=tops.filter(function(x){ return x.id===CFG.topic||topicOpen(x); }).length;
    var m=el('<div class="rt-navmenu" id="rtNavMenu" role="menu"><div class="rt-navhd"><b>📚 '+T("Mavzular","Topics")+'</b><span>'+nOpen+' / '+tops.length+' '+T("ochiq","open")+'</span></div>'+
      (HOME?'':'<a class="rt-navi rt-navhome" role="menuitem" href="'+esc(coursePage())+'">🏠<span><b>'+T("Fan sahifasi","Course page")+'</b><small>'+esc(pc&&pc.title||"")+' — '+T("barcha mavzular","all topics")+'</small></span></a>')+
      '<a class="rt-navi rt-navhome" role="menuitem" href="index.html">🌐<span><b>'+T("Barcha fanlar","All courses")+'</b><small>'+T("Sayt haqida va fanlar ro'yxati","About the site and the course list")+'</small></span></a></div>');
    tops.forEach(function(x,i){
      var lab=T((i+1)+"-mavzu","Topic "+(i+1)), ttl=esc(String(x.title||"").replace(/^M\d+\s*·\s*/,"")), it;
      if(i===ci) it=el('<div class="rt-navi cur" role="menuitem">📖<span><b>'+lab+'</b><small>'+ttl+'</small></span><em>'+T("hozir","now")+'</em></div>');
      else if(topicRead(x)) it=el('<a class="rt-navi ro" role="menuitem" href="'+esc(x.file)+'">📖<span><b>'+lab+'</b><small>'+ttl+'</small></span><em>'+T("o\'qish","reading")+'</em></a>');
      else if(topicOpen(x)) it=el('<a class="rt-navi" role="menuitem" href="'+esc(x.file)+'">📗<span><b>'+lab+'</b><small>'+ttl+'</small></span></a>');
      else { it=el('<button type="button" class="rt-navi lock" role="menuitem">🔒<span><b>'+lab+'</b><small>'+ttl+'</small></span><em>'+T("yopiq","locked")+'</em></button>');
             it.onclick=function(){ navClose(); if(x.open) accModal(x); else toast(T("Bu mavzu hali yopiq — o\'qituvchi darsda ochadi","This topic is still locked — the teacher opens it in class")); }; }
      m.appendChild(it);
    });
    document.body.appendChild(m);
    var r=btn.getBoundingClientRect(), w=Math.min(380,window.innerWidth-16);
    m.style.width=w+"px"; m.style.top=Math.round(r.bottom+6)+"px";
    m.style.left=Math.round(Math.max(8,Math.min(r.left,window.innerWidth-w-8)))+"px";
    m.style.maxHeight=Math.max(200,window.innerHeight-r.bottom-20)+"px";
    btn.setAttribute("aria-expanded","true");
    var c=m.querySelector(".rt-navi.cur"); if(c&&c.scrollIntoView) c.scrollIntoView({block:"nearest"});
  };
  var sp=document.querySelector('.topbar .spacer');
  if(PORTAL){ /* portalda mavzular tugmasi yo'q — fanlar sahifaning o'zida */ }
  else if(sp&&sp.parentNode) sp.parentNode.insertBefore(wrap,sp); else tools.insertBefore(wrap,tools.firstChild);
  if(RO){ roMsg(); roChip(); }             /* 📖 belgisi mavzular tugmasi yonida (til almashganda ham) */
  if(GUEST){ guestMsg(); guestChipSet(document.getElementById("rtChip")); }
  var br=document.querySelector(".topbar .brand");      /* logo va «TerDU» — fan sahifasiga */
  if(br&&!HOME&&!br.dataset.home){ br.dataset.home="1"; br.style.cursor="pointer"; br.title=T("Fan sahifasi — barcha mavzular","Course page — all topics");
    br.addEventListener("click",function(){ location.href=coursePage(); }); }
  var td=document.getElementById("rtTodo"); if(td) td.remove();
  todoChip();                               /* 📋 «Menga nima qoldi?» */
}
document.addEventListener("click",function(e){ var m=document.getElementById("rtNavMenu"); if(m&&!m.contains(e.target)) navClose(); });
document.addEventListener("keydown",function(e){ if(e.key==="Escape") navClose(); });
window.addEventListener("resize",navClose);
function chip(){
  var tools=document.querySelector(".topbar .tools"); if(!tools) return;
  var dup=document.getElementById("rtChip"); if(dup) dup.remove();
  var c=el('<button class="rt-chip" id="rtChip" title="'+T("Reyting va ballaringiz","Rating and your points")+'"><i class="tb-ic a-shine">🏆</i></button>');
  tools.insertBefore(c,tools.firstChild);
  var oa=document.getElementById("rtArena"); if(oa) oa.remove();     /* joyida kirgach chip() qayta chaqiriladi — «Arena» ikkita bo'lib qolmasin */
  var ar=el(ARENA_OPEN
    ? '<a class="rt-chip" id="rtArena" href="arena.html" title="'+T("O\'yin arenasi — talabalar musobaqasi","Game Arena — student competitions")+'"><i class="tb-ic a-wiggle">🎮</i> <b>'+T("Arena","Arena")+'</b></a>'
    : '<button class="rt-chip" id="rtArena" title="'+T("Arena vaqtincha yopiq","The arena is closed for now")+'"><i class="tb-ic a-wiggle">🎮</i> <b>'+T("Arena","Arena")+'</b> 🔒</button>');
  if(!independent(S)) tools.insertBefore(ar,c.nextSibling);
  if(!ARENA_OPEN) ar.onclick=arenaShut;
  c.onclick=function(){ openOv(independent(S)?"me":undefined); };
  if(!S) guestChipSet(c);                   /* hisobsiz: 🏆 o'rniga «🔑 Kirish» */
  appBtn();
  askBar();                                 /* "Ustozga xabar" doim chapdan birinchi */
  chipUpdate(); avChip();
  navBuild();
  var lb=document.getElementById("btnLang");
  if(lb) lb.addEventListener("click",function(){ setTimeout(function(){ navBuild(); chipUpdate(); askBar(); appBtn(); maintChip(); tbDeck(); if(HOME) homeRender(); },30); });
  maintChip(); bellChip();
  tbDeck();
}
/* ---------- 🧭 topbar: jonli belgilar, ☀️/🌙 almashtirgich, o'qituvchi tanlaydigan fon ----------
   «Slaydlar» va «Ekran» tugmalari CSS da yashirilgan (klaviaturadagi O / F ishlayveradi). Taqdimotning o'z #btnTheme
   tugmasi yashirin qoladi — yangi almashtirgich uni bosadi, holatni <html data-theme> dan oladi */
function tbIcon(id,cls){
  var b=document.getElementById(id); if(!b||b.querySelector(".tb-ic")) return;
  var n=b.firstChild; if(!n||n.nodeType!==3) return;
  var m=/^\s*([^\sA-Za-z0-9]+)\s*/.exec(n.nodeValue); if(!m) return;
  n.nodeValue=" "+n.nodeValue.slice(m[0].length);
  var i=document.createElement("i"); i.className="tb-ic "+cls; i.textContent=m[1]; b.insertBefore(i,n);
}
function tbDeck(){
  var tb=document.querySelector(".topbar"); if(!tb) return;
  var full=document.getElementById("btnFull");
  if(full&&!full.dataset.ready){
    full.dataset.ready="1"; full.removeAttribute("data-ui");
    var fullSync=function(){ var on=!!document.fullscreenElement;
      full.textContent=(on?"⤢ ":"⛶ ")+T(on?"Ekrandan chiqish":"To'liq ekran",on?"Exit full screen":"Full screen");
      full.title=full.textContent+" (F)"; full.setAttribute("aria-pressed",on?"true":"false"); };
    full.onclick=function(){
      var req=document.fullscreenElement?document.exitFullscreen&&document.exitFullscreen.bind(document):document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen.bind(document.documentElement);
      if(!req){ toast(T("Bu brauzer to'liq ekranni qo'llamaydi.","Full screen is unavailable in this browser.")); return; }
      try{ Promise.resolve(req()).catch(function(){ toast(T("To'liq ekranga o'tib bo'lmadi.","Could not enter full screen.")); }); }catch(e){ fullSync(); }
    };
    document.addEventListener("fullscreenchange",fullSync);
    if(window.MutationObserver) new MutationObserver(fullSync).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
    fullSync();
  }
  tbIcon("btnLang","a-spin"); tbIcon("btnTimer","a-tick"); tbIcon("btnPrint","a-bob"); tbIcon("btnHelp","a-wobble");
  if(document.getElementById("btnTheme")&&!document.getElementById("rtTheme")){
    var t=el('<button type="button" class="rt-theme" id="rtTheme" role="switch"><span class="rt-th-sun">☀️</span><span class="rt-th-moon">🌙</span><i class="rt-th-knob"></i></button>');
    tb.appendChild(t);
    var sync=function(){ var d=document.documentElement.getAttribute("data-theme")==="dark";
      t.classList.toggle("dark",d); t.setAttribute("aria-checked",d?"true":"false");
      t.title=d?T("Kunduzgi rejimga o'tish (D)","Switch to light mode (D)"):T("Tungi rejimga o'tish (D)","Switch to dark mode (D)"); };
    t.onclick=function(){ document.getElementById("btnTheme").click(); };
    sync(); if(window.MutationObserver) new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme","lang"]});
  }
  tbBgBtn();
}
/* 🎨 topbar foni: o'qituvchi tanlaydi (meta/tb = {bg, at} — meta ga faqat o'qituvchi yozadi), hamma ko'radi.
   Ranglar va naqshlar engine_css'da (.topbar.tbg-<id>); dk — to'q fon (TerDU yozuvi oq) */
var TB_BG=[["t0","Standart","Standard",0],["t1","TerDU yashil","TerDU green",1],["t2","Bo'r doskasi","Chalkboard",1],["t3","Katak daftar","Grid notebook",0],
  ["t4","Chiziqli daftar","Lined notebook",0],["t5","Formulalar","Formulas",0],["t6","Biznes grafik","Business chart",0],["t7","Kitob javoni","Bookshelf",0],
  ["t8","Rangli qalamlar","Coloured pencils",0],["t9","Bilim osmoni","Sky of knowledge",1],["t10","G'oyalar","Ideas",0],["t11","Bitiruv","Graduation",1],
  ["t12","Atom va fan","Atom & science",0],["t13","Atlas naqshi","Atlas pattern",0],["t14","Akvarel","Watercolour",0]];
var TB_CUR="";
function tbBgSet(id){
  var tb=document.querySelector(".topbar"); if(!tb) return;
  var z=TB_BG.filter(function(x){ return x[0]===id; })[0]||TB_BG[0];
  TB_CUR=z[0];
  tb.className=tb.className.replace(/\s*\btbg(-\w+)?\b|\s*\btb-dk\b/g,"");
  if(z[0]!=="t0") tb.classList.add("tbg","tbg-"+z[0]);
  if(z[3]) tb.classList.add("tb-dk");
}
function tbBgLoad(){
  try{ tbBgSet(localStorage.getItem("terdu_tbbg")||"t0"); }catch(e){}
  if(!cloudOn||!BASE) return;
  window.fetch(BASE+"/meta/tb.json").then(function(r){ if(!r.ok) throw 0; return r.json(); }).then(function(v){
    var id=(v&&v.bg)||"t0"; tbBgSet(id); try{ localStorage.setItem("terdu_tbbg",id); }catch(e){}
  }).catch(function(){});                   /* tarmoq xatosi — saqlangani qoladi */
}
function tbBgClose(){ var m=document.getElementById("rtTbMenu"); if(m) m.remove(); }
function tbBgBtn(){
  var tools=document.querySelector(".topbar .tools"), old=document.getElementById("rtTbBg");
  if(!isTc){ if(old) old.remove(); return; }
  if(old||!tools) return;
  var b=el('<button type="button" class="rt-chip rt-tbbg" id="rtTbBg" title="'+T("Topbar fonini tanlash (faqat o\'qituvchi)","Choose the toolbar background (teacher only)")+'"><i class="tb-ic a-spin">🎨</i></button>');
  tools.appendChild(b);
  b.onclick=function(e){
    e.stopPropagation();
    if(document.getElementById("rtTbMenu")){ tbBgClose(); return; }
    var m=el('<div class="rt-tbmenu" id="rtTbMenu"><div class="rt-navhd"><b>🎨 '+T("Topbar foni","Toolbar background")+'</b><span>'+T("hamma talabalarda ko\'rinadi","shown to all students")+'</span></div><div class="rt-tbgrid"></div></div>');
    var g=m.querySelector(".rt-tbgrid");
    TB_BG.forEach(function(z){
      var it=el('<button type="button" class="rt-tbopt'+(z[0]===TB_CUR?" on":"")+'" data-id="'+z[0]+'"><span class="rt-tbprev topbar'+(z[0]==="t0"?"":" tbg tbg-"+z[0])+(z[3]?" tb-dk":"")+'"><b>TerDU</b></span><small>'+T(z[1],z[2])+'</small></button>');
      it.onclick=function(){
        var id=z[0], prev=TB_CUR; tbBgSet(id);
        [].forEach.call(g.querySelectorAll(".rt-tbopt"),function(o){ o.classList.toggle("on",o.dataset.id===id); });
        fetch(BASE+"/meta/tb.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({bg:id,at:Date.now()})})
          .then(function(r){ if(!r.ok) throw 0; try{ localStorage.setItem("terdu_tbbg",id); }catch(e){} toast(T("✅ Topbar foni saqlandi — talabalarda sahifa ochilganda ko'rinadi","✅ Saved — students see it when they open the page")); })
          .catch(function(){ tbBgSet(prev); toast(T("Saqlanmadi — Google bilan kirganingizni tekshiring","Not saved — check that you are signed in with Google")); });
      };
      g.appendChild(it);
    });
    document.body.appendChild(m);
    var r=b.getBoundingClientRect(), w=Math.min(420,window.innerWidth-16);
    m.style.width=w+"px"; m.style.top=Math.round(r.bottom+6)+"px";
    m.style.left=Math.round(Math.max(8,Math.min(r.right-w,window.innerWidth-w-8)))+"px";
    m.style.maxHeight=Math.max(220,window.innerHeight-r.bottom-20)+"px";
  };
}
document.addEventListener("click",function(e){ var m=document.getElementById("rtTbMenu"); if(m&&!m.contains(e.target)) tbBgClose(); });
document.addEventListener("keydown",function(e){ if(e.key==="Escape") tbBgClose(); });
/* ---------- 📲 ilovani yuklash (PWA, pwa.js dagi window.TerduPWA) ----------
   Topbar'dagi tugma: Chrome/Edge da tizimning o'rnatish oynasi, qolganlarida qadamma-qadam yo'riqnoma.
   Ilova ichida (standalone) ochilganda tugma ham, tavsiya xabari ham chiqmaydi. */
function appInstall(done){
  var A=window.TerduPWA; if(!A) return;
  A.install(function(r){
    if(r==="accepted") toast(T("✅ Ilova o'rnatildi — endi uni bosh ekrandagi «TerDU Biznes» belgisidan oching","✅ The app is installed — open it from the «TerDU Biznes» icon on your home screen"));
    if(done) done(r);
  });
}
function appBtn(){
  var A=window.TerduPWA, old=document.getElementById("rtApp"), tools=document.querySelector(".topbar .tools");
  if(old) old.remove();
  if(!A||A.standalone||!tools) return;
  var b=el('<button type="button" class="rt-chip rt-app" id="rtApp" title="'+T("Saytni telefon yoki kompyuterga ilova qilib o'rnatish","Install the site as an app on your phone or computer")+'"><i class="tb-ic a-buzz">📲</i> <b>'+T("Ilovani yuklash","Get the app")+'</b></button>');
  var ar=document.getElementById("rtArena");
  if(ar&&ar.parentNode===tools) tools.insertBefore(b,ar.nextSibling); else tools.insertBefore(b,tools.firstChild);
  b.onclick=function(){ appInstall(); };
}
window.addEventListener("terdu-pwa",function(){ if(document.getElementById("rtChip")) appBtn(); });
/* hammaga bir marta: tizim to'g'ri ishlashi uchun ilovani o'rnatish tavsiyasi (RT_CFG.pwaMsg — xabar belgisi;
   uni o'zgartirilsa xabar yana bir marta chiqadi). Har qurilmada bir marta; boshqa oyna yoki test ochiq bo'lsa kutadi. */
function pwaAsk(n){
  var A=window.TerduPWA, id=CFG.pwaMsg; n=n||0;
  if(!id||n>60) return;
  if(!A){ setTimeout(function(){ pwaAsk(n+1); },1000); return; }
  if(A.standalone) return;
  var seen=""; try{ seen=localStorage.getItem("terdu_pwa_msg")||""; }catch(e){}
  if(seen===id) return;
  if(document.querySelector(".rt-gate")||document.getElementById("pwaHelp")||document.body.classList.contains("qt-live")){ setTimeout(function(){ pwaAsk(n+1); },4000); return; }
  try{ localStorage.setItem("terdu_pwa_msg",id); }catch(e){}
  var g=el('<div class="rt-gate" id="rtPwaMsg"><div class="rt-box rt-pwabox">'+
    '<div class="rt-pwaic"><img src="fayllar/ilova/icon-192.png" alt=""></div>'+
    '<h2>📲 '+T("TerDU ilovasini o'rnating","Install the TerDU app")+'</h2>'+
    '<p class="rt-pwalead">'+T("Tizim to'g'ri ishlashi uchun saytni telefoningizga <b>ilova qilib o'rnatishni</b> tavsiya qilamiz. Bu bir daqiqa ham olmaydi.",
      "For everything to work properly, we recommend <b>installing the site as an app</b> on your phone. It takes less than a minute.")+'</p>'+
    '<ul class="rt-pwalist">'+
      '<li>🔔 '+T("O'qituvchi e'lonlari va jonli test haqidagi <b>bildirishnomalar</b> telefoningizga keladi (iPhone'da faqat ilova orqali)","Teacher announcements and live-test <b>notifications</b> reach your phone (on iPhone only through the app)")+'</li>'+
      '<li>⚡ '+T("Bosh ekrandagi belgidan <b>bir bosishda</b> ochiladi — havolani qidirib o'tirmaysiz","Opens in <b>one tap</b> from the home-screen icon — no searching for the link")+'</li>'+
      '<li>🖥 '+T("To'liq ekranda, brauzer panellarisiz — slaydlar va testlar qulayroq","Full screen without browser bars — slides and tests are easier")+'</li>'+
      '<li>📶 '+T("Ochilgan mavzular keyingi safar tezroq yuklanadi","Topics you have opened load faster next time")+'</li>'+
    '</ul>'+
    '<div class="rt-pwabtns"><button class="btn accent" id="rtPwaGo">📲 '+T("Ilovani o'rnatish","Install the app")+'</button>'+
      '<button class="btn" id="rtPwaLater">'+T("Keyinroq","Later")+'</button></div>'+
    '<p class="rt-note" style="text-align:center;margin:10px 0 0">'+T("Keyin ham o'rnatish mumkin: taqdimot tepasidagi «📲 Ilovani yuklash» tugmasi.","You can install later too: the «📲 Get the app» button at the top of the presentation.")+'</p>'+
    '</div></div>');
  document.body.appendChild(g);
  document.getElementById("rtPwaLater").onclick=function(){ g.remove(); };
  document.getElementById("rtPwaGo").onclick=function(){ g.remove(); appInstall(); };
}
var wIv=null;
function watchStatus(){
  if(!cloudOn||!S||wIv) return;
  wIv=setInterval(function(){
    if(document.hidden) return;
    cloudHas(S.id,function(has){
      if(has===false){ DEAD=true; wipeLocal("gone"); return; }
      if(has!==true) return;
      cloudStatusOf(S.id,function(st){
        if(st&&!accountReady(st)){ S.status=st; lset(LS.stu,S); location.reload(); }
      });
    });
  },60000);
}
var started=false;
/* ---------- ustoz e'loni: taqdimot ochilganda birinchi bo'lib ko'rinadi ---------- */
/* har bir e'lon /meta/announcements/<at> ga alohida yoziladi — hammasi saqlanadi,
   talaba ularni birinchi, ikkinchi va h.k. tartibda ko'radi */
function annListGet(cb){
  if(!cloudOn||!BASE){ cb([]); return; }
  fetch(BASE+"/meta/announcements.json").then(function(r){ return r.ok?r.json():null; })
    .then(function(v){
      var out=[];
      if(v) for(var k in v){ var x=v[k]; if(x&&x.at&&(x.text||x.img||x.poll)) out.push(x); }
      out.sort(function(x,y){ return x.at-y.at; });
      cb(out);
    }).catch(function(){ cb([]); });
}
function annAdd(text,img,poll,cb){
  if(!cloudOn||!BASE){ cb&&cb(false); return; }
  var at=Date.now();
  var v={text:text||"",img:img||null,poll:poll||null,at:at};
  fetch(BASE+"/meta/announcements/"+at+".json",{method:"PUT",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(v)}).then(function(r){ cb&&cb(r.ok,at); }).catch(function(){ cb&&cb(false); });
}
function annDelete(at,cb){
  if(!cloudOn||!BASE){ cb&&cb(false); return; }
  fetch(BASE+"/meta/announcements/"+at+".json",{method:"DELETE"})
    .then(function(r){ cb&&cb(r.ok); }).catch(function(){ cb&&cb(false); });
}
/* ---------- 🔔 telefonga bildirishnoma (Web Push) ----------
   meta/push = {pub: ochiq VAPID kaliti, url: Cloudflare Worker manzili} — ikkalasi bo'lsa yoqilgan hisoblanadi.
   Talaba «Yoqish» ni bossa, brauzer obunasi students/<id>/push/<k> = {e, p, a, t} ga yoziladi.
   O'qituvchi e'lon yuborganda panel Worker'ga {tok, title, body, url} jo'natadi, Worker hamma obunaga yuboradi
   (Worker kodi: fayllar/push-worker.js shabloni; maxfiy kalit faqat Worker'da turadi). */
var PUSH={cfg:null,at:0,code:"",gen:null,msg:""};
function pushOk(){ return /^https?:$/.test(location.protocol)&&("serviceWorker" in navigator)&&("PushManager" in window)&&("Notification" in window); }
function pushB64(buf){ var b=new Uint8Array(buf), s=""; for(var i=0;i<b.length;i++) s+=String.fromCharCode(b[i]); return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); }
function pushUb64(t){ t=String(t).replace(/-/g,"+").replace(/_/g,"/"); while(t.length%4) t+="="; var s=atob(t), b=new Uint8Array(s.length); for(var i=0;i<s.length;i++) b[i]=s.charCodeAt(i); return b; }
function pushCfg(cb,fresh){
  if(!cloudOn||!BASE){ cb(null); return; }
  if(!fresh&&PUSH.cfg&&Date.now()-PUSH.at<300000){ cb(PUSH.cfg); return; }
  window.fetch(BASE+"/meta/push.json").then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; })
    .then(function(v){ PUSH.cfg=v||{}; PUSH.at=Date.now(); cb(PUSH.cfg); });
}
function pushOn(c){ return !!(c&&c.pub&&c.url); }
/* talaba: sahifa ochilganda — ruxsat berilgan bo'lsa obunani yangilab qo'yamiz, hali so'ralmagan bo'lsa taklif chiqaramiz */
function pushInit(){
  if(independent(S)) return;
  if(!S||!approved()||!pushOk()) return;
  pushCfg(function(c){
    if(!pushOn(c)) return;
    if(Notification.permission==="granted") pushSub(c,function(){});
    else if(Notification.permission==="default") setTimeout(function(){ pushAsk(c); },4000);
  });
}
function pushSub(c,cb,force){
  navigator.serviceWorker.register("sw.js").then(function(){ return navigator.serviceWorker.ready; }).then(function(reg){
    return reg.pushManager.getSubscription().then(function(s){
      var k=s&&s.options&&s.options.applicationServerKey;
      if(s&&k&&pushB64(k)!==c.pub) return s.unsubscribe().then(function(){ return null; });   /* kalit almashgan — qayta obuna */
      return s;
    }).then(function(s){ return s||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushUb64(c.pub)}); });
  }).then(function(s){ pushSave(s,cb,force); },function(){ cb(false); });
}
/* obuna bazaga yoziladi (o'zgarmagan bo'lsa 3 kunda bir marta — o'chib ketgan bo'lsa tiklanadi) */
function pushSave(s,cb,force){
  var j=s&&s.toJSON?s.toJSON():(s||{}), e=j.endpoint, k=j.keys||{};
  if(!S||!e||!k.p256dh||!k.auth){ cb(false); return; }
  var mark=S.id+"|"+e+"|"+k.p256dh, last={};
  try{ last=JSON.parse(localStorage.getItem("terdu_push")||"{}")||{}; }catch(x){}
  if(!force&&last.m===mark&&Date.now()-(+last.t||0)<3*86400000){ cb(true); return; }
  sha256hex(e,function(h){
    var id="d"+String(h||Date.now()).slice(0,20);
    fetch(BASE+"/students/"+S.id+"/push/"+id+".json",{method:"PUT",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({e:e,p:k.p256dh,a:k.auth,t:Date.now()})}).then(function(r){
        if(r.ok){ try{ localStorage.setItem("terdu_push",JSON.stringify({m:mark,t:Date.now()})); }catch(x){} }
        cb(r.ok);
      }).catch(function(){ cb(false); });
  });
}
function pushAsk(c){
  var no=0; try{ no=+localStorage.getItem("terdu_push_no")||0; }catch(x){}
  if(Date.now()<no||document.getElementById("rtPushBar")||Notification.permission!=="default") return;
  if(document.getElementById("khGate")||document.getElementById("rtAnnGate")||document.getElementById("rtPwaMsg")){ setTimeout(function(){ pushAsk(c); },60000); return; }
  var b=el('<div id="rtPushBar" class="rt-pushbar" role="dialog"><span class="ic">🔔</span><div class="t"><b>'+
    T("E'lonlardan darhol xabardor bo'ling","Get announcements instantly")+'</b><small>'+
    T("O'qituvchi yangi e'lon yozsa, telefoningizga bildirishnoma keladi.","When the teacher posts an announcement, your phone gets a notification.")+'</small></div>'+
    '<button type="button" class="btn accent sm" id="rtPushOn">'+T("Yoqish","Turn on")+'</button>'+
    '<button type="button" class="rt-pushx" id="rtPushX" aria-label="'+T("Yopish","Close")+'">✕</button></div>');
  if(document.getElementById("pwaBar")) b.style.bottom="96px";
  document.body.appendChild(b);
  function hide(days){ try{ localStorage.setItem("terdu_push_no",String(Date.now()+days*86400000)); }catch(x){} b.remove(); }
  document.getElementById("rtPushX").onclick=function(){ hide(7); };
  document.getElementById("rtPushOn").onclick=function(){
    var on=this; on.disabled=true;
    Promise.resolve(Notification.requestPermission()).then(function(p){
      if(p!=="granted"){ hide(30); toast(T("Bildirishnomaga ruxsat berilmadi","Notifications were not allowed")); return; }
      b.remove();
      pushSub(c,function(ok){ toast(ok?T("🔔 Bildirishnomalar yoqildi ✅","🔔 Notifications are on ✅"):T("Yoqib bo'lmadi — keyinroq urinib ko'ring","Could not turn on — try again later")); });
    },function(){ on.disabled=false; });
  };
}
/* ---------- 🔔 talaba: bildirishnomani yoqish joyi (fan sahifasi va «Mening ma'lumotim») ----------
   Holatlar: o'qituvchi sozlamagan · iPhone'da ilova o'rnatilmagan · brauzer qo'llamaydi · o'chiq (🔔 Yoqish) ·
   brauzerda bloklangan (qanday ochish) · yoqilgan (🧪 sinov xabari — telefon bildirishnomani ko'rsata olishini tekshiradi) */
function pushEnv(){
  var ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  var app=(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
  if(!pushOk()) return ios&&!app?"ios":"nosupport";
  return Notification.permission;
}
/* saytni nimada ochgan: o'rnatilgan ilova / Chrome / Samsung Internet / Telegram, Instagram ichidagi brauzer / kompyuter */
function pushWhere(){
  var u=navigator.userAgent||"", app=(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
  if(/; wv\)|Instagram|FBAN|FBAV|Telegram/i.test(u)) return "inapp";
  if(app&&/Android/i.test(u)) return "app";
  if(/SamsungBrowser/i.test(u)) return "samsung";
  if(/Android/i.test(u)) return "chrome";
  return "pc";
}
/* 🚫 bloklangan bildirishnomani ochish — qadamma-qadam, saytni ochgan joyga qarab (boshqalari «Boshqa holat» da) */
function pushFixData(){ return {
  app:[T("📲 TerDU ilovasida","📲 In the TerDU app"),[
    T("Telefon <b>Sozlamalar</b> → <b>Ilovalar</b> → <b>TerDU</b> ni oching (yoki TerDU belgisini bosib turing → <b>ⓘ Ilova haqida</b>).","Open phone <b>Settings</b> → <b>Apps</b> → <b>TerDU</b> (or long-press the TerDU icon → <b>ⓘ App info</b>)."),
    T("<b>Bildirishnomalar</b> → hammasini <b>yoqing</b>.","<b>Notifications</b> → turn them all <b>on</b>."),
    T("Yana bloklangan desa: <b>Chrome</b> ni oching → <b>⋮</b> → <b>Sozlamalar</b> → <b>Sayt sozlamalari</b> → <b>Bildirishnomalar</b> → «Bloklangan» ro'yxatidan saytimizni tanlang → <b>Ruxsat berish</b>.","Still blocked: open <b>Chrome</b> → <b>⋮</b> → <b>Settings</b> → <b>Site settings</b> → <b>Notifications</b> → pick our site under «Blocked» → <b>Allow</b>."),
    T("TerDU'ga qaytib, <b>🔄 Tekshirish</b> ni bosing.","Come back to TerDU and press <b>🔄 Check</b>.")]],
  chrome:[T("🌐 Chrome brauzerida","🌐 In Chrome"),[
    T("Manzil satrining o'ng tomonida <b>🔕</b> (chiziqli qo'ng'iroq) belgisi bo'lsa — uni bosing → <b>Ruxsat berish</b>. Chrome ba'zan bildirishnomani o'zi bloklab qo'yadi.","If there is a <b>🔕</b> (crossed bell) at the right of the address bar — tap it → <b>Allow</b>. Chrome sometimes blocks notifications by itself."),
    T("Manzil satrining chap tomonidagi belgini (🔒 yoki ⚙) bosing → <b>Ruxsatlar</b> → <b>Bildirishnomalar</b> → <b>Ruxsat berish</b>. «<b>Ruxsatlarni tiklash</b>» tugmasi bo'lsa — uni bosing, keyin shu yerda <b>🔔 Yoqish</b>.","Tap the icon at the left of the address bar (🔒 or ⚙) → <b>Permissions</b> → <b>Notifications</b> → <b>Allow</b>. If there is «<b>Reset permissions</b>» — tap it, then <b>🔔 Turn on</b> here."),
    T("Chrome umumiy sozlamasi: <b>⋮</b> → <b>Sozlamalar</b> → <b>Bildirishnomalar</b> (yoki <b>Sayt sozlamalari → Bildirishnomalar</b>) → «<b>Saytlar bildirishnoma yuborishi mumkin</b>» <b>yoqilgan</b> bo'lsin; «Bloklangan» ro'yxatida saytimiz bo'lsa — uni tanlab <b>Ruxsat berish</b>.","Chrome general setting: <b>⋮</b> → <b>Settings</b> → <b>Notifications</b> (or <b>Site settings → Notifications</b>) → «<b>Sites can ask to send notifications</b>» must be <b>on</b>; if our site is under «Blocked» — pick it and <b>Allow</b>."),
    T("Telefon <b>Sozlamalar</b> → <b>Ilovalar</b> → <b>Chrome</b> → <b>Bildirishnomalar</b> yoqilgan bo'lsin.","Phone <b>Settings</b> → <b>Apps</b> → <b>Chrome</b> → <b>Notifications</b> must be on."),
    T("Havolani <b>Telegram</b> yoki boshqa ilovadan bosgan bo'lsangiz — ichki oynada bildirishnoma ishlamaydi: <b>⋮</b> → <b>Chrome'da ochish</b>.","If you tapped the link in <b>Telegram</b> or another app — notifications do not work in the built-in window: <b>⋮</b> → <b>Open in Chrome</b>."),
    T("Hech biri yordam bermasa: saytni <b>boshqa brauzerda</b> (Firefox, Edge, Samsung Internet) oching va u yerda <b>🔔 Yoqish</b> ni bosing; yoki Chrome'da belgi → <b>Ruxsatlar</b> → <b>Ma'lumotlarni tozalash</b> (keyin ism, familiya va PIN bilan qayta kirasiz).","If nothing helps: open the site in <b>another browser</b> (Firefox, Edge, Samsung Internet) and press <b>🔔 Turn on</b> there; or in Chrome the icon → <b>Permissions</b> → <b>Clear data</b> (then log in again with name, surname and PIN).")]],
  samsung:[T("🌐 Samsung Internet'da","🌐 In Samsung Internet"),[
    T("<b>≡</b> (menyu) → <b>Sozlamalar</b> → <b>Saytlar va yuklab olishlar</b> → <b>Bildirishnomalar</b>.","<b>≡</b> (menu) → <b>Settings</b> → <b>Sites and downloads</b> → <b>Notifications</b>."),
    T("Saytimizni toping → <b>Ruxsat berish</b>; ro'yxatda bo'lmasa — bildirishnomalar umumiy kalitini yoqing.","Find our site → <b>Allow</b>; if it is not there — turn the main switch on."),
    T("Yoki saytni <b>Chrome</b> da oching — u yerda osonroq.","Or open the site in <b>Chrome</b> — it is easier there.")]],
  inapp:[T("💬 Telegram / Instagram ichida ochilgan","💬 Opened inside Telegram / Instagram"),[
    T("Bu ichki oynada bildirishnoma ishlamaydi.","Notifications do not work in this built-in window."),
    T("Yuqoridagi <b>⋮</b> → <b>Brauzerda ochish</b> (Chrome) ni bosing.","Tap <b>⋮</b> at the top → <b>Open in browser</b> (Chrome)."),
    T("Chrome'da ochilgan saytda <b>🔔 Yoqish</b> → <b>Ruxsat berish</b>.","In Chrome press <b>🔔 Turn on</b> → <b>Allow</b>.")]],
  pc:[T("💻 Kompyuterda","💻 On a computer"),[
    T("Manzil satridagi 🔒 → <b>Sayt sozlamalari</b> (yoki «Ruxsatlar»).","The 🔒 in the address bar → <b>Site settings</b> (or «Permissions»)."),
    T("<b>Bildirishnomalar</b> → <b>Ruxsat berish</b>, so'ng sahifani yangilang.","<b>Notifications</b> → <b>Allow</b>, then reload the page.")]]
}; }   /* til almashganda ham to'g'ri bo'lsin — har safar yasaladi */
/* 🔍 texnik holat: yordam so'ralganda shu qatorni ko'rsatish yetarli */
function pushDiag(){
  var u=navigator.userAgent||"", br=/SamsungBrowser\/([\d.]+)/.exec(u), m=br?["Samsung Internet",br[1]]:/Edg\/([\d.]+)/.exec(u)?["Edge",/Edg\/([\d.]+)/.exec(u)[1]]:/Firefox\/([\d.]+)/.exec(u)?["Firefox",/Firefox\/([\d.]+)/.exec(u)[1]]:/Chrome\/([\d.]+)/.exec(u)?["Chrome",/Chrome\/([\d.]+)/.exec(u)[1]]:/Version\/([\d.]+).*Safari/.exec(u)?["Safari",/Version\/([\d.]+)/.exec(u)[1]]:["?",""];
  var os=/Android ([\d.]+)/.exec(u)?"Android "+/Android ([\d.]+)/.exec(u)[1]:/iPhone OS ([\d_]+)/.exec(u)?"iOS "+/iPhone OS ([\d_]+)/.exec(u)[1].replace(/_/g,"."):/Windows/.test(u)?"Windows":/Mac/.test(u)?"Mac":"?";
  var app=(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
  var mo=(u.match(/Android[^;]*; ([^)]+)\)/)||[])[1]||"";
  return m[0]+" "+String(m[1]).split(".")[0]+" · "+os+(mo?" · "+mo.replace(/ Build.*$/,""):"")+" · "+(app?T("ilova (bosh ekran)","installed app"):T("brauzer oynasi","browser window"))+
    " · "+T("ruxsat","permission")+": "+(window.Notification?Notification.permission:"yo'q")+" · push: "+(("PushManager" in window)?"ha":"yo'q")+" · "+(window.isSecureContext?"https":"http");
}
function pushFixHtml(){
  var PUSH_FIX=pushFixData(), w=pushWhere(), main=PUSH_FIX[w]||PUSH_FIX.chrome;
  var ol=function(x){ return '<ol class="rt-pfix">'+x[1].map(function(li){ return '<li>'+li+'</li>'; }).join("")+'</ol>'; };
  return '<b class="rt-pfix-h">'+main[0]+':</b>'+ol(main)+
    '<details class="rt-pfix-o"><summary>'+T("Boshqa holat (ilova, Chrome, Samsung, Telegram, kompyuter)","Other cases (app, Chrome, Samsung, Telegram, computer)")+'</summary>'+
      ["app","chrome","samsung","inapp","pc"].filter(function(k){ return k!==w; }).map(function(k){ return '<b class="rt-pfix-h">'+PUSH_FIX[k][0]+':</b>'+ol(PUSH_FIX[k]); }).join("")+'</details>'+
    '<small class="rt-pfix-d">🔍 '+T("Texnik ma'lumot (yordam so'rasangiz, shuni yuboring): ","Technical info (send this if you ask for help): ")+esc(pushDiag())+'</small>';
}
var PB_LIVE=null;
/* 🔔 topbarda bitta belgi: yoqilgan (🔔) yoki o'chiq/bloklangan (🔕). Bosilsa — yoqish yo'riqnomasi va «Sinov» oynasi */
function bellChip(){
  var old=document.getElementById("rtBell"), c=document.getElementById("rtChip");
  if(!S||independent(S)||!approved()||!c||!c.parentNode){ if(old) old.remove(); return; }
  pushCfg(function(cfg){
    var b=document.getElementById("rtBell"), c2=document.getElementById("rtChip");
    if(!pushOn(cfg)||!c2||!c2.parentNode){ if(b) b.remove(); return; }
    var on=pushEnv()==="granted";
    if(!b){ b=el('<button type="button" class="rt-chip rt-bell" id="rtBell"></button>'); c2.parentNode.insertBefore(b,c2.nextSibling); b.onclick=bellOpen; }
    b.classList.toggle("on",on);
    b.title=on?T("Bildirishnomalar yoqilgan","Notifications are on"):T("Bildirishnomalar o'chiq — bosing, yoqiladi","Notifications are off — click to turn on");
    b.innerHTML='<i class="tb-ic '+(on?"a-wave":"a-wiggle")+'">'+(on?"🔔":"🔕")+'</i>';
  });
}
function bellOpen(){
  var old=document.getElementById("rtBellM"); if(old){ old.remove(); return; }
  var g=el('<div class="rt-gate rt-authg" id="rtBellM"><div class="rt-box" style="max-width:520px"><button type="button" class="rt-gx" id="rtBellX" aria-label="✕">✕</button>'+
    '<h3 style="margin:0 40px 10px 0">🔔 '+T("Bildirishnomalar","Notifications")+'</h3><div id="bellPush"></div></div></div>');
  document.body.appendChild(g);
  var shut=function(){ g.remove(); document.removeEventListener("keydown",esc2); };
  var esc2=function(e){ if(e.key==="Escape") shut(); };
  document.addEventListener("keydown",esc2);
  document.getElementById("rtBellX").onclick=shut; g.addEventListener("click",function(e){ if(e.target===g) shut(); });
  pushBox(document.getElementById("bellPush"),"cv");
}
function pushBox(box,where){
  if(!box||!S||!approved()) { if(box) box.innerHTML=""; return; }
  if(!PB_LIVE){ PB_LIVE=1;          /* sozlamadan qaytganda (ruxsat o'zgargan bo'lsa) — qayta chizish */
    var redo=function(){ var a=document.getElementById("bellPush"), c=document.getElementById("cvPush"); if(a) pushBox(a,"cv"); if(c) pushBox(c,"cv"); bellChip(); };
    var last=pushEnv();
    document.addEventListener("visibilitychange",function(){ if(!document.hidden&&pushEnv()!==last){ last=pushEnv(); redo(); } });
    try{ navigator.permissions.query({name:"notifications"}).then(function(q){ q.onchange=function(){ last=pushEnv(); redo(); }; },function(){}); }catch(e){} }
  pushCfg(function(c){
    var env=pushEnv(), home=where==="home", h="";
    var wrap=function(cls,ic,title,txt,btns){ return '<div class="rt-pushbox '+cls+(home?' home':'')+'"><span class="ic">'+ic+'</span><div class="t"><b>'+title+'</b>'+(txt?'<small>'+txt+'</small>':'')+'</div>'+(btns||'')+'</div>'; };
    if(!pushOn(c)) h=home?'':wrap("off","🔕",T("Telefonga bildirishnoma hali sozlanmagan","Phone notifications are not set up yet"),T("O'qituvchi sozlagach, shu yerda «🔔 Yoqish» tugmasi chiqadi.","Once the teacher sets them up, a «🔔 Turn on» button appears here."));
    else if(env==="ios") h=wrap("warn","📱",T("iPhone: bildirishnoma faqat o'rnatilgan ilovada","iPhone: notifications work only in the installed app"),
      T("Safari → ⬆️ Ulashish → «Bosh ekranga qo'shish». Keyin TerDU ilovasini ochib, shu yerda «🔔 Yoqish» ni bosing (iOS 16.4 va undan yangi).","Safari → ⬆️ Share → «Add to Home Screen». Then open the TerDU app and press «🔔 Turn on» here (iOS 16.4+)."),
      window.TerduPWA&&TerduPWA.help?'<button type="button" class="btn sm" data-pb="help">📲 '+T("Qanday?","How?")+'</button>':'');
    else if(env==="nosupport") h=wrap("warn","⚠️",T("Bu oynada bildirishnoma ishlamaydi","Notifications do not work in this window"),
      pushWhere()==="inapp"?T("Sayt Telegram/Instagram ichida ochilgan: yuqoridagi <b>⋮</b> → <b>Brauzerda ochish</b> (Chrome), so'ng <b>🔔 Yoqish</b>.","The site is open inside Telegram/Instagram: <b>⋮</b> at the top → <b>Open in browser</b> (Chrome), then <b>🔔 Turn on</b>.")
        :T("Saytni Chrome'da oching yoki «📲 Ilovani yuklash» bilan ilovani o'rnating.","Open the site in Chrome or install the app with «📲 Install the app»."));
    else if(env==="denied") h=wrap("bad","🚫",T("Bildirishnoma telefoningizda bloklangan","Notifications are blocked on your phone"),
      T("Sayt o'zi ochib bera olmaydi — telefon sozlamasida bir marta ruxsat bering:","The site cannot unblock itself — allow it once in the phone settings:")+'<span class="rt-pfix-w">'+pushFixHtml()+'</span>',
      '<button type="button" class="btn sm" data-pb="recheck">🔄 '+T("Tekshirish","Check")+'</button>');
    else if(env==="granted") h=wrap("on","🔔",T("Bildirishnomalar yoqilgan ✅","Notifications are on ✅"),home?'':T("O'qituvchi e'lon yozsa, telefoningizga xabar keladi.","When the teacher posts an announcement, your phone gets a notice."),
      '<button type="button" class="btn sm" data-pb="test">🧪 '+T("Sinov","Test")+'</button>');
    else h=wrap("ask","🔔",T("E'lonlar telefoningizga kelsin","Get announcements on your phone"),T("O'qituvchi yangi e'lon yozsa yoki yangi mavzu ochsa, telefoningizga bildirishnoma keladi.","When the teacher posts an announcement or opens a new topic, your phone gets a notification."),
      '<button type="button" class="btn accent sm" data-pb="on">🔔 '+T("Yoqish","Turn on")+'</button>');
    box.innerHTML=h; bellChip();
    var b=box.querySelector("[data-pb]"); if(!b) return;
    if(env==="granted") pushSub(c,function(){});           /* obuna bazada turganini tiklab qo'yamiz */
    b.onclick=function(){
      var k=b.dataset.pb;
      if(k==="help"){ TerduPWA.help(); return; }
      if(k==="recheck"){ if(pushEnv()==="denied") toast(T("Hali bloklangan — yuqoridagi qadamlarni bajaring","Still blocked — follow the steps above")); else pushBox(box,where); return; }
      if(k==="test"){ b.disabled=true;
        navigator.serviceWorker.ready.then(function(reg){ return reg.showNotification("🔔 TerDU",{body:T("Bildirishnomalar ishlayapti ✅ E'lonlar shu tarzda keladi.","Notifications work ✅ Announcements arrive like this."),
          icon:"fayllar/ilova/icon-192.png",badge:"fayllar/ilova/icon-192.png",tag:"terdu-test"}); })
          .then(function(){ toast(T("Sinov xabari yuborildi — telefon ekranining tepasiga qarang","Test notice shown — look at the top of your screen")); },
            function(){ toast(T("Ko'rsatib bo'lmadi — telefon sozlamalarida TerDU/Chrome bildirishnomalarini yoqing","Could not show it — allow notifications for TerDU/Chrome in the phone settings")); })
          .then(function(){ b.disabled=false; });
        pushSub(c,function(){},true); return; }
      b.disabled=true;
      Promise.resolve(Notification.requestPermission()).then(function(p){
        if(p!=="granted"){ toast(T("Bildirishnomaga ruxsat berilmadi","Notifications were not allowed")); pushBox(box,where); return; }
        var bar=document.getElementById("rtPushBar"); if(bar) bar.remove();
        pushSub(c,function(ok){ toast(ok?T("🔔 Bildirishnomalar yoqildi ✅","🔔 Notifications are on ✅"):T("Yoqib bo'lmadi — internetni tekshirib, qayta urining","Could not turn on — check the connection and try again")); pushBox(box,where); },true);
      },function(){ b.disabled=false; });
    };
  });
}
/* o'qituvchi: Worker orqali yuborish. only — faqat shu talabalar (sinov uchun) */
function pushSend(title,body,only,cb,page,extra){
  cb=cb||function(){};
  var c=PUSH.cfg;
  if(!pushOn(c)||!TC_USER){ cb(null); return; }
  TC_USER.getIdToken().then(function(tok){
    var q={tok:tok,title:title,body:body,url:new URL(page||coursePage(),location.href).href,tag:"terdu-"+Date.now(),only:only||null};
    for(var k in (extra||{})) q[k]=extra[k];
    return window.fetch(c.url,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify(q)});
  }).then(function(r){ return r.json().then(function(j){ return r.ok?j:null; }); }).then(function(j){ cb(j); },function(){ cb(null); });
}
/* yuborish natijasi — o'qituvchiga tushunarli */
function pushReport(j){
  var m;
  if(!j) m="⚠️ "+T("Worker javob bermadi — 🔔 bo'limidagi «🧪 Sinov» bilan tekshiring (Google bilan kirganmisiz?)","The Worker did not answer — check with «🧪 Test» in the 🔔 section (signed in with Google?)");
  else if(!j.total) m="⚠️ "+T("Hech bir talaba bildirishnomani yoqmagan — talabalar fan sahifasida «🔔 Yoqish» ni bossin","No student has turned notifications on — students should press «🔔 Turn on» on the course page");
  else m="📲 "+T("Bildirishnoma: ","Notifications: ")+j.sent+" / "+j.total+" "+T("qurilmaga yetdi","devices reached")+(j.removed?" · "+j.removed+" "+T("eskirgan obuna o'chirildi","stale subscriptions removed"):"");
  setTimeout(function(){ toast(m); },1500);
  PUSH.msg=m; var e=document.getElementById("pushMsg"); if(e) e.textContent=m;
}
function pushAuto(){ try{ return localStorage.getItem("terdu_push_auto")!=="0"; }catch(e){ return true; } }
/* 🔔 mavzu ochilganda guruhga (yoki hammaga / bitta talabaga) avtomatik xabar */
function pushOpenAuto(){ try{ return localStorage.getItem("terdu_push_open")!=="0"; }catch(e){ return true; } }
function pushTopicOpen(t,only,who){
  if(!pushOn(PUSH.cfg)||!pushOpenAuto()||!TC_USER) return;
  if(only&&!only.length) return;
  var n=(CFG.topics||[]).indexOf(t)+1;
  pushSend("📗 "+T(n+"-mavzu ochildi","Topic "+n+" is open"),String(t.title||"").replace(/^M\d+\s*·\s*/,"")+" — "+T("ball "+accDue(Date.now())+" gacha beriladi.","points until "+accDue(Date.now())+"."),only,
    function(j){ if(j) toast("🔔 "+T("Xabar yuborildi: ","Notified: ")+(j.sent||0)+" "+T("qurilma","device(s)")+(who?" · "+who:"")); },t.file);
}
/* ⏰ Worker v2 (shanba eslatmasi) — eski Worker'dagi kalitlar saqlanib, yangi kod tayyorlanadi */
function pushMerge(old,cb){
  var get=function(k){ var m=new RegExp("const\\s+"+k+"\\s*=\\s*\"([^\"]*)\"").exec(old||""); return m?m[1]:""; };
  var rep={VAPID_PUB:get("VAPID_PUB"),VAPID_PRIV:get("VAPID_PRIV"),DB:get("DB")||BASE,API_KEY:get("API_KEY")||(CFG.fbWeb||{}).apiKey||"",TEACHER_H:get("TEACHER_H")||CFG.teacherH||"",SITE:siteUrl()};
  if(!rep.VAPID_PUB||!rep.VAPID_PRIV||/^__/.test(rep.VAPID_PRIV)){ cb(null,T("Kodda kalitlar topilmadi — Cloudflare'dagi Worker kodini to'liq nusxalang","No keys found — copy the whole Worker code from Cloudflare")); return; }
  if(PUSH.cfg&&PUSH.cfg.pub&&rep.VAPID_PUB!==PUSH.cfg.pub){ cb(null,T("Bu kod boshqa kalitga tegishli — aynan ulangan Worker'ning kodini qo'ying","This code has a different key — paste the code of the connected Worker")); return; }
  window.fetch("fayllar/push-worker.js",{cache:"no-store"}).then(function(r){ return r.ok?r.text():null; }).then(function(code){
    if(!code){ cb(null,T("Shablon yuklanmadi","The template did not load")); return; }
    for(var k in rep) code=code.split("__"+k+"__").join(rep[k]);
    cb(code);
  },function(){ cb(null,T("Shablon yuklanmadi","The template did not load")); });
}
function pushDevs(){ var n=0, st=0; (tcList||[]).forEach(function(x){ var k=Object.keys(x.push||{}).length; if(k&&(x.status||"")==="ok"){ n+=k; st++; } }); return {n:n,st:st}; }
function pushTcHtml(){
  var c=PUSH.cfg;
  if(!c) return '<div class="rt-sec rt-push"><h4>🔔 '+T("Telefonga bildirishnoma","Phone notifications")+'</h4><p class="rt-note">'+T("Yuklanmoqda…","Loading…")+'</p></div>';
  var h='<div class="rt-sec rt-push"><h4>🔔 '+T("Telefonga bildirishnoma","Phone notifications")+' <span class="rt-badge">'+(pushOn(c)?T("ulangan","on"):T("sozlanmagan","not set up"))+'</span></h4>';
  if(!fbOn()||!TC_USER) return h+'<p class="rt-note">'+T("Buning uchun o'qituvchi Google hisobi bilan kirgan bo'lishi kerak.","You need to be signed in with the teacher's Google account.")+'</p></div>';
  if(pushOn(c)){
    var d=pushDevs();
    return h+'<p class="rt-note" style="margin:0 0 8px">✅ '+T("E'lon yuborganingizda ilovani o'rnatib, bildirishnomani yoqqan talabalar telefoniga xabar boradi.",
        "When you send an announcement, students who installed the app and turned notifications on get it on their phone.")+
      '<br>📲 '+T("Obuna bo'lganlar","Subscribed")+': <b>'+d.st+'</b> '+T("talaba","students")+' · <b>'+d.n+'</b> '+T("qurilma","devices")+
      '<br>👉 '+T("Talabalar bildirishnomani <b>fan sahifasida</b> (bosh sahifa) yoki 🏆 → «Mening ma'lumotim» dagi <b>«🔔 Yoqish»</b> tugmasi bilan yoqadi. iPhone'da — faqat bosh ekranga o'rnatilgan ilovada.",
        "Students turn notifications on with <b>«🔔 Turn on»</b> on the <b>course page</b> or in 🏆 → «My profile». On iPhone — only in the app added to the home screen.")+'</p>'+
      '<label class="rt-khchk"><input type="checkbox" id="pushAuto"'+(pushAuto()?" checked":"")+'> '+T("E'lon yuborilganda telefonlarga ham yuborilsin","Also notify phones when an announcement is sent")+'</label>'+
      '<div class="rt-khrow" style="margin-top:8px"><button type="button" class="btn sm" id="pushTest">🧪 '+T("Sinov: o'zimga yuborish","Test: send to myself")+'</button>'+
      '<button type="button" class="btn sm" id="pushReset">⚙️ '+T("Qayta sozlash","Set up again")+'</button></div>'+
      '<div class="rt-pushauto"><b>⏰ '+T("Avtomatik eslatmalar","Automatic reminders")+'</b>'+
        '<label class="rt-khchk"><input type="checkbox" id="pushOpen"'+(pushOpenAuto()?" checked":"")+'> 📗 '+T("Mavzu guruhga ochilganda o'sha guruh talabalariga xabar yuborilsin","Notify a group's students when a topic is opened for it")+'</label>'+
        '<p class="rt-note" style="margin:6px 0">⏳ '+T("Shanba kuni 20:00 da ball muddati ertaga tugaydigan va mavzuni hali to'liq bajarmagan talabalarga «ertaga 23:59 da ball muddati tugaydi» eslatmasi boradi.",
          "On Saturday at 20:00 students whose points deadline is tomorrow and who have not finished the topic get a «the deadline is tomorrow at 23:59» reminder.")+'</p>'+
        '<p class="rt-note" id="pushVer">'+(PUSH.ver==null?T("Worker tekshirilmoqda…","Checking the Worker…"):PUSH.ver>=2?"✅ "+T("Worker yangilangan (eslatmalar ishlaydi). Cron qo'yilganini tekshiring: Settings → Triggers → Cron Triggers → «0 15 * * 6».","The Worker is up to date. Make sure the Cron is set: Settings → Triggers → Cron Triggers → «0 15 * * 6»."):"⚠️ "+T("Worker eski — shanba eslatmasi uchun uni bir marta yangilang (pastda).","The Worker is old — update it once for the Saturday reminder (below)."))+'</p>'+
        '<button type="button" class="btn sm" id="pushRemind"'+(PUSH.ver>=2?'':' disabled')+'>⏰ '+T("Eslatmani hozir yuborish","Send the reminder now")+'</button>'+
        '<details class="rt-pushup"'+(PUSH.ver!=null&&PUSH.ver<2?' open':'')+'><summary>🔄 '+T("Worker kodini yangilash (bir marta, 3 daqiqa)","Update the Worker code (once, 3 minutes)")+'</summary><ol class="rt-pushsteps">'+
          '<li>'+T("Cloudflare → Workers → <b>terdu-push</b> → <b>Edit code</b>: u yerdagi hamma kodni nusxalab, shu yerga qo'ying:","Cloudflare → Workers → <b>terdu-push</b> → <b>Edit code</b>: copy all the code there and paste it here:")+
            '<textarea id="pushOld" spellcheck="false" placeholder="const VAPID_PUB = …"></textarea><button type="button" class="btn accent sm" id="pushMerge">🔧 '+T("Yangi kodni tayyorlash","Prepare the new code")+'</button></li>'+
          (PUSH.code2?'<li>'+T("Tayyor kodni nusxalab, Cloudflare'da eski kod o'rniga qo'ying va <b>Deploy</b> bosing:","Copy the ready code, replace the old code in Cloudflare and press <b>Deploy</b>:")+
            '<textarea id="pushCode2" readonly spellcheck="false">'+esc(PUSH.code2)+'</textarea><button type="button" class="btn sm" id="pushCopy2">📋 '+T("Kodni nusxalash","Copy the code")+'</button></li>':'')+
          '<li>'+T("Worker → <b>Settings → Triggers → Cron Triggers → Add</b>: <code>0 15 * * 6</code> (har shanba 20:00, Toshkent vaqti) → Save.","Worker → <b>Settings → Triggers → Cron Triggers → Add</b>: <code>0 15 * * 6</code> (every Saturday 20:00 Tashkent time) → Save.")+'</li></ol></details></div>'+
      '<p class="rt-note" id="pushMsg">'+esc(PUSH.msg||"")+'</p></div>';
  }
  h+='<p class="rt-note" style="margin:0 0 10px">'+T("Bir martalik sozlash (taxminan 10 daqiqa, bepul). Bildirishnomani yuboruvchi kichik dastur Cloudflare'da ishlaydi — sayt GitHub'da turgani uchun shu kerak.",
      "One-time setup (about 10 minutes, free). A small sender program runs on Cloudflare — needed because the site itself is static.")+'</p>'+
    '<ol class="rt-pushsteps">'+
    '<li><b>'+T("Kalit va kodni tayyorlang","Prepare the key and the code")+'</b><br>'+
      '<button type="button" class="btn accent sm" id="pushGen">🔑 '+(PUSH.code?T("Qaytadan yaratish","Generate again"):T("Kalit va kodni yaratish","Generate the key and code"))+'</button>'+
      (PUSH.code?'<textarea id="pushCode" readonly spellcheck="false">'+esc(PUSH.code)+'</textarea>'+
        '<button type="button" class="btn sm" id="pushCopy">📋 '+T("Kodni nusxalash","Copy the code")+'</button>'+
        '<span class="rt-note" style="display:block;color:var(--red);font-weight:700">⚠️ '+T("Kodda maxfiy kalit bor — uni faqat Cloudflare'ga qo'ying, hech kimga yubormang.","The code contains a secret key — paste it only into Cloudflare, never share it.")+'</span>':'')+'</li>'+
    '<li>'+T('<a href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noopener">dash.cloudflare.com</a> da bepul ro\'yxatdan o\'ting (karta kerak emas).',
      'Sign up for free at <a href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noopener">dash.cloudflare.com</a> (no card needed).')+'</li>'+
    '<li>'+T("<b>Workers &amp; Pages → Create → Worker</b> («Hello World») ni tanlang, nomini <b>terdu-push</b> qiling va <b>Deploy</b> bosing.",
      "Choose <b>Workers &amp; Pages → Create → Worker</b> («Hello World»), name it <b>terdu-push</b> and press <b>Deploy</b>.")+'</li>'+
    '<li>'+T("<b>Edit code</b> ni bosing, u yerdagi hamma kodni o'chirib, nusxalangan kodni qo'ying va <b>Deploy</b> bosing.",
      "Press <b>Edit code</b>, delete everything there, paste the copied code and press <b>Deploy</b>.")+'</li>'+
    '<li>'+T("Worker manzilini (…<b>.workers.dev</b>) nusxalab, shu yerga qo'ying:","Copy the Worker address (…<b>.workers.dev</b>) and paste it here:")+
      '<div class="rt-khrow" style="margin-top:6px"><input type="url" id="pushUrl" placeholder="https://terdu-push.….workers.dev" value="'+esc(c.url||"")+'">'+
      '<button type="button" class="btn accent sm" id="pushSave">✅ '+T("Saqlash va tekshirish","Save and check")+'</button></div></li></ol>'+
    '<p class="rt-note" id="pushMsg" style="font-weight:700">'+esc(PUSH.msg||"")+'</p></div>';
  return h;
}
function pushTcRender(fresh){
  var box=document.getElementById("pushTc"); if(!box) return;
  if(!PUSH.cfg||fresh){ pushCfg(function(){ pushTcRender(); },true); }
  box.innerHTML=pushTcHtml(); pushTcBind(box);
}
function pushMsg(t,bad){ PUSH.msg=t; var m=document.getElementById("pushMsg"); if(m){ m.textContent=t; m.style.color=bad?"var(--red)":"var(--green)"; } if(t) toast(t); }
function pushTcBind(box){
  var q=function(id){ return document.getElementById(id); };
  if(q("pushGen")) q("pushGen").onclick=function(){
    var b=this; b.disabled=true;
    var kp=null;
    crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]).then(function(k){ kp=k;
      return Promise.all([crypto.subtle.exportKey("raw",k.publicKey),crypto.subtle.exportKey("jwk",k.privateKey),
        window.fetch("fayllar/push-worker.js",{cache:"no-store"}).then(function(r){ return r.ok?r.text():null; })]);
    }).then(function(v){
      if(!v[2]) throw 0;
      var pub=pushB64(v[0]), rep={VAPID_PUB:pub,VAPID_PRIV:v[1].d,DB:BASE,API_KEY:(CFG.fbWeb||{}).apiKey||"",TEACHER_H:CFG.teacherH||"",SITE:siteUrl()}, code=v[2];
      for(var k in rep) code=code.split("__"+k+"__").join(rep[k]);
      return fetch(BASE+"/meta/push.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({pub:pub,at:Date.now()})})
        .then(function(r){ if(!r.ok) throw 1; PUSH.cfg={pub:pub,at:Date.now()}; PUSH.code=code; PUSH.msg=""; pushTcRender(); });
    }).catch(function(e){ b.disabled=false; pushMsg(e===1?T("Bazaga saqlanmadi — Google bilan kirganingizni tekshiring","Not saved — check that you are signed in with Google")
      :T("Kodni tayyorlab bo'lmadi — sahifani yangilab qayta urining","Could not prepare the code — reload and try again"),1); });
  };
  if(q("pushCopy")) q("pushCopy").onclick=function(){
    var t=q("pushCode"); t.select();
    (navigator.clipboard?navigator.clipboard.writeText(PUSH.code):Promise.reject()).then(function(){ toast(T("Nusxalandi ✅","Copied ✅")); },
      function(){ try{ document.execCommand("copy"); toast(T("Nusxalandi ✅","Copied ✅")); }catch(e){} });
  };
  if(q("pushSave")) q("pushSave").onclick=function(){
    var u=String(q("pushUrl").value||"").trim().replace(/\/+$/,""), c=PUSH.cfg||{}, b=this;
    if(!/^https:\/\/[^\s/]+/.test(u)){ pushMsg(T("Manzil https:// bilan boshlanishi kerak","The address must start with https://"),1); return; }
    if(!c.pub){ pushMsg(T("Avval 1-qadam: kalit va kodni yarating","First do step 1: generate the key and code"),1); return; }
    b.disabled=true; pushMsg(T("Tekshirilmoqda…","Checking…"));
    window.fetch(u,{cache:"no-store"}).then(function(r){ return r.json(); }).then(function(j){
      if(!j||!j.ok) throw 0;
      if(j.pub!==c.pub) throw 2;
      return fetch(BASE+"/meta/push/url.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(u)}).then(function(r){
        if(!r.ok) throw 1;
        c.url=u; PUSH.cfg=c; PUSH.code=""; PUSH.msg=T("✅ Ulandi! Endi «🧪 Sinov» bilan tekshirib ko'ring.","✅ Connected! Now try «🧪 Test».");
        pushTcRender();
      });
    }).catch(function(e){ b.disabled=false;
      pushMsg(e===2?T("Worker'dagi kalit bu yerdagisiga mos emas — oxirgi yaratilgan kodni qo'yganingizni tekshiring","The Worker's key does not match — make sure you pasted the latest generated code")
        :e===1?T("Bazaga saqlanmadi","Not saved to the database")
        :T("Worker javob bermadi — manzil va «Deploy» qilinganini tekshiring","The Worker did not answer — check the address and that you pressed Deploy"),1); });
  };
  if(q("pushAuto")) q("pushAuto").onchange=function(){ try{ localStorage.setItem("terdu_push_auto",this.checked?"1":"0"); }catch(e){} };
  if(q("pushOpen")) q("pushOpen").onchange=function(){ try{ localStorage.setItem("terdu_push_open",this.checked?"1":"0"); }catch(e){} };
  /* Worker versiyasi (v2 — eslatmalar bor) */
  if(pushOn(PUSH.cfg)&&PUSH.ver==null&&!PUSH.verAsk){ PUSH.verAsk=1;
    window.fetch(PUSH.cfg.url,{cache:"no-store"}).then(function(r){ return r.json(); }).then(function(j){ PUSH.ver=+(j&&j.v)||1; },function(){ PUSH.ver=0; })
      .then(function(){ PUSH.verAsk=0; if(document.getElementById("pushTc")) pushTcRender(); }); }
  if(q("pushMerge")) q("pushMerge").onclick=function(){
    pushMerge(q("pushOld").value,function(code,err){ if(!code){ pushMsg(err,1); return; } PUSH.code2=code; PUSH.msg=""; pushTcRender();
      var c2=document.getElementById("pushCode2"); if(c2) c2.scrollIntoView({block:"center"}); });
  };
  if(q("pushCopy2")) q("pushCopy2").onclick=function(){
    var t=q("pushCode2"); t.select(); PUSH.ver=null;
    (navigator.clipboard?navigator.clipboard.writeText(PUSH.code2):Promise.reject()).then(function(){ toast(T("Nusxalandi ✅","Copied ✅")); },
      function(){ try{ document.execCommand("copy"); toast(T("Nusxalandi ✅","Copied ✅")); }catch(e){} });
  };
  if(q("pushRemind")) q("pushRemind").onclick=function(){
    if(!(PUSH.ver>=2)) return;
    var b=this; b.disabled=true; pushMsg(T("Yuborilmoqda…","Sending…"));
    pushSend("","",null,function(j){ b.disabled=false;
      if(!j||j.kind!=="remind"){ pushMsg(T("Yuborilmadi — Worker'ni tekshiring","Not sent — check the Worker"),1); return; }
      pushMsg(j.students?T("✅ Eslatma: ","✅ Reminder: ")+j.students+" "+T("talaba","students")+" · "+j.sent+" "+T("qurilma","device(s)")
        :T("Hozir eslatma kerak bo'lgan talaba yo'q (muddati 36 soatda tugaydigan va bajarilmagan mavzu yo'q).","No one needs a reminder now (no unfinished topic whose deadline is within 36 hours)."),false);
    },null,{kind:"remind"});
  };
  if(q("pushTest")) q("pushTest").onclick=function(){
    var b=this; b.disabled=true; pushMsg(T("Yuborilmoqda…","Sending…"));
    pushSend(T("🧪 Sinov bildirishnomasi","🧪 Test notification"),T("Hammasi ishlayapti! E'lonlar shu tarzda keladi.","Everything works! Announcements will arrive like this."),S?[S.id]:[],function(j){
      b.disabled=false;
      if(!j){ pushMsg(T("Yuborilmadi — Worker yoki Google kirishni tekshiring","Not sent — check the Worker or the Google sign-in"),1); return; }
      pushMsg(j.sent?T("✅ Yuborildi: ","✅ Sent: ")+j.sent+" "+T("qurilma","device(s)")
        :T("Bu qurilmangiz hali obuna emas — talaba sifatida saytni ilovada ochib «🔔 Yoqish» ni bosing","Your device is not subscribed yet — open the site in the app as a student and press «🔔 Turn on»"),!j.sent);
    });
  };
  if(q("pushReset")) q("pushReset").onclick=function(){
    if(!confirm(T("Bildirishnoma sozlamasi o'chirilsinmi? Yangi kalit yaratasiz; talabalar saytni keyingi ochganda o'zi qayta obuna bo'ladi.",
      "Reset the notification setup? You will create a new key; students re-subscribe automatically next time they open the site."))) return;
    fetch(BASE+"/meta/push/url.json",{method:"DELETE"}).then(function(r){ if(r.ok){ PUSH.cfg.url=null; PUSH.msg=""; pushTcRender(); } else pushMsg(T("Bajarilmadi","Failed"),1); });
  };
}
/* ---------- so'rovnoma: ovoz berish va natijalar ---------- */
function pollVote(at,idx,cb){
  if(!cloudOn||!BASE||!S){ cb&&cb(false); return; }
  fetch(BASE+"/meta/pollvotes/"+at+"/"+S.id+".json",{method:"PUT",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(idx)}).then(function(r){ cb&&cb(r.ok); }).catch(function(){ cb&&cb(false); });
}
function pollResults(at,nOpts,cb){
  if(!cloudOn||!BASE){ cb({counts:new Array(nOpts).fill(0),total:0}); return; }
  fetch(BASE+"/meta/pollvotes/"+at+".json").then(function(r){ return r.ok?r.json():null; })
    .then(function(v){
      var counts=new Array(nOpts).fill(0), total=0;
      if(v) for(var k in v){ var idx=v[k]; if(idx>=0&&idx<nOpts){ counts[idx]++; total++; } }
      cb({counts:counts,total:total});
    }).catch(function(){ cb({counts:new Array(nOpts).fill(0),total:0}); });
}
/* rasmni kichraytirib, JPEG sifatida qaytaradi (Firebase yozuvi uchun yengil) */
function annShrink(file,cb){
  if(!/^image\//.test(file.type)){ cb(null); return; }
  var url=URL.createObjectURL(file), img=new Image();
  img.onload=function(){
    var mx=1000, s=Math.min(1,mx/Math.max(img.width,img.height));
    var c=document.createElement("canvas");
    c.width=Math.max(1,Math.round(img.width*s)); c.height=Math.max(1,Math.round(img.height*s));
    c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    var q=0.75, d=c.toDataURL("image/jpeg",q);
    while(d.length>220000&&q>0.3){ q-=0.12; d=c.toDataURL("image/jpeg",q); }
    URL.revokeObjectURL(url); cb(d);
  };
  img.onerror=function(){ URL.revokeObjectURL(url); cb(null); };
  img.src=url;
}
var ANNK="terdu_ann_seen_v2", ANNK_OLD="terdu_ann_seen";
function annSeenSet(){
  try{
    var v=localStorage.getItem(ANNK);
    if(v) return JSON.parse(v);
  }catch(e){}
  var m={};
  try{ var old=+localStorage.getItem(ANNK_OLD)||0; if(old) m[old]=1; }catch(e){}
  return m;
}
function annMarkSeen(at){
  try{
    var m=annSeenSet(); m[at]=1;
    localStorage.setItem(ANNK,JSON.stringify(m));
  }catch(e){}
}
function annItemHtml(a,ord){
  return '<div class="rt-ann-item">'+
    '<div class="rt-ann-ord">📢 '+ordWord(ord)+'</div>'+
    (a.img?'<img class="rt-annimg" src="'+esc(a.img)+'" alt="">':'')+
    (a.text?'<div class="rt-anntxt">'+esc(a.text).replace(/\n/g,"<br>")+'</div>':'')+
    (a.poll?'<div class="rt-poll" data-at="'+a.at+'"><b>'+esc(a.poll.q)+'</b>'+
      a.poll.opts.map(function(o,i){
        return '<button type="button" class="rt-poll-opt" data-at="'+a.at+'" data-i="'+i+'">'+esc(o)+'</button>';
      }).join("")+
      '<p class="rt-note rt-poll-note" data-at="'+a.at+'" style="margin:2px 0 0">'+T("Ovoz berish ixtiyoriy.","Voting is optional.")+'</p></div>':'')+
    '</div>';
}
function announceGate(next){
  if(independent(S)){ next(); return; }
  annListGet(function(all){
    var seen=annSeenSet();
    var unseen=all.filter(function(a){ return !seen[a.at]; });
    if(!unseen.length){ next(); return; }
    var head=unseen.length>1
      ? T(unseen.length+" ta yangi e'lon","There are "+unseen.length+" new announcements")
      : T("Ustozdan e'lon","Announcement from the teacher");
    var items=unseen.map(function(a){ return annItemHtml(a,all.indexOf(a)+1); }).join('<hr class="rt-ann-sep">');
    var g=el('<div class="rt-gate rt-annwrap" id="rtAnnGate"><div class="rt-box rt-annbox">'+
      '<div class="rt-annic">📢</div>'+
      '<h2 style="margin:6px 0 4px;text-align:center">'+head+'</h2>'+
      '<div class="rt-ann-items">'+items+'</div>'+
      '<button class="btn accent" id="rtAnnGo" style="justify-content:center;padding:14px;font-size:15.5px;margin-top:16px">'+
        '✅ '+T("O'qidim, davom etish","I've read it, continue")+'</button>'+
      '</div></div>');
    document.body.appendChild(g);
    g.querySelectorAll(".rt-poll-opt").forEach(function(b){
      b.onclick=function(){
        var at=b.dataset.at, i=+b.dataset.i;
        g.querySelectorAll('.rt-poll-opt[data-at="'+at+'"]').forEach(function(x){ x.classList.remove("sel"); });
        b.classList.add("sel");
        var note=g.querySelector('.rt-poll-note[data-at="'+at+'"]');
        if(note) note.textContent=T("Ovozingiz qabul qilindi ✅ (fikringizni o'zgartirishingiz mumkin)",
          "Your vote is recorded ✅ (you can still change it)");
        pollVote(at,i,function(){});
      };
    });
    document.getElementById("rtAnnGo").onclick=function(){
      unseen.forEach(function(a){ annMarkSeen(a.at); });
      g.remove(); next();
    };
  });
}
function start(){
  if(started) return; started=true;
  document.body.classList.toggle("rt-independent",independent(S));
  announceGate(function(){
  accApply();                                /* guruhi uchun yopiq mavzu — LOCKED, ball berilmaydi */
  if(!HOME&&!independent(S)){ var tf=topicObj(); if(!tf.f&&!LOCKED){ tf.f=Date.now(); lsetP(); } }
  chip(); askBar(); tbWatch(); dragWatch(); watchStatus(); timeStart(); if(cloudOn&&S) cloudSave();
  khBanner(); khMine(); pushInit();
  accLoad(accApply);                         /* bazadagi eng so'nggi holat */
  avLoad();                                  /* talabaning avatari */
  if(typeof idx!=="undefined") slideSeen(idx);
  setTimeout(pwaAsk,2500);                   /* bir martalik «ilovani o'rnating» tavsiyasi */
  window.RT_ready=true;
  if(window.RT_pending){ window.RT_pending.forEach(function(a){ award(a[0],a[1],a[2]); }); window.RT_pending=null; }
  });
}
/* ================== 🎭 AVATAR — tayyor rasmlardan tanlanadi (AVP, _reyting-manba/avatar_pic.js) ==================
   Bazada: students/<id>/av = "p17". Tanlanmagan bo'lsa — ism bosh harflari. */
var AV_ON=false;   /* avatar funksiyasi o'chirilgan — yoqish uchun true qiling */
var AV_ME=null;
function avKey(){ return "terdu_av_"+(S?S.id:"x"); }
function avMine(){
  if(AV_ME!==null) return AV_ME||null;
  try{ var v=localStorage.getItem(avKey()); AV_ME=AVP.num(v)?v:""; }catch(e){ AV_ME=""; }
  return AV_ME||null;
}
/* talaba yozuvi (yoki {id,name,surname,av}) uchun avatar HTML */
function avHtml(x,o){
  if(!AV_ON) return "";
  o=o||{}; x=x||{};
  var code=(S&&x.id===S.id)?avMine():(AVP.num(x.av)?x.av:null);
  o.seed=x.id||((x.name||"")+(x.surname||"")); if(!o.name) o.name=((x.name||"")+" "+(x.surname||"")).trim();
  return AVP.html(code,o);
}
function avLoad(){
  if(!AV_ON){ avChip(); return; }
  if(!S||!cloudOn||!BASE||avMine()){ avChip(); return; }
  fetch(BASE+"/students/"+S.id+"/av.json").then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }).then(function(v){
    if(AVP.num(v)){ AV_ME=v; try{ localStorage.setItem(avKey(),v); }catch(e){} }
    avChip();
  });
}
function avSave(code){
  AV_ME=AVP.num(code)?code:"";
  try{ if(AV_ME) localStorage.setItem(avKey(),AV_ME); else localStorage.removeItem(avKey()); }catch(e){}
  avChip();
  var mb=document.querySelector(".rt-meav"); if(mb) mb.innerHTML=avHtml(S,{size:72});
  if(!cloudOn||!BASE||!S) return;
  fetch(BASE+"/students/"+S.id+"/av.json",AV_ME?{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(AV_ME)}:{method:"DELETE"})
    .then(function(r){ toast(r.ok?"✅ "+T("Avatar saqlandi","Avatar saved"):T("Avatar shu qurilmada saqlandi","Avatar saved on this device")); })
    .catch(function(){ toast(T("Avatar shu qurilmada saqlandi","Avatar saved on this device")); });
}
function avChip(){
  if(!AV_ON){ var o=document.getElementById("rtAv"); if(o) o.remove(); return; }
  var tools=document.querySelector(".topbar .tools"); if(!tools||!S) return;
  var b=document.getElementById("rtAv");
  if(!b){ b=el('<button type="button" class="rt-avbtn" id="rtAv"></button>'); b.onclick=avEditor; }
  var c=document.getElementById("rtChip"); if(b.nextSibling!==c) tools.insertBefore(b,c||tools.firstChild);
  var mine=avMine();
  b.title=mine?T("Avatarim — o'zgartirish","My avatar — change"):T("Avatar tanlang!","Choose your avatar!");
  b.setAttribute("aria-label",b.title);
  b.classList.toggle("new",!mine);
  b.innerHTML=avHtml(S,{size:40})+(mine?'':'<i aria-hidden="true">+</i>');
}
document.addEventListener("click",function(e){ var t=e.target&&e.target.closest&&e.target.closest(".rt-meav"); if(t) avEditor(); });
function avEditor(){
  if(!S||!AV_ON) return;
  AVP.picker({value:avMine(),seed:S.id,name:S.name+" "+S.surname,t:T,onSave:avSave});
}
/* ================== 📂 MAVZUNI GURUHLARGA OCHISH ==================
   /meta/access/<mavzu> = {lim:true, g:{<guruh>:<ochilgan vaqt>}, s:{<talaba id>:<vaqt>}, at:<«hammaga» qilingan vaqt>}
   lim bo'lsa mavzu faqat belgilangan guruh/talabalarga, aks holda hammaga ochiq.
   ⏳ Ochilgan paytdan o'sha haftaning yakshanba kuni 23:59 gacha (Toshkent vaqti) ball beriladi. Keyin mavzu
   📖 O'QISH REJIMIGA o'tadi: slaydlarni hamma guruhlar o'qiy oladi, lekin ball berilmaydi va test ishlanmaydi.
   Vaqt o'rniga true turgan eski yozuvlar va config'dagi "read": true mavzular ham o'qish rejimida.
   Yozuv yo'q bo'lsa config'dagi "lim" ishlatiladi. O'qituvchi uchun hammasi ochiq.
   🎚 UMUMIY HOLAT (o'qituvchi bo'limidagi «Mavzular holati»): m = "lock" 🔒 hammaga yopiq · "read" 📖 hammaga o'qish
   rejimi (ball yo'q) · "open" 🟢 hammaga ochiq (ball o'sha haftaning yakshanbasi 23:59 gacha, keyin 📖). Bazada
   /meta/access/<mavzu>/{m, mt}, config.json da "mode"/"modeAt" — boshlang'ich holat. Eng oxirgi amal ustun: holat
   guruh/talaba ochilishidan keyin qo'yilgan bo'lsa — holat, keyin biror guruh ochilsa — guruh qoidalari amal qiladi.
   DIQQAT: studyquest/lib/server/legacy-access.ts dagi accessMode bilan AYNAN bir xil bo'lishi kerak. */
var ACC_WT=null, ACC_WAITED=false;
var ACC=null, LOCKED=false, RO=null, accIv=null, accTo=null, ACC_SEL=null, ACC_FRESH=false, ACC_Q="";
try{ ACC=JSON.parse(localStorage.getItem("terdu_acc")||"null"); }catch(e){}
function accRec(x){ var a=ACC&&ACC[x.id]; return a?{lim:!!a.lim,g:a.g||{},s:a.s||{},at:+a.at||0}:{lim:!!x.lim,g:{},s:{},at:0}; }
function accTs(v){ v=typeof v==="string"?+v:v; return typeof v==="number"&&v>0?v:0; }
function accMode(x){
  if(!x) return null;
  var a=(ACC&&ACC[x.id])||{}, last=accTs(a.at), ok={lock:1,read:1,open:1};
  ["g","s"].forEach(function(k){ var o=a[k]||{}; Object.keys(o).forEach(function(i){ last=Math.max(last,accTs(o[i])); }); });
  var mt=accTs(a.mt), db=ok[a.m]&&mt>=last?{m:a.m,t:mt}:null, ct=accTs(x.modeAt);
  if(ok[x.mode]&&ct&&ct<=Date.now()&&ct>=Math.max(last,mt)) return {m:x.mode,t:ct};
  return db;
}
/* ochilgan payt → ball muddati tugaydigan payt: o'sha haftaning yakshanbasidan keyingi dushanba 00:00 (UTC+5) */
function accEnd(ts){
  var d=new Date(+ts+18000000), day0=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());
  return day0+((7-d.getUTCDay())%7+1)*86400000-18000000;
}
function accLive(v){ return typeof v==="number"&&v>0&&Date.now()<accEnd(v); }
function accGone(v){ return typeof v==="number"&&v>0&&!accLive(v); }
/* muddatning oxiri, matn bilan: «26-oktabr, yakshanba 23:59» */
function accDue(ts){
  var d=new Date(accEnd(ts)-60000+18000000), m=d.getUTCMonth();
  return T(d.getUTCDate()+"-"+["yanvar","fevral","mart","aprel","may","iyun","iyul","avgust","sentabr","oktabr","noyabr","dekabr"][m]+", yakshanba 23:59",
    "Sunday, "+d.getUTCDate()+" "+["January","February","March","April","May","June","July","August","September","October","November","December"][m]+", 23:59");
}
/* 🎚 sayt «Talabalar bilan ishlash»: talabaga «Mavzu testlari va ball» yopilgan (?sqRead=1) — ball beradigan mavzu ham
   📖 o'qish rejimida ochiladi (taqdimot o'qiladi, test ishlanadi, ball berilmaydi) */
var SQ_READ=typeof location!=="undefined"&&/[?&]sqRead=1(&|$)/.test(location.search);
/* talaba uchun hozir ball beradigan ochilish vaqti (bo'lmasa 0) */
function accLiveAt(x,st){
  if(SQ_READ||independent(st)) return 0;
  var md=accMode(x); if(md) return md.m==="open"&&accLive(md.t)?md.t:0;
  var a=accRec(x);
  if(!a.lim) return accLive(a.at)?a.at:0;
  var v=[st&&st.id&&a.s[st.id],st&&st.group&&a.g[gkey(st.group)]].filter(accLive);
  return v.length?Math.max.apply(null,v):0;
}
/* hamma uchun o'qish rejimi: config "read", muddati o'tgan «hammaga» yoki biror guruh/talaba ochilishi */
function accAllRead(x,a){
  var md=accMode(x); if(md) return md.m!=="lock";
  if(x.read) return true;
  if(!a.lim) return !accLive(a.at);
  var ended=function(o){ return Object.keys(o).some(function(k){ return accGone(o[k]); }); };
  return accGone(a.at)||ended(a.g)||ended(a.s);
}
/* "score" — ochiq, ball beriladi; "read" — 📖 o'qish rejimi; "" — yopiq */
function accState(x,st){
  if(!x||!x.open) return "";
  var md=accMode(x);
  if(md) return md.m==="lock"?"":md.m==="open"&&!SQ_READ&&!independent(st)&&accLive(md.t)?"score":"read";
  if(independent(st)) return accState(x,null)?"read":"";
  if(accLiveAt(x,st)) return "score";
  var a=accRec(x), own=!a.lim||!!(st&&((st.id&&a.s[st.id])||(st.group&&a.g[gkey(st.group)])));
  return (own||accAllRead(x,a))?"read":"";
}
function tcHere(){ if(isTc) return true; try{ return localStorage.getItem(TCG)==="1"; }catch(e){ return false; } }
function topicOpen(x){
  if(!x||!x.open) return false;
  if(tcHere()&&!S) return true;           /* o'qituvchi talaba profilisiz — hammasi ochiq; talaba profilida esa talaba ko'radigandek */
  return !!accState(x,S);                 /* guruh yoki alohida talaba; o'qish rejimi ham ochiq hisoblanadi */
}
function topicRead(x){ return !!x&&!(tcHere()&&!S)&&accState(x,S)==="read"; }
function accLoad(cb){
  if(!cloudOn||!BASE){ if(cb) cb(); return; }
  fetch(BASE+"/meta/access.json").then(function(r){ return r.ok?r.json():undefined; }).catch(function(){ return undefined; }).then(function(v){
    if(v!==undefined){ ACC=v||{}; ACC_FRESH=true; try{ localStorage.setItem("terdu_acc",JSON.stringify(ACC)); }catch(e){} }
    if(cb) cb();
  });
}
function lockPrint(on){
  document.body.classList.toggle("rt-locked",!!on);
  document.body.style.setProperty("--rt-lock-msg",JSON.stringify("🔒 "+T("Bu mavzu hali yopiq — o'qituvchi darsda ochadi. Yopiq mavzu chop etilmaydi.","This topic is still locked — the teacher opens it in class. A locked topic cannot be printed.")));
}
function accApply(){
  var cur=(CFG.topics||[]).filter(function(x){ return x.id===CFG.topic; })[0];
  if(HOME){ navBuild(); homeRender();     /* bosh sahifa: mavzular holati yangilanadi (o'qituvchi ochsa — 60 soniyada) */
    if(!accIv) accIv=setInterval(function(){ if(!document.hidden) accLoad(accApply); },60000); return; }
  var lock=!!(cur&&cur.open&&!topicOpen(cur));
  lockPrint(lock);                       /* yopiq mavzu chop etilmaydi / PDF ga saqlanmaydi (mehmonda ham, talabada ham) */
  roApply(!!cur&&!lock&&!isGuest()&&topicRead(cur),cur);
  navBuild();
  /* ball muddati tugashi bilan sahifa o'zi o'qish rejimiga o'tadi */
  clearTimeout(accTo); accTo=null;
  var at=cur&&S&&!lock?accLiveAt(cur,S):0;
  if(at&&accEnd(at)-Date.now()<2e9) accTo=setTimeout(accApply,accEnd(at)-Date.now()+1500);
  /* yopiq yoki o'qish rejimida — o'qituvchi ochishini kutamiz (30 soniyada bir tekshiriladi) */
  if((lock||RO)&&!accIv) accIv=setInterval(function(){ if(!document.hidden) accLoad(accApply); },30000);
  else if(!lock&&!RO&&accIv){ clearInterval(accIv); accIv=null; }
  if(lock){
    LOCKED=true;
    /* qulf oynasi faqat bazadagi yangi holat bilan (eski nusxa «yopiq» desa-yu, aslida ochilgan bo'lsa — oyna lip etib
       chiqib yo'qolmasin); baza 4 soniyada javob bermasa — saqlangan holat bo'yicha */
    if(!document.getElementById("rtAcc")){
      if(ACC_FRESH||ACC_WAITED) accGate(cur);
      else if(!ACC_WT) ACC_WT=setTimeout(function(){ ACC_WAITED=true; accApply(); },4000);
    }
  } else if(LOCKED){
    LOCKED=false;
    var g=document.getElementById("rtAcc"); if(g) g.remove();
    if(g) toast("🔓 "+T("Mavzu ochildi!","The topic is open!"));
    var tf=topicObj(); if(!tf.f){ tf.f=Date.now(); lsetP(); }
    var c=document.getElementById("cur"), n=c?(parseInt(c.textContent,10)-1):-1;   /* hozirgi slayd */
    if(n>=0) slideSeen(n);
  }
  todoChip();                                /* 📋 qulf/o'qish holati aniqlangandan keyin */
}
function homeArena(){
  if(independent(S)) return "";
  return '<a class="hm-arena" href="arena.html">🎮 <b>'+T("O'yin arenasi","Game arena")+'</b><small>'+T("Krossvord, jonli test va Yozuv Marafoni — guruhdoshlar bilan musobaqa","Crossword, live quiz and typing marathon — compete with classmates")+'</small></a>';
}
/* ---------- 🌐 portal (index.html): sayt haqida, maqsad va FANLAR ro'yxati — mehmon avval shuni ko'radi ----------
   Fan kartochkasi fanning o'z sahifasiga olib boradi. Yangi fan qo'shish: config.json «courses» + shu fan sahifasi (README) */
function learningPathsHtml(){
  return '<div class="hm-week hm-guest hm-cta"><b class="hm-wk-h">'+T("O‘qish yo‘lingizni tanlang","Choose your learning path")+'</b><div class="rt-path-choices">'+
    '<button type="button" id="hmReg"><b>'+T("Universitet talabasi","University student")+'</b><span>'+T("Guruh bilan o‘qish, topshiriqlar va baholash","Group learning, assignments and marks")+'</span></button>'+
    '</div>'+
    '<div class="hm-gbtn"><button type="button" class="btn" id="hmLog">'+T("Hisobim bor — Kirish","I have an account — Log in")+'</button></div></div>';
}
function learningPathsBind(){
  var independentButton=document.getElementById("hmIndependent");
  if(independentButton) independentButton.onclick=function(){ authOpen("","reg","independent"); };
}
function portalRender(){
  var au=document.getElementById("hmAuth"), cb=document.getElementById("hmCourses"), cta=document.getElementById("hmCta"); if(!au||!cb) return;
  var tcv=tcHere()&&!S, cs=(CFG.courses||[]).filter(function(c){ return !(c.closed||c.paid)||tcv; }), now=Date.now(), gst=!S&&!tcv;
  document.documentElement.classList.toggle("pt-mini",!gst);      /* hisobi bor talaba (va o'qituvchi): sayt haqida ma'lumot yo'q, faqat fan nomi; hisobsizga — hammasi */
  au.innerHTML=tcv?'<div class="hm-week tc hm-auth">👨‍🏫 '+T("O'qituvchi ko'rinishi. Fanni tanlab, mavzularni talabalar uchun ochishingiz mumkin.","Teacher view. Choose a course to open its topics for students.")+'</div>'
    :independent(S)?'<div class="hm-week hm-auth">📖 '+T("Mustaqil ta’lim · Ochiq darslarni o‘z tezligingizda o‘qing.","Independent learning · Read open lessons at your own pace.")+'</div>':'';
  if(cta) cta.innerHTML=gst?learningPathsHtml():"";
  learningPathsBind();
  var courseHeading=document.querySelector("#fanlar>span");
  if(courseHeading){ courseHeading.dataset.uz=independent(S)?"📚 Kurslar":"📚 Fanlar"; courseHeading.textContent=T(courseHeading.dataset.uz,"📚 Courses"); }
  var all=scoreTopics();
  cb.innerHTML=cs.map(function(c){
    var ct=courseTopics(c), sc=all.filter(function(x){ return ct.indexOf(x)>=0; }), nr=ct.filter(function(x){ return tcv?x.open:accState(x,S); }).length;
    var href=c.first||(ct[0]&&ct[0].file)||"index.html";
    var chips='<i>📑 '+ct.length+' '+T("ta mavzu","topics")+'</i>'+(nr?'<i>📖 '+nr+' '+T("ta o'qish uchun ochiq","open to read")+'</i>':'')+
      sc.map(function(x){ var k=ct.indexOf(x)+1; return '<i class="live">🟢 '+T("Bu hafta ball beradi: "+k+"-mavzu","Points this week: topic "+k)+'</i>'; }).join("");
    return '<a class="pt-course" href="'+esc(href)+'" data-c="'+esc(c.id||"")+'"><span class="pt-ic">'+esc(c.icon||"📘")+'</span>'+
      '<span class="pt-ct"><b>'+esc(c.title||"")+'</b><small>'+esc(c.desc||"")+'</small><span class="pt-meta">'+chips+'</span></span>'+
      '<span class="pt-go">'+T("Ochish","Open")+' →</span></a>';
  }).join("");
  var cc=document.getElementById("hmCCount"); if(cc) cc.textContent=cs.length;
  var mo=document.getElementById("hmMore"); if(mo) mo.innerHTML=homeArena();
  var hl=document.getElementById("hmLog"); if(hl) hl.onclick=function(){ authOpen(T("Hisobingizga kiring.","Log in to your account."),"log"); };
  var hr=document.getElementById("hmReg"); if(hr) hr.onclick=function(){ authOpen(T("Ro'yxatdan o'ting — bir daqiqa.","Register — it takes a minute."),"reg"); };
}
/* ---------- 🏠 fan sahifasi (tadbirkorlik-asoslari.html): fanning barcha mavzulari kartochkalarda ----------
   🟢 ball beriladi (shu haftaning yakshanbasi 23:59 gacha) — «Ishlash», 📖 o'qish rejimi — «O'qish», 🔒 yopiq.
   Tepada eslatma: bu hafta qaysi mavzu ball beradi va qancha vaqt qoldi. Talaba o'zi tanlaydi — avtomatik o'tish yo'q */
function homeRender(){
  if(PORTAL){ portalRender(); return; }
  var box=document.getElementById("hmBody"); if(!box||!HOME) return;
  var pc=pageCourse(), tp=pc?courseTopics(pc):(CFG.topics||[]), tcv=tcHere()&&!S, now=Date.now(), gst=!S&&!tcv;
  var st=function(x){ return tcv?(x.open?"tc":"lock"):accState(x,S); };
  var sc=tcv?[]:scoreTopics().filter(function(x){ return tp.indexOf(x)>=0; });
  var hi="";        /* ism, ball, guruh, reyting va 🔔 — topbarda; sahifada takrorlanmaydi */
  var wk=gst?learningPathsHtml()
    :tcv?'<div class="hm-week tc">👨‍🏫 '+T("O'qituvchi ko'rinishi: barcha mavzular ochiq. Talabalar uchun holatni «🔑 O'qituvchi → Talabalar → 📂 Mavzuni guruhlarga ochish» da belgilaysiz.",
        "Teacher view: all topics are open. Set the state for students in «🔑 Teacher → Students → 📂 Open a topic for groups».")+'</div>'
    :independent(S)?'<div class="hm-week">📖 '+T("Ochiq darslarni o‘z tezligingizda o‘qing. O‘qigan joyingiz saqlanadi.","Read open lessons at your own pace. Your place is saved.")+'</div>':!S?'':sc.length?'<div class="hm-week"><b class="hm-wk-h">⏳ '+T("Bu hafta ball beradigan mavzu","This week's topic with points")+'</b>'+sc.map(function(x){
        var k=tp.indexOf(x)+1, at=accLiveAt(x,S), pts=Math.round(markOf(x.id,P.topics[x.id]||{}).z*1000)/10;
        return '<a class="hm-wk-i" href="'+esc(x.file)+'" data-t="'+x.id+'"><span class="hm-wk-n">'+k+'</span><span class="hm-wk-t"><b>'+esc(String(x.title||"").replace(/^M\d+\s*·\s*/,""))+'</b>'+
          '<small>'+T("Ball <b>"+esc(accDue(at))+"</b> gacha beriladi · qoldi "+todoLeft(accEnd(at)-now)+" · sizda "+fmtP(pts)+" / 100",
            "Points until <b>"+esc(accDue(at))+"</b> · "+todoLeft(accEnd(at)-now)+" left · you have "+fmtP(pts)+" / 100")+'</small></span><span class="hm-wk-go">▶ '+T("Ishlash","Work")+'</span></a>'; }).join("")+'</div>'
      :'<div class="hm-week none">📖 '+T("Hozir ball beradigan mavzu yo'q. O'qish rejimidagi mavzularni o'qishingiz mumkin — o'qituvchi yangi mavzuni ochganda u shu yerda chiqadi.",
        "No topic gives points right now. You can read the topics in reading mode — when the teacher opens a new topic, it appears here.")+'</div>';
  var cards=tp.map(function(x,i){
    var s0=st(x), k=i+1, ttl=esc(String(x.title||"").replace(/^M\d+\s*·\s*/,"")), d=P.topics[x.id]||{}, m=markOf(x.id,d), pts=Math.round(m.z*1000)/10;
    var lab=gst&&s0==="score"?'🟢 '+T("Ball beriladi (kirish kerak)","Points on (log in)")
      :s0==="score"?'🟢 '+T("Ball beriladi","Points on")+' · ⏳ '+todoShort(accEnd(accLiveAt(x,S))-now)
      :s0==="read"?'📖 '+T("O'qish rejimi","Reading mode"):s0==="tc"?'👨‍🏫 '+T("Ochiq","Open"):'🔒 '+T("Yopiq","Locked");
    var btn=gst&&s0==="score"?'📖 '+T("O'qish","Read"):s0==="score"?'▶ '+T("Ishlash","Work"):s0==="read"?'📖 '+T("O'qish","Read"):s0==="tc"?'👁 '+T("Ko'rish","View"):'';
    var sub=gst&&s0==="score"?T("O'qish mumkin. Test va ball uchun hisobingizga kiring.","You can read it. Log in for the test and points.")
      :s0==="score"?T("Kirib slaydlarni o'qing va testni ishlang — ball shu hafta beriladi.","Read the slides and take the test — points are given this week.")
      :s0==="read"?T("O'qish mumkin, ball berilmaydi.","You can read it, no points.")
      :s0==="tc"?'':T("O'qituvchi darsda ochadi.","The teacher opens it in class.");
    if(independent(S)&&!s0) sub=T("Bu dars hozircha ochiq emas.","This lesson is not open yet.");
    var read=independent(S)?readingProgress(x.id):null;
    var inner='<span class="hm-n">' +k+'</span><span class="hm-st">'+lab+'</span><b class="hm-t">'+ttl+'</b><small class="hm-sub">'+sub+'</small>'+
      (read&&read.seen?'<span class="hm-pr"><i style="width:'+read.pct+'%"></i></span><small class="hm-pts">'+T("O‘qilgan slaydlar","Slides read")+': '+read.seen+' / '+read.max+'</small>':'')+
      (S&&!independent(S)&&(pts>0||m.b)?'<span class="hm-pr"><i style="width:'+Math.min(100,pts)+'%"></i></span><small class="hm-pts">'+T("Ballingiz","Your points")+': <b>'+fmtP(pts)+'</b> / 100'+(m.b?' · '+T("baho","mark")+' '+m.b:'')+'</small>':'')+
      (btn?'<span class="hm-go">'+btn+'</span>':'');
    return s0==="lock"||!s0?'<div class="hm-card lock" data-t="'+x.id+'">'+inner+'</div>'
      :'<a class="hm-card '+s0+'" href="'+esc(x.file)+(read&&read.seen?'#'+(read.last+1):'')+'" data-t="'+x.id+'">'+inner+'</a>';
  }).join("");
  box.innerHTML=hi+wk+'<h2 class="hm-h2">📚 '+T("Mavzular","Topics")+' <small>'+tp.length+'</small></h2><div class="hm-grid">'+cards+'</div>'+
    '<div class="hm-more">'+homeArena()+'</div>';
  learningPathsBind();
  [].forEach.call(box.querySelectorAll("a[data-t]"),function(a){ a.addEventListener("click",function(){ try{ sessionStorage.setItem("terdu_pick",a.dataset.t); }catch(e){} }); });
  var hl=document.getElementById("hmLog"); if(hl) hl.onclick=function(){ authOpen(T("Hisobingizga kiring.","Log in to your account."),"log"); };
  var hr=document.getElementById("hmReg"); if(hr) hr.onclick=function(){ authOpen(T("Ro'yxatdan o'ting — bir daqiqa.","Register — it takes a minute."),"reg"); };
}
/* ---------- 📖 o'qish rejimi: topbarda belgi, bir martalik ogohlantirish, test tugmalari yashiriladi ---------- */
function roApply(on,cur){
  if(RO===on) return;
  var was=RO; RO=on;
  document.body.classList.toggle("rt-ro",on);
  roMsg(); roChip();
  if(on){
    var k="terdu_ro_"+CFG.topic, seen=false, fromHome=false;
    try{ seen=!!sessionStorage.getItem(k); sessionStorage.setItem(k,"1");
      fromHome=sessionStorage.getItem("terdu_pick")===CFG.topic; sessionStorage.removeItem("terdu_pick"); }catch(e){}
    if(independent(S)) return;
    if(fromHome) setTimeout(function(){ toast("📖 "+T("O'qish rejimi — bu mavzu bo'yicha ball berilmaydi","Reading mode — no points for this topic")); },700);
    else if(!seen) roNotice(cur);
  } else {
    if(was){
      toast("🟢 "+T("Mavzu ochildi — endi ball beriladi!","The topic is open — points are counted now!"));
      var c=document.getElementById("cur"), n=c?(parseInt(c.textContent,10)-1):-1;   /* hozirgi slayd */
      if(n>=0) slideSeen(n);
    }
    var at=cur&&S?accLiveAt(cur,S):0, dk="terdu_due_"+CFG.topic+"_"+at, shown=false;
    try{ shown=!!sessionStorage.getItem(dk); sessionStorage.setItem(dk,"1"); }catch(e){}
    if(at&&!shown) setTimeout(function(){ toast("⏳ "+T("Bu mavzu bo'yicha ball "+accDue(at)+" gacha beriladi","Points for this topic are counted until "+accDue(at))); },1200);
  }
}
/* test / krossvord / masala tugmasi o'rnida chiqadigan yozuv (CSS ::after, tilga qarab) */
function roMsg(){
  document.body.style.setProperty("--rt-ro-msg",JSON.stringify("📖 "+T("Bu taqdimot o'qish rejimida — test ishlanmaydi va ball berilmaydi","This presentation is in reading mode — no test and no points")));
}
function roChip(){
  var old=document.getElementById("rtRO"); if(old) old.remove();
  if(!RO) return;
  var nav=document.getElementById("rtNav"), tools=document.querySelector(".topbar .tools"); if(!tools) return;
  var b=el('<button type="button" class="rt-chip rt-rochip" id="rtRO" title="'+T("Bu taqdimot o'qish rejimida: ball berilmaydi","This presentation is in reading mode: no points")+'"><i class="tb-ic a-flip">📖</i> <b>'+T("O'qish rejimi","Reading mode")+'</b></button>');
  if(nav&&nav.parentNode) nav.parentNode.insertBefore(b,nav.nextSibling); else tools.insertBefore(b,tools.firstChild);
  b.onclick=function(){ roNotice((CFG.topics||[]).filter(function(x){ return x.id===CFG.topic; })[0]); };
}
function roNotice(cur){
  var old=document.getElementById("rtRoG"); if(old) old.remove();
  var n=(CFG.topics||[]).indexOf(cur)+1;
  var g=el('<div class="rt-gate rt-rogate" id="rtRoG"><div class="rt-box">'+
    '<div class="rt-ro-ic">📖</div>'+
    '<h2>'+T("Bu taqdimot o'qish rejimida","This presentation is in reading mode")+'</h2>'+
    '<p>'+(n?'<b>'+T(n+"-mavzu","Topic "+n)+'</b> — ':'')+T("slaydlarni bemalol o'qishingiz mumkin, lekin bu mavzu bo'yicha <b>ball berilmaydi</b>, test ham ishlanmaydi.",
      "you can read the slides freely, but <b>no points</b> are given for this topic and the test is closed.")+'</p>'+
    '<p class="rt-note">'+(independent(S)?T("Mustaqil ta’limda guruh va baholash muddati talab qilinmaydi. O‘qigan joyingiz saqlanadi.","Independent learning needs no group or grading deadline. Your place is saved."):T("Ball mavzu ochilgan haftaning yakshanba kuni 23:59 gacha beriladi. Avval to'plagan ballaringiz saqlanib qoladi.",
      "Points are counted until 23:59 on the Sunday of the week the topic was opened. The points you have already earned are kept."))+'</p>'+
    (function(){ var sc=scoreTopics(); if(!sc.length) return '';
      return '<p class="rt-ro-wk">⏳ '+T("Bu hafta ball beradigan mavzu:","This week's topic with points:")+' '+sc.map(function(x){ var k=(CFG.topics||[]).indexOf(x)+1;
        return '<a href="'+esc(x.file)+'">'+T(k+"-mavzu","Topic "+k)+'</a>'; }).join(", ")+'</p>'; })()+
    '<button type="button" class="btn accent" id="rtRoOk">👍 '+T("Tushunarli","Got it")+'</button></div></div>');
  document.body.appendChild(g);
  var close=function(){ g.remove(); };
  document.getElementById("rtRoOk").onclick=close;
  g.addEventListener("click",function(e){ if(e.target===g) close(); });
}
/* ---------- 📋 «Menga nima qoldi?» — ball beriladigan mavzuda: qolgan vaqt (topbarda) va bajarilmaganlar ro'yxati ---------- */
var TODO_IV=null;
function todoLeft(ms){
  ms=Math.max(0,ms); var m=Math.floor(ms/60000), h=Math.floor(m/60), d=Math.floor(h/24);
  if(d>=1) return T(d+" kun"+(h%24?" "+(h%24)+" soat":""),d+"d"+(h%24?" "+(h%24)+"h":""));
  if(h>=1) return T(h+" soat "+(m%60)+" daq",h+"h "+(m%60)+"m");
  return T(m+" daq",m+" min");
}
/* topbar uchun qisqa: «2 kun», «5 soat», «35 daq» */
function todoShort(ms){
  ms=Math.max(0,ms); var m=Math.floor(ms/60000), h=Math.floor(m/60), d=Math.floor(h/24);
  return d>=1?T(d+" kun",d+"d"):h>=1?T(h+" soat",h+"h"):T(m+" daq",m+"m");
}
function todoCur(){ return (CFG.topics||[]).filter(function(x){ return x.id===CFG.topic; })[0]; }
/* mavzu bo'yicha qolgan ishlar */
function todoOf(t){
  var x=P.topics[t.id]||{}, m=markOf(t.id,x), at=accLiveAt(t,S), cur=t.id===CFG.topic;
  var n=cur?(document.querySelectorAll(".slide").length||m.sn):m.sn, un=[];
  if(cur) for(var i=0;i<n;i++) if(!(x.slides||{})["slide"+i]) un.push(i);
  return {t:t,m:m,at:at,end:at?accEnd(at):0,un:un,unN:cur?un.length:Math.max(0,m.sn-m.seen),
    tmLeft:Math.max(0,Math.ceil((ACTIVE_SEC-(x.t||0))/60)),qLeft:Math.max(0,m.qn-m.q),pts:Math.round(m.z*1000)/10};
}
function todoChip(){
  var old=document.getElementById("rtTodo"), cur=todoCur();
  var on=!!(S&&approved()&&cloudOn&&!isTc&&!LOCKED&&!RO&&cur&&accLiveAt(cur,S));
  if(!on){ if(old) old.remove(); todoClose(); return; }
  var o=todoOf(cur), rest=(o.unN?1:0)+(o.tmLeft?1:0)+(o.qLeft?1:0);
  var html='<i class="tb-ic a-tick">⏳</i> <b>'+todoShort(o.end-Date.now())+'</b>'+(rest?'<span class="rt-todo-n">'+rest+'</span>':'<span class="rt-todo-ok">✓</span>');
  if(old){ old.innerHTML=html; return; }
  var nav=document.getElementById("rtNav"), tools=document.querySelector(".topbar .tools"); if(!tools) return;
  var b=el('<button type="button" class="rt-chip rt-todo" id="rtTodo" aria-haspopup="true" title="'+T("Menga nima qoldi? — ball tugashigacha qolgan vaqt","What is left for me? — time left for points")+'">'+html+'</button>');
  if(nav&&nav.parentNode) nav.parentNode.insertBefore(b,nav.nextSibling); else tools.insertBefore(b,tools.firstChild);
  b.onclick=function(e){ e.stopPropagation(); if(document.getElementById("rtTodoP")) todoClose(); else todoOpen(); };
  if(!TODO_IV) TODO_IV=setInterval(function(){ if(!document.hidden){ todoChip(); todoDraw(); } },30000);
}
function todoClose(){ var p=document.getElementById("rtTodoP"); if(p) p.remove(); }
function todoDraw(){
  var p=document.getElementById("rtTodoP"); if(!p) return;
  var cur=todoCur(); if(!cur){ todoClose(); return; }
  var o=todoOf(cur), n=(CFG.topics||[]).indexOf(cur)+1, M=o.m;
  var bar=function(v){ return '<span class="rt-todo-bar"><i style="width:'+Math.round(Math.min(1,v)*100)+'%"></i></span>'; };
  var row=function(ok,ic,lb,sub,extra){ return '<div class="rt-todo-r'+(ok?' ok':'')+'"><span class="rt-todo-ic">'+(ok?'✅':ic)+'</span><div><b>'+lb+'</b>'+(sub?'<small>'+sub+'</small>':'')+(extra||'')+'</div></div>'; };
  var tIdx=-1; [].forEach.call(document.querySelectorAll(".slide"),function(sl,i){ if(tIdx<0&&sl.querySelector("#testWrap,#xwStart,#msStart")) tIdx=i; });
  var others=(CFG.topics||[]).filter(function(t){ return t.id!==cur.id&&accState(t,S)==="score"; }).map(todoOf).filter(function(z){ return z.pts<100; });
  var all=!o.unN&&!o.tmLeft&&!o.qLeft;
  p.innerHTML='<div class="rt-todo-h"><b>📋 '+T("Menga nima qoldi?","What is left for me?")+'</b><span>'+T(n+"-mavzu","Topic "+n)+' · '+fmtP(o.pts)+' / 100 '+T("ball","pts")+'</span></div>'+
    '<div class="rt-todo-dl"><span>⏳ '+T("Ball tugashiga <b>"+todoLeft(o.end-Date.now())+"</b> qoldi","<b>"+todoLeft(o.end-Date.now())+"</b> left for points")+'</span><small>'+esc(accDue(o.at))+'</small></div>'+
    (all?'<p class="rt-todo-all">🎉 '+T("Bu mavzuda hammasi bajarildi!","Everything is done in this topic!")+'</p>':'')+
    row(!o.unN,'📑',T("Slaydlar: ","Slides: ")+M.seen+' / '+M.sn,o.unN?T("Ko'rilmagan slaydlar (bosing):","Unseen slides (click):"):'',bar(M.rd)+
      (o.un.length?'<div class="rt-todo-sl">'+o.un.slice(0,40).map(function(i){ return '<button type="button" data-s="'+i+'">'+(i+1)+'</button>'; }).join("")+(o.un.length>40?'<span>+'+(o.un.length-40)+'</span>':'')+'</div>':''))+
    row(!o.tmLeft,'⏱',T("O'qish vaqti: ","Reading time: ")+Math.floor(M.sec/60)+' / 60 '+T("daq","min"),o.tmLeft?T("Yana "+o.tmLeft+" daqiqa o'qisangiz, vaqt bo'yicha to'liq ball.","Read "+o.tmLeft+" more minutes for full time points."):'',bar(M.tm))+
    row(!o.qLeft,'📝',T("Test: ","Test: ")+M.q+' / '+M.qn+T(" to'g'ri"," correct"),o.qLeft?(M.tw?T("Test "+M.qw+" ball beradi.","The test gives "+M.qw+" points."):T("Test ballning yarmini beradi (50 ball).","The test gives half of the points (50).")):'',bar(M.ts)+
      (o.qLeft&&tIdx>=0?'<button type="button" class="btn accent sm rt-todo-go" data-s="'+tIdx+'">'+T("Testga o'tish →","Go to the test →")+'</button>':''))+
    (others.length?'<div class="rt-todo-o"><b>'+T("Boshqa ochiq mavzular:","Other open topics:")+'</b>'+others.map(function(z){ var k=(CFG.topics||[]).indexOf(z.t)+1;
      return '<a href="'+esc(z.t.file)+'">📗 '+T(k+"-mavzu","Topic "+k)+' · '+fmtP(z.pts)+' / 100 · ⏳ '+todoLeft(z.end-Date.now())+'</a>'; }).join("")+'</div>':'');
  [].forEach.call(p.querySelectorAll("[data-s]"),function(b){ b.onclick=function(){ todoClose(); location.hash="#"+(+b.dataset.s+1); }; });
}
function todoOpen(){
  todoClose();
  var b=document.getElementById("rtTodo"); if(!b) return;
  var p=el('<div class="rt-todop" id="rtTodoP" role="dialog"></div>');
  document.body.appendChild(p); todoDraw();
  var r=b.getBoundingClientRect(), w=Math.min(360,window.innerWidth-16);
  p.style.width=w+"px"; p.style.top=Math.round(r.bottom+6)+"px";
  p.style.left=Math.round(Math.max(8,Math.min(r.left,window.innerWidth-w-8)))+"px";
  p.style.maxHeight=Math.max(220,window.innerHeight-r.bottom-20)+"px";
}
document.addEventListener("click",function(e){ var p=document.getElementById("rtTodoP"); if(p&&!p.contains(e.target)) todoClose(); });
document.addEventListener("keydown",function(e){ if(e.key==="Escape") todoClose(); });
window.addEventListener("resize",todoClose);
/* o'qish rejimida PDF yuklab/chop etib bo'lmaydi: «PDF» tugmasi CSS da yashirin, «P» klavishi ishlamaydi */
window.addEventListener("keydown",function(e){
  if(RO&&(e.key==="p"||e.key==="P")&&!e.ctrlKey&&!e.metaKey&&!(e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))){ e.stopPropagation(); e.preventDefault(); }
},true);
/* o'qish rejimida test/krossvord/masala boshlanmaydi (tugmalar CSS da yashirin; bu — qo'shimcha himoya) */
document.addEventListener("click",function(e){
  if(!(e.target&&e.target.closest&&e.target.closest(".qt-go,.xw-go,.ms-go"))) return;
  if(isGuest()){ e.stopPropagation(); e.preventDefault();      /* hisobsiz: avval kirish yoki ro'yxatdan o'tish */
    authOpen(T("Testni ishlash va ball olish uchun hisobingizga kiring yoki ro'yxatdan o'ting.","Log in or register to take the test and earn points.")); return; }
  if(RO){ e.stopPropagation(); e.preventDefault(); toast("📖 "+T("O'qish rejimi: test ishlanmaydi","Reading mode: the test is closed")); }
},true);
/* yopiq mavzu oynasi: o'rtada PDF yuklab olish havolasi (config: pdf, pdfSize) */
function accBoxHtml(x,here){
  var a=accRec(x), n=(CFG.topics||[]).indexOf(x)+1;
  var md=accMode(x), none=md?md.m==="lock":!!(ACC&&ACC[x.id])&&a.lim&&!Object.keys(a.g||{}).some(function(k){ return a.g[k]; })&&!Object.keys(a.s||{}).some(function(k){ return a.s[k]; });   /* o'qituvchi hamma guruhga yopgan */
  var other=(CFG.topics||[]).filter(function(y){ return y.id!==CFG.topic&&y.id!==x.id&&topicOpen(y); });
  var grp=S&&S.group?esc(S.group):"";
  return '<div class="rt-box rt-accbox" style="text-align:center">'+
    (here?'':'<button type="button" class="rt-accx" title="'+T("Yopish","Close")+'">✕</button>')+
    '<div style="font-size:48px">🔒</div>'+
    '<h2 style="margin:8px 0 6px">'+(!S&&!tcHere()?T(n+"-mavzu hali ochilmagan","Topic "+n+" is not open yet"):none?T(n+"-mavzu yopiq","Topic "+n+" is closed"):T(n+"-mavzu guruhingiz uchun hali ochilmagan","Topic "+n+" is not open for your group yet"))+'</h2>'+
    '<p style="color:var(--muted);margin:0 0 6px"><b>'+esc(x.title)+'</b></p>'+
    '<p style="color:var(--muted);margin:0 0 14px">'+(none
      ?T("O'qituvchi bu mavzuni yopib qo'ygan.","The teacher has closed this topic.")
      :!S&&!tcHere()?T("O'qituvchi bu mavzuni darsda ochadi. Hozircha o'qish rejimidagi mavzularni o'qishingiz mumkin."+(here?" Ochilishi bilan bu sahifa o'zi ochiladi.":""),"The teacher opens this topic in class. For now you can read the topics in reading mode."+(here?" This page unlocks by itself once it is open.":""))
      :T("O'qituvchi bu mavzuni "+(grp?"<b>"+grp+"</b> guruhi uchun ":"")+"darsda ochadi."+(here?" Ochilishi bilan bu sahifa o'zi ochiladi.":""),
         "The teacher opens this topic "+(grp?"for group <b>"+grp+"</b> ":"")+"in class."+(here?" This page unlocks by itself once it is open.":"")))+'</p>'+
    (x.pdf?'<div class="rt-accpdf"><a class="btn accent" href="'+esc(x.pdf)+'" download>📥 '+T("PDF versiyasini yuklab olish","Download the PDF version")+'</a>'+
      '<span>'+T("Mavzuning barcha slaydlari bitta faylda","All the slides of the topic in one file")+(x.pdfSize?' · '+esc(x.pdfSize):'')+'</span></div>':'')+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">'+
      '<a class="btn accent" href="'+esc(coursePage())+'">🏠 '+T("Fan sahifasi","Course page")+'</a>'+
      other.map(function(y){ var k=(CFG.topics||[]).indexOf(y)+1; return '<a class="btn" href="'+y.file+'">📗 '+T(k+"-mavzu","Topic "+k)+'</a>'; }).join("")+
      (ARENA_OPEN?'<a class="btn" href="arena.html">🎮 '+T("Arena","Arena")+'</a>':'')+
      (here?'<button class="btn" id="rtAccChk">🔄 '+T("Tekshirish","Check again")+'</button>':'')+
      (!S&&!tcHere()?'<button class="btn" data-auth="1">🔑 '+T("Kirish","Log in")+'</button>':'')+'</div></div>';
}
function accGate(cur){
  var old=document.getElementById("rtAcc"); if(old) old.remove();
  var g=el('<div class="rt-gate" id="rtAcc" style="z-index:125">'+accBoxHtml(cur,true)+'</div>');
  document.body.appendChild(g);
  var c=document.getElementById("rtAccChk");
  if(c) c.onclick=function(){ accLoad(function(){ accApply(); if(LOCKED) toast(T("Hali ochilmagan","Not open yet")); }); };
  var au=g.querySelector("[data-auth]"); if(au) au.onclick=function(){ authOpen(T("Hisobingiz bo'lsa — kiring: guruhingiz uchun mavzu ochilgan bo'lishi mumkin.","If you have an account, log in: the topic may be open for your group.")); };
}
/* menyuda yopiq mavzu bosilganda */
function accModal(x){
  var old=document.getElementById("rtAccM"); if(old) old.remove();
  var g=el('<div class="rt-gate" id="rtAccM" style="z-index:126;background:rgba(8,15,29,.55);backdrop-filter:blur(4px)">'+accBoxHtml(x,false)+'</div>');
  document.body.appendChild(g);
  g.onclick=function(e){ if(e.target===g||(e.target.classList&&e.target.classList.contains("rt-accx"))) g.remove(); };
}
/* talaba qulflangan mavzuda slaydlarni klaviatura bilan varaqlay olmasin */
window.addEventListener("keydown",function(e){ if((LOCKED||document.body.classList.contains("rt-maint"))&&!(e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) e.stopPropagation(); },true);

/* --- o'qituvchi paneli --- */
function accTcRender(okl){
  var box=document.getElementById("accTc"); if(!box) return;
  var tops=(CFG.topics||[]).filter(function(x){ return x.open; });
  if(!tops.length){ box.innerHTML=""; return; }
  if(!ACC_SEL||!tops.some(function(x){ return x.id===ACC_SEL; })) ACC_SEL=tops[tops.length-1].id;
  var t=tops.filter(function(x){ return x.id===ACC_SEL; })[0], a=accRec(t), read=accAllRead(t,a), md=accMode(t);
  var cnt={}; (okl||[]).forEach(function(x){ var k=gkey(x.group); cnt[k]=(cnt[k]||0)+1; });
  var gl=[]; (CFG.groups||[]).concat(Object.keys(cnt)).forEach(function(g){ g=gkey(g); if(g&&gl.indexOf(g)<0) gl.push(g); });
  gl.sort();
  var anyLive=function(r){ return !r.lim?accLive(r.at):Object.keys(r.g).some(function(k){ return accLive(r.g[k]); })||Object.keys(r.s).some(function(k){ return accLive(r.s[k]); }); };
  /* chip: 🟢 ball beriladi (muddati bilan) · 📖 o'qish rejimi · 🔒 yopiq */
  var st=function(v){ return accLive(v)?"live":(v?"ro":""); };
  var ic={live:"🟢 ",ro:"📖 ","":"🔒 "};
  var due=function(v){ return accLive(v)?' <small>⏳ '+esc(accDue(v))+'</small>':''; };
  var on=gl.filter(function(g){ return accLive(a.g[g]); });
  box.innerHTML='<div class="rt-sec rt-acc"><h4>📂 '+T("Mavzuni guruhlarga ochish","Open a topic for groups")+'</h4>'+
    '<p class="rt-note" style="margin:0 0 8px">⏳ '+T("Ochilgan mavzu o'sha haftaning <b>yakshanba kuni 23:59</b> gacha ball beradi, keyin <b>📖 o'qish rejimiga</b> o'tadi: slaydlarni hamma guruhlar o'qiy oladi, lekin ball berilmaydi va test ishlanmaydi.",
      "An opened topic gives points until <b>23:59 on Sunday</b> of that week, then switches to <b>📖 reading mode</b>: every group can read the slides, but no points are given and the test is closed.")+'</p>'+
    '<div class="rt-acc-tops">'+tops.map(function(x){ var i=(CFG.topics||[]).indexOf(x)+1, r=accRec(x);
      var m=accMode(x), ic=m?(m.m==="lock"?"🔒":m.m==="open"&&accLive(m.t)?"🟢":"📖"):(anyLive(r)?"🟢":accAllRead(x,r)?"📖":r.lim?"👥":"🌐");
      return '<button type="button" class="rt-gchip'+(x.id===ACC_SEL?" on":"")+'" data-t="'+x.id+'">'+ic+' '+T(i+"-mavzu","Topic "+i)+'</button>'; }).join("")+'</div>'+
    '<p class="rt-note" style="margin:8px 0">'+esc(t.title)+'</p>'+
    '<div class="rt-acc-mode3" role="group" aria-label="'+T("Mavzuning umumiy holati","Overall topic state")+'"><b>🎚 '+T("Hammaga:","For everyone:")+'</b>'+
      [["lock","🔒",T("Yopiq","Closed")],["read","📖",T("O'qish rejimi","Reading mode")],["open","🟢",T("Ochiq (ball bilan)","Open (with points)")]].map(function(o){
        var on=!!md&&md.m===o[0];
        return '<button type="button" class="rt-gchip rt-acm'+(on?" on":"")+'" data-m="'+o[0]+'" aria-pressed="'+on+'">'+o[1]+' '+o[2]+'</button>'; }).join("")+'</div>'+
    (md?'<p class="rt-note" style="margin:6px 0 8px">'+(md.m==="lock"?"🔒 "+T("Mavzu hammaga yopiq.","The topic is closed for everyone."):
        md.m==="read"?"📖 "+T("Mavzu hammaga o'qish rejimida — ball berilmaydi.","The topic is in reading mode for everyone — no points."):
        accLive(md.t)?"🟢 "+T("Mavzu hammaga ochiq — ball ","Open for everyone — points until ")+'<b>'+esc(accDue(md.t))+'</b>'+T(" gacha beriladi.","."):
        "📖 "+T("Ball muddati tugagan — mavzu o'qish rejimida.","The points deadline has passed — the topic is in reading mode."))+
      ' '+T("Quyidagi guruh tugmalaridan birini bossangiz, umumiy holat bekor bo'ladi.","Using the group buttons below cancels the overall state.")+'</p>':'')+
    (read&&!anyLive(a)?'<p class="rt-acc-ro">📖 '+T("Bu mavzu hozir hammaga <b>o'qish rejimida</b> ochiq — ball berilmaydi.","This topic is open to everyone in <b>reading mode</b> — no points.")+'</p>':'')+
    '<div class="rt-acc-mode"><label><input type="radio" name="accMode" value="all"'+(a.lim?"":" checked")+'> 🌐 '+T("Hammaga ochiq","Open for everyone")+'</label>'+
    '<label><input type="radio" name="accMode" value="lim"'+(a.lim?" checked":"")+'> 👥 '+T("Faqat belgilangan guruhlarga","Only for the selected groups")+'</label></div>'+
    (a.lim?'<div class="rt-acc-gs">'+gl.map(function(g){ var v=a.g[g], k=st(v);
        return '<button type="button" class="rt-gchip rt-accg'+(k?" on":"")+(k==="ro"?" ro":"")+'" data-g="'+esc(g)+'">'+ic[k]+esc(g)+due(v)+
          (cnt[g]?' <span class="rt-badge">'+cnt[g]+'</span>':'')+'</button>'; }).join("")+'</div>'+
      '<p class="rt-note" style="margin:8px 0 0">'+(on.length?T("Ball beriladi: ","Points for: ")+'<b>'+on.map(esc).join(", ")+'</b>':T("Hozir hech bir guruhga ball berilmayapti.","No group is getting points right now."))+
      ' · '+T("Guruhni bossangiz — yakshanbagacha ball bilan ochiladi; 🟢 ni bossangiz — yopiladi; 📖 ni bossangiz — yana yakshanbagacha ball beriladi. Talabalarda sahifa 30 soniya ichida o'zi yangilanadi.",
        "Click a group to open it with points until Sunday; click 🟢 to close it; click 📖 to give points again until Sunday. Students' pages update by themselves within 30 seconds.")+'</p>'
     :'<p class="rt-note" style="margin:8px 0 0">'+(accLive(a.at)?'🟢 '+T("Barcha guruhlarga ochiq — ball ","Open for all groups — points until ")+'<b>'+esc(accDue(a.at))+'</b>'+T(" gacha beriladi.","."):
        '📖 '+T("Barcha guruhlarga o'qish rejimida ochiq — ball berilmaydi.","Open for all groups in reading mode — no points."))+'</p>'+
      (accLive(a.at)?'':'<button type="button" class="btn accent sm" id="accAllGo" style="margin-top:8px">▶ '+T("Hammaga yakshanbagacha ball berish","Give everyone points until Sunday")+'</button>'))+
    (a.lim?'<div class="rt-acc-st"><h5>👤 '+T("Alohida talabaga ochish","Open for a single student")+'</h5>'+
      '<input type="text" id="accSq" autocomplete="off" placeholder="🔎 '+T("Talaba ismi yoki familiyasi…","Student first or last name…")+'" value="'+esc(ACC_Q)+'">'+
      '<div class="rt-acc-gs" id="accSr"></div>'+
      '<div class="rt-acc-gs" id="accSon"></div></div>':'')+
    '</div>';
  var NOW={".sv":"timestamp"};               /* ochilgan vaqt — server soati bilan */
  box.querySelectorAll("[data-t]").forEach(function(b){ b.onclick=function(){ ACC_SEL=b.dataset.t; accTcRender(okl); }; });
  box.querySelectorAll(".rt-acm").forEach(function(b){ b.onclick=function(){
    var m=b.dataset.m; b.disabled=true;
    accSave(t.id,accModePatch(m),okl,m==="open"?function(){ pushTopicOpen(t,null,T("hammaga","everyone")); }:null,true); }; });
  box.querySelectorAll('input[name="accMode"]').forEach(function(r){ r.onchange=function(){
    accSave(t.id,r.value==="lim"?{lim:true}:{lim:false,at:NOW},okl,r.value==="lim"?null:function(){ pushTopicOpen(t,null,T("hammaga","everyone")); }); }; });
  var ag=document.getElementById("accAllGo"); if(ag) ag.onclick=function(){ ag.disabled=true; accSave(t.id,{lim:false,at:NOW},okl,function(){ pushTopicOpen(t,null,T("hammaga","everyone")); }); };
  var ids=function(f){ return (okl||[]).filter(f).map(function(x){ return x.id; }); };
  box.querySelectorAll(".rt-accg").forEach(function(b){ b.onclick=function(){
    var g=b.dataset.g, open=!accLive(a.g[g]), o={lim:true}; o["g/"+g]=open?NOW:null; b.disabled=true;
    accSave(t.id,o,okl,open?function(){ pushTopicOpen(t,ids(function(x){ return gkey(x.group)===g; }),g); }:null); }; });
  var sq=document.getElementById("accSq");
  if(sq){
    var byId={}; (okl||[]).forEach(function(x){ byId[x.id]=x; });
    var nm=function(x){ return x.name+" "+x.surname; };
    var drawSt=function(){
      ACC_Q=sq.value; var q=nrm(ACC_Q), res=document.getElementById("accSr");
      var hits=q.length<2?[]:(okl||[]).filter(function(x){ return nrm(nm(x)).indexOf(q)>=0||nrm(x.surname+x.name).indexOf(q)>=0; }).slice(0,8);
      res.innerHTML=hits.map(function(x){ var v=a.s[x.id], k=st(v);
        return '<button type="button" class="rt-gchip rt-acsb'+(k?" on":"")+(k==="ro"?" ro":"")+'" data-id="'+esc(x.id)+'">'+ic[k]+esc(nm(x))+' <span class="rt-note">'+esc(x.group||"")+'</span>'+due(v)+'</button>'; }).join("")||(q.length>=2?'<span class="rt-note">'+T("Topilmadi","Not found")+'</span>':"");
      var ids=Object.keys(a.s).filter(function(k){ return a.s[k]; });
      document.getElementById("accSon").innerHTML=ids.length?'<span class="rt-note" style="width:100%">'+T("Alohida ochilganlar:","Opened separately:")+'</span>'+ids.map(function(k){ var v=a.s[k], live=accLive(v);
        return '<button type="button" class="rt-gchip rt-acsb on'+(live?"":" ro")+'" data-id="'+esc(k)+'" title="'+(live?T("Yopish","Close"):T("Yana yakshanbagacha ball berish","Give points again until Sunday"))+'">'+(live?"🟢 ":"📖 ")+esc(byId[k]?nm(byId[k]):k)+due(v)+(live?' ✕':'')+'</button>'; }).join(""):"";
      box.querySelectorAll(".rt-acsb").forEach(function(b){ b.onclick=function(){
        var id=b.dataset.id, open=!accLive(a.s[id]), o={lim:true}; o["s/"+id]=open?NOW:null; b.disabled=true;
        accSave(t.id,o,okl,open?function(){ pushTopicOpen(t,[id],byId[id]?nm(byId[id]):""); }:null); }; });
    };
    sq.oninput=drawSt; drawSt();
  }
}
/* umumiy holat yozuvi; eski dvigatel nusxalari ham shunga yaqin ishlashi uchun lim/at ham yoziladi, guruhlar tozalanadi */
function accModePatch(m){
  var NOW={".sv":"timestamp"};
  return m==="open"?{m:m,mt:NOW,lim:false,at:NOW,g:null,s:null}:m==="read"?{m:m,mt:NOW,lim:false,at:1,g:null,s:null}:{m:"lock",mt:NOW,lim:true,at:null,g:null,s:null};
}
function accSave(tid,patch,okl,after,keepMode){
  if(!cloudOn||!BASE){ toast(T("Baza ulanmagan","No database connected")); return; }
  if(!keepMode){ patch.m=null; patch.mt={".sv":"timestamp"}; }   /* guruh/talaba amali — umumiy holat bekor bo'ladi */
  fetch(BASE+"/meta/access/"+tid+".json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(patch)})
    .then(function(r){ if(!r.ok) throw 0; return r.json(); })
    .then(function(){ accLoad(function(){ accTcRender(okl); toast("✅ "+T("Saqlandi","Saved")); }); if(after) after(); })
    .catch(function(){ toast(T("Saqlanmadi — qayta kiring","Not saved — sign in again")); accTcRender(okl); });
}
/* ================== ⚡ JONLI TEST (Kahoot uslubida, kuniga 1 marta) ==================
   Ma'lumotlar: /kahoot/{cfg, idx/<kun>, games/<kun>/{meta,q,k,p,a}, res/<kun>, bank}
   Savol matni faqat o'z vaqtida, to'g'ri javob esa savol yopilgandan keyingina o'qiladi (Firebase qoidalari).
   Javob vaqti serverda yoziladi — shuning uchun tezlik ochkosi adolatli. */
/* DIQQAT: khScore arena.html dagi nusxa bilan AYNAN bir xil bo'lishi kerak */
function khScore(g,upto){
  var m=(g&&g.meta)||{}, n=+m.nq||0, qs=(+m.qsec||15)*1000, P=(g&&g.p)||{}, Q=(g&&g.q)||{}, K=(g&&g.k)||{}, A=(g&&g.a)||{};
  if(upto==null||upto>n) upto=n;
  var rows=Object.keys(P).map(function(sid){
    var pp=P[sid]||{}, r={sid:sid,n:pp.n||"?",g:pp.g||"",at:+pp.at||0,s:0,c:0,tm:0,st:0,last:null};
    for(var i=0;i<upto;i++){
      var a=(A[i]||{})[sid], k=K[i], q=Q[i];
      if(a&&k&&q&&+a.c===+k.c){
        var dt=Math.max(0,Math.min(qs,(+a.t||0)-(+q.at||0)));
        var base=Math.round(1000*(1-dt/qs/2));
        r.st++; var bon=Math.min(500,(r.st-1)*100);
        r.s+=base+bon; r.c++; r.tm+=dt;
        if(i===upto-1) r.last={ok:true,pts:base+bon,dt:dt,st:r.st};
      } else {
        r.st=0;
        if(i===upto-1) r.last={ok:false,pts:0,ans:!!a};
      }
    }
    return r;
  });
  rows.sort(function(x,y){ return y.s-x.s || y.c-x.c || x.tm-y.tm || x.at-y.at || (x.sid<y.sid?-1:1); });
  rows.forEach(function(r,i){ r.rank=i+1; });
  var cnt=rows.length, valid=cnt>=(+m.min||7), pr={};
  if(valid&&upto===n&&n>0){
    var big=m.pr&&+m.pr.big||20, pz=(m.pr&&(cnt>big?m.pr.b:m.pr.a))||(cnt>big?[5,4,3,2,1]:[5,4,3]);
    for(var j=0;j<pz.length&&j<rows.length;j++) if(rows[j].s>0) pr[rows[j].sid]=+pz[j];
  }
  return {rows:rows,n:cnt,valid:valid,prizes:pr};
}
/* ⌨️ YOZUV MARAFONI — rasmiy natija hisobi.
   DIQQAT: shu fayl inject.py orqali arena.html ga ham, taqdimot dvigateliga ham AYNAN bir xil qo'yiladi —
   faqat shu yerda o'zgartiring.
   g = /kahoot/games/<kalit>:
     meta {type:"yz", start, dur (soniya), mode ("fin" — marra | "time" — vaqtga), nw (so'zlar soni), min, pr:{a:[5,4,3]}}
     q/0/t  — poyga matni
     p/<sid> — qo'shilgan talabalar {n, g, at}
     a/<i>/<sid>.t — talaba i-so'zni tugatgan payt (server vaqti, har bir nazorat nuqtasi faqat bir marta yoziladi)
   O'rin: eng uzoq yetgan nazorat nuqtasi (ko'p so'z) → unga ertaroq yetgan → oldinroq qo'shilgan.
   Odam uchun imkonsiz tezlik (soniyasiga 15 belgidan ortiq) shubhali deb belgilanadi va sovrin olmaydi. */
function yzWords(t){ return String(t||"").split(" ").filter(function(w){ return w.length>0; }); }
function yzScore(g){
  var m=(g&&g.meta)||{}, P=(g&&g.p)||{}, A=(g&&g.a)||{}, st=+m.start||0, W=+m.nw||0;
  /* vaqtga rejimida taymer tugagach 1,5 soniyagacha kelgan yozuv hisobga olinadi (tarmoq kechikishi) */
  var lim=st+(+m.dur||0)*1000+(m.mode==="time"?1500:4000);
  var words=yzWords(((g&&g.q&&g.q[0])||{}).t), cum=[], c=0;
  for(var k=0;k<words.length;k++){ c+=words[k].length+(k?1:0); cum.push(c); }
  var rows=Object.keys(P).map(function(sid){
    var pp=P[sid]||{}, r={sid:sid,n:pp.n||"?",g:pp.g||"",at:+pp.at||0,w:0,t:0,ch:0,fin:false,sus:false,wpm:0,s:0};
    for(var i=W;i>=1;i--){
      var a=(A[i]||{})[sid], ta=a?+a.t:0;
      if(ta&&ta>=st&&ta<=lim){ r.w=i; r.t=ta-st; break; }
    }
    if(r.w){
      r.ch=cum[r.w-1]||0; r.fin=(r.w===W);
      if(r.t<=0||(r.ch>=20&&r.ch/(r.t/1000)>15)) r.sus=true;
      r.wpm=r.t>0?Math.round(r.w*60000/r.t):0;
    }
    r.s=r.w;
    return r;
  });
  rows.sort(function(x,y){ return (x.sus-y.sus)||(y.w-x.w)||(x.t-y.t)||(x.at-y.at)||(x.sid<y.sid?-1:1); });
  rows.forEach(function(r,i){ r.rank=i+1; });
  var cnt=rows.length, valid=cnt>=(+m.min||3), pr={}, pz=(m.pr&&m.pr.a)||[5,4,3], j=0;
  if(valid) rows.forEach(function(r){ if(j<pz.length&&!r.sus&&r.w>0){ pr[r.sid]=+pz[j]; j++; } });
  return {rows:rows,n:cnt,valid:valid,prizes:pr};
}
/* o'yin turiga qarab natija: ⌨️ Yozuv Marafoni (meta.type="yz") yoki ⚡ Jonli test */
function gScore(g){ return (g&&g.meta&&g.meta.type==="yz")?yzScore(g):khScore(g); }
function khDay(ms){ return new Date(ms+18000000).toISOString().slice(0,10); }        /* Toshkent vaqti (UTC+5) */
function khHM(ms){ return new Date(ms+18000000).toISOString().slice(11,16); }
function khWhen(d,start){
  var t=khDay(Date.now()), tm=khDay(Date.now()+86400000), dd=start?khDay(start):String(d).slice(0,10);
  return (dd===t?T("bugun","today"):(dd===tm?T("ertaga","tomorrow"):dfmt(dd)))+" "+khHM(start);
}
function khLeft(ms){
  ms=Math.max(0,ms); var s=Math.floor(ms/1000), h=Math.floor(s/3600), m=Math.floor(s%3600/60);
  if(h) return h+" "+T("soat","h")+" "+("0"+m).slice(-2)+" "+T("daq","min");
  return ("0"+m).slice(-2)+":"+("0"+(s%60)).slice(-2);
}
function jget(u){ return fetch(u).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }); }

/* ---------- sovrinlar umumiy reytingga: o'qituvchi tasdiqlagan natija (res) yoki xom ma'lumotdan hisob ----------
   Jonli test o'yinining kaliti — sana (kuniga bitta o'yin joyi). Bir kunda ikkinchi o'yin tuzilsa, birinchisining natijasi
   res/<sana>~<boshlanish> ga arxivlanadi. res/<sana> faqat shu kalitdagi HOZIRGI o'yinga tegishli bo'lsa (st = o'yin
   boshlanishi; eski yozuvlarda — at o'yin tugagandan keyin) ishlatiladi; aks holda u avvalgi o'yinniki: uning sovrinlari
   ham hisoblanadi, hozirgi o'yin esa xom ma'lumotdan alohida hisoblanadi (oldin u umuman hisobga olinmay qolardi).
   res.r = {sid: [o'rin, ochko, ishtirokchilar]} — talaba o'z natijasini ko'rishi uchun. */
var KH_P={}, KH_AT=0, KH_W=null, KH_G=[], KH_OK=false, KH_FULL=false;   /* KH_OK — sovrinlar bazadan muvaffaqiyatli o'qildi */
function khResOk(e,r){ return !!(r&&e&&(r.st!=null?+r.st===+e.start:+r.at>=+e.end-60000)); }
function khRows(sc){ var o={}; (sc.rows||[]).forEach(function(x){ o[x.sid]=[x.rank,Math.round(+x.s||0),sc.n]; }); return o; }
function khTotals(cb){
  cb=cb||function(){};
  if(!cloudOn||!BASE){ cb(); return; }
  if(Date.now()-KH_AT<60000){ cb(); return; }
  if(KH_W){ KH_W.push(cb); return; }
  KH_W=[cb];
  function fin(){ KH_AT=Date.now(); var w=KH_W; KH_W=null; w.forEach(function(f){ try{ f(); }catch(e){} }); }
  /* o'qib bo'lmasa (tarmoq/qoida) avvalgi sovrinlar o'zgarmaydi — aks holda umumiy ball nolga tushib ketardi */
  function jok(u){ return fetch(u).then(function(r){ return r.ok?r.json().then(function(x){ return {ok:true,v:x}; }):{ok:false}; }).catch(function(){ return {ok:false}; }); }
  Promise.all([jok(BASE+"/kahoot/res.json"),jok(BASE+"/kahoot/idx.json")]).then(function(w){
    if(!w[0].ok||!w[1].ok){ fin(); return; }
    var v=[w[0].v,w[1].v];
    var res=v[0]||{}, idx=v[1]||{}, now=Date.now(), cache=lget("terdu_kh2",{})||{}, tot={}, need=[], G=[];
    function add(pz){ for(var s in (pz||{})) tot[s]=(tot[s]||0)+(+pz[s]||0); }
    /* arxivdagi va kalitdagi hozirgi o'yinga tegishli bo'lmagan (avvalgi) natijalar */
    Object.keys(res).forEach(function(k){
      var r=res[k]; if(!r) return;
      var d=k.split("~")[0], e=idx[d];
      if(k.indexOf("~")>0||!e||e.x||!khResOk(e,r)){ add(r.prizes); G.push({d:d,st:+r.st||0,ty:r.ty||"",pz:r.prizes||{},r:r.r||null,top:r.top||[],valid:r.valid,n:r.n}); }
    });
    Object.keys(idx).forEach(function(d){
      var e=idx[d]; if(!e||e.x||!(+e.end<now-3000)) return;
      var r=res[d], ck=d+"@"+e.start, c=cache[ck];
      if(khResOk(e,r)){ add(r.prizes); G.push({d:d,st:+e.start,ty:e.type||"",pz:r.prizes||{},r:r.r||(c&&c.r)||null,top:r.top||[],valid:r.valid,n:r.n,ck:ck}); return; }
      if(c){ add(c.p); G.push({d:d,st:+e.start,ty:e.type||"",pz:c.p||{},r:c.r||null,valid:c.v,n:c.n,ck:ck}); return; }
      /* natijani server o'yin tugashi bilan yozadi va g'oliblar baliga qo'shadi; 10 daqiqada ham yozilmagan bo'lsagina
         dvigatel o'zi hisoblaydi (aks holda sovrin ikki marta qo'shilib qolishi mumkin edi) */
      if(+e.end<now-600000) need.push(d);
    });
    /* KH_FULL — hamma o'yin hisoblandi. Bir martada ko'pi bilan 40 tasi (qolgani keyingi safar); biror o'yin fayli
       yuklanmasa ham to'liq emas — shunda talabaning sovrin bali kamaytirilmaydi (aks holda kamaygan umumiy ball
       bazaga yozilib, reytingda «ball tushib ketdi» bo'lardi) */
    need.sort().reverse(); KH_FULL=need.length<=40; need=need.slice(0,40);
    (function next(i){
      if(i>=need.length){ lset("terdu_kh2",cache); KH_P=tot; KH_G=G; KH_OK=true; fin(); return; }
      var d=need[i], e=idx[d];
      jget(BASE+"/kahoot/games/"+d+".json").then(function(g){
        if(!g) KH_FULL=false;
        if(g&&g.meta&&+g.meta.start===+e.start){
          var sc=gScore(g), ck=d+"@"+e.start;
          cache[ck]={p:sc.prizes,r:khRows(sc),n:sc.n,v:sc.valid};
          add(sc.prizes); G.push({d:d,st:+e.start,ty:e.type||"",pz:sc.prizes,r:cache[ck].r,valid:sc.valid,n:sc.n,ck:ck});
        }
        next(i+1);
      });
    })(0);
  });
}
/* talabaning o'zi: jami jonli test bali (umumiy ballga qo'shiladi) va har o'yindagi natijasi (Mening natijam'da) */
function khMine(){
  if(!S||independent(S)) return;
  khTotals(function(){
    if(!KH_OK) return;
    var v=+KH_P[S.id]||0, L=[];
    if(!KH_FULL&&v<(+P.kh||0)) v=+P.kh||0;   /* ma'lumot chala — avvalgi sovrin bali saqlanadi */
    KH_G.forEach(function(x){
      var me=x.r&&x.r[S.id], pz=+(x.pz||{})[S.id]||0;
      if(!me){ (x.top||[]).forEach(function(t,i){ if(t.sid===S.id) me=[i+1,t.s,x.n]; }); }
      if(me||pz) L.push({d:x.d,st:x.st,ty:x.ty,rk:me?me[0]:0,s:me?me[1]:0,n:me?me[2]:(x.n||0),pz:pz,ok:x.valid!==false});
    });
    L.sort(function(a,b){ return (b.st||0)-(a.st||0)||(a.d<b.d?1:-1); });
    var ch=v!==(+P.kh||0)||JSON.stringify(L)!==JSON.stringify(P.khL||[]);
    P.kh=v; P.khL=L.slice(0,30);
    /* yangi sovrin darhol bazaga ham: avval faqat keyingi slayd/test saqlanganda yetib borardi — reytingda ko'rinmasdi */
    if(ch){ recalc(); lsetP(); chipUpdate(); if(cloudOn&&S) cloudSave(); var me=document.getElementById("rtMe"); if(me&&me.innerHTML) renderMe(); }
  });
}
function khMineHtml(){
  var L=P.khL||[];
  return '<div class="rt-sec" style="margin-top:12px"><h4>⚡ '+T("Jonli test natijalarim","My live quiz results")+' <span class="rt-badge">+'+fmtP(+P.kh||0)+' '+T("ball","pts")+'</span></h4>'+
    (L.length?'<div class="tw"><table class="rt-table"><thead><tr><th>'+T("Sana","Date")+'</th><th>'+T("O'yin","Game")+'</th><th>'+T("O'rin","Place")+'</th><th>'+T("Natija","Score")+'</th><th>'+T("Ball","Points")+'</th></tr></thead><tbody>'+
      L.map(function(x){
        return '<tr><td>'+dfmt(x.d)+(x.st?" "+khHM(x.st):"")+'</td><td>'+(x.ty==="yz"?"⌨️ "+T("Yozuv poygasi","Typing race"):"⚡ "+T("Jonli test","Live quiz"))+'</td>'+
          '<td>'+(x.rk?x.rk+(x.n?" / "+x.n:""):"—")+'</td><td>'+(x.rk?x.s+" "+(x.ty==="yz"?T("so'z","words"):T("ochko","pts")):"—")+'</td>'+
          '<td><b>'+(x.pz?"+"+x.pz:(x.ok?"0":'<span class="rt-note">'+T("o'tmadi","not held")+'</span>'))+'</b></td></tr>';
      }).join("")+'</tbody></table></div>'
      :'<p class="rt-note" style="margin:0">'+T("Hali jonli testda qatnashmagansiz.","You have not played a live quiz yet.")+'</p>')+
    '<p class="rt-note" style="margin:8px 0 0">'+T("Ball 1–3-o'ringa beriladi: +5, +4, +3 (20 kishidan ko'p bo'lsa 1–5-o'rin: +5…+1). O'yin bo'lishi uchun kamida 7 kishi qo'shilishi kerak. Ball umumiy reytingga qo'shiladi.",
      "Points go to places 1–3: +5, +4, +3 (with more than 20 players, places 1–5: +5…+1). A game needs at least 7 players. Points are added to your overall rating.")+'</p></div>';
}

/* ---------- taqdimot tepasidagi "reklama" lentasi ---------- */
var KHB={cfg:null,idx:null,at:0,iv:null};
function khNext(){
  var now=Date.now(), idx=KHB.idx||{}, off=KHB.cfg&&KHB.cfg.on===false;
  var ks=Object.keys(idx).filter(function(k){ var e=idx[k]; return e&&+e.end>now&&(!off||e.sp); }).sort(function(a,b){ return idx[a].start-idx[b].start; });
  return ks.length?{d:ks[0],e:idx[ks[0]]}:null;
}
function khIsYz(g){ return !!(g&&g.e&&g.e.type==="yz"); }
var YZ_LNG={uz:"🇺🇿 O'zbekcha",en:"🇬🇧 Inglizcha"}, YZ_LVL={oson:"Oson",orta:"O'rta",qiyin:"Qiyin"};   /* matnlar: tadbirkorlik va iqtisod, lotin alifbosida */
function yzModeTxt(e){ return e.mode==="time"?"⏱ "+Math.round((+e.dur||60)/60)+" "+T("daqiqa","min"):"🏁 "+T("Marra","Finish line"); }
function yzInfo(e){ return yzModeTxt(e)+" · "+(YZ_LNG[e.lang]||e.lang||"")+" · "+(YZ_LVL[e.lvl]||e.lvl||""); }
function khBanner(){
  if(independent(S)||!cloudOn||!BASE) return;
  var q='?orderBy='+encodeURIComponent('"$key"')+'&startAt='+encodeURIComponent('"'+khDay(Date.now())+'"')+'&limitToFirst=10';
  Promise.all([jget(BASE+"/kahoot/cfg.json"),jget(BASE+"/kahoot/idx.json"+q)]).then(function(v){
    KHB.cfg=v[0]; KHB.idx=v[1]||{}; KHB.at=Date.now(); khBannerDraw();
  });
  if(!KHB.iv) KHB.iv=setInterval(function(){
    var g=khNext(), hot=!!(g&&Date.now()>=+g.e.start-KH_GATE_MS);      /* o'yin oldidan/paytida tezroq — o'qituvchi to'xtatsa oyna tez yo'qoladi */
    if(Date.now()-KHB.at>(hot?30000:180000)) khBanner(); else khBannerDraw();
  },1000);
}
/* o'yin boshlanishidan 20 daqiqa oldin — tugaguncha: taqdimot o'rniga katta «Jonli test» oynasi, yagona yo'l — o'yinga */
var KH_GATE_MS=20*60000;
function khGateDraw(g){
  if(independent(S)) return;
  var now=Date.now(), o=document.getElementById("khGate"), hid="";
  try{ hid=sessionStorage.getItem("terdu_khgate")||""; }catch(x){}
  var on=!!(g&&now>=+g.e.start-KH_GATE_MS&&now<+g.e.end)&&!(isTc&&hid===g.d);
  if(!on){ if(o) o.remove(); document.documentElement.classList.remove("kh-gated"); return; }
  var st=now<+g.e.open?"soon":(now<+g.e.start?"lobby":"live"), key=g.d+st;
  if(!o||o.dataset.key!==key){
    if(o) o.remove();
    var yz=khIsYz(g), head=yz?(st==="live"?T("YOZUV MARAFONI KETMOQDA!","THE TYPING RACE IS ON!"):T("YOZUV MARAFONI BOR!","THERE IS A TYPING RACE!"))
      :(st==="live"?T("JONLI TEST HOZIR KETMOQDA!","THE LIVE QUIZ IS ON NOW!"):T("JONLI TEST O'YINI BOR!","THERE IS A LIVE QUIZ!"));
    var sub=st==="soon"?T("Qo'shilish ","Joining opens at ")+khHM(+g.e.open)+T(" da ochiladi · boshlanishi ",", start at ")+khHM(+g.e.start)
      :st==="lobby"?T("Lobbi ochiq — hozir qo'shiling!","The lobby is open — join now!"):T("O'yin tugagach, taqdimot yana ochiladi.","The slides open again after the game.");
    o=el('<div class="kh-gate-full" id="khGate" role="dialog" aria-modal="true"><div class="kh-shapes kh-gsh"><i class="s0"></i><i class="s1"></i><i class="s2"></i><i class="s3"></i></div>'+
      '<div class="kh-gbox">'+
        '<div class="kh-gic">'+(yz?(st==="live"?"🏃":"⌨️"):(st==="live"?"🎮":"⚡"))+'</div>'+
        '<h1>'+head+'</h1>'+
        '<p class="kh-gsub">'+esc(sub)+'</p>'+
        (st!=="live"?'<div class="kh-gcd"><span>'+T("Boshlanishiga","Starts in")+'</span><b id="khGcd">'+khLeft(+g.e.start-now)+'</b></div>':'')+
        (g.e.note?'<p class="kh-note kh-gnote">'+esc(g.e.note)+'</p>':'')+
        (yz?'<p class="kh-gmeta">'+esc(yzInfo(g.e))+' · 🏆 '+T("1-o'rin +5, 2-o'rin +4, 3-o'rin +3 ball","1st +5, 2nd +4, 3rd +3 points")+'</p>'
           :'<p class="kh-gmeta">'+(+g.e.nq||10)+' '+T("ta savol","questions")+' · '+(+g.e.qsec||+(KHB.cfg||{}).qsec||15)+' '+T("soniyadan","seconds each")+' · 🏆 '+T("g'oliblarga reyting balli","rating points for the winners")+'</p>')+
        '<a class="kh-gbtn" href="arena.html#/'+(yz?'yozuv':'live')+'">'+(yz?(st==="live"?"👀 "+T("Poygani ochish","Open the race"):"⌨️ "+T("Poygaga kirish","Enter the race"))
          :(st==="live"?"👀 "+T("O'yinni ochish","Open the game"):"🎮 "+T("O'yinga kirish","Enter the game")))+'</a>'+
        (isTc?'<button type="button" class="kh-gx">✕ '+T("Yopish (faqat o'qituvchi)","Close (teacher only)")+'</button>':'')+
      '</div></div>');
    o.dataset.key=key;
    document.body.appendChild(o);
    document.documentElement.classList.add("kh-gated");
    var x=o.querySelector(".kh-gx");
    if(x) x.onclick=function(){ try{ sessionStorage.setItem("terdu_khgate",g.d); }catch(e){} o.remove(); document.documentElement.classList.remove("kh-gated"); };
  }
  var cd=document.getElementById("khGcd"); if(cd) cd.textContent=khLeft(+g.e.start-now);
}
function khBannerDraw(){
  if(independent(S)) return;
  var b=document.getElementById("khBan");
  var g=khNext();
  khGateDraw(g);
  if(!g){ if(b) b.remove(); return; }
  var now=Date.now(), e=g.e, st=now<e.open?"wait":(now<e.start?"lobby":"live"), key=g.d+st, hid="";
  try{ hid=sessionStorage.getItem("terdu_khhide")||""; }catch(x){}
  if(hid===key){ if(b) b.remove(); return; }
  var txt, yz=khIsYz(g), nm=yz?T("Yozuv marafoni","Typing race"):T("Jonli test","Live quiz");
  if(yz&&st==="wait") txt='<span class="kh-ic">⌨️</span><b>'+nm+'</b><span class="kh-sep">·</span>'+khWhen(g.d,e.start)+
      '<span class="kh-sep">·</span><span class="kh-cd">'+T("boshlanishiga ","starts in ")+khLeft(e.start-now)+'</span>';
  else if(yz&&st==="lobby") txt='<span class="kh-ic">🔔</span><b>'+T("Yozuv marafoni boshlanmoqda!","The typing race is starting!")+'</b><span class="kh-sep">·</span>'+
      '<span class="kh-cd">'+khLeft(e.start-now)+'</span><span class="kh-sep">·</span><span class="kh-j">'+T("hozir qo'shiling","join now")+'</span>';
  else if(yz) txt='<span class="kh-ic">🏃</span><b>'+T("Yozuv marafoni hozir ketmoqda","The typing race is on now")+'</b>';
  else if(st==="wait") txt='<span class="kh-ic">⚡</span><b>'+T("Jonli test","Live quiz")+'</b><span class="kh-sep">·</span>'+khWhen(g.d,e.start)+
      '<span class="kh-sep">·</span><span class="kh-cd">'+T("boshlanishiga ","starts in ")+khLeft(e.start-now)+'</span>';
  else if(st==="lobby") txt='<span class="kh-ic">🔔</span><b>'+T("Jonli test boshlanmoqda!","The live quiz is starting!")+'</b><span class="kh-sep">·</span>'+
      '<span class="kh-cd">'+khLeft(e.start-now)+'</span><span class="kh-sep">·</span><span class="kh-j">'+T("hozir qo'shiling","join now")+'</span>';
  else txt='<span class="kh-ic">🎮</span><b>'+T("Jonli test hozir ketmoqda","The live quiz is on now")+'</b>';
  var cls="kh-ban kh-"+st;
  if(!b){
    b=el('<div id="khBan" role="button" tabindex="0"></div>');
    var pw=document.querySelector(".progress-wrap"), tb=document.querySelector(".topbar");
    if(pw&&pw.parentNode) pw.parentNode.insertBefore(b,pw.nextSibling);
    else if(tb&&tb.parentNode) tb.parentNode.insertBefore(b,tb.nextSibling);
    else document.body.insertBefore(b,document.body.firstChild);
    b.onclick=function(ev){
      if(ev.target&&ev.target.classList&&ev.target.classList.contains("kh-x")){
        try{ sessionStorage.setItem("terdu_khhide",b.dataset.key||""); }catch(x){}
        b.remove(); return;
      }
      khRules(b.dataset.st==="wait"?null:"go");
    };
  }
  b.className=cls; b.dataset.key=key; b.dataset.st=st;
  var html='<div class="kh-in">'+txt+'<span class="kh-more">'+(st==="wait"?T("Shartlar","Rules"):st==="lobby"?T("Qo'shilish","Join"):T("O'yinga o'tish","Open the game"))+' ›</span>'+
    '<button type="button" class="kh-x" title="'+T("Yopish","Close")+'">✕</button><i class="kh-br"></i></div>';
  if(b._h!==html){ b.innerHTML=html; b._h=html; }
}
function khRules(go){
  var old=document.getElementById("khRulesBox"); if(old) old.remove();
  var g=khNext(), c=KHB.cfg||{}, nq=(g&&+g.e.nq)||+c.nq||10, qsx=(g&&+g.e.qsec)||+c.qsec||15, tm=g?khWhen(g.d,g.e.start):(c.time||"20:00");
  if(khIsYz(g)){ khYzRules(g,go); return; }
  var box=el('<div class="rt-gate kh-gate" id="khRulesBox"><div class="rt-box kh-rbox">'+
    '<div class="kh-rhead"><div class="kh-shapes"><i class="s0"></i><i class="s1"></i><i class="s2"></i><i class="s3"></i></div>'+
      '<h2>⚡ '+T("Jonli test","Live quiz")+'</h2><p>'+(g?T("Keyingi o'yin: ","Next game: ")+'<b>'+esc(tm)+'</b>':T("Hozircha rejalashtirilmagan","Not scheduled yet"))+'</p></div>'+
    (g&&g.e.note?'<p class="kh-note">'+esc(g.e.note)+'</p>':'')+
    '<ul class="kh-rules">'+
      '<li>📅 '+T("Har kuni bir marta, belgilangan soatda o'tkaziladi — hamma uchun bir vaqtda boshlanadi.","Held once a day at a fixed time — it starts for everyone at the same moment.")+'</li>'+
      '<li>🚪 '+T("Qo'shilish o'yindan <b>10 daqiqa oldin</b> ochiladi. O'yin boshlangach qo'shilib bo'lmaydi.","Joining opens <b>10 minutes before</b> the start. You cannot join once it has begun.")+'</li>'+
      '<li>⏱ <b>'+nq+'</b> '+T("ta savol, har biriga <b>"+qsx+" soniya</b>. Har savolga faqat bitta javob.","questions, <b>"+qsx+" seconds</b> each. One answer per question.")+'</li>'+
      '<li>⚡ '+T("To'g'ri va tez javob — ko'proq ochko (500–1000). Ketma-ket to'g'ri javoblar qo'shimcha bonus beradi.","Correct and fast answers earn more (500–1000). Correct answers in a row add a bonus.")+'</li>'+
      '<li>👥 '+T("O'yin kamida <b>7 kishi</b> qo'shilsagina boshlanadi.","The game starts only if at least <b>7 players</b> join.")+'</li>'+
      '<li>🏆 '+T("Asosiy reytingga: <b>1-o'rin +5</b>, <b>2-o'rin +4</b>, <b>3-o'rin +3</b> ball. Ishtirokchilar 20 tadan ko'p bo'lsa: <b>4-o'rin +2</b>, <b>5-o'rin +1</b>.",
        "To the main rating: <b>1st +5</b>, <b>2nd +4</b>, <b>3rd +3</b> points. With more than 20 players: <b>4th +2</b>, <b>5th +1</b>.")+'</li>'+
      '<li>🔒 '+T("Savol hamma uchun bir paytda ochiladi, javob vaqti serverda qayd etiladi — qayta kirish yoki bir necha brauzer qo'shimcha ball bermaydi.",
        "Questions open for everyone at once and answer times are recorded on the server — re-entering or using several browsers gives no extra points.")+'</li>'+
    '</ul>'+
    '<div class="kh-rbtns"><a class="btn accent" href="arena.html#/live">⚡ '+(go?T("Hozir qo'shilish","Join now"):T("Arenaga o'tish","Open the arena"))+'</a>'+
    '<button type="button" class="btn" id="khRulesX">'+T("Yopish","Close")+'</button></div>'+
  '</div></div>');
  document.body.appendChild(box);
  box.onclick=function(e){ if(e.target===box) box.remove(); };
  document.getElementById("khRulesX").onclick=function(){ box.remove(); };
}

/* ---------- o'qituvchi: sozlama, savollar banki, jadval va natijalar ---------- */
var KHT={cfg:null,bank:null,idx:null,res:null,loaded:false,busy:false,msg:"",auto:false,list:false,edit:null,sp:null};
/* ---------- yagona savollar banki: umumiy va mavzu savollari bir joyda ----------
   Har savolning bo'limi (tp) bor. Avtomatik kunlik o'yin o'qituvchi yoqib qo'ygan bo'limlardan, o'qituvchi tuzgan o'yin esa
   qo'lda tanlangan savollardan tuziladi. Yangi savollar fayldan ham keladi: fayllar/savollar.dat
   (javoblar ochiq ko'rinmasligi uchun kodlangan) — o'qituvchi paneli ochilganda bankka bir marta qo'shiladi. */
var KH_TPS=[["","Umumiy","General"],["tad","Tadbirkorlik asoslari","Entrepreneurship basics"],["iqt","Iqtisod","Economics"]];
for(var _m=1;_m<=15;_m++) KH_TPS.push(["m"+_m,"M"+_m+"-mavzu","Topic "+_m]);
function khTpName(tp){ var r=KH_TPS.filter(function(x){ return x[0]===(tp||""); })[0]; return r?T(r[1],r[2]):String(tp).toUpperCase(); }
function khTpOpts(cur,all){ return (all?'<option value="*">'+T("Barcha bo'limlar","All sections")+'</option>':'')+
  KH_TPS.map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===cur?" selected":"")+'>'+T(x[1],x[2])+'</option>'; }).join(""); }
/* kodlangan fayl: base64 → har bayt (k*37+91)&255 bilan XOR → UTF-8 JSON */
function khFileDec(b64){
  try{ var b=atob(String(b64).trim()), u=new Uint8Array(b.length);
    for(var k=0;k<b.length;k++) u[k]=b.charCodeAt(k)^((k*37+91)&255);
    return JSON.parse(new TextDecoder().decode(u)); }catch(e){ return null; }
}
/* fayldagi o'zgarishlar (ver) bankka faqat bir marta qo'llanadi: bank/_sv da qo'llangan versiya saqlanadi */
function khFileSync(){
  window.fetch("fayllar/savollar.dat",{cache:"no-store"}).then(function(r){ return r.ok?r.text():null; }).catch(function(){ return null; }).then(function(txt){
    var j=txt&&khFileDec(txt), bank=KHT.bank||{}, sv=+((bank._sv||{}).v)||0;
    if(!j||!(+j.ver>sv)) return;
    var o={}, n=0, d=0;
    (j.add||[]).forEach(function(x){
      if(!x||!x.t||!Array.isArray(x.o)||x.o.length!==4) return;
      var id=khQid(x.t); if(bank[id]||o["bank/"+id]) return;
      o["bank/"+id]={t:x.t,o:x.o.slice(),c:+x.c||0,tp:String(x.tp||""),u:0}; n++;
    });
    (j.del||[]).forEach(function(t){ var id=khQid(t); if(bank[id]&&bank[id].t){ o["bank/"+id]=null; d++; } });
    o["bank/_sv"]={v:+j.ver};
    khKpatch(o).then(function(ok){
      if(!ok) return;
      for(var k in o){ var id=k.slice(5); if(o[k]===null) delete bank[id]; else bank[id]=o[k]; }
      KHT.bank=bank;
      if(n||d) toast(T("Savollar banki yangilandi: +","Question bank updated: +")+n+(d?" · −"+d:""));
      khTcRender(); if(n) khAuto();
    });
  });
}
/* matndan savollar: bo'sh qator bilan ajratiladi; 1-qator savol, keyingi 4 qator javob,
   to'g'ri javob oldiga yoki oxiriga * qo'yiladi (yoki "+" bilan boshlanadi) */
function khParse(txt){
  var out=[], bad=0;
  String(txt||"").replace(/\r/g,"").split(/\n\s*\n/).forEach(function(blk){
    var L=blk.split("\n").map(function(x){ return x.trim(); }).filter(Boolean);
    if(!L.length) return;
    var q=L[0].replace(/^\d+[.)]\s*/,""), ans=L.slice(1,5), c=-1;
    ans=ans.map(function(a,i){
      var on=/^[+*✅]/.test(a)||/\*\s*$/.test(a);
      if(on) c=i;
      return a.replace(/^[A-Da-d][).]\s+/,"").replace(/^[-+*✅•]\s*/,"").replace(/\s*\*\s*$/,"").trim();
    });
    if(q.length<5||ans.length!==4||c<0||ans.some(function(a){ return !a; })){ bad++; return; }
    out.push({t:q,o:[ans[c]].concat(ans.filter(function(_,i){ return i!==c; })),c:0});
  });
  return {qs:out,bad:bad};
}
function khBulkHtml(){
  return '<div class="rt-khform"><b>📝 '+T("Bir nechta savolni birdan qo'shish","Add several questions at once")+'</b>'+
    '<p class="rt-note" style="margin:0">'+T("Har savol: 1-qator — savol, keyingi 4 qator — javoblar. To'g'ri javob oxiriga <b>*</b> qo'ying. Savollar orasida bitta bo'sh qator.",
      "Each question: line 1 — the question, the next 4 lines — answers. Put <b>*</b> after the correct answer. One empty line between questions.")+'</p>'+
    '<textarea id="khBulkT" rows="9" placeholder="'+esc("Ruchka va daftar 11 000 so'm. Ruchka 10 000 so'm qimmat. Daftar necha so'm?\n500 *\n1 000\n1 500\n100\n\nKeyingi savol…")+'"></textarea>'+
    '<label>'+T("Bo'lim","Section")+'<select id="khBulkTp">'+khTpOpts("")+'</select></label>'+
    '<p class="rt-note" id="khBulkMsg" style="margin:0;font-weight:700"></p>'+
    '<div class="rt-khrow"><button type="button" class="btn accent" id="khBulkGo">➕ '+T("Bankka qo'shish","Add to the bank")+'</button>'+
    '<button type="button" class="btn" id="khBulkX">'+T("Yopish","Close")+'</button></div></div>';
}
function khBulkBind(){
  var q=function(id){ return document.getElementById(id); }; if(!q("khBulkGo")) return;
  var msg=function(){ var r=khParse(q("khBulkT").value); q("khBulkMsg").textContent=T("Tayyor: ","Ready: ")+r.qs.length+(r.bad?" · ⚠️ "+T("tushunilmadi: ","not understood: ")+r.bad:""); };
  q("khBulkT").oninput=msg;
  q("khBulkX").onclick=function(){ KHT.bulk=false; khTcRender(); };
  q("khBulkGo").onclick=function(){
    var r=khParse(q("khBulkT").value), tp=q("khBulkTp").value||"", o={}, n=0, skip=0;
    if(!r.qs.length){ toast(T("Savol topilmadi — namunadagidek yozing","No questions found — follow the example")); return; }
    r.qs.forEach(function(x){ var id=khQid(x.t); if((KHT.bank[id]&&KHT.bank[id].t)||o["bank/"+id]){ skip++; return; }
      o["bank/"+id]={t:x.t,o:x.o,c:0,tp:tp,u:0}; n++; });
    if(!n){ toast(T("Hammasi bankda bor","All of them are already in the bank")); return; }
    khKpatch(o).then(function(ok){
      if(!ok){ toast(T("Saqlanmadi — qoidalarni tekshiring","Not saved — check the rules")); return; }
      for(var k in o) KHT.bank[k.slice(5)]=o[k];
      KHT.bulk=false; toast(T("Qo'shildi: ","Added: ")+n+(skip?" · "+T("bor edi: ","already there: ")+skip:"")+(r.bad?" · ⚠️ "+r.bad:""));
      khTcRender(); khAuto();
    });
  };
}
var KH_NOTE="";
function khStartOf(d,tm){ var hm=String(tm||"20:00").split(":"); return Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10),+hm[0]||0,+hm[1]||0)-18000000; }
/* o'yin tuzish oynasi: standart — BUGUN. Sozlamadagi vaqt (lobbisi bilan) hali o'tmagan bo'lsa o'sha vaqt,
   aks holda 15 daqiqadan keyingi eng yaqin 5 daqiqalik vaqt */
function khSpDefault(){
  var now=Date.now(), c=KHT.cfg||{}, d=khDay(now), tm=String(c.time||"20:00").slice(0,5);
  if(khStartOf(d,tm)-(+c.lobby||10)*60000<=now+120000){
    var r=Math.ceil((now+15*60000+18000000)/300000)*300000-18000000; d=khDay(r); tm=khHM(r);
  }
  return {d:d,tm:tm,qs:+c.qsec||15,sel:{},order:[],note:KH_NOTE,f:"*",s:""};
}
function khSpCount(){ return KHT.sp.order.length; }
function khSpPool(){
  var s=KHT.sp, f=s.f, q=nrm(s.s||"");
  return khBankArr().filter(function(x){ return (f==="*"||(x.tp||"")===f)&&(!q||nrm(x.t).indexOf(q)>=0); })
    .sort(function(a,b){ return String(a.t).localeCompare(String(b.t)); });
}
/* hozirgi va yaqin kelgusidagi jonli test o'yinlari (avtomatik va o'qituvchi tuzgan) — har birini istalgan payt,
   hatto lobbi ochiq yoki o'yin ketayotganda ham to'xtatish mumkin */
function khGamesHtml(){
  var now=Date.now(), idx=KHT.idx||{};
  var all=Object.keys(idx).filter(function(d){ var e=idx[d]; return e&&!e.x&&e.type!=="yz"&&+e.end>now; }).sort(function(a,b){ return idx[a].start-idx[b].start; });
  var ks=all.filter(function(d){ var e=idx[d]; return e.sp||+e.start<now+2*86400000; }), rest=all.length-ks.length;
  if(!ks.length) return "";
  return '<div class="rt-khlist" style="max-height:none;margin:6px 0 10px">'+ks.map(function(d){
    var e=idx[d], st=now<+e.open?"⏳ "+T("kutilmoqda","waiting"):(now<+e.start?"🔔 "+T("lobbi ochiq","lobby open"):"🎮 "+T("hozir ketmoqda","on now"));
    return '<div class="rt-khq"><div><b>'+(e.sp?"🎯 "+T("Siz tuzgan o'yin","Your game"):"🤖 "+T("Avtomatik o'yin","Automatic game"))+' · '+dfmt(d)+' '+khHM(e.start)+'</b>'+
      '<span>'+st+' · '+(e.nq||0)+' '+T("ta savol","questions")+' · '+(e.qsec||15)+' '+T("soniyadan","s each")+'</span></div>'+
      '<button type="button" class="btn sm kh-spx" data-d="'+esc(d)+'">⛔ '+T("To'xtatish","Stop")+'</button></div>';
  }).join("")+(rest?'<p class="rt-note" style="margin:0">+ '+rest+' '+T("ta keyingi avtomatik o'yin (jadvalda)","more automatic games (scheduled)")+'</p>':'')+'</div>';
}
function khSpHtml(){
  var cur=khGamesHtml();
  if(!KHT.sp) return cur+'<div class="rt-khrow"><button type="button" class="btn sm" id="khSpOpen">🎯 '+T("O'yin tuzish — kunini, vaqtini va savollarini o'zim tanlayman (masalan, bugun)","Create a game — I choose the day, time and questions (e.g. today)")+'</button></div>';
  var s=KHT.sp, qsO=[15,20,25,30,45].map(function(v){ return '<option value="'+v+'"'+(+s.qs===v?" selected":"")+'>'+v+'</option>'; }).join("");
  var pool=khSpPool();
  return cur+'<div class="rt-khform rt-khsp"><b>🎯 '+T("O'yin tuzish — kun, vaqt va shu o'yinda beriladigan savollar","Create a game — day, time and the questions to play")+'</b>'+
    '<div class="rt-khrow"><label>'+T("Sana","Date")+' <input type="date" id="khSpD" value="'+esc(s.d)+'"></label>'+
    '<label>'+T("Vaqti","Time")+' <input type="time" id="khSpT" value="'+esc(s.tm)+'"></label>'+
    '<label>'+T("Har savolga","Per question")+' <select id="khSpQ">'+qsO+'</select> '+T("soniya","s")+'</label></div>'+
    '<label>'+T("Talabalarga eslatma (lobbi va qoidalarda ko'rinadi)","Note to students (shown in the lobby and rules)")+'<input id="khSpNote" maxlength="140" value="'+esc(s.note||"")+'"></label>'+
    '<div class="rt-khrow"><label>'+T("Bo'lim","Section")+' <select id="khSpF">'+khTpOpts(s.f,true)+'</select></label>'+
      '<label>🔎 <input id="khSpS" value="'+esc(s.s||"")+'" placeholder="'+T("qidirish","search")+'"></label>'+
      '<button type="button" class="btn sm" id="khSpAll">☑ '+T("Ko'rinayotganlarni belgilash","Tick the shown ones")+'</button>'+
      '<button type="button" class="btn sm" id="khSpRnd">🎲 '+T("Tasodifiy 15 ta","Random 15")+'</button></div>'+
    '<p class="rt-note" style="margin:0">'+T("Tanlangan: ","Selected: ")+'<b id="khSpN">'+khSpCount()+'</b> '+T("ta (tavsiya — 10–15). Faqat belgilangan savollar, belgilangan tartibda chiqadi; variantlar aralashtiriladi. Shu kunning avtomatik o'yini bo'lsa, uning o'rniga o'tadi. Lobbi vaqti o'tib ketgan bo'lsa, lobbi darhol ochiladi.",
      "(15 recommended). Questions go in the order ticked; options are shuffled. It replaces that day's regular game.")+'</p>'+
    '<div class="rt-khlist">'+(pool.length?pool.map(function(x){
      var on=!!s.sel[x.id];
      return '<label class="rt-khq" style="cursor:pointer"><input type="checkbox" class="kh-spc" data-id="'+esc(x.id)+'"'+(on?" checked":"")+'>'+
        '<div><b>'+esc(x.t)+'</b><span>✅ '+esc(x.o[+x.c||0])+' · '+esc(khTpName(x.tp))+' · '+T("ishlatilgan","used")+': '+(+x.u||0)+'</span></div></label>';
    }).join(""):'<p class="rt-note">'+T("Bu bo'limda savol yo'q.","No questions in this section.")+'</p>')+'</div>'+
    '<p class="rt-note" id="khSpMsg" style="font-weight:700"></p>'+
    '<div class="rt-khrow"><button type="button" class="btn accent" id="khSpGo">🎯 '+T("O'yinni tuzish","Create the game")+'</button>'+
    '<button type="button" class="btn sm" id="khSpNone">'+T("Belgilarni tozalash","Clear ticks")+'</button>'+
    '<button type="button" class="btn sm" id="khSpX">'+T("Yopish","Close")+'</button></div></div>';
}
function khSpTick(id,on){
  var s=KHT.sp, i=s.order.indexOf(id);
  s.sel[id]=on; if(on&&i<0) s.order.push(id); if(!on&&i>=0) s.order.splice(i,1);
}
function khSpBind(box){
  var q=function(id){ return document.getElementById(id); };
  var op=q("khSpOpen"); if(op) op.onclick=function(){ KHT.sp=khSpDefault(); khTcRender(); };
  [].forEach.call(box.querySelectorAll(".kh-spx"),function(b){ b.onclick=function(){ khSpCancel(b.dataset.d); }; });
  if(!KHT.sp||!q("khSpGo")) return;
  var s=KHT.sp;
  q("khSpD").onchange=function(){ s.d=this.value||s.d; };
  q("khSpT").onchange=function(){ s.tm=this.value||s.tm; };
  q("khSpQ").onchange=function(){ s.qs=+this.value||30; };
  q("khSpNote").oninput=function(){ s.note=this.value.slice(0,140); };
  q("khSpF").onchange=function(){ s.f=this.value; khTcRender(); };
  q("khSpS").onchange=function(){ s.s=this.value; khTcRender(); };
  q("khSpAll").onclick=function(){ khSpPool().forEach(function(x){ khSpTick(x.id,true); }); khTcRender(); };
  q("khSpRnd").onclick=function(){ var p=khSpPool().sort(function(a,b){ return (+a.u||0)-(+b.u||0)||Math.random()-0.5; });
    s.sel={}; s.order=[]; p.slice(0,15).forEach(function(x){ khSpTick(x.id,true); }); khTcRender(); };
  [].forEach.call(box.querySelectorAll(".kh-spc"),function(c){ c.onchange=function(){ khSpTick(c.dataset.id,c.checked); q("khSpN").textContent=khSpCount(); }; });
  q("khSpNone").onclick=function(){ s.sel={}; s.order=[]; khTcRender(); };
  q("khSpX").onclick=function(){ KHT.sp=null; khTcRender(); };
  q("khSpGo").onclick=khSpBuild;
}
function khSpMsg(t,bad){ var m=document.getElementById("khSpMsg"); if(m){ m.textContent=(bad?"⚠️ ":"")+t; m.style.color=bad?"var(--red)":"var(--muted)"; } toast(t); }
function khSpBuild(){
  var s=KHT.sp; if(!s) return;
  var bk=KHT.bank||{}, picks=s.order.map(function(id){ var x=bk[id]; return x&&x.t?{id:id,t:x.t,o:x.o.slice(),c:+x.c||0}:null; }).filter(Boolean);
  s.d=(document.getElementById("khSpD")||{}).value||s.d; s.tm=(document.getElementById("khSpT")||{}).value||s.tm;
  s.qs=+((document.getElementById("khSpQ")||{}).value)||s.qs;
  if(picks.length<4){ khSpMsg(T("Kamida 4 ta savol tanlang","Select at least 4 questions"),1); return; }
  if(!/^\d{4}-\d\d-\d\d$/.test(s.d||"")||!/^\d\d:\d\d/.test(s.tm||"")){ khSpMsg(T("Sana va vaqtni kiriting","Enter the date and time"),1); return; }
  s.tm=s.tm.slice(0,5);
  var cfg=KHT.cfg||{}, c={time:s.tm,qsec:+s.qs||30,min:+cfg.min||7,lobby:+cfg.lobby||10}, now=Date.now();
  var g=khMakeGame(s.d,c,picks), idx=KHT.idx||{}, old=idx[s.d], note=String(s.note||"").trim().slice(0,140);
  if(note) g.meta.note=note;
  if(g.meta.start<=now+60000){ khSpMsg(T("Bu vaqt o'tib ketgan yoki 1 daqiqadan kam qolgan — kechroq vaqt tanlang.","That time has passed or is less than a minute away — choose a later time."),1); return; }
  if(g.meta.open<=now+15000){ g.meta.open=now+15000; }      /* lobbi vaqti o'tib ketgan bo'lsa — darhol ochiladi */
  if(old&&+old.open<=now&&+old.end>now){ khSpMsg(T("Bu kungi o'yin allaqachon boshlangan yoki lobbisi ochiq.","That day's game has already started or its lobby is open."),1); return; }
  if(!confirm(T("O'yin: ","Game: ")+dfmt(s.d)+" "+s.tm+" · "+picks.length+" "+T("ta savol","questions")+" · "+c.qsec+" "+T("soniyadan. Tuzilsinmi?","s each. Create it?"))) return;
  var o={}, bank=KHT.bank||{};
  o["games/"+s.d]=g;
  o["idx/"+s.d]={start:g.meta.start,open:g.meta.open,end:g.meta.end,nq:g.meta.nq,qsec:c.qsec,sp:true,note:note||null,qs:picks.map(function(x){ return x.id; })};
  if(old&&!old.sp&&+old.open>now) (old.qs||[]).forEach(function(id){ var x=bank[id]; if(x){ x.u=Math.max(0,(+x.u||0)-1); o["bank/"+id+"/u"]=x.u; } });
  var rs0=(KHT.res||{})[s.d];
  if(rs0){ o["res/"+s.d+"~"+(+rs0.st||+rs0.at||now)]=rs0; o["res/"+s.d]=null; }   /* shu kunning oldingi o'yini natijasi saqlanib qoladi (arxivda) */
  picks.forEach(function(p){ var x=bank[p.id]; if(x){ x.u=(+x.u||0)+1; x.l=s.d; o["bank/"+p.id+"/u"]=x.u; o["bank/"+p.id+"/l"]=s.d; } });
  khSpMsg(T("Saqlanmoqda…","Saving…"));
  khKpatch(o).then(function(ok){
    if(!ok){ khSpMsg(T("Saqlanmadi — o'qituvchi Google hisobi bilan kirganingizni va Firebase qoidalarini tekshiring.","Not saved — check that you are signed in with the teacher's Google account and the Firebase rules."),1); return; }
    idx[s.d]=o["idx/"+s.d]; KHT.idx=idx; KHT.sp=null;
    var R=KHT.res||(KHT.res={}); for(var rk in o){ if(rk.indexOf("res/")===0){ if(o[rk]) R[rk.slice(4)]=o[rk]; else delete R[rk.slice(4)]; } }
    toast(T("O'yin tuzildi ✅ ","Game created ✅ ")+dfmt(s.d)+" "+c.time);
    khTcRender();
  });
}
function khSpCancel(d){
  var idx=KHT.idx||{}, e=idx[d], now=Date.now(); if(!e||e.x||e.type==="yz") return;
  var opened=now>=+e.open;
  var msg=now>=+e.start
    ? T("O'yin hozir ketmoqda. To'xtatilsinmi? O'yinchilar ekranida «O'yin to'xtatildi» chiqadi, hech kimga ball berilmaydi.","The game is on now. Stop it? Players will see «The game was stopped»; no points are given.")
    : opened ? T("Lobbi ochiq. O'yin to'xtatilsinmi? Qo'shilganlar ekranida «O'yin to'xtatildi» chiqadi.","The lobby is open. Stop the game? Those who joined will see «The game was stopped».")
    : T("Bu o'yin bekor qilinsinmi?","Cancel this game?");
  msg+="\n\n"+T("Shu kunga avtomatik o'yin qayta tuzilmaydi. Xohlasangiz, «🎯 O'yin tuzish» bilan yangisini tuzasiz.","No automatic game will be rescheduled for that day. You can create a new one with «🎯 Create a game».");
  if(!confirm(msg)) return;
  var o={}, bank=KHT.bank||{};
  o["games/"+d]=null;
  o["idx/"+d]={x:1,start:9e15,at:now};          /* "o'chirildi" belgisi: hamma ro'yxatlarda e'tiborsiz qoladi, avtomatik jadval bu kunni qayta to'ldirmaydi */
  if(!opened) (e.qs||[]).forEach(function(id){ var x=bank[id]; if(x&&x.t){ x.u=Math.max(0,(+x.u||0)-1); o["bank/"+id+"/u"]=x.u; } });   /* ko'rilmagan savollar qaytariladi */
  khKpatch(o).then(function(ok){
    if(!ok){ toast(T("Saqlanmadi — o'qituvchi Google hisobi bilan kirganingizni tekshiring","Not saved — check that you are signed in with the teacher's Google account")); return; }
    idx[d]=o["idx/"+d]; KHB.at=0;
    toast(opened?T("O'yin to'xtatildi ⛔","The game was stopped ⛔"):T("O'yin bekor qilindi","The game was cancelled"));
    khTcRender();
  });
}

/* ---------- ⌨️ Yozuv marafoni: o'qituvchi jonli poyga tuzadi ----------
   Kalit "sana-yHHMM" (masalan 2026-10-11-y1500) — shu kungi jonli testga xalaqit bermaydi.
   q/0 — matn (startdan 4 soniya oldin ochiladi), q/i va k/i (i=1..so'zlar soni) — har bir so'z uchun
   nazorat nuqtasi: talaba i-so'zni tugatgan payt a/i/<sid> ga server vaqti bilan bir marta yoziladi. */
var YZT=null;
function yzTexts(cb){ if(YZT){ cb(YZT); return; }
  window.fetch("fayllar/yozuv-matnlar.json").then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }).then(function(j){ YZT=j; cb(j); }); }
function yzDefault(){
  var t=Date.now()+15*60000, r=Math.ceil((t+18000000)/300000)*300000-18000000;     /* 15 daqiqadan keyin, 5 daqiqaga yaxlitlab */
  return {d:khDay(r),tm:khHM(r),mode:"fin",dur:120,lang:"uz",lvl:"orta",ti:"r",own:"",min:3,lobby:10,note:""};
}
function yzClean(x){ return String(x||"").replace(/[\u00a0\s]+/g," ").trim(); }
function yzMakeGame(start,o,text){
  var W=yzWords(text).length, cl=start+o.dur*1000+3000;
  var meta={type:"yz",start:start,open:o.open,end:cl+2000,mode:o.mode,dur:o.dur,nw:W,nc:text.length,lang:o.lang,lvl:o.lvl,min:o.min,pr:{a:[5,4,3]},nq:W,qsec:0};
  if(o.note) meta.note=o.note;
  var q={0:{at:start-4000,t:text}}, k={0:{cl:start-4000,c:0}};
  for(var i=1;i<=W;i++){ q[i]={at:start}; k[i]={cl:cl,c:0}; }
  return {meta:meta,q:q,k:k};
}
/* arenadagi Yozuv Marafoni: o'qituvchi ochmaguncha talabalar mashq qila olmaydi (/kahoot/cfg/yz) */
function khYzSwitchHtml(){
  var on=!!(KHT.cfg&&KHT.cfg.yz===true);
  return '<div class="rt-khrow"><b>⌨️ '+T("Yozuv Marafoni (arena)","Typing Marathon (arena)")+':</b> '+
    (on?'<span class="rt-badge" style="background:#16a34a;color:#fff">✅ '+T("ochiq","open")+'</span>':'<span class="rt-badge" style="background:#e11d48;color:#fff">🔒 '+T("yopiq","closed")+'</span>')+
    ' <button type="button" class="btn sm'+(on?'':' accent')+'" id="khYzSw">'+(on?'🔒 '+T("Yopish","Close"):'🔓 '+T("Talabalarga ochish","Open for students"))+'</button></div>'+
    '<p class="rt-note" style="margin:0">'+T("Yopiq paytda talabalar mashq qila olmaydi; siz tuzgan jonli poygaga esa qo'shila oladi.","While closed students cannot practise, but they can join a live race you set up.")+'</p>';
}
function khYzSwitch(){
  var on=!(KHT.cfg&&KHT.cfg.yz===true);
  if(!confirm(on?T("Yozuv Marafoni talabalarga ochilsinmi?","Open the Typing Marathon for students?"):T("Yozuv Marafoni yopilsinmi?","Close the Typing Marathon?"))) return;
  khKpatch({"cfg/yz":on}).then(function(ok){
    if(!ok){ toast(T("Saqlanmadi — Firebase qoidalarini tekshiring","Not saved — check the Firebase rules")); return; }
    KHT.cfg=KHT.cfg||{}; KHT.cfg.yz=on; toast(on?T("Ochildi ✅","Opened ✅"):T("Yopildi 🔒","Closed 🔒")); khTcRender();
  });
}
function khYzHtml(){
  var idx=KHT.idx||{}, now=Date.now();
  var cur=Object.keys(idx).filter(function(d){ return idx[d]&&idx[d].type==="yz"&&+idx[d].end>now; }).sort(function(a,b){ return idx[a].start-idx[b].start; }).map(function(d){
    var e=idx[d];
    return '<p class="rt-note">⌨️ <b>'+T("Poyga","Race")+':</b> '+esc(khWhen(d,e.start))+' · '+esc(yzInfo(e))+' · 👥 ≥'+(+e.min||3)+
      (+e.start>now+5000?' <button type="button" class="btn sm kh-yzx" data-d="'+esc(d)+'">✕ '+T("Bekor qilish","Cancel")+'</button>':' <span class="rt-badge">'+T("ketmoqda","running")+'</span>')+'</p>';
  }).join("");
  cur=khYzSwitchHtml()+cur;
  if(!KHT.yz) return cur+'<div class="rt-khrow"><button type="button" class="btn sm" id="khYzOpen">⌨️ '+T("Yozuv marafoni: jonli poyga tuzish","Typing race: set up a live race")+'</button></div>';
  var f=KHT.yz, J=KHT.yzJ, pool=(J&&J.t&&J.t[f.lang]&&J.t[f.lang][f.lvl])||[];
  function opt(v,t,c){ return '<option value="'+esc(v)+'"'+(String(v)===String(c)?" selected":"")+'>'+esc(t)+'</option>'; }
  var modes=[["fin","🏁 "+T("Marra — matnni birinchi tugatgan g'olib","Finish line — first to finish wins")],["60","⏱ "+T("1 daqiqa — kim ko'p so'z yozsa","1 minute — most words wins")],
    ["120","⏱ "+T("2 daqiqa — kim ko'p so'z yozsa","2 minutes — most words")],["180","⏱ "+T("3 daqiqa — kim ko'p so'z yozsa","3 minutes — most words")],["300","⏱ "+T("5 daqiqa — kim ko'p so'z yozsa","5 minutes — most words")]];
  return cur+'<div class="rt-khform rt-khyz"><b>⌨️ '+T("Yozuv marafoni — jonli poyga","Typing race — live")+'</b>'+
    '<div class="rt-khrow">'+
      '<label>'+T("Rejim","Mode")+' <select id="khYzM">'+modes.map(function(m){ return opt(m[0],m[1],f.mode==="fin"?"fin":f.dur); }).join("")+'</select></label>'+
      '<label>'+T("Til","Language")+' <select id="khYzL">'+Object.keys(YZ_LNG).map(function(k){ return opt(k,YZ_LNG[k],f.lang); }).join("")+'</select></label>'+
      '<label>'+T("Qiyinlik","Difficulty")+' <select id="khYzV">'+Object.keys(YZ_LVL).map(function(k){ return opt(k,YZ_LVL[k],f.lvl); }).join("")+'</select></label></div>'+
    '<label>'+T("Matn","Text")+' <select id="khYzT">'+opt("r","🎲 "+T("Tasodifiy matn (tavsiya etiladi)","Random text (recommended)"),f.ti)+
      pool.map(function(x,i){ return opt(i,(i+1)+". "+x.slice(0,72)+(x.length>72?"…":""),f.ti); }).join("")+opt("o","✍️ "+T("O'zim yozaman","My own text"),f.ti)+'</select></label>'+
    (f.ti==="o"?'<label>'+T("Poyga matni (20–3000 belgi)","Race text (20–3000 characters)")+'<textarea id="khYzOwn" rows="3" maxlength="3000">'+esc(f.own)+'</textarea></label>':'')+
    '<div class="rt-khrow">'+
      '<label>'+T("Sana","Date")+' <input type="date" id="khYzD" value="'+esc(f.d)+'"></label>'+
      '<label>'+T("Vaqti","Time")+' <input type="time" id="khYzTm" value="'+esc(f.tm)+'"></label>'+
      '<label>'+T("Lobbi","Lobby")+' <select id="khYzLb">'+[2,5,10,15].map(function(v){ return opt(v,v+" "+T("daqiqa oldin","min before"),f.lobby); }).join("")+'</select></label>'+
      '<label>'+T("Kamida","At least")+' <select id="khYzMin">'+[2,3,4,5,6,8,10].map(function(v){ return opt(v,v+" "+T("kishi","players"),f.min); }).join("")+'</select></label></div>'+
    '<label>'+T("Talabalarga eslatma (ixtiyoriy)","Note to students (optional)")+'<input id="khYzN" maxlength="140" value="'+esc(f.note||"")+'"></label>'+
    '<p class="rt-note" style="margin:0">'+T("Talabalar arenadagi «⌨️ Yozuv Marafoni» bo'limida, lobbi ochilganda qo'shiladi; taqdimotlarda 20 daqiqa oldin katta e'lon chiqadi. Natija: 1-o'rin +5, 2-o'rin +4, 3-o'rin +3 ball umumiy reytingga.",
      "Students join in the arena's Typing Marathon while the lobby is open; slides show a big notice 20 minutes before. 1st +5, 2nd +4, 3rd +3 rating points.")+'</p>'+
    '<p class="rt-note" id="khYzMsg" style="font-weight:700"></p>'+
    '<div class="rt-khrow"><button type="button" class="btn accent" id="khYzGo">⌨️ '+T("Poygani tuzish","Create the race")+'</button>'+
    '<button type="button" class="btn sm" id="khYzX">'+T("Yopish","Close")+'</button></div></div>';
}
function khYzBind(box){
  var q=function(id){ return document.getElementById(id); };
  var sw=q("khYzSw"); if(sw) sw.onclick=khYzSwitch;
  var op=q("khYzOpen"); if(op) op.onclick=function(){ op.disabled=true; yzTexts(function(j){ KHT.yzJ=j; KHT.yz=yzDefault(); khTcRender(); if(!j) khYzMsg(T("Matnlar fayli yuklanmadi — faqat o'z matningiz bilan tuzish mumkin.","The texts file did not load — only your own text can be used."),1); }); };
  [].forEach.call(box.querySelectorAll(".kh-yzx"),function(b){ b.onclick=function(){ khYzCancel(b.dataset.d); }; });
  if(!KHT.yz||!q("khYzGo")) return;
  var f=KHT.yz;
  function rd(){
    f.d=q("khYzD").value||f.d; f.tm=q("khYzTm").value||f.tm; var m=q("khYzM").value; f.mode=m==="fin"?"fin":"time"; if(m!=="fin") f.dur=+m;
    f.lang=q("khYzL").value; f.lvl=q("khYzV").value; f.ti=q("khYzT").value; f.lobby=+q("khYzLb").value||10; f.min=+q("khYzMin").value||3;
    f.note=q("khYzN").value.slice(0,140); var o=q("khYzOwn"); if(o) f.own=o.value;
  }
  q("khYzL").onchange=q("khYzV").onchange=function(){ rd(); f.ti="r"; khTcRender(); };
  q("khYzT").onchange=function(){ rd(); khTcRender(); };
  ["khYzD","khYzTm","khYzM","khYzLb","khYzMin","khYzN"].forEach(function(id){ q(id).onchange=rd; });
  var ow=q("khYzOwn"); if(ow) ow.oninput=rd;
  q("khYzX").onclick=function(){ KHT.yz=null; khTcRender(); };
  q("khYzGo").onclick=function(){ rd(); khYzBuild(); };
}
function khYzMsg(t,bad){ var m=document.getElementById("khYzMsg"); if(m){ m.textContent=(bad?"⚠️ ":"")+t; m.style.color=bad?"var(--red)":"var(--muted)"; } toast(t); }
function khYzBuild(){
  var f=KHT.yz, J=KHT.yzJ; if(!f) return;
  if(!/^\d{4}-\d\d-\d\d$/.test(f.d||"")||!/^\d\d:\d\d/.test(f.tm||"")){ khYzMsg(T("Sana va vaqtni kiriting","Enter the date and time"),1); return; }
  var tm=f.tm.slice(0,5), start=khStartOf(f.d,tm), now=Date.now();
  if(start<=now+60000){ khYzMsg(T("Bu vaqt o'tib ketgan yoki 1 daqiqadan kam qolgan — kechroq vaqt tanlang.","That time has passed or is less than a minute away — choose a later time."),1); return; }
  var key=f.d+"-y"+tm.replace(":",""), idx=KHT.idx||{};
  /* hali boshlanmagan eski poygalar yangisi bilan almashtiriladi (o'chiriladi); boshlangani tegilmaydi */
  if(idx[key]&&+idx[key].start<=now+5000&&+idx[key].end>now){ khYzMsg(T("Shu vaqtdagi poyga allaqachon boshlangan — boshqa vaqt tanlang.","The race at that time has already started — choose another time."),1); return; }
  var old=Object.keys(idx).filter(function(d){ var e=idx[d]; return e&&e.type==="yz"&&+e.start>now+5000; });
  var pool=(J&&J.t&&J.t[f.lang]&&J.t[f.lang][f.lvl])||[], text;
  if(f.ti==="o"){ text=yzClean(f.own); if(text.length<20){ khYzMsg(T("O'z matningiz kamida 20 belgi bo'lsin.","Your text must be at least 20 characters."),1); return; } }
  else if(f.ti!=="r"&&pool[+f.ti]) text=pool[+f.ti];
  else if(pool.length) text=pool[Math.floor(Math.random()*pool.length)];
  else { khYzMsg(T("Matnlar yuklanmadi — «O'zim yozaman» ni tanlang yoki sahifani yangilang.","Texts did not load — choose «My own text» or reload."),1); return; }
  var dur;
  if(f.mode==="time"){
    /* vaqtga rejimida hech kim matnni tugatib qo'ymasligi uchun bir nechta matn ulanadi */
    dur=+f.dur||120; var need=dur*14, rest=khShuf(pool.filter(function(x){ return x!==text; })), k=0;
    while(text.length<need&&(rest.length||pool.length)){ text+=" "+(rest.length?rest[k%rest.length]:pool[k%pool.length]); k++; }
  } else dur=Math.min(600,Math.max(60,Math.ceil(text.length/1.6/10)*10));     /* marra: sekin yozuvchi ham ulgurishi uchun eng ko'p vaqt */
  text=yzClean(text);
  var open=start-(+f.lobby||10)*60000; if(open<now+15000) open=now+15000;   /* lobbi vaqti o'tgan bo'lsa — darhol ochiladi */
  var g=yzMakeGame(start,{open:open,mode:f.mode,dur:dur,lang:f.lang,lvl:f.lvl,min:+f.min||3,note:yzClean(f.note).slice(0,140)},text);
  var oldTxt=old.length?"\n\n"+T("Oldin tuzilgan poyga o'chiriladi: ","The earlier race will be deleted: ")+old.map(function(d){ return dfmt(d); }).join(", ")+
    T(" (unga qo'shilganlar qaytadan qo'shiladi).",""):"";
  if(!confirm(T("Yozuv marafoni: ","Typing race: ")+dfmt(f.d)+" "+tm+" · "+yzInfo(g.meta)+" · "+g.meta.nw+" "+T("so'z. Tuzilsinmi?","words. Create it?")+oldTxt)) return;
  var o={};
  old.forEach(function(d){ o["games/"+d]=null; o["idx/"+d]=null; });
  o["games/"+key]=g;
  o["idx/"+key]={start:start,open:g.meta.open,end:g.meta.end,nq:g.meta.nw,type:"yz",sp:true,mode:g.meta.mode,dur:dur,lang:f.lang,lvl:f.lvl,min:g.meta.min,note:g.meta.note||null};
  khYzMsg(T("Saqlanmoqda…","Saving…"));
  khKpatch(o).then(function(ok){
    if(!ok){ khYzMsg(T("Saqlanmadi — o'qituvchi Google hisobi bilan kirganingizni va Firebase qoidalarini tekshiring.","Not saved — check that you are signed in with the teacher's Google account and the Firebase rules."),1); return; }
    old.forEach(function(d){ delete idx[d]; window.fetch(BASE+"/arena/yz/"+d+".json",{method:"DELETE"}).catch(function(){}); });
    idx[key]=o["idx/"+key]; KHT.idx=idx; KHT.yz=null;
    toast((old.length?T("Eski poyga o'chirildi, yangisi tuzildi ✅ ","Old race replaced ✅ "):T("Poyga tuzildi ✅ ","Race created ✅ "))+dfmt(f.d)+" "+tm);
    khTcRender(); KHB.at=0;
  });
}
function khYzCancel(d){
  var idx=KHT.idx||{}, e=idx[d]; if(!e||e.type!=="yz") return;
  if(+e.start<=Date.now()+5000){ toast(T("Poyga boshlanib qolgan","The race has already started")); return; }
  if(!confirm(T("Poyga bekor qilinsinmi?","Cancel the race?"))) return;
  var o={}; o["games/"+d]=null; o["idx/"+d]=null;
  khKpatch(o).then(function(ok){ if(!ok){ toast(T("Saqlanmadi","Not saved")); return; } delete idx[d]; toast(T("Bekor qilindi","Cancelled")); khTcRender(); KHB.at=0; });
}
/* taqdimotdagi lenta bosilganda: poyga qoidalari */
function khYzRules(g,go){
  var e=g.e, mn=+e.min||3;
  var box=el('<div class="rt-gate kh-gate" id="khRulesBox"><div class="rt-box kh-rbox">'+
    '<div class="kh-rhead"><div class="kh-shapes"><i class="s0"></i><i class="s1"></i><i class="s2"></i><i class="s3"></i></div>'+
      '<h2>⌨️ '+T("Yozuv marafoni","Typing race")+'</h2><p>'+T("Poyga: ","Race: ")+'<b>'+esc(khWhen(g.d,e.start))+'</b> · '+esc(yzInfo(e))+'</p></div>'+
    (e.note?'<p class="kh-note">'+esc(e.note)+'</p>':'')+
    '<ul class="kh-rules">'+
      '<li>🏃 '+T("Ekranda matn chiqadi — uni qancha tez va to'g'ri yozsangiz, yuguruvchingiz shuncha tez yuguradi.","A text appears — the faster and more accurately you type it, the faster your runner goes.")+'</li>'+
      (e.mode==="time"?'<li>⏱ '+T("<b>"+Math.round((+e.dur||60)/60)+" daqiqa</b> ichida kim ko'p so'z yozsa — o'sha g'olib.","Whoever types the most words in <b>"+Math.round((+e.dur||60)/60)+" min</b> wins.")+'</li>'
        :'<li>🏁 '+T("Matnni <b>birinchi bo'lib oxirigacha</b> to'g'ri yozgan g'olib bo'ladi.","Whoever <b>finishes the text first</b> wins.")+'</li>')+
      '<li>❌ '+T("Xato harf qizil bo'ladi — tuzatmaguncha keyingi so'zga o'tib bo'lmaydi.","A wrong letter turns red — fix it before moving on.")+'</li>'+
      '<li>🚪 '+T("Qo'shilish start oldidan (lobbi) ochiladi; poyga boshlangach qo'shilib bo'lmaydi.","Joining opens before the start; no joining after it.")+'</li>'+
      '<li>👥 '+T("Kamida <b>"+mn+" kishi</b> qatnashsa, natija reytingga o'tadi.","Counts for the rating with at least <b>"+mn+" players</b>.")+'</li>'+
      '<li>🏆 '+T("Asosiy reytingga: <b>1-o'rin +5</b>, <b>2-o'rin +4</b>, <b>3-o'rin +3</b> ball.","To the main rating: <b>1st +5</b>, <b>2nd +4</b>, <b>3rd +3</b> points.")+'</li>'+
      '<li>🔒 '+T("Har bir so'z server vaqti bilan qayd etiladi; matnni nusxalab qo'yish ishlamaydi.","Every word is timed by the server; pasting does not work.")+'</li>'+
    '</ul>'+
    '<div class="kh-rbtns"><a class="btn accent" href="arena.html#/yozuv">⌨️ '+(go?T("Hozir qo'shilish","Join now"):T("Poygaga o'tish","Open the race"))+'</a>'+
    '<button type="button" class="btn" id="khRulesX">'+T("Yopish","Close")+'</button></div>'+
  '</div></div>');
  document.body.appendChild(box);
  box.onclick=function(ev){ if(ev.target===box) box.remove(); };
  document.getElementById("khRulesX").onclick=function(){ box.remove(); };
}

function khKpatch(obj){
  return fetch(BASE+"/kahoot.json",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(obj)})
    .then(function(r){ return r.ok; }).catch(function(){ return false; });
}
function khTcLoad(force){
  if(!cloudOn||!BASE||!isTc) return;
  if(KHT.loaded&&!force){ khTcRender(); return; }
  var cfgGet=fetch(BASE+"/kahoot/cfg.json").then(function(r){ return (r.status===401||r.status===403)?"deny":(r.ok?r.json():null); }).catch(function(){ return null; });
  Promise.all([cfgGet,jget(BASE+"/kahoot/bank.json"),jget(BASE+"/kahoot/idx.json"),jget(BASE+"/kahoot/res.json")]).then(function(v){
    KHT.deny=(v[0]==="deny"); if(KHT.deny) v[0]=null;
    KHT.cfg=v[0]||{on:false,time:"20:00",nq:10,qsec:15,min:7,lobby:10}; KHT.bank=v[1]||{}; KHT.idx=v[2]||{}; KHT.res=v[3]||{};
    KHT.loaded=true; khTcRender();
    if(!KHT.auto&&!KHT.deny){ KHT.auto=true; khAuto(); khFileSync(); }
  });
}
function khBankArr(){ var b=KHT.bank||{}; return Object.keys(b).map(function(id){ var x=b[id]; x.id=id; return x; }).filter(function(x){ return x&&x.t&&x.o; }); }
function khQid(t){ return "q"+hash32(nrm(t)+"|"+String(t).length,2166136261); }
function khShuf(a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function khMakeGame(d,cfg,qs){
  var hm=String(cfg.time||"20:00").split(":"), Y=+d.slice(0,4), Mo=+d.slice(5,7)-1, D=+d.slice(8,10);
  var start=Date.UTC(Y,Mo,D,+hm[0]||0,+hm[1]||0)-18000000;
  var qsec=+cfg.qsec||15, intro=10000, step=qsec*1000+7000, lobby=(+cfg.lobby||10)*60000;
  var meta={start:start,open:start-lobby,intro:intro,step:step,qsec:qsec,nq:qs.length,min:+cfg.min||7,
            end:start+intro+qs.length*step,pr:{big:20,a:[5,4,3],b:[5,4,3,2,1]}};
  var q={}, k={};
  qs.forEach(function(x,i){
    var at=start+intro+i*step, ord=khShuf([0,1,2,3]);
    q[i]={at:at,t:x.t,o:ord.map(function(j){ return String((x.o||[])[j]||""); })};
    k[i]={cl:at+qsec*1000,c:ord.indexOf(+x.c||0)};
  });
  return {meta:meta,q:q,k:k};
}
/* keyingi 14 kunlik o'yinlarni tayyorlash (har kuni bittadan) va tugagan o'yinlarni yakunlash */
function khAuto(done){
  done=done||function(){};
  if(KHT.busy){ done(); return; }
  KHT.busy=true;
  var now=Date.now(), idx=KHT.idx||{}, res=KHT.res||{};
  var fin=Object.keys(idx).filter(function(d){ var e=idx[d]; return e&&!e.x&&+e.end<now-5000&&!khResOk(e,res[d]); });
  (function nextFin(i){
    if(i<fin.length){
      var d=fin[i];
      jget(BASE+"/kahoot/games/"+d+".json").then(function(g){
        if(!g||!g.meta||+g.meta.start!==+idx[d].start){ nextFin(i+1); return; }
        var r=gScore(g), top=r.rows.slice(0,5).map(function(x){ return {sid:x.sid,n:x.n,g:x.g,s:x.s}; });
        var o={};
        if(res[d]) o["res/"+d+"~"+(+res[d].st||+res[d].at||Date.now())]=res[d];      /* shu kundagi avvalgi o'yin natijasi — arxivga */
        o["res/"+d]={n:r.n,valid:r.valid,prizes:r.prizes,top:top,r:khRows(r),st:+g.meta.start,ty:g.meta.type||null,at:Date.now()};
        khKpatch(o).then(function(ok){ if(ok){ for(var k in o) res[k.slice(4)]=o[k]; } nextFin(i+1); });
      });
      return;
    }
    var c=KHT.cfg||{};
    if(!c.on){ KHT.busy=false; khTcRender(); done(); return; }
    var tpx=c.tpx||{}, pool=khBankArr().filter(function(x){ return !tpx[x.tp||"_"]; }); pool.forEach(function(x){ x._r=Math.random(); });
    var nq=Math.min(+c.nq||10,pool.length);
    if(nq<4){ KHT.busy=false; KHT.msg=T("Jadval tuzilmadi: kunlik o'yin bo'limlarida kamida 4 ta savol bo'lishi kerak.","No schedule: the daily-game sections need at least 4 questions."); khTcRender(); done(); return; }
    var days=[], hm=String(c.time||"20:00").split(":");
    for(var k=0;k<15&&days.length<14;k++){
      var d=khDay(now+k*86400000);
      if(idx[d]) continue;
      var Y=+d.slice(0,4), Mo=+d.slice(5,7)-1, D=+d.slice(8,10);
      var st=Date.UTC(Y,Mo,D,+hm[0]||0,+hm[1]||0)-18000000;
      if(st-(+c.lobby||10)*60000<=now+60000) continue;        /* bugungi vaqt o'tib ketgan */
      days.push(d);
    }
    if(!days.length){ KHT.busy=false; khTcRender(); done(); return; }
    var patch={};
    days.forEach(function(d){
      pool.sort(function(a,b){ return (+a.u||0)-(+b.u||0) || String(a.l||"").localeCompare(String(b.l||"")) || (a._r-b._r); });
      var pick=pool.slice(0,nq);
      pick.forEach(function(x){ x.u=(+x.u||0)+1; x.l=d; patch["bank/"+x.id+"/u"]=x.u; patch["bank/"+x.id+"/l"]=d; });
      var g=khMakeGame(d,c,pick);
      patch["games/"+d]=g; patch["idx/"+d]={start:g.meta.start,open:g.meta.open,end:g.meta.end,nq:g.meta.nq,qsec:g.meta.qsec,qs:pick.map(function(x){ return x.id; })};
      idx[d]=patch["idx/"+d];
    });
    khKpatch(patch).then(function(ok){
      KHT.busy=false;
      KHT.msg=ok?"":T("Jadvalni saqlab bo'lmadi — Firebase qoidalarini yangilang.","Could not save the schedule — update the Firebase rules.");
      if(!ok) days.forEach(function(d){ delete idx[d]; });
      khTcRender(); done();
    });
  })(0);
}
/* hali ochilmagan o'yinlarni o'chirib, yangi sozlama bilan qayta tuzish */
function khRebuild(){
  var now=Date.now(), idx=KHT.idx||{}, o={}, n=0, bank=KHT.bank||{};
  Object.keys(idx).forEach(function(d){
    if(!(idx[d]&&+idx[d].open>now+60000)||idx[d].sp) return;
    o["games/"+d]=null; o["idx/"+d]=null; n++;
    (idx[d].qs||[]).forEach(function(id){ var x=bank[id]; if(x){ x.u=Math.max(0,(+x.u||0)-1); o["bank/"+id+"/u"]=x.u; } });   /* o'ynalmagan savollar qaytariladi */
  });
  var go=function(){ Object.keys(o).forEach(function(p){ if(p.indexOf("idx/")===0) delete idx[p.slice(4)]; }); khAuto(function(){ toast(T("Jadval yangilandi","Schedule updated")); }); };
  if(!n){ go(); return; }
  khKpatch(o).then(function(ok){ if(ok) go(); else toast(T("Saqlanmadi","Not saved")); });
}
function khRulesNow(){
  var em=TC_USER&&TC_USER.email, s=rulesSecureTxt();
  return em?s.split("SIZNING_GMAIL@gmail.com").join(em):s;
}
function khDenyHtml(){
  if(!KHT.deny) return "";
  return '<div class="rt-khwarn">⚠️ <b>'+T("Firebase qoidalarida jonli test bo'limi yo'q — o'yin ishlamaydi.","The Firebase rules have no live-quiz section — the game will not work.")+'</b> '+
    T("Quyidagi yangi qoidalarni Firebase → Realtime Database → Rules ga to'liq qo'yib, Publish bosing, keyin sahifani yangilang.",
      "Paste the new rules below into Firebase → Realtime Database → Rules, press Publish, then reload this page.")+
    '<details><summary>📋 '+T("Yangi qoidalar","New rules")+'</summary><code>'+esc(khRulesNow())+'</code></details></div>';
}
function khTcHtml(){
  if(!KHT.loaded) return '<div class="rt-sec rt-kh"><h4>⚡ '+T("Jonli test (Kahoot)","Live quiz (Kahoot)")+'</h4><p class="rt-note">'+T("Yuklanmoqda…","Loading…")+'</p></div>';
  var c=KHT.cfg||{}, bank=khBankArr(), idx=KHT.idx||{}, res=KHT.res||{}, now=Date.now();
  var fut=Object.keys(idx).filter(function(d){ return +idx[d].end>now; }).sort();
  var nqOpts=""; for(var i=5;i<=20;i++) nqOpts+='<option value="'+i+'"'+((+c.nq||10)===i?" selected":"")+'>'+i+'</option>';
  var hist=Object.keys(res).filter(function(k){ return res[k]; }).sort(function(a,b){ var x=res[a],y=res[b]; return (+y.st||+y.at||0)-(+x.st||+x.at||0); }).slice(0,8).map(function(k){
    var r=res[k]||{}, d=k.split("~")[0], top=(r.top||[]).slice(0,3).map(function(x,i){ return ["🥇","🥈","🥉"][i]+" "+esc(x.n); }).join(" · ");
    return '<tr><td>'+(r.ty==="yz"?"⌨️ ":"")+dfmt(d)+(r.st?" "+khHM(r.st):"")+'</td><td>'+(r.n||0)+'</td><td>'+(r.valid?top||"—":'<span class="rt-note">'+T("o'tmadi: kam ishtirokchi","not held: too few players")+'</span>')+'</td></tr>';
  }).join("");
  return '<div class="rt-sec rt-kh"><h4>⚡ '+T("Jonli test","Live quiz")+' <span class="rt-badge">'+(c.on?T("yoqilgan","on"):T("o'chiq","off"))+'</span></h4>'+khDenyHtml()+khSpHtml()+
    '<div class="rt-khrow">'+
      '<label class="rt-khchk"><input type="checkbox" id="khOn"'+(c.on?" checked":"")+'> '+T("Avtomatik: har kuni o'zi tuzilsin","Automatic: schedule every day")+'</label>'+
      '<label>'+T("Vaqti","Time")+' <input type="time" id="khTime" value="'+esc(c.time||"20:00")+'"></label>'+
      '<label>'+T("Savollar","Questions")+' <select id="khNq">'+nqOpts+'</select></label>'+
      '<label>'+T("Har savolga","Per question")+' <select id="khQs">'+[15,20,25,30,45].map(function(v){ return '<option value="'+v+'"'+((+c.qsec||15)===v?" selected":"")+'>'+v+'</option>'; }).join("")+'</select> '+T("soniya","s")+'</label>'+
      '<button type="button" class="btn accent" id="khSave">💾 '+T("Saqlash","Save")+'</button></div>'+
    '<p class="rt-note">'+T("Lobbi 10 daqiqa oldin ochiladi · har savolga "+(+c.qsec||15)+" soniya · kamida 7 ishtirokchi · sovrin 5-4-3 ball (20 kishidan ko'p bo'lsa 5-4-3-2-1) — asosiy reytingga qo'shiladi.",
      "The lobby opens 10 minutes early · "+(+c.qsec||15)+" seconds per question · at least 7 players · prizes 5-4-3 points (5-4-3-2-1 with more than 20) — added to the main rating.")+'</p>'+
    (KHT.msg?'<p class="rt-note" style="color:var(--red)">⚠️ '+esc(KHT.msg)+'</p>':'')+
    '<p class="rt-note">📅 '+(fut.length?T("Jadval tayyor: ","Scheduled: ")+fut.length+" "+T("ta o'yin","games")+" ("+dfmt(fut[0])+" "+khHM(idx[fut[0]].start)+" — "+dfmt(fut[fut.length-1])+")":T("Rejalashtirilgan o'yin yo'q.","No games scheduled."))+
      ' <button type="button" class="btn sm" id="khReb">🔄 '+T("Jadvalni qayta tuzish","Rebuild the schedule")+'</button></p>'+
    khTpxHtml(bank)+
    khYzHtml()+
    '<div class="rt-khrow"><b>📚 '+T("Savollar banki","Question bank")+': '+bank.length+'</b>'+
      '<label class="btn sm" style="cursor:pointer">📥 '+T("Fayldan yuklash","Import a file")+'<input type="file" id="khFile" accept=".json,application/json" style="display:none"></label>'+
      '<button type="button" class="btn sm" id="khExp">📤 '+T("Yuklab olish","Export")+'</button>'+
      '<button type="button" class="btn sm" id="khAdd">➕ '+T("Savol qo'shish","Add a question")+'</button>'+
      '<button type="button" class="btn sm" id="khBulk">📝 '+T("Ko'p savol qo'shish","Add many")+'</button>'+
      '<button type="button" class="btn sm" id="khLst">📋 '+(KHT.list?T("Ro'yxatni yopish","Hide the list"):T("Ro'yxat","List"))+'</button></div>'+
    (KHT.bulk?khBulkHtml():'')+
    '<div id="khForm"></div>'+
    (KHT.list?khListHtml(bank):'')+
    (hist?'<h4 style="margin-top:12px">🏁 '+T("So'nggi o'yinlar","Recent games")+'</h4><div class="tw"><table class="rt-table"><thead><tr><th>'+T("Sana","Date")+'</th><th>👥</th><th>'+T("G'oliblar","Winners")+'</th></tr></thead><tbody>'+hist+'</tbody></table></div>':'')+
  '</div>';
}
function khListHtml(bank){
  var f=KHT.lf||"*", q=nrm(KHT.ls||""), sel=KHT.lsel||(KHT.lsel={});
  var cnt={}; bank.forEach(function(x){ var k=x.tp||""; cnt[k]=(cnt[k]||0)+1; });
  var list=bank.filter(function(x){ return (f==="*"||(x.tp||"")===f)&&(!q||nrm(x.t).indexOf(q)>=0); });
  list.sort(function(a,b){ return String(a.tp||"").localeCompare(String(b.tp||""))||String(a.t).localeCompare(String(b.t)); });
  var ns=Object.keys(sel).filter(function(k){ return sel[k]&&KHT.bank[k]; }).length;
  return '<div class="rt-khrow" style="margin-top:8px"><label>'+T("Bo'lim","Section")+' <select id="khLf"><option value="*">'+T("Barchasi","All")+' ('+bank.length+')</option>'+
      KH_TPS.filter(function(x){ return cnt[x[0]]; }).map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===f?" selected":"")+'>'+T(x[1],x[2])+' ('+cnt[x[0]]+')</option>'; }).join("")+'</select></label>'+
      '<label>🔎 <input id="khLs" value="'+esc(KHT.ls||"")+'" placeholder="'+T("qidirish","search")+'"></label>'+
      '<button type="button" class="btn sm" id="khLall">☑ '+T("Ko'rinayotganlarni belgilash","Tick the shown ones")+'</button>'+
      '<button type="button" class="btn sm warn" id="khLdel"'+(ns?'':' disabled')+'>🗑 '+T("Belgilanganlarni o'chirish","Delete ticked")+' ('+ns+')</button></div>'+
    (list.length?'<div class="rt-khlist">'+list.map(function(x){
      return '<div class="rt-khq"><input type="checkbox" class="kh-lsel" data-id="'+esc(x.id)+'"'+(sel[x.id]?" checked":"")+' style="width:18px;height:18px;flex:none">'+
        '<div><b>'+esc(x.t)+'</b><span>✅ '+esc((x.o||[])[+x.c||0])+' · '+esc(khTpName(x.tp))+' · '+
        T("ishlatilgan","used")+': '+(+x.u||0)+'</span></div>'+
        '<button type="button" class="btn sm kh-ed" data-id="'+esc(x.id)+'">✏️</button>'+
        '<button type="button" class="btn sm kh-del" data-id="'+esc(x.id)+'">🗑</button></div>';
    }).join("")+'</div>':'<p class="rt-note">'+T("Savol topilmadi.","No questions found.")+'</p>');
}
/* kunlik o'yinga qaysi bo'limlar kirishi (belgisi olinganlari kirmaydi) */
function khTpxHtml(bank){
  var x=(KHT.cfg||{}).tpx||{}, cnt={}; bank.forEach(function(q){ var k=q.tp||"_"; cnt[k]=(cnt[k]||0)+1; });
  var tps=KH_TPS.filter(function(t){ return cnt[t[0]||"_"]; });
  if(!tps.length) return "";
  return '<div class="rt-khrow" style="font-size:13px"><b>🗂 '+T("Kunlik o'yinga kiradigan bo'limlar:","Sections used in the daily game:")+'</b>'+
    tps.map(function(t){ var k=t[0]||"_"; return '<label class="rt-khchk"><input type="checkbox" class="kh-tpx" data-k="'+k+'"'+(x[k]?"":" checked")+'> '+T(t[1],t[2])+' ('+cnt[k]+')</label>'; }).join("")+
    '<span class="rt-note">'+T("— o'zgartirgach «💾 Saqlash» ni bosing","— press «💾 Save» after changing")+'</span></div>';
}
function khTpxRead(){
  var o={}, any=false; [].forEach.call(document.querySelectorAll(".kh-tpx"),function(c){ if(!c.checked){ o[c.dataset.k]=true; any=true; } });
  if(!document.querySelector(".kh-tpx")) return (KHT.cfg||{}).tpx||null;
  return any?o:null;
}
function khFormShow(x){
  var box=document.getElementById("khForm"); if(!box) return;
  x=x||{t:"",o:["","","",""],c:0,tp:""};
  var o=[0,1,2,3].map(function(i){ return (x.o||[])[i]||""; });
  var ci=+x.c||0, ordered=[o[ci]].concat(o.filter(function(_,i){ return i!==ci; }));
  var tps=khTpOpts(x.tp||"");
  box.innerHTML='<div class="rt-khform"><label>'+T("Savol","Question")+'<textarea id="khQt" rows="2" maxlength="160">'+esc(x.t)+'</textarea></label>'+
    ordered.map(function(v,i){ return '<label>'+(i?T("Noto'g'ri javob","Wrong answer")+" "+i:"✅ "+T("To'g'ri javob","Correct answer"))+
      '<input class="kh-o" data-i="'+i+'" maxlength="75" value="'+esc(v)+'"><small class="kh-len" data-i="'+i+'"></small></label>'; }).join("")+
    '<label>'+T("Bo'lim","Section")+'<select id="khTp">'+tps+'</select></label>'+
    '<p class="rt-note" style="margin:0">'+T("Javoblar uzunligi bir-biriga yaqin va hammasi mantiqan ishonarli bo'lsin. O'yinda variantlar tartibi aralashtiriladi.",
      "Keep the answers about the same length and all of them plausible. The order is shuffled in the game.")+'</p>'+
    '<div class="rt-khrow"><button type="button" class="btn accent" id="khQsave">💾 '+T("Saqlash","Save")+'</button>'+
    '<button type="button" class="btn" id="khQx">'+T("Bekor qilish","Cancel")+'</button></div></div>';
  function lens(){
    var L=[].map.call(box.querySelectorAll(".kh-o"),function(n){ return n.value.trim().length; }), mx=Math.max.apply(null,L), mn=Math.min.apply(null,L);
    [].forEach.call(box.querySelectorAll(".kh-len"),function(s,i){ s.textContent=L[i]+" "+T("belgi","chars"); s.style.color=(mx&&mn/mx<0.7)?"var(--red)":"var(--muted)"; });
  }
  [].forEach.call(box.querySelectorAll(".kh-o"),function(n){ n.oninput=lens; }); lens();
  document.getElementById("khQx").onclick=function(){ KHT.edit=null; box.innerHTML=""; };
  document.getElementById("khQsave").onclick=function(){
    var t=document.getElementById("khQt").value.trim(), os=[].map.call(box.querySelectorAll(".kh-o"),function(n){ return n.value.trim(); });
    if(t.length<8||os.some(function(v){ return !v; })){ toast(T("Savol va 4 ta javobni to'ldiring","Fill in the question and 4 answers")); return; }
    var id=KHT.edit||khQid(t), o={};
    o["bank/"+id]={t:t,o:os,c:0,tp:document.getElementById("khTp").value||"",u:(KHT.bank[id]&&+KHT.bank[id].u)||0};
    khKpatch(o).then(function(ok){
      if(!ok){ toast(T("Saqlanmadi","Not saved")); return; }
      KHT.bank[id]=o["bank/"+id]; KHT.edit=null; box.innerHTML=""; toast(T("Saqlandi ✅","Saved ✅")); khTcRender();
    });
  };
}
function khImport(file){
  var rd=new FileReader();
  rd.onload=function(){
    var j=null; try{ j=JSON.parse(rd.result); }catch(e){}
    var arr=j&&(Array.isArray(j)?j:j.questions);
    if(!arr||!arr.length){ toast(T("Fayl noto'g'ri","Invalid file")); return; }
    var o={}, n=0, skip=0;
    arr.forEach(function(x){
      var t=x&&String(x.t||x.q||"").trim(), os=x&&(x.o||x.a);
      if(!t||!Array.isArray(os)||os.length!==4||os.some(function(v){ return !String(v||"").trim(); })){ skip++; return; }
      var c=+x.c||0; if(c<0||c>3){ skip++; return; }
      var id=khQid(t); if(KHT.bank[id]||o["bank/"+id]){ skip++; return; }
      o["bank/"+id]={t:t,o:os.map(function(v){ return String(v).trim(); }),c:c,tp:String(x.tp||""),u:0}; n++;
    });
    if(!n){ toast(T("Yangi savol topilmadi","No new questions")+(skip?" ("+skip+")":"")); return; }
    khKpatch(o).then(function(ok){
      if(!ok){ toast(T("Saqlanmadi — qoidalarni tekshiring","Not saved — check the rules")); return; }
      for(var k in o) KHT.bank[k.slice(5)]=o[k];
      toast(T("Qo'shildi: ","Added: ")+n+(skip?" · "+T("o'tkazib yuborildi: ","skipped: ")+skip:""));
      KHT.msg=""; khTcRender(); khAuto();
    });
  };
  rd.readAsText(file);
}
function khTcRender(){
  var box=document.getElementById("khTc"); if(!box) return;
  box.innerHTML=khTcHtml();
  if(!KHT.loaded) return;
  var q=function(id){ return document.getElementById(id); };
  q("khSave").onclick=function(){
    var c=KHT.cfg||{}, nc={on:q("khOn").checked,time:q("khTime").value||"20:00",nq:+q("khNq").value||10,qsec:+q("khQs").value||15,min:7,lobby:10,yz:c.yz===true,tpx:khTpxRead()};
    var changed=(nc.time!==c.time||nc.nq!==+c.nq||nc.qsec!==(+c.qsec||15)||nc.on!==!!c.on||JSON.stringify(nc.tpx||{})!==JSON.stringify(c.tpx||{}));
    fetch(BASE+"/kahoot/cfg.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(nc)})
      .then(function(r){
        if(!r.ok){ toast(T("Saqlanmadi — Firebase qoidalarini yangilang","Not saved — update the Firebase rules")); return; }
        KHT.cfg=nc; toast(T("Saqlandi ✅","Saved ✅"));
        if(changed) khRebuild(); else khTcRender();
      }).catch(function(){ toast(T("Tarmoq xatosi","Network error")); });
  };
  q("khReb").onclick=khRebuild;
  khSpBind(box); khYzBind(box);
  q("khFile").onchange=function(){ if(this.files&&this.files[0]) khImport(this.files[0]); this.value=""; };
  q("khExp").onclick=function(){
    var arr=khBankArr().map(function(x){ return {t:x.t,o:x.o,c:+x.c||0,tp:x.tp||""}; });
    dl("jonli-test-savollar-"+today()+".json",JSON.stringify({v:1,questions:arr},null,1));
  };
  q("khAdd").onclick=function(){ KHT.edit=null; khFormShow(); };
  q("khBulk").onclick=function(){ KHT.bulk=!KHT.bulk; khTcRender(); var t=q("khBulkT"); if(t) t.focus(); };
  khBulkBind();
  if(q("khLf")){
    q("khLf").onchange=function(){ KHT.lf=this.value; khTcRender(); };
    q("khLs").onchange=function(){ KHT.ls=this.value; khTcRender(); };
    [].forEach.call(box.querySelectorAll(".kh-lsel"),function(c){ c.onchange=function(){ KHT.lsel[c.dataset.id]=c.checked; khTcRender(); }; });
    q("khLall").onclick=function(){ [].forEach.call(box.querySelectorAll(".kh-lsel"),function(c){ KHT.lsel[c.dataset.id]=true; }); khTcRender(); };
    q("khLdel").onclick=function(){
      var ids=Object.keys(KHT.lsel).filter(function(k){ return KHT.lsel[k]&&KHT.bank[k]; });
      if(!ids.length||!confirm(ids.length+" "+T("ta savol o'chirilsinmi?","questions — delete them?"))) return;
      var o={}; ids.forEach(function(id){ o["bank/"+id]=null; });
      khKpatch(o).then(function(ok){ if(!ok){ toast(T("Saqlanmadi","Not saved")); return; }
        ids.forEach(function(id){ delete KHT.bank[id]; }); KHT.lsel={}; toast(T("O'chirildi: ","Deleted: ")+ids.length); khTcRender(); });
    };
  }
  q("khLst").onclick=function(){ KHT.list=!KHT.list; khTcRender(); };
  [].forEach.call(box.querySelectorAll(".kh-ed"),function(b){ b.onclick=function(){ KHT.edit=b.dataset.id; khFormShow(KHT.bank[b.dataset.id]); var f=q("khForm"); if(f) f.scrollIntoView({behavior:"smooth",block:"center"}); }; });
  [].forEach.call(box.querySelectorAll(".kh-del"),function(b){ b.onclick=function(){
    if(!confirm(T("Savol o'chirilsinmi?","Delete the question?"))) return;
    var o={}; o["bank/"+b.dataset.id]=null;
    khKpatch(o).then(function(ok){ if(ok){ delete KHT.bank[b.dataset.id]; khTcRender(); } else toast(T("Saqlanmadi","Not saved")); });
  }; });
}

load();
var booted=false;
/* mavzuning PDF fayli bo'lsa, yuqoridagi «PDF» tugmasi chop etish o'rniga faylni yuklab beradi */
function pdfBtn(){
  var me=(CFG.topics||[]).filter(function(t){ return t.id===CFG.topic; })[0], b=document.getElementById("btnPrint");
  if(!me||!me.pdf||!b) return;
  b.textContent="📥 PDF"; b.title=T("PDF versiyasini yuklab olish","Download the PDF version")+(me.pdfSize?" · "+me.pdfSize:"");
  b.onclick=function(e){ if(e) e.preventDefault(); var a=document.createElement("a"); a.href=me.pdf; a.setAttribute("download",""); document.body.appendChild(a); a.click(); a.remove(); };
}
function boot(){
  if(booted) return;
  if(maintOn()){ MAINT_HELD=true; maintApply(); return; }     /* 🛠 texnik ishlar: o'qituvchidan boshqaga hech narsa ishga tushmaydi (ball, vaqt, chat); ochilganda shu yerdan davom etadi */
  booted=true;
  khBanner(); pdfBtn(); tbBgLoad();
  var w=null; try{ w=sessionStorage.getItem("terdu_wiped"); sessionStorage.removeItem("terdu_wiped"); }catch(e){}
  if(w) toast(w==="reset"
    ? T("Ro'yxat o'qituvchi tomonidan yangilandi — qaytadan ro'yxatdan o'ting.","The list was reset by the teacher — please register again.")
    : T("Hisobingiz ro'yxatdan o'chirilgan — qaytadan ro'yxatdan o'ting.","Your account was removed — please register again."));
  if(!S){ guestStart(); return; }              /* hisobsiz kirgan — taqdimotni faqat o'qiydi */
  if(!cloudOn){ gate(); return; }
  /* hisob bazadan o'chirilgan bo'lsa, mahalliy nusxa ham tozalanadi */
  if(RESET && !independent(S) && (S.at||0) < RESET){ DEAD=true; cloudDrop(S.id); wipeLocal("reset"); return; }
  claimOwn(S.id,S.pk,function(){        /* bu brauzer shu yozuvning egasi ekanini tasdiqlaymiz (yangi qoidalarda kerak) */
    cloudHas(S.id,function(has){
      if(has===false){ DEAD=true; cloudDrop(S.id); wipeLocal("gone"); return; }
      gate();
    });
  });
}
/* ---------- 🛠 texnik ishlar: config.json «maintenance.on» — o'qituvchidan boshqa hamma (talaba ham, mehmon ham) shu ekranni ko'radi ---------- */
var MAINT_HELD=false, MAINT_R=null, MAINT_IV=null;
/* holat: bazadagi meta/maint = {on:true|false} (o'qituvchi tugmasi) — bor bo'lsa shu; yo'q bo'lsa config.json «maintenance.on» */
function maintEff(){ if(MAINT_R!==null) return MAINT_R; var m=CFG.maintenance; return !!(m&&m.on); }
function maintOn(){ return maintEff()&&!tcHere(); }
function maintLoad(cb){
  if(!cloudOn||!BASE){ if(cb) cb(); return; }
  fetch(BASE+"/meta/maint.json").then(function(r){ return r.ok?r.json():undefined; }).catch(function(){ return undefined; }).then(function(v){
    if(v!==undefined) MAINT_R=(v&&typeof v.on==="boolean")?v.on:null;
    if(cb) cb();
  });
}
/* o'qituvchi: saytni yopish / ochish */
function maintSet(on){
  if(!cloudOn||!BASE){ toast(T("Baza ulanmagan","No database connected")); return; }
  if(on&&!confirm(T("Saytni talabalar va mehmonlar uchun yopasizmi? Ular «Texnik ishlar ketyapti» ekranini ko'radi.","Close the site for students and guests? They will see «Technical work in progress»."))) return;
  fetch(BASE+"/meta/maint.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({on:!!on,at:Date.now()})})
    .then(function(r){ if(!r.ok) throw 0; return r.json(); })
    .then(function(){ MAINT_R=!!on; maintApply(); toast(on?"🔒 "+T("Sayt yopildi","The site is closed"):"🟢 "+T("Sayt ochildi","The site is open")); })
    .catch(function(){ toast(T("Saqlanmadi — Google bilan qayta kiring va Firebase qoidalari e'lon qilinganini tekshiring","Not saved — sign in with Google again and check the Firebase rules")); });
}
/* o'qituvchi topbarida: «🔒 Yopiq — ochish» / «🛠 Saytni yopish» */
function maintChip(){
  var old=document.getElementById("rtMaintBtn"), c=document.getElementById("rtChip");
  if(!tcHere()||!c||!cloudOn||!c.parentNode){ if(old) old.remove(); return; }
  var on=maintEff(), b=old||el('<button type="button" class="rt-chip rt-maintchip" id="rtMaintBtn"></button>');
  b.classList.toggle("on",on);
  b.title=on?T("Sayt talabalar va mehmonlar uchun yopiq — bosing, ochiladi","The site is closed for students and guests — click to open"):T("Bosing — sayt talabalar va mehmonlar uchun yopiladi (texnik ishlar)","Click to close the site for students and guests (maintenance)");
  b.innerHTML=on?'🔒 <b>'+T("Yopiq — ochish","Closed — open")+'</b>':'🛠 <b>'+T("Saytni yopish","Close the site")+'</b>';
  b.onclick=function(){ maintSet(!maintEff()); };
  if(!old) c.parentNode.insertBefore(b,c.nextSibling);
}
function maintApply(){
  if(!document.body) return;
  var on=maintOn(), g=document.getElementById("rtMaint");
  document.documentElement.classList.remove("rt-maint-pre");
  document.body.classList.toggle("rt-maint",on);
  maintChip();
  if(!MAINT_IV) MAINT_IV=setInterval(function(){ if(!document.hidden&&cloudOn&&BASE) maintLoad(maintApply); },CFG.maintPoll||60000);   /* sahifa ochiq turganda ham o'qituvchi o'zgartirsa — o'zi yangilanadi */
  if(!on){ if(g) g.remove(); if(MAINT_HELD){ MAINT_HELD=false; boot(); } return; }
  splash(false);
  if(!g){ g=el('<div class="rt-gate rt-maint" id="rtMaint"></div>'); document.body.appendChild(g); }
  var m=CFG.maintenance||{}, key=T("u","e")+(m.uz||"")+(m.en||"");
  if(g.dataset.k===key) return;
  g.dataset.k=key;
  g.innerHTML='<div class="rt-box rt-maint-box"><div class="rt-maint-ic">🛠</div><h2>'+T("Texnik ishlar ketyapti","Technical work in progress")+'</h2>'+
    '<p>'+esc(T(m.uz||"Taqdimotlar vaqtincha yopilgan. Ish tugagach sayt yana ochiladi — iltimos, keyinroq qayta kiring.",
      m.en||"The presentations are temporarily closed. The site will reopen when the work is done — please come back later."))+'</p>'+
    '<div class="rt-maint-btns"><button type="button" class="btn accent" id="rtMaintRe">🔄 '+T("Qayta tekshirish","Check again")+'</button>'+
    (CFG.teacherTg?'<a class="btn" href="'+esc(CFG.teacherTg)+'" target="_blank" rel="noopener">🙋 '+T("O'qituvchiga yozish","Message the teacher")+'</a>':'')+
    '<button type="button" class="btn" id="rtMaintLg">🌐 '+T("ENG","UZ")+'</button></div>'+
    (fbOn()?'<details class="rt-maint-tc" id="rtMaintD"><summary>🔑 '+T("O'qituvchi","Teacher")+'</summary><div id="rtMaintTc"></div></details>':'')+'</div>';
  document.getElementById("rtMaintRe").onclick=function(){ location.reload(); };
  document.getElementById("rtMaintLg").onclick=function(){ var lb=document.getElementById("btnLang"); if(lb) lb.click(); setTimeout(maintApply,80); };
  var d=document.getElementById("rtMaintD");
  if(d) d.addEventListener("toggle",function(){ if(d.open) renderTcGoogle(document.getElementById("rtMaintTc")); });
}
/* yuklanish ekrani: sahifa tayyor bo'lguncha (va kerakli mavzuga o'tilayotganda) bitta bir xil ekran */
function splash(on,msg){
  var d=document.getElementById("rtSplash");
  if(on){
    if(!d){ d=el('<div class="rt-gate rt-splash" id="rtSplash"><div class="rt-spl"><span class="rt-spl-logo"></span><b>TerDU</b>'+
      '<i class="rt-spl-bar"><u></u></i><p id="rtSplashT"></p></div></div>'); document.body.appendChild(d); }
    document.getElementById("rtSplashT").textContent=msg||T("Yuklanmoqda…","Loading…");
  }
  else if(d) d.remove();
}
var BOOTED_ONCE=false;
function bootOnce(){ if(BOOTED_ONCE) return; BOOTED_ONCE=true; splash(false); boot(); }
function connect(){
  splash(true);                                  /* holat (yopiq/ochiq) bazadan aniqlanguncha bitta yuklanish ekrani — oynalar almashib ketmasin */
  setTimeout(bootOnce,9000);
  cloudInit(function(ok){
    if(!ok){ maintApply(); bootOnce(); return; }     /* baza yo'q — config.json dagi holat */
    authDesignLoad(function(){ maintLoad(function(){ maintApply(); resetAt(function(rt){ RESET=rt||0; bootOnce(); }); }); });
  });
}
/* bu hafta ball beradigan (o'qituvchi ochgan, muddati tugamagan) mavzular — eng so'nggisi birinchi */
function scoreTopics(){ return (CFG.topics||[]).filter(function(x){ return S&&accState(x,S)==="score"; }).reverse(); }
tcRestore();
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",connect); else connect();

/* sahifa uchun: talabaning o'z yozuvidagi kichik ma'lumotni o'qish (val berilmasa) yoki yozish —
   masalan, krossvord urinishlari students/<id>/xw/<mavzu> da akkauntga bog'lanib saqlanadi. cb(qiymat, muvaffaqiyat) */
function myKv(sub,val,cb){
  cb=cb||function(){};
  if(!cloudOn||!BASE||!S||!approved()){ cb(null,false); return; }
  var u=BASE+"/students/"+S.id+"/"+sub+".json";
  (val===undefined?fetch(u):fetch(u,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(val)}))
    .then(function(r){ if(!r.ok) throw 0; return r.json(); }).then(function(v){ cb(v,true); },function(){ cb(null,false); });
}
return {auth:function(mode){ authOpen("",mode||"log"); }, award:award, slideSeen:slideSeen, open:openOv, student:function(){return S;}, points:function(){return P;}, kv:myKv,
        ok:approved, university:function(){ return !!S&&!independent(S)&&approved(); }, teacher:function(){return isTc;}, cloud:function(){return {on:cloudOn,base:BASE};},
        t:T, esc:esc, toast:toast, save:save, qUsed:qUsed, qBump:qBump, qGrant:qGrant,
        fetch:fetch};                         /* bazaga kalit (token) bilan so'rov — chat shu orqali yozadi */
})();
}catch(e){ if(window.console) console.error("rt-engine:",e); }
try{
/* ================== MUSIQA PLEYERI ================== */
(function(){
var CFG=window.RT_CFG||{}, TR=CFG.tracks||[];
if(!TR.length) return;
function L(uz,en){ var l=document.documentElement.getAttribute("lang")||"uz"; return (l==="en"&&en)?en:uz; }
function mk(h){ var d=document.createElement("div"); d.innerHTML=h.trim(); return d.firstChild; }
function esc(x){ return String(x==null?"":x).replace(/[<>&"]/g,function(c){return {"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;"}[c];}); }
function tfmt(s){ if(!isFinite(s)||s<0) s=0; var m=Math.floor(s/60), r=Math.floor(s%60); return m+":"+(r<10?"0":"")+r; }
function get(k,d){ try{var v=localStorage.getItem(k); return v===null?d:v;}catch(e){return d;} }
function set(k,v){ try{localStorage.setItem(k,v);}catch(e){} }

var au=new Audio(), cur=parseInt(get("terdu_mz_i","0"),10)||0, loop=get("terdu_mz_loop","1")==="1";
if(cur>=TR.length) cur=0;
au.volume=parseFloat(get("terdu_mz_vol","0.7"));
au.preload="none";

var tab=mk('<button id="mzTab" title="'+L("Qo\'shiqlar","Music")+'">🎵</button>');
var panel=mk('<div id="mzPanel">'+
  '<h3>🎵 <span>'+L("Qo\'shiqlar","Music")+'</span><button class="x" id="mzX">✕</button></h3>'+
  '<ul class="mz-list" id="mzList"></ul>'+
  '<div class="mz-now"><b id="mzTitle"></b><span id="mzArtist"></span>'+
    '<div class="mz-bar" id="mzBar"><i id="mzFill"></i></div>'+
    '<div class="mz-time"><span id="mzCur">0:00</span><span id="mzDur">0:00</span></div>'+
    '<div class="mz-ctrl">'+
      '<button class="mz-btn" id="mzPrev" title="'+L("Oldingi","Previous")+'">⏮</button>'+
      '<button class="mz-btn play" id="mzPlay" title="'+L("Ijro / To\'xtatish","Play / Pause")+'">▶</button>'+
      '<button class="mz-btn" id="mzNext" title="'+L("Keyingi","Next")+'">⏭</button>'+
      '<button class="mz-btn" id="mzLoop" title="'+L("Takrorlash","Repeat")+'">🔁</button>'+
    '</div>'+
    '<div class="mz-vol">🔊<input type="range" id="mzVol" min="0" max="1" step="0.05"></div>'+
  '</div>'+
  '<p class="mz-note" id="mzNote">'+L("Musiqa slaydlar bilan birga ishlaydi va mavzu almashtirilganda to\'xtaydi.",
      "The music plays alongside the slides and stops when you switch topics.")+'</p>'+
'</div>');
document.body.appendChild(tab); document.body.appendChild(panel);

function renderList(){
  var ul=document.getElementById("mzList"); ul.innerHTML="";
  TR.forEach(function(t,i){
    var li=mk('<li'+(i===cur?' class="on"':'')+'><i>'+(i===cur&&!au.paused?"▶":"♪")+'</i><b>'+esc(t.title||t.file)+'</b>'+
              (t.artist?'<span>'+esc(t.artist)+'</span>':'')+'</li>');
    li.onclick=function(){ pick(i,true); };
    ul.appendChild(li);
  });
}
function meta(){
  var t=TR[cur]||{};
  document.getElementById("mzTitle").textContent=t.title||t.file||"";
  document.getElementById("mzArtist").textContent=t.artist||L("Fon musiqasi","Background music");
}
function pick(i,play){
  cur=(i+TR.length)%TR.length; set("terdu_mz_i",cur);
  au.src=TR[cur].file; meta(); renderList();
  if(play) au.play().catch(function(){});
}
function sync(){
  document.getElementById("mzPlay").textContent=au.paused?"▶":"⏸";
  tab.classList.toggle("on",!au.paused);
  renderList();
}
au.addEventListener("timeupdate",function(){
  var d=au.duration||0;
  document.getElementById("mzFill").style.width=(d?au.currentTime/d*100:0)+"%";
  document.getElementById("mzCur").textContent=tfmt(au.currentTime);
  document.getElementById("mzDur").textContent=tfmt(d);
});
au.addEventListener("ended",function(){ if(TR.length>1) pick(cur+1,true); else if(loop){ au.currentTime=0; au.play().catch(function(){}); } else sync(); });
au.addEventListener("play",sync); au.addEventListener("pause",sync);
au.loop=loop&&TR.length===1;

document.getElementById("mzPlay").onclick=function(){
  if(!au.src) pick(cur,false);
  if(au.paused) au.play().catch(function(){}); else au.pause();
};
document.getElementById("mzPrev").onclick=function(){ pick(cur-1,!au.paused); };
document.getElementById("mzNext").onclick=function(){ pick(cur+1,!au.paused); };
document.getElementById("mzLoop").onclick=function(){
  loop=!loop; set("terdu_mz_loop",loop?"1":"0");
  au.loop=loop&&TR.length===1;
  document.getElementById("mzLoop").classList.toggle("on",loop);
};
document.getElementById("mzBar").onclick=function(e){
  var r=this.getBoundingClientRect(), d=au.duration||0;
  if(d) au.currentTime=Math.max(0,Math.min(d,(e.clientX-r.left)/r.width*d));
};
var vol=document.getElementById("mzVol");
vol.value=au.volume;
vol.oninput=function(){ au.volume=parseFloat(this.value); set("terdu_mz_vol",this.value); };
tab.onclick=function(){ panel.classList.toggle("show"); };
document.getElementById("mzX").onclick=function(){ panel.classList.remove("show"); };
document.getElementById("mzLoop").classList.toggle("on",loop);

var lb=document.getElementById("btnLang");
if(lb) lb.addEventListener("click",function(){ setTimeout(function(){
  panel.querySelector("h3 span").textContent=L("Qo'shiqlar","Music");
  document.getElementById("mzNote").textContent=L("Musiqa slaydlar bilan birga ishlaydi va mavzu almashtirilganda to'xtaydi.",
    "The music plays alongside the slides and stops when you switch topics.");
  tab.title=L("Qo'shiqlar","Music"); meta();
},40); });

pick(cur,false); sync();
})();
}catch(e){ if(window.console) console.error("rt-engine:",e); }
try{
/* ================== TerDU CHAT ================== */
var CH=(function(){
"use strict";
/* 💬 Guruh chati olib tashlangan: modul ishga tushmaydi (oyna chiqmaydi, bazaga so'rov ketmaydi). Talaba
   administratorga platformadagi Kurs → «Adminga xabar» orqali yozadi. */
return {open:function(){}, refresh:function(){}, sync:function(){}};
var CFG=window.RT_CFG||{};
var shown=false, msgs=[], keys=[], last=0, seen=0, timer=null, busy=false;
var MED={}, pend={}, att=null, canMedia=false, DAY=24*3600*1000, WEEK=7*DAY;
function T(uz,en){ var l=(document.documentElement.getAttribute("lang")||"uz"); return (l==="en"&&en)?en:uz; }
function esc(x){ return String(x==null?"":x).replace(/[<>&"]/g,function(c){return {"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;"}[c];}); }
function el(h){ var d=document.createElement("div"); d.innerHTML=h.trim(); return d.firstChild; }
function base(){ var c=window.RT&&RT.cloud?RT.cloud():null; return (c&&c.on)?c.base:null; }
/* bazaga so'rov reyting tizimi orqali — talaba/o'qituvchining kaliti (token) qo'shiladi; Firebase qoidalari
   xabarni kim yozayotganini shu bilan tekshiradi (birov nomidan yozish yoki o'chirish mumkin emas) */
function fetch(u,o){ return (window.RT&&RT.fetch)?RT.fetch(u,o):window.fetch(u,o); }
function me(){ return window.RT&&RT.student?RT.student():null; }
function isTc(){ return !!(window.RT&&RT.teacher&&RT.teacher()); }
function $(id){ return document.getElementById(id); }

/* ---------- kalitlar (vaqt kalit ichida — haftalik tozalash uchun) ---------- */
function nkey(p){ var t=String(Date.now()); while(t.length<14) t="0"+t; return p+t+"_"+Math.random().toString(36).slice(2,6); }
var PC="-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
function keyTime(k){
  var m=/^[cmv](\d{14})_/.exec(k); if(m) return parseInt(m[1],10);
  if(k.charAt(0)==="-"){ var t=0; for(var i=0;i<8;i++){ var c=PC.indexOf(k.charAt(i)); if(c<0) return 0; t=t*64+c; } return t; }
  return 0;
}

/* ---------- qoidalar nazorati ---------- */
var BAD=("jalab,kot,qoti,qotoq,skay,onangni,onasini,otangni,padar,haromi,harom zoda,ahmoq,jinni,tentak,eshak,"+
 "blya,blyat,blyad,suka,sukin,pizda,pizdec,huy,xuy,huyn,nahuy,ebal,ebat,eban,zaeb,pidor,pidr,mudak,gandon,dolbo,"+
 "fuck,fck,shit,bitch,asshole,bastard,dick,cunt,whore,slut,nigger,retard").split(",");
function norm(s){
  return s.toLowerCase()
    .replace(/[ʻʼ'`’‘]/g,"")
    .replace(/[4@]/g,"a").replace(/[0]/g,"o").replace(/[1!|]/g,"i").replace(/[3]/g,"e").replace(/[5$]/g,"s")
    .replace(/(.)\1{2,}/g,"$1")
    .replace(/[^a-zЀ-ӿ ]+/g," ")
    .replace(/ +/g," ").trim();
}
function badWord(s){
  var n=norm(s);
  /* "s u k a" kabi yozuvlar birlashtiriladi, lekin oddiy so'zlar birlashtirilmaydi */
  var n2=(" "+n+" ").replace(/ (?:[a-zЀ-ӿ] ){2,}[a-zЀ-ӿ] /g,function(m){ return " "+m.replace(/ /g,"")+" "; }).trim();
  var ws=(n+" "+n2).split(" ").filter(Boolean);
  for(var i=0;i<BAD.length;i++){
    var b=BAD[i].trim(); if(!b) continue;
    if(b.indexOf(" ")>=0){ if(n.indexOf(b)>=0||n2.indexOf(b)>=0) return true; continue; }
    for(var j=0;j<ws.length;j++){
      var w=ws[j];
      if(b.length<=4 ? w===b : w.indexOf(b)>=0) return true;   /* qisqa ildiz faqat alohida so'z bo'lsa */
    }
  }
  return false;
}
function hasImage(s){
  return /data:image/i.test(s) || /https?:\/\/\S+\.(jpg|jpeg|png|gif|webp|bmp|svg|mp4|webm)/i.test(s) || /<\s*img/i.test(s);
}
function linkify(t){
  return esc(t).replace(/(https?:\/\/[^\s<]+)/g,function(u){
    return '<a class="ch-lk" href="'+u+'" target="_blank" rel="noopener noreferrer">'+(u.length>46?u.slice(0,46)+"…":u)+'</a>';
  });
}
function ytId(s){
  var m=/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/.exec(s);
  return m?m[1]:"";
}

/* ---------- bulut ---------- */
function pull(cb){
  var b=base(); if(!b){ cb&&cb(false); return; }
  fetch(b+'/chat.json?orderBy="$key"&limitToLast=80').then(function(r){ return r.ok?r.json():null; })
  .then(function(v){
    var a=[],k=[];
    if(v){ Object.keys(v).sort().forEach(function(key){ if(v[key]&&(v[key].t||v[key].mk||v[key].yt)){ a.push(v[key]); k.push(key); } }); }
    msgs=a; keys=k; cb&&cb(true);
  }).catch(function(){ cb&&cb(false); });
}
function why(status,txt){          /* Firebase xatosini tushunarli qilib beradi */
  txt=String(txt||"");
  if(status===401||status===403||/permission|denied/i.test(txt))
    return T("Firebase qoidalarida ruxsat yo'q. O'qituvchi: Realtime Database → Rules ga media va meta bo'limlarini qo'shsin.",
             "The Firebase rules deny access. Teacher: add the media and meta sections in Realtime Database → Rules.");
  if(status===413||/too large|exceed/i.test(txt))
    return T("Fayl baza uchun juda katta. Kichikroq video tanlang.","The file is too large for the database. Choose a smaller video.");
  if(!status) return T("Internet uzildi — qayta urining.","The connection dropped — please try again.");
  return T("Yuborilmadi","Not sent")+" ("+status+")";
}
function putMsg(rec,cb){
  var b=base(); if(!b){ cb(false,T("Baza ulanmagan","No database")); return; }
  fetch(b+"/chat/"+nkey("c")+".json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(rec)})
    .then(function(r){
      if(r.ok){ cb(true); return; }
      return r.text().then(function(t){ cb(false,why(r.status,t)); });
    }).catch(function(){ cb(false,why(0,"")); });
}
function putMedia(type,data,cb){
  var b=base(); if(!b){ cb(null,T("Baza ulanmagan","No database")); return; }
  var k=nkey(type==="video"?"v":"m"), S=me();   /* v... = video (1 kun), m... = rasm (1 hafta) */
  fetch(b+"/media/"+k+".json",{method:"PUT",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({t:type,d:data,at:{".sv":"timestamp"},by:S?S.id:""})})
    .then(function(r){
      if(r.ok){ cb(k); return; }
      return r.text().then(function(t){ cb(null,why(r.status,t)); });
    }).catch(function(){ cb(null,why(0,"")); });
}
function getMedia(k){
  var b=base(); if(!b||pend[k]) return;
  pend[k]=1;
  fetch(b+"/media/"+k+".json").then(function(r){ return r.ok?r.json():null; })
  .then(function(v){ MED[k]=(v&&v.d)?v.d:null; delete pend[k]; draw(); })
  .catch(function(){ MED[k]=null; delete pend[k]; draw(); });
}
function del(key,mk){
  var b=base(); if(!b) return;
  if(mk) fetch(b+"/media/"+mk+".json",{method:"DELETE"}).catch(function(){});
  fetch(b+"/chat/"+key+".json",{method:"DELETE"}).then(function(){ pull(draw); }).catch(function(){});
}
function mediaRight(cb){
  var b=base(), S=me();
  if(isTc()){ cb(true); return; }
  if(!b||!S){ cb(false); return; }
  fetch(b+"/students/"+S.id+"/media.json").then(function(r){ return r.ok?r.json():null; })
    .then(function(v){ cb(v===true||v==="ok"); }).catch(function(){ cb(false); });
}

/* ---------- haftalik tozalash ---------- */
function purge(now){
  var b=base(); if(!b) return;
  var week=now-WEEK, day=now-DAY;
  /* media: video 1 kundan, rasm 1 haftadan keyin */
  fetch(b+"/media.json?shallow=true").then(function(r){ return r.ok?r.json():null; })
  .then(function(v){
    if(!v) return;
    Object.keys(v).forEach(function(k){
      var t=keyTime(k), lim=(k.charAt(0)==="v")?day:week;
      if(t&&t<lim) fetch(b+"/media/"+k+".json",{method:"DELETE"}).catch(function(){});
    });
  }).catch(function(){});
  /* xabarlar: 1 haftadan eskisi butunlay, video esa 1 kundan keyin xabardan ajratiladi */
  fetch(b+"/chat.json").then(function(r){ return r.ok?r.json():null; })
  .then(function(v){
    if(!v) return;
    Object.keys(v).forEach(function(k){
      var m=v[k]||{}, t=keyTime(k)||m.at||0; if(!t) return;
      if(t<week){ fetch(b+"/chat/"+k+".json",{method:"DELETE"}).catch(function(){}); return; }
      if(m.mt==="video"&&t<day){
        if(m.mk) fetch(b+"/media/"+m.mk+".json",{method:"DELETE"}).catch(function(){});
        if(m.t||m.yt) fetch(b+"/chat/"+k+".json",{method:"PATCH",headers:{"Content-Type":"application/json"},
              body:JSON.stringify({mk:null,mt:null,vx:1})}).catch(function(){});
        else fetch(b+"/chat/"+k+".json",{method:"DELETE"}).catch(function(){});
      }
    });
  }).catch(function(){});
}
function sweep(){
  var b=base(); if(!b) return;
  fetch(b+"/meta/cleanAt.json").then(function(r){ return r.ok?r.json():null; })
  .then(function(v){
    var now=Date.now();
    if(v&&now-v<1800000) return;                     /* yarim soatda bir marta yetadi */
    fetch(b+"/meta/cleanAt.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(now)}).catch(function(){});
    purge(now);
  }).catch(function(){});
}
function wipe(){                                      /* o'qituvchi: hammasini o'chirish */
  if(!isTc()) return;
  if(!confirm(T("Chatdagi barcha xabarlar o'chirilsinmi?","Delete every message in the chat?"))) return;
  var b=base(); if(!b) return;
  Promise.all(["chat","media"].map(function(n){
    return fetch(b+"/"+n+".json",{method:"DELETE"}).catch(function(){});
  })).then(function(){ MED={}; pend={}; pull(draw); });
}

/* ---------- rasm/video tayyorlash ---------- */
function shrink(file,cb){
  var url=URL.createObjectURL(file), img=new Image();
  img.onload=function(){
    var mx=1000, s=Math.min(1,mx/Math.max(img.width,img.height));
    var c=document.createElement("canvas");
    c.width=Math.max(1,Math.round(img.width*s)); c.height=Math.max(1,Math.round(img.height*s));
    c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    var q=0.72, d=c.toDataURL("image/jpeg",q);
    while(d.length>180000&&q>0.32){ q-=0.12; d=c.toDataURL("image/jpeg",q); }
    URL.revokeObjectURL(url); cb(d);
  };
  img.onerror=function(){ URL.revokeObjectURL(url); cb(null); };
  img.src=url;
}
function readVid(file,cb){
  var fr=new FileReader();
  fr.onload=function(){ cb(String(fr.result)); };
  fr.onerror=function(){ cb(null); };
  fr.readAsDataURL(file);
}
function pick(file){
  if(!file) return;
  var isImg=/^image\//.test(file.type), isVid=/^video\//.test(file.type);
  if(!isImg&&!isVid){ warn(T("Faqat rasm yoki video tanlang.","Choose an image or a video only.")); return; }
  if(isVid&&file.size>5000000){
    warn(T("Video juda katta (5 MB gacha). Kattaroq video uchun YouTube yoki Google Drive havolasini yuboring — u chatda havola bo'lib chiqadi.",
           "The video is too large (5 MB max). For a bigger one send a YouTube or Google Drive link — it appears in the chat as a link."));
    return;
  }
  if(isImg&&file.size>20000000){
    warn(T("Rasm juda katta (20 MB gacha).","The image is too large (20 MB max).")); return;
  }
  warn("");
  $("chAtt").textContent="⏳ "+T("tayyorlanmoqda…","preparing…"); $("chAtt").classList.add("on");
  (isImg?shrink:readVid)(file,function(d){
    if(!d){ att=null; $("chAtt").classList.remove("on"); warn(T("Fayl o'qilmadi.","The file could not be read.")); return; }
    att={type:isImg?"image":"video",data:d,name:file.name};
    $("chAtt").innerHTML=(isImg?"🖼 ":"🎬 ")+esc(file.name.slice(0,26))+' <button id="chAttX">✕</button>';
    $("chAttX").onclick=function(){ att=null; $("chAtt").classList.remove("on"); $("chFile").value=""; };
  });
}

/* ---------- interfeys ---------- */
function hhmm(t){ var d=new Date(t||0); function z(n){return (n<10?"0":"")+n;} return z(d.getHours())+":"+z(d.getMinutes()); }
function mediaHtml(m){
  if(m.yt) return '<div class="ch-yt"><iframe src="https://www.youtube-nocookie.com/embed/'+esc(m.yt)+
    '" allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe></div>';
  if(m.vx) return '<div class="ch-ph">🎬 '+T("Video muddati tugadi (1 kun)","The video expired (one day)")+'</div>';
  if(!m.mk) return "";
  var d=MED[m.mk];
  if(d===undefined){ getMedia(m.mk); return '<div class="ch-ph">⏳ '+T("yuklanmoqda…","loading…")+'</div>'; }
  if(d===null) return '<div class="ch-ph">'+(m.mt==="video"
      ? "🎬 "+T("Video o'chirilgan (1 kundan keyin)","The video was deleted (after one day)")
      : "🚫 "+T("ochilmadi","could not load"))+'</div>';
  return m.mt==="video" ? '<video class="ch-md" src="'+d+'" controls playsinline preload="metadata"></video>'
                        : '<img class="ch-md" src="'+d+'" alt="" loading="lazy">';
}
function draw(){
  var list=$("chList"); if(!list) return;
  var S=me(), near=(list.scrollHeight-list.scrollTop-list.clientHeight)<80;
  if(!msgs.length){
    list.innerHTML='<p class="ch-empty">'+T("Hozircha xabar yo\'q. Birinchi bo\'lib yozing 👋","No messages yet. Be the first to write 👋")+'</p>';
  }else{
    list.innerHTML=msgs.map(function(m,i){
      var mine=S&&m.id===S.id;
      return '<div class="ch-msg'+(mine?" me":"")+'"><div class="w"><span class="n">'+esc(m.n)+'</span>'+
        '<span class="g">'+esc(m.g||"")+'</span><span class="tm">'+hhmm(m.at)+'</span></div>'+
        mediaHtml(m)+(m.t?'<div class="tx">'+(m.lk?linkify(m.t):esc(m.t))+'</div>':'')+
        (m.t?'<button class="cp'+(isTc()?' wd':'')+'" data-i="'+i+'" title="'+T("Nusxa olish","Copy")+'">📋</button>':'')+
        (isTc()?'<button class="del" data-k="'+esc(keys[i])+'" data-m="'+esc(m.mk||"")+'" title="'+T("O\'chirish","Delete")+'">🗑</button>':'')+
        '</div>';
    }).join("");
    list.querySelectorAll(".del").forEach(function(b){ b.onclick=function(){ del(b.dataset.k,b.dataset.m); }; });
    list.querySelectorAll(".cp").forEach(function(b){ b.onclick=function(){ var m=msgs[+b.dataset.i]; if(m&&m.t) copyTxt(m.t,b); }; });
    if(near) list.scrollTop=list.scrollHeight;
  }
  badge();
}
/* xabar matnidan nusxa olish: zamonaviy brauzerda clipboard API, eski/HTTP holatda yashirin textarea orqali */
function copyTxt(t,b){
  function ok(){ b.textContent="✅"; b.classList.add("on"); setTimeout(function(){ b.textContent="📋"; b.classList.remove("on"); },1500); }
  function old(){
    var a=document.createElement("textarea"); a.value=t; a.setAttribute("readonly","");
    a.style.cssText="position:fixed;top:-1000px;opacity:0"; document.body.appendChild(a); a.select();
    try{ if(document.execCommand("copy")) ok(); }catch(e){}
    document.body.removeChild(a);
  }
  if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(t).then(ok,old); else old();
}
function badge(){
  var d=$("chDot"); if(!d) return;
  if(shown){ seen=msgs.length; try{localStorage.setItem("terdu_chat_seen",seen);}catch(e){} d.classList.remove("on"); return; }
  var n=msgs.length-seen;
  if(n>0){ d.textContent=n>99?"99+":n; d.classList.add("on"); } else d.classList.remove("on");
}
function warn(txt){
  var w=$("chWarn"); if(!w) return;
  if(!txt){ w.classList.remove("on"); return; }
  w.textContent=txt; w.classList.add("on");
  clearTimeout(w._h); w._h=setTimeout(function(){ w.classList.remove("on"); },6000);
}
function send(){
  if(me()&&me().learnerType==="independent") return;
  var ta=$("chTa"); if(!ta) return;
  var v=ta.value.replace(/\s+/g," ").trim();
  if(!v&&!att) return;
  if(!(window.RT&&RT.ok&&RT.ok())){ warn(T("Avval o'qituvchi sizni tasdiqlashi kerak.","The teacher must approve you first.")); return; }
  if(v.length>300){ warn(T("Xabar juda uzun (300 belgigacha).","The message is too long (300 characters max).")); return; }
  var yt=canMedia?ytId(v):"";
  if(yt) v=v.replace(/\S*(?:youtube\.com|youtu\.be)\/\S*/gi,"").replace(/\s+/g," ").trim();
  if(!canMedia&&hasImage(v)){ warn(T("⛔ Rasm va video havolalari taqiqlangan — faqat matn yozing.","⛔ Image and video links are not allowed — text only.")); return; }
  if(att&&!canMedia){ att=null; warn(T("⛔ Sizda rasm/video yuborish huquqi yo'q.","⛔ You are not allowed to send images or videos.")); return; }
  if(v&&badWord(v)){ warn(T("⛔ Haqoratli so'z aniqlandi. Iltimos, hurmat bilan yozing.","⛔ Offensive language detected. Please write respectfully.")); return; }
  if(Date.now()-last<2500){ warn(T("Biroz sekinroq yozing.","Please write a bit more slowly.")); return; }
  var S=me(); if(!S) return;
  busy=true; $("chSend").disabled=true;
  function post(mk,mt){
    var rec={id:S.id,n:S.name+" "+S.surname,g:S.group,t:v,at:{".sv":"timestamp"}};   /* vaqt — server soati (qoidalar tekshiradi) */
    if(mk){ rec.mk=mk; rec.mt=mt; }
    if(canMedia&&/https?:\/\//.test(v)) rec.lk=1;    /* havola faqat ruxsatlilarda bosiladigan bo'ladi */
    if(yt) rec.yt=yt;
    putMsg(rec,function(ok,err){
      busy=false; $("chSend").disabled=false;
      if(!ok){ $("chAtt").classList.remove("on"); warn(err||T("Yuborilmadi.","Not sent.")); return; }
      ta.value=""; att=null; $("chAtt").classList.remove("on"); $("chFile").value=""; last=Date.now(); warn("");
      pull(function(){ seen=msgs.length; draw(); });
    });
  }
  if(att){
    $("chAtt").textContent="⏳ "+T("yuborilmoqda…","uploading…");
    putMedia(att.type,att.data,function(k,err){
      if(!k){ busy=false; $("chSend").disabled=false; $("chAtt").classList.remove("on");
              warn((err||"")+" "+T("Fayl yuborilmadi.","The file was not uploaded.")); return; }
      post(k,att.type);
    });
  } else post(null,null);
}
function tools(){
  var ok=canMedia, b=$("chClip"); if(!b) return;
  b.style.display=ok?"":"none";
  var h=$("chHint"); if(h) h.style.display=ok?"none":"";
  var w=$("chWipe"); if(w) w.style.display=isTc()?"":"none";
}
function build(){
  if($("chTab")) return;
  var t=el('<button class="ch-tab" id="chTab" title="'+T("Talabalar chati","Student chat")+'">💬<i>CHAT</i><span class="ch-dot" id="chDot"></span></button>');
  var p=el('<aside class="ch-panel" id="chPanel">'+
    '<div class="ch-hd"><b>💬 '+T("Talabalar chati","Student chat")+'</b>'+
      '<button class="ch-x" id="chWipe" style="display:none" title="'+T("Chatni tozalash","Clear the chat")+'">🧹</button>'+
      '<button class="ch-x" id="chX">✕</button></div>'+
    '<div class="ch-rules" id="chRules"><b id="chRulesH" role="button" tabindex="0" title="'+T("Yig\'ish / ochish","Collapse / expand")+'">📌 '+T("Chat qoidalari","Chat rules")+'<i class="ch-chev">▲</i></b>'+
      '<u>⛔ '+T("So\'kinish, haqorat va qo\'pol gaplar taqiqlanadi.","No swearing, insults or rude language.")+'</u>'+
      '<u>⛔ '+T("Yomon rasm va videolar yuborish qat\'iyan man etiladi.","Bad images and videos are strictly forbidden.")+'</u>'+
      '<u>✅ '+T("Faqat dars va tadbirkorlik mavzusida muloqot qiling.","Keep the conversation about the lesson and entrepreneurship.")+'</u>'+
      '<u>🗓 '+T("Videolar 1 kundan, boshqa xabarlar 1 haftadan keyin avtomatik o\'chiriladi.",
        "Videos are deleted after one day, other messages after one week.")+'</u>'+
      '<u>👨‍🏫 '+T("O\'qituvchi chatni ko\'rib boradi: qoidabuzar bloklanadi.","The teacher monitors the chat: rule-breakers are blocked.")+'</u></div>'+
    '<div class="ch-list" id="chList"><p class="ch-empty">⏳ '+T("Xabarlar yuklanmoqda…","Loading messages…")+'</p></div>'+
    '<p class="ch-hint" id="chHint">🔒 '+T("Rasm, video va havola yuborish faqat o\'qituvchi ruxsat bergan talabalarga ochiq.",
        "Sending images, videos and links is open only to students the teacher has allowed.")+'</p>'+
    '<p class="ch-att" id="chAtt"></p>'+
    '<p class="ch-warn" id="chWarn"></p>'+
    '<div class="ch-in">'+
      '<button class="ch-clip" id="chClip" style="display:none" title="'+T("Rasm (20 MB gacha) yoki video (5 MB gacha)","Image (up to 20 MB) or video (up to 5 MB)")+'">📎</button>'+
      '<input type="file" id="chFile" accept="image/*,video/*" style="display:none">'+
      '<textarea id="chTa" maxlength="300" placeholder="'+T("Xabar yozing…","Write a message…")+'"></textarea>'+
      '<button class="ch-send" id="chSend" title="'+T("Yuborish","Send")+'">➤</button></div>'+
  '</aside>');
  document.body.appendChild(t); document.body.appendChild(p);
  try{ seen=parseInt(localStorage.getItem("terdu_chat_seen")||"0",10)||0; }catch(e){}
  t.onclick=toggle;
  $("chX").onclick=toggle;
  /* qoidalar bloki: sarlavhani bosib tepaga yig'iladi yoki ochiladi, tanlov brauzerda eslab qolinadi */
  function rulesMin(on){ $("chRules").classList.toggle("min",on); try{ localStorage.setItem("terdu_chat_rules_min",on?"1":"0"); }catch(e){} }
  try{ if(localStorage.getItem("terdu_chat_rules_min")==="1") $("chRules").classList.add("min"); }catch(e){}
  $("chRulesH").onclick=function(){ rulesMin(!$("chRules").classList.contains("min")); };
  $("chRulesH").onkeydown=function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); this.onclick(); } };
  $("chWipe").onclick=wipe;
  $("chSend").onclick=send;
  $("chClip").onclick=function(){ $("chFile").click(); };
  $("chFile").onchange=function(){ pick(this.files&&this.files[0]); };
  $("chTa").addEventListener("keydown",function(e){
    if(e.key==="Enter"&&!e.shiftKey){ e.preventDefault(); send(); }
  });
  if(!base()){
    $("chList").innerHTML='<p class="ch-lock">🔌 '+T(
      "Chat serverga ulanmagan. O'qituvchi bazani ulagach, chat ishlaydi.",
      "The chat is not connected to the server. It will work once the teacher connects the database.")+'</p>';
    $("chTa").disabled=true; $("chSend").disabled=true;
    return;
  }
  mediaRight(function(v){ canMedia=v; tools(); });
  pull(function(){ if(!seen) seen=msgs.length; draw(); });
  sweep(); tick();
  document.addEventListener("visibilitychange",function(){ if(!document.hidden) refresh(); });
}
function refresh(){
  pull(function(ok){
    if(ok){ draw(); return; }
    /* ulanib bo'lmasa — bo'sh kulrang blok emas, tushunarli yozuv (keyingi urinish avtomatik) */
    var l=$("chList"); if(l&&!msgs.length) l.innerHTML='<p class="ch-empty">🔌 '+T("Chatga ulanib bo\'lmadi. Internetni tekshiring — bir necha soniyadan keyin qayta uriniladi.","Could not reach the chat. Check the connection — it retries in a few seconds.")+'</p>';
  });
  mediaRight(function(v){ if(v!==canMedia){ canMedia=v; tools(); } });
}
function tick(){
  clearTimeout(timer);
  timer=setTimeout(function(){ if(!document.hidden&&!busy) refresh(); tick(); }, shown?5000:25000);
}
function toggle(){
  var p=$("chPanel"); if(!p) return;
  shown=!shown; p.classList.toggle("show",shown);
  if(shown){ refresh(); seen=msgs.length; badge(); setTimeout(function(){ var l=$("chList"); if(l) l.scrollTop=l.scrollHeight; },60); }
  tick();
}
function langSync(){
  var tab=$("chTab"); if(!tab) return;
  var was=shown; tab.remove(); var p=$("chPanel"); if(p) p.remove();
  build(); if(was){ shown=false; toggle(); }
}
function wait(){
  if(window.RT_ready&&me()&&me().learnerType==="independent") return;
  if(window.RT_ready&&window.RT&&RT.ok&&RT.ok()){
    build();
    var lb=$("btnLang");
    if(lb) lb.addEventListener("click",function(){ setTimeout(langSync,40); });
    return;
  }
  setTimeout(wait,900);
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",wait); else wait();
return {open:function(){ if(!shown) toggle(); }, refresh:refresh, sync:function(){ mediaRight(function(v){ canMedia=v; tools(); }); }};
})();
}catch(e){ if(window.console) console.error("rt-engine:",e); }
