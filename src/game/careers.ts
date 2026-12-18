import { ElectiveId, LifeGoalId, Player, Route } from './types';

// ───────── 中三選修科（8 科真實 HKDSE 選修） ─────────
export interface ElectiveDef {
  id: ElectiveId;
  name: string;
  short: string;
  tag: string;
}

export const ELECTIVES: ElectiveDef[] = [
  { id: 'phy', name: '物理 Physics', short: '物理', tag: '工程／航空／IT' },
  { id: 'chem', name: '化學 Chemistry', short: '化學', tag: '醫護／化驗／環境' },
  { id: 'bio', name: '生物 Biology', short: '生物', tag: '醫護／生物科技' },
  { id: 'bafs', name: '企會財 BAFS', short: 'BAFS', tag: '會計／金融／管理' },
  { id: 'econ', name: '經濟 Economics', short: '經濟', tag: '商業／政策／創業' },
  { id: 'ict', name: '資訊科技 ICT', short: 'ICT', tag: 'AI／軟件／網安' },
  { id: 'va', name: '視藝／設計 VA', short: '設計', tag: '傳媒／多媒體／創意' },
  { id: 'apl', name: '應用學習 ApL', short: 'ApL', tag: '護理／電競／廚藝實務' },
];

export const ELECTIVE_MAP: Record<ElectiveId, ElectiveDef> = Object.fromEntries(
  ELECTIVES.map((e) => [e.id, e])
) as Record<ElectiveId, ElectiveDef>;

export function gradeLabel(n: number): string {
  if (n >= 7) return '5**';
  if (n === 6) return '5*';
  return String(Math.max(1, n));
}

// ───────── 人生目標卡（分為「簡單 +10 分」與「困難 +20 分」，開局 2 選 1） ─────────
export interface LifeGoalDef {
  id: LifeGoalId;
  title: string;
  difficulty: 'easy' | 'hard';
  badge: string;
  ruleText: string;
  bonusPoints: number;
}

export const LIFE_GOALS: Record<LifeGoalId, LifeGoalDef> = {
  balance_easy: {
    id: 'balance_easy',
    title: '安穩生活',
    difficulty: 'easy',
    badge: '🌿',
    ruleText: '終局 Mental ≥ 6 且淨資產 ≥ $15,000（簡單 +10 分）',
    bonusPoints: 10,
  },
  social_easy: {
    id: 'social_easy',
    title: '熱心助人',
    difficulty: 'easy',
    badge: '❤️',
    ruleText: '取得「社區服務」徽章或從事醫護／教育／社工／紀律部隊（簡單 +10 分）',
    bonusPoints: 10,
  },
  steady_wealth: {
    id: 'steady_wealth',
    title: '小康儲蓄',
    difficulty: 'easy',
    badge: '💵',
    ruleText: '終局淨資產達 $28,000 或以上（簡單 +10 分）',
    bonusPoints: 10,
  },
  wealth: {
    id: 'wealth',
    title: '財富自由',
    difficulty: 'hard',
    badge: '💰',
    ruleText: '終局淨資產達 $50,000 或以上（困難 +20 分）',
    bonusPoints: 20,
  },
  pro: {
    id: 'pro',
    title: '頂尖專業',
    difficulty: 'hard',
    badge: '🏅',
    ruleText: '持有 3 個或以上徽章、從事專業／技術職位且 Study ≥ 6（困難 +20 分）',
    bonusPoints: 20,
  },
  dream: {
    id: 'dream',
    title: '破局領袖',
    difficulty: 'hard',
    badge: '🚀',
    ruleText: '終局 Exp ≥ 7 且從事創意／創業職位（困難 +20 分）',
    bonusPoints: 20,
  },
  allround: {
    id: 'allround',
    title: '全面贏家',
    difficulty: 'hard',
    badge: '👑',
    ruleText: '終局 Study ≥ 6、Mental ≥ 6、Exp ≥ 6 三項同時達標（困難 +20 分）',
    bonusPoints: 20,
  },
};

