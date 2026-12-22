'use client';
import { useEffect, useState } from 'react';
import { ExternalLink, History, Save, ShieldCheck } from 'lucide-react';
import { useApp } from '../../provider';
import { Button } from '../../ui/button';
import { Confirm, LoadFail, timeText, useAdminData } from '../../admin/kit';
import { roleTitle, type StaffView } from '@/lib/admin/duties';
import { ADMIN_PERMS, CMS_PERMS, PERM_TITLE, type CmsMode, type CmsPerm } from '@/lib/cms/types';
import { useDesk } from '../desk';
import { Badge } from './bits';

/* 🛟 «Tiklash va zaxira»: tizim holati (yopiq sinov / hammaga / o'chirilgan), xavfsiz ko'rinish, zaxira va
   vakolatlar. Holatni va vakolatni faqat bosh administrator o'zgartiradi. */
const MODES: { id: CmsMode; name: string; text: string }[] = [
  {
    id: 'test',
    name: 'Yopiq sinov',
    text: 'Nashr qilingan o‘zgarishni faqat vakolatli xodimlar ko‘radi. Boshqalar saytni avvalgidek ko‘radi.',
  },
  {
    id: 'all',
    name: 'Hammaga ochiq',
    text: 'Nashr qilingan matn, rasm va dizaynlar hamma foydalanuvchilarga ko‘rinadi.',
  },
  {
    id: 'off',
    name: 'O‘chirilgan (xavfsiz standart)',
    text: 'Hamma, jumladan administrator ham, standart ko‘rinishni ko‘radi. O‘zgarishlar o‘chmaydi, faqat ko‘rsatilmaydi.',
  },
];
function Mode() {
  const desk = useDesk();
  const mode = desk.state!.cfg.mode;
  const [ask, setAsk] = useState<CmsMode | null>(null);
  const next = MODES.find((m) => m.id === ask);
  return (
    <section className="bo-card">
      <h3>Tizim holati</h3>
      <ul className="st-modes">
        {MODES.map((m) => (
          <li key={m.id} className={m.id === mode ? 'is-on' : ''}>
            <span>
              <b>{m.name}</b>
              <small>{m.text}</small>
            </span>
            {m.id === mode ? (
              <Badge tone={m.id === 'off' ? 'off' : 'live'}>Hozir shunday</Badge>
            ) : (
              desk.state!.chief && (
                <Button size="sm" variant="outline" onClick={() => setAsk(m.id)}>
                  Shunga o‘tkazish
                </Button>
              )
            )}
          </li>
        ))}
      </ul>
      {!desk.state!.chief && (
        <p className="bo-hint">Holatni faqat bosh administrator o‘zgartiradi.</p>
      )}
      {next && (
        <Confirm
          title={next.name}
          text={next.text}
          yes="Ha, o‘tkazish"
          danger={next.id === 'off'}
          busy={!!desk.busy}
          onClose={() => setAsk(null)}
          onYes={() =>
            void desk
              .act(
                'mode',
                { op: 'mode', mode: next.id },
                'Holat o‘zgardi: ' + next.name.toLowerCase(),
              )
              .then(() => setAsk(null))
          }
        />
      )}
    </section>
  );
}
function Safe() {
  const desk = useDesk();
  return (
    <section className="bo-card">
      <h3>
        <ShieldCheck size={18} aria-hidden="true" /> Xato dizayn saytni buzsa
      </h3>
      <ol className="st-steps">
        <li>
          Manzil oxiriga <code>?xavfsiz=1</code> qo‘shib oching — sayt shu oynada hech qanday
          dizayn, matn va rasm o‘zgarishisiz ochiladi. Kirish va darslar ishlaydi.
        </li>
        <li>
          Shu bo‘limga kirib, «O‘chirilgan (xavfsiz standart)» holatini yoqing — hamma darhol
          standart ko‘rinishga qaytadi.
        </li>
        <li>
          «O‘zgarishlar tarixi»dan xato nashrni ortga qaytaring yoki dizaynning oldingi versiyasini
          tiklang.
        </li>
        <li>Holatni yana «Hammaga ochiq»qa o‘tkazing.</li>
      </ol>
      <div className="ad-actions">
        <Button size="sm" variant="outline" asChild>
          <a href="/?xavfsiz=1#home" target="_blank" rel="noopener">
            <ExternalLink size={15} />
            Xavfsiz ko‘rinishni ochish
          </a>
        </Button>
      </div>
      {!!desk.state!.cfg.at && (
        <p className="bo-hint">
          Oxirgi nashr: {desk.state!.cfg.rev}-nashr, {timeText(desk.state!.cfg.at)}.
        </p>
      )}
    </section>
  );
}

