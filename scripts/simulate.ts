// 平衡模擬：以隨機策略模擬多局，檢查各路線平均總分與勝率
// 用法（專案根目錄）：npx tsx scripts/simulate.ts 1000
import { createGame, reducer } from '../src/game/engine';
import { HAND_CARDS } from '../src/game/cards';
import { TILES, eligible, optionAllowed } from '../src/game/board';
import { CAREER_CARDS, ELECTIVES, JUPAS_PROGRAMS, careerEligible, jupasEligible, subDegreeEligible } from '../src/game/careers';
import { score } from '../src/game/scoring';
import { Rng } from '../src/game/rng';
import { Action, GameMode, GameState, Route, SubjectKey } from '../src/game/types';

export interface SimResult {
  games: number;
  avgTurns: number;
  avgRounds: number;
  byRoute: Record<string, { players: number; avgTotal: number; avgNet: number; winRate: number; wins: number }>;
  transfers: number;
}

function choose(s: GameState, rng: Rng, prefer: Route): Action {
  const p = s.players[s.current];
  switch (s.phase) {
    case 'setup_electives': {
      const picks = rng.shuffle(ELECTIVES.map((e) => e.id));
      const lifeGoal = p.goalOptions ? rng.pick(p.goalOptions) : p.lifeGoal;
      return { type: 'PICK_ELECTIVES', electives: [picks[0], picks[1]], lifeGoal };
    }
    case 'handoff':
      return { type: 'READY' };
    case 'time_alloc': {
      const stage = TILES[p.tileId]?.stage ?? 1;
      const sub: SubjectKey = rng.pick(['chi', 'eng', 'math', 'e1', 'e2']);
      if (stage <= 2) {
        if (p.mental <= 3) return { type: 'ALLOC_TIME', kind: 'rest' };
        if (prefer === 'uni' || prefer === 'assoc') {
          if (p.money >= 2000 && !s.workedThisTurn && rng.next() < 0.4) {
            return { type: 'ALLOC_TIME', kind: 'tutor', subject: sub };
          }
          return rng.next() < 0.7 ? { type: 'ALLOC_TIME', kind: 'study', subject: sub } : { type: 'ALLOC_TIME', kind: 'parttime' };
        }
        return rng.next() < 0.5 ? { type: 'ALLOC_TIME', kind: 'parttime' } : { type: 'ALLOC_TIME', kind: 'slp' };
      }
      if (stage === 3) {
        return rng.next() < 0.5 ? { type: 'ALLOC_TIME', kind: 'study' } : { type: 'ALLOC_TIME', kind: 'parttime' };
      }
      if (p.mental <= 3) return { type: 'ALLOC_TIME', kind: 'rest' };
      return rng.next() < 0.6 ? { type: 'ALLOC_TIME', kind: 'work_ot' } : { type: 'ALLOC_TIME', kind: 'rest' };
    }
    case 'pre_roll': {
      if (!s.usedCard && p.hand.length && rng.next() < 0.7) {
        const card = rng.pick(p.hand);
        const others = s.players.filter((x) => x.id !== p.id);
        return {
          type: 'PLAY_CARD',
          card,
          targetId: HAND_CARDS[card].needsTarget ? rng.pick(others).id : undefined,
          subject: HAND_CARDS[card].needsSubject ? rng.pick(['chi', 'eng', 'math', 'e1', 'e2'] as const) : undefined,
        };
      }
      return { type: 'ROLL' };
    }
    case 'pick_die':
      return { type: 'PICK_DIE', index: rng.int(0, s.dice.length - 1) };
    case 'adjust':
      return { type: 'ADJUST', delta: rng.pick([-1, 0, 1] as const) };
    case 'choice': {
      const opts = (TILES[p.tileId].options ?? []).filter((o) => optionAllowed(p, o));
      return { type: 'CHOOSE', optionId: rng.pick(opts).id };
    }
    case 'dse_sync': {
      const okProgs = JUPAS_PROGRAMS.filter((pr) => jupasEligible(p, pr)).map((pr) => pr.id);
      if (prefer === 'uni' && okProgs.length > 0) {
        return { type: 'SUBMIT_JUPAS', choices: okProgs.slice(0, 3) };
      }
      return { type: 'SUBMIT_JUPAS', choices: [] };
    }
    case 'dse_choose': {
      const canSub = subDegreeEligible(p);
      if (prefer === 'assoc' && !canSub) {
        return { type: 'PICK_FALLBACK_ROUTE', route: 'vtc', subLabel: 'VTC 職專' };
      }
      if (prefer === 'uni') {
        return canSub
          ? { type: 'PICK_FALLBACK_ROUTE', route: 'assoc', subLabel: '副學位' }
          : { type: 'PICK_FALLBACK_ROUTE', route: 'vtc', subLabel: 'VTC 職專' };
      }
      return { type: 'PICK_FALLBACK_ROUTE', route: prefer };
    }
    case 'career_market': {
      const open = CAREER_CARDS.filter((c) => s.careerMarketPool.includes(c.id) && careerEligible(p, c));
      const pick = open.length ? rng.pick(open) : CAREER_CARDS.find((c) => c.id === 'data_clerk')!;
      return { type: 'PICK_CAREER', careerId: pick.id };
    }
    case 'transfer': {
      const ok = (TILES[p.tileId].transfers ?? []).filter((r) => eligible(p, r) && !r.resit);
      return { type: 'TRANSFER', ruleId: ok.length && rng.next() < 0.5 ? rng.pick(ok).id : null };
    }
    case 'reveal':
      return { type: 'ACK' };
    default:
      return { type: 'END_TURN' };
  }
}

