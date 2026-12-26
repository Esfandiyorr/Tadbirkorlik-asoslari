'use client';
import { useRef, useState } from 'react';
import {
  BadgeCheck,
  Circle,
  CircleCheck,
  ExternalLink,
  FileText,
  Lock,
  Paperclip,
  Pencil,
  Plus,
  Send,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Confirm } from '../admin/kit';
import { ItemForm, ProfileForm } from './forms';
import { Oops, PASSPORT_API, StateMark, useAct, useWords, type Mine } from './common';
import { fillWords } from '@/lib/passport-text';
import {
  dayDot,
  FILL_STEPS,
  fillOf,
  hasField,
  ITEM_KINDS,
  LIMITS,
  periodText,
  PROOF_TYPES,
  shown,
  usedContacts,
  type ItemKind,
  type PassportItem,
} from '@/lib/passport';

/* 🗂 19: «Yozuvlarim» — ikkita alohida ro'yxat: UniStay'ning o'z manbasidan kelgani (sertifikat, kurs, yutuq) va odam
   o'zi kiritgani. Har yozuvda kim tasdiqlagani yozilgan. */
export function Entries({ mine }: { mine: Mine }) {
  const [edit, setEdit] = useState<{ kind: ItemKind; item?: PassportItem } | null>(null);
  const [profile, setProfile] = useState(false);
  return (
    <div className="pp-cols">
      <div className="pp-main">
        <About mine={mine} onEdit={() => setProfile(true)} />
        <Own mine={mine} onEdit={(kind, item) => setEdit({ kind, item })} />
        <Platform mine={mine} />
      </div>
      <aside className="pp-side">
        <Fill mine={mine} />
        <Learning mine={mine} />
      </aside>
      {profile && <ProfileForm mine={mine} onClose={() => setProfile(false)} />}
      {edit && (
        <ItemForm mine={mine} kind={edit.kind} item={edit.item} onClose={() => setEdit(null)} />
      )}
    </div>
  );
}

function About({ mine, onEdit }: { mine: Mine; onEdit: () => void }) {
  const { L, W } = useWords();
  const p = mine.view.profile;
  const contacts = usedContacts(p);
  return (
    <section className="panel pp-about">
      <header>
        <div>
          <h2>{p.name || mine.view.name}</h2>
          {p.headline && <p>{p.headline}</p>}
        </div>
        <Button size="sm" variant="outline" onClick={onEdit}>
          <Pencil size={15} aria-hidden="true" />
          {L('Tahrirlash', 'Edit', 'Изменить', 'passport.edit.button')}
        </Button>
      </header>
      {p.about ? (
        <p className="pf-text">{p.about}</p>
      ) : (
        <p className="muted">
          {L(
            'O‘zingiz haqingizda 2–3 gap yozing: nima qila olasiz va nima qidiryapsiz.',
            'Write 2–3 sentences about yourself: what you can do and what you are looking for.',
            'Напишите 2–3 предложения о себе: что умеете и что ищете.',
            'passport.write-about-yourself.empty',
          )}
        </p>
      )}
      {contacts.length > 0 && (
        <>
          <ul className="pf-contacts">
            {contacts.map((k) => (
              <li key={k}>
                <span>{W.contact[k]}:</span> <b>{p[k]}</b>
              </li>
            ))}
          </ul>
          <p className="pp-note">
            <Lock size={16} aria-hidden="true" />
            {L(
              'Aloqa ma’lumotini faqat siz ko‘rasiz. CV yoki havolaga o‘zingiz belgilasangiz qo‘shiladi.',
              'Only you see the contact details. They go into a CV or a link only if you tick them.',
              'Контакты видите только вы. В CV или ссылку они попадут, только если вы их отметите.',
              'passport.contacts-private.text',
            )}
          </p>
        </>
      )}
    </section>
  );
}

