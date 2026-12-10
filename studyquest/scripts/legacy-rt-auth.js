/* 🔐 Arena bazasi faqat platforma kaliti bilan ochiladi (lib/rt-auth.ts, lib/server/rt-token.ts). Platforma ichida
   ochilgan eski sahifalar (arena o'yinlari, jonli test) bazaning arena bo'limiga so'roviga kalitni ota sahifadan
   (window.__sqRtAuth) olib `?auth=` qilib qo'shadi. Kalit bo'lmasa (demo, mehmon kaliti olinmadi) — so'rov o'zgarmaydi. */
/* 🔐 Talabalar ro'yxati bazada hammaga ochiq o'qilmaydi: `GET …/students….json` so'rovlari saytning o'z serveriga
   (/api/legacy-db, lib/server/legacy-students.ts) yo'naltiriladi — u faqat ma'lum maydonlarni beradi. Yozish
   so'rovlari (PUT/PATCH/DELETE) avvalgidek bazaga ketadi va qoidalar bilan tekshiriladi. */
(function () {
  if (typeof window.fetch !== 'function') return;
  var send = window.fetch.bind(window),
    studentsUrl =
      /^https:\/\/[^/]+\.(?:firebasedatabase\.app|firebaseio\.com)\/(students(?:\/[^?#]*)?)\.json(?:\?([^#]*))?$/;
  window.fetch = function (u, o) {
    var method = String((o && o.method) || 'GET').toUpperCase(),
      m = typeof u === 'string' && method === 'GET' ? studentsUrl.exec(u) : null;
    if (!m) return send(u, o);
    var path;
    try {
      path = decodeURIComponent(m[1]);
    } catch (e) {
      return send(u, o);
    }
    var shallow = /(?:^|&)shallow=true(?:&|$)/.test(m[2] || '');
    return send('/api/legacy-db?p=' + encodeURIComponent(path) + (shallow ? '&shallow=1' : ''), {
      credentials: 'same-origin',
      cache: 'no-store',
    });
  };
})();
(function () {
  if (window.parent === window) return;
  var getTok;
  try {
    getTok = window.parent.__sqRtAuth;
  } catch (e) {}
  if (typeof getTok !== 'function' || typeof window.fetch !== 'function') return;
  var send = window.fetch.bind(window),
    arenaUrl = /^https:\/\/[^/]+\.(firebasedatabase\.app|firebaseio\.com)\/arena(\/|\.json)/;
  window.fetch = function (u, o) {
    if (typeof u !== 'string' || !arenaUrl.test(u) || /[?&]auth=/.test(u)) return send(u, o);
    return Promise.resolve(getTok()).then(
      function (t) {
        return send(
          t ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'auth=' + encodeURIComponent(t) : u,
          o,
        );
      },
      function () {
        return send(u, o);
      },
    );
  };
})();