export function simulate(games: number, mode: GameMode = 'standard', seed = 12345): SimResult {
  const rng = new Rng(seed);
  const acc: Record<string, { players: number; total: number; net: number; wins: number }> = {};
  let turns = 0;
  let rounds = 0;
  let transfers = 0;
  const routes: Route[] = ['uni', 'assoc', 'vtc', 'work'];
  for (let g = 0; g < games; g++) {
    const n = rng.int(2, 6);
    const prefs = Array.from({ length: n }, () => rng.pick(routes));
    let s = createGame(prefs.map((_, i) => ({ name: `P${i}`, avatar: 'blue' as const })), mode, rng.int(1, 1e9));
    for (let i = 0; i < 20000 && s.phase !== 'finished'; i++) {
      s = reducer(s, choose(s, rng, prefs[s.current]));
    }
    turns += s.turn;
    rounds += s.round;
    const scored = s.players.map((p) => ({ p, sc: score(p) }));
    const best = Math.max(...scored.map((x) => x.sc.total));
    scored.forEach(({ p, sc }) => {
      const r = p.route ?? 'none';
      acc[r] ??= { players: 0, total: 0, net: 0, wins: 0 };
      acc[r].players++;
      acc[r].total += sc.total;
      acc[r].net += sc.net;
      if (sc.total === best) acc[r].wins++;
      if (p.badges.includes('transfer')) transfers++;
    });
  }
  const byRoute: SimResult['byRoute'] = {};
  Object.entries(acc).forEach(([r, a]) => {
    byRoute[r] = {
      players: a.players,
      avgTotal: Math.round((a.total / a.players) * 10) / 10,
      avgNet: Math.round(a.net / a.players),
      wins: a.wins,
      winRate: Math.round((a.wins / a.players) * 1000) / 10,
    };
  });
  return { games, avgTurns: turns / games, avgRounds: Math.round((rounds / games) * 10) / 10, byRoute, transfers };
}

if (process.argv[1]?.includes('simulate')) {
  const n = Number(process.argv[2] ?? 1000);
  for (const mode of ['standard', 'short'] as GameMode[]) {
    console.log(mode, JSON.stringify(simulate(n, mode), null, 2));
  }
}
