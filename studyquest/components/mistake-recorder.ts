'use client';
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useApp } from './provider';
import { useLearnFeed } from './learn-feed';
import { Answer, post } from './mistakes';

const QUEUE = (uid: string) => 'sq-mist-' + uid;
function queued(uid: string): Answer[] {
  try {
    const v = JSON.parse(localStorage.getItem(QUEUE(uid)) || '[]');
    return Array.isArray(v) ? v.slice(-60) : [];
  } catch {
    return [];
  }
}
function keep(uid: string, list: Answer[]) {
  try {
    if (list.length) localStorage.setItem(QUEUE(uid), JSON.stringify(list.slice(-60)));
    else localStorage.removeItem(QUEUE(uid));
  } catch {
    // xotira to'la yoki yopiq — javob yo'qoladi, test o'zi buzilmaydi
  }
}

/** Dars sahifasi: taqdimotdagi mavzu testi javoblarini daftarga yuboradi (internet uzilsa — keyinroq). */
export function useMistakeRecorder(lesson: string, frame: RefObject<HTMLIFrameElement | null>) {
  const { data, request } = useApp();
  const { feed, reload } = useLearnFeed();
  const uid = data?.user?.id || '';
  const open = !!uid && !!feed?.mistakes?.open;
  const busy = useRef(false);
  const flush = useCallback(async () => {
    if (!uid || busy.current) return;
    busy.current = true;
    try {
      let list = queued(uid);
      while (list.length) {
        const r = await post(request, { op: 'answer', ...list[0] }).catch(() => null);
        // tarmoq yoki server ishlamayapti — navbat qoladi; boshqa javob (400, 404, yopiq) — tashlanadi
        if (!r || r.status >= 500) break;
        list = list.slice(1);
        keep(uid, list);
      }
    } finally {
      busy.current = false;
    }
  }, [uid, request]);
  useEffect(() => {
    if (!open) return;
    void flush();
    const online = () => void flush();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [open, flush]);
  useEffect(() => {
    if (!open) return;
    let sent = false;
    const handle = (e: MessageEvent) => {
      const m = e.data;
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        m?.source !== 'studyquest-legacy' ||
        m.type !== 'quiz' ||
        m.topic !== lesson ||
        !Number.isInteger(m.qi) ||
        !Number.isInteger(m.ai)
      )
        return;
      const a: Answer = {
        t: lesson,
        qi: m.qi,
        ai: m.ai,
        open: typeof m.open === 'boolean' ? m.open : null,
        v: typeof m.v === 'string' ? m.v.slice(0, 24) : '',
      };
      keep(uid, [...queued(uid), a]);
      sent = true;
      void flush();
    };
    window.addEventListener('message', handle);
    return () => {
      window.removeEventListener('message', handle);
      // darsdan chiqqanda «Bugun» yangi holatni ko'rsatsin
      if (sent) void reload();
    };
  }, [open, lesson, frame, uid, flush, reload]);
}
