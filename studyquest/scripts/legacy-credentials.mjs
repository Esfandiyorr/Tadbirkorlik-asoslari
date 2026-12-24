// Only generated new-platform copies change; original teaching content is archived unchanged.
export function adaptStudentRegistration(source) {
  const names =
    'var cand=a.filter(function(x){ return nrm(x.name)===nrm(n)&&nrm(x.surname)===nrm(sn); });';
  // «Ism Familiya» ham, «Familiya Ism» ham bir xil hisobni topadi. Parol kaliti bazadagi tartib bilan
  // (h.name, h.surname) hisoblanadi — teskari yozilganda ham avvalgi kalit bilan mos keladi.
  // Tutuq belgisi (' ‘ ’ ʻ ʼ) telefon klaviaturasiga qarab har xil yoziladi — solishtirishda e'tiborga olinmaydi
  // (G'ulomov = G‘ulomov = Gulomov). Parol kaliti esa avvalgidek bazadagi yozuvdan (nrm bilan) hisoblanadi.
  const namesAnyOrder =
    'var nm=function(v){return nrm(v).replace(/\'/g,"");};var cand=a.filter(function(x){ return (nm(x.name)===nm(n)&&nm(x.surname)===nm(sn))||(nm(x.name)===nm(sn)&&nm(x.surname)===nm(n)); });';
  const choice = `
    var choose=document.getElementById("sqNameChoice"),loginButton=document.getElementById("lgGo"),signature=nm(n)+"|"+nm(sn);
    if(password==="1111"&&cand.length>1&&loginButton){
      if(choose&&choose.dataset.signature===signature&&choose.value){cand=cand.filter(function(x){return x.id===choose.value;});}
      else{
        if(choose)choose.parentElement.remove();
        var label=document.createElement("label"),select=document.createElement("select"),empty=document.createElement("option");
        label.textContent=T("Guruhingizni tanlang","Choose your group");select.id="sqNameChoice";select.dataset.signature=signature;
        empty.value="";empty.textContent=T("— tanlang —","— choose —");select.appendChild(empty);
        cand.forEach(function(x){var option=document.createElement("option");option.value=x.id;option.textContent=(x.group||T("Guruhsiz","No group"))+" · "+x.id.slice(-4);select.appendChild(option);});
        label.appendChild(select);loginButton.parentElement.insertBefore(label,loginButton);cb(null);
        setTimeout(function(){var error=document.getElementById("lgErr");if(error){error.style.display="block";error.textContent=T("Bir xil ism-familiya topildi. Guruhingizni tanlab, Kirish tugmasini bosing.","Matching names found. Choose your group, then log in.");}},0);return;
      }
    }else if(choose){choose.parentElement.remove();}
  `;
  /* 🔗 Google bilan kirish (components/legacy-auth.tsx → window.SQ_GLINK = {id, code, token}): ulangan profil id bo'yicha
     olinadi, server shu brauzerni uning egasi qiladi (lib/server/google-link.ts) va kirish 1111 seansidagidek
     yakunlanadi (S.pk = "shared1111" belgisi — egalikni server tekshiradi). */
  const googleLink = `
      if(typeof window!=="undefined"&&window.SQ_GLINK&&password===window.SQ_GLINK.code){
        var gl=window.SQ_GLINK;window.SQ_GLINK=null;
        var gc=a.filter(function(x){return x.id===gl.id;})[0];
        if(!gc){cb(null);return;}
        saToken(true,function(token){if(!token){cb(null);sqBusy();return;}
          fetch("/api/student-login",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({id:gc.id,google:gl.token})})
          .then(function(response){if(!response.ok){cb(null);return;}SEC=true;cb(gc,"shared1111");})
          .catch(function(){cb(null);});
        });return;
      }
  `;
  const sharedLogin = `
      if(password==="1111"&&cand.length===1){
        var candidate=cand[0];saToken(true,function(token){if(!token){cb(null);sqBusy();return;}
          fetch("/api/student-login",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({id:candidate.id,name:n,surname:sn,password:"1111"})})
          .then(function(response){
            if(!response.ok)return response.json().catch(function(){return {};}).then(function(v){
              cb(null);
              /* 🔑 o'zi yangi parol qo'ygan talaba: 1111 endi ishlamaydi — serverning aniq xabari */
              var m=v&&v.error;if(m&&/1111/.test(m))setTimeout(function(){var e=document.getElementById("lgErr");if(e){e.style.display="block";e.textContent=m;}},0);
            });
            SEC=true;cb(candidate,"shared1111");
          }).catch(function(){cb(null);});
        });return;
      }
  `;
  /* 🚦 Firebase bitta tarmoqdan (masalan, universitet Wi-Fi) soatiga ochiladigan anonim seanslar sonini cheklaydi.
     Cheklovga yetganda talabaga «parol noto'g'ri» emas, aniq sabab ko'rsatiladi. */
  const busy =
    'var SQ_SAFAIL=false;function sqBusy(){setTimeout(function(){var e=document.getElementById("lgErr");if(e){e.style.display="block";e.textContent=T("Kirish serveri hozir band — 1–2 daqiqadan so‘ng qayta urinib ko‘ring yoki mobil internet orqali kiring.","The sign-in server is busy — try again in 1–2 minutes or use mobile data.");}},0);}';
  const patches = [
    [
      'function fin(t){ var w=saWait; saWait=null; w.forEach(function(f){ f(t); }); }',
      'function fin(t){ SQ_SAFAIL=!t; var w=saWait; saWait=null; w.forEach(function(f){ f(t); }); }',
    ],
    [
      'if(!hit) return err("lgErr",T("Ism, familiya yoki parol noto‘g‘ri.",',
      'if(!hit&&SQ_SAFAIL){ sqBusy(); return; } if(!hit) return err("lgErr",T("Ism, familiya yoki parol noto‘g‘ri.",',
    ],
    [
      'function findMe(n,sn,password,cb){',
      busy + '\nfunction findMe(n,sn,password,cb){ SQ_SAFAIL=false;',
    ],
    /* 👯 Ro'yxatdan o'tishda bir xil ism-familiya (tutuq belgisi va tartibidan qat'i nazar) shu guruhda bo'lsa —
       yangi hisob ochilmaydi. Avval tekshiruv 1111 bilan kirib ko'rardi: o'z parolini qo'ygan talabaga 1111 rad
       etilgach, «hisob yo'q» deb ikkinchi, bo'sh (0 ballik) hisob ochilib qolardi. */
    [
      'var btn=document.getElementById("rtGo"); btn.disabled=true;\n    findMe(n,sn,password,function(hit){',
      'var btn=document.getElementById("rtGo"); btn.disabled=true;\n    cloudList(function(all){ var nm2=function(v){return nrm(v).replace(/\'/g,"");},grp=function(v){return String(v||"").toLowerCase().replace(/[^a-z0-9\\u0400-\\u04ff]/g,"");},myG=grp(window.SQ_REG&&window.SQ_REG.group); var twin=(all||[]).filter(function(x){ return ((nm2(x.name)===nm2(n)&&nm2(x.surname)===nm2(sn))||(nm2(x.name)===nm2(sn)&&nm2(x.surname)===nm2(n)))&&(!myG||!grp(x.group)||grp(x.group)===myG); }); if(twin.length){ btn.disabled=false; return err("rtErr",T("Bu ism-familiya bilan hisob allaqachon mavjud — ballaringiz o‘sha hisobda. «Kirish» orqali kiring.","An account with this name already exists — your points are there. Please log in.")); }\n    findMe(n,sn,password,function(hit){',
    ],
    [
      'Could not create the account. Try again.")); });\n    });\n  }\n  function doLog(){',
      'Could not create the account. Try again.")); });\n    });\n    });\n  }\n  function doLog(){',
    ],
    [
      'function claimOwn(id,pk,cb){',
      'function claimOwn(id,pk,cb){ if(pk==="shared1111"){ saToken(true,function(token){ if(!token){cb(false);return;} fetch("/api/student-login",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({id:id,session:true})}).then(function(response){SEC=response.ok;cb(response.ok);}).catch(function(){cb(false);}); });return; }',
    ],
    [names, namesAnyOrder + googleLink + choice + sharedLogin],
    [
      'var key=modern?passwordKey(n,sn,password,h.pwSalt):Promise.resolve(pkey(n,sn,password));',
      'var key=modern?passwordKey(h.name,h.surname,password,h.pwSalt):Promise.resolve(pkey(h.name,h.surname,password));',
    ],
    // Yangi kirish sahifasi (components/legacy-auth.tsx) «Talabamisiz?» javobi va guruhni window.SQ_REG orqali beradi:
    // talaba — tanlagan/yozgan guruhi bilan, talaba emas — «Mustaqil» guruhida (oddiy hisob, ball oladi).
    [
      'password=document.getElementById("rtB").value,selectedType=regType;',
      'password="1111",selectedType=(window.SQ_REG&&window.SQ_REG.learnerType==="independent")?"independent":regType;',
    ],
    [
      'S={id:uid(),name:n,surname:sn,learnerType:selectedType,group:"",',
      'S={id:uid(),name:n,surname:sn,learnerType:selectedType,group:selectedType==="independent"?"":String((window.SQ_REG&&window.SQ_REG.group)||"").trim().slice(0,40),',
    ],
    [
      '    if(!passwordOk(password)) return err("rtErr",T("Parol 8–128 belgidan iborat bo‘lsin.","Use a password of 8–128 characters."));',
      '',
    ],
    [
      'newPassword(n,sn,password).then(function(credentials){',
      'Promise.resolve({key:pkey(n,sn,"1111"),salt:""}).then(function(credentials){',
    ],
    [
      'pk:credentials.key,authVersion:2,pwSalt:credentials.salt,at:',
      'pk:credentials.key,authVersion:1,pwSalt:credentials.salt,at:',
    ],
    [
      'var r=rec(); r.status="pending";',
      'var r=rec(); r.mustChangePassword=true; r.credentialSetupVersion="default1111-v1"; r.status="pending";',
    ],
    [
      'document.getElementById(reg?"rtGo":"lgGo").onclick=reg?doReg:doLog;',
      'if(reg){var defaultPassword=document.getElementById("rtB");defaultPassword.value="1111";defaultPassword.type="text";defaultPassword.readOnly=true;} document.getElementById(reg?"rtGo":"lgGo").onclick=reg?doReg:doLog;',
    ],
  ];
  for (const [before, after] of patches) {
    if (!source.includes(before))
      throw Error('Original registration adapter needs updating: ' + before.slice(0, 50));
    source = source.replace(before, after);
  }
  return source;
}

