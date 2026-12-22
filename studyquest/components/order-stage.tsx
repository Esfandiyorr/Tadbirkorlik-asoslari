'use client';
import { useApp } from './provider';
import { tr } from '@/lib/points';
import {
  SERVICE_DIRS,
  STAGE_LABEL,
  STAGE_TEXT,
  TRACK,
  formatSum,
  priceText,
  serviceKind,
  type OrderStage,
  type ServicePrice,
  type ServiceDir,
  type ServiceOrder,
  type Tri,
} from '@/lib/services';
import type { Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

/* 📦 10: buyurtma bosqichi va shartlari — buyurtmachi, administrator va ijrochida bir xil ko'rinadi. */

/** Xizmat nomi: buyurtma paytidagi nom (katalogda keyin o'zgargan bo'lsa ham). */
export const orderKind = (lang: Lang, o: Pick<ServiceOrder, 'kind' | 'terms'>) => {
  const name = o.terms?.name || serviceKind(o.kind)?.name;
  return name ? tr(lang, ...name) : o.kind;
};

export function StageBadge({ stage, name }: { stage: OrderStage; name?: Tri }) {
  const { lang } = useApp();
  return (
    <span className={'os-badge is-' + stage}>{tr(lang, ...(name || STAGE_LABEL[stage]))}</span>
  );
}

/** Kuzatuv chizig'i. Telefonda faqat hozirgi bosqich nomi yoziladi, qolgani — chiziq. */
export function StageTrack({ stage }: { stage: OrderStage }) {
  const { lang } = useApp();
  const at = (TRACK as readonly OrderStage[]).indexOf(stage);
  return (
    <ol
      className="os-track"
      aria-label={tr(lang, 'Bosqichlar', 'Stages', 'Этапы', 'services.stages.aria')}
    >
      {TRACK.map((s, i) => (
        <li
          key={s}
          className={i < at || stage === 'done' ? 'done' : i === at ? 'now' : ''}
          aria-current={i === at ? 'step' : undefined}
        >
          <span>{tr(lang, ...STAGE_LABEL[s])}</span>
        </li>
      ))}
    </ol>
  );
}

/** Hozir nima bo'lyapti va keyin nima bo'ladi. */
export function StageNow({ stage }: { stage: OrderStage }) {
  const { lang } = useApp();
  return (
    <p className="os-now" role="status">
      <b>{tr(lang, ...STAGE_LABEL[stage])}</b>
      <span>{tr(lang, ...STAGE_TEXT[stage])}</span>
    </p>
  );
}

/** Narx, muddat, natija (va yo'nalish). Buyurtma berishdan oldin — katalogdagi, keyin — buyurtmadagi nusxa. */
export function Terms({
  price,
  days,
  result,
  dir,
  total,
  hidePrice,
}: {
  price: ServicePrice;
  days?: string;
  result?: Tri;
  dir?: ServiceDir;
  total?: number;
  hidePrice?: boolean;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  return (
    <dl className="os-terms">
      {!hidePrice && (
        <div>
          <dt>{L('Narx', 'Price', 'Цена', 'services.price.label')}</dt>
          <dd>{total ? formatSum(total) : priceText(price, lang)}</dd>
        </div>
      )}
      <div>
        <dt>{L('Muddat', 'Time needed', 'Срок', 'services.time-needed.label')}</dt>
        <dd>
          {days ||
            L('Kelishiladi', 'By agreement', 'По договорённости', 'services.by-agreement.text')}
        </dd>
      </div>
      {dir && (
        <div>
          <dt>{L('Yordam turi', 'Type of help', 'Вид помощи', 'services.type-help.label')}</dt>
          <dd>{tr(lang, ...SERVICE_DIRS[dir])}</dd>
        </div>
      )}
      {result && (
        <div className="is-wide">
          <dt>{L('Natija', 'You get', 'Результат', 'services.get.label')}</dt>
          <dd>{tr(lang, ...result)}</dd>
        </div>
      )}
    </dl>
  );
}
