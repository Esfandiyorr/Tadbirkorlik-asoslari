'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Eye, History, ImageIcon, RotateCcw, Save, Send } from 'lucide-react';
import { useApp } from '../../provider';
import { Button } from '../../ui/button';
import { Confirm, Sheet, fromLocalInput, timeText, toLocalInput } from '../../admin/kit';
import {
  ALIGN_ROLES,
  BUTTON_SHAPES,
  BUTTON_SHAPE_TITLE,
  CARD_SHAPES,
  CARD_SHAPE_TITLE,
  COLORS,
  COLOR_TITLE,
  DECO_ROLES,
  FONTS,
  FONT_LIMITS,
  FONT_ROLES,
  FONT_ROLE_TITLE,
  HEX,
  MOTIONS,
  MOTION_LEVELS,
  MOTION_LEVEL_TITLE,
  MOTION_TITLE,
  RATIOS,
  SHADOWS,
  SHADOW_TITLE,
  SHAPE_LIMITS,
  SHAPE_TITLE,
  TRACK,
  WEIGHTS,
  contrastIssues,
  familyCss,
  fontOf,
  themeVars,
  type ColorKey,
  type FontRole,
  type FontSpec,
  type ShapeNumber,
  type ThemeSpec,
} from '@/lib/cms/theme';
import type { ImageValue, ThemeAccess } from '@/lib/cms/types';
import type { ThemeView } from '@/lib/server/cms/themes';
import { useDesk } from '../desk';
import { Badge, NoPublish, Seg } from './bits';
import { LayoutEditor } from './layout-editor';
import { MediaPicker } from './media';
import { PreviewPanel } from './preview';

/* 🎨 Dizayn konstruktori: ranglar, shriftlar, tugma va kartochkalar, bo'limlar tartibi, animatsiya, kimga ochilishi.
   Hammasi ro'yxat va xavfsiz chegaralar ichida — CSS yoki JavaScript kiritib bo'lmaydi. Yonida haqiqiy sayt
   namunasi: saqlanmagan o'zgarish ham shu zahoti ko'rinadi. */
export const ACCESS_TITLE: Record<ThemeAccess['mode'], string> = {
  admin: 'Faqat administrator sinovi',
  pilot: 'Sinov guruhi',
  premium: 'Faqat Premium',
  all: 'Hammaga bepul',
  period: 'Muayyan muddatga',
};
const TABS = [
  { id: 'color', name: 'Ranglar' },
  { id: 'font', name: 'Shriftlar' },
  { id: 'shape', name: 'Tugma va kartochka' },
  { id: 'blocks', name: 'Bo‘limlar' },
  { id: 'motion', name: 'Animatsiya' },
  { id: 'about', name: 'Nomi va kimga' },
  { id: 'past', name: 'Versiyalar' },
] as const;
type Tab = (typeof TABS)[number]['id'];
type Form = {
  spec: ThemeSpec;
  name: string;
  desc: string;
  cover: ImageValue | null;
  access: ThemeAccess;
};
const formOf = (t: ThemeView): Form => ({
  spec: t.spec,
  name: t.name,
  desc: t.desc,
  cover: t.cover,
  access: t.access,
});
/** Maydonlar tartibidan qat'i nazar solishtirish: server javobida ular boshqa tartibda kelishi mumkin. */
const plain = (x: unknown): string =>
  JSON.stringify(x, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );

