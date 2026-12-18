'use client';

import { useState } from 'react';
import { Check, ClipboardCopy, Download, ExternalLink, Medal, RotateCcw, Send, Settings2, Trophy, X } from 'lucide-react';
import { GameState } from '@/game/types';
import { BADGES, score, BADGE_POINTS } from '@/game/scoring';
import { ELECTIVE_MAP, LIFE_GOALS } from '@/game/careers';
import {
  GoogleFormConfig,
  PlayerSubmissionPayload,
  buildPrefilledFormUrl,
  loadGoogleFormConfig,
  saveGoogleFormConfig,
  submitToGoogleForm,
} from '@/game/googleForm';
import { ROUTE_INFO } from '@/game/board';
import { HK_FACTS } from '@/data/hkFacts';
import { AVATAR_HEX, AVATAR_SPRITE } from './avatar';

/* eslint-disable @next/next/no-img-element */

const card = 'rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.06)]';

const MC_QUESTIONS = [
  {
    key: 'mc1' as const,
    title: '1. 【選擇題】先天開局屬性（起始成績／資源）定後天時間分配對你影響更大？',
    options: [
      'A. 先天起跑線影響最大，決定了大部分出路',
      'B. 後天時間分配與努力更重要，成功彌補先天不足',
      'C. 兩者各佔一半，要配合自身長短處制定策略',
      'D. 運氣（事件卡與骰子）影響比想像中大',
    ],
  },
  {
    key: 'mc2' as const,
    title: '2. 【選擇題】開局看清自己屬性後「提前設定人生目標」，你覺得重要嗎？',
    options: [
      'A. 非常重要，有目標才知道點分配時間與資源',
      'B. 幾重要，但中途遇到挫折要懂得調整策略',
      'C. 一般，隨遇而安跟住機會行都可以',
      'D. 唔太重要，現實中好難一早計劃好',
    ],
  },
];

interface ReflectionEntry {
  mc1?: string;
  mc2?: string;
  text1?: string;
  text2?: string;
}

type BoardTab = 'total' | 'net' | 'study' | 'mental' | 'exp';

const BOARD_TABS: { id: BoardTab; label: string; title: string }[] = [
  { id: 'total', label: '🏆 總分榜', title: '綜合總分冠軍' },
  { id: 'net', label: '💰 財富榜', title: '淨資產首富' },
  { id: 'study', label: '📚 學業榜', title: '學業技能學霸' },
  { id: 'mental', label: '💚 健康榜', title: '身心健康達人' },
  { id: 'exp', label: '🤝 人脈榜', title: '人脈經歷王' },
];

