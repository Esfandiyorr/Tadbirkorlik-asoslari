'use client';
import { useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { dueText, tr } from '@/lib/points';
import { ImagePick } from '../image-pick';
import { SitePicture, openSiteImageEditor } from '../site-content';
import { visualPath } from '@/lib/site-visuals';
import type { Vars } from '@/lib/cms/runtime';
import { useNews, when, gameName, markLocalSeen } from '../announcements';

/** Administrator → «📢 E'lonlar»: e'lon qo'shish/o'chirish va jonli test holati. */
export function NewsAdmin({ openCourseControls }: { openCourseControls?: () => void }) {
  const { request, lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { data: d, now, setNews } = useNews();
  const [form, setForm] = useState({ h: '', t: '', link: '', until: '', pop: true, push: true }),
    [image, setImage] = useState<Blob | null>(null),
    [busy, setBusy] = useState('');
  // 📲 belgining boshlang'ich holati — «🔔 Bildirishnomalar» bo'limidagi «Yangi e'lon» sozlamasidan
  useEffect(() => {
    let live = true;
    request('/api/platform?view=pushAdmin')
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => {
        if (live && v?.auto && typeof v.auto.news === 'boolean')
          setForm((f) => ({ ...f, push: v.auto.news }));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [request]);
  async function send(input: Record<string, unknown>, key: string, done: string) {
    setBusy(key);
    try {
      const r = await request('/api/platform', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'news', input }),
        }),
        v = await r.json();
      if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message);
      // o'zi joylagan e'lon administratorning o'ziga katta oynada chiqmasin
      if (v.id) markLocalSeen(v.id);
      setNews(v.news || []);
      toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    } finally {
      setBusy('');
    }
  }
  /** Rasmli e'lon — bitta so'rovda (e'lon + rasm; bildirishnoma ham rasm bilan ketadi). */
  async function sendWithImage(input: Record<string, unknown>, img: Blob, done: string) {
    setBusy('add');
    try {
      const body = new FormData();
      body.set('input', JSON.stringify(input));
      body.set('file', img, 'elon.' + (img.type.split('/')[1] || 'png'));
      const r = await request('/api/site/news', { method: 'POST', body }),
        v = await r.json();
      if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message || 'Rasm yuklanmadi');
      if (v.id) markLocalSeen(v.id);
      setNews(v.news || []);
      toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    } finally {
      setBusy('');
    }
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    // «Muddat» — shu kun oxirigacha (Toshkent vaqti).
    const until = form.until ? Date.parse(form.until + 'T23:59:59+05:00') : undefined;
    const input = {
      op: 'add',
      t: form.t.trim(),
      ...(form.h.trim() ? { h: form.h.trim() } : {}),
      ...(form.link.trim() ? { link: form.link.trim() } : {}),
      ...(until ? { until } : {}),
      ...(form.pop ? { pop: true } : {}),
      push: form.push,
    };
    const done = '📢 ' + L('E’lon joylandi', 'Announcement posted', 'Объявление опубликовано');
    const ok = image ? await sendWithImage(input, image, done) : await send(input, 'add', done);
    if (ok) {
      setForm({ h: '', t: '', link: '', until: '', pop: form.pop, push: form.push });
      setImage(null);
    }
  }
  const g = d?.live,
    n = now();
  return (
    <section className="panel news-manage">
      <div className="section-heading">
        <div>
          <h2>
            <Megaphone size={20} /> {L('E’lonlar', 'Announcements', 'Объявления')}
          </h2>
          <p className="muted">
            {L(
              'E’lonlar yon menyudagi «📢 E’lonlar» oynasida chiqadi va har 10 soniyada almashadi. Matn uzun bo‘lsa, oynada qisqartirib ko‘rsatiladi — foydalanuvchi e’lonni bosib to‘liq o‘qiydi. Keyingi jonli test u yerda o‘zi ko‘rinadi.',
              'Announcements appear in the “📢 News” box in the side menu and change every 10 seconds. Long texts are shortened there — users click an announcement to read all of it. The next live quiz is shown there automatically.',
              'Объявления показываются в окне «📢 Объявления» в боковом меню и меняются каждые 10 секунд. Длинный текст пользователь открывает нажатием. Ближайший живой тест показывается там автоматически.',
            )}
          </p>
        </div>
      </div>
      <div className="news-admin-live">
        <b>⚡ {L('Jonli test', 'Live quiz', 'Живой тест')}:</b>{' '}
        {g
          ? gameName(g, lang) +
            ' · ' +
            when(g.start, lang, n) +
            (g.type === 'quiz'
              ? ' · ' + (g.nq || 10) + ' ' + L('ta savol', 'questions', 'вопросов')
              : '')
          : L('hozircha rejalashtirilmagan', 'not scheduled yet', 'пока не запланирован')}
        <small>
          {L(
            'Rejalashtirish va savollar banki: O‘qituvchi → «Kursni boshqarish» → 🔑 O‘qituvchi → ⚡ Jonli test.',
            'Scheduling and the question bank: Teacher → “Course controls” → 🔑 Teacher → ⚡ Live quiz.',
            'Расписание и банк вопросов: Преподаватель → «Управление предметом» → 🔑 Преподаватель → ⚡ Живой тест.',
          )}
        </small>
        {openCourseControls && (
          <Button size="sm" variant="outline" onClick={openCourseControls}>
            {L('Jonli testni boshqarish', 'Manage the live quiz', 'Управлять живым тестом')}
          </Button>
        )}
      </div>
      <form className="news-admin-form" onSubmit={(e) => void add(e)}>
        <input
          className="input"
          maxLength={60}
          value={form.h}
          onChange={(e) => setForm({ ...form, h: e.target.value })}
          aria-label={L('Sarlavha', 'Title', 'Заголовок')}
          placeholder={L('Sarlavha (ixtiyoriy)', 'Title (optional)', 'Заголовок (необязательно)')}
        />
        <textarea
          className="input"
          required
          minLength={2}
          maxLength={1500}
          rows={4}
          value={form.t}
          onChange={(e) => setForm({ ...form, t: e.target.value })}
          aria-label={L('E’lon matni', 'Announcement text', 'Текст объявления')}
          placeholder={L(
            'E’lon matni (1500 belgigacha; uzun matnni foydalanuvchi bosib to‘liq o‘qiydi)',
            'Announcement text (up to 1500 characters; users click to read long texts)',
            'Текст объявления (до 1500 символов)',
          )}
        />
        <div className="news-admin-row">
          <input
            className="input"
            maxLength={300}
            value={form.link}
            onChange={(e) => setForm({ ...form, link: e.target.value })}
            aria-label={L('Havola', 'Link', 'Ссылка')}
            placeholder={L(
              'Havola: https://… yoki #ranking (ixtiyoriy)',
              'Link: https://… or #ranking (optional)',
              'Ссылка: https://… или #ranking (необязательно)',
            )}
          />
          <label>
            <span>{L('Ko‘rinadi:', 'Visible until:', 'Показывать до:')}</span>
            <input
              className="input"
              type="date"
              value={form.until}
              onChange={(e) => setForm({ ...form, until: e.target.value })}
              aria-label={L('Qaysi kungacha ko‘rinadi', 'Visible until', 'Показывать до')}
            />
          </label>
        </div>
        <ImagePick
          value={image}
          onChange={setImage}
          hint={L(
            'Rasm e’lonlar oynasida, katta oynada va telefondagi bildirishnomada (Android, kompyuter) chiqadi.',
            'The picture appears in the news box, the big window and in phone notifications (Android, desktop).',
            'Картинка видна в окне объявлений, в большом окне и в уведомлении на телефоне (Android, компьютер).',
          )}
        />
        <label className="news-admin-pop">
          <input
            type="checkbox"
            checked={form.pop}
            onChange={(e) => setForm({ ...form, pop: e.target.checked })}
          />
          <span>
            📣{' '}
            {L(
              'Saytga kirganda hammaga katta oynada ko‘rsatish — «O‘qildi» bosilgach boshqa chiqmaydi',
              'Show it to everyone in a big window when they open the site — it stops after they press “Read”',
              'Показать всем в большом окне при входе — после «Прочитано» больше не появится',
            )}
          </span>
        </label>
        <label className="news-admin-pop">
          <input
            type="checkbox"
            checked={form.push}
            onChange={(e) => setForm({ ...form, push: e.target.checked })}
          />
          <span>
            📲{' '}
            {L(
              'Telefonlarga ham yuborilsin — bildirishnomani yoqqan foydalanuvchilar va o‘qituvchilarga',
              'Also send to phones — to users and teachers who turned notifications on',
              'Отправить и на телефоны — тем, кто включил уведомления',
            )}
          </span>
        </label>
        <Button type="submit" disabled={busy === 'add' || form.t.trim().length < 2}>
          <Plus size={15} /> {L('E’lon joylash', 'Post', 'Опубликовать')}
        </Button>
      </form>
      <ul className="news-admin-list">
        {(d?.news || []).map((x) => (
          <li key={x.id}>
            <SitePicture
              className="news-admin-img"
              imageKey={visualPath('news', x.id)}
              original={x.img}
            />
            <span>
              {x.h && <b>{x.h}</b>}
              <span>{x.t}</span>
              <small>
                {x.pop ? '📣 ' : ''}
                {dueText(x.at, lang, n).date}
                {x.until ? ' → ' + dueText(x.until, lang, n).date : ''}
                {x.link ? ' · ' + x.link : ''}
              </small>
            </span>
            <span className="bo-row-btns">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  openSiteImageEditor(visualPath('news', x.id), {
                    shown: x.img,
                    label: x.h || x.t.slice(0, 80),
                  })
                }
              >
                {L('Rasm', 'Picture', 'Картинка')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!!busy}
                aria-label={L('O‘chirish', 'Delete', 'Удалить') + ': ' + (x.h || x.t.slice(0, 30))}
                onClick={() =>
                  void send(
                    { op: 'remove', id: x.id },
                    'rm' + x.id,
                    L('E’lon o‘chirildi', 'Deleted', 'Удалено'),
                  )
                }
              >
                <Trash2 size={14} />
              </Button>
            </span>
          </li>
        ))}
        {!d?.news?.length && (
          <li className="muted">
            {L('Hozircha e’lon yo‘q.', 'No announcements yet.', 'Объявлений пока нет.')}
          </li>
        )}
      </ul>
    </section>
  );
}