export function ThemeEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const desk = useDesk();
  const t = desk.themes?.themes.find((x) => x.id === id);
  if (!t) return <div className="skeleton h-64" />;
  return <Editor key={t.id} t={t} onClose={onClose} />;
}
function Editor({ t, onClose }: { t: ThemeView; onClose: () => void }) {
  const desk = useDesk();
  const { toast } = useApp();
  const [form, setForm] = useState<Form>(() => formOf(t));
  const [tab, setTab] = useState<Tab>('color');
  // boshqa administrator shu dizaynni o'zgartirgan: mening tahririm yo'qolmaydi, qaysi biri qolishini o'zim tanlayman
  const [other, setOther] = useState(false);
  const seen = useRef(t);
  const now = useRef(form);
  now.current = form;
  /** O'z amalim natijasi: server saqlagan holat olinadi (shu orada yana o'zgartirgan bo'lsam — meniki qoladi). */
  const adopt = (saved: ThemeView, sent?: Form) => {
    seen.current = saved;
    setOther(false);
    if (!sent || now.current === sent) setForm(formOf(saved));
  };
  const [ask, setAsk] = useState<'leave' | 'publish' | null>(null);
  const [look, setLook] = useState(false);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = matchMedia('(min-width: 1180px)');
    const f = () => setWide(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  const edit = desk.can('edit') && t.status !== 'archived';
  const dirty = plain(form) !== plain(formOf(t));
  const issues = useMemo(() => contrastIssues(form.spec), [form.spec]);
  const blocked = issues.some((x) => x.block);
  useEffect(() => {
    const before = seen.current;
    if (before.v === t.v) return;
    seen.current = t;
    const mine = plain(now.current);
    // tahrir yo'q edi yoki saqlangan holat meniki bilan bir xil — yangisi olinadi
    if (mine === plain(formOf(before)) || mine === plain(formOf(t))) setForm(formOf(t));
    else setOther(true);
  }, [t]);
  const spec = (p: Partial<ThemeSpec>) => setForm((f) => ({ ...f, spec: { ...f.spec, ...p } }));
  // saqlanmagan o'zgarish bilan oyna yopilmasin
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [dirty]);
  const save = async (done?: string) => {
    const old = formOf(t);
    const p: Record<string, unknown> = { op: 'theme.save', id: t.id, v: t.v };
    for (const k of ['spec', 'name', 'desc', 'cover', 'access'] as const)
      if (plain(form[k]) !== plain(old[k])) p[k] = form[k];
    const out = await desk.act<{ theme: ThemeView }>('save', p, done);
    if (out) adopt(out.theme, form);
    return out;
  };
  const publish = async () => {
    const saved = dirty ? await save() : { theme: t };
    if (!saved) return;
    await desk.act(
      'publish',
      { op: 'theme.publish', id: t.id, v: saved.theme.v },
      `«${form.name}» nashr qilindi`,
    );
    setAsk(null);
  };
  const preview = (
    <PreviewPanel
      design={t.id}
      spec={form.spec}
      fixedDesign
      onClose={wide ? undefined : () => setLook(false)}
    />
  );
  return (
    <div className="st-theme">
      <div className="st-theme-head">
        <Button size="sm" variant="outline" onClick={() => (dirty ? setAsk('leave') : onClose())}>
          <ArrowLeft size={16} />
          Dizaynlar
        </Button>
        <h3>{form.name}</h3>
        <StatusBadge t={t} />
        {dirty && <Badge tone="draft">Saqlanmagan</Badge>}
        <span className="ad-actions">
          {!wide && (
            <Button size="sm" variant="secondary" onClick={() => setLook(true)}>
              <Eye size={16} />
              Oldindan ko‘rish
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={!dirty || !edit || !!desk.busy}
            onClick={() => void save('Qoralama saqlandi')}
          >
            <Save size={16} />
            Qoralamani saqlash
          </Button>
          <Button
            size="sm"
            disabled={
              !desk.can('publish') ||
              !!desk.busy ||
              (!dirty && !t.dirty && t.status === 'published')
            }
            onClick={() =>
              blocked
                ? (setTab('color'), toast('Avval o‘qilmaydigan ranglarni to‘g‘rilang'))
                : setAsk('publish')
            }
          >
            <Send size={16} />
            Nashr qilish
          </Button>
        </span>
      </div>
      <NoPublish />
      {other && (
        <div className="st-conflict" role="alert">
          <b>
            Bu dizaynni {t.n} ham o‘zgartirgan ({timeText(t.at)}).
          </b>
          <span className="ad-actions">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setForm(formOf(t));
                setOther(false);
              }}
            >
              Uning holatini olish
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOther(false)}>
              Mening tahririm bilan davom etish
            </Button>
          </span>
        </div>
      )}
      <nav className="st-tabs" aria-label="Dizayn sozlamalari">
        {TABS.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-current={tab === x.id ? 'true' : undefined}
            onClick={() => setTab(x.id)}
          >
            {x.name}
            {x.id === 'color' && issues.length > 0 && (
              <span className={'st-dot' + (blocked ? ' is-bad' : '')}>{issues.length}</span>
            )}
          </button>
        ))}
      </nav>
      <div className="st-theme-body">
        <fieldset className="st-panel" disabled={!edit && tab !== 'past'}>
          {tab === 'color' && <Colors spec={form.spec} onChange={spec} issues={issues} />}
          {tab === 'font' && <Fonts spec={form.spec} onChange={spec} />}
          {tab === 'shape' && <Shapes spec={form.spec} onChange={spec} />}
          {tab === 'blocks' && (
            <LayoutEditor value={form.spec.layout} onChange={(layout) => spec({ layout })} />
          )}
          {tab === 'motion' && <Motion spec={form.spec} onChange={spec} />}
          {tab === 'about' && (
            <About t={t} form={form} onChange={(p) => setForm((f) => ({ ...f, ...p }))} />
          )}
          {tab === 'past' && <Versions t={t} dirty={dirty} onRestored={adopt} />}
        </fieldset>
        {wide && <div className="st-theme-live">{preview}</div>}
      </div>
      {look && !wide && (
        <Sheet title={'Ko‘rish: ' + form.name} wide onClose={() => setLook(false)}>
          {preview}
        </Sheet>
      )}
      {ask === 'publish' && (
        <Confirm
          title="Dizaynni nashr qilish"
          text={
            form.access.mode === 'admin'
              ? 'Dizayn nashr qilinadi, lekin hozircha faqat administratorlar ko‘radi. Kimga ochilishini «Nomi va kimga» bo‘limida o‘zgartirasiz.'
              : `Dizayn nashr qilinadi. Ochiq: ${ACCESS_TITLE[form.access.mode].toLowerCase()}. Hech kimga majburan qo‘yilmaydi — foydalanuvchi o‘zi tanlaydi.`
          }
          yes="Nashr qilish"
          busy={!!desk.busy}
          onYes={() => void publish()}
          onClose={() => setAsk(null)}
        >
          {t.users > 0 && (
            <p className="ad-count">
              Bu dizaynni hozir <b>{t.users} kishi</b> tanlagan — ularda yangi versiya chiqadi.
            </p>
          )}
        </Confirm>
      )}
      {ask === 'leave' && (
        <LeaveAsk
          busy={!!desk.busy}
          onSave={() => void save('Qoralama saqlandi').then((ok) => ok && onClose())}
          onDrop={onClose}
          onStay={() => setAsk(null)}
        />
      )}
    </div>
  );
}
/** Saqlanmagan o'zgarish bilan chiqish: uchta yo'l. */
export function LeaveAsk({
  busy,
  count,
  onSave,
  onDrop,
  onStay,
}: {
  busy?: boolean;
  count?: number;
  onSave: () => void;
  onDrop: () => void;
  onStay: () => void;
}) {
  return (
    <Sheet title="Saqlanmagan o‘zgarishlar bor" onClose={onStay}>
      <p className="ad-text">
        {count ? `${count} ta o‘zgarish hali saqlanmagan. ` : ''}Saqlamasdan chiqsangiz, ular
        yo‘qoladi.
      </p>
      <div className="ad-actions">
        <Button disabled={busy} onClick={onSave}>
          Qoralamani saqlash
        </Button>
        <Button variant="danger" disabled={busy} onClick={onDrop}>
          Saqlamasdan chiqish
        </Button>
        <Button variant="outline" onClick={onStay}>
          Tahrirlashni davom ettirish
        </Button>
      </div>
    </Sheet>
  );
}
export function StatusBadge({ t }: { t: ThemeView }) {
  if (t.status === 'archived') return <Badge tone="off">Arxivda</Badge>;
  if (t.status === 'off') return <Badge tone="off">Vaqtincha o‘chirilgan</Badge>;
  if (t.status === 'draft') return <Badge tone="draft">Qoralama</Badge>;
  return (
    <>
      <Badge tone="live">Nashr qilingan</Badge>
      {t.dirty && <Badge tone="draft">Yangi qoralama bor</Badge>}
    </>
  );
}