export const EASY_GOALS: LifeGoalId[] = ['balance_easy', 'social_easy', 'steady_wealth'];
export const HARD_GOALS: LifeGoalId[] = ['wealth', 'pro', 'dream', 'allround'];

// ───────── JUPAS 熱門課程（名額有限，不設安慰獎） ─────────
export interface JupasProgram {
  id: string;
  name: string;
  minChi: number;
  minEng: number;
  minMath: number;
  minBest5: number;
  requireOneOf?: ElectiveId[];
  requireAll?: ElectiveId[];
  seatsForPlayers: (n: number) => number;
  bonusStudy: number;
  debt: number;
  desc: string;
}

export const JUPAS_PROGRAMS: JupasProgram[] = [
  {
    id: 'med',
    name: '醫護／健康科學',
    minChi: 3,
    minEng: 4,
    minMath: 3,
    minBest5: 22,
    requireAll: ['bio', 'chem'],
    seatsForPlayers: () => 1,
    bonusStudy: 2,
    debt: 18000,
    desc: '須生物＋化學及高 Best 5（全場僅 1 席）',
  },
  {
    id: 'law',
    name: '法律／環球商業',
    minChi: 4,
    minEng: 4,
    minMath: 3,
    minBest5: 22,
    seatsForPlayers: () => 1,
    bonusStudy: 2,
    debt: 16000,
    desc: '極看重英文與整體高分（全場僅 1 席）',
  },
  {
    id: 'eng_ai',
    name: '工程／AI 電腦科學',
    minChi: 3,
    minEng: 3,
    minMath: 4,
    minBest5: 19,
    requireOneOf: ['phy', 'ict'],
    seatsForPlayers: (n) => (n >= 5 ? 2 : 1),
    bonusStudy: 2,
    debt: 15000,
    desc: '須物理或 ICT，數學達 4 級',
  },
  {
    id: 'fin',
    name: '會計／金融科技',
    minChi: 3,
    minEng: 3,
    minMath: 3,
    minBest5: 18,
    requireOneOf: ['bafs', 'econ', 'ict'],
    seatsForPlayers: (n) => (n >= 4 ? 2 : 1),
    bonusStudy: 1,
    debt: 14000,
    desc: '須商科（BAFS/經濟）或 ICT',
  },
  {
    id: 'design_media',
    name: '數碼媒體／創意設計',
    minChi: 3,
    minEng: 3,
    minMath: 2,
    minBest5: 17,
    requireOneOf: ['va', 'ict', 'apl'],
    seatsForPlayers: () => 1,
    bonusStudy: 1,
    debt: 13000,
    desc: '須視藝、ICT 或相關應用學習',
  },
  {
    id: 'edu_sw',
    name: '教育／社工／文社科',
    minChi: 3,
    minEng: 3,
    minMath: 2,
    minBest5: 16,
    seatsForPlayers: (n) => (n >= 5 ? 2 : 1),
    bonusStudy: 1,
    debt: 13000,
    desc: '達 332A 基本八大門檻即可競爭',
  },
];

export function best5Score(p: Player): number {
  const s = p.dseResults ?? p.subjects;
  return s.chi + s.eng + s.math + s.e1 + s.e2;
}

export function jupasEligible(p: Player, prog: JupasProgram): boolean {
  const s = p.dseResults ?? p.subjects;
  const el: ElectiveId[] = p.electives ? [...p.electives] : [];
  if (s.chi < prog.minChi || s.eng < prog.minEng || s.math < prog.minMath) return false;
  if (best5Score(p) < prog.minBest5) return false;
  if (prog.requireAll && !prog.requireAll.every((req) => el.includes(req))) return false;
  if (prog.requireOneOf && !prog.requireOneOf.some((req) => el.includes(req))) return false;
  return true;
}

/** 副學位（Asso / HD）最低入學門檻：5 科達第 2 級 (222A2) */
export function subDegreeEligible(p: Player): boolean {
  const s = p.dseResults ?? p.subjects;
  return s.chi >= 2 && s.eng >= 2 && s.math >= 2 && s.e1 >= 2 && s.e2 >= 2;
}

