// 《生命之旅 v3》遊戲引擎：時間分配 + DSE 分科 + JUPAS 有限名額競爭 + 20 張職業卡市場 + 公開人生目標

import { EVENT_CARDS, HAND_CARDS, HAND_LIMIT, HAND_POOL } from './cards';
import { LANE_START, ROUTE_INFO, START_TILE, STOP_KINDS, TILES, eligible, optionAllowed, stepFrom } from './board';
import {
  CAREER_CARDS,
  EASY_GOALS,
  ELECTIVE_MAP,
  HARD_GOALS,
  JUPAS_PROGRAMS,
  LIFE_GOALS,
  best5Score,
  careerEligible,
  jupasEligible,
  subDegreeEligible,
} from './careers';
import { BADGES, finalBadges } from './scoring';
import { Rng } from './rng';
import {
  Action,
  AvatarColor,
  BadgeId,
  Delta,
  GameMode,
  GameState,
  Phase,
  Player,
  Reveal,
  SubjectKey,
  SubjectScores,
  Tile,
  TileResult,
} from './types';

export const INITIAL = { money: 2500, study: 3, mental: 6, exp: 2, salary: 1000 };
export const DEBT_REPAY_PER_PAYDAY = 5000;
export const JOB_EXP_BONUS = 250;

const clamp10 = (v: number) => Math.max(0, Math.min(10, v));
const clampGrade = (v: number) => Math.max(1, Math.min(7, v));
const money = (n: number) => `$${Math.abs(n).toLocaleString('en-US')}`;

function syncStudyFromSubjects(p: Player) {
  const sum = p.subjects.chi + p.subjects.eng + p.subjects.math + p.subjects.e1 + p.subjects.e2;
  p.study = clamp10(Math.round((sum - 3) / 2.6));
}

// ───────── 建立新遊戲（設限隨機開局屬性 + 2選1人生目標） ─────────
function rollConstrainedStart(rng: Rng): {
  money: number;
  mental: number;
  exp: number;
  subjects: SubjectScores;
  originLabel: string;
} {
  // 科目總點數固定為 8（5科由基礎 1 分起跳，餘下 3 點隨機分配到不同科目，無人一開始就全科 2 級！）
  const subArr = [1, 1, 1, 1, 1];
  for (let k = 0; k < 3; k++) {
    const candidates = subArr.map((v, idx) => (v < 2 ? idx : -1)).filter((x) => x >= 0);
    const pickIdx = rng.pick(candidates);
    subArr[pickIdx] += 1;
  }
  const subjects: SubjectScores = {
    chi: subArr[0],
    eng: subArr[1],
    math: subArr[2],
    e1: subArr[3],
    e2: subArr[4],
  };

  // 資源預算固定分配（確保總強度相近但各有長短處）
  const profiles = [
    { money: 4000, mental: 5, exp: 2, originLabel: '資源充裕型（存款較多、心態一般）' },
    { money: 1500, mental: 7, exp: 3, originLabel: '樂觀實幹型（精神抗壓高、存款較少）' },
    { money: 2000, mental: 5, exp: 4, originLabel: '社交活躍型（人脈經歷強、靠後天追分）' },
    { money: 3000, mental: 6, exp: 2, originLabel: '穩健均衡型（各項發展平穩）' },
  ];
  const prof = rng.pick(profiles);
  // 輕微隨機微調 ±$500 / ±1 Mental（守住總和平衡）
  const shift = rng.int(0, 1);
  const money = prof.money + (shift === 0 ? 500 : -500);
  const mental = clamp10(prof.mental + (shift === 0 ? -1 : 1));
  return { money, mental, exp: prof.exp, subjects, originLabel: prof.originLabel };
}

export function createGame(
  inputs: { name: string; avatar: AvatarColor }[],
  mode: GameMode,
  seed: number
): GameState {
  const rng = new Rng(seed);
  const stageRounds =
    mode === 'short'
      ? { schoolEnd: 3, tertiaryEnd: 5, careerEnd: 8 }
      : { schoolEnd: 6, tertiaryEnd: 9, careerEnd: 13 };

  const players: Player[] = inputs.map((p, i) => {
    const start = rollConstrainedStart(rng);
    const goalPair: [typeof EASY_GOALS[number], typeof HARD_GOALS[number]] = [
      rng.pick(EASY_GOALS),
      rng.pick(HARD_GOALS),
    ];
    const pl: Player = {
      id: `p${i}`,
      name: p.name.trim() || `玩家 ${i + 1}`,
      avatar: p.avatar,
      tileId: START_TILE,
      money: start.money,
      debt: 0,
      study: 2,
      mental: start.mental,
      exp: start.exp,
      salary: INITIAL.salary,
      lifeGoal: goalPair[0],
      goalOptions: goalPair,
      originLabel: start.originLabel,
      electives: null,
      subjects: start.subjects,
      hand: [],
      badges: [],
      skipTurns: 0,
      finished: false,
      history: [`中三開學（${start.originLabel}）`],
    };
    syncStudyFromSubjects(pl);
    return pl;
  });

  const seats: Record<string, number> = {};
  JUPAS_PROGRAMS.forEach((pr) => {
    seats[pr.id] = pr.seatsForPlayers(players.length);
  });

  return {
    version: 2,
    mode,
    seed,
    rng: rng.state,
    players,
    current: 0,
    phase: 'setup_electives',
    turn: 1,
    round: 1,
    stageRounds,
    apLeft: 3,
    studiedThisTurn: 0,
    tutoredThisTurn: false,
    workedThisTurn: false,
    dice: [],
    rollNonce: 0,
    pendingSteps: 0,
    doubleRoll: false,
    tweak: false,
    usedCard: false,
    jupasSeats: seats,
    jupasQueue: [],
    jupasSubmissions: {},
    takenCareers: [],
    careerMarketPool: [],
    nonce: 0,
    log: [mode === 'short' ? '一節課模式（7 輪）開始！請先揀選中三選修科。' : '標準模式（12 輪）開始！請先揀選中三選修科。'],
  };
}

