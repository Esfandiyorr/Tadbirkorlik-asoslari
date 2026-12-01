'use client';
import { useMemo, type ComponentType } from 'react';
import dynamic from 'next/dynamic';
import { useApp } from '../provider';
import { navigate } from '../dashboard';
import { Button } from '../ui/button';
import type { ArenaMe } from '../arena-online';
import { builtinItem, mergeCatalog, T3 } from '@/lib/edu/catalog';
import { useEduCatalog } from './hub';
import { ToolHead, useL } from './ui';
import { Guide, GUIDES } from './guides';

/* 🧰 Vosita sahifasi: #arena/t/<id>[~ulashilgan ma'lumot]. Har bir to'plam alohida yuklanadi (sahifa tez ochiladi). */

type P = { share?: string; me: ArenaMe | null };
const wait = () => <div className="skeleton h-40" />;
const D = <T,>(load: () => Promise<ComponentType<T>>) =>
  dynamic(load, { ssr: false, loading: wait }) as ComponentType<T>;

const games = () => import('./games-kit');
const games2 = () => import('./games-kit2');
const methods = () => import('./methods-kit');
const live = () => import('./live-tools');
const tools = () => import('./tools-kit');
const student = () => import('./student-kit');

const TOOLS: Record<string, ComponentType<P>> = {
  matching: D<P>(() => games().then((m) => m.Matching)),
  wordsearch: D<P>(() => games().then((m) => m.WordSearchGame)),
  flashcards: D<P>(() => games().then((m) => m.Flashcards)),
  truefalse: D<P>(() => games().then((m) => m.TrueFalse)),
  anagram: D<P>(() => games().then((m) => m.Anagram)),
  memory: D<P>(() => games().then((m) => m.Memory)),
  blanks: D<P>(() => games().then((m) => m.Blanks)),
  ordering: D<P>(() => games().then((m) => m.Ordering)),
  sorting: D<P>(() => games().then((m) => m.Sorting)),
  bingo: D<P>(() => games().then((m) => m.Bingo)),
  wheel: D<P>(() => games2().then((m) => m.Wheel)),
  jeopardy: D<P>(() => games2().then((m) => m.Jeopardy)),
  millionaire: D<P>(() => games2().then((m) => m.Millionaire)),
  boxes: D<P>(() => games2().then((m) => m.Boxes)),
  escape: D<P>(() => games2().then((m) => m.Escape)),
  picker: D<P>(() => games2().then((m) => m.Picker)),
  groups: D<P>(() => games2().then((m) => m.RandomGroups)),
  label: D<P>(() => games2().then((m) => m.LabelDiagram)),
  video: D<P>(() => games2().then((m) => m.InteractiveVideo)),
  swot: D<P>(() => methods().then((m) => (p: P) => <m.MethodBoard id="swot" me={p.me} />)),
  bbb: D<P>(() => methods().then((m) => (p: P) => <m.MethodBoard id="bbb" me={p.me} />)),
  fsmu: D<P>(() => methods().then((m) => (p: P) => <m.MethodBoard id="fsmu" me={p.me} />)),
  tchart: D<P>(() => methods().then((m) => (p: P) => <m.MethodBoard id="tchart" me={p.me} />)),
  hats: D<P>(() => methods().then((m) => (p: P) => <m.MethodBoard id="hats" me={p.me} />)),
  scamper: D<P>(() => methods().then((m) => (p: P) => <m.MethodBoard id="scamper" me={p.me} />)),
  brainstorm: D<P>(() => live().then((m) => (p: P) => <m.BoardSetup me={p.me} tpl="brainstorm" />)),
  cluster: D<P>(() => methods().then((m) => () => <m.MindMap kind="cluster" />)),
  mindmap: D<P>(() => methods().then((m) => () => <m.MindMap kind="mindmap" />)),
  venn: D<P>(() => methods().then((m) => m.Venn)),
  fishbone: D<P>(() => methods().then((m) => m.Fishbone)),
  case: D<P>(() => methods().then((m) => m.CaseStudy)),
  debate: D<P>(() => methods().then((m) => m.Debate)),
  cinquain: D<P>(() => methods().then((m) => m.Cinquain)),
  insert: D<P>(() => methods().then((m) => m.Insert)),
  boomerang: D<P>(() => methods().then((m) => m.Boomerang)),
  whys: D<P>(() => methods().then((m) => m.FiveWhys)),
  roleplay: D<P>(() => methods().then((m) => m.RolePlay)),
  poll: D<P>(() => live().then((m) => m.PollSetup)),
  cloud: D<P>(() => live().then((m) => m.CloudSetup)),
  qa: D<P>(() => live().then((m) => m.QASetup)),
  exit: D<P>(() => live().then((m) => m.ExitSetup)),
  timer: D<P>(() => live().then((m) => m.TimerTool)),
  peer: D<P>(() => live().then((m) => m.PeerSetupForm)),
  battle: D<P>(() => import('./live-quiz').then((m) => m.BattleSetup)),
  whiteboard: D<P>(() => import('./whiteboard').then((m) => (p: P) => <m.Whiteboard me={p.me} />)),
  leaderboard: D<P>(() => tools().then((m) => m.Leaderboard)),
  tickets: D<P>(() => tools().then((m) => m.Tickets)),
  testgen: D<P>(() => tools().then((m) => m.TestGenerator)),
  titlepage: D<P>(() => student().then((m) => m.TitlePage)),
  cite: D<P>(() => student().then((m) => m.Citations)),
  calc: D<P>(() => student().then((m) => m.BizCalc)),
  translit: D<P>(() => student().then((m) => m.Translit)),
  counter: D<P>(() => student().then((m) => m.WordCounter)),
  qr: D<P>(() => student().then((m) => m.QrMaker)),
  planner: D<P>(() => student().then((m) => m.Planner)),
};
export const TOOL_IDS = Object.keys(TOOLS);

export function EduTool({ id, share, me }: { id: string; share?: string; me: ArenaMe | null }) {
  const { lang } = useApp();
  const L = useL();
  const { data } = useEduCatalog();
  const item = useMemo(
    () => mergeCatalog(data, true).items.find((x) => x.id === id) || builtinItem(id),
    [data, id],
  );
  const Tool = TOOLS[id];
  if (!item || !Tool)
    return (
      <div className="panel edu-final">
        <p>{L('Bunday vosita topilmadi.', 'No such tool.', 'Инструмент не найден.')}</p>
        <Button onClick={() => navigate('arena')}>
          {L('O‘yin maydoni', 'Game arena', 'Игровая арена')}
        </Button>
      </div>
    );
  if (item.hidden)
    return (
      <div className="panel edu-final">
        <p>
          {T3(lang, item.title)} —{' '}
          {L('vaqtincha yopilgan.', 'temporarily unavailable.', 'временно недоступен.')}
        </p>
        <Button onClick={() => navigate('arena')}>
          {L('O‘yin maydoni', 'Game arena', 'Игровая арена')}
        </Button>
      </div>
    );
  return (
    <div className="edu-tool">
      <ToolHead item={item} />
      {GUIDES[id] && <Guide id={id} />}
      <Tool share={share} me={me} />
    </div>
  );
}