export function ReviewScreen({ game, onExit }: { game: GameState; onExit: () => void }) {
  const ranked = game.players.map((p) => ({ p, s: score(p) })).sort((a, b) => b.s.total - a.s.total);
  const [boardTab, setBoardTab] = useState<BoardTab>('total');
  const [sel, setSel] = useState(ranked[0].p.id);
  const cur = ranked.find((r) => r.p.id === sel)!;

  const boardRanked = [...ranked].sort((a, b) => {
    switch (boardTab) {
      case 'net':
        return b.s.net - a.s.net || b.s.total - a.s.total;
      case 'study':
        return b.p.study - a.p.study || b.s.total - a.s.total;
      case 'mental':
        return b.p.mental - a.p.mental || b.s.total - a.s.total;
      case 'exp':
        return b.p.exp - a.p.exp || b.s.total - a.s.total;
      default:
        return b.s.total - a.s.total;
    }
  });

  const storageKey = `lj_reflections_${game.seed}`;
  const [answers, setAnswers] = useState<Record<string, ReflectionEntry>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as Record<string, ReflectionEntry>) : {};
    } catch {
      return {};
    }
  });
  const [copied, setCopied] = useState(false);
  const [classGroup, setClassGroup] = useState('');
  const [formCfg, setFormCfg] = useState<GoogleFormConfig | null>(() => loadGoogleFormConfig());
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showCfgModal, setShowCfgModal] = useState(false);
  const [cfgInput, setCfgInput] = useState('');
  const [cfgError, setCfgError] = useState('');

  const updateAnswer = (pid: string, patch: Partial<ReflectionEntry>) => {
    setAnswers((prev) => {
      const next = { ...prev, [pid]: { ...prev[pid], ...patch } };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const curAns = answers[cur.p.id] ?? {};
  const completedCount = ranked.filter(({ p }) => {
    const a = answers[p.id];
    return Boolean(a?.mc1 && a?.mc2);
  }).length;

  const buildSummaryText = () => {
    return ranked
      .map(({ p, s }, idx) => {
        const a = answers[p.id] ?? {};
        const el = p.electives
          ? `${ELECTIVE_MAP[p.electives[0]].short}+${ELECTIVE_MAP[p.electives[1]].short}`
          : '—';
        return [
          `【第 ${idx + 1} 名】${p.name}（總分：${s.total}）`,
          `選科：${el}｜路線：${p.route ? ROUTE_INFO[p.route].short : '—'}｜職位：${p.jobTitle ?? '—'}`,
          `人生目標：${LIFE_GOALS[p.lifeGoal].title}（${s.goalAchieved ? '已達標' : '未達標'}）｜淨資產：$${s.net.toLocaleString('en-US')}`,
          `Q1 最想改變：${a.mc1 ?? '未作答'}`,
          `Q2 影響最大：${a.mc2 ?? '未作答'}`,
          `Q3 出路原因：${a.text1?.trim() || '未填寫'}`,
          `Q4 最大啟發：${a.text2?.trim() || '未填寫'}`,
        ].join('\n');
      })
      .join('\n\n────────────────────\n\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadCsv = () => {
    const headers = [
      '排名',
      '玩家名稱',
      '總分',
      '中三選科',
      '升學路線',
      '職業',
      '淨資產',
      'Study',
      'Mental',
      'Exp',
      '人生目標',
      '目標達標',
      '選擇題1_最想改變',
      '選擇題2_影響最大',
      '簡答1_出路原因',
      '簡答2_最大啟發',
    ];
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = ranked.map(({ p, s }, idx) => {
      const a = answers[p.id] ?? {};
      const el = p.electives
        ? `${ELECTIVE_MAP[p.electives[0]].short}+${ELECTIVE_MAP[p.electives[1]].short}`
        : '';
      return [
        idx + 1,
        p.name,
        s.total,
        el,
        p.route ? ROUTE_INFO[p.route].short : '',
        p.jobTitle ?? '',
        s.net,
        p.study,
        p.mental,
        p.exp,
        LIFE_GOALS[p.lifeGoal].title,
        s.goalAchieved ? '是' : '否',
        a.mc1 ?? '',
        a.mc2 ?? '',
        a.text1 ?? '',
        a.text2 ?? '',
      ]
        .map(esc)
        .join(',');
    });
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `生命之旅_結算與反思_${game.seed}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const buildRowForPlayer = (p: GameState['players'][number], s: ReturnType<typeof score>): PlayerSubmissionPayload => {
    const a = answers[p.id] ?? {};
    const el = p.electives
      ? `${ELECTIVE_MAP[p.electives[0]].short}+${ELECTIVE_MAP[p.electives[1]].short}`
      : '—';
    return {
      classGroup: classGroup.trim() || '未填組別',
      playerName: p.name,
      electives: el,
      route: p.route ? ROUTE_INFO[p.route].short : '—',
      jobTitle: p.jobTitle ?? '—',
      statsSummary: `總分 ${s.total}｜淨資產 $${s.net.toLocaleString('en-US')}｜Study ${p.study}｜Mental ${p.mental}｜Exp ${p.exp}`,
      lifeGoal: `${LIFE_GOALS[p.lifeGoal].title}（${s.goalAchieved ? '已達標' : '未達標'}）`,
      mc1: a.mc1 ?? '',
      mc2: a.mc2 ?? '',
      text1: a.text1?.trim() ?? '',
      text2: a.text2?.trim() ?? '',
    };
  };

  const handleSendToGoogleForm = async () => {
    if (!formCfg) {
      setShowCfgModal(true);
      return;
    }
    if (!classGroup.trim()) {
      alert('請先輸入「班別及組別」（例如：3A 第 2 組）');
      return;
    }
    setSubmitting(true);
    try {
      const rows = ranked.map(({ p, s }) => buildRowForPlayer(p, s));
      await submitToGoogleForm(formCfg, rows);
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveCfg = () => {
    setCfgError('');
    try {
      const saved = saveGoogleFormConfig(cfgInput);
      setFormCfg(saved);
      setShowCfgModal(false);
      setCfgInput('');
    } catch (e) {
      setCfgError(e instanceof Error ? e.message : '設定格式錯誤');
    }
  };

  return (
    <div className="flex h-[100dvh] gap-3 bg-slate-50 p-3 text-slate-800">
      {/* 排名與提交工具 */}
      <div className={`${card} flex w-[36%] flex-col p-5`}>
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-amber-500" />
          <h1 className="text-xl font-bold">終局結算</h1>
          <span className="ml-auto rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            已填反思 {completedCount}/{ranked.length}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          四項基礎滿分 100 分（各 0–25 分）＋ 徽章（+{BADGE_POINTS}/個）＋ 人生目標（簡單 +10／困難 +20）。
        </p>

        <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
          {ranked.map(({ p, s }, i) => {
            const done = Boolean(answers[p.id]?.mc1 && answers[p.id]?.mc2);
            return (
              <button
                key={p.id}
                onClick={() => setSel(p.id)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl p-3 text-left transition ${
                  sel === p.id ? 'bg-slate-900 text-white' : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <span className="w-5 text-center text-sm font-bold">{i + 1}</span>
                <span className="h-3 w-3 rounded-full" style={{ background: AVATAR_HEX[p.avatar] }} />
                <span className="flex-1 truncate font-semibold">{p.name}</span>
                {done && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                <span className="text-xs opacity-70">{p.route ? ROUTE_INFO[p.route].short : ''}</span>
                <span className="text-lg font-bold tabular-nums">{s.total}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
          <div className="flex gap-1.5">
            <input
              value={classGroup}
              onChange={(e) => setClassGroup(e.target.value)}
              placeholder="輸入班別及組別（如：3A 第 2 組）"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-slate-900"
            />
            <button
              type="button"
              title="設定 Google Form 連結"
              onClick={() => setShowCfgModal(true)}
              className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-slate-600 hover:bg-slate-100"
            >
              <Settings2 className="h-4 w-4" />
            </button>
          </div>

          <button
            disabled={submitting || submitted}
            onClick={handleSendToGoogleForm}
            className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
              submitted
                ? 'bg-emerald-500 text-white'
                : 'bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50'
            }`}
          >
            {submitted ? (
              <>
                <Check className="h-4 w-4" /> 已送出！若試算表未見請用下方預填連結
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                {formCfg ? (submitting ? '正在送出⋯' : '一鍵送交 Google Form 給老師') : '連接老師 Google Form（設定）'}
              </>
            )}
          </button>

          {formCfg && (
            <button
              type="button"
              onClick={() => {
                const url = buildPrefilledFormUrl(formCfg, buildRowForPlayer(cur.p, cur.s));
                window.open(url, '_blank', 'noopener,noreferrer');
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-50 py-2 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100"
            >
              <ExternalLink className="h-3.5 w-3.5" /> 開啟「{cur.p.name}」預填 Google 表單頁面（學校帳號版）
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleCopy}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-sky-50 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
              {copied ? '已複製全組回答！' : '複製全組回答'}
            </button>
            <button
              onClick={handleDownloadCsv}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" /> 下載 Excel (.csv)
            </button>
          </div>
          <button
            onClick={onExit}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 font-semibold text-white"
          >
            <RotateCcw className="h-4 w-4" /> 返回主頁
          </button>
        </div>
      </div>

      {/* 右側：總排名榜單 ＋ 個人回顧與反思作答 */}
      <div className={`${card} flex-1 overflow-y-auto p-6`}>
        {/* 🏆 多維度排行榜（總分／財富／學業／健康／人脈） */}
        <div className="mb-6 rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-white to-sky-50 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Trophy className="h-5 w-5 text-amber-500" />
              最終排行榜：{BOARD_TABS.find((t) => t.id === boardTab)?.title}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {BOARD_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBoardTab(tab.id)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                    boardTab === tab.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-amber-200 text-slate-500">
                  <th className="pb-2 pr-2">名次</th>
                  <th className="pb-2 pr-2">玩家</th>
                  <th className="pb-2 pr-2">路線／職業</th>
                  <th className={`pb-2 pr-2 text-right ${boardTab === 'net' ? 'text-amber-700' : ''}`}>淨資產</th>
                  <th className={`pb-2 pr-2 text-right ${boardTab === 'study' ? 'text-sky-700' : ''}`}>Study</th>
                  <th className={`pb-2 pr-2 text-right ${boardTab === 'mental' ? 'text-emerald-700' : ''}`}>Mental</th>
                  <th className={`pb-2 pr-2 text-right ${boardTab === 'exp' ? 'text-violet-700' : ''}`}>Exp</th>
                  <th className="pb-2 pr-2 text-right">人生目標</th>
                  <th className={`pb-2 text-right ${boardTab === 'total' ? 'text-slate-900' : ''}`}>總分</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {boardRanked.map(({ p, s }, idx) => {
                  const g = LIFE_GOALS[p.lifeGoal];
                  const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setSel(p.id)}
                      className={`cursor-pointer transition ${
                        sel === p.id ? 'bg-amber-100/70 font-semibold' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 pr-2 font-bold">{medal}</td>
                      <td className="py-2 pr-2">
                        <div className="flex items-center gap-1.5">
                          <img src={AVATAR_SPRITE[p.avatar]} alt={p.name} className="h-6 w-6 object-contain" />
                          <span className="font-bold text-slate-900">{p.name}</span>
                        </div>
                      </td>
                      <td className="py-2 pr-2 text-slate-600">
                        {p.route ? ROUTE_INFO[p.route].short : '—'}
                        {p.jobTitle ? ` · ${p.jobTitle}` : ''}
                      </td>
                      <td
                        className={`py-2 pr-2 text-right tabular-nums ${
                          boardTab === 'net' ? 'text-sm font-extrabold text-amber-700' : 'text-slate-700'
                        }`}
                      >
                        ${s.net.toLocaleString('en-US')}
                      </td>
                      <td
                        className={`py-2 pr-2 text-right tabular-nums ${
                          boardTab === 'study' ? 'text-sm font-extrabold text-sky-700' : ''
                        }`}
                      >
                        {p.study}
                      </td>
                      <td
                        className={`py-2 pr-2 text-right tabular-nums ${
                          boardTab === 'mental' ? 'text-sm font-extrabold text-emerald-700' : ''
                        }`}
                      >
                        {p.mental}
                      </td>
                      <td
                        className={`py-2 pr-2 text-right tabular-nums ${
                          boardTab === 'exp' ? 'text-sm font-extrabold text-violet-700' : ''
                        }`}
                      >
                        {p.exp}
                      </td>
                      <td className="py-2 pr-2 text-right">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            s.goalAchieved
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {g.badge} {s.goalAchieved ? `+${s.goalBonus}` : '+0'}
                        </span>
                      </td>
                      <td
                        className={`py-2 text-right tabular-nums ${
                          boardTab === 'total' ? 'text-sm font-extrabold text-slate-900' : 'font-semibold text-slate-700'
                        }`}
                      >
                        {s.total}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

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

        {/* 互動反思問答（選擇題 + 簡答題） */}
        <div className="mt-6 rounded-2xl border-2 border-amber-200 bg-amber-50/50 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">📝 {cur.p.name} 的課後反思（填完可複製或下載交給老師）</h3>
          </div>

          {MC_QUESTIONS.map((q) => (
            <div key={q.key} className="space-y-2">
              <div className="text-sm font-semibold text-slate-800">{q.title}</div>
              <div className="grid grid-cols-2 gap-2">
                {q.options.map((opt) => {
                  const selected = curAns[q.key] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => updateAnswer(cur.p.id, { [q.key]: opt })}
                      className={`cursor-pointer rounded-xl border-2 px-3 py-2 text-left text-xs font-medium transition ${
                        selected
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                3. 【簡答】你在 DSE 放榜／入職時揀了哪條路或職業？點解？
              </label>
              <textarea
                rows={2}
                value={curAns.text1 ?? ''}
                onChange={(e) => updateAnswer(cur.p.id, { text1: e.target.value })}
                placeholder="輸入一兩句分享原因⋯⋯"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                4. 【簡答】你點樣靠後天努力去應對自己開局嘅強項／弱項？（或今局最大啟發）
              </label>
              <textarea
                rows={2}
                value={curAns.text2 ?? ''}
                onChange={(e) => updateAnswer(cur.p.id, { text2: e.target.value })}
                placeholder="例如：太遲休息爆肝、搶唔到學位、或者 VTC 原來咁穩陣⋯⋯"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs outline-none focus:border-slate-900"
              />
            </div>
          </div>
        </div>

        <h3 className="mt-6 text-sm font-semibold text-slate-500">人生時間線</h3>
        <ol className="mt-2 space-y-1.5 border-l-2 border-slate-200 pl-4">
          {cur.p.history.map((h, i) => (
            <li key={i} className="relative text-sm">
              <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-slate-400" />
              {h}
            </li>
          ))}
        </ol>

        <h3 className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-slate-500">
          <Medal className="h-4 w-4" /> 徽章
        </h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {cur.p.badges.length === 0 && <span className="text-sm text-slate-400">未有徽章</span>}
          {cur.p.badges.map((b) => (
            <span key={b} title={BADGES[b].desc} className="rounded-full bg-fuchsia-50 px-3 py-1 text-sm text-fuchsia-700">
              {BADGES[b].name}
            </span>
          ))}
        </div>

        {cur.p.route && (
          <>
            <h3 className="mt-6 text-sm font-semibold text-slate-500">現實資料卡：{HK_FACTS[cur.p.route].title}</h3>
            <div className="mt-2 rounded-xl bg-slate-50 p-4 text-sm">
              <p>{HK_FACTS[cur.p.route].summary}</p>
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {HK_FACTS[cur.p.route].items.map((it) => (
                  <li key={it.label}>
                    ・{it.label}：{it.value}（{it.year}；來源：{it.source}）
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-slate-400">遊戲數值經簡化，只供討論用途，並非真實薪酬。</p>
            </div>
          </>
        )}
      </div>

      {showCfgModal && (
        <div
          onClick={() => setShowCfgModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        >
          <div onClick={(e) => e.stopPropagation()} className={`${card} relative w-[520px] max-w-[95vw] p-6 space-y-3`}>
            <button
              aria-label="關閉"
              onClick={() => setShowCfgModal(false)}
              className="absolute right-4 top-4 cursor-pointer rounded-full bg-slate-100 p-1.5"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="text-lg font-bold">連接你的 Google Form</h3>
            <p className="text-xs leading-relaxed text-slate-600">
              到 <b>script.google.com</b> 執行一次專案裡的 <code>createGoogleForm.gs</code>（已在你 Google Drive 資料夾放好複本），把印出來的{' '}
              <code>NEXT_PUBLIC_GOOGLE_FORM_CONFIG=&#123;...&#125;</code> 貼到下方（或放進 Vercel 環境變數即可全校 iPad 免再設定）：
            </p>
            <textarea
              rows={4}
              value={cfgInput}
              onChange={(e) => setCfgInput(e.target.value)}
              placeholder='貼上 {"actionUrl":"...","entries":{...}}'
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono outline-none focus:border-slate-900"
            />
            {cfgError && <p className="text-xs font-bold text-rose-600">{cfgError}</p>}
            <button
              onClick={handleSaveCfg}
              className="w-full cursor-pointer rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white"
            >
              儲存設定
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