// ───────── 工具 ─────────
function clone(s: GameState): GameState {
  return {
    ...s,
    players: s.players.map((p) => ({
      ...p,
      subjects: { ...p.subjects },
      dseResults: p.dseResults ? { ...p.dseResults } : undefined,
      electives: p.electives ? [...p.electives] as [typeof p.electives[0], typeof p.electives[1]] : null,
      goalOptions: p.goalOptions ? [...p.goalOptions] as [typeof p.goalOptions[0], typeof p.goalOptions[1]] : undefined,
      hand: [...p.hand],
      badges: [...p.badges],
      history: [...p.history],
    })),
    dice: [...s.dice],
    jupasSeats: { ...s.jupasSeats },
    jupasQueue: [...s.jupasQueue],
    jupasSubmissions: { ...s.jupasSubmissions },
    takenCareers: [...s.takenCareers],
    careerMarketPool: [...s.careerMarketPool],
    log: [...s.log],
  };
}

function cur(s: GameState): Player {
  return s.players[s.current];
}

function log(s: GameState, msg: string) {
  s.log = [msg, ...s.log].slice(0, 50);
}

function applyDelta(p: Player, d: Delta) {
  p.money += d.money ?? 0;
  p.debt = Math.max(0, p.debt + (d.debt ?? 0));
  p.study = clamp10(p.study + (d.study ?? 0));
  p.mental = clamp10(p.mental + (d.mental ?? 0));
  p.exp = clamp10(p.exp + (d.exp ?? 0));
}

function checkMentalCrash(s: GameState, p: Player) {
  if (p.mental <= 0 && !p.forcedRest) {
    p.forcedRest = true;
    s.fx = { type: 'crisis', nonce: ++s.nonce };
    log(s, `😵 ${p.name} 精神歸零！下回合將強制休養（時間分配歸 0，回復 Mental）`);
  }
}

export function describeDelta(d: Delta): string {
  const parts: string[] = [];
  if (d.money) parts.push(`存款 ${d.money > 0 ? '+' : '−'}${money(d.money)}`);
  if (d.debt) parts.push(`學債 ${d.debt > 0 ? '+' : '−'}${money(d.debt)}`);
  if (d.study) parts.push(`Study ${d.study > 0 ? '+' : '−'}${Math.abs(d.study)}`);
  if (d.mental) parts.push(`Mental ${d.mental > 0 ? '+' : '−'}${Math.abs(d.mental)}`);
  if (d.exp) parts.push(`Exp ${d.exp > 0 ? '+' : '−'}${Math.abs(d.exp)}`);
  return parts.join('，') || '沒有變化';
}

function addBadge(s: GameState, p: Player, b: BadgeId): boolean {
  if (p.badges.includes(b)) return false;
  p.badges.push(b);
  log(s, `${p.name} 取得徽章：${BADGES[b].name}`);
  s.fx = { type: 'badge', nonce: ++s.nonce };
  return true;
}

function paySalary(s: GameState, p: Player, lines: string[]) {
  p.money += p.salary;
  let line = `收入 +${money(p.salary)}`;
  if (TILES[p.tileId]?.lane === 'career' && p.debt > 0) {
    const repay = Math.min(p.debt, DEBT_REPAY_PER_PAYDAY);
    p.debt -= repay;
    p.money -= repay;
    line += `（償還學債 ${money(repay)}）`;
  }
  lines.push(line);
  s.fx = { type: 'pay', nonce: ++s.nonce };
}

function setReveal(s: GameState, r: Reveal, after: Phase = 'turn_end') {
  s.reveal = r;
  s.phase = 'reveal';
  s.afterReveal = after;
}

// ───────── 刷新職業市場（每次開放 6 個空缺 + 保留基層兜底職位） ─────────
function refreshCareerMarket(s: GameState) {
  const rng = new Rng(s.rng);
  const available = CAREER_CARDS.filter((c) => !s.takenCareers.includes(c.id));
  const picked = rng.shuffle(available.map((c) => c.id)).slice(0, 7);
  // 確保必有一個無門檻基層崗位以免卡死
  if (!picked.some((id) => ['data_clerk', 'retail_mgr'].includes(id))) {
    const fallback = available.find((c) => c.id === 'data_clerk' || c.id === 'retail_mgr');
    if (fallback) picked.push(fallback.id);
  }
  s.rng = rng.state;
  s.careerMarketPool = picked;
}

