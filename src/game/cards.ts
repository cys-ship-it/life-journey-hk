import { Delta, HandCardId } from './types';

// ───────── 事件卡（踩中「一般事件」格時抽） ─────────
export interface EventCard {
  id: string;
  title: string;
  body: string;
  delta: Delta;
  skipTurn?: boolean;
}

export const EVENT_CARDS: EventCard[] = [
  { id: 'e01', title: '獲得獎學金', body: '成績和品行同獲肯定。', delta: { money: 3000, mental: 1 } },
  { id: 'e02', title: '八達通唔見咗', body: '入面仲有幾百蚊餘額……', delta: { money: -600, mental: -1 } },
  { id: 'e03', title: '遇到好老師', body: '一個好的提點，令你重拾讀書興趣。', delta: { study: 1, mental: 1 } },
  { id: 'e04', title: '通宵打機', body: '第二日上堂差啲瞓着。', delta: { mental: -1, study: -1 } },
  { id: 'e05', title: '參加創科比賽', body: '履歷加分，仲識到業界導師。', delta: { exp: 2 } },
  { id: 'e06', title: '同屋企人嗌交', body: '心情低落，需要時間平復。', delta: { mental: -1 } },
  { id: 'e07', title: '政府青年津貼', body: '培訓計劃表現良好，獲發津貼。', delta: { money: 3000 } },
  { id: 'e08', title: '手機跌爛', body: '換新機大出血。', delta: { money: -2000 } },
  { id: 'e09', title: '週末行山', body: '行完龍脊心情大好。', delta: { mental: 2 } },
  { id: 'e10', title: '網上自學課程', body: '用課餘時間學會一門新技能。', delta: { study: 1, exp: 1 } },
  { id: 'e11', title: '做義工', body: '幫社區長者，學識體諒別人。', delta: { exp: 1, mental: 1 } },
  { id: 'e12', title: '重感冒', body: '睇醫生又要休息，下回合停一次。', delta: { money: -800 }, skipTurn: true },
  { id: 'e13', title: '朋友搵你幫手', body: '你花時間幫朋友搬屋，大家關係更好。', delta: { exp: 1, mental: 1 } },
  { id: 'e14', title: '交租交稅', body: '第一次感受到大人世界的開支。', delta: { money: -1500 } },
  { id: 'e15', title: '面試失敗', body: '雖然失望，但學到如何準備。', delta: { mental: -1, exp: 1 } },
  { id: 'e16', title: '理財講座', body: '學識記帳和儲蓄。', delta: { money: 1000, study: 1 } },
];

// ───────── 主動型策略工具卡（上限 3 張，全需睇時機主動打出） ─────────
export interface HandCardDef {
  id: HandCardId;
  name: string;
  short: string;
  body: string;
  needsTarget?: boolean;
  needsSubject?: boolean;
}

export const HAND_CARDS: Record<HandCardId, HandCardDef> = {
  tutor_note: {
    id: 'tutor_note',
    name: '補習天王筆記',
    short: '指定一科成績 +2',
    body: '擲骰前打出：揀一科（中／英／數／選修），該科成績立即 +2！',
    needsSubject: true,
  },
  ref_letter: {
    id: 'ref_letter',
    name: '校長推薦信',
    short: 'JUPAS 同分優先＋Exp +1',
    body: '擲骰前打出：獲得 JUPAS 搶位同分優先權，並立即 Exp +1。',
  },
  headhunt: {
    id: 'headhunt',
    name: '獵頭人脈卡',
    short: '職業門檻 Exp 要求 −1',
    body: '擲骰前打出：進入職業市場時視同多 1 點 Exp，更易搶到筍工！',
  },
  snatch: {
    id: 'snatch',
    name: '截胡卡',
    short: '搶走對手 1 張手牌／$2,000',
    body: '擲骰前打出：指定一位玩家，若佢有手牌即隨機搶走 1 張；否則搶走 $2,000 資源！',
    needsTarget: true,
  },
  scholarship: {
    id: 'scholarship',
    name: '獎學金申請',
    short: 'Study ≥ 5 即袋 $6,000',
    body: '擲骰前打出：若你目前 Study ≥ 5（或任意一科達 5 級），立即獲發獎學金 $6,000！',
  },
  coop_biz: {
    id: 'coop_biz',
    name: '夾份合作卡',
    short: '同對手各得 Exp +1、+$2,000',
    body: '擲骰前打出：指定一位玩家合作做 Project／副業，雙方各得 Exp +1 與 $2,000！',
    needsTarget: true,
  },
  double: {
    id: 'double',
    name: '時間倍增卡',
    short: '擲兩粒骰，揀一粒',
    body: '擲骰前打出：今次擲兩粒骰子，揀其中一粒的點數前進。',
  },
  tweak: {
    id: 'tweak',
    name: '微調卡',
    short: '擲骰後 +1 或 −1 步',
    body: '擲骰前打出：擲骰後可以把點數 +1 或 −1（最少 1 步），精準踩格！',
  },
};

export const HAND_POOL: HandCardId[] = [
  'tutor_note', 'tutor_note',
  'ref_letter',
  'headhunt',
  'snatch', 'snatch',
  'scholarship',
  'coop_biz',
  'double', 'double',
  'tweak', 'tweak',
];

export const HAND_LIMIT = 3;
