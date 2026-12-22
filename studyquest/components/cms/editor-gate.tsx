'use client';
import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { useApp } from '../provider';
import { EDIT_EVENT, editorOn, stopEditor } from './editor-switch';

/* 🚪 Vizual muharrir eshigi: kodi va uslubi faqat vakolatli xodim «Saytni tahrirlash»ni bosganda yuklanadi. */
const VisualEditor = lazy(() => import('./editor'));

/** Muharrirdagi xato saytning o'zini yiqitmasin: muharrir yopiladi, sahifa ishlayveradi. */
class Guard extends Component<{ children: ReactNode; onFail: () => void }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.bad ? null : this.props.children;
  }
}
export function EditorGate() {
  const { toast } = useApp();
  const [on, setOn] = useState(false);
  useEffect(() => {
    // oldindan ko'rish oynasining ichida muharrir ochilmaydi
    const sync = () => setOn(window.parent === window && editorOn());
    sync();
    window.addEventListener(EDIT_EVENT, sync);
    return () => window.removeEventListener(EDIT_EVENT, sync);
  }, []);
  if (!on) return null;
  return (
    <Guard
      onFail={() => {
        stopEditor();
        toast('Muharrir ochilmadi. Internetni tekshirib, qayta urining.');
      }}
    >
      <Suspense fallback={null}>
        <VisualEditor />
      </Suspense>
    </Guard>
  );
}