// ───────── 同步 DSE 放榜 ─────────
function enterDseSync(s: GameState) {
  const rng = new Rng(s.rng);
  s.players.forEach((p) => {
    const rollMod = () => {
      const r = rng.next();
      if (p.mental >= 7) return r < 0.4 ? 1 : r > 0.95 ? -1 : 0;
      if (p.mental <= 2) return r < 0.25 ? -2 : r < 0.85 ? -1 : 0;
      if (p.mental <= 4) return r < 0.4 ? -1 : r > 0.85 ? 1 : 0;
      return r < 0.25 ? 1 : r > 0.75 ? -1 : 0;
    };
    p.dseResults = {
      chi: clampGrade(p.subjects.chi + rollMod()),
      eng: clampGrade(p.subjects.eng + rollMod()),
      math: clampGrade(p.subjects.math + rollMod()),
      e1: clampGrade(p.subjects.e1 + rollMod()),
      e2: clampGrade(p.subjects.e2 + rollMod()),
    };
    p.tileId = 't19';
  });
  s.rng = rng.state;
  s.jupasQueue = s.players.map((_, i) => i);
  s.jupasSubmissions = {};
  s.current = 0;
  s.phase = 'dse_sync';
  log(s, '📢 全體進入【DSE 放榜站】！同時填報限量 JUPAS 課程志願！');
}

function resolveAllJupas(s: GameState) {
  const announcements: string[] = [];
  const unmatched: number[] = [];

  // 逐輪志願（A1 -> A2 -> A3）按 Best 5 由高到低分配限量學額（無安慰獎！）
  const matched = new Set<string>();
  for (let band = 0; band < 3; band++) {
    const candidatesByProg: Record<string, number[]> = {};
    s.players.forEach((p, idx) => {
      if (matched.has(p.id)) return;
      const choices = s.jupasSubmissions[p.id] ?? [];
      const progId = choices[band];
      if (!progId) return;
      (candidatesByProg[progId] ??= []).push(idx);
    });

    Object.entries(candidatesByProg).forEach(([progId, idxs]) => {
      const prog = JUPAS_PROGRAMS.find((x) => x.id === progId);
      if (!prog) return;
      idxs.sort((ia, ib) => {
        const a = s.players[ia];
        const b = s.players[ib];
        const diff = best5Score(b) - best5Score(a);
        if (diff !== 0) return diff;
        const refDiff = (b.hasRefLetter ? 1 : 0) - (a.hasRefLetter ? 1 : 0);
        if (refDiff !== 0) return refDiff;
        return b.exp - a.exp;
      });

      for (const idx of idxs) {
        const p = s.players[idx];
        if ((s.jupasSeats[progId] ?? 0) <= 0) {
          announcements.push(`❌ ${p.name} 競逐【${prog.name}】因名額已滿落選`);
          continue;
        }
        if (!jupasEligible(p, prog)) {
          announcements.push(`❌ ${p.name} 未達【${prog.name}】科系門檻落選`);
          continue;
        }
        s.jupasSeats[progId] -= 1;
        matched.add(p.id);
        p.jupasProgram = prog.name;
        p.route = 'uni';
        p.salary = ROUTE_INFO.uni.studySalary;
        p.debt += prog.debt;
        p.study = clamp10(p.study + prog.bonusStudy);
        p.tileId = LANE_START.uni;
        p.history.push(`JUPAS 錄取：${prog.name}（Best 5 = ${best5Score(p)}）`);
        if (best5Score(p) >= 20) addBadge(s, p, 'dse_star');
        announcements.push(`🎓 ${p.name} 搶贏【${prog.name}】名額！（Best 5：${best5Score(p)}）`);
      }
    });
  }

  s.players.forEach((p, idx) => {
    if (!matched.has(p.id)) {
      unmatched.push(idx);
      announcements.push(`➡️ ${p.name} 未獲 JUPAS 錄取，需選擇副學位 / VTC / DAE / 就業`);
    }
  });

  s.dseResultsAnnounced = announcements;
  announcements.forEach((a) => log(s, a));

  if (unmatched.length === 0) {
    s.dseSyncDone = true;
    s.current = 0;
    s.phase = 'handoff';
    s.apLeft = 3;
  } else {
    s.jupasQueue = unmatched;
    s.current = unmatched[0];
    s.phase = 'dse_choose';
  }
}