/* ---------- 🎨 ranglar ---------- */
function ColorField({
  k,
  value,
  bad,
  onChange,
}: {
  k: ColorKey;
  value: string;
  bad?: string;
  onChange: (v: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const put = (raw: string) => {
    setText(raw);
    const v = (raw.startsWith('#') ? raw : '#' + raw).toLowerCase();
    if (HEX.test(v)) onChange(v);
  };
  return (
    <div className={'st-color' + (bad ? ' is-bad' : '')}>
      <input
        type="color"
        value={value}
        aria-label={COLOR_TITLE[k] + ': rang tanlash'}
        onChange={(e) => put(e.target.value)}
      />
      <span>
        <b>{COLOR_TITLE[k]}</b>
        {bad && <small className="st-bad">{bad}</small>}
      </span>
      <input
        type="text"
        value={text}
        maxLength={7}
        spellCheck={false}
        aria-label={COLOR_TITLE[k] + ': HEX kodi'}
        aria-invalid={!HEX.test(text.toLowerCase())}
        onChange={(e) => put(e.target.value.trim())}
        onBlur={() => setText(value)}
      />
    </div>
  );
}
function Colors({
  spec,
  onChange,
  issues,
}: {
  spec: ThemeSpec;
  onChange: (p: Partial<ThemeSpec>) => void;
  issues: ReturnType<typeof contrastIssues>;
}) {
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const now = issues.filter((x) => x.mode === mode),
    other = issues.length - now.length;
  const p = spec.colors[mode];
  return (
    <>
      <Seg
        label="Rang rejimi"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'light', name: 'Yorug‘ rejim' },
          { id: 'dark', name: 'Qorong‘i rejim' },
        ]}
      />
      <Sample spec={spec} dark={mode === 'dark'} />
      {issues.length > 0 ? (
        <div className="st-warn" role="status">
          <b>
            {issues.some((x) => x.block)
              ? 'Ba’zi yozuvlar o‘qilmaydi — shu holatda nashr qilinmaydi.'
              : 'Ba’zi elementlar fondan yaxshi ajralmaydi.'}
          </b>
          <ul>
            {now.map((x) => (
              <li key={x.fg + x.bg}>
                {COLOR_TITLE[x.fg]} «{COLOR_TITLE[x.bg]}» ustida: {x.ratio} (kerak {x.need})
                {!x.block && ' — tavsiya'}
              </li>
            ))}
            {other > 0 && (
              <li>
                {mode === 'light' ? 'Qorong‘i' : 'Yorug‘'} rejimda yana {other} ta
              </li>
            )}
          </ul>
        </div>
      ) : (
        <p className="st-note">Kontrast yetarli: yozuvlar ikkala rejimda ham o‘qiladi (WCAG AA).</p>
      )}
      <div className="st-colors">
        {COLORS.map((k) => {
          const x = now.find((y) => y.fg === k && y.block);
          return (
            <ColorField
              key={mode + k}
              k={k}
              value={p[k]}
              bad={x && `«${COLOR_TITLE[x.bg]}» ustida o‘qilmaydi`}
              onChange={(v) => onChange({ colors: { ...spec.colors, [mode]: { ...p, [k]: v } } })}
            />
          );
        })}
      </div>
    </>
  );
}
/** Kichik jonli namuna: rang, shrift va shakllar birga. */
function Sample({ spec, dark = false }: { spec: ThemeSpec; dark?: boolean }) {
  return (
    <div
      className="st-sample"
      style={themeVars(spec, dark) as React.CSSProperties}
      aria-hidden="true"
    >
      <span className="st-sample-menu">
        <i>Kurslar</i>
        <i className="is-on">Bosh sahifa</i>
      </span>
      <strong>O‘quv yili boshlandi</strong>
      <p>G‘oyadan ishgacha: bugun uchta mavzu kutyapti. Sh, Ch, Ё, Ж harflari.</p>
      <span className="st-sample-card">
        <b>Marketing asoslari</b>
        <small>12 daqiqa qoldi</small>
        <span className="st-sample-bar">
          <i />
        </span>
        <em>86</em>
      </span>
      <span className="st-sample-row">
        <span className="st-sample-btn">Davom etish</span>
        <u>Hammasi</u>
        <span className="st-sample-deco">Omad!</span>
      </span>
      <span className="st-sample-row">
        <small className="is-ok">Bajarildi</small>
        <small className="is-warn">Muddat yaqin</small>
        <small className="is-bad">Xatolik</small>
      </span>
    </div>
  );
}

