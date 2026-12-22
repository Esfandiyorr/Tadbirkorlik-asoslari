'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, ReceiptText, X } from 'lucide-react';
import { useApp } from './provider';
import { ImagePick } from './image-pick';
import { shrink } from './site-content';
import { loadOrderFile, saveOrderFile, sendOrderFile } from './service-files';
import { Button } from './ui/button';
import { tr } from '@/lib/points';
import type { OrderFile } from '@/lib/services';
import type { Vars } from '@/lib/cms/runtime';

/* 🧾 To'lov cheki: buyurtmachi «To'lov qildim» oldidan chek rasmini (Click/Payme skrinshoti yoki surati) tanlaydi —
   rasm brauzerda kichraytiriladi va buyurtmaning «pay» fayli bo'lib yuklanadi (lib/server/services.ts). Chekni faqat
   buyurtmachining o'zi va administrator ko'radi; administrator to'lovni shu rasmga qarab tasdiqlaydi. */

type Req = (url: string, init?: RequestInit) => Promise<Response>;
const EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
};

/** Tanlangan chek rasmini buyurtmaga yuklaydi (o — «<buyurtmachi>/<buyurtma>»). */
export async function uploadReceipt(request: Req, o: string, id: string, blob: Blob) {
  const ext = EXT[blob.type];
  if (!ext) throw new Error('Chek uchun PNG, JPG yoki WEBP rasm tanlang.');
  const file = new File([blob], 'chek.' + ext, { type: blob.type });
  await sendOrderFile(request, 'me', o, { id }, file, undefined, { side: 'pay' });
}

/** Chek rasmini tanlash (kichik ko'rinishi bilan). big — katta maydon: butun maydon bosiladi yoki rasm sudrab
    tashlanadi, tanlangan chek katta ko'rinadi (obuna sotib olishda — avval chek, keyin so'rov). */
export function ReceiptPick({
  value,
  onChange,
  accept,
  big,
}: {
  value: Blob | null;
  onChange: (b: Blob | null) => void;
  accept?: string;
  big?: boolean;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  if (big) return <ReceiptDrop value={value} onChange={onChange} accept={accept} />;
  return (
    <div className="receipt-pick">
      <ImagePick
        value={value}
        max={1600}
        accept={accept}
        onChange={onChange}
        label={L(
          '📷 Chek rasmini yuklash',
          '📷 Upload the receipt',
          '📷 Загрузить чек',
          'services.upload-receipt.label',
        )}
        hint={L(
          'Click, Payme yoki bank ilovasidagi chekning skrinshoti yoki surati — summa va sana ko‘rinsin.',
          'A screenshot or photo of the receipt from Click, Payme or your bank app — the amount and date must be visible.',
          'Скриншот или фото чека из Click, Payme или банковского приложения — сумма и дата должны быть видны.',
          'services.screenshot-photo-receipt-from.text',
        )}
      />
    </div>
  );
}

function ReceiptDrop({
  value,
  onChange,
  accept = 'image/png,image/jpeg,image/webp',
}: {
  value: Blob | null;
  onChange: (b: Blob | null) => void;
  accept?: string;
}) {
  const { lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [over, setOver] = useState(false);
  const url = useMemo(() => (value ? URL.createObjectURL(value) : ''), [value]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const take = async (f: File | undefined) => {
    if (!f) return;
    if (!/^image\//.test(f.type))
      return toast(
        L(
          'Chek rasmini tanlang.',
          'Choose a receipt picture.',
          'Выберите картинку чека.',
          'services.choose-receipt-picture.message',
        ),
      );
    try {
      onChange(await shrink(f, 1600));
    } catch (err) {
      toast((err as Error).message);
    }
  };
  return (
    <div
      className={'receipt-pick receipt-drop' + (url ? ' has-file' : '') + (over ? ' is-over' : '')}
    >
      <label
        className="receipt-drop-zone"
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void take(e.dataTransfer.files?.[0]);
        }}
      >
        {url ? (
          <img
            loading="lazy"
            decoding="async"
            src={url}
            alt={L(
              'Tanlangan chek',
              'Chosen receipt',
              'Выбранный чек',
              'services.chosen-receipt.alt',
            )}
          />
        ) : (
          <>
            <ReceiptText size={44} aria-hidden="true" />
            <b>
              {L(
                '📷 Chek rasmini yuklang',
                '📷 Upload the receipt',
                '📷 Загрузите чек',
                'services.upload-receipt-2.label',
              )}
            </b>
            <small>
              {L(
                'Click, Payme yoki bank ilovasidagi chekning skrinshoti yoki surati — summa va sana ko‘rinsin.',
                'A screenshot or photo of the receipt from Click, Payme or your bank app — the amount and date must be visible.',
                'Скриншот или фото чека из Click, Payme или банковского приложения — сумма и дата должны быть видны.',
                'services.screenshot-photo-receipt-from-2.text',
              )}
            </small>
            <span className="receipt-drop-btn">
              {L(
                'Rasm tanlash',
                'Choose a picture',
                'Выбрать картинку',
                'services.choose-picture.label',
              )}
            </span>
          </>
        )}
        <input
          type="file"
          accept={accept}
          aria-label={L(
            'Chek rasmi',
            'Receipt picture',
            'Картинка чека',
            'services.receipt-picture.aria',
          )}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            void take(f);
          }}
        />
      </label>
      {url && (
        <div className="receipt-drop-bar">
          <span>
            <CheckCircle2 size={17} aria-hidden="true" />{' '}
            {L(
              'Chek yuklandi',
              'Receipt attached',
              'Чек прикреплён',
              'services.receipt-attached.text',
            )}
          </span>
          <button type="button" onClick={() => onChange(null)}>
            <X size={15} aria-hidden="true" />{' '}
            {L('Olib tashlash', 'Remove', 'Убрать', 'services.remove.button')}
          </button>
        </div>
      )}
    </div>
  );
}

