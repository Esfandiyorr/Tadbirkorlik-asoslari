'use client';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCheck, FileUp, ListChecks, RotateCcw, ShieldCheck, Undo2 } from 'lucide-react';
import { tr } from '@/lib/points';
import { useApp } from './provider';
import { navigate, settingsPath } from './nav';
import { Button } from './ui/button';
import { api, type ApiFailure } from './standalone-account';
import type { ImportView, Plan, PlanRow } from '@/lib/server/unistay/legacy-import';

/* 🗂 Mustaqil (UZCLOUD) rejim: administrator uchun «Eski akkauntlar importi» (modul `legacy-import`,
   app/api/legacy-import). Eksport fayli bo'laklab yuklanadi → moslash natijasi (bog'langan, nomzod, yangi, nizo,
   takroriy) → administrator nizolarni birma-bir hal qiladi → «Yozuvsiz sinov» (eski, yangi, takroriy, nizoli,
   yakuniy; guruhlar kesimida hisob, ball va fayl nazorat summasi) → parol va 2FA bilan tasdiq → yozish (uzilsa
   davom etadi) → solishtirish hisoboti. Kerak bo'lsa aynan shu partiya bekor qilinadi. */

type Detail = NonNullable<ImportView['batch']>;
type Row = Detail['rows'][number];
const PART = 4 * 1024 * 1024;
const OPEN = ['staged', 'applied'];

const mb = (n: number) =>
  n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const hex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

