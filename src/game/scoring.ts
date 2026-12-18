import { BadgeId, Player } from './types';
import { CAREER_CARDS, LIFE_GOALS } from './careers';

// 終局計分：四項各 0–25 分（滿分基準 100 分）+ 徽章每個 3 分 + 人生目標（簡單 +10 / 困難 +20 分）
export const WEALTH_DIVISOR = 5000; // 淨資產每 $5,000 = 1 分
export const BADGE_POINTS = 3;

export const BADGES: Record<BadgeId, { name: string; desc: string }> = {
  dse_star: { name: 'DSE 佳績', desc: 'DSE 放榜奪得高分入讀熱門學位' },
  volunteer: { name: '社區服務', desc: '中學時期積極參與義工及 SLP' },
  degree: { name: '學位畢業', desc: '完成大學學位課程' },
  diploma: { name: '副學位畢業', desc: '完成副學位課程' },
  pro_cert: { name: '專業資格', desc: '在 VTC 實習工場取得專業資格' },
  craft: { name: '一技之長', desc: '跟師傅學得一門手藝' },
  transfer: { name: '轉軌成功', desc: '中途成功轉換升學路線' },
  ai_pioneer: { name: '抗 AI 先鋒', desc: '成功應對 AI 自動化衝擊' },
  promotion: { name: '升職', desc: '通過職場升職評核' },
  debt_free: { name: '無債人生', desc: '終局時沒有任何學債' },
  balance: { name: '身心平衡', desc: '終局時 Mental 達 8 或以上' },
};

export interface ScoreBreakdown {
  wealth: number;
  study: number;
  mental: number;
  exp: number;
  badges: number;
  goalBonus: number;
  goalAchieved: boolean;
  total: number;
  net: number;
}

export function netWorth(p: Player): number {
  return p.money - p.debt;
}

export function finalBadges(p: Player): BadgeId[] {
  const extra: BadgeId[] = [];
  if (p.debt <= 0 && !p.badges.includes('debt_free')) extra.push('debt_free');
  if (p.mental >= 8 && !p.badges.includes('balance')) extra.push('balance');
  return extra;
}

export function isGoalAchieved(p: Player): boolean {
  const net = netWorth(p);
  const career = p.careerId ? CAREER_CARDS.find((c) => c.id === p.careerId) : undefined;
  switch (p.lifeGoal) {
    case 'balance_easy':
      return p.mental >= 6 && net >= 15000;
    case 'social_easy':
      return p.badges.includes('volunteer') || Boolean(career?.socialTag);
    case 'steady_wealth':
      return net >= 28000;
    case 'wealth':
      return net >= 50000;
    case 'pro':
      return p.badges.length >= 3 && Boolean(career?.proTag) && p.study >= 6;
    case 'dream':
      return p.exp >= 7 && Boolean(career?.dreamTag);
    case 'allround':
      return p.study >= 6 && p.mental >= 6 && p.exp >= 6;
  }
}

export function score(p: Player): ScoreBreakdown {
  const net = netWorth(p);
  const wealth = Math.round(Math.max(0, Math.min(25, net / WEALTH_DIVISOR)) * 10) / 10;
  const study = p.study * 2.5;
  const mental = p.mental * 2.5;
  const exp = p.exp * 2.5;
  const badges = p.badges.length * BADGE_POINTS;
  const goalAchieved = isGoalAchieved(p);
  const goalBonus = goalAchieved ? LIFE_GOALS[p.lifeGoal].bonusPoints : 0;
  const total = Math.round((wealth + study + mental + exp + badges + goalBonus) * 10) / 10;
  return { wealth, study, mental, exp, badges, goalBonus, goalAchieved, total, net };
}
