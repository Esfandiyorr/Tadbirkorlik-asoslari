import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { adaptArenaLiveJoin, adaptStudentRegistration } from './legacy-credentials.mjs';
import { adaptPlatformLive } from './arena-live.mjs';
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  root = path.resolve(app, '..'),
  out = path.join(app, 'public/legacy');
fs.mkdirSync(out, { recursive: true });
const config = JSON.parse(fs.readFileSync(path.join(root, '_reyting-manba/config.json'), 'utf8'));

/* 🔐 O'qituvchi panelidagi «Firebase qoidalari» matni studyquest/database.rules.json dan olinadi
   (_reyting-manba/inject.py). Qoidalar boshqacha bo'lsa yoki «hammaga ochiq» matn qaytib kirsa — sayt yig'ilmaydi. */
const dbRules = JSON.stringify(
  JSON.parse(fs.readFileSync(path.join(app, 'database.rules.json'), 'utf8')),
);
function requireClosedRules(src) {
  if (!src.includes('function rulesSecureTxt(){ return JSON.stringify(' + dbRules + ',null,2); }'))
    throw new Error('rt-engine.js: Firebase qoidalari database.rules.json ga mos emas (inject.py)');
  if (/["']\.write["']\s*:\s*(?:true|["']true["'])/.test(src))
    throw new Error('rt-engine.js: hammaga ochiq yozish qoidasi topildi');
}

/* 📝 Mavzu testlari (Sayt boshqaruvi → Mavzu testlari): asl savollar public/legacy/quiz/<mavzu>.json ga
   chiqariladi (muharrir shundan boshlaydi), taqdimot nusxasi esa administrator saqlagan savollarni oladi —
   <head> dagi /api/site/quiz skripti window.SQ_Q ni o'rnatadi, bo'lmasa asl savollar qoladi. */
const topicByFile = Object.fromEntries(config.topics.map((t) => [t.file, t]));
const testCount = {};
/** 📕 08: «Xatolarim daftari» — server javobni o'zi tekshiradi va mashq savollarini shu banklardan oladi. */
const banks = {};
/** 🗂 08: mavzu tarkibi — taqdimotdagi slayd sarlavhalari (kurs sahifasidagi yig'iladigan bo'limlar uchun,
    lib/topic-outline.ts). Faqat sarlavhalar: dars matni va test savollari bu faylga tushmaydi. */
const outline = {};
const titleEntities = { amp: '&', quot: '"', '#39': "'", apos: "'", lt: '<', gt: '>' };
function slideTitles(entry, html) {
  const topic = topicByFile[entry];
  if (!topic) return;
  const tags = [...html.matchAll(/<section[^>]*\bclass="slide\b[^"]*"[^>]*>/g)].map((m) => m[0]);
  const read = (tag, name) =>
    (new RegExp(' ' + name + '="([^"]*)"').exec(tag)?.[1] || '')
      .replace(/&(amp|quot|#39|apos|lt|gt);/g, (_, e) => titleEntities[e])
      .trim();
  outline[topic.id] = {
    uz: tags.map((tag) => read(tag, 'data-title')),
    en: tags.map((tag) => read(tag, 'data-title-en')),
  };
}
// Interfeysdagi kabi bitta apostrof uslubi: o‘/g‘ — ‘, tutuq belgisi — ’ (lib/uz-text.ts bilan bir xil).
const uzQuotes = (text) =>
  String(text || '')
    .replace(/([OoGg])['ʻʼ’`´](?![sS]\b)(?=[A-Za-z])/g, '$1‘')
    // so‘z oxiridagi g‘: «mablag'», «tog'».
    .replace(/([Gg])['ʻʼ`´](?=[\s.,;:!?)»"]|$)/g, '$1‘')
    .replace(/([A-Za-z])['ʼ`´](?=[A-Za-z])/g, '$1’');
/** 🔎 13: qidiruv uchun dars matni — faqat serverda o'qiladi va faqat darsi o'ziga ochiq odamga ko'rsatiladi
    (lib/server/search.ts). Test, krossvord va masalalar slaydi hamda imtihon mashg'uloti matni umuman yozilmaydi;
    savollar va javoblar sahifa skriptida turadi — skriptlar ham tashlanadi. */
const slideText = {};
const testSlide = (title) =>
  /^TEST\b|KROSSVORD|MASALALAR|nazariy savollar|savollar taqsimoti|javoblari blankasi/i.test(title);
const namedEntities = {
  ...titleEntities,
  nbsp: ' ',
  laquo: '«',
  raquo: '»',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  times: '×',
  rarr: '→',
  middot: '·',
};
function slideTexts(entry, html) {
  const topic = topicByFile[entry];
  if (!topic || topic.kind === 'exam') return;
  const { uz } = outline[topic.id];
  const parts = html
    .split(/<section(?=[^>]*\bclass="slide\b)/)
    .slice(1)
    .map((s) => s.slice(s.indexOf('>') + 1).split('</section>')[0]);
  if (parts.length !== uz.length) throw new Error(entry + ': slaydlar soni mos emas');
  const slides = parts.map((s, i) =>
    testSlide(uz[i])
      ? ''
      : uzQuotes(
          s
            .replace(/<(script|style|svg|button|select|textarea)\b[\s\S]*?<\/\1>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
            .replace(/&(\w+);/g, (all, e) => namedEntities[e] ?? ' ')
            .replace(/\s+/g, ' ')
            .trim(),
        ),
  );
  const test = uz.findIndex((t) => /^TEST\b|KROSSVORD|MASALALAR/i.test(t));
  slideText[topic.id] = { ...(test >= 0 ? { test } : {}), slides };
}
fs.mkdirSync(path.join(out, 'quiz'), { recursive: true });
/** `[` dan boshlangan massiv matnini (qatorlar ichidagi qavslarni hisobga olmay) qaytaradi. */
function arrayLiteral(src, start) {
  let depth = 0,
    quote = null;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '[' || c === '{') depth++;
    else if ((c === ']' || c === '}') && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error('Test savollari massivi yopilmagan');
}
function topicQuiz(entry, html) {
  const topic = topicByFile[entry],
    at = html.indexOf('\nvar Q=[');
  if (!topic || at < 0) return html;
  const questions = vm
    .runInNewContext('(' + arrayLiteral(html, at + 7) + ')')
    .map((x) =>
      Object.fromEntries(
        Object.entries({ q: x.q, a: x.a, c: x.c, o: x.o, e: x.e }).filter(
          ([, v]) => v !== undefined,
        ),
      ),
    );
  testCount[topic.id] = questions.length;
  banks[topic.id] = questions;
  fs.writeFileSync(
    path.join(out, 'quiz', topic.id + '.json'),
    JSON.stringify({ id: topic.id, questions }),
  );
  const swaps = [
    [
      '<script src="embed.js"></script>',
      '<script src="embed.js"></script><script src="/api/site/quiz?t=' + topic.id + '"></script>',
    ],
    ['\nvar Q=[', '\nvar Q=window.SQ_Q||['],
    ...(html.includes('\nvar QEN=[') ? [['\nvar QEN=[', '\nvar QEN=window.SQ_Q?null:[']] : []),
    ['+"_"+(s?s.id:"anon"); }', '+"_"+(s?s.id:"anon")+(window.SQ_QV?"_v"+window.SQ_QV:""); }'],
    // 📕 08: «Xatolarim daftari» — javob saqlangach platformaga bildiriladi (bridge.js dagi window.SQ_QA)
    ...(/^m\d+$/.test(topic.id)
      ? [
          [
            'QS.pk[qi]=ai; qsSave();',
            'QS.pk[qi]=ai; qsSave(); if(window.SQ_QA)try{window.SQ_QA(qi,ai,!!Q[qi].o,typeof qOk==="function"?qOk(qi,ai):ai===Q[qi].c)}catch(_){}',
          ],
        ]
      : []),
  ];
  for (const [from, to] of swaps) {
    if (!html.includes(from))
      throw new Error(entry + ': test dvigateli kutilganidek emas — ' + from);
    html = html.replace(from, to);
  }
  return html;
}
for (const entry of fs.readdirSync(root))
  if (/\.(html|js|css|png|webmanifest)$/.test(entry)) {
    let data = fs.readFileSync(path.join(root, entry));
    if (entry.endsWith('.html'))
      data = Buffer.from(
        data
          .toString()
          .replace(/<!-- PWA:BEGIN -->[\s\S]*?<!-- PWA:END -->\s*/g, '')
          .replace(/<!-- PLATFORM:BEGIN -->[\s\S]*?<!-- PLATFORM:END -->\s*/g, '')
          .replace(
            '<head>',
            '<head><script>window.STUDYQUEST_DEMO_COPY=' +
              String(
                process.env.STUDYQUEST_DEMO === 'true' && !process.argv.includes('--production'),
              ) +
              '</script><script src="demo-guard.js"></script><script src="points-guard.js"></script><script src="embed.js"></script><script src="rt-auth.js"></script>',
          )
          .replace('</head>', '<link rel="stylesheet" href="embed.css"></head>')
          .replace(
            '</body>',
            '<script src="bridge.js"></script><script src="native-engine.js"></script></body>',
          ),
      );
    if (entry.endsWith('.html')) slideTitles(entry, data.toString());
    if (entry.endsWith('.html')) slideTexts(entry, data.toString());
    if (entry.endsWith('.html')) data = Buffer.from(topicQuiz(entry, data.toString()));
    if (entry === 'arena.html')
      data = Buffer.from(adaptPlatformLive(adaptArenaLiveJoin(data.toString())));
    if (entry === 'rt-engine.js')
      data = Buffer.from(
        data
          .toString()
          .replace(
            'function announceGate(next){',
            'function announceGate(next){ if(document.documentElement.classList.contains("sq-lesson")){next();return;}',
          )
          .replace(
            'if(u&&!ok) a.signOut();',
            'if(u&&!ok&&!document.documentElement.classList.contains("sq-embed")) a.signOut();',
          )
          .replace(
            'window.RT_ready&&window.RT&&RT.ok&&RT.ok()',
            'window.RT_ready&&window.RT&&((RT.ok&&RT.ok())||(RT.teacher&&RT.teacher()))',
          )
          .replace(
            /function pwaAsk\(([^)]*)\)\s*\{/,
            'function pwaAsk($1){ if(document.documentElement.classList.contains("sq-embed"))return;',
          ),
      );
    if (entry === 'rt-engine.js') data = Buffer.from(adaptStudentRegistration(data.toString()));
    if (entry === 'rt-engine.js') requireClosedRules(data.toString());
    fs.writeFileSync(path.join(out, entry), data);
  }
fs.cpSync(path.join(root, 'fayllar'), path.join(out, 'fayllar'), { recursive: true });
fs.copyFileSync(path.join(app, 'scripts/legacy-bridge.js'), path.join(out, 'bridge.js'));
fs.copyFileSync(path.join(app, 'scripts/live-player.js'), path.join(out, 'live-player.js'));
fs.copyFileSync(path.join(app, 'scripts/native-engine.js'), path.join(out, 'native-engine.js'));
fs.copyFileSync(path.join(app, 'scripts/legacy-demo.js'), path.join(out, 'demo-guard.js'));
fs.copyFileSync(path.join(app, 'scripts/legacy-points.js'), path.join(out, 'points-guard.js'));
fs.copyFileSync(path.join(app, 'scripts/legacy-embed.js'), path.join(out, 'embed.js'));
fs.copyFileSync(path.join(app, 'scripts/legacy-rt-auth.js'), path.join(out, 'rt-auth.js'));
fs.copyFileSync(path.join(app, 'scripts/legacy-embed.css'), path.join(out, 'embed.css'));
// Existing installed legacy workers cache versioned engine files indefinitely.
// Version the adapted copy by its actual content, rather than the source engine's hash.
const engineVersion = createHash('sha256')
  .update(fs.readFileSync(path.join(out, 'rt-engine.js')))
  .digest('hex')
  .slice(0, 10);
for (const file of fs.readdirSync(out).filter((name) => name.endsWith('.html'))) {
  const html = path.join(out, file);
  fs.writeFileSync(
    html,
    fs
      .readFileSync(html, 'utf8')
      .replace(/rt-engine\.js\?v=[a-f0-9]+/g, 'rt-engine.js?v=' + engineVersion),
  );
}
/* 📚 Fanlar: config.json «courses» dagi birinchi fan — asosiy (Tadbirkorlik asoslari): uning mavzulari «topics» da,
   ball, reyting va «Mavzular holati» shu ro'yxat bilan ishlaydi. Qolgan fanlar («course» maydoni bor mavzular) —
   «more» da: ular asosiy fan hisob-kitoblariga aralashmaydi. closed: true — fan hali tayyorlanmoqda: talabalarga
   ko'rinmaydi, faqat o'qituvchi va administrator ko'radi (lib/seed.ts extraCourses). */
const mainCourse = config.courses?.[0]?.id;
const ofMain = (t) => !t.course || t.course === mainCourse;
const stripNo = (title) => uzQuotes(title).replace(/^[A-Z]+\d+\s*·\s*/, '');
const catalog = {
  // ⚡ dars dvigatelining versiyasi: sayt uni oldindan yuklaydi (components/lesson.tsx)
  engine: engineVersion,
  manualPts: config.manualPts || 2,
  courses: config.courses,
  more: (config.courses || []).slice(1).map((c) => ({
    id: c.id,
    icon: c.icon || '📘',
    title: uzQuotes(c.title),
    description: uzQuotes(c.desc || ''),
    category: uzQuotes(c.category || 'Kurs'),
    closed: !!c.closed,
    // 💳 pullik: hammaga ko'rinadi, darslarni faqat administrator va u ruxsat berganlar ochadi
    paid: !!c.paid,
    ...(c.entry ? { entry: uzQuotes(c.entry) } : {}),
    blocks: (c.blocks || []).map(([title, ids], i) => ({
      id: c.id + '-' + (i + 1),
      title: uzQuotes(title),
      topics: ids,
    })),
    topics: config.topics
      .filter((t) => t.course === c.id)
      .map((t) => ({
        id: t.id,
        title: stripNo(t.title),
        file: t.file,
        slides: t.slides,
        quiz: t.quiz,
        test: testCount[t.id] || 0,
        ...(t.video ? { video: t.video } : {}),
        ...(t.pdf ? { pdf: t.pdf } : {}),
        // ⏳ fayli hali yo'q — dars tayyorlanmoqda (ro'yxatda rejasi bilan ko'rinadi, ochilmaydi)
        ...(t.file ? {} : { draft: true }),
        ...(t.kind === 'exam' ? { exam: true } : {}),
        ...(t.plan
          ? {
              plan: {
                hours: uzQuotes(t.plan.hours || ''),
                about: uzQuotes(t.plan.about || ''),
                task: uzQuotes(t.plan.task || ''),
                result: uzQuotes(t.plan.result || ''),
              },
            }
          : {}),
      })),
  })),
  topics: config.topics.filter(ofMain).map((t) => ({
    id: t.id,
    title: uzQuotes(t.title),
    file: t.file,
    slides: t.slides,
    quiz: t.quiz,
    // 🎨 O'qituvchi baholaydigan topshiriq ulushi (8-mavzu logotipi — 25): test 50 o'rniga (50 − task) ball beradi.
    ...(t.task ? { task: t.task } : {}),
    // Taqdimotdagi test savollari soni (0 — test o'rniga krossvord yoki masala).
    test: testCount[t.id] || 0,
    pdf: t.pdf,
    // 🎬 animatsion video (fayllar/video/M<N>.mp4, yonida .vtt va .jpg) — dars oynasidagi «Video» tugmasi
    ...(t.video ? { video: t.video } : {}),
    open: t.open,
    read: !!t.read,
    lim: !!t.lim,
    // O'qituvchi belgilagan boshlang'ich umumiy holat (lock/read/open) — legacy-access.ts accessMode.
    ...(t.mode ? { mode: t.mode, modeAt: t.modeAt } : {}),
  })),
  teacherH: config.teacherH,
  // 🎓 Sertifikatdagi fan o'qituvchisi (yakuniy testdan o'tganlarga)
  teacherName: String(config.teacherName || ''),
  // 🎓 Ro'yxatdan o'tishdagi «Guruhingiz» tanlovi (talaba ro'yxatda yo'q guruhni o'zi ham yoza oladi).
  groups: (config.groups || []).map(String),
  databaseURL: config.fbWeb.databaseURL || config.firebase.url,
  projectId: config.fbWeb.projectId,
};
fs.writeFileSync(path.join(app, 'lib/catalog.generated.json'), JSON.stringify(catalog, null, 2));
fs.writeFileSync(
  path.join(app, 'lib/topic-quiz.generated.json'),
  JSON.stringify(
    Object.fromEntries(catalog.topics.filter((t) => banks[t.id]).map((t) => [t.id, banks[t.id]])),
  ),
);
fs.writeFileSync(
  path.join(app, 'lib/topic-outline.generated.json'),
  JSON.stringify(
    Object.fromEntries(
      Object.entries(outline).map(([id, t]) => [
        id,
        t.en.some(Boolean) ? { uz: t.uz.map(uzQuotes), en: t.en } : { uz: t.uz.map(uzQuotes) },
      ]),
    ),
  ),
);
fs.writeFileSync(path.join(app, 'lib/lesson-text.generated.json'), JSON.stringify(slideText));
/* 📖 Kutubxona: PDF kitoblarni sayt ichida ko'rsatish uchun pdf.js (eski brauzerlar ham — «legacy» to'plami).
   Saytga alohida fayl bo'lib qo'yiladi va faqat kitob ochilganda yuklanadi (components/book-reader.tsx). */
const pdfjs = path.join(app, 'node_modules/pdfjs-dist/legacy/build'),
  pdfOut = path.join(app, 'public/pdfjs');
fs.mkdirSync(pdfOut, { recursive: true });
for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs'])
  fs.copyFileSync(path.join(pdfjs, f), path.join(pdfOut, f));
console.log('Copied existing lessons without changing source content or database records.');
