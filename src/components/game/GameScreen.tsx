'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight, BookOpen, Briefcase, Check, Clock, Dices, GraduationCap, Hand, HeartPulse,
  Lock, LogOut, Minus, Plus, Route as RouteIcon, Settings as SettingsIcon, Target, Users,
  Volume2, VolumeX, Wallet, X,
} from 'lucide-react';
import { reducer } from '@/game/engine';
import { ROUTE_INFO, TILES, eligible, optionAllowed } from '@/game/board';
import {
  CAREER_CARDS,
  ELECTIVES,
  ELECTIVE_MAP,
  JUPAS_PROGRAMS,
  LIFE_GOALS,
  best5Score,
  careerEligible,
  gradeLabel,
  jupasEligible,
  subDegreeEligible,
} from '@/game/careers';
import { HAND_CARDS, HAND_LIMIT } from '@/game/cards';
import { BADGES, isGoalAchieved } from '@/game/scoring';
import {
  Action,
  ElectiveId,
  GameState,
  HandCardId,
  LifeGoalId,
  Player,
  SubjectKey,
  Tile,
} from '@/game/types';
import { saveGame, Settings, saveSettings } from '@/game/storage';
import { setSoundEnabled, sfx, unlock } from '@/game/sfx';
import { IsoBoard } from './IsoBoard';
import { AVATAR_HEX, AVATAR_SPRITE } from './avatar';
import { ReviewScreen } from './ReviewScreen';

/* eslint-disable @next/next/no-img-element */

const card = 'rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.06)]';
const btnPrimary = 'flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3.5 text-base font-semibold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-40';
const btnSoft = 'flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-slate-100 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-200/70 active:scale-[0.98] disabled:opacity-40';

interface Props {
  initial: GameState;
  settings: Settings;
  onSettings: (s: Settings) => void;
  onExit: () => void;
}