/* ---------- ✍️ o'zi kiritgani ---------- */
function Own({
  mine,
  onEdit,
}: {
  mine: Mine;
  onEdit: (kind: ItemKind, item?: PassportItem) => void;
}) {
  const { L, W } = useWords();
  const { items } = mine.view;
  const kinds = ITEM_KINDS.filter((k) => items.some((i) => i.kind === k));
  const full = items.length >= LIMITS.items;
  return (
    <section className="panel pp-own">
      <h2>
        {L('O‘zim qo‘shganlarim', 'Added by me', 'Добавлено мной', 'passport.added-by-me.title')}
      </h2>
      <p className="muted">
        {L(
          'Bu yozuvlar «O‘zi kiritgan» deb ko‘rinadi. Hujjat qo‘shib, tekshiruvga yuborsangiz va xodim tasdiqlasa — «UniStay tasdiqlagan» bo‘ladi.',
          'These entries show as “Self-reported”. Add a document and send it for checking: once a staff member confirms it, it shows as “Confirmed by UniStay”.',
          'Эти записи показываются как «Указано владельцем». Добавьте документ и отправьте на проверку: после подтверждения сотрудником появится «Подтверждено UniStay».',
          'passport.how-entries-confirmed.text',
        )}
      </p>
      {full ? (
        <p className="pp-note" role="status">
          {L(
            'Yozuvlar soni to‘ldi: {n} ta. Yangi yozuv uchun birortasini o‘chiring.',
            'You have reached the limit of {n} entries. Delete one to add another.',
            'Достигнут предел: {n} записей. Удалите одну, чтобы добавить новую.',
            'passport.entries-limit.text',
            { n: LIMITS.items },
          )}
        </p>
      ) : (
        <div
          className="pp-add"
          role="group"
          aria-label={L(
            'Yozuv qo‘shish',
            'Add an entry',
            'Добавить запись',
            'passport.add-entry.aria',
          )}
        >
          {ITEM_KINDS.map((k) => (
            <button key={k} type="button" onClick={() => onEdit(k)}>
              <Plus size={16} aria-hidden="true" />
              {W.kind[k]}
            </button>
          ))}
        </div>
      )}
      {kinds.map((k) => (
        <div className="pp-group" key={k}>
          <h3>{W.section[k]}</h3>
          <ul>
            {items
              .filter((i) => i.kind === k)
              .map((i) => (
                <Item key={i.id} i={i} mine={mine} onEdit={() => onEdit(k, i)} />
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
function Item({ i, mine, onEdit }: { i: PassportItem; mine: Mine; onEdit: () => void }) {
  const { toast } = useApp();
  const { L, W } = useWords();
  const act = useAct(mine);
  const [ask, setAsk] = useState<'' | 'drop' | 'send'>('');
  const input = useRef<HTMLInputElement>(null);
  const d = i.data;
  const when = periodText(d, W.now);
  const locked = i.state === 'sent';
  const canFile = hasField(i.kind, 'file');
  const upload = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > LIMITS.file)
      return act.setError(
        L(
          'Fayl 5 MB dan oshmasin.',
          'The file must be under 5 MB.',
          'Файл должен быть не больше 5 МБ.',
          'passport.file-too-big.text',
        ),
      );
    const form = new FormData();
    form.set('input', JSON.stringify({ op: 'file', id: i.id }));
    form.set('file', f);
    if (await act.run(form))
      toast(
        L(
          'Hujjat qo‘shildi',
          'Document added',
          'Документ добавлен',
          'passport.document-added.message',
        ),
      );
  };
  return (
    <li className="pp-item" data-state={i.state}>
      <div className="pp-item-top">
        <b>{d.title}</b>
        {d.level && <span>{W.levelText(d.level)}</span>}
        <StateMark state={shown(i.state)} />
      </div>
      {(d.org || when) && <span>{[d.org, when].filter(Boolean).join(' · ')}</span>}
      {d.text && <p className="pf-text">{d.text}</p>}
      {d.link && (
        <a href={d.link} target="_blank" rel="noopener noreferrer">
          {d.link.replace(/^https?:\/\//, '')}
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      )}
      {i.state === 'back' && (
        <p className="pp-back" role="status">
          {L('Qaytarilgan', 'Returned', 'Возвращено', 'passport.returned.text')}: {i.note}
        </p>
      )}
      {i.file && (
        <span className="pp-file">
          <a
            href={PASSPORT_API + '?file=' + encodeURIComponent(i.file.id)}
            target="_blank"
            rel="noreferrer"
          >
            <Paperclip size={15} aria-hidden="true" />
            {i.file.name}
          </a>
          {!locked && (
            <button
              type="button"
              disabled={act.busy}
              onClick={() => void act.run({ op: 'unfile', id: i.id })}
            >
              {L('Olib tashlash', 'Remove', 'Убрать', 'passport.remove-document.button')}
            </button>
          )}
        </span>
      )}
      <div className="pp-item-acts">
        {locked ? (
          <button
            type="button"
            disabled={act.busy}
            onClick={() => void act.run({ op: 'unsend', id: i.id })}
          >
            <Undo2 size={15} aria-hidden="true" />
            {L(
              'Tekshiruvdan qaytarib olish',
              'Take back',
              'Отозвать с проверки',
              'passport.take-back.button',
            )}
          </button>
        ) : (
          <>
            <button type="button" onClick={onEdit}>
              <Pencil size={15} aria-hidden="true" />
              {L('Tahrirlash', 'Edit', 'Изменить', 'passport.edit-entry.button')}
            </button>
            {canFile && !i.file && (
              <button type="button" disabled={act.busy} onClick={() => input.current?.click()}>
                <Paperclip size={15} aria-hidden="true" />
                {L(
                  'Hujjat qo‘shish',
                  'Add a document',
                  'Добавить документ',
                  'passport.add-document.button',
                )}
              </button>
            )}
            {i.file && i.state !== 'ok' && (
              <button type="button" className="is-main" onClick={() => setAsk('send')}>
                <Send size={15} aria-hidden="true" />
                {L(
                  'Tekshiruvga yuborish',
                  'Send for checking',
                  'Отправить на проверку',
                  'passport.send-check.button',
                )}
              </button>
            )}
            <button type="button" className="is-drop" onClick={() => setAsk('drop')}>
              <Trash2 size={15} aria-hidden="true" />
              {L('O‘chirish', 'Delete', 'Удалить', 'passport.delete-entry.button')}
            </button>
          </>
        )}
      </div>
      {canFile && (
        <input
          ref={input}
          hidden
          type="file"
          accept={PROOF_TYPES.join(',')}
          aria-label={L(
            '{title}: hujjat fayli',
            '{title}: document file',
            '{title}: файл документа',
            'passport.document-file.aria',
            { title: d.title },
          )}
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      )}
      <Oops text={act.error} />
      {ask === 'send' && (
        <Confirm
          title={L(
            'Tekshiruvga yuborilsinmi?',
            'Send for checking?',
            'Отправить на проверку?',
            'passport.send-check.title',
          )}
          text={L(
            'UniStay xodimi hujjatni ochib, yozuv bilan solishtiradi. Qaror chiqqach, hujjat unga yana yopiladi. Tekshiruv paytida yozuv o‘zgarmaydi, keyin matnni o‘zgartirsangiz — tasdiq bekor bo‘ladi.',
            'A UniStay staff member opens the document and compares it with the entry. After the decision the document is closed to them again. The entry cannot change during the check, and editing it later removes the confirmation.',
            'Сотрудник UniStay откроет документ и сравнит с записью. После решения документ снова закроется для него. Во время проверки запись не меняется, а если изменить её позже — подтверждение снимется.',
            'passport.send-check-explained.text',
          )}
          yes={L('Yuborish', 'Send', 'Отправить', 'passport.send.button')}
          no={L('Bekor qilish', 'Cancel', 'Отмена', 'passport.cancel.button')}
          busy={act.busy}
          onClose={() => setAsk('')}
          onYes={async () => {
            const ok = await act.run({ op: 'send', id: i.id, v: i.v });
            setAsk('');
            if (ok)
              toast(
                L(
                  'Tekshiruvga yuborildi',
                  'Sent for checking',
                  'Отправлено на проверку',
                  'passport.sent-check.message',
                ),
              );
          }}
        />
      )}
      {ask === 'drop' && (
        <Confirm
          danger
          title={L(
            'Yozuv o‘chirilsinmi?',
            'Delete this entry?',
            'Удалить запись?',
            'passport.delete-entry.title',
          )}
          text={L(
            '«{title}» o‘chadi, hujjati bo‘lsa — u ham. CV va havoladan ham tushadi. Qaytarib bo‘lmaydi.',
            '“{title}” will be deleted, along with its document if it has one, and will disappear from your CVs and link. This cannot be undone.',
            'Запись «{title}» и её документ, если он есть, будут удалены, в том числе из CV и по ссылке. Вернуть нельзя.',
            'passport.delete-entry.text',
            { title: d.title },
          )}
          yes={L('O‘chirish', 'Delete', 'Удалить', 'passport.delete.button')}
          no={L('Bekor qilish', 'Cancel', 'Отмена', 'passport.cancel.button')}
          busy={act.busy}
          onClose={() => setAsk('')}
          onYes={async () => {
            if (!(await act.run({ op: 'drop', id: i.id }))) setAsk('');
          }}
        />
      )}
    </li>
  );
}

/* ---------- ✅ UniStay'dan ---------- */
function Platform({ mine }: { mine: Mine }) {
  const { lang } = useApp();
  const { L, W } = useWords();
  const { certs, courses, awards, lost } = mine.view;
  const none = !certs.length && !courses.length && !awards.length;
  return (
    <section className="panel pp-platform">
      <h2>
        <BadgeCheck size={20} aria-hidden="true" />
        {W.state.ok}
      </h2>
      <p className="muted">
        {none && !lost.length
          ? L(
              'Hozircha yo‘q. Kursni to‘liq o‘qisangiz yoki yakuniy testdan sertifikat olsangiz, ular shu yerda o‘zi paydo bo‘ladi.',
              'Nothing yet. Completed courses and certificates from final tests appear here by themselves.',
              'Пока ничего. Пройденные курсы и сертификаты за итоговый тест появятся здесь сами.',
              'passport.nothing-confirmed-yet.empty',
            )
          : L(
              'Sertifikat, kurs va yutuqlar o‘z bo‘limidan olinadi, ularni qo‘lda yozish kerak emas.',
              'Certificates, courses and achievements come from their own sections; no need to type them in.',
              'Сертификаты, курсы и достижения берутся из своих разделов, вводить их вручную не нужно.',
              'passport.taken-from-sections.text',
            )}
      </p>
      {lost.length > 0 && (
        <p className="pp-lost" role="alert">
          {L(
            'Bir qismi olinmadi.',
            'Some of it could not be loaded.',
            'Часть данных не загрузилась.',
            'passport.partly-lost.text',
          )}{' '}
          <button type="button" onClick={() => void mine.load()}>
            {L('Qayta urinish', 'Try again', 'Повторить', 'passport.retry-part.button')}
          </button>
        </p>
      )}
      {certs.length > 0 && (
        <div className="pp-group">
          <h3>{W.section.cert}</h3>
          <ul>
            {certs.map((c) => (
              <li className="pp-item" key={c.id} data-off={c.off ? true : undefined}>
                <div className="pp-item-top">
                  <b>{c.course}</b>
                  <span>{dayDot(c.at)}</span>
                </div>
                <a href={'#sertifikat/' + c.id}>{W.certNo(c.id)}</a>
                {!!c.off && (
                  <p className="pp-back">
                    {L(
                      'Bekor qilingan ({date}): CV va havolaga chiqmaydi.',
                      'Revoked ({date}): not shown in a CV or link.',
                      'Аннулирован ({date}): в CV и ссылку не попадает.',
                      'passport.certificate-revoked.text',
                      { date: dayDot(c.off) },
                    )}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {courses.length > 0 && (
        <div className="pp-group">
          <h3>{W.section.course}</h3>
          <ul>
            {courses.map((c) => (
              <li className="pp-item" key={c.id}>
                <a href={'#course/' + c.id}>{c.title}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {awards.length > 0 && (
        <div className="pp-group">
          <h3>{W.section.award}</h3>
          <ul className="pf-tags">
            {awards.map((a) => (
              <li key={a.id}>{a.name[lang === 'en' ? 1 : lang === 'ru' ? 2 : 0]}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* ---------- 📊 yon ustun ---------- */
function Fill({ mine }: { mine: Mine }) {
  const { L } = useWords();
  const { percent, done } = fillOf(mine.view);
  const words = fillWords(L);
  const left = FILL_STEPS.filter((k) => !done.includes(k));
  return (
    <section className="panel pp-fill">
      <h2>
        {L(
          'Pasport to‘ldirilishi',
          'Passport progress',
          'Заполнение паспорта',
          'passport.progress.title',
        )}
      </h2>
      {percent === null ? (
        <p className="muted">
          {L(
            'Kurs shart emas: istalgan banddan boshlang.',
            'No course needed: start with any item.',
            'Курс не нужен: начните с любого пункта.',
            'passport.start-anywhere.text',
          )}
        </p>
      ) : (
        <>
          <b className="pp-percent">{percent} %</b>
          <progress max={100} value={percent} aria-hidden="true" />
        </>
      )}
      {left.length ? (
        <ul>
          {left.map((k) => (
            <li key={k}>
              <Circle size={18} aria-hidden="true" />
              {words[k]}
            </li>
          ))}
        </ul>
      ) : (
        <p className="pp-full">
          <CircleCheck size={18} aria-hidden="true" />
          {L(
            'Hammasi to‘ldirilgan',
            'Everything is filled in',
            'Всё заполнено',
            'passport.all-filled.text',
          )}
        </p>
      )}
      <Button asChild>
        <a href="#pasport/cv">
          <FileText size={16} aria-hidden="true" />
          {L('CV tayyorlash', 'Make a CV', 'Создать CV', 'passport.make-cv.button')}
        </a>
      </Button>
    </section>
  );
}
function Learning({ mine }: { mine: Mine }) {
  const { L } = useWords();
  const x = mine.view.learning;
  if (!x) return null;
  return (
    <section className="panel pp-learning">
      <h2>
        {L('O‘qish natijam', 'My study results', 'Мои результаты', 'passport.study-results.title')}
      </h2>
      <dl>
        <div>
          <dt>{L('Umumiy ball', 'Total points', 'Всего баллов', 'passport.total-points.label')}</dt>
          <dd>{x.max ? `${x.points} / ${x.max}` : x.points}</dd>
        </div>
        <div>
          <dt>
            {L('O‘qilgan mavzular', 'Topics read', 'Прочитано тем', 'passport.topics-read.label')}
          </dt>
          <dd>
            {x.read} / {x.lessons}
          </dd>
        </div>
      </dl>
      <p className="pp-note">
        <Lock size={16} aria-hidden="true" />
        {L(
          'Ball, baho va guruh CV’ga ham, havolaga ham chiqmaydi.',
          'Points, grades and your group never go into a CV or a link.',
          'Баллы, оценки и группа не попадают ни в CV, ни в ссылку.',
          'passport.points-stay-private.text',
        )}
      </p>
    </section>
  );
}
