'use client';

import { useState, useSyncExternalStore } from 'react';
import { Clock, Play, Plus, RotateCw, Smartphone, Trash2 } from 'lucide-react';
import { createGame } from '@/game/engine';
import { makeSeed } from '@/game/rng';
import { clearGame, loadGame, loadSettings, saveGame, Settings } from '@/game/storage';
import { setSoundEnabled } from '@/game/sfx';
import { AvatarColor, GameMode, GameState } from '@/game/types';
import { GameScreen } from './GameScreen';
import { AVATARS, AVATAR_NAME, AVATAR_SPRITE } from './avatar';

/* eslint-disable @next/next/no-img-element */

const card = 'rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.06)]';

const emptySubscribe = () => () => {};

export function LifeJourneyApp() {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  if (!mounted) return <div className="h-[100dvh] bg-slate-50" />;
  return <LifeJourneyClient />;
}

function LifeJourneyClient() {
  const [saved, setSaved] = useState<GameState | null>(() => loadGame());
  const [game, setGame] = useState<GameState | null>(null);
  const [settings, setSettings] = useState<Settings>(() => {
    const s = loadSettings();
    setSoundEnabled(s.sound);
    return s;
  });
  const [mode, setMode] = useState<GameMode>('standard');
  const [players, setPlayers] = useState<{ name: string; avatar: AvatarColor }[]>([
    { name: '', avatar: 'blue' },
    { name: '', avatar: 'pink' },
  ]);

  if (game) {
    return (
      <>
        <PortraitHint />
        <GameScreen
          key={game.seed}
          initial={game}
          settings={settings}
          onSettings={setSettings}
          onExit={() => {
            setSaved(loadGame());
            setGame(null);
          }}
        />
      </>
    );
  }

  const start = () => {
    const g = createGame(players, mode, makeSeed());
    saveGame(g);
    setGame(g);
  };

  const used = new Set(players.map((p) => p.avatar));

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-slate-50 p-6 text-slate-800">
      <PortraitHint />
      <div className="grid w-full max-w-5xl grid-cols-[1fr_1.1fr] gap-6">
        <section className="flex flex-col justify-center">
          <div className="text-sm font-medium text-slate-400">香港升學與職場桌遊</div>
          <h1 className="mt-1 text-5xl font-bold tracking-tight">生命之旅</h1>
          <p className="mt-4 leading-relaxed text-slate-600">
            2–6 人共用一部 iPad 輪流遊玩。由中三選科出發，經過 DSE 放榜站，走上學位、副學位、VTC 或直接就業的路線；途中滿足條件可以轉軌，最後在職場大道結算人生。
          </p>
          {saved && saved.phase !== 'finished' && (
            <div className={`${card} mt-6 p-4`}>
              <div className="text-sm font-semibold">有未完成的遊戲</div>
              <div className="mt-1 text-xs text-slate-500">
                {saved.players.map((p) => p.name).join('、')}｜第 {saved.round} 輪｜{saved.mode === 'short' ? '一節課模式' : '標準模式'}
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={() => setGame(saved)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white">
                  <RotateCw className="h-4 w-4" /> 繼續上局
                </button>
                <button onClick={() => { clearGame(); setSaved(null); }} className="rounded-xl bg-slate-100 px-4 text-sm text-slate-600">刪除</button>
              </div>
            </div>
          )}
        </section>

        <section className={`${card} p-6`}>
          <h2 className="text-lg font-semibold">開新一局</h2>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {([
              ['standard', '標準模式', '約 60 分鐘，由中三出發'],
              ['short', '一節課模式', '約 35 分鐘，由中五出發，路線較短'],
            ] as const).map(([m, t, d]) => (
              <button key={m} onClick={() => setMode(m)}
                className={`rounded-xl p-3 text-left transition ${mode === m ? 'bg-slate-900 text-white' : 'bg-slate-50 hover:bg-slate-100'}`}>
                <div className="flex items-center gap-1.5 text-sm font-semibold"><Clock className="h-4 w-4" />{t}</div>
                <div className={`mt-0.5 text-xs ${mode === m ? 'text-slate-300' : 'text-slate-500'}`}>{d}</div>
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-2.5">
            {players.map((p, i) => (
              <div key={i} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-2.5">
                <div className="flex gap-1.5">
                  {AVATARS.map((a) => {
                    const taken = used.has(a) && p.avatar !== a;
                    const selected = p.avatar === a;
                    return (
                      <button
                        key={a}
                        type="button"
                        title={AVATAR_NAME[a]}
                        aria-label={AVATAR_NAME[a]}
                        disabled={taken}
                        onClick={() => setPlayers(players.map((x, j) => (j === i ? { ...x, avatar: a } : x)))}
                        className={`relative h-11 w-11 cursor-pointer overflow-hidden rounded-xl border-2 bg-white p-0.5 transition disabled:cursor-not-allowed disabled:opacity-25 ${
                          selected
                            ? 'scale-105 border-slate-900 shadow-sm ring-2 ring-slate-900/20'
                            : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <img src={AVATAR_SPRITE[a]} alt={AVATAR_NAME[a]} className="h-full w-full object-contain" />
                      </button>
                    );
                  })}
                </div>
                <input value={p.name} maxLength={8} placeholder={`玩家 ${i + 1}`}
                  onChange={(e) => setPlayers(players.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2.5 text-sm outline-none ring-1 ring-slate-200 focus:ring-slate-400" />
                {players.length > 2 && (
                  <button aria-label="移除" onClick={() => setPlayers(players.filter((_, j) => j !== i))} className="rounded-lg p-2 text-slate-400 hover:bg-white">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {players.length < 6 && (
            <button onClick={() => setPlayers([...players, { name: '', avatar: AVATARS.find((a) => !used.has(a))! }])}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm text-slate-500 hover:bg-slate-50">
              <Plus className="h-4 w-4" /> 新增玩家（最多 6 人）
            </button>
          )}
          <button onClick={start} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-4 text-lg font-semibold text-white active:scale-[0.98]">
            <Play className="h-5 w-5" /> 開始遊戲
          </button>
        </section>
      </div>
    </main>
  );
}

function PortraitHint() {
  return (
    <div className="fixed inset-0 z-[100] hidden flex-col items-center justify-center gap-3 bg-slate-50 p-8 text-center portrait:flex">
      <Smartphone className="h-10 w-10 rotate-90 text-slate-400" />
      <div className="text-lg font-semibold">請把 iPad 橫放</div>
      <p className="text-sm text-slate-500">本遊戲以橫向畫面設計。</p>
    </div>
  );
}
