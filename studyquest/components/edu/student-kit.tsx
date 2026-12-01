'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Copy, Download, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import {
  downloadBlob,
  downloadCsv,
  downloadText,
  escHtml,
  load,
  printHtml,
  PrintButton,
  save,
  uid,
  useL,
} from './ui';
import { toCyrillic, toLatin } from '@/lib/edu/translit';

/* 🎓 Talaba xizmatlari: titul varaq, adabiyotlar ro'yxati, biznes kalkulyatorlar, lotin ↔ kirill, so'z sanagich,
   QR-kod, topshiriqlar rejasi. Hammasi brauzerda ishlaydi, hech narsa serverga yuborilmaydi. */

function wordDoc(title: string, body: string) {
  return (
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' +
    escHtml(title) +
    '</title><style>@page{size:A4;margin:2cm 1.5cm 2cm 3cm}body{font-family:"Times New Roman";font-size:14pt}</style></head><body>' +
    body +
    '</body></html>'
  );
}

/* ---------- 📄 Titul varaq ---------- */
type Title = {
  min: string;
  uni: string;
  fac: string;
  dep: string;
  kind: string;
  topic: string;
  subj: string;
  group: string;
  who: string;
  teacher: string;
  city: string;
  year: string;
};
export function TitlePage() {
  const { data, legacy } = useApp();
  const L = useL();
  const [t, setT] = useState<Title>({
    min: 'O‘ZBEKISTON RESPUBLIKASI OLIY TA’LIM, FAN VA INNOVATSIYALAR VAZIRLIGI',
    uni: 'TERMIZ DAVLAT UNIVERSITETI',
    fac: 'Iqtisodiyot',
    dep: 'Iqtisodiyot',
    kind: 'MUSTAQIL ISH',
    topic: '',
    subj: 'Tadbirkorlik asoslari',
    group: '',
    who: '',
    teacher: '',
    city: 'Termiz',
    year: String(new Date().getFullYear()),
  });
  useEffect(() => {
    const s = load<Title | null>('sq-edu-title', null);
    if (s) setT(s);
  }, []);
  // hisob yuklangach — ism va guruh (agar hali yozilmagan bo'lsa)
  const who = data?.user?.name || [legacy?.surname, legacy?.name].filter(Boolean).join(' ');
  useEffect(() => {
    if (who) setT((x) => (x.who ? x : { ...x, who, group: x.group || legacy?.group || '' }));
  }, [who, legacy?.group]);
  useEffect(() => save('sq-edu-title', t), [t]);
  const html =
    '<div style="text-align:center;font-family:\'Times New Roman\';font-size:14pt;line-height:1.5;min-height:25cm;display:flex;flex-direction:column">' +
    '<div><b>' +
    escHtml(t.min) +
    '</b></div><div style="margin-top:12pt"><b>' +
    escHtml(t.uni) +
    '</b></div>' +
    '<div style="margin-top:12pt">' +
    escHtml(t.fac) +
    ' fakulteti<br>' +
    escHtml(t.dep) +
    ' kafedrasi</div>' +
    '<div style="margin-top:110pt;font-size:24pt"><b>' +
    escHtml(t.kind) +
    '</b></div>' +
    '<div style="margin-top:14pt;font-size:16pt">Mavzu: <b>«' +
    escHtml(t.topic || '…') +
    '»</b></div>' +
    '<div style="margin-top:8pt">Fan: ' +
    escHtml(t.subj) +
    '</div>' +
    '<div style="margin:90pt 0 0 50%;text-align:left">Bajardi: ' +
    escHtml(t.group) +
    ' guruh talabasi<br><b>' +
    escHtml(t.who) +
    '</b><br><br>Qabul qildi: <b>' +
    escHtml(t.teacher) +
    '</b></div>' +
    '<div style="margin-top:auto;padding-top:60pt">' +
    escHtml(t.city) +
    ' — ' +
    escHtml(t.year) +
    '</div></div>';
  const F = ([k, label, wide]: [keyof Title, string, boolean?]) => (
    <label key={k} className={'edu-field' + (wide ? ' is-wide' : '')}>
      {label}
      {k === 'kind' ? (
        <select
          className="input"
          value={t.kind}
          onChange={(e) => setT({ ...t, kind: e.target.value })}
        >
          {[
            'MUSTAQIL ISH',
            'REFERAT',
            'KURS ISHI',
            'LABORATORIYA ISHI',
            'AMALIY ISH',
            'BITIRUV MALAKAVIY ISHI',
            'HISOBOT',
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : (
        <input
          className="input"
          value={t[k]}
          maxLength={160}
          onChange={(e) => setT({ ...t, [k]: e.target.value })}
        />
      )}
    </label>
  );
  return (
    <div className="edu-method">
      <div className="edu-grid-form">
        {(
          [
            ['min', L('Vazirlik', 'Ministry', 'Министерство'), true],
            ['uni', L('Universitet', 'University', 'Университет'), true],
            ['fac', L('Fakultet', 'Faculty', 'Факультет')],
            ['dep', L('Kafedra', 'Department', 'Кафедра')],
            ['kind', L('Ish turi', 'Type of work', 'Вид работы')],
            ['topic', L('Mavzu', 'Topic', 'Тема'), true],
            ['subj', L('Fan', 'Subject', 'Предмет')],
            ['group', L('Guruh', 'Group', 'Группа')],
            ['who', L('Talaba (F.I.Sh.)', 'Student (full name)', 'Студент (ФИО)')],
            ['teacher', L('O‘qituvchi', 'Teacher', 'Преподаватель')],
            ['city', L('Shahar', 'City', 'Город')],
            ['year', L('Yil', 'Year', 'Год')],
          ] as [keyof Title, string, boolean?][]
        ).map(F)}
      </div>
      <div className="edu-row">
        <PrintButton
          onClick={() =>
            printHtml(
              t.topic || 'Titul varaq',
              html,
              '@page{size:A4;margin:2cm 1.5cm 2cm 3cm}body{margin:0}',
            )
          }
        />
        <Button
          variant="outline"
          onClick={() =>
            downloadText('titul-varaq.doc', wordDoc('Titul varaq', html), 'application/msword')
          }
        >
          📝 Word
        </Button>
      </div>
      <div
        className="edu-a4"
        aria-label={L('Ko‘rinish', 'Preview', 'Предпросмотр')}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

/* ---------- 📚 Adabiyotlar ro'yxati ---------- */
type Src = {
  id: string;
  k: 'book' | 'article' | 'web' | 'law';
  au: string;
  ti: string;
  city?: string;
  pub?: string;
  yr?: string;
  pg?: string;
  jr?: string;
  vol?: string;
  no?: string;
  url?: string;
  acc?: string;
  doi?: string;
};
const initials = (full: string, apa: boolean) =>
  full
    .split(/[,;]/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [sur, ...rest] = p.split(/\s+/);
      const ini = rest.map((x) => x[0]?.toUpperCase() + '.').join(apa ? ' ' : '');
      return apa ? `${sur}, ${ini}` : `${sur} ${ini}`;
    });
export function formatSource(s: Src, style: 'gost' | 'apa') {
  const au = initials(s.au, style === 'apa');
  if (style === 'gost') {
    const a = au.length
      ? au.slice(0, 3).join(', ') + (au.length > 3 ? ' va boshq.' : '') + ' '
      : '';
    if (s.k === 'book')
      return `${a}${s.ti}. — ${s.city || 'Toshkent'}: ${s.pub || '…'}, ${s.yr || '…'}.${s.pg ? ' — ' + s.pg + ' b.' : ''}`;
    if (s.k === 'article')
      return `${a}${s.ti} // ${s.jr || '…'}. — ${s.yr || '…'}.${s.vol ? ' — T. ' + s.vol + '.' : ''}${s.no ? ' — № ' + s.no + '.' : ''}${s.pg ? ' — B. ' + s.pg + '.' : ''}`;
    if (s.k === 'law')
      return `${s.ti} // ${s.pub || 'Qonunchilik ma’lumotlari milliy bazasi'}${s.url ? ': ' + s.url : ''}${s.acc ? ' (murojaat sanasi: ' + s.acc + ')' : ''}.`;
    return `${a}${s.ti} [Elektron resurs]. — URL: ${s.url || '…'} (murojaat sanasi: ${s.acc || '…'}).`;
  }
  const a = au.length
    ? (au.length > 1 ? au.slice(0, -1).join(', ') + ', & ' + au[au.length - 1] : au[0]) + ' '
    : '';
  const y = `(${s.yr || 'n.d.'}). `;
  if (s.k === 'book') return `${a}${y}${s.ti}. ${s.pub || ''}.`;
  if (s.k === 'article')
    return `${a}${y}${s.ti}. ${s.jr || ''}${s.vol ? ', ' + s.vol : ''}${s.no ? '(' + s.no + ')' : ''}${s.pg ? ', ' + s.pg : ''}.${s.doi ? ' https://doi.org/' + s.doi.replace(/^https?:\/\/doi\.org\//, '') : ''}`;
  return `${a}${y}${s.ti}. ${s.url || ''}`;
}
export function Citations() {
  const { toast } = useApp();
  const L = useL();
  const [list, setList] = useState<Src[]>([]);
  const [style, setStyle] = useState<'gost' | 'apa'>('gost');
  const [f, setF] = useState<Src>({ id: '', k: 'book', au: '', ti: '' });
  useEffect(() => setList(load('sq-edu-cite', [])), []);
  useEffect(() => save('sq-edu-cite', list), [list]);
  const sorted = [...list].sort(
    (a, b) =>
      (a.k === 'law' ? -1 : 0) - (b.k === 'law' ? -1 : 0) ||
      a.au.localeCompare(b.au) ||
      a.ti.localeCompare(b.ti),
  );
  const out = sorted.map((s, i) => i + 1 + '. ' + formatSource(s, style)).join('\n');
  const fields: Record<Src['k'], [keyof Src, string][]> = {
    book: [
      [
        'au',
        L(
          'Mualliflar (Familiya Ism; vergul bilan)',
          'Authors (Surname Name; comma-separated)',
          'Авторы',
        ),
      ],
      ['ti', L('Kitob nomi', 'Title', 'Название')],
      ['city', L('Shahar', 'City', 'Город')],
      ['pub', L('Nashriyot', 'Publisher', 'Издательство')],
      ['yr', L('Yil', 'Year', 'Год')],
      ['pg', L('Betlar soni', 'Pages', 'Страниц')],
    ],
    article: [
      ['au', L('Mualliflar', 'Authors', 'Авторы')],
      ['ti', L('Maqola nomi', 'Title', 'Название')],
      ['jr', L('Jurnal', 'Journal', 'Журнал')],
      ['yr', L('Yil', 'Year', 'Год')],
      ['vol', L('Tom', 'Volume', 'Том')],
      ['no', L('Son', 'Issue', 'Номер')],
      ['pg', L('Betlar (12–20)', 'Pages (12–20)', 'Страницы')],
      ['doi', 'DOI'],
    ],
    web: [
      ['au', L('Muallif yoki tashkilot', 'Author or organisation', 'Автор или организация')],
      ['ti', L('Sahifa nomi', 'Page title', 'Название')],
      ['url', 'URL'],
      ['acc', L('Murojaat sanasi', 'Accessed', 'Дата обращения')],
      ['yr', L('Yil', 'Year', 'Год')],
    ],
    law: [
      ['ti', L('Hujjat nomi, sanasi va raqami', 'Name, date and number', 'Название, дата, номер')],
      ['pub', L('Manba', 'Source', 'Источник')],
      ['url', 'URL'],
      ['acc', L('Murojaat sanasi', 'Accessed', 'Дата обращения')],
    ],
  };
  return (
    <div className="edu-method">
      <div className="edu-two">
        <form
          className="edu-form panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (!f.ti.trim()) return;
            setList([...list.filter((x) => x.id !== f.id), { ...f, id: f.id || uid(6) }]);
            setF({ id: '', k: f.k, au: '', ti: '' });
          }}
        >
          <div className="edu-tabs">
            {(
              [
                ['book', L('Kitob', 'Book', 'Книга')],
                ['article', L('Maqola', 'Article', 'Статья')],
                ['web', L('Sayt', 'Website', 'Сайт')],
                ['law', L('Qonun', 'Law', 'Закон')],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={f.k === k ? 'is-on' : ''}
                onClick={() => setF({ ...f, k })}
              >
                {label}
              </button>
            ))}
          </div>
          {fields[f.k].map(([k, label]) => (
            <label key={k} className="edu-field">
              {label}
              <input
                className="input"
                value={String(f[k] || '')}
                maxLength={300}
                onChange={(e) => setF({ ...f, [k]: e.target.value })}
              />
            </label>
          ))}
          <Button>
            <Plus size={15} />{' '}
            {f.id
              ? L('Saqlash', 'Save', 'Сохранить')
              : L('Ro‘yxatga qo‘shish', 'Add to the list', 'Добавить')}
          </Button>
        </form>
        <div>
          <div className="edu-tabs">
            <button
              type="button"
              className={style === 'gost' ? 'is-on' : ''}
              onClick={() => setStyle('gost')}
            >
              GOST
            </button>
            <button
              type="button"
              className={style === 'apa' ? 'is-on' : ''}
              onClick={() => setStyle('apa')}
            >
              APA 7
            </button>
          </div>
          <h3>📚 {L('Foydalanilgan adabiyotlar', 'References', 'Список литературы')}</h3>
          <ol className="edu-refs">
            {sorted.map((s) => (
              <li key={s.id}>
                {formatSource(s, style)}
                <span className="edu-row">
                  <button type="button" className="edu-addopt" onClick={() => setF(s)}>
                    ✏️
                  </button>
                  <button
                    type="button"
                    className="edu-addopt"
                    onClick={() => setList(list.filter((x) => x.id !== s.id))}
                  >
                    <Trash2 size={13} />
                  </button>
                </span>
              </li>
            ))}
          </ol>
          {list.length > 0 && (
            <div className="edu-row">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void navigator.clipboard
                    ?.writeText(out)
                    .then(() => toast('📋 ' + L('Nusxa olindi', 'Copied', 'Скопировано')))
                }
              >
                <Copy size={15} /> {L('Nusxa olish', 'Copy', 'Копировать')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  downloadText(
                    'adabiyotlar.doc',
                    wordDoc(
                      'Adabiyotlar',
                      '<h3 style="text-align:center">FOYDALANILGAN ADABIYOTLAR</h3><ol>' +
                        sorted
                          .map((s) => '<li>' + escHtml(formatSource(s, style)) + '</li>')
                          .join('') +
                        '</ol>',
                    ),
                    'application/msword',
                  )
                }
              >
                📝 Word
              </Button>
            </div>
          )}
          <p className="edu-hint">
            {L(
              'Tartib: avval me’yoriy hujjatlar, keyin mualliflar alifbo bo‘yicha. Ma’lumotlar faqat shu brauzerda saqlanadi.',
              'Order: laws first, then authors alphabetically. Saved in this browser only.',
              'Порядок: сначала законы, затем авторы по алфавиту.',
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- 🧮 Biznes kalkulyatorlar ---------- */
const num = (s: string) => +String(s).replace(/\s/g, '').replace(',', '.') || 0;
const so = (n: number) => (isFinite(n) ? Math.round(n).toLocaleString('ru-RU') : '—');
export function annuity(P: number, ratePct: number, months: number) {
  const i = ratePct / 100 / 12;
  return i ? (P * i) / (1 - Math.pow(1 + i, -months)) : P / months;
}
export function npv(rate: number, flows: number[]) {
  return flows.reduce((a, cf, t) => a + cf / Math.pow(1 + rate / 100, t), 0);
}
export function irr(flows: number[]) {
  let lo = -99,
    hi = 1000;
  if (npv(lo, flows) * npv(hi, flows) > 0) return NaN;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (npv(lo, flows) * npv(mid, flows) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}
export function BizCalc() {
  const L = useL();
  const [tab, setTab] = useState<'bep' | 'markup' | 'loan' | 'roi' | 'npv' | 'price'>('bep');
  const [v, setV] = useState<Record<string, string>>({
    fixed: '30000000',
    price: '50000',
    vc: '30000',
    cost: '12000',
    mk: '25',
    P: '20000000',
    r: '24',
    m: '12',
    inv: '50000000',
    mp: '4000000',
    ret: '65000000',
    flows: '-100000000\n30000000\n40000000\n50000000\n30000000',
    dr: '18',
    dp: '10',
    dq: '-6',
    mg: '30',
  });
  const f = (k: string) => num(v[k]);
  const I = (k: string, label: string) => (
    <label key={k} className="edu-field">
      {label}
      <input
        className="input"
        inputMode="decimal"
        value={v[k]}
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
      />
    </label>
  );
  const R = ({ items }: { items: [string, string][] }) => (
    <div className="edu-calc-out">
      {items.map(([k, x]) => (
        <div key={k}>
          <small>{k}</small>
          <b>{x}</b>
        </div>
      ))}
    </div>
  );
  const bep = f('fixed') / Math.max(1e-9, f('price') - f('vc'));
  const schedule = useMemo(() => {
    const P = f('P'),
      m = Math.max(1, Math.round(f('m'))),
      a = annuity(P, f('r'), m);
    let left = P;
    return Array.from({ length: m }, (_, k) => {
      const int = (left * f('r')) / 100 / 12,
        pr = a - int;
      left -= pr;
      return [k + 1, Math.round(a), Math.round(pr), Math.round(int), Math.max(0, Math.round(left))];
    });
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const flows = v.flows.split(/\r?\n/).map(num);
  return (
    <div className="edu-method">
      <div className="edu-tabs wrap">
        {(
          [
            ['bep', L('Zararsizlik nuqtasi', 'Break-even', 'Безубыточность')],
            ['markup', L('Ustama va marja', 'Markup & margin', 'Наценка и маржа')],
            ['loan', L('Kredit to‘lovi', 'Loan payment', 'Платёж по кредиту')],
            ['roi', 'ROI · ' + L('qoplash', 'payback', 'окупаемость')],
            ['npv', 'NPV · IRR'],
            ['price', L('Narx o‘zgarishi', 'Price change', 'Изменение цены')],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={tab === k ? 'is-on' : ''}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'bep' && (
        <>
          <div className="edu-three">
            {I(
              'fixed',
              L('Doimiy xarajatlar (oyiga), so‘m', 'Fixed costs (per month)', 'Постоянные затраты'),
            )}
            {I('price', L('Bir dona narxi, so‘m', 'Price per unit', 'Цена за единицу'))}
            {I(
              'vc',
              L(
                'Bir dona o‘zgaruvchan xarajat, so‘m',
                'Variable cost per unit',
                'Переменные на единицу',
              ),
            )}
          </div>
          <R
            items={[
              [
                L('Zararsizlik nuqtasi', 'Break-even', 'Точка безубыточности'),
                so(Math.ceil(bep)) + ' ' + L('dona', 'units', 'шт.'),
              ],
              [
                L('Shu hajmdagi tushum', 'Revenue at break-even', 'Выручка'),
                so(Math.ceil(bep) * f('price')) + ' so‘m',
              ],
              [
                L('Bir donadan qoplash', 'Contribution per unit', 'Маржинальный доход'),
                so(f('price') - f('vc')) + ' so‘m',
              ],
            ]}
          />
          <p className="edu-hint">
            {L(
              'Formula: doimiy xarajat ÷ (narx − o‘zgaruvchan xarajat).',
              'Formula: fixed ÷ (price − variable).',
              'Формула: постоянные ÷ (цена − переменные).',
            )}
          </p>
        </>
      )}
      {tab === 'markup' && (
        <>
          <div className="edu-three">
            {I('cost', L('Tannarx, so‘m', 'Cost', 'Себестоимость'))}
            {I('mk', L('Ustama, %', 'Markup, %', 'Наценка, %'))}
            {I('price', L('Yoki sotuv narxi, so‘m', 'Or selling price', 'Или цена продажи'))}
          </div>
          <R
            items={[
              [
                L('Ustama bilan narx', 'Price with markup', 'Цена с наценкой'),
                so(f('cost') * (1 + f('mk') / 100)) + ' so‘m',
              ],
              [
                L('Narxdan ustama', 'Markup from price', 'Наценка от цены'),
                ((100 * (f('price') - f('cost'))) / Math.max(1e-9, f('cost'))).toFixed(1) + '%',
              ],
              [
                L('Marja (foyda/narx)', 'Margin (profit/price)', 'Маржа'),
                ((100 * (f('price') - f('cost'))) / Math.max(1e-9, f('price'))).toFixed(1) + '%',
              ],
              [
                L('Bir donadan foyda', 'Profit per unit', 'Прибыль с единицы'),
                so(f('price') - f('cost')) + ' so‘m',
              ],
            ]}
          />
        </>
      )}
      {tab === 'loan' && (
        <>
          <div className="edu-three">
            {I('P', L('Kredit summasi, so‘m', 'Loan amount', 'Сумма кредита'))}
            {I('r', L('Yillik foiz, %', 'Annual rate, %', 'Годовая ставка, %'))}
            {I('m', L('Muddat, oy', 'Term, months', 'Срок, мес.'))}
          </div>
          <R
            items={[
              [
                L('Oylik to‘lov (annuitet)', 'Monthly payment (annuity)', 'Ежемесячный платёж'),
                so(annuity(f('P'), f('r'), Math.max(1, f('m')))) + ' so‘m',
              ],
              [
                L('Jami to‘lov', 'Total paid', 'Всего'),
                so(annuity(f('P'), f('r'), Math.max(1, f('m'))) * Math.max(1, f('m'))) + ' so‘m',
              ],
              [
                L('Ortiqcha to‘lov (foiz)', 'Total interest', 'Переплата'),
                so(annuity(f('P'), f('r'), Math.max(1, f('m'))) * Math.max(1, f('m')) - f('P')) +
                  ' so‘m',
              ],
            ]}
          />
          <table className="edu-table small">
            <thead>
              <tr>
                <th>{L('Oy', 'Month', 'Мес.')}</th>
                <th>{L('To‘lov', 'Payment', 'Платёж')}</th>
                <th>{L('Asosiy qarz', 'Principal', 'Основной долг')}</th>
                <th>{L('Foiz', 'Interest', 'Проценты')}</th>
                <th>{L('Qoldiq', 'Balance', 'Остаток')}</th>
              </tr>
            </thead>
            <tbody>
              {schedule.slice(0, 12).map((r) => (
                <tr key={r[0]}>
                  {r.map((c, i) => (
                    <td key={i}>{i ? so(c) : c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadCsv('kredit-jadvali.csv', [
                [
                  L('Oy', 'Month', 'Мес.'),
                  L('To‘lov', 'Payment', 'Платёж'),
                  L('Asosiy qarz', 'Principal', 'Долг'),
                  L('Foiz', 'Interest', 'Проценты'),
                  L('Qoldiq', 'Balance', 'Остаток'),
                ],
                ...schedule,
              ])
            }
          >
            📊 Excel
          </Button>
        </>
      )}
      {tab === 'roi' && (
        <>
          <div className="edu-three">
            {I('inv', L('Investitsiya, so‘m', 'Investment', 'Инвестиции'))}
            {I('ret', L('Jami qaytgan pul, so‘m', 'Total return', 'Возврат'))}
            {I('mp', L('Oylik sof foyda, so‘m', 'Monthly net profit', 'Месячная прибыль'))}
          </div>
          <R
            items={[
              ['ROI', ((100 * (f('ret') - f('inv'))) / Math.max(1e-9, f('inv'))).toFixed(1) + '%'],
              [
                L('Qoplash muddati', 'Payback', 'Окупаемость'),
                (f('inv') / Math.max(1e-9, f('mp'))).toFixed(1) + ' ' + L('oy', 'months', 'мес.'),
              ],
            ]}
          />
        </>
      )}
      {tab === 'npv' && (
        <>
          <div className="edu-two">
            {I('dr', L('Diskont stavkasi, %', 'Discount rate, %', 'Ставка дисконтирования, %'))}
            <label className="edu-field">
              {L(
                'Pul oqimlari (0-yil investitsiya «−», keyin har yil)',
                'Cash flows (year 0 negative, then each year)',
                'Денежные потоки',
              )}
              <textarea
                className="input"
                rows={6}
                value={v.flows}
                onChange={(e) => setV({ ...v, flows: e.target.value })}
              />
            </label>
          </div>
          <R
            items={[
              ['NPV', so(npv(f('dr'), flows)) + ' so‘m'],
              ['IRR', isNaN(irr(flows)) ? '—' : irr(flows).toFixed(1) + '%'],
              [
                L('Xulosa', 'Verdict', 'Вывод'),
                npv(f('dr'), flows) > 0
                  ? '✅ ' + L('Loyiha foydali', 'Worth it', 'Выгодно')
                  : '⚠️ ' + L('Foydasiz', 'Not worth it', 'Невыгодно'),
              ],
            ]}
          />
        </>
      )}
      {tab === 'price' && (
        <>
          <div className="edu-three">
            {I('dp', L('Narx o‘zgarishi, %', 'Price change, %', 'Изменение цены, %'))}
            {I('dq', L('Sotuv hajmi o‘zgarishi, %', 'Volume change, %', 'Изменение объёма, %'))}
            {I('mg', L('Hozirgi marja, %', 'Current margin, %', 'Текущая маржа, %'))}
          </div>
          {(() => {
            const rev = (1 + f('dp') / 100) * (1 + f('dq') / 100) - 1;
            const m = f('mg') / 100;
            const prof = ((m + f('dp') / 100) * (1 + f('dq') / 100)) / Math.max(1e-9, m) - 1;
            return (
              <R
                items={[
                  [
                    L('Tushum o‘zgarishi', 'Revenue change', 'Изменение выручки'),
                    (100 * rev).toFixed(1) + '%',
                  ],
                  [
                    L('Foyda o‘zgarishi', 'Profit change', 'Изменение прибыли'),
                    (100 * prof).toFixed(1) + '%',
                  ],
                  [
                    L('Elastiklik', 'Elasticity', 'Эластичность'),
                    (
                      (f('dq') / Math.max(1e-9, Math.abs(f('dp')))) *
                      Math.sign(f('dp') || 1)
                    ).toFixed(2),
                  ],
                ]}
              />
            );
          })()}
        </>
      )}
    </div>
  );
}

/* ---------- 🔁 Lotin ↔ Kirill ---------- */
export function Translit() {
  const { toast } = useApp();
  const L = useL();
  const [src, setSrc] = useState(
    'O‘zbekiston — tadbirkorlik uchun yangi imkoniyatlar yurti. Shaharda choyxona ochish g‘oyasi.',
  );
  const [dir, setDir] = useState<'c' | 'l'>('c');
  const out = dir === 'c' ? toCyrillic(src) : toLatin(src);
  return (
    <div className="edu-method">
      <div className="edu-tabs">
        <button type="button" className={dir === 'c' ? 'is-on' : ''} onClick={() => setDir('c')}>
          Lotin → Кирилл
        </button>
        <button type="button" className={dir === 'l' ? 'is-on' : ''} onClick={() => setDir('l')}>
          Кирилл → Lotin
        </button>
        <button type="button" onClick={() => (setSrc(out), setDir(dir === 'c' ? 'l' : 'c'))}>
          ⇄
        </button>
      </div>
      <div className="edu-two">
        <textarea
          className="input"
          rows={10}
          value={src}
          onChange={(e) => setSrc(e.target.value)}
          aria-label={L('Matn', 'Text', 'Текст')}
        />
        <textarea
          className="input"
          rows={10}
          readOnly
          value={out}
          aria-label={L('Natija', 'Result', 'Результат')}
        />
      </div>
      <div className="edu-row">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void navigator.clipboard
              ?.writeText(out)
              .then(() => toast('📋 ' + L('Nusxa olindi', 'Copied', 'Скопировано')))
          }
        >
          <Copy size={15} /> {L('Natijadan nusxa', 'Copy result', 'Копировать')}
        </Button>
        <Button size="sm" variant="outline" onClick={() => downloadText('matn.txt', out)}>
          <Download size={15} /> .txt
        </Button>
      </div>
      <p className="edu-hint">
        {L(
          'O‘zbek imlo qoidalari: sh, ch, o‘, g‘, yo, yu, ya, so‘z boshidagi e → э. Ruscha o‘zlashma so‘zlarni tekshirib chiqing.',
          'Uzbek rules: sh, ch, o‘, g‘, yo, yu, ya, word-initial e → э. Check Russian loanwords.',
          'Правила узбекского: sh, ch, o‘, g‘, yo, yu, ya.',
        )}
      </p>
    </div>
  );
}

/* ---------- 🔣 So'z sanagich ---------- */
export function WordCounter() {
  const L = useL();
  const [t, setT] = useState('');
  const words = t.match(/[\p{L}\p{N}‘’ʻʼ'-]+/gu) || [];
  const sents = t.split(/[.!?]+/).filter((s) => s.trim().length > 1);
  const paras = t.split(/\n\s*\n/).filter((s) => s.trim()).length;
  const freq = new Map<string, number>();
  const STOP = new Set([
    'va',
    'bu',
    'bilan',
    'uchun',
    'ham',
    'esa',
    'u',
    'bir',
    'deb',
    'emas',
    'the',
    'and',
    'of',
    'и',
    'в',
    'на',
  ]);
  words.forEach((w) => {
    const k = w.toLowerCase();
    if (k.length > 2 && !STOP.has(k)) freq.set(k, (freq.get(k) || 0) + 1);
  });
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const R = (k: string, x: string | number) => (
    <div key={k}>
      <small>{k}</small>
      <b>{x}</b>
    </div>
  );
  return (
    <div className="edu-method">
      <textarea
        className="input"
        rows={10}
        value={t}
        onChange={(e) => setT(e.target.value)}
        placeholder={L('Matnni shu yerga qo‘ying…', 'Paste your text here…', 'Вставьте текст…')}
      />
      <div className="edu-calc-out">
        {R(L('So‘zlar', 'Words', 'Слова'), words.length)}
        {R(L('Belgilar', 'Characters', 'Символы'), t.length)}
        {R(L('Bo‘shliqsiz', 'No spaces', 'Без пробелов'), t.replace(/\s/g, '').length)}
        {R(L('Gaplar', 'Sentences', 'Предложения'), sents.length)}
        {R(L('Xatboshi', 'Paragraphs', 'Абзацы'), paras)}
        {R(
          L('O‘qish vaqti', 'Reading time', 'Чтение'),
          Math.max(1, Math.round(words.length / 200)) + ' ' + L('daq.', 'min', 'мин'),
        )}
        {R(
          L('Nutq vaqti', 'Speaking time', 'Речь'),
          Math.max(1, Math.round(words.length / 130)) + ' ' + L('daq.', 'min', 'мин'),
        )}
        {R(
          L('O‘rtacha gap uzunligi', 'Avg. sentence', 'Сред. предложение'),
          sents.length
            ? Math.round(words.length / sents.length) + ' ' + L('so‘z', 'words', 'слов')
            : '—',
        )}
      </div>
      {top.length > 0 && (
        <p className="edu-hint">
          🔁 {L('Ko‘p takrorlangan so‘zlar', 'Most repeated words', 'Частые слова')}:{' '}
          {top.map(([w, n]) => w + ' (' + n + ')').join(', ')}
        </p>
      )}
    </div>
  );
}

/* ---------- 🔳 QR-kod ---------- */
export function QrMaker() {
  const L = useL();
  const [text, setText] = useState('https://www.tadbirkorlik-asoslari.uz');
  const [color, setColor] = useState('#1f1147');
  const [size, setSize] = useState(10);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !text.trim()) return;
    try {
      const q = qrcode(0, 'M');
      q.addData(text.trim());
      q.make();
      const n = q.getModuleCount(),
        pad = 4;
      c.width = c.height = (n + pad * 2) * size;
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = color;
      for (let r = 0; r < n; r++)
        for (let k = 0; k < n; k++)
          if (q.isDark(r, k)) g.fillRect((k + pad) * size, (r + pad) * size, size, size);
    } catch {}
  }, [text, color, size]);
  return (
    <div className="edu-method">
      <div className="edu-two">
        <div className="edu-form">
          <label className="edu-field">
            {L('Havola yoki matn', 'Link or text', 'Ссылка или текст')}
            <textarea
              className="input"
              rows={3}
              maxLength={1200}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <div className="edu-row">
            <label className="edu-inline">
              {L('Rang', 'Colour', 'Цвет')}
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
            </label>
            <label className="edu-inline">
              {L('O‘lcham', 'Size', 'Размер')}
              <input
                type="range"
                min={4}
                max={16}
                value={size}
                onChange={(e) => setSize(+e.target.value)}
              />
            </label>
          </div>
          <Button
            onClick={() =>
              canvas.current?.toBlob((b) => b && downloadBlob('qr-kod.png', b), 'image/png')
            }
          >
            <Download size={15} /> PNG
          </Button>
        </div>
        <canvas ref={canvas} className="edu-qr-canvas" aria-label="QR" />
      </div>
    </div>
  );
}

/* ---------- 🗓️ Topshiriqlar rejasi ---------- */
type Task = { id: string; t: string; subj: string; due: string; pr: 1 | 2 | 3; done: boolean };
export function Planner() {
  const L = useL();
  const [list, setList] = useState<Task[]>([]);
  const [f, setF] = useState<Omit<Task, 'id' | 'done'>>({ t: '', subj: '', due: '', pr: 2 });
  useEffect(() => setList(load('sq-edu-plan', [])), []);
  useEffect(() => save('sq-edu-plan', list), [list]);
  const days = (d: string) =>
    Math.ceil((new Date(d + 'T23:59:59').getTime() - Date.now()) / 86400000);
  const sorted = [...list].sort(
    (a, b) => +a.done - +b.done || a.due.localeCompare(b.due) || b.pr - a.pr,
  );
  const ics = () => {
    const ev = list
      .filter((x) => x.due && !x.done)
      .map(
        (x) =>
          `BEGIN:VEVENT\r\nUID:${x.id}@unistay\r\nDTSTART;VALUE=DATE:${x.due.replace(/-/g, '')}\r\nSUMMARY:${x.t.replace(/[,;\\]/g, ' ')}${x.subj ? ' (' + x.subj.replace(/[,;\\]/g, ' ') + ')' : ''}\r\nBEGIN:VALARM\r\nTRIGGER:-P1D\r\nACTION:DISPLAY\r\nDESCRIPTION:${x.t.replace(/[,;\\]/g, ' ')}\r\nEND:VALARM\r\nEND:VEVENT`,
      )
      .join('\r\n');
    downloadText(
      'topshiriqlar.ics',
      'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Unistay//Planner//UZ\r\n' +
        ev +
        '\r\nEND:VCALENDAR',
      'text/calendar',
    );
  };
  const done = list.filter((x) => x.done).length;
  return (
    <div className="edu-method">
      <form
        className="edu-row panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.t.trim() || !f.due) return;
          setList([...list, { ...f, t: f.t.trim().slice(0, 120), id: uid(6), done: false }]);
          setF({ ...f, t: '' });
        }}
      >
        <input
          className="input"
          placeholder={L('Topshiriq (masalan, 3-mustaqil ish)', 'Task (e.g. essay 3)', 'Задание')}
          value={f.t}
          onChange={(e) => setF({ ...f, t: e.target.value })}
        />
        <input
          className="input"
          placeholder={L('Fan', 'Subject', 'Предмет')}
          value={f.subj}
          onChange={(e) => setF({ ...f, subj: e.target.value })}
          style={{ maxWidth: 180 }}
        />
        <input
          className="input"
          type="date"
          value={f.due}
          onChange={(e) => setF({ ...f, due: e.target.value })}
          aria-label={L('Muddat', 'Deadline', 'Срок')}
          style={{ maxWidth: 170 }}
        />
        <select
          className="input"
          value={f.pr}
          onChange={(e) => setF({ ...f, pr: +e.target.value as 1 | 2 | 3 })}
          aria-label={L('Muhimlik', 'Priority', 'Приоритет')}
          style={{ maxWidth: 140 }}
        >
          <option value={3}>🔴 {L('Muhim', 'High', 'Высокий')}</option>
          <option value={2}>🟡 {L('O‘rta', 'Medium', 'Средний')}</option>
          <option value={1}>🟢 {L('Past', 'Low', 'Низкий')}</option>
        </select>
        <Button>
          <Plus size={15} /> {L('Qo‘shish', 'Add', 'Добавить')}
        </Button>
      </form>
      {list.length > 0 && (
        <>
          <div className="edu-pct big">
            <i style={{ width: (100 * done) / list.length + '%' }} />
            {done} / {list.length} {L('bajarildi', 'done', 'выполнено')}
          </div>
          <ul className="edu-tasks">
            {sorted.map((x) => {
              const d = x.due ? days(x.due) : 99;
              return (
                <li
                  key={x.id}
                  className={
                    (x.done ? 'is-done ' : '') + (d < 0 ? 'is-late' : d <= 2 ? 'is-soon' : '')
                  }
                >
                  <input
                    type="checkbox"
                    checked={x.done}
                    onChange={() =>
                      setList(list.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)))
                    }
                    aria-label={L('Bajarildi', 'Done', 'Готово')}
                  />
                  <span>
                    <b>
                      {['', '🟢', '🟡', '🔴'][x.pr]} {x.t}
                    </b>
                    <small>
                      {x.subj && x.subj + ' · '}
                      {x.due} ·{' '}
                      {x.done
                        ? '✔'
                        : d < 0
                          ? L(`${-d} kun o‘tdi`, `${-d} days late`, `просрочено на ${-d} дн.`)
                          : d === 0
                            ? L('bugun!', 'today!', 'сегодня!')
                            : L(`${d} kun qoldi`, `${d} days left`, `осталось ${d} дн.`)}
                    </small>
                  </span>
                  <button
                    type="button"
                    aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                    onClick={() => setList(list.filter((y) => y.id !== x.id))}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
          <Button size="sm" variant="outline" onClick={ics}>
            📅 {L('Telefon kalendariga (.ics)', 'To phone calendar (.ics)', 'В календарь (.ics)')}
          </Button>
        </>
      )}
    </div>
  );
}
