/* 🏅 Mustaqil (UZCLOUD) rejim: taqdimot dvigateli Firebase o'rniga saytning o'z serveriga yozadi.
   Dvigatel (rt-engine.js) o'zgarmaydi: u avvalgidek «baza»dan students/<id> ni o'qiydi va ballni shunga yozadi, bu
   yordamchi esa o'sha so'rovlarni ushlab, ota sahifa bergan holatdan javob beradi va mavzu yozuvini
   /api/lesson-points ga yuboradi. Umumiy ballni server o'zi hisoblaydi (lib/unistay/lesson-score.ts).
   Faqat ?sqPg=1 bilan ochilgan dars oynasida ishlaydi (components/lesson.tsx), boshqa joyda hech narsa qilmaydi. */
(function () {
  if (window.parent === window || new URLSearchParams(location.search).get('sqPg') !== '1') return;
  var state = null;
  try {
    state = window.parent.__sqLessonPoints;
  } catch (_) {}
  if (!state || !state.student) return;
  var BASE = 'https://ball.unistay.invalid',
    me = state.student,
    lesson = state.lesson,
    record = state.record,
    access = state.access || {},
    send = window.fetch.bind(window);

  /* Brauzer xotirasi har foydalanuvchiga alohida: bitta kompyuterda ikki kishi ishlasa, boshlangan test va natija
     aralashmaydi. Test yarim yo'lda sahifa yangilansa, javoblar saqlanib qoladi. */
  var real = null;
  try {
    real = window.localStorage;
    real.getItem('x');
  } catch (_) {
    real = null;
  }
  var prefix = 'us:' + me.id + ':';
  function area(store) {
    var memory = new Map();
    return {
      getItem: function (k) {
        if (!store) return memory.has(k) ? memory.get(k) : null;
        try {
          return store.getItem(prefix + k);
        } catch (_) {
          return null;
        }
      },
      setItem: function (k, v) {
        if (!store) memory.set(k, String(v));
        else store.setItem(prefix + k, String(v));
      },
      removeItem: function (k) {
        if (!store) memory.delete(k);
        else store.removeItem(prefix + k);
      },
      clear: function () {
        memory.clear();
      },
      key: function (i) {
        return Array.from(memory.keys())[i] || null;
      },
      get length() {
        return memory.size;
      },
    };
  }
  Object.defineProperty(window, 'localStorage', { value: area(real) });
  Object.defineProperty(window, 'sessionStorage', { value: area(null) });
  function profile() {
    return {
      id: me.id,
      name: me.name,
      surname: '',
      group: me.group || '',
      learnerType: 'university',
      status: 'ok',
      at: 1,
    };
  }
  window.localStorage.setItem('terdu_student', JSON.stringify(profile()));
  window.localStorage.setItem('terdu_acc', JSON.stringify(access));

  var cfg;
  Object.defineProperty(window, 'RT_CFG', {
    configurable: true,
    get: function () {
      return cfg;
    },
    set: function (v) {
      v.firebase = { url: BASE };
      v.fbWeb = null;
      v.teacherH = '';
      v.maintenance = { on: false };
      v.reopen = {};
      cfg = v;
    },
  });

  function answer(value) {
    return Promise.resolve(
      new Response(JSON.stringify(value === undefined ? null : value), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  }
  var loadedAt = +state.loadedAt || Date.now();
  /** Yozuv: dars ochilganda ota sahifa bergan holat, keyin (dvigatel daqiqada bir so'raydi) — serverdan. */
  function load() {
    if (Date.now() - loadedAt < 50000) return Promise.resolve();
    return send('/api/lesson-points?lesson=' + encodeURIComponent(lesson), { cache: 'no-store' })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (v) {
        if (!v || !v.record) return;
        loadedAt = Date.now();
        record = v.record;
        access = v.access || {};
      })
      .catch(function () {});
  }

  /* Yuborish: bir vaqtda bitta so'rov; kutayotgan yangi yozuv eskisini almashtiradi (dvigatel har safar mavzuning
     to'liq holatini beradi). Tarmoq uzilsa — 10 soniyadan keyin qayta. */
  var waiting = null,
    busy = false,
    retry = 0;
  function topicData(patch) {
    var out = {},
      head = 'prog/' + lesson + '/';
    Object.keys(patch).forEach(function (k) {
      if (k.indexOf(head) !== 0) return;
      var p = k.slice(head.length).split('/');
      if (/^(sl|ac|nw|tm)$/.test(p[0]) && p.length === 2)
        (out[p[0]] = out[p[0]] || {})[p[1]] = +patch[k] || 0;
      else if (/^(qa|f)$/.test(p[0]) && p.length === 1) out[p[0]] = +patch[k] || 0;
    });
    return out;
  }
  function push(leaving) {
    if (!waiting || (busy && !leaving)) return;
    var data = waiting;
    waiting = null;
    busy = true;
    clearTimeout(retry);
    send('/api/lesson-points', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lesson: lesson, data: data }),
      keepalive: true,
      cache: 'no-store',
    })
      .then(function (r) {
        busy = false;
        if (r.status >= 500) throw new Error('retry');
        if (r.ok)
          r.json().then(function (v) {
            if (v && v.saved)
              window.parent.postMessage(
                { source: 'studyquest-legacy', type: 'points', topic: lesson, points: v.points },
                location.origin,
              );
          });
        push(false);
      })
      .catch(function () {
        busy = false;
        waiting = waiting || data;
        retry = setTimeout(function () {
          push(false);
        }, 10000);
      });
  }
  addEventListener('pagehide', function () {
    push(true);
  });

  function database(path, options) {
    var method = String((options && options.method) || 'GET').toUpperCase(),
      own = '/students/' + me.id;
    path = path.replace(/\?.*$/, '');
    if (method === 'GET') {
      if (path === '/students.json') {
        var all = {};
        all[me.id] = true;
        return answer(all);
      }
      if (path === own + '/status.json') return answer('ok');
      if (path === own + '.json')
        return load().then(function () {
          return answer(record);
        });
      if (path === '/meta/access.json')
        return load().then(function () {
          return answer(access);
        });
      return answer(null);
    }
    if (method === 'PATCH' && path === own + '.json') {
      try {
        waiting = topicData(JSON.parse(options.body));
        push(false);
      } catch (_) {}
      return answer({});
    }
    // boshqa yozuvlar (chat, avatar, e'lon ...) bu rejimda taqdimot ichidan qilinmaydi
    return answer(null);
  }
  window.fetch = function (url, options) {
    var u = String((url && url.url) || url);
    if (u.indexOf(BASE + '/') === 0) return database(u.slice(BASE.length), options);
    if (/firebaseio|firebasedatabase|identitytoolkit|securetoken|firebaseapp|googleapis/.test(u))
      return Promise.reject(new Error('Bu rejimda tashqi baza yo‘q'));
    return send(url, options);
  };
})();