// ───────── 移動（不再被 choice 格中途攔截） ─────────
function move(s: GameState, steps: number, fromRoll: boolean) {
  const p = cur(s);
  const path: string[] = [p.tileId];
  const lines: string[] = [];
  let pos = p.tileId;

  for (let i = 0; i < steps; i++) {
    const next = stepFrom(pos, p.route, s.mode);
    if (!next) break;
    // 在階段一/二（未放榜前）不可提前踏出 DSE 站
    if (!s.dseSyncDone && TILES[pos].id === 't19') break;
    pos = next;
    path.push(pos);
    const t = TILES[pos];
    const last = i === steps - 1;
    if (t.kind === 'pay' && !last) {
      p.tileId = pos;
      paySalary(s, p, lines);
      lines[lines.length - 1] = `經過【${t.title}】：${lines[lines.length - 1]}`;
    }
    if (STOP_KINDS.includes(t.kind)) break;
  }

  p.tileId = pos;
  s.anim = { playerId: p.id, path, nonce: ++s.nonce, fromRoll };
  const tile = TILES[pos];
  log(s, `${p.name} 前進 ${path.length - 1} 步，到達【${tile.title}】`);
  lines.forEach((l) => log(s, `${p.name} ${l}`));
  resolveTile(s, tile, lines);
}

function resolveTile(s: GameState, tile: Tile, carried: string[]) {
  const p = cur(s);
  const lines = [...carried];
  switch (tile.kind) {
    case 'start':
    case 'rest':
      s.phase = 'turn_end';
      return;
    case 'pay': {
      paySalary(s, p, lines);
      log(s, `${p.name} ${lines[lines.length - 1]}`);
      s.phase = 'turn_end';
      return;
    }
    case 'event': {
      const rng = new Rng(s.rng);
      const card = rng.pick(EVENT_CARDS);
      s.rng = rng.state;
      applyDelta(p, card.delta);
      checkMentalCrash(s, p);
      if (card.skipTurn) p.skipTurns += 1;
      lines.push(describeDelta(card.delta));
      if (card.skipTurn) lines.push('下回合停一次');
      if ((card.delta.money ?? 0) < 0) s.fx = { type: 'crisis', nonce: ++s.nonce };
      log(s, `${p.name} 抽到事件卡【${card.title}】：${lines[lines.length - 1]}`);
      setReveal(s, { kind: 'event', title: card.title, body: card.body, lines });
      return;
    }
    case 'card': {
      if (p.hand.length >= HAND_LIMIT) {
        lines.push('手牌已滿 3 張，今次未能抽卡');
        setReveal(s, { kind: 'hand', title: '手牌已滿', body: '先打出策略手牌，下次才可再抽。', lines });
        return;
      }
      const rng = new Rng(s.rng);
      const id = rng.pick(HAND_POOL);
      s.rng = rng.state;
      p.hand.push(id);
      const def = HAND_CARDS[id];
      log(s, `${p.name} 得到工具卡【${def.name}】`);
      lines.push(def.body);
      setReveal(s, { kind: 'hand', title: `得到工具卡：${def.name}`, body: def.short, lines });
      return;
    }
    case 'crisis':
    case 'milestone': {
      let r: TileResult = tile.resolve ? tile.resolve(p) : { delta: {}, lines: [] };
      // AI 自動化衝擊亦考慮職業 AI 風險
      if (tile.id === 'c06' && p.careerId) {
        const car = CAREER_CARDS.find((c) => c.id === p.careerId);
        if (car?.aiRisk === 'low') {
          r = { delta: { money: 3000 }, lines: [`【${car.title}】抗 AI 能力強：存款 +$3,000`, '取得徽章：抗 AI 先鋒'], badge: 'ai_pioneer' };
        }
      }
      if (tile.kind === 'crisis' && ((r.delta.money ?? 0) < 0 || (r.delta.mental ?? 0) < 0)) {
        s.fx = { type: 'crisis', nonce: ++s.nonce };
      }
      applyDelta(p, r.delta);
      checkMentalCrash(s, p);
      if (r.salaryBonus) p.salary += r.salaryBonus;
      if (r.badge) {
        addBadge(s, p, r.badge);
        p.history.push(BADGES[r.badge].name);
      }
      r.lines.forEach((l) => log(s, `${p.name}【${tile.title}】${l}`));
      setReveal(s, { kind: tile.kind, title: tile.title, body: tile.desc, lines: [...lines, ...r.lines] });
      return;
    }
    case 'choice':
      s.phase = 'choice';
      return;
    case 'dse':
      s.phase = 'turn_end';
      return;
    case 'transfer':
      s.phase = 'transfer';
      return;
    case 'job': {
      if (p.careerId) {
        s.phase = 'turn_end';
        return;
      }
      if (s.careerMarketPool.length === 0) refreshCareerMarket(s);
      s.phase = 'career_market';
      return;
    }
    case 'finish': {
      p.finished = true;
      p.finishOrder = s.players.filter((x) => x.finished).length;
      if (p.finishOrder === 1) {
        p.money += 6000;
        s.firstFinishRound = s.round;
        s.fx = { type: 'pay', nonce: ++s.nonce };
        p.history.push('第 1 名到達終點（+$6,000）');
        log(s, `🏆 ${p.name} 第 1 位衝線！獲搶先獎金 +$6,000，其餘玩家還有最多 2 輪衝向終點！`);
        lines.push('🏃 搶先衝線獎金 +$6,000！', '其餘玩家最多還有 2 輪時間衝向終點！');
      } else {
        p.history.push(`第 ${p.finishOrder} 名到達終點`);
        log(s, `🏁 ${p.name} 第 ${p.finishOrder} 位到達終點！`);
        lines.push(`你是第 ${p.finishOrder} 位到達終點的玩家`, '等待其餘玩家完成！');
      }
      setReveal(s, { kind: 'finish', title: '到達終點', body: tile.desc, lines });
      return;
    }
  }
}