/** Admin ro‘yxatida chek faqat tugma bosilganda yuklanadi. */
export function ReceiptPreviewButton(source: { src: string } | { order: string; file: OrderFile }) {
  const { lang, request, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!url) return;
    dialog.current?.showModal();
    return () => URL.revokeObjectURL(url);
  }, [url]);
  const pdf = 'file' in source && source.file.ext === 'pdf';
  const label = pdf
    ? L('Chekni yuklab olish', 'Download receipt', 'Скачать чек', 'services.download-receipt.text')
    : L('Chekni ko‘rish', 'View receipt', 'Посмотреть чек', 'services.view-receipt.text');

  async function open() {
    setBusy(true);
    try {
      let blob: Blob;
      if ('src' in source) {
        const r = await request(source.src);
        if (!r.ok)
          throw new Error(
            (await r.json().catch(() => ({}))).error ||
              L(
                'Chek topilmadi.',
                'Receipt unavailable.',
                'Чек недоступен.',
                'services.receipt-unavailable.error',
              ),
          );
        blob = await r.blob();
      } else if (pdf) {
        await saveOrderFile(request, source.order, source.file);
        return;
      } else {
        blob = await loadOrderFile(request, source.order, source.file);
      }
      if (mounted.current) setUrl(URL.createObjectURL(blob));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  const title = L(
    'To‘lov cheki',
    'Payment receipt',
    'Чек об оплате',
    'services.payment-receipt.text',
  );
  return (
    <>
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void open()}>
        {pdf ? <Download size={15} /> : <ReceiptText size={15} />}
        {busy ? L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'services.loading.button') : label}
      </Button>
      {url && (
        <dialog
          className="panel pa-receipt receipt-preview"
          aria-label={title}
          ref={dialog}
          onClose={() => setUrl('')}
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
        >
          <button
            type="button"
            className="av-close"
            aria-label={L('Yopish', 'Close', 'Закрыть', 'services.close-5.aria')}
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
          {/* blob allaqachon xotirada: «lazy» kerak emas — yopiq (display: none) oynada yaratilgan lazy rasmni
              brauzer oyna ochilgandan keyin ham ba'zan yuklamay turadi (sekin mashinada sinov shu sababli yiqilardi) */}
          <img decoding="async" src={url} alt={title} />
        </dialog>
      )}
    </>
  );
}

/** Yuklangan cheklar: rasm — kichik ko'rinishda (bosilsa — to'liq o'lchamda), PDF — yuklab olish tugmasi. */
export function Receipts({ o, files }: { o: string; files: OrderFile[] }) {
  const { lang } = useApp();
  if (!files.length) return null;
  return (
    <div className="receipts">
      <small className="muted">
        🧾{' '}
        {tr(
          lang,
          'To‘lov cheki',
          'Payment receipt',
          'Чек об оплате',
          'services.payment-receipt-2.text',
        )}
      </small>
      <ul>
        {files.map((f) => (
          <li key={f.id}>
            <ReceiptItem o={o} f={f} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReceiptItem({ o, f }: { o: string; f: OrderFile }) {
  const { lang, request, toast } = useApp();
  const [url, setUrl] = useState('');
  const image = f.ext !== 'pdf';
  useEffect(() => {
    if (!image) return;
    let live = true,
      made = '';
    loadOrderFile(request, o, f)
      .then((b) => {
        made = URL.createObjectURL(b);
        if (live) setUrl(made);
        else URL.revokeObjectURL(made);
      })
      .catch(() => {});
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, o, f.id, image]);
  if (!image)
    return (
      <button
        type="button"
        className="receipt-pdf"
        onClick={() => saveOrderFile(request, o, f).catch((e) => toast((e as Error).message))}
      >
        <Download size={14} /> {f.name}
      </button>
    );
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className="receipt-thumb">
      <img
        loading="lazy"
        decoding="async"
        src={url}
        alt={tr(
          lang,
          'To‘lov cheki',
          'Payment receipt',
          'Чек об оплате',
          'services.payment-receipt.alt',
        )}
      />
    </a>
  ) : (
    <span className="receipt-thumb is-loading" aria-hidden="true" />
  );
}