/* ---------- 🔤 shriftlar ---------- */
function Range({
  label,
  value,
  min,
  max,
  step = 1,
  unit = 'px',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="st-range">
      <span>
        {label}
        <output>
          {value}
          {unit && ' ' + unit}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
function Fonts({ spec, onChange }: { spec: ThemeSpec; onChange: (p: Partial<ThemeSpec>) => void }) {
  const [role, setRole] = useState<FontRole>('h1');
  const f = spec.fonts[role],
    lim = FONT_LIMITS[role];
  const put = (p: Partial<FontSpec>) =>
    onChange({ fonts: { ...spec.fonts, [role]: { ...f, ...p } } });
  const [lo, hi] = fontOf(f.font).weights;
  return (
    <>
      <label className="ad-field">
        Qaysi yozuvlar
        <select value={role} onChange={(e) => setRole(e.target.value as FontRole)}>
          {FONT_ROLES.map((r) => (
            <option key={r} value={r}>
              {FONT_ROLE_TITLE[r]}
            </option>
          ))}
        </select>
      </label>
      <p
        className="st-font-sample"
        style={{
          fontFamily: familyCss(f.font),
          fontSize: f.size,
          fontWeight: f.weight,
          lineHeight: f.line,
          letterSpacing: f.track + 'em',
          textAlign: f.align,
        }}
      >
        {role === 'number'
          ? '1 248 · 95% · 12:30'
          : 'O‘zbekiston, G‘ayrat, Shahar, Choy — Ёлка, Жизнь'}
      </p>
      <fieldset className="st-fonts">
        <legend>Shrift turi</legend>
        {FONTS.map((x) => {
          const off = !!x.deco && !DECO_ROLES.includes(role);
          return (
            <label key={x.id} className={off ? 'is-off' : ''}>
              <input
                type="radio"
                name={'font-' + role}
                checked={f.font === x.id}
                disabled={off}
                onChange={() => {
                  const [a, b] = x.weights;
                  put({
                    font: x.id,
                    weight: WEIGHTS.reduce((m, w) =>
                      w >= a && w <= b && Math.abs(w - f.weight) < Math.abs(m - f.weight) ? w : m,
                    ),
                  });
                }}
              />
              <span style={{ fontFamily: familyCss(x.id) }}>{x.name}</span>
              {off && <small>faqat sarlavha va bezakda</small>}
            </label>
          );
        })}
      </fieldset>
      <Range
        label="O‘lchami"
        value={f.size}
        min={lim.size[0]}
        max={lim.size[1]}
        onChange={(size) => put({ size })}
      />
      <label className="ad-field">
        Qalinligi
        <select value={f.weight} onChange={(e) => put({ weight: Number(e.target.value) })}>
          {WEIGHTS.filter((w) => w >= lo && w <= hi).map((w) => (
            <option key={w} value={w}>
              {w} {w === 400 ? '(oddiy)' : w === 700 ? '(qalin)' : ''}
            </option>
          ))}
        </select>
      </label>
      <Range
        label="Qator balandligi"
        value={f.line}
        min={lim.line[0]}
        max={lim.line[1]}
        step={0.05}
        unit=""
        onChange={(line) => put({ line })}
      />
      <Range
        label="Harflar oralig‘i"
        value={f.track}
        min={TRACK[0]}
        max={TRACK[1]}
        step={0.01}
        unit="em"
        onChange={(track) => put({ track })}
      />
      {ALIGN_ROLES.includes(role) && (
        <Seg
          label="Joylashuvi"
          value={f.align}
          onChange={(align) => put({ align })}
          options={[
            { id: 'left', name: 'Chapda' },
            { id: 'center', name: 'O‘rtada' },
          ]}
        />
      )}
      <p className="bo-hint">
        Shriftlar saytning o‘z serverida turadi (SIL Open Font License). Dars matni va testlarda
        bezak shriftlari ishlatilmaydi.
      </p>
    </>
  );
}

/* ---------- 🔘 shakllar ---------- */
function Shapes({
  spec,
  onChange,
}: {
  spec: ThemeSpec;
  onChange: (p: Partial<ThemeSpec>) => void;
}) {
  const s = spec.shape;
  const put = (p: Partial<ThemeSpec['shape']>) => onChange({ shape: { ...s, ...p } });
  const range = (k: ShapeNumber) => (
    <Range
      key={k}
      label={SHAPE_TITLE[k]}
      value={s[k]}
      min={SHAPE_LIMITS[k][0]}
      max={SHAPE_LIMITS[k][1]}
      onChange={(v) => put({ [k]: v })}
    />
  );
  const shadow = (k: 'buttonShadow' | 'cardShadow', label: string) => (
    <Seg
      label={label}
      value={s[k]}
      onChange={(v) => put({ [k]: v })}
      options={SHADOWS.map((id) => ({ id, name: SHADOW_TITLE[id] }))}
    />
  );
  return (
    <>
      <Sample spec={spec} />
      <h4>Tugmalar</h4>
      <Seg
        label="Tugma shakli"
        value={s.buttonShape}
        onChange={(buttonShape) => put({ buttonShape })}
        options={BUTTON_SHAPES.map((id) => ({ id, name: BUTTON_SHAPE_TITLE[id] }))}
      />
      {s.buttonShape === 'round' && range('buttonRadius')}
      {(['buttonHeight', 'buttonBorder'] as const).map(range)}
      <b className="st-label">Tugma soyasi</b>
      {shadow('buttonShadow', 'Tugma soyasi')}
      <h4>Kartochkalar</h4>
      <Seg
        label="Kartochka shakli"
        value={s.cardShape}
        onChange={(cardShape) => put({ cardShape })}
        options={CARD_SHAPES.map((id) => ({ id, name: CARD_SHAPE_TITLE[id] }))}
      />
      {(
        [
          'cardRadius',
          ...(s.cardShape === 'flat' ? [] : ['cardBorder']),
          'cardGap',
          'cardPad',
        ] as ShapeNumber[]
      ).map(range)}
      {s.cardShape === 'raised' && (
        <>
          <b className="st-label">Kartochka soyasi</b>
          {shadow('cardShadow', 'Kartochka soyasi')}
        </>
      )}
      <b className="st-label">Kurs muqovasi nisbati</b>
      <Seg
        label="Kurs muqovasi nisbati"
        value={s.coverRatio}
        onChange={(coverRatio) => put({ coverRatio })}
        options={RATIOS.map((id) => ({ id, name: id }))}
      />
      <h4>Ikonkalar</h4>
      {range('icon')}
      <p className="bo-hint">
        Tugma balandligi 44 px dan kichik bo‘lmaydi — telefonda bosish qulay bo‘lishi uchun.
      </p>
    </>
  );
}

/* ---------- ✨ animatsiya ---------- */
function Motion({
  spec,
  onChange,
}: {
  spec: ThemeSpec;
  onChange: (p: Partial<ThemeSpec>) => void;
}) {
  const m = spec.motion;
  return (
    <>
      <Seg
        label="Harakat darajasi"
        value={m.level}
        onChange={(level) => onChange({ motion: { ...m, level } })}
        options={MOTION_LEVELS.map((id) => ({ id, name: MOTION_LEVEL_TITLE[id] }))}
      />
      <fieldset className="st-checks" disabled={m.level === 'off'}>
        <legend>Qaysi animatsiyalar</legend>
        {MOTIONS.map((id) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={m.use.includes(id)}
              onChange={(e) =>
                onChange({
                  motion: {
                    ...m,
                    use: MOTIONS.filter((x) => (x === id ? e.target.checked : m.use.includes(x))),
                  },
                })
              }
            />
            {MOTION_TITLE[id]}
          </label>
        ))}
      </fieldset>
      <p className="bo-hint">
        Dars o‘qish va imtihonda chalg‘ituvchi harakat bo‘lmaydi. Qurilmasida «harakatni
        kamaytirish» yoqilgan foydalanuvchida animatsiyalar o‘chadi.
      </p>
    </>
  );
}

/* ---------- 🏷 nomi, muqovasi va kimga ---------- */
function About({
  t,
  form,
  onChange,
}: {
  t: ThemeView;
  form: Form;
  onChange: (p: Partial<Form>) => void;
}) {
  const [pick, setPick] = useState(false);
  const [groups, setGroups] = useState((form.access.groups || []).join(', '));
  const a = form.access;
  const src = form.cover?.small || form.cover?.src;
  return (
    <>
      <label className="ad-field">
        Nomi
        <input
          value={form.name}
          maxLength={60}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </label>
      <label className="ad-field">
        Tavsifi
        <textarea
          rows={2}
          value={form.desc}
          maxLength={240}
          onChange={(e) => onChange({ desc: e.target.value })}
        />
      </label>
      <div className="st-cover">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" />
        ) : (
          <span className="bo-hint">
            Muqova yo‘q — kartochkada dizayn ranglaridan chizilgan namuna turadi.
          </span>
        )}
        <span className="ad-actions">
          <Button size="sm" variant="outline" onClick={() => setPick(true)}>
            <ImageIcon size={15} />
            {src ? 'Muqovani almashtirish' : 'Muqova tanlash'}
          </Button>
          {src && (
            <Button size="sm" variant="ghost" onClick={() => onChange({ cover: null })}>
              Olib tashlash
            </Button>
          )}
        </span>
      </div>
      <fieldset className="st-scope">
        <legend>Kimga ochiq</legend>
        {(Object.keys(ACCESS_TITLE) as ThemeAccess['mode'][]).map((mode) => (
          <label key={mode}>
            <input
              type="radio"
              name={'access-' + t.id}
              checked={a.mode === mode}
              onChange={() =>
                onChange({
                  access:
                    mode === 'pilot'
                      ? { mode, groups: a.groups || [] }
                      : mode === 'period'
                        ? {
                            mode,
                            from: a.from || Date.now(),
                            to: a.to || Date.now() + 14 * 86_400_000,
                          }
                        : { mode },
                })
              }
            />
            {ACCESS_TITLE[mode]}
          </label>
        ))}
      </fieldset>
      {a.mode === 'pilot' && (
        <label className="ad-field">
          Guruhlar (vergul bilan)
          <input
            value={groups}
            placeholder="NM-101, NM-102"
            onChange={(e) => {
              setGroups(e.target.value);
              onChange({
                access: {
                  mode: 'pilot',
                  groups: e.target.value
                    .split(/[,;\n]/)
                    .map((x) => x.trim())
                    .filter(Boolean),
                },
              });
            }}
          />
        </label>
      )}
      {a.mode === 'period' && (
        <div className="st-filters">
          <label className="ad-field">
            Boshlanishi (Toshkent vaqti)
            <input
              type="datetime-local"
              value={toLocalInput(a.from)}
              onChange={(e) => onChange({ access: { ...a, from: fromLocalInput(e.target.value) } })}
            />
          </label>
          <label className="ad-field">
            Tugashi (Toshkent vaqti)
            <input
              type="datetime-local"
              value={toLocalInput(a.to)}
              onChange={(e) => onChange({ access: { ...a, to: fromLocalInput(e.target.value) } })}
            />
          </label>
        </div>
      )}
      <p className="bo-hint">
        Dizayn hech kimga majburan qo‘yilmaydi: foydalanuvchi «Dizaynlar» bo‘limida ko‘rib, o‘zi
        tanlaydi va istagan paytda standart dizaynga qaytadi. Huquqni server tekshiradi.
      </p>
      <dl className="st-facts">
        <div>
          <dt>Kim yaratgan</dt>
          <dd>{t.n}</dd>
        </div>
        <div>
          <dt>Yaratilgan</dt>
          <dd>{timeText(t.createdAt)}</dd>
        </div>
        <div>
          <dt>Oxirgi o‘zgarish</dt>
          <dd>{timeText(t.at)}</dd>
        </div>
        <div>
          <dt>Tanlaganlar</dt>
          <dd>{t.users} kishi</dd>
        </div>
      </dl>
      {pick && (
        <MediaPicker
          cat="premium"
          onClose={() => setPick(false)}
          onPick={(m) => {
            onChange({ cover: { media: m.id, src: m.src, small: m.small, w: m.w, h: m.h } });
            setPick(false);
          }}
        />
      )}
    </>
  );
}