// ───────── 換人與輪數階段切換 ─────────
function nextTurn(s: GameState) {
  if (s.players.every((p) => p.finished)) {
    finishGame(s);
    return;
  }

  let idx = s.current;
  let wrappedRound = false;

  for (let guard = 0; guard < 200; guard++) {
    idx = (idx + 1) % s.players.length;
    if (idx === 0) {
      s.round += 1;
      wrappedRound = true;
    }

    // 檢查階段切換：中學結束 -> 同步 DSE 放榜
    if (wrappedRound && s.round > s.stageRounds.schoolEnd && !s.dseSyncDone) {
      enterDseSync(s);
      return;
    }

    // 檢查階段切換：大專結束 -> 頒發畢業徽章並強制進入職場入口搶職業卡
    if (wrappedRound && s.round > s.stageRounds.tertiaryEnd) {
      s.players.forEach((pl) => {
        if (TILES[pl.tileId]?.lane !== 'career' && !pl.finished) {
          if (pl.route === 'uni') addBadge(s, pl, 'degree');
          if (pl.route === 'assoc') addBadge(s, pl, 'diploma');
          if (pl.route === 'vtc') addBadge(s, pl, 'pro_cert');
          pl.tileId = 'c01';
        }
      });
    }

    // 方案 A：第一位衝線後，其餘玩家最多再行 2 輪即進入總結算（不再強行截斷）
    if (wrappedRound && s.firstFinishRound !== undefined && s.round > s.firstFinishRound + 2) {
      finishGame(s);
      return;
    }

    const candidate = s.players[idx];
    if (candidate.finished) continue;
    if (candidate.skipTurns > 0) {
      candidate.skipTurns -= 1;
      log(s, `${candidate.name} 本回合休息一次`);
      continue;
    }
    break;
  }

  // 回合結束前檢查負債壓力
  const prevPlayer = cur(s);
  if (prevPlayer.money < 0) {
    applyDelta(prevPlayer, { mental: -1 });
    log(s, `💸 ${prevPlayer.name} 存款負債，經濟壓力令 Mental −1`);
  }
  checkMentalCrash(s, prevPlayer);

  s.current = idx;
  s.turn += 1;
  s.phase = 'handoff';
  s.apLeft = 3;
  s.studiedThisTurn = 0;
  s.tutoredThisTurn = false;
  s.workedThisTurn = false;
  s.lastAllocResult = undefined;
  s.dice = [];
  s.pendingSteps = 0;
  s.doubleRoll = false;
  s.tweak = false;
  s.usedCard = false;
  s.reveal = undefined;
  s.afterReveal = undefined;
}

function finishGame(s: GameState) {
  s.players.forEach((p) => {
    p.finished = true;
    finalBadges(p).forEach((b) => addBadge(s, p, b));
  });
  s.phase = 'finished';
  s.reveal = undefined;
  log(s, '🏆 全部階段完成，進入終局結算與生涯圖鑑！');
}