export function GameScreen({ initial, settings, onSettings, onExit }: Props) {
  const [game, setGame] = useState<GameState>(initial);
  const [animating, setAnimating] = useState(false);
  const [info, setInfo] = useState<Tile | null>(null);
  const [cardDetail, setCardDetail] = useState<HandCardId | null>(null);
  const [targeting, setTargeting] = useState<HandCardId | null>(null);
  const [subjectTargeting, setSubjectTargeting] = useState<HandCardId | null>(null);
  const [peek, setPeek] = useState<Player | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [shake, setShake] = useState(false);
  const [confetti, setConfetti] = useState(0);
  const [tutorialSeen, setTutorialSeen] = useState(false);

  const dispatch = useCallback((a: Action) => {
    unlock();
    setGame((g) => {
      const next = reducer(g, a);
      if (next !== g) {
        saveGame(next);
        if (next.anim && next.anim.nonce !== g.anim?.nonce) setAnimating(true);
      }
      return next;
    });
  }, []);

  const lastFx = useRef(initial.fx?.nonce);
  const animRef = useRef(false);
  useEffect(() => {
    animRef.current = animating;
  }, [animating]);

  useEffect(() => {
    const fx = game.fx;
    if (!fx || fx.nonce === lastFx.current) return;
    const prev = lastFx.current;
    lastFx.current = fx.nonce;
    let fired = false;
    const delay = animRef.current ? 1400 : 0;
    const t = setTimeout(() => {
      fired = true;
      if (fx.type === 'pay') {
        sfx.pay();
        if (!settings.reducedMotion) setConfetti((c) => c + 1);
      } else if (fx.type === 'crisis') {
        sfx.crisis();
        if (!settings.reducedMotion) {
          setShake(true);
          setTimeout(() => setShake(false), 400);
        }
      } else sfx.badge();
    }, delay);
    return () => {
      clearTimeout(t);
      if (!fired) lastFx.current = prev;
    };
  }, [game.fx, settings.reducedMotion]);

  const lastRoll = useRef(initial.rollNonce);
  useEffect(() => {
    if (game.rollNonce !== lastRoll.current) {
      lastRoll.current = game.rollNonce;
      sfx.dice();
    }
  }, [game.rollNonce]);

  if (game.phase === 'finished') {
    return <ReviewScreen game={game} onExit={onExit} />;
  }

  const p = game.players[game.current];
  const tile = TILES[p.tileId];
  const busy = animating;
  const isFirstTurn = game.turn <= game.players.length && !tutorialSeen;
  const goal = LIFE_GOALS[p.lifeGoal];
  const e1Label = p.electives ? ELECTIVE_MAP[p.electives[0]].short : '選1';
  const e2Label = p.electives ? ELECTIVE_MAP[p.electives[1]].short : '選2';

  const handlePlayCardClick = (c: HandCardId) => {
    const def = HAND_CARDS[c];
    if (def.needsTarget) {
      setTargeting(c);
    } else if (def.needsSubject) {
      setSubjectTargeting(c);
    } else {
      dispatch({ type: 'PLAY_CARD', card: c });
    }
  };

  return (
    <motion.div
      className="flex h-[100dvh] w-full flex-col gap-3 bg-slate-50 p-3 text-slate-800"
      animate={shake ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.35 }}
    >
      {/* 頂部列：含公開人生目標 */}
      <header className={`${card} flex h-[8%] min-h-[56px] items-center gap-2 px-3`}>
        <div className="flex flex-1 items-center gap-2 overflow-x-auto">
          {game.players.map((pl, i) => {
            const gDef = LIFE_GOALS[pl.lifeGoal];
            return (
              <button
                key={pl.id}
                onClick={() => setPeek(pl)}
                className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 transition ${
                  i === game.current ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="h-3 w-3 rounded-full" style={{ background: AVATAR_HEX[pl.avatar] }} />
                <span className="max-w-[72px] truncate text-sm font-semibold">{pl.name}</span>
                <span
                  title={gDef.ruleText}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                    i === game.current ? 'bg-white/15 text-amber-200' : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {gDef.badge} {gDef.title}
                </span>
                <span className={`text-xs tabular-nums ${i === game.current ? 'text-slate-300' : 'text-slate-500'}`}>
                  ${pl.money.toLocaleString('en-US')}
                </span>
                <MentalBar v={pl.mental} dark={i === game.current} />
                {pl.finished && <Check className="h-3.5 w-3.5 text-emerald-500" />}
              </button>
            );
          })}
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {game.firstFinishRound !== undefined
            ? `🏁 衝線倒數（第 ${game.round} 輪）`
            : `第 ${game.round} 輪`}
        </span>
        <button aria-label="設定" onClick={() => setShowSettings(true)} className="cursor-pointer rounded-xl p-2 text-slate-500 hover:bg-slate-100">
          <SettingsIcon className="h-5 w-5" />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 gap-3">
        {/* 棋盤 */}
        <div className={`${card} relative min-w-0 flex-1 overflow-hidden p-1`}>
          <IsoBoard game={game} reducedMotion={settings.reducedMotion} onAnimDone={() => setAnimating(false)} onTileTap={setInfo} />
          <AnimatePresence>{confetti > 0 && <Confetti key={confetti} />}</AnimatePresence>
        </div>

        {/* 右側面板 */}
        <aside className="flex w-[26%] min-w-[275px] max-w-[340px] flex-col gap-2.5">
          {/* 玩家狀態＋強調版人生目標＋分科成績 */}
          <div className={`${card} p-3.5`}>
            <div className="flex items-center gap-2">
              <img src={AVATAR_SPRITE[p.avatar]} alt={p.name} className="h-9 w-9 object-contain" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-semibold">{p.name}</span>
                  {p.route && (
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white" style={{ background: ROUTE_INFO[p.route].color }}>
                      {ROUTE_INFO[p.route].short}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 強調版：人生目標卡 */}
            <div className="mt-2 rounded-xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 px-2.5 py-2">
              <div className="flex items-center justify-between gap-1 text-xs font-bold text-amber-900">
                <span className="flex items-center gap-1">
                  <Target className="h-3.5 w-3.5 text-amber-600" />
                  人生目標：{goal.badge} {goal.title}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    isGoalAchieved(p) ? 'bg-emerald-500 text-white' : 'bg-amber-200/80 text-amber-900'
                  }`}
                >
                  {isGoalAchieved(p) ? '✅ 已達標' : '進行中'}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] font-medium text-amber-800">{goal.ruleText}</div>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-xs">
              <Stat icon={<Wallet className="h-3.5 w-3.5" />} label="存款" value={`$${p.money.toLocaleString('en-US')}`} />
              <Stat icon={<GraduationCap className="h-3.5 w-3.5" />} label="學債" value={`$${p.debt.toLocaleString('en-US')}`} />
              <Stat icon={<Wallet className="h-3.5 w-3.5" />} label="薪金" value={`$${p.salary.toLocaleString('en-US')}`} />
              <Stat icon={<BookOpen className="h-3.5 w-3.5" />} label="Study" value={`${p.study}/10`} />
              <Stat icon={<HeartPulse className="h-3.5 w-3.5" />} label="Mental" value={`${p.mental}/10`} />
              <Stat icon={<Users className="h-3.5 w-3.5" />} label="Exp" value={`${p.exp}/10`} />
            </div>

            {/* 分科成績條 */}
            <div className="mt-2 grid grid-cols-5 gap-1 rounded-xl bg-sky-50/80 p-1.5 text-center text-[10px]">
              {(
                [
                  ['中', p.subjects.chi],
                  ['英', p.subjects.eng],
                  ['數', p.subjects.math],
                  [e1Label, p.subjects.e1],
                  [e2Label, p.subjects.e2],
                ] as const
              ).map(([label, val], idx) => (
                <div key={idx} className="rounded-lg bg-white py-1 shadow-2xs">
                  <div className="truncate px-0.5 text-slate-500">{label}</div>
                  <div className="font-bold text-sky-900">{gradeLabel(val)}</div>
                </div>
              ))}
            </div>

            {p.jobTitle && (
              <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-900">
                <Briefcase className="h-3.5 w-3.5" /> 現職：{p.jobTitle}
              </div>
            )}
          </div>

          {/* 策略工具卡 */}
          <div className={`${card} p-3`}>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Hand className="h-3.5 w-3.5" /> 工具卡 {p.hand.length}/{HAND_LIMIT}
            </div>
            {game.phase === 'handoff' ? (
              <p className="text-xs text-slate-400">交到下一位後顯示</p>
            ) : p.hand.length === 0 ? (
              <p className="text-xs text-slate-400">踩中「抽卡」格可得策略工具卡</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {p.hand.map((c, i) => {
                  const def = HAND_CARDS[c];
                  const canPlay = game.phase === 'pre_roll' && !game.usedCard && !busy;
                  return (
                    <div key={`${c}-${i}`} className="flex items-center gap-2 rounded-xl bg-violet-50 p-1.5">
                      <button onClick={() => setCardDetail(c)} className="min-w-0 flex-1 cursor-pointer text-left">
                        <div className="truncate text-xs font-semibold text-violet-900">{def.name}</div>
                        <div className="truncate text-[10px] text-violet-700/80">{def.short}</div>
                      </button>
                      <button
                        disabled={!canPlay}
                        onClick={() => handlePlayCardClick(c)}
                        className="cursor-pointer rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-30"
                      >
                        打出
                      </button>
                    </div>
                  );
                })}
                {game.usedCard && game.phase === 'pre_roll' && (
                  <p className="text-[10px] text-slate-400">每回合只可打出一張</p>
                )}
              </div>
            )}
          </div>

          {/* 事件記錄 */}
          <div className={`${card} flex min-h-0 flex-1 flex-col p-3`}>
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>📜 事件記錄</span>
              <span className="truncate text-[10px] text-slate-400">{tile.title}</span>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto pr-1 text-[11px] text-slate-600">
              {game.log.slice(0, 18).map((entry, idx) => (
                <div
                  key={`${idx}-${entry}`}
                  className={`rounded-lg px-2 py-1 leading-snug ${
                    idx === 0 ? 'bg-sky-50 font-medium text-slate-800' : 'bg-slate-50/70'
                  }`}
                >
                  {entry}
                </div>
              ))}
            </div>
          </div>

          {/* 主要操作 */}
          <div className={`${card} p-3.5`}>
            <ActionPanel game={game} busy={busy} dispatch={dispatch} />
          </div>
        </aside>
      </div>

      {/* ───── 覆蓋畫面 ───── */}
      <AnimatePresence>
        {game.phase === 'setup_electives' && (
          <Overlay key={`el-${p.id}`} solid>
            <SetupElectivesModal
              player={p}
              onConfirm={(electives, lifeGoal) => dispatch({ type: 'PICK_ELECTIVES', electives, lifeGoal })}
            />
          </Overlay>
        )}

        {game.phase === 'handoff' && (
          <Overlay key="handoff" solid>
            <div className="flex flex-col items-center gap-4 text-center">
              <img src={AVATAR_SPRITE[p.avatar]} alt={p.name} className="h-28 w-28 object-contain drop-shadow-md" />
              <div>
                <div className="text-sm text-slate-400">輪到以下玩家（第 {game.round} 輪）</div>
                <div className="mt-1 text-4xl font-bold">{p.name}</div>
                <div className="mt-3 rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-50 to-yellow-50 px-5 py-3 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                    🎯 本局人生目標
                  </div>
                  <div className="mt-0.5 text-lg font-extrabold text-amber-950">
                    {goal.badge} {goal.title}
                  </div>
                  <div className="text-xs font-medium text-amber-800">{goal.ruleText}</div>
                </div>
                {p.forcedRest && (
                  <div className="mt-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700">
                    😵 精神透支！今輪將強制休養（時間點歸 0，回復 Mental）
                  </div>
                )}
              </div>
              <button onClick={() => { sfx.click(); dispatch({ type: 'READY' }); }} className={`${btnPrimary} max-w-xs`}>
                {p.forcedRest ? `我是 ${p.name}，強制休養` : `我是 ${p.name}，開始分配時間`} <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </Overlay>
        )}

        {!busy && game.phase === 'time_alloc' && (
          <Overlay key={`ta-${game.turn}`}>
            <TimeAllocModal
              game={game}
              player={p}
              stage={tile.stage}
              onAlloc={(kind, subject) => dispatch({ type: 'ALLOC_TIME', kind, subject })}
              onFinish={() => dispatch({ type: 'FINISH_ALLOC' })}
            />
          </Overlay>
        )}

        {!busy && game.phase === 'dse_sync' && (
          <Overlay key={`dse-${p.id}`} solid>
            <DseSyncModal
              game={game}
              player={p}
              onSubmit={(choices) => dispatch({ type: 'SUBMIT_JUPAS', choices })}
            />
          </Overlay>
        )}

        {!busy && game.phase === 'dse_choose' && (
          <Overlay key={`dsefb-${p.id}`} solid>
            <DseFallbackModal
              game={game}
              player={p}
              onPick={(route, subLabel) => dispatch({ type: 'PICK_FALLBACK_ROUTE', route, subLabel })}
            />
          </Overlay>
        )}

        {!busy && game.phase === 'career_market' && (
          <Overlay key={`cm-${p.id}`}>
            <CareerMarketModal
              game={game}
              player={p}
              onPick={(careerId) => dispatch({ type: 'PICK_CAREER', careerId })}
            />
          </Overlay>
        )}

        {!busy && game.phase === 'reveal' && game.reveal && (
          <Overlay key={`rv-${game.nonce}`}>
            {(game.reveal.kind === 'event' || game.reveal.kind === 'hand') && game.reveal.title !== '手牌已滿' ? (
              <CardDrawModal
                reveal={game.reveal}
                reducedMotion={settings.reducedMotion}
                onAck={() => dispatch({ type: 'ACK' })}
              />
            ) : (
              <motion.div
                className={`${card} w-[420px] p-6`}
                initial={settings.reducedMotion ? false : { rotateY: 90, scale: 0.8 }}
                animate={{ rotateY: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 18 }}
                onAnimationStart={() => sfx.card()}
              >
                <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{REVEAL_LABEL[game.reveal.kind]}</div>
                <h2 className="mt-1 text-2xl font-bold">{game.reveal.title}</h2>
                <p className="mt-2 text-sm text-slate-500">{game.reveal.body}</p>
                <ul className="mt-4 space-y-1.5">
                  {game.reveal.lines.map((l, i) => (
                    <li key={i} className="flex gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />{l}</li>
                  ))}
                </ul>
                <button className={`${btnPrimary} mt-6`} onClick={() => dispatch({ type: 'ACK' })}>知道了</button>
              </motion.div>
            )}
          </Overlay>
        )}

        {!busy && game.phase === 'choice' && tile.options && (
          <Overlay key="choice">
            <div className={`${card} w-[560px] p-6`}>
              <div className="text-xs font-medium text-amber-600">抉擇</div>
              <h2 className="mt-1 text-2xl font-bold">{tile.title}</h2>
              <p className="mt-1 text-sm text-slate-500">{tile.desc}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {tile.options.map((o) => {
                  const ok = optionAllowed(p, o);
                  return (
                    <button key={o.id} disabled={!ok} onClick={() => dispatch({ type: 'CHOOSE', optionId: o.id })}
                      className="cursor-pointer rounded-2xl bg-amber-50 p-4 text-left transition hover:bg-amber-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40">
                      <div className="font-semibold">{o.label}</div>
                      <div className="mt-1 text-xs text-slate-600">{o.detail}</div>
                      {!ok && <div className="mt-1 flex items-center gap-1 text-xs text-rose-500"><Lock className="h-3 w-3" />{o.requireText}</div>}
                    </button>
                  );
                })}
              </div>
            </div>
          </Overlay>
        )}

        {!busy && game.phase === 'transfer' && tile.transfers && (
          <Overlay key="transfer">
            <div className={`${card} w-[520px] p-6`}>
              <div className="flex items-center gap-2 text-xs font-medium text-teal-600"><RouteIcon className="h-4 w-4" /> 轉軌站</div>
              <h2 className="mt-1 text-2xl font-bold">{tile.title}</h2>
              <p className="mt-1 text-sm text-slate-500">{tile.desc}</p>
              <div className="mt-4 flex flex-col gap-3">
                {tile.transfers.map((r) => {
                  const ok = eligible(p, r);
                  return (
                    <button key={r.id} disabled={!ok} onClick={() => dispatch({ type: 'TRANSFER', ruleId: r.id })}
                      className="cursor-pointer rounded-2xl bg-teal-50 p-4 text-left transition hover:bg-teal-100 active:scale-[0.98] disabled:opacity-40">
                      <div className="font-semibold">{r.label}</div>
                      <div className="mt-1 text-xs text-slate-600">條件：{r.requireText}｜代價：{r.detail}</div>
                      {!ok && <div className="mt-1 flex items-center gap-1 text-xs text-rose-500"><Lock className="h-3 w-3" />未符合條件</div>}
                    </button>
                  );
                })}
                <button className={btnSoft} onClick={() => dispatch({ type: 'TRANSFER', ruleId: null })}>留在原本路線</button>
              </div>
            </div>
          </Overlay>
        )}

        {targeting && (
          <Overlay key="target" onClose={() => setTargeting(null)}>
            <div className={`${card} w-[420px] p-6`}>
              <h2 className="text-xl font-bold">{HAND_CARDS[targeting].name}</h2>
              <p className="mt-1 text-sm text-slate-500">揀一位目標玩家：</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {game.players.filter((x) => x.id !== p.id).map((x) => (
                  <button key={x.id} onClick={() => { dispatch({ type: 'PLAY_CARD', card: targeting, targetId: x.id }); setTargeting(null); }}
                    className="flex cursor-pointer items-center gap-2 rounded-xl bg-slate-50 p-3 font-medium hover:bg-slate-100">
                    <span className="h-3 w-3 rounded-full" style={{ background: AVATAR_HEX[x.avatar] }} />{x.name}
                  </button>
                ))}
              </div>
            </div>
          </Overlay>
        )}

        {subjectTargeting && (
          <Overlay key="subTarget" onClose={() => setSubjectTargeting(null)}>
            <div className={`${card} w-[420px] p-6`}>
              <h2 className="text-xl font-bold">{HAND_CARDS[subjectTargeting].name}</h2>
              <p className="mt-1 text-sm text-slate-500">揀一科提升 +2 級：</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {(
                  [
                    ['chi', '中文'],
                    ['eng', '英文'],
                    ['math', '數學'],
                    ['e1', e1Label],
                    ['e2', e2Label],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    onClick={() => {
                      dispatch({ type: 'PLAY_CARD', card: subjectTargeting, subject: k });
                      setSubjectTargeting(null);
                    }}
                    className="cursor-pointer rounded-xl bg-violet-50 p-3 text-left font-semibold text-violet-900 hover:bg-violet-100"
                  >
                    {lbl}（現 {gradeLabel(p.subjects[k])}）
                  </button>
                ))}
              </div>
            </div>
          </Overlay>
        )}

        {info && (
          <Overlay key="info" onClose={() => setInfo(null)}>
            <div className={`${card} w-[420px] p-6`}>
              <h2 className="text-xl font-bold">{info.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{info.desc}</p>
              {info.options && <ul className="mt-3 space-y-1 text-sm">{info.options.map((o) => <li key={o.id}>・{o.label}：{o.detail}</li>)}</ul>}
              {info.transfers && <ul className="mt-3 space-y-1 text-sm">{info.transfers.map((r) => <li key={r.id}>・{r.label}（{r.requireText}）</li>)}</ul>}
              <button className={`${btnSoft} mt-5`} onClick={() => setInfo(null)}>關閉</button>
            </div>
          </Overlay>
        )}

        {cardDetail && (
          <Overlay key="cd" onClose={() => setCardDetail(null)}>
            <div className={`${card} w-[380px] p-6`}>
              <h2 className="text-xl font-bold text-violet-900">{HAND_CARDS[cardDetail].name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{HAND_CARDS[cardDetail].body}</p>
              <button className={`${btnSoft} mt-5`} onClick={() => setCardDetail(null)}>關閉</button>
            </div>
          </Overlay>
        )}

        {peek && (
          <Overlay key="peek" onClose={() => setPeek(null)}>
            <div className={`${card} w-[440px] p-6`}>
              <div className="flex items-center gap-3">
                <img src={AVATAR_SPRITE[peek.avatar]} alt={peek.name} className="h-12 w-12 object-contain" />
                <div>
                  <h2 className="text-xl font-bold">{peek.name}</h2>
                  <div className="text-xs font-semibold text-amber-700">
                    {LIFE_GOALS[peek.lifeGoal].badge} 人生目標：{LIFE_GOALS[peek.lifeGoal].title}（{isGoalAchieved(peek) ? '✅ 已達標' : '未達標'}）
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <Stat label="存款" value={`$${peek.money.toLocaleString('en-US')}`} />
                <Stat label="學債" value={`$${peek.debt.toLocaleString('en-US')}`} />
                <Stat label="路線" value={peek.route ? ROUTE_INFO[peek.route].short : '—'} />
                <Stat label="Study" value={`${peek.study}`} />
                <Stat label="Mental" value={`${peek.mental}`} />
                <Stat label="Exp" value={`${peek.exp}`} />
              </div>
              <div className="mt-3 text-xs text-slate-500">
                職位：{peek.jobTitle ?? '未入職'}｜手牌：{peek.hand.length} 張（內容不公開）
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {peek.badges.length === 0 ? <span className="text-xs text-slate-400">未有徽章</span> :
                  peek.badges.map((b) => <span key={b} className="rounded-full bg-fuchsia-50 px-2 py-0.5 text-xs text-fuchsia-700">{BADGES[b].name}</span>)}
              </div>
              <button className={`${btnSoft} mt-5`} onClick={() => setPeek(null)}>關閉</button>
            </div>
          </Overlay>
        )}

        {showSettings && (
          <Overlay key="set" onClose={() => setShowSettings(false)}>
            <div className={`${card} w-[400px] p-6`}>
              <h2 className="text-xl font-bold">設定</h2>
              <div className="mt-4 space-y-2">
                <Toggle label="音效" icon={settings.sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} on={settings.sound}
                  onChange={(v) => { const s = { ...settings, sound: v }; setSoundEnabled(v); saveSettings(s); onSettings(s); }} />
                <Toggle label="減少動態效果（關閉震動和彩紙）" on={settings.reducedMotion}
                  onChange={(v) => { const s = { ...settings, reducedMotion: v }; saveSettings(s); onSettings(s); }} />
              </div>
              <p className="mt-4 text-xs text-slate-400">進度會自動儲存，下次打開可以「繼續上局」。</p>
              <button className={`${btnSoft} mt-4`} onClick={onExit}><LogOut className="h-4 w-4" /> 返回主頁（保留進度）</button>
            </div>
          </Overlay>
        )}
      </AnimatePresence>

      {/* 第一輪教學提示 */}
      {isFirstTurn && game.phase === 'pre_roll' && !busy && (
        <div className="pointer-events-auto fixed bottom-6 right-[calc(min(26%,340px)+24px)] z-40 max-w-[290px] rounded-2xl bg-slate-900 p-4 text-sm text-white shadow-xl">
          <p className="leading-relaxed">每回合先分配 3 點時間投資自己，再擲骰子！可隨時拖曳或縮放地圖查看全貌。</p>
          <button className="mt-2 cursor-pointer text-xs text-slate-300 underline" onClick={() => setTutorialSeen(true)}>不再顯示</button>
        </div>
      )}
    </motion.div>
  );
}

// ───────── 開局看先天屬性 → 人生目標 2 選 1 → 中三選科 ─────────
function SetupElectivesModal({
  player,
  onConfirm,
}: {
  player: Player;
  onConfirm: (electives: [ElectiveId, ElectiveId], lifeGoal: LifeGoalId) => void;
}) {
  const goalOptions = player.goalOptions ?? [player.lifeGoal, player.lifeGoal];
  const [chosenGoal, setChosenGoal] = useState<LifeGoalId>(goalOptions[0]);
  const [picked, setPicked] = useState<ElectiveId[]>([]);

  const toggle = (id: ElectiveId) => {
    if (picked.includes(id)) {
      setPicked(picked.filter((x) => x !== id));
    } else if (picked.length < 2) {
      setPicked([...picked, id]);
    }
  };

  return (
    <div className={`${card} w-[680px] max-w-[96vw] max-h-[92dvh] overflow-y-auto p-6`}>
      <div className="flex items-center gap-3">
        <img src={AVATAR_SPRITE[player.avatar]} alt={player.name} className="h-14 w-14 object-contain" />
        <div>
          <div className="text-xs font-semibold text-sky-600">開局步驟：檢視先天屬性 → 選定人生目標 → 中三選科</div>
          <h2 className="text-2xl font-bold">{player.name} 的起跑線與規劃</h2>
          {player.originLabel && (
            <div className="mt-0.5 text-xs font-semibold text-slate-500">先天類型：{player.originLabel}</div>
          )}
        </div>
      </div>

      {/* 先天隨機屬性展示 */}
      <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="mb-1.5 text-xs font-bold text-slate-700">📊 你的先天初始屬性（各人不同，總量平衡）：</div>
        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          <div className="rounded-xl bg-white py-1.5 shadow-2xs">
            <div className="text-[10px] text-slate-400">起始存款</div>
            <div className="font-bold text-amber-800">${player.money.toLocaleString('en-US')}</div>
          </div>
          <div className="rounded-xl bg-white py-1.5 shadow-2xs">
            <div className="text-[10px] text-slate-400">Mental 精神</div>
            <div className="font-bold text-emerald-700">{player.mental}/10</div>
          </div>
          <div className="rounded-xl bg-white py-1.5 shadow-2xs">
            <div className="text-[10px] text-slate-400">Exp 人脈</div>
            <div className="font-bold text-violet-700">{player.exp}/10</div>
          </div>
          <div className="rounded-xl bg-white py-1.5 shadow-2xs">
            <div className="text-[10px] text-slate-400">基礎學業</div>
            <div className="font-bold text-sky-700">Study {player.study}/10</div>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-5 gap-1.5 text-center text-[11px]">
          {(
            [
              ['中文', player.subjects.chi],
              ['英文', player.subjects.eng],
              ['數學', player.subjects.math],
              ['選修1', player.subjects.e1],
              ['選修2', player.subjects.e2],
            ] as const
          ).map(([lbl, val]) => (
            <div
              key={lbl}
              className={`rounded-lg py-1 font-semibold ${
                val < 2 ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200' : 'bg-white text-slate-700'
              }`}
            >
              {lbl}：{gradeLabel(val)}
            </div>
          ))}
        </div>
        <div className="mt-1 text-[10px] text-rose-600">
          ⚠️ 副學位（Asso/HD）須 5 科全達第 2 級；紅底科目目前僅得 1 級，需靠後天溫習追分！
        </div>
      </div>

      {/* 步驟 1：人生目標 2 選 1（簡單 +10 vs 困難 +20） */}
      <div className="mt-4">
        <div className="mb-1.5 text-xs font-bold text-amber-800">
          🎯 步驟 1：看清自己屬性後，揀「簡單 (+10分)」或「困難 (+20分)」人生目標（全程公開）：
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {goalOptions.map((gid) => {
            const g = LIFE_GOALS[gid];
            const active = chosenGoal === gid;
            const isHard = g.difficulty === 'hard';
            return (
              <button
                key={gid}
                type="button"
                onClick={() => setChosenGoal(gid)}
                className={`cursor-pointer rounded-2xl border-2 p-3 text-left transition ${
                  active
                    ? isHard
                      ? 'border-rose-500 bg-gradient-to-r from-rose-50 to-amber-50 shadow-sm'
                      : 'border-emerald-500 bg-gradient-to-r from-emerald-50 to-teal-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-amber-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-bold text-slate-900">
                  <span>
                    {g.badge} {g.title}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isHard ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {isHard ? `困難 +${g.bonusPoints}分` : `簡單 +${g.bonusPoints}分`}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-700">{g.ruleText}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 步驟 2：中三選 2 科 */}
      <div className="mt-4">
        <div className="mb-1.5 text-xs font-bold text-slate-700">📚 步驟 2：揀選 2 科中三選修科（影響 JUPAS 科系與職業門檻）：</div>
        <div className="grid grid-cols-2 gap-2">
          {ELECTIVES.map((e) => {
            const active = picked.includes(e.id);
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => toggle(e.id)}
                className={`cursor-pointer rounded-xl border-2 p-2.5 text-left transition ${
                  active ? 'border-slate-900 bg-sky-50' : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                  <span>{e.name}</span>
                  {active && <Check className="h-4 w-4 text-sky-600" />}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">{e.tag}</div>
              </button>
            );
          })}
        </div>
      </div>

      <button
        disabled={picked.length !== 2}
        onClick={() => onConfirm([picked[0], picked[1]], chosenGoal)}
        className={`${btnPrimary} mt-4`}
      >
        確認人生目標與選修科（{picked.length}/2）
      </button>
    </div>
  );
}

// ───────── 每回合 3 點時間分配 ─────────
function TimeAllocModal({
  game,
  player,
  stage,
  onAlloc,
  onFinish,
}: {
  game: GameState;
  player: Player;
  stage: 1 | 2 | 3 | 4 | 5;
  onAlloc: (kind: 'study' | 'tutor' | 'parttime' | 'slp' | 'rest' | 'work_ot' | 'cef' | 'network', subject?: SubjectKey) => void;
  onFinish: () => void;
}) {
  const [sub, setSub] = useState<SubjectKey>('eng');
  const e1Label = player.electives ? ELECTIVE_MAP[player.electives[0]].short : '選修1';
  const e2Label = player.electives ? ELECTIVE_MAP[player.electives[1]].short : '選修2';

  return (
    <div className={`${card} w-[560px] max-w-[95vw] p-6`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-bold text-sky-600">
          <Clock className="h-4 w-4" /> 時間分配（第 {game.round} 輪）
        </div>
        <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white">
          剩餘時間點：{game.apLeft} / 3
        </span>
      </div>
      <h2 className="mt-1 text-xl font-bold">{player.name}，你打算點運用今輪時間？</h2>

      {player.mental <= 3 && (
        <div className="mt-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
          ⚠️ 精神疲勞警戒（Mental {player.mental}/10）：溫習／補習極易分心無效！若 Mental 歸 0，下回合會強制休養（時間歸 0）！
        </div>
      )}

      {game.lastAllocResult && (
        <motion.div
          key={game.lastAllocResult}
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mt-2 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900"
        >
          上一步結果：{game.lastAllocResult}
        </motion.div>
      )}

      {stage <= 2 && (
        <div className="mt-3 space-y-3">
          <div className="rounded-2xl bg-sky-50/70 p-3">
            <div className="mb-2 text-xs font-semibold text-slate-600">1. 先揀目標科目，再決定溫習或補習：</div>
            <div className="grid grid-cols-5 gap-1.5">
              {(
                [
                  ['chi', '中文'],
                  ['eng', '英文'],
                  ['math', '數學'],
                  ['e1', e1Label],
                  ['e2', e2Label],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSub(k)}
                  className={`cursor-pointer rounded-xl border py-1.5 text-center text-xs font-semibold transition ${
                    sub === k ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <div className="truncate px-1">{lbl}</div>
                  <div className="text-[10px] opacity-80">{gradeLabel(player.subjects[k])}</div>
                </button>
              ))}
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                onClick={() => onAlloc('study', sub)}
                className="cursor-pointer rounded-xl bg-white p-2.5 text-left shadow-xs ring-1 ring-slate-200 hover:bg-slate-50"
              >
                <div className="text-sm font-semibold">📖 自己溫習</div>
                <div className="text-[11px] text-slate-500">
                  機率 +0~+2（靈光或分心），Mental −{game.studiedThisTurn > 0 ? 2 : 1}
                </div>
              </button>
              <button
                disabled={game.workedThisTurn || player.money < 2000}
                onClick={() => onAlloc('tutor', sub)}
                className="cursor-pointer rounded-xl bg-white p-2.5 text-left shadow-xs ring-1 ring-slate-200 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <div className="text-sm font-semibold">🎓 名師補習</div>
                <div className="text-[11px] text-slate-500">
                  高機率 +1~+2，存款 −$2,000（不可同輪兼職）
                </div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              disabled={game.tutoredThisTurn}
              onClick={() => onAlloc('parttime')}
              className="cursor-pointer rounded-2xl bg-emerald-50 p-3 text-left transition hover:bg-emerald-100 disabled:opacity-40"
            >
              <div className="text-sm font-semibold text-emerald-950">💵 課外兼職</div>
              <div className="mt-0.5 text-[11px] text-emerald-800">+$800~$2,000，Mental −1</div>
            </button>
            <button
              onClick={() => onAlloc('slp')}
              className="cursor-pointer rounded-2xl bg-violet-50 p-3 text-left transition hover:bg-violet-100"
            >
              <div className="text-sm font-semibold text-violet-950">🤝 義工／SLP</div>
              <div className="mt-0.5 text-[11px] text-violet-800">Exp +1（有機會 +Mental）</div>
            </button>
            <button
              onClick={() => onAlloc('rest')}
              className="cursor-pointer rounded-2xl bg-amber-50 p-3 text-left transition hover:bg-amber-100"
            >
              <div className="text-sm font-semibold text-amber-950">☕ 休息回血</div>
              <div className="mt-0.5 text-[11px] text-amber-800">Mental +2</div>
            </button>
          </div>
        </div>
      )}

      {stage === 3 && (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button onClick={() => onAlloc('study')} className="cursor-pointer rounded-2xl bg-sky-50 p-3.5 text-left hover:bg-sky-100">
            <div className="font-semibold">📚 專心讀書／考牌</div>
            <div className="text-xs text-slate-600">Study +1，Mental −{game.studiedThisTurn > 0 ? 2 : 1}</div>
          </button>
          <button onClick={() => onAlloc('parttime')} className="cursor-pointer rounded-2xl bg-emerald-50 p-3.5 text-left hover:bg-emerald-100">
            <div className="font-semibold">💼 實習／兼職</div>
            <div className="text-xs text-slate-600">存款 +$2,500，Exp +1，Mental −1</div>
          </button>
          <button onClick={() => onAlloc('slp')} className="cursor-pointer rounded-2xl bg-violet-50 p-3.5 text-left hover:bg-violet-100">
            <div className="font-semibold">🌐 學會／行業交流</div>
            <div className="text-xs text-slate-600">Exp +1</div>
          </button>
          <button onClick={() => onAlloc('rest')} className="cursor-pointer rounded-2xl bg-amber-50 p-3.5 text-left hover:bg-amber-100">
            <div className="font-semibold">☕ 休息充電</div>
            <div className="text-xs text-slate-600">Mental +2</div>
          </button>
        </div>
      )}

      {stage >= 4 && (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button onClick={() => onAlloc('work_ot')} className="cursor-pointer rounded-2xl bg-emerald-50 p-3.5 text-left hover:bg-emerald-100">
            <div className="font-semibold">🔥 加班拼搏</div>
            <div className="text-xs text-slate-600">存款 +$3,000，Exp +1，Mental −2</div>
          </button>
          <button
            disabled={player.money < 2000}
            onClick={() => onAlloc('cef')}
            className="cursor-pointer rounded-2xl bg-sky-50 p-3.5 text-left hover:bg-sky-100 disabled:opacity-40"
          >
            <div className="font-semibold">🎓 CEF 在職進修</div>
            <div className="text-xs text-slate-600">存款 −$2,000，Study +1，Exp +1</div>
          </button>
          <button
            disabled={player.money < 500}
            onClick={() => onAlloc('network')}
            className="cursor-pointer rounded-2xl bg-violet-50 p-3.5 text-left hover:bg-violet-100 disabled:opacity-40"
          >
            <div className="font-semibold">🤝 拓展人脈</div>
            <div className="text-xs text-slate-600">存款 −$500，Exp +1</div>
          </button>
          <button onClick={() => onAlloc('rest')} className="cursor-pointer rounded-2xl bg-amber-50 p-3.5 text-left hover:bg-amber-100">
            <div className="font-semibold">🌿 Work-Life Balance</div>
            <div className="text-xs text-slate-600">Mental +2</div>
          </button>
        </div>
      )}

      <button onClick={onFinish} className={`${btnSoft} mt-4`}>
        完成分配，準備擲骰子 <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}

// ───────── 全體同步 DSE 放榜＋JUPAS 限量搶位 ─────────
function DseSyncModal({
  game,
  player,
  onSubmit,
}: {
  game: GameState;
  player: Player;
  onSubmit: (choices: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const s = player.dseResults ?? player.subjects;
  const e1Label = player.electives ? ELECTIVE_MAP[player.electives[0]].short : '選1';
  const e2Label = player.electives ? ELECTIVE_MAP[player.electives[1]].short : '選2';
  const b5 = best5Score(player);

  const toggle = (id: string) => {
    if (selected.includes(id)) {
      setSelected(selected.filter((x) => x !== id));
    } else if (selected.length < 3) {
      setSelected([...selected, id]);
    }
  };

  return (
    <div className={`${card} w-[700px] max-w-[96vw] max-h-[90dvh] overflow-y-auto p-6`}>
      <div className="flex items-center gap-2 text-xs font-bold text-amber-600">
        <GraduationCap className="h-4 w-4" /> 全體同步 DSE 放榜日
      </div>
      <h2 className="mt-1 text-2xl font-bold">{player.name} 的文憑試成績單（Best 5：{b5} 分）</h2>

      <div className="mt-3 grid grid-cols-5 gap-2 text-center">
        {(
          [
            ['中文', s.chi],
            ['英文', s.eng],
            ['數學', s.math],
            [e1Label, s.e1],
            [e2Label, s.e2],
          ] as const
        ).map(([lbl, val], idx) => (
          <div key={idx} className="rounded-xl bg-amber-50 p-2">
            <div className="text-xs text-slate-500">{lbl}</div>
            <div className="text-xl font-bold text-amber-900">{gradeLabel(val)}</div>
          </div>
        ))}
      </div>

      <p className="mt-3 text-xs text-slate-600">
        JUPAS 學額有限！按順序揀最多 3 個課程（Band A1–A3），全員提交後按成績高低分配，<b>搶輸不設安慰獎</b>。
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {JUPAS_PROGRAMS.map((prog) => {
          const ok = jupasEligible(player, prog);
          const order = selected.indexOf(prog.id);
          const seats = game.jupasSeats[prog.id] ?? 0;
          return (
            <button
              key={prog.id}
              type="button"
              disabled={!ok}
              onClick={() => toggle(prog.id)}
              className={`cursor-pointer rounded-2xl border-2 p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                order >= 0 ? 'border-indigo-600 bg-indigo-50' : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{prog.name}</span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  限 {seats} 席
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-600">
                門檻：{prog.minChi}/{prog.minEng}/{prog.minMath}｜Best 5 ≥ {prog.minBest5}｜{prog.desc}
              </div>
              {order >= 0 && (
                <div className="mt-1 text-xs font-bold text-indigo-700">已選為 Band A{order + 1}</div>
              )}
              {!ok && (
                <div className="mt-1 flex items-center gap-1 text-[11px] text-rose-500">
                  <Lock className="h-3 w-3" /> 未符合成績／選科要求
                </div>
              )}
            </button>
          );
        })}
      </div>

      <button onClick={() => onSubmit(selected)} className={`${btnPrimary} mt-4`}>
        {selected.length > 0 ? `確認提交 ${selected.length} 個 JUPAS 志願` : '放棄 JUPAS，直接去多元出路'}
      </button>
    </div>
  );
}

// ───────── 未獲 JUPAS 錄取者選擇多元出路（無安慰獎） ─────────
function DseFallbackModal({
  game,
  player,
  onPick,
}: {
  game: GameState;
  player: Player;
  onPick: (route: 'assoc' | 'vtc' | 'work', subLabel?: string) => void;
}) {
  const canSub = subDegreeEligible(player);
  const s = player.dseResults ?? player.subjects;
  const e1Label = player.electives ? ELECTIVE_MAP[player.electives[0]].short : '選1';
  const e2Label = player.electives ? ELECTIVE_MAP[player.electives[1]].short : '選2';

  return (
    <div className={`${card} w-[620px] max-w-[95vw] max-h-[90dvh] overflow-y-auto p-6`}>
      <h2 className="text-xl font-bold text-slate-900">JUPAS 放榜結果公布</h2>
      {game.dseResultsAnnounced && (
        <ul className="mt-2 space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
          {game.dseResultsAnnounced.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}

      <div className="mt-4">
        <div className="text-sm font-bold text-slate-900">
          {player.name}（成績：中{gradeLabel(s.chi)} 英{gradeLabel(s.eng)} 數{gradeLabel(s.math)} {e1Label}
          {gradeLabel(s.e1)} {e2Label}
          {gradeLabel(s.e2)}），請揀選升學／就業跑道：
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <button
            disabled={!canSub}
            onClick={() => onPick('assoc', '副學士／高級文憑')}
            className="cursor-pointer rounded-2xl bg-sky-50 p-3.5 text-left hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <div className="font-semibold text-sky-900">副學位（Asso / HD）</div>
            <div className="mt-1 text-xs text-slate-600">{ROUTE_INFO.assoc.entryText}｜可「2+2」駁返大學</div>
            {!canSub && (
              <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-rose-600">
                <Lock className="h-3 w-3" /> 須 5 科全達第 2 級 (222A2)
              </div>
            )}
          </button>
          <button
            onClick={() => onPick('vtc', 'VTC 職專／職學計劃')}
            className="cursor-pointer rounded-2xl bg-amber-50 p-3.5 text-left hover:bg-amber-100"
          >
            <div className="font-semibold text-amber-900">VTC 職專／Earn & Learn</div>
            <div className="mt-1 text-xs text-slate-600">{ROUTE_INFO.vtc.entryText}｜邊學邊做津貼高</div>
          </button>
          <button
            onClick={() => onPick('assoc', 'DAE 應用教育文憑')}
            className="cursor-pointer rounded-2xl bg-teal-50 p-3.5 text-left hover:bg-teal-100"
          >
            <div className="font-semibold text-teal-900">DAE 應用教育文憑</div>
            <div className="mt-1 text-xs text-slate-600">等同 5 科 2 級，可銜接大專或投考紀律部隊</div>
          </button>
          <button
            onClick={() => onPick('work', '直接就業')}
            className="cursor-pointer rounded-2xl bg-emerald-50 p-3.5 text-left hover:bg-emerald-100"
          >
            <div className="font-semibold text-emerald-900">直接投身職場</div>
            <div className="mt-1 text-xs text-slate-600">{ROUTE_INFO.work.entryText}｜提早累積經驗</div>
          </button>
        </div>
      </div>
    </div>
  );
}

// ───────── 20 張職業卡搶位市場 ─────────
function CareerMarketModal({
  game,
  player,
  onPick,
}: {
  game: GameState;
  player: Player;
  onPick: (careerId: string) => void;
}) {
  const pool = CAREER_CARDS.filter((c) => game.careerMarketPool.includes(c.id));

  return (
    <div className={`${card} w-[700px] max-w-[96vw] max-h-[90dvh] overflow-y-auto p-6`}>
      <div className="flex items-center gap-2 text-xs font-bold text-indigo-600">
        <Briefcase className="h-4 w-4" /> 香港職場招募市場（共 20 個工種，先搶先得）
      </div>
      <h2 className="mt-1 text-2xl font-bold">{player.name}，揀選你的全職職業！</h2>
      <p className="mt-1 text-xs text-slate-500">
        每張職業卡只限 1 位玩家入職。你的路線（{player.route ? ROUTE_INFO[player.route].short : '就業'}）、選修科、Study（{player.study}）與 Exp（{player.exp}
        {player.hasHeadhunt ? '+1 獵頭' : ''}）會決定你是否符合入職門檻。
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {pool.map((car) => {
          const ok = careerEligible(player, car);
          return (
            <button
              key={car.id}
              disabled={!ok}
              onClick={() => onPick(car.id)}
              className="cursor-pointer rounded-2xl border-2 border-slate-200 bg-white p-3.5 text-left transition hover:border-indigo-500 hover:bg-indigo-50/40 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900">{car.title}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  {car.sector}
                </span>
              </div>
              <div className="mt-1 text-xs font-semibold text-emerald-700">
                底薪 ${car.salary.toLocaleString('en-US')}（+Exp 加成）｜AI 風險：
                {car.aiRisk === 'low' ? '低' : car.aiRisk === 'mid' ? '中' : '高'}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">{car.desc}</p>
              {!ok && (
                <div className="mt-1.5 flex items-center gap-1 text-[11px] text-rose-500">
                  <Lock className="h-3 w-3" />
                  需 {car.routes.map((r) => ROUTE_INFO[r].short).join('/')}
                  {car.requireStudy ? ` · Study≥${car.requireStudy}` : ''}
                  {car.requireExp ? ` · Exp≥${car.requireExp}` : ''}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const REVEAL_LABEL = { event: '事件卡', hand: '工具卡', crisis: '危機', milestone: '里程碑', job: '職場', finish: '終點' } as const;

function CardDrawModal({
  reveal,
  reducedMotion,
  onAck,
}: {
  reveal: NonNullable<GameState['reveal']>;
  reducedMotion: boolean;
  onAck: () => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const isHand = reveal.kind === 'hand';

  if (picked === null) {
    return (
      <div className="flex flex-col items-center gap-5 text-center">
        <div className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-bold text-slate-800 shadow-sm">
          {isHand ? '🃏 抽工具卡時刻！揀一張牌翻開' : '✨ 機會／命運時刻！揀一張牌翻開'}
        </div>
        <div className="flex items-center justify-center gap-4">
          {[0, 1, 2].map((idx) => (
            <motion.button
              key={idx}
              type="button"
              whileHover={reducedMotion ? undefined : { y: -12, scale: 1.05 }}
              whileTap={reducedMotion ? undefined : { scale: 0.96 }}
              initial={reducedMotion ? false : { y: 24, opacity: 0, rotate: (idx - 1) * 5 }}
              animate={{ y: 0, opacity: 1, rotate: (idx - 1) * 4 }}
              transition={{ delay: idx * 0.06, type: 'spring', stiffness: 260, damping: 20 }}
              onClick={() => {
                sfx.card();
                setPicked(idx);
              }}
              className={`group relative flex h-52 w-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-4 border-white p-3 shadow-xl ${
                isHand
                  ? 'bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700'
                  : 'bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700'
              }`}
            >
              <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/40">
                <span className="text-4xl drop-shadow">{isHand ? '🃏' : '❓'}</span>
                <span className="mt-2 text-xs font-bold tracking-widest text-white/90">
                  {isHand ? '工具卡' : '事件卡'}
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className={`${card} w-[420px] border-2 border-slate-100 p-6`}
      initial={reducedMotion ? false : { rotateY: 90, scale: 0.82 }}
      animate={{ rotateY: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 220, damping: 18 }}
    >
      <div className="inline-block rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">
        {REVEAL_LABEL[reveal.kind]}
      </div>
      <h2 className="mt-2 text-2xl font-bold text-slate-900">{reveal.title}</h2>
      <p className="mt-2 text-sm text-slate-600">{reveal.body}</p>
      <ul className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3">
        {reveal.lines.map((l, i) => (
          <li key={i} className="flex gap-2 text-sm font-medium text-slate-800">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            {l}
          </li>
        ))}
      </ul>
      <button className={`${btnPrimary} mt-5`} onClick={onAck}>
        收下結果
      </button>
    </motion.div>
  );
}

function ActionPanel({ game, busy, dispatch }: { game: GameState; busy: boolean; dispatch: (a: Action) => void }) {
  const [rolling, setRolling] = useState(false);
  if (busy || rolling) {
    return <DiceShow values={game.dice} />;
  }
  switch (game.phase) {
    case 'pre_roll':
      return (
        <div className="space-y-2">
          {game.doubleRoll && <p className="text-xs text-violet-600">時間倍增：今次擲兩粒骰</p>}
          {game.tweak && <p className="text-xs text-violet-600">微調：擲骰後可 ±1 步</p>}
          <button
            className={btnPrimary}
            onClick={() => {
              setRolling(true);
              setTimeout(() => setRolling(false), 700);
              dispatch({ type: 'ROLL' });
            }}
          >
            <Dices className="h-6 w-6" /> 擲骰子
          </button>
        </div>
      );
    case 'pick_die':
      return (
        <div>
          <p className="mb-2 text-sm text-slate-600">揀一粒骰子的點數：</p>
          <div className="grid grid-cols-2 gap-2">
            {game.dice.map((d, i) => (
              <button key={i} onClick={() => dispatch({ type: 'PICK_DIE', index: i })} className="cursor-pointer rounded-2xl bg-slate-900 py-5 text-3xl font-bold text-white active:scale-95">{d}</button>
            ))}
          </div>
        </div>
      );
    case 'adjust':
      return (
        <div>
          <p className="mb-2 text-sm text-slate-600">點數 {game.pendingSteps}，要微調嗎？</p>
          <div className="grid grid-cols-3 gap-2">
            <button disabled={game.pendingSteps <= 1} onClick={() => dispatch({ type: 'ADJUST', delta: -1 })} className="flex cursor-pointer items-center justify-center rounded-2xl bg-slate-100 py-4 disabled:opacity-30"><Minus className="h-5 w-5" /></button>
            <button onClick={() => dispatch({ type: 'ADJUST', delta: 0 })} className="cursor-pointer rounded-2xl bg-slate-900 py-4 text-xl font-bold text-white">{game.pendingSteps}</button>
            <button onClick={() => dispatch({ type: 'ADJUST', delta: 1 })} className="flex cursor-pointer items-center justify-center rounded-2xl bg-slate-100 py-4"><Plus className="h-5 w-5" /></button>
          </div>
        </div>
      );
    case 'turn_end':
      return (
        <div className="space-y-2">
          <button className={btnPrimary} onClick={() => dispatch({ type: 'END_TURN' })}>
            結束回合 <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      );
    default:
      return <p className="text-center text-xs text-slate-400">請在畫面中央完成操作</p>;
  }
}

const DICE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceShow({ values }: { values: number[] }) {
  return (
    <div className="flex items-center justify-center gap-3 py-2">
      {(values.length ? values : [1]).map((v, i) => {
        const pips = DICE_PIPS[v] ?? DICE_PIPS[1];
        return (
          <motion.div
            key={i}
            initial={{ rotate: -220, scale: 0.5, y: -18 }}
            animate={{ rotate: [null, 12, 0], scale: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.2, 0.85, 0.25, 1] }}
            className="grid h-16 w-16 grid-cols-3 grid-rows-3 gap-1 rounded-2xl border-2 border-slate-900 bg-white p-2.5 shadow-[0_5px_0_#0f172a]"
          >
            {Array.from({ length: 9 }, (_, cell) => (
              <span key={cell} className="flex items-center justify-center">
                {pips.includes(cell) && (
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      v === 1 ? 'h-3.5 w-3.5 bg-rose-500' : 'bg-slate-900'
                    }`}
                  />
                )}
              </span>
            ))}
          </motion.div>
        );
      })}
    </div>
  );
}