/* ⚡ Jonli test (arena.html): talaba umumiy «1111» kod bilan kirgan bo'lsa (yangi platformada eng ko'p uchraydigan
   holat), uning brauzer egaligi server orqali tasdiqlangan — bazada owners/<id>/<uid> = "shared1111:…", brauzerda esa
   kalit o'rnida "shared1111" belgisi turadi. Asl claimMe bu belgini kalit deb bazaga yozmoqchi bo'lardi, qoida rad
   etardi va «Qo'shilish» tugmasi «Hisobingiz shu brauzerda tasdiqlanmagan» deb to'xtardi — talabalar jonli testga
   (va Yozuv marafoniga) kira olmasdi. Endi:
   1) "shared1111" holatida egalik /api/student-login orqali tekshiriladi (taqdimotlardagi claimOwn bilan bir xil);
   2) tekshiruv baribir o'tmasa ham qo'shilishga urinib ko'riladi — asl hakam bazadagi qoida (egalik, tasdiqlangan
      hisob, lobbi vaqti); rad etilsagina tushunarli xabar chiqadi;
   3) xabardagi havola yangi platformadagi kirish sahifasiga olib boradi. */
export function adaptArenaLiveJoin(source) {
  const relogin =
    '"Hisobingiz shu brauzerda tasdiqlanmagan. Saytdan chiqib, ism, familiya va kodingiz bilan qayta kiring, so\'ng shu sahifaga qayting."';
  const patches = [
    [
      'function claimMe(cb){\n  if(!ME||!ME.id||!ME.pk){ cb(false); return; }',
      'function claimMe(cb){\n  if(ME&&ME.id&&ME.pk==="shared1111"){ saToken(true,function(t){ if(!t){ cb(false); return; } tmo(fetch("/api/student-login",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t},body:JSON.stringify({id:ME.id,session:true})}),9000).then(function(r){ cb(r.ok); }).catch(function(){ cb(false); }); }); return; }\n  if(!ME||!ME.id||!ME.pk){ cb(false); return; }',
    ],
    [
      // jonli test: egalik tasdiqlanmagan bo'lsa ham qo'shilishga urinamiz (hakam — bazadagi qoida)
      'function lvJoin(btn){\n  KS.unlock();\n  if(!LV.own){',
      'function lvJoin(btn){\n  KS.unlock();\n  if(!ME||!ME.id){',
    ],
    [
      'L("Hisobingiz shu brauzerda tasdiqlanmagan. Avval istalgan mavzu taqdimotini ochib, hisobingizga kiring, so\'ng qaytib keling.",\n      "Your account is not confirmed in this browser. Open any lesson, log in, then come back.")+\' <a href="tadbirkorlik-asoslari.html">📚 \'+L("Darsga o\'tish","Go to the lesson")+\'</a>\';',
      'L(' +
        relogin +
        ',\n      "Your account is not confirmed in this browser. Sign out, sign in again with your name and code, then come back.")+\' <a href="/#login" target="_top">🔐 \'+L("Kirish","Sign in")+\'</a>\';',
    ],
    [
      '? L("Qo\'shilib bo\'lmadi: vaqt tugagan, hisob tasdiqlanmagan yoki siz allaqachon qo\'shilgansiz.","Could not join: time is up, the account is not approved, or you have already joined.")',
      '? (snow()>=LV.meta.start?L("Qo\'shilish vaqti tugadi — o\'yin boshlanib bo\'lgan. Keyingi jonli testga lobbi ochilishi bilan qo\'shiling.","Joining has closed — the game has already started. Join the next live quiz as soon as its lobby opens."):(!LV.own?L(' +
        relogin +
        ',"Your account is not confirmed in this browser. Sign out, sign in again with your name and code, then come back."):L("Qo\'shilib bo\'lmadi: hisobingiz o\'qituvchi tomonidan hali tasdiqlanmagan yoki siz allaqachon qo\'shilgansiz.","Could not join: your account is not approved yet, or you have already joined.")))',
    ],
    [
      // Yozuv marafoni (jonli rejim): xuddi shunday — egalik tasdiqlanmasa ham qo'shilishga urinadi
      '      if(!own){ fail(L("Hisobingiz shu brauzerda tasdiqlanmagan. Avval istalgan mavzu taqdimotini ochib, hisobingizga kiring, so\'ng qaytib keling.","Your account is not confirmed in this browser. Open any lesson, sign in, then come back.")+\' <a href="tadbirkorlik-asoslari.html">📚 \'+L("Darsga o\'tish","Go to the lesson")+\'</a>\'); return; }',
      '      if(!own&&!(me&&me.id)){ fail(L(' +
        relogin +
        ',"Your account is not confirmed in this browser. Sign out, sign in again, then come back.")+\' <a href="/#login" target="_top">🔐 \'+L("Kirish","Sign in")+\'</a>\'); return; }',
    ],
  ];
  for (const [before, after] of patches) {
    if (!source.includes(before))
      throw Error('Arena jonli test moslamasi yangilanishi kerak: ' + before.slice(0, 60));
    source = source.replace(before, after);
  }
  return source;
}