/* ---------- 🕘 versiyalar ---------- */
function Versions({
  t,
  dirty,
  onRestored,
}: {
  t: ThemeView;
  dirty: boolean;
  onRestored: (t: ThemeView) => void;
}) {
  const desk = useDesk();
  const [ask, setAsk] = useState(0);
  if (!t.versions.length)
    return (
      <p className="empty-state">
        Hali nashr qilinmagan. Har nashrda shu yerda yangi versiya paydo bo‘ladi.
      </p>
    );
  return (
    <>
      <ul className="st-versions">
        {t.versions.map((x, i) => (
          <li key={x.n}>
            <span>
              <b>{x.n}-versiya</b> {!i && <Badge tone="live">Oxirgisi</Badge>}
              <small>
                {timeText(x.at)}, {x.by}
              </small>
            </span>
            {(i > 0 || t.dirty) && desk.can('restore') && (
              <Button
                size="sm"
                variant="outline"
                disabled={!!desk.busy}
                onClick={() => setAsk(x.n)}
              >
                <RotateCcw size={14} />
                Tiklash
              </Button>
            )}
          </li>
        ))}
      </ul>
      <p className="bo-hint">
        <History size={14} aria-hidden="true" /> Tiklash yangi versiya bo‘lib nashr qilinadi,
        eskilari o‘chmaydi.
      </p>
      {!!ask && (
        <Confirm
          title={`${ask}-versiyani tiklash`}
          text={
            'Shu versiya sozlamalari yangi versiya bo‘lib nashr qilinadi.' +
            (dirty || t.dirty
              ? ' Nashr qilinmagan qoralama o‘rniga ham shu versiya qo‘yiladi.'
              : '')
          }
          yes="Tiklash"
          busy={!!desk.busy}
          onClose={() => setAsk(0)}
          onYes={() =>
            void desk
              .act<{ theme: ThemeView }>(
                'restore',
                { op: 'theme.restore', id: t.id, v: t.v, n: ask },
                `${ask}-versiya tiklandi`,
              )
              .then((out) => {
                if (out) onRestored(out.theme);
                setAsk(0);
              })
          }
        />
      )}
    </>
  );
}
