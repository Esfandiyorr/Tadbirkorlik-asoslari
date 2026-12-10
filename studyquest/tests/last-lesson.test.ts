import { it, expect, beforeEach } from 'vitest';
import { forgetLastLesson, readLastLesson, rememberLesson } from '../lib/last-lesson';

beforeEach(() => {
  const m = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
});

it('remembers the last opened lesson per user', () => {
  rememberLesson('a', 'm3', 1000);
  rememberLesson('b', 'm7', 1000);
  expect(readLastLesson('a', 2000)).toEqual({ id: 'm3', at: 1000 });
  expect(readLastLesson('b', 2000)?.id).toBe('m7');
  forgetLastLesson('a');
  expect(readLastLesson('a', 2000)).toBeNull();
});

it('ignores old, future and broken records', () => {
  rememberLesson('a', 'm3', 0);
  expect(readLastLesson('a', 31 * 864e5)).toBeNull();
  rememberLesson('a', 'm3', 10 * 6e4);
  expect(readLastLesson('a', 0)).toBeNull();
  localStorage.setItem('sq-last-lesson:a', '{bad');
  expect(readLastLesson('a')).toBeNull();
});
