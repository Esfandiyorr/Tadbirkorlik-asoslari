'use client';
import { useState, type FormEvent } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useApp } from '../../provider';
import { Button } from '../../ui/button';
import { timeText } from '../../admin/kit';
import { publishSiteContent, type SiteContent } from '../../site-content';
import { useDesk } from '../desk';

/* 🗃 Oldingi (kalitlardan avvalgi) tahrirlar. Ular o'chirilmaydi: kalitli yozuvlarga qoralama qilib o'tkazish
   mumkin, kalitsiz joylarda (dars slaydlari, katalog) esa avvalgidek ishlaydi. */
export function LegacyTexts() {
  const desk = useDesk();
  const { request, toast } = useApp();
  const [manual, setManual] = useState({ o: '', n: '' });
  const [busy, setBusy] = useState('');
  const list = desk.state?.legacy || [];
  const ready = list.filter((x) => x.places.length);
  const send = async (input: unknown, key: string, done: string) => {
    setBusy(key);
    try {
      const r = await request('/api/platform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'siteText', input }),
      });
      const v = await r.json();
      if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message || 'Saqlanmadi');
      publishSiteContent(v as SiteContent);
      await desk.reload();
      toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    } finally {
      setBusy('');
    }
  };
  if (!desk.can('text')) return null;
  return (
    <details className="bo-card st-legacy">
      <summary>Oldingi tahrirlar va dars slaydlaridagi yozuvlar ({list.length})</summary>
      <p className="bo-hint">
        Dars slaydlari va katalogdagi yozuvlarning alohida kaliti yo‘q: ular shu yerda, butun saytda
        birdan almashadi va darhol ko‘rinadi.
      </p>
      {ready.length > 0 && (
        <div className="st-note">
          <p>
            {ready.length} ta oldingi tahrir endi alohida boshqarilishi mumkin. O‘tkazilsa, qoralama
            bo‘lib tushadi — saytda hech narsa darhol o‘zgarmaydi, eski yozuv ham saqlanadi.
          </p>
          <Button
            size="sm"
            disabled={!!desk.busy}
            onClick={() =>
              void desk
                .act<{ added: number }>('legacy', { op: 'legacy' })
                .then(
                  (r) =>
                    r &&
                    toast(
                      r.added
                        ? `${r.added} ta qoralama yaratildi`
                        : 'Hammasi allaqachon o‘tkazilgan',
                    ),
                )
            }
          >
            Yangi tizimga o‘tkazish
          </Button>
        </div>
      )}
      <ul className="st-list">
        {list.map((x) => (
          <li key={x.o}>
            <span className="st-row is-plain">
              <span className="st-row-main">
                <b>{x.n}</b>
                <s>{x.o}</s>
                <small>
                  {timeText(x.at)}
                  {x.by ? ', ' + x.by : ''} ·{' '}
                  {x.places.length ? `${x.places.length} ta kalitli joy` : 'kalitsiz joy'}
                </small>
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={!!busy}
                onClick={() => void send({ op: 'remove', o: x.o }, x.o, 'Asl holiga qaytarildi')}
              >
                <RotateCcw size={14} />
                Asl holiga
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <form
        className="st-manual"
        onSubmit={async (e: FormEvent) => {
          e.preventDefault();
          if (await send({ op: 'set', o: manual.o, n: manual.n }, 'manual', 'Matn saqlandi'))
            setManual({ o: '', n: '' });
        }}
      >
        <label className="ad-field">
          Slayddagi yozuv (aynan ko‘ringanidek)
          <input
            value={manual.o}
            maxLength={2000}
            onChange={(e) => setManual({ ...manual, o: e.target.value })}
            required
          />
        </label>
        <label className="ad-field">
          Yangi yozuv
          <input
            value={manual.n}
            maxLength={2000}
            onChange={(e) => setManual({ ...manual, n: e.target.value })}
            required
          />
        </label>
        <Button size="sm" type="submit" disabled={!!busy || !manual.o.trim() || !manual.n.trim()}>
          <Save size={15} />
          Almashtirish
        </Button>
      </form>
    </details>
  );
}
