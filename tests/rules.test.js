/* Firebase qoidalari haqiqiy Firebase emulyatorida: talabalar, chat, rasmlar, arena.
   Qoidalar rt-engine.js dagi rulesSecureTxt() dan olinadi (panel o'qituvchiga aynan shuni beradi) va
   studyquest/database.rules.json bilan bir xil bo'lishi shart.
   Java bo'lmasa — o'tkazib yuboriladi (SKIP). Emulyator tests/.cache ga bir marta yuklanadi. */
const fs=require('fs'), path=require('path'), {spawn,spawnSync}=require('child_process');
const JAR_URL="https://storage.googleapis.com/firebase-preview-drop/emulator/firebase-database-emulator-v4.11.2.jar";
const CACHE=path.join(__dirname,".cache"), JAR=path.join(CACHE,"firebase-database-emulator-v4.11.2.jar");
const src=fs.readFileSync(path.join(__dirname,"..","rt-engine.js"),'utf8');
const fn=/function rulesSecureTxt\(\)\{ return .*? \}\n/.exec(src);
if(!fn) throw new Error("rt-engine.js: rulesSecureTxt topilmadi");
const panel=new Function(fn[0]+"\nreturn rulesSecureTxt();")();
const FILE=fs.readFileSync(path.join(__dirname,"..","studyquest","database.rules.json"),'utf8');
const rules=panel.split("SIZNING_GMAIL@gmail.com").join("teacher@gmail.com");
const NS="demo"+Date.now(), PORT=+process.env.FB_PORT||9555, U="http://127.0.0.1:"+PORT;
const b64=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const tok=(uid,extra)=>b64({alg:"none",typ:"JWT"})+"."+b64(Object.assign({uid:uid,sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,aud:"demo",iss:"https://securetoken.google.com/demo",firebase:{sign_in_provider:"anonymous"}},extra||{}))+".";
const TC=tok("tcuid",{email:"teacher@gmail.com",email_verified:true});
async function req(m,path,body,t){
  const r=await fetch(U+"/"+path+".json?ns="+NS+(t?"&auth="+t:""),{method:m,headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
  return r.status;
}
let fails=0; const ck=(n,c,x)=>{ if(!c) fails++; console.log((c?"OK  ":"FAIL")+" "+n+(x!==undefined?"  "+x:"")); };
async function emulator(){
  if(spawnSync("java",["-version"]).status!==0){ console.log("SKIP: java yo'q — Firebase qoidalari sinovi o'tkazib yuborildi"); process.exit(0); }
  if(!fs.existsSync(JAR)){
    fs.mkdirSync(CACHE,{recursive:true});
    const res=await fetch(JAR_URL); if(!res.ok) throw new Error("emulyator yuklanmadi: "+res.status);
    fs.writeFileSync(JAR,Buffer.from(await res.arrayBuffer()));
  }
  const p=spawn("java",["-jar",JAR,"--port",String(PORT)],{stdio:"ignore"});
  for(let i=0;i<60;i++){ try{ const r=await fetch(U+"/.json?ns=x"); if(r.ok) return p; }catch(e){} await new Promise(r=>setTimeout(r,500)); }
  p.kill(); throw new Error("emulyator ishga tushmadi");
}
let EMU=null;
(async()=>{
  ck("panel qoidalari database.rules.json bilan bir xil",JSON.stringify(JSON.parse(panel))===JSON.stringify(JSON.parse(FILE)));
  ck("dvigatelda hammaga ochiq yozish qoidasi yo'q",!/["']\.write["']\s*:\s*(true|["']true["'])/.test(src));
  EMU=await emulator();
  let r=await fetch(U+"/.settings/rules.json?ns="+NS,{method:"PUT",headers:{Authorization:"Bearer owner"},body:rules});
  ck("qoidalar emulyatorga qabul qilindi (sintaksis to'g'ri)",r.status===200,r.status+" "+(r.status!==200?(await r.text()).slice(0,600):""));
  if(r.status!==200){ console.log("FAILS: 1"); EMU.kill(); return; }
  /* boshlang'ich holat (owner sifatida) */
  const now=Date.now(), old=now-8*86400000, d2=now-2*86400000;
  await fetch(U+"/.json?ns="+NS,{method:"PUT",headers:{Authorization:"Bearer owner"},body:JSON.stringify({
    students:{sA:{name:"Ali",surname:"V",group:"AP",status:"ok",media:true},sB:{name:"Bobur",surname:"K",group:"AP",status:"ok"},sP:{name:"P",surname:"P",status:"pending"},sI:{name:"Independent",surname:"Learner",status:"pending",learnerType:"independent"}},
    owners:{sA:{uA:"x"},sB:{uB:"x"},sP:{uP:"x"},sI:{uI:"x"}},
    chat:{c1:{id:"sB",n:"Bobur K",at:now-3600000,t:"salom"},cOld:{id:"sB",n:"Bobur K",at:old,t:"eski"},
          cVid:{id:"sA",n:"Ali V",at:d2,t:"video",mk:"v1",mt:"video"}},
    media:{m1:{t:"img",d:"data:x",at:now-3600000,by:"sA"},mOld:{t:"img",d:"data:x",at:old,by:"sA"},v1:{t:"video",d:"data:v",at:d2,by:"sA"}},
    arena:{rooms:{R1:{meta:{at:now}}},public:{R1:{at:now}},meta:{cleanAt:1}}
  })});
  const A=tok("uA"), B=tok("uB"), X=tok("uX"), P=tok("uP");
  ck("student cannot change shared login design",await req("PUT","meta/design",{login:"rocket"},A)!==200);
  ck("teacher can change shared login design",await req("PUT","meta/design",{login:"rocket"},TC)===200);
  ck("guest can read shared login design",await req("GET","meta/design")===200);
  const I=tok("uI");
  ck("independent learner saves reading progress without university approval",await req("PUT","students/sI/reading/m1/sl/slide0",1,I)===200);
  ck("independent learner cannot write another account's progress",await req("PUT","students/sA/reading/m1/sl/slide0",1,I)!==200);
  ck("independent learner cannot approve their own university status",await req("PUT","students/sI/status","ok",I)!==200);
  const msg=(id,t)=>({id:id,n:"Ali V",g:"AP",t:t||"hello",at:Date.now()});
  const PU=tok("sq-uA",{sq:"u"}), PG=tok("sqg-1",{sq:"g"});   /* platforma kaliti: foydalanuvchi va mehmon */
  /* talabalar ro'yxati */
  ck("talabalar ro'yxatini hisobsiz o'qib bo'lmaydi",await req("GET","students")!==200);
  ck("talaba ham butun ro'yxatni o'qiy olmaydi",await req("GET","students",undefined,A)!==200);
  ck("o'qituvchi ro'yxatni o'qiy oladi",await req("GET","students",undefined,TC)===200);
  ck("hisobsiz talaba yozuvi qo'shib bo'lmaydi",await req("PUT","students/sZ",{name:"Z",surname:"Z",status:"pending"})!==200);
  /* chat — yopiq (guruh chati olib tashlangan) */
  ck("talaba o'z nomidan ham xabar qo'sha olmaydi",await req("PUT","chat/c2",msg("sA"),A)!==200);
  ck("birov nomidan yozib bo'lmaydi",await req("PUT","chat/c3",msg("sB"),A)!==200);
  ck("tokensiz yozib bo'lmaydi",await req("PUT","chat/c4",msg("sA"))!==200);
  ck("tasdiqlanmagan talaba yoza olmaydi",await req("PUT","chat/c5",msg("sP"),P)!==200);
  ck("platforma kaliti bilan ham chatga yozib bo'lmaydi",await req("PUT","chat/c6",msg("sA"),PU)!==200);
  ck("chatni hisobsiz o'qib bo'lmaydi",await req("GET","chat")!==200);
  ck("chatni talaba o'qiy olmaydi",await req("GET","chat",undefined,A)!==200);
  ck("talaba birovning xabarini o'chira olmaydi",await req("DELETE","chat/c1",undefined,A)!==200);
  ck("talaba xabarni o'zgartira olmaydi",await req("PATCH","chat/c1",{t:"buzildi"},B)!==200);
  ck("talaba butun chatni o'chira olmaydi",await req("DELETE","chat",undefined,A)!==200);
  ck("talaba eski xabarni ham o'chira olmaydi",await req("DELETE","chat/cOld",undefined,B)!==200);
  ck("o'qituvchi istalgan xabarni o'chira oladi",await req("DELETE","chat/c1",undefined,TC)===200);
  ck("o'qituvchi butun chatni tozalay oladi",await req("DELETE","chat",undefined,TC)===200);
  /* media — yopiq */
  const med=(by)=>({t:"img",d:"data:image/jpeg;base64,AAAA",at:Date.now(),by:by});
  ck("talaba rasm qo'sha olmaydi",await req("PUT","media/m2",med("sA"),A)!==200);
  ck("birov nomidan rasm qo'shib bo'lmaydi",await req("PUT","media/m4",med("sA"),B)!==200);
  ck("hisobsiz rasm qo'shib bo'lmaydi",await req("PUT","media/m5",med("sA"))!==200);
  ck("rasmlarni hisobsiz o'qib bo'lmaydi",await req("GET","media")!==200);
  ck("talaba rasmni o'chira olmaydi",await req("DELETE","media/m1",undefined,A)!==200);
  ck("talaba butun media bo'limini o'chira olmaydi",await req("DELETE","media",undefined,A)!==200);
  ck("o'qituvchi rasmni o'chira oladi",await req("DELETE","media/m1",undefined,TC)===200);
  /* arena — faqat platforma kaliti bilan */
  const room=()=>({meta:{at:Date.now()}});
  ck("arena: hisobsiz yozib bo'lmaydi",await req("PUT","arena/rooms/R2",room())!==200);
  ck("arena: hisobsiz o'qib bo'lmaydi",await req("GET","arena/rooms")!==200);
  ck("arena: oddiy anonim hisob yetarli emas",await req("PUT","arena/rooms/R2",room(),A)!==200);
  ck("arena: platforma kaliti bilan xona ochiladi va yangilanadi",await req("PUT","arena/rooms/R2",room(),PU)===200&&await req("PATCH","arena/rooms/R1",{state:{s:1}},PG)===200);
  ck("arena: noma'lum bo'limga yozib bo'lmaydi",await req("PUT","arena/begona/x",{a:1},PU)!==200);
  ck("arena: bitta xonani o'chirish ishlaydi",await req("DELETE","arena/public/R1",undefined,PU)===200);
  ck("arena: butun arenani o'chirib bo'lmaydi",await req("DELETE","arena",undefined,PU)!==200);
  ck("arena: butun rooms bo'limini o'chirib bo'lmaydi",await req("DELETE","arena/rooms",undefined,PU)!==200);
  ck("arena: o'qituvchi butun bo'limni tozalay oladi",await req("DELETE","arena/rooms",undefined,TC)===200);
  /* boshqa joylar */
  ck("noma'lum bo'limga hisobsiz yozib bo'lmaydi",await req("PUT","begona/x",{a:1})!==200);
  ck("noma'lum bo'limga platforma kaliti bilan ham yozib bo'lmaydi",await req("PUT","begona/x",{a:1},PU)!==200);
  ck("ovoz berish yozuviga hisobsiz yozib bo'lmaydi",await req("PUT","meta/pollvotes/p1",1)!==200);
  console.log("FAILS:",fails);
  EMU.kill();
})().catch(e=>{ console.log("ERR",e); if(EMU) EMU.kill(); process.exit(1); });