// ───────── Reducer ─────────
export function reducer(state: GameState, action: Action): GameState {
  const s = clone(state);
  const p = cur(s);

  switch (action.type) {
    case 'PICK_ELECTIVES': {
      if (s.phase !== 'setup_electives') return state;
      const [e1, e2] = action.electives;
      if (e1 === e2) return state;
      if (action.lifeGoal && (!p.goalOptions || p.goalOptions.includes(action.lifeGoal))) {
        p.lifeGoal = action.lifeGoal;
      }
      p.electives = [e1, e2];
      p.history.push(`人生目標：${LIFE_GOALS[p.lifeGoal].title}｜中三選科：${ELECTIVE_MAP[e1].short} + ${ELECTIVE_MAP[e2].short}`);
      log(s, `${p.name} 選定目標【${LIFE_GOALS[p.lifeGoal].title}】及選修科 ${ELECTIVE_MAP[e1].short}、${ELECTIVE_MAP[e2].short}`);
      if (s.current < s.players.length - 1) {
        s.current += 1;
      } else {
        s.current = 0;
        s.phase = 'handoff';
        s.apLeft = 3;
      }
      return s;
    }

    case 'READY': {
      if (s.phase !== 'handoff') return state;
      if (TILES[p.tileId]?.id === 'c01' && !p.careerId) {
        if (s.careerMarketPool.length === 0) refreshCareerMarket(s);
        s.phase = 'career_market';
        return s;
      }
      if (p.forcedRest) {
        p.forcedRest = false;
        const heal = p.mental === 0 ? 2 : 1;
        applyDelta(p, { mental: heal });
        s.apLeft = 0;
        log(s, `😴 ${p.name} 強制休養回合：時間分配歸 0，回復 Mental +${heal}`);
        setReveal(
          s,
          {
            kind: 'crisis',
            title: '強制休養回合',
            body: '因精神健康歸零，今個回合強制休息！時間分配點數歸 0。',
            lines: [`Mental +${heal}（現時 ${p.mental}/10）`, '休息過後可直接擲骰前進'],
          },
          'pre_roll'
        );
        return s;
      }
      s.phase = 'time_alloc';
      s.apLeft = 3;
      s.lastAllocResult = undefined;
      return s;
    }

    case 'ALLOC_TIME': {
      if (s.phase !== 'time_alloc' || s.apLeft <= 0) return state;
      const stage = TILES[p.tileId]?.stage ?? 1;
      const rng = new Rng(s.rng);
      let msg = '';

      switch (action.kind) {
        case 'study': {
          const costMental = s.studiedThisTurn > 0 ? 2 : 1;
          const fatigued = p.mental <= 3 || s.studiedThisTurn >= 2;
          const roll = rng.next();

          if (stage <= 2 && action.subject) {
            let gain = 1;
            if (fatigued) {
              gain = roll < 0.45 ? 1 : 0;
            } else {
              gain = roll < 0.2 ? 2 : roll < 0.75 ? 1 : 0;
            }
            p.subjects[action.subject] = clampGrade(p.subjects[action.subject] + gain);
            syncStudyFromSubjects(p);
            applyDelta(p, { mental: -costMental });
            if (gain === 2) msg = `✨ 靈光一閃！${action.subject.toUpperCase()} +2（Mental −${costMental}）`;
            else if (gain === 1) msg = `📖 專心温習：${action.subject.toUpperCase()} +1（Mental −${costMental}）`;
            else msg = fatigued ? `😵 太攰溫唔入腦！${action.subject.toUpperCase()} +0（Mental −${costMental}）` : `📱 唔小心分心！${action.subject.toUpperCase()} +0（Mental −${costMental}）`;
          } else {
            const gain = p.mental <= 2 && roll < 0.45 ? 0 : roll < 0.2 ? 2 : 1;
            applyDelta(p, { study: gain, mental: -costMental });
            msg = gain === 0 ? `😵 太疲勞效率全失（Study +0，Mental −${costMental}）` : `📚 專心進修（Study +${gain}，Mental −${costMental}）`;
          }
          s.studiedThisTurn += 1;
          break;
        }
        case 'tutor': {
          if (stage > 2 || !action.subject || s.workedThisTurn || p.money < 2000) return state;
          p.money -= 2000;
          const roll = rng.next();
          const fatigued = p.mental <= 3;
          let gain = 1;
          if (fatigued) {
            gain = roll < 0.1 ? 2 : roll < 0.65 ? 1 : 0;
          } else {
            gain = roll < 0.25 ? 2 : roll < 0.9 ? 1 : 0;
          }
          p.subjects[action.subject] = clampGrade(p.subjects[action.subject] + gain);
          syncStudyFromSubjects(p);
          s.tutoredThisTurn = true;
          if (gain === 2) msg = `🌟 名師貼中大熱！${action.subject.toUpperCase()} +2（−$2,000）`;
          else if (gain === 1) msg = `🎓 補習學到技巧：${action.subject.toUpperCase()} +1（−$2,000）`;
          else msg = `😵 節奏太快消化唔切：${action.subject.toUpperCase()} +0（−$2,000）`;
          break;
        }
        case 'parttime': {
          if (stage <= 2 && s.tutoredThisTurn) return state;
          const base = stage <= 2 ? 1200 : 2200;
          const roll = rng.next();
          const bonus = roll < 0.25 ? 800 : roll > 0.85 ? -400 : 0;
          const earn = base + bonus;
          applyDelta(p, { money: earn, mental: -1, exp: stage >= 3 ? 1 : 0 });
          s.workedThisTurn = true;
          msg =
            bonus > 0
              ? `💰 遇到好老闆加鐘！賺取 +${money(earn)}（Mental −1）`
              : bonus < 0
              ? `😅 淡季少更！實賺 +${money(earn)}（Mental −1）`
              : `💵 兼職／實習賺取 +${money(earn)}（Mental −1）`;
          break;
        }
        case 'slp': {
          const roll = rng.next();
          const bonusMental = roll < 0.3 ? 1 : 0;
          applyDelta(p, { exp: 1, mental: bonusMental });
          if (stage <= 2 && p.exp >= 4) addBadge(s, p, 'volunteer');
          msg = bonusMental ? '🌟 表現獲師長讚賞！Exp +1，Mental +1' : '🤝 參與義工／學會（Exp +1）';
          break;
        }
        case 'work_ot': {
          const roll = rng.next();
          const earn = roll < 0.25 ? 4200 : 3000;
          applyDelta(p, { money: earn, exp: 1, mental: -2 });
          msg = earn > 3000 ? `🔥 OT 表現獲賞花紅！+${money(earn)}，Exp +1，Mental −2` : `🔥 加班拼搏：+${money(earn)}，Exp +1，Mental −2`;
          break;
        }
        case 'cef': {
          if (p.money < 2000) return state;
          const fail = p.mental <= 2 && rng.next() < 0.4;
          applyDelta(p, { money: -2000, study: fail ? 0 : 1, exp: 1 });
          msg = fail ? '😵 太攰上夜校走神（−$2,000，Exp +1，Study +0）' : '🎓 CEF 在職進修（−$2,000，Study +1，Exp +1）';
          break;
        }
        case 'network': {
          if (p.money < 500) return state;
          const lucky = rng.next() < 0.25;
          applyDelta(p, { money: -500, exp: lucky ? 2 : 1 });
          msg = lucky ? '✨ 認識到大老細！Exp +2（−$500）' : '🤝 出席行業交流（Exp +1，−$500）';
          break;
        }
        case 'rest': {
          applyDelta(p, { mental: 2 });
          msg = '☕ 好好休息充電（Mental +2）';
          break;
        }
      }

      s.rng = rng.state;
      s.lastAllocResult = msg;
      log(s, `${p.name} ${msg}`);
      checkMentalCrash(s, p);

      s.apLeft -= 1;
      // 若精神崩潰觸發強制休養，立即終止今輪剩餘時間分配
      if (p.forcedRest || s.apLeft <= 0) {
        s.apLeft = 0;
        s.phase = 'pre_roll';
      }
      return s;
    }

    case 'FINISH_ALLOC': {
      if (s.phase !== 'time_alloc') return state;
      s.phase = 'pre_roll';
      return s;
    }

    case 'PLAY_CARD': {
      if (s.phase !== 'pre_roll' || s.usedCard) return state;
      const idx = p.hand.indexOf(action.card);
      const def = HAND_CARDS[action.card];
      if (idx < 0) return state;
      const target = action.targetId ? s.players.find((x) => x.id === action.targetId && x.id !== p.id) : undefined;
      if (def.needsTarget && !target) return state;
      if (def.needsSubject && !action.subject) return state;

      p.hand.splice(idx, 1);
      s.usedCard = true;
      switch (action.card) {
        case 'tutor_note': {
          const sub: SubjectKey = action.subject!;
          p.subjects[sub] = clampGrade(p.subjects[sub] + 2);
          syncStudyFromSubjects(p);
          log(s, `${p.name} 打出【補習天王筆記】：${sub.toUpperCase()} 成績 +2！`);
          break;
        }
        case 'ref_letter':
          p.hasRefLetter = true;
          applyDelta(p, { exp: 1 });
          log(s, `${p.name} 打出【校長推薦信】：獲得 JUPAS 同分優先權，Exp +1`);
          break;
        case 'headhunt':
          p.hasHeadhunt = true;
          log(s, `${p.name} 打出【獵頭人脈卡】：應徵職業時 Exp 門檻 −1`);
          break;
        case 'snatch': {
          if (target!.hand.length > 0 && p.hand.length < HAND_LIMIT) {
            const stolen = target!.hand.pop()!;
            p.hand.push(stolen);
            log(s, `${p.name} 對 ${target!.name} 打出【截胡卡】，搶走了一張【${HAND_CARDS[stolen].name}】！`);
          } else {
            const take = Math.min(2000, Math.max(0, target!.money));
            target!.money -= take;
            p.money += take;
            log(s, `${p.name} 對 ${target!.name} 打出【截胡卡】，搶走了 ${money(take)}！`);
          }
          break;
        }
        case 'scholarship': {
          const highSub = Object.values(p.subjects).some((v) => v >= 5);
          if (p.study >= 5 || highSub) {
            p.money += 6000;
            s.fx = { type: 'pay', nonce: ++s.nonce };
            log(s, `${p.name} 憑成績申請【獎學金】成功，獲得 +$6,000！`);
          } else {
            log(s, `${p.name} 嘗試申請【獎學金】，可惜成績未達標（需 Study ≥ 5 或有 5 級科）`);
          }
          break;
        }
        case 'coop_biz':
          applyDelta(p, { exp: 1, money: 2000 });
          applyDelta(target!, { exp: 1, money: 2000 });
          log(s, `${p.name} 與 ${target!.name} 夾份合作，雙方各得 Exp +1、+$2,000`);
          break;
        case 'double':
          s.doubleRoll = true;
          log(s, `${p.name} 打出【時間倍增卡】：今次可擲兩粒骰揀一粒`);
          break;
        case 'tweak':
          s.tweak = true;
          log(s, `${p.name} 打出【微調卡】：擲骰後可微調 ±1 步`);
          break;
      }
      return s;
    }

    case 'ROLL': {
      if (s.phase !== 'pre_roll') return state;
      const rng = new Rng(s.rng);
      const dice = s.doubleRoll ? [rng.die(), rng.die()] : [rng.die()];
      s.rng = rng.state;
      s.dice = dice;
      s.rollNonce = ++s.nonce;
      if (dice.length > 1) {
        s.phase = 'pick_die';
        return s;
      }
      if (s.tweak) {
        s.pendingSteps = dice[0];
        s.phase = 'adjust';
        return s;
      }
      move(s, dice[0], true);
      return s;
    }

    case 'PICK_DIE': {
      if (s.phase !== 'pick_die') return state;
      const v = s.dice[action.index];
      if (!v) return state;
      if (s.tweak) {
        s.pendingSteps = v;
        s.phase = 'adjust';
        return s;
      }
      move(s, v, true);
      return s;
    }

    case 'ADJUST': {
      if (s.phase !== 'adjust') return state;
      move(s, Math.max(1, s.pendingSteps + action.delta), false);
      return s;
    }

    case 'CHOOSE': {
      if (s.phase !== 'choice') return state;
      const tile = TILES[p.tileId];
      const opt = tile.options?.find((o) => o.id === action.optionId);
      if (!opt || !optionAllowed(p, opt)) return state;
      applyDelta(p, opt.delta);
      p.history.push(`${tile.title}：${opt.label}`);
      log(s, `${p.name} 在【${tile.title}】選擇「${opt.label}」：${describeDelta(opt.delta)}`);
      s.phase = 'turn_end';
      return s;
    }

    case 'SUBMIT_JUPAS': {
      if (s.phase !== 'dse_sync') return state;
      s.jupasSubmissions[p.id] = action.choices.slice(0, 3);
      if (s.current < s.players.length - 1) {
        s.current += 1;
      } else {
        resolveAllJupas(s);
      }
      return s;
    }

    case 'PICK_FALLBACK_ROUTE': {
      if (s.phase !== 'dse_choose') return state;
      const route = action.route;
      if (route === 'uni') return state; // 未獲 JUPAS 不可直接揀大學
      if (route === 'assoc' && action.subLabel?.includes('副學') && !subDegreeEligible(p)) {
        return state; // 未達 5 科 2 級 (222A2) 不可直入副學位
      }
      const info = ROUTE_INFO[route];
      applyDelta(p, info.entry);
      p.route = route;
      p.salary = info.studySalary;
      p.tileId = LANE_START[route];
      const label = action.subLabel ? `${info.name}（${action.subLabel}）` : info.name;
      p.history.push(`DSE 放榜 → ${label}`);
      log(s, `${p.name} 選擇了 ${label}：${info.entryText}`);

      const posInQ = s.jupasQueue.indexOf(s.current);
      if (posInQ >= 0 && posInQ < s.jupasQueue.length - 1) {
        s.current = s.jupasQueue[posInQ + 1];
      } else {
        s.dseSyncDone = true;
        s.jupasQueue = [];
        s.current = 0;
        s.phase = 'handoff';
        s.apLeft = 3;
      }
      return s;
    }

    case 'PICK_CAREER': {
      if (s.phase !== 'career_market') return state;
      const car = CAREER_CARDS.find((c) => c.id === action.careerId);
      if (!car || s.takenCareers.includes(car.id) || !careerEligible(p, car)) return state;
      s.takenCareers.push(car.id);
      s.careerMarketPool = s.careerMarketPool.filter((id) => id !== car.id);
      p.careerId = car.id;
      p.jobTitle = car.title;
      p.salary = car.salary + p.exp * JOB_EXP_BONUS;
      applyDelta(p, { mental: -car.mentalCost });
      p.history.push(`入職：${car.title}（底薪 ${money(car.salary)}）`);
      log(s, `💼 ${p.name} 搶得【${car.title}】職缺！每次發薪 ${money(p.salary)}`);
      refreshCareerMarket(s); // 補上新職缺給下一位玩家
      s.phase = 'turn_end';
      return s;
    }

    case 'TRANSFER': {
      if (s.phase !== 'transfer') return state;
      const tile = TILES[p.tileId];
      if (action.ruleId === null) {
        log(s, `${p.name} 決定留在原本的路線`);
        s.phase = 'turn_end';
        return s;
      }
      const rule = tile.transfers?.find((r) => r.id === action.ruleId);
      if (!rule || !eligible(p, rule)) return state;
      applyDelta(p, rule.delta);
      p.skipTurns += rule.skipTurns;
      const from = p.tileId;
      p.tileId = rule.to;
      s.anim = { playerId: p.id, path: [from, rule.to], nonce: ++s.nonce, fromRoll: false };
      p.history.push(rule.label);
      log(s, `${p.name} ${rule.label}：${rule.detail}`);
      p.route = rule.toRoute;
      p.salary = ROUTE_INFO[rule.toRoute].studySalary;
      addBadge(s, p, 'transfer');
      s.phase = 'turn_end';
      return s;
    }

    case 'ACK': {
      if (s.phase !== 'reveal') return state;
      s.phase = s.afterReveal ?? 'turn_end';
      s.reveal = undefined;
      return s;
    }

    case 'END_TURN': {
      if (s.phase !== 'turn_end') return state;
      nextTurn(s);
      return s;
    }
  }
  return state;
}

export function currentTile(s: GameState): Tile {
  return TILES[cur(s).tileId];
}

export function currentPlayer(s: GameState): Player {
  return cur(s);
}
