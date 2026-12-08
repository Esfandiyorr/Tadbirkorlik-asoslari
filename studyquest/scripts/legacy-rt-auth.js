/* 🔐 Arena bazasi faqat platforma kaliti bilan ochiladi (lib/rt-auth.ts, lib/server/rt-token.ts). Platforma ichida
   ochilgan eski sahifalar (arena o'yinlari, jonli test) bazaning arena bo'limiga so'roviga kalitni ota sahifadan
   (window.__sqRtAuth) olib `?auth=` qilib qo'shadi. Kalit bo'lmasa (demo, mehmon kaliti olinmadi) — so'rov o'zgarmaydi. */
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