/** Kontent vakolatlari: 8 ta amal alohida beriladi. */
function Perms() {
  const desk = useDesk();
  const { data, error, load, busy } = useAdminData<StaffView>('/api/admin/staff');
  const [edit, setEdit] = useState<Record<string, CmsPerm[]>>({});
  const rows = desk.state!.cfg.perms;
  useEffect(() => setEdit({}), [rows]);
  if (!desk.state!.chief) return null;
  const DEFAULT: CmsPerm[] = ['view', 'text', 'image', 'design', 'edit'];
  return (
    <section className="bo-card">
      <h3>Vakolatlar</h3>
      <p className="bo-hint">
        Administratorga dastlab qoralama bilan ishlash ochiq; nashr qilish, tiklash va arxivlashni
        alohida berasiz. Administrator bo‘lmagan xodimga nashr huquqi berilmaydi.
      </p>
      {error && <LoadFail detail={error.message} retry={load} busy={busy === 'load'} />}
      {!data && !error && <div className="skeleton h-64" />}
      <ul className="st-people">
        {data?.people
          .filter((p) => !p.chief)
          .map((p) => {
            const row = rows?.find((x) => x.uid === p.id);
            const has = row ? row.perms : p.role === 'admin' ? DEFAULT : [];
            const now = edit[p.id] || has;
            const dirty = CMS_PERMS.some((x) => now.includes(x) !== has.includes(x));
            return (
              <li key={p.id}>
                <b>{p.name}</b> <small>{roleTitle(p)}</small>
                <div className="st-checks">
                  {CMS_PERMS.map((x) => (
                    <label key={x}>
                      <input
                        type="checkbox"
                        checked={now.includes(x)}
                        disabled={p.role !== 'admin' && ADMIN_PERMS.includes(x)}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            [p.id]: e.target.checked
                              ? Array.from(new Set([...now, x, 'view' as const]))
                              : x === 'view'
                                ? []
                                : now.filter((y) => y !== x),
                          })
                        }
                      />
                      {PERM_TITLE[x]}
                    </label>
                  ))}
                </div>
                {dirty && (
                  <Button
                    size="sm"
                    disabled={!!desk.busy}
                    onClick={() =>
                      void desk.act(
                        'perms',
                        { op: 'perms', uid: p.id, perms: now },
                        'Vakolat saqlandi',
                      )
                    }
                  >
                    <Save size={15} />
                    Saqlash
                  </Button>
                )}
              </li>
            );
          })}
      </ul>
      {data && !data.people.some((p) => !p.chief) && (
        <p className="bo-hint">
          Boshqa xodim yo‘q. Xodimlar «Xodimlar va vakolatlar» bo‘limida qo‘shiladi.
        </p>
      )}
    </section>
  );
}

export function Restore({
  openHistory,
  openBackup,
}: {
  openHistory: () => void;
  openBackup?: () => void;
}) {
  const { data } = useApp();
  const standalone = !!data?.enabledModules?.includes('backups');
  return (
    <>
      <Mode />
      <Safe />
      <section className="bo-card">
        <h3>Zaxira va tiklash</h3>
        <p className="ad-text">
          Kunlik zaxiraga sayt matnlari, rasmlar, logotiplar, dizaynlar, qoralamalar, versiyalar,
          tarix, foydalanuvchilarning dizayn tanlovi va rejalar ham kiradi. Bitta o‘zgarishni
          tiklash uchun zaxira shart emas — «O‘zgarishlar tarixi»dan foydalaning.
        </p>
        <div className="ad-actions">
          <Button variant="outline" onClick={openHistory}>
            <History size={16} />
            O‘zgarishlar tarixi
          </Button>
          {openBackup && (
            <Button variant="outline" onClick={openBackup}>
              Zaxira bo‘limini ochish
            </Button>
          )}
          {standalone && (
            <Button variant="outline" asChild>
              <a href="#zaxiralar">Zaxiralar</a>
            </Button>
          )}
        </div>
      </section>
      <Perms />
    </>
  );
}