function Overlay({ children, onClose, solid }: { children: React.ReactNode; onClose?: () => void; solid?: boolean }) {
  return (
    <motion.div
      className={`fixed inset-0 z-[1000] flex items-center justify-center p-4 ${
        solid ? 'bg-slate-50' : 'bg-slate-900/40 backdrop-blur-[2px]'
      }`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} className="relative">
        {onClose && (
          <button aria-label="關閉" onClick={onClose} className="absolute -right-3 -top-3 z-10 cursor-pointer rounded-full bg-white p-1.5 shadow">
            <X className="h-4 w-4" />
          </button>
        )}
        {children}
      </div>
    </motion.div>
  );
}

function Stat({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-2 py-1">
      <div className="flex items-center gap-1 text-[10px] text-slate-400">{icon}{label}</div>
      <div className="font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function MentalBar({ v, dark }: { v: number; dark: boolean }) {
  return (
    <span className={`h-1.5 w-10 overflow-hidden rounded-full ${dark ? 'bg-slate-700' : 'bg-slate-200'}`}>
      <span className="block h-full rounded-full bg-emerald-400" style={{ width: `${v * 10}%` }} />
    </span>
  );
}

function Toggle({ label, on, onChange, icon }: { label: string; on: boolean; onChange: (v: boolean) => void; icon?: React.ReactNode }) {
  return (
    <button onClick={() => onChange(!on)} className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-slate-50 px-3 py-3 text-sm">
      <span className="flex items-center gap-2">{icon}{label}</span>
      <span className={`h-5 w-9 rounded-full p-0.5 transition ${on ? 'bg-slate-900' : 'bg-slate-300'}`}>
        <span className={`block h-4 w-4 rounded-full bg-white transition ${on ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  );
}

const CONFETTI_COLORS = ['#3b82f6', '#ec4899', '#22c55e', '#f59e0b', '#8b5cf6', '#14b8a6'];
function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 24 }, (_, i) => {
        const left = (i * 41) % 100;
        const dx = ((i % 5) - 2) * 30;
        return (
          <motion.span
            key={i}
            className="absolute top-0 h-2.5 w-2.5 rounded-sm"
            style={{ left: `${left}%`, background: CONFETTI_COLORS[i % CONFETTI_COLORS.length] }}
            initial={{ y: -10, opacity: 1, rotate: 0 }}
            animate={{ y: 520, x: dx, opacity: 0, rotate: 360 }}
            transition={{ duration: 1.4, delay: (i % 6) * 0.05, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}