export function StandaloneImport() {
  const { data: site, lang } = useApp();
  const L = useCallback(
    (uz: string, en: string, ru: string) => tr(lang, uz, en, ru),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang],
  );
  const when = (ms: number | null | undefined) =>
    ms
      ? new Date(ms).toLocaleString(lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
          timeZone: 'Asia/Tashkent',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—';
  const [data, setData] = useState<ImportView | null>(null);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState('');
  const [mfa, setMfa] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState('');
  const [filter, setFilter] = useState('open');
  const [limit, setLimit] = useState(100);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState<'' | 'apply' | 'rollback'>('');
  const [result, setResult] = useState('');

  const load = useCallback(async (batch = 0) => {
    try {
      const v = await api<ImportView>('/api/legacy-import' + (batch ? '?batch=' + batch : ''));
      setData(v);
      setError('');
    } catch (e) {
      if ((e as ApiFailure).code === 'MFA_REQUIRED') setMfa(true);
      else setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void load(selected);
  }, [load, selected]);

  const act = async (body: Record<string, unknown>, ok?: (r: Record<string, unknown>) => void) => {
    setBusy(true);
    setNote('');
    try {
      const r = await api<Record<string, unknown>>('/api/legacy-import', 'POST', body);
      ok?.(r);
      await load(selected);
      return r;
    } catch (e) {
      setNote((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const uploadFile = async (file: File) => {
    setBusy(true);
    setNote('');
    try {
      const buf = await file.arrayBuffer();
      const sha256 = hex(await crypto.subtle.digest('SHA-256', buf));
      const uploadId = crypto.randomUUID();
      const parts = Math.max(1, Math.ceil(buf.byteLength / PART));
      for (let i = 0; i < parts; i++) {
        setProgress(`${i + 1} / ${parts}`);
        const r = await fetch('/api/legacy-import', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/octet-stream',
            'X-Upload-Id': uploadId,
            'X-Upload-Part': String(i),
          },
          body: buf.slice(i * PART, (i + 1) * PART),
          cache: 'no-store',
        });
        if (!r.ok)
          throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error);
      }
      setProgress(L('Tekshirilmoqda…', 'Checking…', 'Проверка…'));
      const r = await api<{ batch: number; duplicate: boolean }>('/api/legacy-import', 'POST', {
        action: 'finish',
        uploadId,
        parts,
        sha256,
      });
      setNote(
        r.duplicate
          ? L(
              `Bu fayl avval yuklangan — №${r.batch} partiya ochildi.`,
              `This file was already uploaded — batch #${r.batch} opened.`,
              `Этот файл уже загружен — открыта партия №${r.batch}.`,
            )
          : L(
              `Fayl qabul qilindi: №${r.batch} partiya.`,
              `File accepted: batch #${r.batch}.`,
              `Файл принят: партия №${r.batch}.`,
            ),
      );
      setSelected(r.batch);
      await load(r.batch);
    } catch (e) {
      setNote(
        (e as Error).message || L('Yuklab bo‘lmadi.', 'Upload failed.', 'Не удалось загрузить.'),
      );
    } finally {
      setProgress('');
      setBusy(false);
    }
  };

  const uploadRegistry = async (file: File) => {
    const csv = await file.text();
    await act({ action: 'registry', csv }, (r) => {
      const errs = (r.errors as string[]) || [];
      setNote(
        L(
          `Reyestr: ${r.rows} qator qabul qilindi`,
          `Registry: ${r.rows} rows accepted`,
          `Реестр: принято ${r.rows} строк`,
        ) + (errs.length ? ' · ' + errs.slice(0, 3).join('; ') : ''),
      );
    });
  };

  const reasonText = (r: string) =>
    ({
      namesake: L('ismdosh (bir nechta nomzod)', 'namesake (several candidates)', 'тёзки'),
      blocked: L('eski profil bloklangan', 'old profile blocked', 'профиль заблокирован'),
      unconfirmed: L('eski profil tasdiqlanmagan', 'old profile not confirmed', 'не подтверждён'),
      missing_group: L('guruh yo‘q', 'no group', 'нет группы'),
      missing_total: L('umumiy ball yo‘q', 'no total score', 'нет общего балла'),
      total_mismatch: L('umumiy ball mos emas', 'total does not match', 'общий балл не совпадает'),
      mismatch: L(
        'hisob va reyestr mos emas',
        'account and registry differ',
        'аккаунт и реестр не совпадают',
      ),
      email_ambiguous: L(
        'pochta bir nechta hisobda',
        'email on several accounts',
        'почта у нескольких',
      ),
      target_blocked: L('yangi hisob bloklangan', 'target account blocked', 'аккаунт заблокирован'),
      target_taken: L(
        'hisob boshqa eski hisobga bog‘langan',
        'account linked to another',
        'уже связан',
      ),
      target_role: L('hisob talaba emas', 'not a learner account', 'не учебный аккаунт'),
      target_missing: L('hisob topilmadi', 'account not found', 'аккаунт не найден'),
      same_person: L(
        'ikki eski hisob bitta odamga',
        'two old accounts → one person',
        'два аккаунта → один человек',
      ),
      changed_since_import: L(
        'avval import qilingan, keyin o‘zgargan',
        'imported before, changed since',
        'изменён после импорта',
      ),
      already_imported: L('avval import qilingan', 'already imported', 'уже импортирован'),
      login_taken: L('login band', 'login taken', 'логин занят'),
      needs_decision: L('qaror kerak', 'needs a decision', 'нужно решение'),
      not_in_registry: L('reyestrda yo‘q', 'not in registry', 'нет в реестре'),
      independent: L('mustaqil o‘quvchi', 'independent learner', 'самостоятельный'),
      no_student_record: L('faqat Google hisobi', 'Google account only', 'только Google'),
    })[r] || r;
  const outcomeText = (o: string) =>
    ({
      linked: L('bog‘langan', 'linked', 'связан'),
      candidate: L('nomzod', 'candidate', 'кандидат'),
      new: L('yangi', 'new', 'новый'),
      conflict: L('nizo', 'conflict', 'конфликт'),
      duplicate: L('takroriy', 'duplicate', 'повтор'),
    })[o] || o;
  const actionText = (a: PlanRow['action']) =>
    ({
      link: L('bog‘lanadi', 'link', 'связать'),
      create: L('yangi hisob', 'new account', 'новый аккаунт'),
      skip: L('o‘tkazib yuboriladi', 'skipped', 'пропуск'),
      duplicate: L('takroriy', 'duplicate', 'повтор'),
      pending: L('hal qilinmagan', 'unresolved', 'не решено'),
      applied: L('yozilgan', 'written', 'записан'),
    })[a];
  const statusText = (s: string) =>
    ({
      staged: L('tekshiruvda', 'in review', 'на проверке'),
      applying: L('yozilmoqda (uzilgan)', 'writing (interrupted)', 'запись (прервана)'),
      applied: L('yozilgan', 'written', 'записана'),
      rolling_back: L('bekor qilinmoqda', 'rolling back', 'отмена'),
      rolled_back: L('bekor qilingan', 'rolled back', 'отменена'),
    })[s] || s;

  const detail = data?.batch && data.batch.id === selected ? data.batch : null;
  const planBy = useMemo(
    () => new Map((detail?.plan?.rows || []).map((r) => [r.actor, r])),
    [detail?.plan],
  );
  const rows = useMemo(() => {
    const all = detail?.rows || [];
    if (filter === 'open')
      return all.filter(
        (r) =>
          !r.applied &&
          !r.decision &&
          (r.outcome === 'conflict' || r.outcome === 'candidate' || r.outcome === 'new'),
      );
    if (filter === 'all') return all;
    if (filter === 'decided') return all.filter((r) => r.decision);
    return all.filter((r) => r.outcome === filter);
  }, [detail, filter]);
  const groups = useMemo(
    () =>
      [
        ...new Set(
          (detail?.rows || [])
            .filter((r) => r.outcome === 'candidate' && !r.decision)
            .map((r) => r.group),
        ),
      ].sort(),
    [detail],
  );

  const submitConfirm = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    const body =
      confirm === 'apply'
        ? {
            action: 'apply',
            batch: detail.id,
            planSha: detail.approvedSha || detail.plan?.sha,
            password,
            code,
          }
        : { action: 'rollback', batch: detail.id, password, code };
    const r = await act(body, (x) => {
      setPassword('');
      setCode('');
      setConfirm('');
      if (confirm === 'apply') {
        const s = x.stats as Record<string, number>;
        setResult(
          L(
            `Yozildi: ${s.accounts} hisob, ${s.scores} ball qatori, ${s.files} fayl` +
              (s.skipped ? `, ${s.skipped} tasi nizoga qaytdi` : ''),
            `Written: ${s.accounts} accounts, ${s.scores} score rows, ${s.files} files`,
            `Записано: ${s.accounts} аккаунтов, ${s.scores} баллов, ${s.files} файлов`,
          ),
        );
      } else
        setResult(
          L(
            `Bekor qilindi: ${x.accounts} hisob, ${x.scores} ball qatori, ${x.files} fayl; ${x.usersRemoved} yangi hisob o‘chirildi, ${x.usersKept} tasi (keyin faollik bor) saqlandi.`,
            `Rolled back: ${x.accounts} accounts, ${x.scores} score rows, ${x.files} files; ${x.usersRemoved} new accounts removed, ${x.usersKept} kept (later activity).`,
            `Отменено: ${x.accounts} аккаунтов; удалено ${x.usersRemoved}, сохранено ${x.usersKept}.`,
          ),
        );
    });
    if (!r) setResult('');
  };

  if (mfa)
    return (
      <section className="panel feature-closed" role="status" data-import="mfa">
        <h1>
          🔐{' '}
          {L('Ikki bosqichli kirish kerak', 'Two-step sign-in required', 'Нужен двухэтапный вход')}
        </h1>
        <p>
          {L(
            'Importni ko‘rish uchun avval profilda ikki bosqichli kirishni yoqing.',
            'To use the import, first turn on two-step sign-in in your profile.',
            'Чтобы работать с импортом, включите двухэтапный вход в профиле.',
          )}
        </p>
        <Button onClick={() => navigate(settingsPath(site))}>
          {L('Profilga o‘tish', 'Open profile', 'Открыть профиль')}
        </Button>
      </section>
    );
  if (error)
    return (
      <p className="error-state" role="alert">
        {error}
      </p>
    );
  if (!data) return <div className="skeleton h-64" />;
  const s = data.settings;
  const plan: Plan | null = detail?.plan || null;
  const editable = !!detail && OPEN.includes(detail.status);

  return (
    <div className="accounts-page backups-page import-page" data-import={detail?.status || 'list'}>
      <div className="page-heading">
        <div>
          <span className="eyebrow">{L('ADMIN', 'ADMIN', 'АДМИН')}</span>
          <h1>
            {L('Eski akkauntlar importi', 'Legacy account import', 'Импорт старых аккаунтов')}
          </h1>
          <p>
            {L(
              'Eski platforma (Firebase) eksporti: avval tekshiriladi, nizolarni siz hal qilasiz, keyin parol va 2FA bilan tasdiqlab yoziladi. Kerak bo‘lsa aynan shu partiya bekor qilinadi.',
              'Old platform (Firebase) export: checked first, you resolve conflicts, then it is written after password and 2FA confirmation. A batch can be rolled back exactly.',
              'Экспорт старой платформы: сначала проверка, вы решаете конфликты, затем запись с паролем и 2FA. Партию можно отменить.',
            )}
          </p>
        </div>
      </div>

      <section className="panel profile-card" data-card="setup">
        <h2>{L('Tayyorlov', 'Setup', 'Подготовка')}</h2>
        <ul className="backup-checks">
          <li className={s.keyConfigured ? 'is-ok' : 'is-bad'}>
            {s.keyConfigured
              ? L(
                  'Asl fayl shifrlanadi: kalit izi ',
                  'Original is encrypted: key ',
                  'Оригинал шифруется: ключ ',
                ) + s.keyId
              : L(
                  'UNISTAY_BACKUP_PUBLIC_KEY yo‘q — fayl qabul qilinmaydi',
                  'UNISTAY_BACKUP_PUBLIC_KEY missing — uploads are refused',
                  'Нет UNISTAY_BACKUP_PUBLIC_KEY — загрузка невозможна',
                )}
          </li>
          <li className={data.registry.rows ? 'is-ok' : 'is-bad'} data-fact="registry">
            {L('Universitet reyestri: ', 'University registry: ', 'Реестр университета: ') +
              data.registry.rows +
              L(' talaba, ', ' students, ', ' студентов, ') +
              data.registry.groups +
              L(' guruh', ' groups', ' групп') +
              (data.registry.at ? ' · ' + when(data.registry.at) : '')}
          </li>
        </ul>
        <div className="import-uploads">
          <label className="import-file">
            <span>
              <ListChecks size={18} aria-hidden="true" />{' '}
              {L('Reyestr (CSV: student_id, full_name, group)', 'Registry (CSV)', 'Реестр (CSV)')}
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              disabled={busy}
              data-input="registry"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void uploadRegistry(f);
              }}
            />
          </label>
          <label className="import-file">
            <span>
              <FileUp size={18} aria-hidden="true" />{' '}
              {L(
                'Eksport fayli (.json yoki .json.gz, ',
                'Export file (.json or .json.gz, ',
                'Файл экспорта (до ',
              ) +
                s.maxMb +
                ' MB)'}
            </span>
            <input
              type="file"
              accept=".json,.gz,application/json,application/gzip"
              disabled={busy || !s.keyConfigured}
              data-input="export"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void uploadFile(f);
              }}
            />
          </label>
        </div>
        {progress && (
          <p className="muted" role="status">
            {L('Yuklanmoqda: ', 'Uploading: ', 'Загрузка: ')}
            {progress}
          </p>
        )}
        {note && (
          <p className="muted" role="status" data-note>
            {note}
          </p>
        )}
      </section>

      {data.batches.length > 0 && (
        <section className="panel profile-card" data-card="batches">
          <h2>{L('Partiyalar', 'Batches', 'Партии')}</h2>
          <ul className="session-list">
            {data.batches.map((b) => (
              <li key={b.id} data-batch={b.id} className={b.id === selected ? 'is-current' : ''}>
                <div>
                  <b>
                    №{b.id} · {statusText(b.status)}
                  </b>
                  <small>
                    {when(b.createdAt)} · {mb(b.size)} · {b.actors}{' '}
                    {L('eski hisob', 'old accounts', 'аккаунтов')} ·{' '}
                    {L('yozilgan', 'written', 'записано')} {b.applied}
                    {b.open ? ' · ' + L('hal qilinmagan ', 'open ', 'открыто ') + b.open : ''}
                  </small>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setSelected(b.id)}>
                  {L('Ochish', 'Open', 'Открыть')}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {detail && (
        <>
          <section className="panel profile-card" data-card="review">
            <h2>
              {L('Importni tekshirish', 'Review import', 'Проверка импорта')} · №{detail.id}
            </h2>
            <dl className="backup-facts">
              <dt>{L('Holat', 'Status', 'Статус')}</dt>
              <dd data-fact="status">{statusText(detail.status)}</dd>
              <dt>{L('Eksport', 'Export', 'Экспорт')}</dt>
              <dd>
                {when(detail.exportedAt)} · {detail.origin} ·{' '}
                {detail.complete
                  ? L('to‘liq', 'complete', 'полный')
                  : L('TO‘LIQ EMAS', 'INCOMPLETE', 'НЕПОЛНЫЙ')}
              </dd>
              <dt>{L('Manbalar', 'Sources', 'Источники')}</dt>
              <dd data-fact="sources">{sourcesText(detail.sources as Sources, L)}</dd>
              <dt>SHA-256</dt>
              <dd>
                <code>{detail.sha256.slice(0, 16)}…</code> · {mb(detail.size)}
              </dd>
              {detail.error && (
                <>
                  <dt>{L('Xato', 'Error', 'Ошибка')}</dt>
                  <dd data-fact="error">{detail.error}</dd>
                </>
              )}
            </dl>
            <div className="import-counts" role="tablist">
              {(
                [
                  [
                    'open',
                    L('Hal qilinmagan', 'Open', 'Открытые'),
                    detail.rows.filter(
                      (r) =>
                        !r.applied &&
                        !r.decision &&
                        ['conflict', 'candidate', 'new'].includes(r.outcome),
                    ).length,
                  ],
                  ['conflict', L('Nizo', 'Conflict', 'Конфликт'), detail.counts.conflict],
                  ['candidate', L('Nomzod', 'Candidate', 'Кандидат'), detail.counts.candidate],
                  ['new', L('Yangi', 'New', 'Новые'), detail.counts.new],
                  ['linked', L('Bog‘langan', 'Linked', 'Связаны'), detail.counts.linked],
                  ['duplicate', L('Takroriy', 'Duplicate', 'Повтор'), detail.counts.duplicate],
                  ['decided', L('Qaror berilgan', 'Decided', 'Решено'), detail.counts.decided],
                  ['all', L('Hammasi', 'All', 'Все'), detail.counts.all],
                ] as [string, string, number][]
              ).map(([k, label, n]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={filter === k}
                  className={filter === k ? 'active' : ''}
                  data-filter={k}
                  onClick={() => {
                    setFilter(k);
                    setLimit(100);
                  }}
                >
                  {label} <b>{n}</b>
                </button>
              ))}
            </div>
            {editable && groups.length > 0 && (
              <div className="import-bulk">
                <span className="muted">
                  {L(
                    'Reyestrdagi yagona nomzodni tasdiqlash (ism + guruh mos):',
                    'Confirm single registry candidates (name + group match):',
                    'Подтвердить единственных кандидатов:',
                  )}
                </span>
                <Button
                  size="sm"
                  disabled={busy}
                  data-bulk="all"
                  onClick={() => act({ action: 'confirm', batch: detail.id, group: null })}
                >
                  <CheckCheck size={16} aria-hidden="true" /> {L('Hammasi', 'All', 'Все')}
                </Button>
                {groups.map((g) => (
                  <Button
                    key={g}
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => act({ action: 'confirm', batch: detail.id, group: g })}
                  >
                    {g || L('guruhsiz', 'no group', 'без группы')}
                  </Button>
                ))}
              </div>
            )}
            <ul className="import-rows">
              {rows.slice(0, limit).map((r) => (
                <ImportRow
                  key={r.actor}
                  row={r}
                  plan={planBy.get(r.actor)}
                  editable={editable}
                  busy={busy}
                  L={L}
                  reasonText={reasonText}
                  outcomeText={outcomeText}
                  actionText={actionText}
                  decide={(d) => act({ action: 'decide', batch: detail.id, actor: r.actor, ...d })}
                />
              ))}
            </ul>
            {rows.length === 0 && (
              <p className="muted">{L('Bu ro‘yxat bo‘sh.', 'Nothing here.', 'Пусто.')}</p>
            )}
            {rows.length > limit && (
              <Button variant="ghost" onClick={() => setLimit(limit + 200)}>
                {L('Yana ko‘rsatish', 'Show more', 'Показать ещё')} ({rows.length - limit})
              </Button>
            )}
          </section>

          <section className="panel profile-card" data-card="plan">
            <h2>{L('Yozuvsiz sinov', 'Dry run', 'Пробный прогон')}</h2>
            <p className="muted">
              {L(
                'Hech narsa yozilmaydi: nima bo‘lishi ko‘rsatiladi. Qaror o‘zgarsa sinov qaytadan o‘tkaziladi.',
                'Nothing is written: shows what would happen. Run again after any decision.',
                'Ничего не записывается: показывает результат. После решений — повторить.',
              )}
            </p>
            {editable && (
              <Button
                disabled={busy}
                data-action="plan"
                onClick={() => act({ action: 'plan', batch: detail.id })}
              >
                <ShieldCheck size={18} aria-hidden="true" />
                {L('Yozuvsiz sinovni o‘tkazish', 'Run dry run', 'Запустить пробный прогон')}
              </Button>
            )}
            {plan && (
              <>
                <dl className="import-summary" data-summary>
                  {(
                    [
                      ['old', L('Eski (faylda)', 'Old (in file)', 'Старые (в файле)')],
                      ['link', L('Bog‘lanadi', 'Link', 'Связать')],
                      ['create', L('Yangi hisob', 'New account', 'Новый аккаунт')],
                      ['duplicate', L('Takroriy', 'Duplicate', 'Повтор')],
                      ['pending', L('Nizoli (hal qilinmagan)', 'Conflicting (open)', 'Конфликт')],
                      ['skip', L('O‘tkazib yuboriladi', 'Skipped', 'Пропуск')],
                      ['applied', L('Avval yozilgan', 'Already written', 'Уже записано')],
                      ['final', L('Yakuniy', 'Final', 'Итог')],
                    ] as [keyof Plan['summary'], string][]
                  ).map(([k, label]) => (
                    <div key={k} data-sum={k}>
                      <dt>{label}</dt>
                      <dd>{plan.summary[k]}</dd>
                    </div>
                  ))}
                </dl>
                <div className="import-table-wrap">
                  <table className="import-table" data-table="groups">
                    <thead>
                      <tr>
                        <th>{L('Guruh', 'Group', 'Группа')}</th>
                        <th>{L('Hisob', 'Accounts', 'Аккаунты')}</th>
                        <th>{L('Ball', 'Points', 'Баллы')}</th>
                        <th>XP</th>
                        <th>{L('Fayl', 'Files', 'Файлы')}</th>
                        <th>
                          {L(
                            'Umumiy ball: mos / farq / yo‘q',
                            'Total: match / differs / missing',
                            'Итог: совп./разн./нет',
                          )}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.groups.map((g) => (
                        <tr key={g.group}>
                          <td>{g.group || L('mustaqil', 'independent', 'самост.')}</td>
                          <td>{g.accounts}</td>
                          <td>{g.points}</td>
                          <td>{g.xp}</td>
                          <td>
                            {g.files} <code title={g.filesSha}>{g.filesSha.slice(0, 8)}</code>
                          </td>
                          <td>
                            {g.totals.match} / {g.totals.mismatch} / {g.totals.missing}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="muted">
                  {L('Reja izi: ', 'Plan fingerprint: ', 'Отпечаток плана: ')}
                  <code data-plan-sha={plan.sha}>{plan.sha.slice(0, 16)}</code> · {when(plan.at)}
                </p>
              </>
            )}
            {((plan &&
              plan.summary.link + plan.summary.create > 0 &&
              (detail.status === 'staged' ||
                // yozilgan partiyada — faqat yangi sinovdan keyin (yangi hal qilingan qatorlar)
                (detail.status === 'applied' && plan.summary.applied > 0))) ||
              detail.status === 'applying') && (
              <Button
                disabled={busy}
                data-action="apply"
                onClick={() => {
                  setConfirm('apply');
                  setResult('');
                }}
              >
                <CheckCheck size={18} aria-hidden="true" />
                {detail.status === 'applying'
                  ? L('Yozishni davom ettirish', 'Resume writing', 'Продолжить запись')
                  : L('Tasdiqlash va yozish', 'Approve and write', 'Подтвердить и записать')}
              </Button>
            )}
            {['applied', 'applying'].includes(detail.status) && (
              <Button
                variant="ghost"
                disabled={busy}
                data-action="rollback"
                onClick={() => {
                  setConfirm('rollback');
                  setResult('');
                }}
              >
                <Undo2 size={18} aria-hidden="true" />
                {L('Shu partiyani bekor qilish', 'Roll back this batch', 'Отменить партию')}
              </Button>
            )}
            {confirm && (
              <form className="backup-confirm" onSubmit={submitConfirm} data-confirm={confirm}>
                <p>
                  {confirm === 'apply'
                    ? L(
                        'Tasdiqlang: parol va ikki bosqichli kirish kodi. Faqat yuqoridagi reja yoziladi; tasdiq audit jurnaliga tushadi.',
                        'Confirm with password and two-step code. Only the plan above is written; recorded in the audit log.',
                        'Подтвердите паролем и кодом. Записывается только этот план.',
                      )
                    : L(
                        'Shu partiya yozgan hisob bog‘lanishlari, eski ballar va fayllar o‘chiriladi. Keyin yozilgan yangi natijalar va faollik bo‘lgan hisoblar qoladi.',
                        'Links, old scores and files written by this batch are removed. Later results and accounts with activity stay.',
                        'Будут удалены связи, старые баллы и файлы этой партии. Новые результаты останутся.',
                      )}
                </p>
                <label>
                  {L('Parol', 'Password', 'Пароль')}
                  <input
                    id="im-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </label>
                <label>
                  {L('Ilovadagi kod', 'App code', 'Код из приложения')}
                  <input
                    id="im-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </label>
                <div className="backup-confirm-actions">
                  <Button type="submit" disabled={busy || !password}>
                    {confirm === 'apply' ? (
                      <CheckCheck size={16} aria-hidden="true" />
                    ) : (
                      <RotateCcw size={16} aria-hidden="true" />
                    )}
                    {confirm === 'apply'
                      ? L('Tasdiqlash', 'Approve', 'Подтвердить')
                      : L('Bekor qilish', 'Roll back', 'Отменить')}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setConfirm('')}>
                    {L('Yopish', 'Close', 'Закрыть')}
                  </Button>
                </div>
              </form>
            )}
            {result && (
              <p className="muted" role="status" data-result>
                {result}
              </p>
            )}
          </section>

          {detail.report && (
            <section
              className={
                'panel profile-card backup-state ' + (detail.report.ok ? 'is-ok' : 'is-failed')
              }
              data-card="report"
            >
              <h2>
                {detail.report.ok
                  ? L(
                      'Solishtirish: hammasi mos',
                      'Check: everything matches',
                      'Сверка: всё совпало',
                    )
                  : L(
                      'Solishtirish: farq bor',
                      'Check: differences found',
                      'Сверка: есть расхождения',
                    )}
              </h2>
              <div className="import-table-wrap">
                <table className="import-table" data-table="report">
                  <thead>
                    <tr>
                      <th>{L('Guruh', 'Group', 'Группа')}</th>
                      <th>{L('Hisob', 'Accounts', 'Аккаунты')}</th>
                      <th>{L('Ball', 'Points', 'Баллы')}</th>
                      <th>XP</th>
                      <th>{L('Ball qatorlari', 'Score rows', 'Строки')}</th>
                      <th>{L('Fayl (SHA-256)', 'Files (SHA-256)', 'Файлы')}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {detail.report.groups.map((g) => (
                      <tr key={g.group} data-group={g.group} className={g.ok ? '' : 'is-bad'}>
                        <td>{g.group || L('mustaqil', 'independent', 'самост.')}</td>
                        <td>{pair(g.expected.accounts, g.actual.accounts)}</td>
                        <td>{pair(g.expected.points, g.actual.points)}</td>
                        <td>{pair(g.expected.xp, g.actual.xp)}</td>
                        <td>{pair(g.expected.scores, g.actual.scores)}</td>
                        <td>
                          {pair(g.expected.files, g.actual.files)}{' '}
                          <code>{g.expected.filesSha === g.actual.filesSha ? '=' : '≠'}</code>
                        </td>
                        <td>{g.ok ? '✓' : '✗'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted">
                {L(
                  'Kutilgan = eksportdagi, haqiqiy = bazada yozilgan (fayllar diskdan qayta o‘qiladi).',
                  'Expected = from the export, actual = written in the database (files re-read from disk).',
                  'Ожидаемое = из экспорта, фактическое = в базе.',
                )}
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}

const pair = (e: number, a: number) => (e === a ? String(a) : `${e} → ${a}`);

type Sources = {
  rtdb?: Record<string, { rows: number }>;
  firestore?: Record<string, { rows: number }>;
  auth?: { rows: number };
  files?: { rows: number; bytes: number };
  skipped?: { collections: string[]; students: number; files: number };
};
function sourcesText(s: Sources, L: (uz: string, en: string, ru: string) => string) {
  const docs = Object.values(s.firestore || {}).reduce((k, x) => k + x.rows, 0);
  return [
    L('talabalar ', 'students ', 'студенты ') + (s.rtdb?.students?.rows ?? 0),
    L('Firestore hujjatlari ', 'Firestore docs ', 'документы ') + docs,
    L('kirish hisoblari ', 'auth accounts ', 'аккаунты входа ') + (s.auth?.rows ?? 0),
    L('fayllar ', 'files ', 'файлы ') +
      (s.files?.rows ?? 0) +
      (s.files ? ' (' + mb(s.files.bytes) + ')' : ''),
    ...(s.skipped?.collections?.length
      ? [L('olinmagan: ', 'skipped: ', 'пропущено: ') + s.skipped.collections.join(', ')]
      : []),
  ].join(' · ');
}

function ImportRow({
  row: r,
  plan,
  editable,
  busy,
  L,
  reasonText,
  outcomeText,
  actionText,
  decide,
}: {
  row: Row;
  plan: PlanRow | undefined;
  editable: boolean;
  busy: boolean;
  L: (uz: string, en: string, ru: string) => string;
  reasonText: (r: string) => string;
  outcomeText: (o: string) => string;
  actionText: (a: PlanRow['action']) => string;
  decide: (d: Record<string, unknown>) => Promise<unknown>;
}) {
  const [studentId, setStudentId] = useState('');
  const [loginName, setLoginName] = useState('');
  const can = editable && !r.applied && r.outcome !== 'duplicate';
  const onlySkip = r.reasons.includes('changed_since_import');
  const chosen = (c: { studentId: string | null; userId: string | null }) =>
    r.decision === 'link' &&
    (c.studentId ? r.decisionStudentId === c.studentId : !!c.userId && r.decisionUser === c.userId);
  const decided =
    r.decision === 'link'
      ? L('Qaror: bog‘lash ', 'Decision: link ', 'Решение: связать ') +
        (r.decisionStudentId || r.decisionUser || r.targetStudentId || '')
      : r.decision === 'create'
        ? L('Qaror: yangi hisob ', 'Decision: new account ', 'Решение: новый ') + r.decisionLogin
        : r.decision === 'skip'
          ? L('Qaror: o‘tkazib yuborish', 'Decision: skip', 'Решение: пропуск')
          : '';
  return (
    <li className={'import-row is-' + r.outcome} data-actor={r.actor} data-outcome={r.outcome}>
      <div className="import-row-head">
        <b>{r.name || '—'}</b>
        <span className="muted">
          {r.group || L('guruhsiz', 'no group', 'без группы')} ·{' '}
          {r.learnerType === 'independent'
            ? L('mustaqil', 'independent', 'самост.')
            : L('talaba', 'student', 'студент')}
        </span>
        <span className={'import-badge is-' + r.outcome}>{outcomeText(r.outcome)}</span>
        {r.applied && (
          <span className="import-badge is-linked">{L('yozilgan', 'written', 'записан')}</span>
        )}
      </div>
      <small>
        {L('Umumiy ball: ', 'Total: ', 'Итог: ')}
        {r.total === null ? L('yo‘q', 'none', 'нет') : r.total}
        {' · '}
        {L('tarkibiy: ', 'components: ', 'составляющие: ')}
        {r.components}
        {r.files ? ' · ' + L('fayl: ', 'files: ', 'файлы: ') + r.files : ''}
        {r.evidence ? ' · ' + L('asos: ', 'evidence: ', 'основание: ') + r.evidence : ''}
      </small>
      {r.reasons.length > 0 && (
        <small className="import-reasons">{r.reasons.map(reasonText).join(' · ')}</small>
      )}
      {plan && (
        <small data-plan-action={plan.action}>
          {L('Sinov: ', 'Dry run: ', 'Прогон: ')}
          {actionText(plan.action)}
          {plan.why.length ? ' (' + plan.why.map(reasonText).join(', ') + ')' : ''}
          {plan.xp
            ? ` · XP: ${L('eski', 'old', 'стар.')} ${plan.xp.old} + ${L('yangi', 'new', 'нов.')} ${plan.xp.new} → ${plan.xp.final ?? '—'}`
            : ''}
        </small>
      )}
      {decided && <small data-decision={r.decision}>{decided}</small>}
      {can && (
        <div className="import-actions">
          {!onlySkip &&
            r.candidates.map((c) => (
              <Button
                key={c.studentId || c.userId || c.name}
                size="sm"
                variant={chosen(c) ? 'default' : 'secondary'}
                aria-pressed={chosen(c)}
                disabled={busy}
                data-link={c.studentId || ''}
                onClick={() =>
                  decide(
                    c.studentId
                      ? { decision: 'link', studentId: c.studentId }
                      : { decision: 'link', userId: c.userId },
                  )
                }
              >
                {L('Bog‘lash: ', 'Link: ', 'Связать: ')}
                {c.studentId} · {c.name}
              </Button>
            ))}
          {!onlySkip && r.targetUser && !r.decision && r.outcome !== 'linked' && (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => decide({ decision: 'link' })}
            >
              {L('Topilgan hisobga bog‘lash', 'Link to found account', 'Связать с найденным')}
            </Button>
          )}
          {!onlySkip && (
            <form
              className="import-inline"
              onSubmit={(e) => {
                e.preventDefault();
                if (studentId.trim())
                  void decide({ decision: 'link', studentId: studentId.trim() });
              }}
            >
              <input
                aria-label={L('Student ID', 'Student ID', 'Student ID')}
                placeholder="Student ID"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              />
              <Button
                size="sm"
                type="submit"
                variant="outline"
                disabled={busy || !studentId.trim()}
              >
                {L('Bog‘lash', 'Link', 'Связать')}
              </Button>
            </form>
          )}
          {!onlySkip && (
            <form
              className="import-inline"
              onSubmit={(e) => {
                e.preventDefault();
                if (loginName.trim()) void decide({ decision: 'create', login: loginName.trim() });
              }}
            >
              <input
                aria-label={L('Yangi login', 'New login', 'Новый логин')}
                placeholder={L('yangi login', 'new login', 'новый логин')}
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
              />
              <Button
                size="sm"
                type="submit"
                variant="outline"
                disabled={busy || !loginName.trim()}
              >
                {L('Yangi hisob', 'New account', 'Новый аккаунт')}
              </Button>
            </form>
          )}
          {r.decision !== 'skip' && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              data-skip
              onClick={() => decide({ decision: 'skip' })}
            >
              {L('O‘tkazib yuborish', 'Skip', 'Пропустить')}
            </Button>
          )}
          {r.decision && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => decide({ decision: null })}
            >
              {L('Qarorni bekor qilish', 'Clear decision', 'Сбросить')}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