// ───────── 20 張香港職業卡 ─────────
export interface CareerCard {
  id: string;
  title: string;
  sector: '醫療' | '科技' | '商界' | '公營' | '技術' | '創意' | '服務';
  salary: number; // 每次發薪收入
  mentalCost: number; // 每次入職／高壓扣除
  aiRisk: 'low' | 'mid' | 'high';
  routes: Route[]; // 可應徵路線
  requireStudy?: number;
  requireExp?: number;
  requireElectives?: ElectiveId[];
  socialTag?: boolean; // 貢獻社會目標加分
  dreamTag?: boolean; // 追夢者目標加分
  proTag?: boolean; // 專業達人目標加分
  desc: string;
}

export const CAREER_CARDS: CareerCard[] = [
  {
    id: 'nurse',
    title: '註冊護士',
    sector: '醫療',
    salary: 20500,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['uni', 'assoc'],
    requireStudy: 6,
    requireElectives: ['bio', 'chem'],
    socialTag: true,
    proTag: true,
    desc: '人工高兼抗 AI，但需輪班工作。',
  },
  {
    id: 'ai_eng',
    title: 'AI 應用工程師',
    sector: '科技',
    salary: 22500,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['uni'],
    requireStudy: 7,
    requireElectives: ['ict', 'phy'],
    proTag: true,
    desc: '搶手科技專才，AI 浪潮中逆市加薪。',
  },
  {
    id: 'auditor',
    title: '會計審計師',
    sector: '商界',
    salary: 19500,
    mentalCost: 2,
    aiRisk: 'mid',
    routes: ['uni', 'assoc'],
    requireStudy: 6,
    requireElectives: ['bafs', 'econ'],
    proTag: true,
    desc: '起薪穩步急升，但 Peak Season OT 扣精神。',
  },
  {
    id: 'civil_eng',
    title: '屋宇／土木工程師',
    sector: '技術',
    salary: 20000,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['uni', 'vtc'],
    requireStudy: 6,
    requireElectives: ['phy'],
    proTag: true,
    desc: '基建剛需，須理科或 VTC 技術底。',
  },
  {
    id: 'social_worker',
    title: '註冊社工',
    sector: '公營',
    salary: 16500,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['uni', 'assoc'],
    requireExp: 5,
    socialTag: true,
    proTag: true,
    desc: '助人自助，極重視同理心與人脈經歷。',
  },
  {
    id: 'teacher',
    title: '中學教師',
    sector: '公營',
    salary: 19000,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['uni'],
    requireStudy: 7,
    socialTag: true,
    proTag: true,
    desc: '穩定專業，須大學學位與良好學科成績。',
  },
  {
    id: 'esg_analyst',
    title: 'ESG 可持續分析員',
    sector: '商界',
    salary: 13500,
    mentalCost: 0,
    aiRisk: 'low',
    routes: ['uni', 'assoc'],
    requireStudy: 5,
    requireExp: 4,
    proTag: true,
    desc: '新興綠色商業崗位，需跨界溝通能力。',
  },
  {
    id: 'cyber_sec',
    title: '網絡安全分析員',
    sector: '科技',
    salary: 15000,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['uni', 'assoc', 'vtc'],
    requireStudy: 5,
    requireElectives: ['ict'],
    proTag: true,
    desc: '大專及 VTC 技術生亦可憑 ICT 入行。',
  },
  {
    id: 'aircraft_tech',
    title: '飛機維修技術員',
    sector: '技術',
    salary: 14500,
    mentalCost: 0,
    aiRisk: 'low',
    routes: ['vtc', 'assoc', 'work'],
    requireExp: 4,
    proTag: true,
    desc: 'VTC 王牌路線！滿師後薪金追上大學生且抗 AI。',
  },
  {
    id: 'elec_master',
    title: '持牌電工／機電師傅',
    sector: '技術',
    salary: 14000,
    mentalCost: 0,
    aiRisk: 'low',
    routes: ['vtc', 'work'],
    requireExp: 3,
    proTag: true,
    desc: '一技之長旁身，完全不受寫字樓裁員影響。',
  },
  {
    id: 'firefighter',
    title: '消防員／救護員',
    sector: '公營',
    salary: 14500,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['uni', 'assoc', 'vtc', 'work'],
    requireExp: 4,
    socialTag: true,
    desc: '紀律部隊高起薪，DAE 或 5 科 2 級即可投考。',
  },
  {
    id: 'police_customs',
    title: '海關／入境事務人員',
    sector: '公營',
    salary: 14000,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['uni', 'assoc', 'vtc', 'work'],
    requireStudy: 4,
    socialTag: true,
    desc: '收入穩定、福利齊全的公營前線崗位。',
  },
  {
    id: 'ux_designer',
    title: 'UI/UX 多媒體設計師',
    sector: '創意',
    salary: 12000,
    mentalCost: 0,
    aiRisk: 'mid',
    routes: ['uni', 'assoc', 'vtc'],
    requireElectives: ['va', 'ict'],
    dreamTag: true,
    desc: '將視藝及設計轉化為數碼產品體驗。',
  },
  {
    id: 'chef',
    title: '西式星級廚師',
    sector: '技術',
    salary: 11500,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['vtc', 'work'],
    requireElectives: ['apl', 'va'],
    dreamTag: true,
    desc: 'ApL 與 VTC 廚藝專才的實戰舞台。',
  },
  {
    id: 'youtuber',
    title: '全職創作者／KOL',
    sector: '創意',
    salary: 10500,
    mentalCost: 0,
    aiRisk: 'mid',
    routes: ['uni', 'assoc', 'vtc', 'work'],
    requireExp: 6,
    dreamTag: true,
    desc: '高度依賴人脈與創意，有機會接大廣告爆賺。',
  },
  {
    id: 'insurance_agent',
    title: '理財策劃顧問',
    sector: '商界',
    salary: 12500,
    mentalCost: 1,
    aiRisk: 'mid',
    routes: ['uni', 'assoc', 'work'],
    requireExp: 5,
    desc: '底薪連佣金，人脈愈廣收入愈高。',
  },
  {
    id: 'property_agent',
    title: '地產營業員',
    sector: '商界',
    salary: 11500,
    mentalCost: 1,
    aiRisk: 'mid',
    routes: ['vtc', 'work', 'assoc'],
    requireExp: 4,
    desc: '門檻靈活，考獲地產牌照即可拼佣金。',
  },
  {
    id: 'data_clerk',
    title: '企業行政／數據文員',
    sector: '商界',
    salary: 9500,
    mentalCost: 0,
    aiRisk: 'high',
    routes: ['uni', 'assoc', 'vtc', 'work'],
    desc: '入職容易，但極易受 AI 自動化衝擊。',
  },
  {
    id: 'retail_mgr',
    title: '連鎖店見習店長',
    sector: '服務',
    salary: 10500,
    mentalCost: 1,
    aiRisk: 'mid',
    routes: ['vtc', 'work', 'assoc'],
    desc: '直接就業最快晉升的管理階梯。',
  },
  {
    id: 'startup_founder',
    title: '青年網店／工作室創辦人',
    sector: '創意',
    salary: 12000,
    mentalCost: 1,
    aiRisk: 'low',
    routes: ['uni', 'assoc', 'vtc', 'work'],
    requireExp: 6,
    requireStudy: 4,
    dreamTag: true,
    desc: '自己做老細，需要兼備人脈與商業頭腦。',
  },
];

export function careerEligible(p: Player, c: CareerCard): boolean {
  const route = p.route ?? 'work';
  if (!c.routes.includes(route)) return false;
  if (c.requireStudy !== undefined && p.study < c.requireStudy) return false;
  const effExp = p.exp + (p.hasHeadhunt ? 1 : 0);
  if (c.requireExp !== undefined && effExp < c.requireExp) return false;
  if (c.requireElectives && !(p.electives ?? []).some((e) => c.requireElectives!.includes(e))) {
    return false;
  }
  return true;
}
