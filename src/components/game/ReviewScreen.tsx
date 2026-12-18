'use client';

import { useState } from 'react';
import { Medal, RotateCcw, Trophy } from 'lucide-react';
import { GameState } from '@/game/types';
import { BADGES, score, WEALTH_DIVISOR, BADGE_POINTS } from '@/game/scoring';
import { ELECTIVE_MAP, LIFE_GOALS } from '@/game/careers';
import { ROUTE_INFO } from '@/game/board';
import { HK_FACTS } from '@/data/hkFacts';
import { AVATAR_HEX, AVATAR_SPRITE } from './avatar';

/* eslint-disable @next/next/no-img-element */

const card = 'rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.06)]';

const QUESTIONS = [
  '你在 DSE 放榜站選了哪條路？為甚麼？',
  '如果再玩一次，你會在哪裏轉軌？',
  '四項數值（財富、學業、精神、經歷）中，哪一項對你最重要？',
];

export function ReviewScreen({ game, onExit }: { game: GameState; onExit: () => void }) {
  const ranked = game.players.map((p) => ({ p, s: score(p) })).sort((a, b) => b.s.total - a.s.total);
  const [sel, setSel] = useState(ranked[0].p.id);
  const cur = ranked.find((r) => r.p.id === sel)!;

  return (
    <div className="flex h-[100dvh] gap-3 bg-slate-50 p-3 text-slate-800">
      {/* 排名 */}
      <div className={`${card} flex w-[38%] flex-col p-5`}>
        <div className="flex items-center gap-2"><Trophy className="h-5 w-5 text-amber-500" /><h1 className="text-xl font-bold">終局結算</h1></div>
        <p className="mt-1 text-xs text-slate-500">
          財富（淨資產每 ${WEALTH_DIVISOR.toLocaleString('en-US')} 得 1 分）、Study、Mental、Exp 各 0–25 分，徽章 +{BADGE_POINTS} 分，人生目標達標 +18 分。
        </p>
        <div className="mt-4 flex-1 space-y-2 overflow-y-auto">
          {ranked.map(({ p, s }, i) => (
            <button key={p.id} onClick={() => setSel(p.id)}
              className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${sel === p.id ? 'bg-slate-900 text-white' : 'bg-slate-50 hover:bg-slate-100'}`}>
              <span className="w-5 text-center text-sm font-bold">{i + 1}</span>
              <span className="h-3 w-3 rounded-full" style={{ background: AVATAR_HEX[p.avatar] }} />
              <span className="flex-1 truncate font-semibold">{p.name}</span>
              <span className="text-xs opacity-70">{p.route ? ROUTE_INFO[p.route].short : ''}</span>
              <span className="text-lg font-bold tabular-nums">{s.total}</span>
            </button>
          ))}
        </div>
        <button onClick={onExit} className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3.5 font-semibold text-white">
          <RotateCcw className="h-4 w-4" /> 返回主頁
        </button>
      </div>

      {/* 我的人生回顧 */}
      <div className={`${card} flex-1 overflow-y-auto p-6`}>
        <div className="flex items-center gap-3">
          <img src={AVATAR_SPRITE[cur.p.avatar]} alt={cur.p.name} className="h-12 w-12 object-contain" />
          <div>
            <h2 className="text-2xl font-bold">{cur.p.name} 的人生回顧</h2>
            {cur.p.electives && (
              <div className="text-xs font-medium text-slate-500">
                中三選科：{ELECTIVE_MAP[cur.p.electives[0]].short} + {ELECTIVE_MAP[cur.p.electives[1]].short}
                {cur.p.route ? ` → ${ROUTE_INFO[cur.p.route].short}` : ''}
                {cur.p.jobTitle ? ` → ${cur.p.jobTitle}` : ''}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-6 gap-2 text-center">
          {[
            ['財富', cur.s.wealth, `淨資產 $${cur.s.net.toLocaleString('en-US')}`],
            ['學業', cur.s.study, `Study ${cur.p.study}`],
            ['精神', cur.s.mental, `Mental ${cur.p.mental}`],
            ['經歷', cur.s.exp, `Exp ${cur.p.exp}`],
            ['徽章', cur.s.badges, `${cur.p.badges.length} 個`],
            ['目標', cur.s.goalBonus, cur.s.goalAchieved ? `${LIFE_GOALS[cur.p.lifeGoal].badge} 達標` : '未達標'],
          ].map(([l, v, sub]) => (
            <div key={l as string} className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs text-slate-400">{l}</div>
              <div className="text-xl font-bold tabular-nums">{v}</div>
              <div className="text-[11px] text-slate-500">{sub}</div>
            </div>
          ))}
        </div>

        <h3 className="mt-6 text-sm font-semibold text-slate-500">人生時間線</h3>
        <ol className="mt-2 space-y-1.5 border-l-2 border-slate-200 pl-4">
          {cur.p.history.map((h, i) => (
            <li key={i} className="relative text-sm">
              <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-slate-400" />{h}
            </li>
          ))}
        </ol>

        <h3 className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-slate-500"><Medal className="h-4 w-4" /> 徽章</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {cur.p.badges.length === 0 && <span className="text-sm text-slate-400">未有徽章</span>}
          {cur.p.badges.map((b) => (
            <span key={b} title={BADGES[b].desc} className="rounded-full bg-fuchsia-50 px-3 py-1 text-sm text-fuchsia-700">{BADGES[b].name}</span>
          ))}
        </div>

        <h3 className="mt-6 text-sm font-semibold text-slate-500">反思題（可截圖交給老師）</h3>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
          {QUESTIONS.map((q) => <li key={q}>{q}</li>)}
        </ol>

        {cur.p.route && (
          <>
            <h3 className="mt-6 text-sm font-semibold text-slate-500">現實資料卡：{HK_FACTS[cur.p.route].title}</h3>
            <div className="mt-2 rounded-xl bg-slate-50 p-4 text-sm">
              <p>{HK_FACTS[cur.p.route].summary}</p>
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {HK_FACTS[cur.p.route].items.map((it) => (
                  <li key={it.label}>・{it.label}：{it.value}（{it.year}；來源：{it.source}）</li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-slate-400">遊戲數值經簡化，只供討論用途，並非真實薪酬。</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
