import { ChoiceOption, GameMode, Lane, Player, Route, Tile, TileKind, TransferRule } from './types';

// ─────────────────────────────────────────────
// 棋盤資料：主線 20 格（中三至 DSE，增加中學比例與日常安全格）→ DSE 放榜站 → 四條分岔路線 → 職場大道 18 格
// 座標 (x, y) 為等距網格座標，由 IsoBoard 投影成 2.5D 畫面
// ─────────────────────────────────────────────

type Def = Omit<Tile, 'x' | 'y' | 'next' | 'lane'> & { next?: string[] };

const has = (p: Player, b: string) => p.badges.includes(b as never);

// ───────── 主線：中三至 DSE（開局先選科，不攔截擲骰；僅重大節點顯示文字） ─────────
const TRUNK: Def[] = [
  { id: 't00', kind: 'start', stage: 1, showLabel: true, title: '中三開學', desc: '選好兩科選修科後，展開 6 輪中學衝刺！' },
  { id: 't01', kind: 'rest', stage: 1, title: '校園迎新', desc: '認識新同學，投入高中生活。', skipInShort: true },
  { id: 't02', kind: 'event', stage: 1, title: '校內測驗週', desc: '抽一張事件卡。', skipInShort: true },
  { id: 't03', kind: 'pay', stage: 1, title: '零用錢', desc: '經過或停留都會收到零用錢。', skipInShort: true },
  { id: 't04', kind: 'rest', stage: 1, title: '放學搭港鐵', desc: '平靜的放學日常。', skipInShort: true },
  { id: 't05', kind: 'card', stage: 1, title: '學會與社團', desc: '抽一張策略手牌（上限 3 張）。' },
  { id: 't06', kind: 'event', stage: 1, title: '中四分班適應', desc: '抽一張事件卡。', skipInShort: true },
  { id: 't07', kind: 'rest', stage: 2, title: '圖書館日常', desc: '靜靜温習一下。', skipInShort: true },
  { id: 't08', kind: 'event', stage: 2, title: '旺角補習街', desc: '抽一張事件卡。' },
  {
    id: 't09', kind: 'crisis', stage: 2, showLabel: true, title: 'SBA 死線', desc: '通宵趕功課：Mental −1，Study +1。',
    resolve: () => ({ delta: { mental: -1, study: 1 }, lines: ['通宵趕 SBA：Mental −1，Study +1'] }),
  },
  { id: 't10', kind: 'pay', stage: 2, title: '暑期工', desc: '經過或停留都會收到收入。' },
  { id: 't11', kind: 'rest', stage: 2, title: '陸運會打氣', desc: '為同學打氣，輕鬆一天。', skipInShort: true },
  {
    id: 't12', kind: 'milestone', stage: 2, showLabel: true, title: '社區義工', desc: 'Exp +1。Exp 達 4 可得「社區服務」徽章。',
    resolve: (p) => {
      const exp = p.exp + 1;
      return exp >= 4
        ? { delta: { exp: 1 }, lines: ['Exp +1', '取得徽章：社區服務'], badge: 'volunteer' }
        : { delta: { exp: 1 }, lines: ['Exp +1（Exp 達 4 可得徽章）'] };
    },
  },
  { id: 't13', kind: 'card', stage: 2, title: '自修室', desc: '抽一張策略手牌（上限 3 張）。' },
  { id: 't14', kind: 'rest', stage: 2, title: 'Mock 試前夕', desc: '整理筆記，準備衝刺。', skipInShort: true },
  {
    id: 't15', kind: 'choice', stage: 2, showLabel: true, title: '備試策略', desc: 'DSE 前最後衝刺，你會怎樣安排？',
    options: [
      { id: 'all', label: '全力衝刺', detail: 'Study +1，Mental −2', delta: { study: 1, mental: -2 } },
      { id: 'bal', label: '平衡作息', detail: 'Study +1，Mental −1', delta: { study: 1, mental: -1 } },
      { id: 'rest', label: '放鬆減壓', detail: 'Mental +2', delta: { mental: 2 } },
    ],
  },
  {
    id: 't16', kind: 'crisis', stage: 2, showLabel: true, title: 'DSE 開考', desc: '考試壓力：Mental −1。Study 5 或以上可穩住。',
    resolve: (p) =>
      p.study >= 5
        ? { delta: {}, lines: ['準備充足，沒有受壓力影響'] }
        : { delta: { mental: -1 }, lines: ['考試壓力：Mental −1'] },
  },
  { id: 't17', kind: 'rest', stage: 2, title: '考完放假', desc: '等待放榜，放鬆吓。', skipInShort: true },
  { id: 't18', kind: 'pay', stage: 2, title: '暑期兼職', desc: '考完試賺一筆外快。', skipInShort: true },
  { id: 't19', kind: 'dse', stage: 3, showLabel: true, title: 'DSE 放榜站', desc: '同步放榜！競爭有限的 JUPAS 熱門課程名額，或選擇副學位 / VTC / DAE / 就業。' },
];

// ───────── 學位線 ─────────
const UNI: Def[] = [
  { id: 'u01', kind: 'event', stage: 3, title: '大學迎新營', desc: '抽一張事件卡。' },
  { id: 'u02', kind: 'rest', stage: 3, title: '校園草地', desc: '大學自由時間，沒有特別事件。', skipInShort: true },
  { id: 'u03', kind: 'pay', stage: 3, title: '兼職補習', desc: '讀書期間的兼職收入。' },
  { id: 'u04', kind: 'card', stage: 3, title: '大學學會', desc: '抽一張手牌。' },
  {
    id: 'u05', kind: 'crisis', stage: 3, title: '考試週', desc: 'Mental −1，Study +1。',
    resolve: () => ({ delta: { mental: -1, study: 1 }, lines: ['考試週：Mental −1，Study +1'] }),
  },
  {
    id: 'u06', kind: 'choice', stage: 3, showLabel: true, title: '大學主修生活', desc: '中三選修科與大學生活將影響你嘅能力！',
    options: [
      { id: 'med_eng', label: '醫護／工程專業專題', detail: 'Study +2，Exp +1', delta: { study: 2, exp: 1 }, requireElectives: ['phy', 'chem', 'bio'], requireText: '需物理／化學／生物' },
      { id: 'fintech', label: '商業金融／海外交換', detail: 'Exp +2，存款 +$2,000', delta: { exp: 2, money: 2000 }, requireElectives: ['bafs', 'econ', 'ict'], requireText: '需 BAFS／經濟／ICT' },
      { id: 'creative', label: '數碼設計／應用實務', detail: 'Exp +2，Mental +1', delta: { exp: 2, mental: 1 }, requireElectives: ['va', 'ict', 'apl'], requireText: '需設計／ICT／ApL' },
      { id: 'hall', label: '宿舍通識生活', detail: 'Exp +1，Mental +1', delta: { exp: 1, mental: 1 } },
    ],
  },
  { id: 'u07', kind: 'pay', stage: 3, title: '暑期實習', desc: '讀書期間的實習收入。' },
  { id: 'u08', kind: 'event', stage: 3, title: '畢業論文', desc: '抽一張事件卡。', skipInShort: true },
  { id: 'u09', kind: 'rest', stage: 3, title: '拍畢業照', desc: '同朋友喺校園影相留念。', skipInShort: true },
  {
    id: 'u10', kind: 'milestone', stage: 3, showLabel: true, title: '學位畢業', desc: 'Study +1，取得「學位畢業」徽章。',
    resolve: () => ({ delta: { study: 1 }, lines: ['Study +1', '取得徽章：學位畢業'], badge: 'degree' }),
  },
  { id: 'u11', kind: 'card', stage: 3, title: '畢業典禮', desc: '抽一張手牌。', skipInShort: true },
  { id: 'u12', kind: 'pay', stage: 3, title: '畢業前兼職', desc: '讀書期間的兼職收入。' },
];

// ───────── 副學位線 ─────────
const ASSOC: Def[] = [
  { id: 'a01', kind: 'event', stage: 3, title: '副學士開學', desc: '抽一張事件卡。' },
  { id: 'a02', kind: 'rest', stage: 3, title: '小組討論', desc: '同組員夾時間做 Project，平靜渡過。', skipInShort: true },
  { id: 'a03', kind: 'pay', stage: 3, title: '兼職', desc: '讀書期間的兼職收入。' },
  { id: 'a04', kind: 'card', stage: 3, title: '學生會', desc: '抽一張手牌。' },
  {
    id: 'a05', kind: 'crisis', stage: 3, title: 'GPA 壓力', desc: '要爭取銜接學位：Mental −1，Study +1。',
    resolve: () => ({ delta: { mental: -1, study: 1 }, lines: ['為 GPA 努力：Mental −1，Study +1'] }),
  },
  { id: 'a06', kind: 'event', stage: 3, title: '專題研習', desc: '抽一張事件卡。', skipInShort: true },
  {
    id: 'a07', kind: 'transfer', stage: 3, showLabel: true, title: '銜接學位', desc: '轉軌站：Study 達 6 或以上，可以銜接學位課程。',
    transfers: [
      { id: 'a_to_u', label: '銜接學位（轉往學位線）', detail: '學費貸款 +$20,000，停 1 回合', require: { study: 6 }, requireText: 'Study ≥ 6', to: 'u07', toRoute: 'uni', delta: { debt: 20000 }, skipTurns: 1 },
    ],
  },
  { id: 'a08', kind: 'pay', stage: 3, title: '暑期工', desc: '讀書期間的收入。' },
  { id: 'a09', kind: 'rest', stage: 3, title: '溫習日常', desc: '平靜準備期末考試。', skipInShort: true },
  {
    id: 'a10', kind: 'milestone', stage: 3, showLabel: true, title: '副學位畢業', desc: 'Study +1，取得「副學位畢業」徽章。',
    resolve: () => ({ delta: { study: 1 }, lines: ['Study +1', '取得徽章：副學位畢業'], badge: 'diploma' }),
  },
  { id: 'a11', kind: 'card', stage: 3, title: '畢業展覽', desc: '抽一張手牌。' },
];

// ───────── VTC 職專線 ─────────
const VTC: Def[] = [
  { id: 'v01', kind: 'event', stage: 3, title: 'VTC 開學', desc: '抽一張事件卡。' },
  { id: 'v02', kind: 'rest', stage: 3, title: '工場日常', desc: '熟習工具與安全守則，平靜渡過。', skipInShort: true },
  { id: 'v03', kind: 'pay', stage: 3, title: '學徒津貼', desc: '邊學邊做的津貼收入。' },
  { id: 'v04', kind: 'card', stage: 3, title: '技能比賽', desc: '抽一張手牌。' },
  {
    id: 'v05', kind: 'milestone', stage: 3, showLabel: true, title: '實習工場', desc: 'Exp +1，取得「專業資格」徽章。',
    resolve: () => ({ delta: { exp: 1 }, lines: ['Exp +1', '取得徽章：專業資格'], badge: 'pro_cert' }),
  },
  { id: 'v06', kind: 'pay', stage: 3, title: '在職培訓', desc: '邊學邊做的收入。' },
  {
    id: 'v07', kind: 'crisis', stage: 3, title: '工場意外', desc: '輕微受傷：存款 −$2,000，Mental −1。',
    resolve: () => ({ delta: { money: -2000, mental: -1 }, lines: ['輕微受傷：存款 −$2,000，Mental −1'] }),
  },
  {
    id: 'v08', kind: 'transfer', stage: 3, showLabel: true, title: '學位銜接', desc: '轉軌站：持有「專業資格」徽章，而且 Study 達 5，可以銜接學位。',
    transfers: [
      { id: 'v_to_u', label: '銜接學位（轉往學位線）', detail: '學費貸款 +$20,000，停 1 回合', require: { study: 5, badge: 'pro_cert' }, requireText: 'Study ≥ 5 及持有「專業資格」', to: 'u07', toRoute: 'uni', delta: { debt: 20000 }, skipTurns: 1 },
    ],
  },
  { id: 'v09', kind: 'event', stage: 3, title: '行業交流', desc: '抽一張事件卡。', skipInShort: true },
  { id: 'v10', kind: 'rest', stage: 3, title: '實習檢討', desc: '導師分享行業心得，平靜的一天。', skipInShort: true },
  { id: 'v11', kind: 'pay', stage: 3, title: '學徒津貼', desc: '邊學邊做的收入。' },
];

// ───────── 直接就業線 ─────────
const WORK: Def[] = [
  { id: 'w01', kind: 'pay', stage: 3, title: '第一份工', desc: '最早有全職收入。' },
  { id: 'w02', kind: 'rest', stage: 3, title: '通勤日常', desc: '朝九晚六搭車返工，平靜一天。', skipInShort: true },
  {
    id: 'w03', kind: 'transfer', stage: 3, showLabel: true, title: '重考 DSE', desc: '轉軌站：可以選擇重考 DSE，回到放榜站再擲一次。',
    transfers: [
      { id: 'resit', label: '重考 DSE', detail: 'Mental −1，之後停 2 回合', require: {}, requireText: '無條件', to: 't19', toRoute: 'work', delta: { mental: -1 }, skipTurns: 2, resit: true },
    ],
  },
  {
    id: 'w04', kind: 'milestone', stage: 3, showLabel: true, title: '師傅帶徒弟', desc: 'Exp +2。之後 Exp 達 5 或以上可得「一技之長」徽章。',
    resolve: (p) =>
      p.exp + 2 >= 5
        ? { delta: { exp: 2 }, lines: ['Exp +2', '取得徽章：一技之長'], badge: 'craft' }
        : { delta: { exp: 2 }, lines: ['Exp +2（Exp 達 5 可得徽章）'] },
  },
  { id: 'w05', kind: 'card', stage: 3, title: '同事飯局', desc: '抽一張手牌。' },
  {
    id: 'w06', kind: 'transfer', stage: 3, showLabel: true, title: '在職進修', desc: '轉軌站：有足夠存款，可以邊做邊讀。',
    transfers: [
      { id: 'w_to_v', label: '報讀 VTC 兼讀（轉往 VTC 線）', detail: '存款 −$8,000，Study +1', require: { money: 8000 }, requireText: '存款 ≥ $8,000', to: 'v06', toRoute: 'vtc', delta: { money: -8000, study: 1 }, skipTurns: 0 },
      { id: 'w_to_a', label: '報讀副學位兼讀（轉往副學位線）', detail: '存款 −$10,000，Study +1，Mental −1', require: { money: 10000, study: 4 }, requireText: '存款 ≥ $10,000 及 Study ≥ 4', to: 'a08', toRoute: 'assoc', delta: { money: -10000, study: 1, mental: -1 }, skipTurns: 0 },
    ],
  },
  { id: 'w07', kind: 'pay', stage: 3, title: '發薪日', desc: '全職收入。' },
  {
    id: 'w08', kind: 'crisis', stage: 3, title: '公司裁員', desc: 'Exp 6 或以上可以保住工作；否則存款 −$5,000，Mental −1。',
    resolve: (p) =>
      p.exp >= 6
        ? { delta: {}, lines: ['經驗豐富，保住了工作'] }
        : { delta: { money: -5000, mental: -1 }, lines: ['被裁員：存款 −$5,000，Mental −1'] },
  },
  { id: 'w09', kind: 'rest', stage: 3, title: '週末休息', desc: '行山飲茶充電，無特別事件。', skipInShort: true },
  { id: 'w10', kind: 'pay', stage: 3, title: '發薪日', desc: '全職收入。' },
];

// ───────── 職場大道 ─────────
const CAREER: Def[] = [
  { id: 'c01', kind: 'job', stage: 4, showLabel: true, title: '職場大道入口', desc: '必停站。進入 20 張職業卡市場搶奪合資格職缺！' },
  { id: 'c02', kind: 'pay', stage: 4, title: '發薪日', desc: '發薪；如有學債，會自動還款最多 $5,000。' },
  { id: 'c03', kind: 'rest', stage: 4, title: '茶水間吹水', desc: '輕鬆的上班日，沒有突發事件。', skipInShort: true },
  { id: 'c04', kind: 'event', stage: 4, title: '新同事', desc: '抽一張事件卡。', skipInShort: true },
  { id: 'c05', kind: 'card', stage: 4, title: '行業講座', desc: '抽一張手牌。' },
  {
    id: 'c06', kind: 'crisis', stage: 4, showLabel: true, title: 'AI 自動化衝擊', desc: 'Study 或 Exp 達 6：加薪 $3,000 並得「抗 AI 先鋒」徽章；否則存款 −$6,000，Mental −1。',
    resolve: (p) =>
      p.study >= 6 || p.exp >= 6
        ? { delta: { money: 3000 }, lines: ['成功運用 AI 提升效率：存款 +$3,000', '取得徽章：抗 AI 先鋒'], badge: 'ai_pioneer' }
        : { delta: { money: -6000, mental: -1 }, lines: ['工作被 AI 取代部分：存款 −$6,000，Mental −1'] },
  },
  { id: 'c07', kind: 'pay', stage: 4, title: '發薪日', desc: '發薪；如有學債會自動還款。' },
  { id: 'c08', kind: 'rest', stage: 5, title: '放假旅行', desc: '去一轉短途旅行放鬆心情。', skipInShort: true },
  {
    id: 'c09', kind: 'choice', stage: 5, showLabel: true, title: '30 歲十字路口', desc: '人生下一步，你會怎樣選？',
    options: [
      { id: 'cef', label: '進修轉型', detail: 'Study +2，存款 −$10,000', delta: { study: 2, money: -10000 } },
      { id: 'wh', label: '工作假期', detail: 'Exp +1，Mental +2，存款 −$8,000', delta: { exp: 1, mental: 2, money: -8000 } },
      { id: 'biz', label: '和朋友創業', detail: 'Exp +2，存款 −$12,000', delta: { exp: 2, money: -12000 } },
      { id: 'steady', label: '穩紮穩打', detail: '存款 +$5,000', delta: { money: 5000 } },
    ],
  },
  { id: 'c10', kind: 'event', stage: 5, title: '生活轉變', desc: '抽一張事件卡。', skipInShort: true },
  { id: 'c11', kind: 'pay', stage: 5, title: '發薪日', desc: '發薪；如有學債會自動還款。' },
  { id: 'c12', kind: 'card', stage: 5, title: '人脈聚會', desc: '抽一張手牌。', skipInShort: true },
  {
    id: 'c13', kind: 'crisis', stage: 5, title: '網購騙案', desc: '存款 −$5,000，Mental −1。',
    resolve: () => ({ delta: { money: -5000, mental: -1 }, lines: ['中了網購騙案：存款 −$5,000，Mental −1'] }),
  },
  { id: 'c14', kind: 'pay', stage: 5, title: '發薪日', desc: '發薪；如有學債會自動還款。' },
  { id: 'c15', kind: 'rest', stage: 5, title: '平淡是福', desc: '穩定的日常生活，準備迎來評核。', skipInShort: true },
  {
    id: 'c16', kind: 'milestone', stage: 5, showLabel: true, title: '升職評核', desc: 'Exp 達 6 或 Study 達 7：升職加薪 $2,000 並得徽章；否則 Exp +1。',
    resolve: (p) =>
      p.exp >= 6 || p.study >= 7
        ? { delta: {}, lines: ['升職！每次發薪 +$2,000', '取得徽章：升職'], badge: 'promotion', salaryBonus: 2000 }
        : { delta: { exp: 1 }, lines: ['未獲升職，但累積了經驗：Exp +1'] },
  },
  { id: 'c17', kind: 'pay', stage: 5, title: '發薪日', desc: '發薪；如有學債會自動還款。' },
  { id: 'c18', kind: 'finish', stage: 5, showLabel: true, title: '終點：人生回顧', desc: '到達終點，等待其他玩家，然後結算。' },
];

// ───────── 版面座標（具轉彎轉角的大富翁4風格環繞路線） ─────────
const LANE_DEFS: Record<Route, Def[]> = { uni: UNI, assoc: ASSOC, vtc: VTC, work: WORK };

export interface Point2D {
  x: number;
  y: number;
}

export const ROAD_POLY_TRUNK: Point2D[] = [
  { x: 0, y: 0 },
  { x: 6.2, y: 0 },
  { x: 6.2, y: 3.8 },
  { x: 13.4, y: 3.8 },
  { x: 13.4, y: 0 },
  { x: 16.4, y: 0 },
];

export const ROAD_POLY_LANES: Record<Route, Point2D[]> = {
  uni: [
    { x: 16.4, y: 0 },
    { x: 19.2, y: 0 },
    { x: 19.2, y: 6.2 },
    { x: 4.5, y: 6.2 },
    { x: 2.4, y: 12.2 },
  ],
  assoc: [
    { x: 16.4, y: 0 },
    { x: 17.6, y: 1.6 },
    { x: 17.6, y: 7.7 },
    { x: 4.5, y: 7.7 },
    { x: 2.4, y: 12.2 },
  ],
  vtc: [
    { x: 16.4, y: 0 },
    { x: 16.0, y: 2.2 },
    { x: 16.0, y: 9.2 },
    { x: 4.5, y: 9.2 },
    { x: 2.4, y: 12.2 },
  ],
  work: [
    { x: 16.4, y: 0 },
    { x: 14.4, y: 4.6 },
    { x: 14.4, y: 10.7 },
    { x: 4.5, y: 10.7 },
    { x: 2.4, y: 12.2 },
  ],
};

export const ROAD_POLY_CAREER: Point2D[] = [
  { x: 2.4, y: 12.2 },
  { x: 8.6, y: 12.2 },
  { x: 8.6, y: 15.6 },
  { x: 16.6, y: 15.6 },
  { x: 16.6, y: 12.2 },
  { x: 20.2, y: 12.2 },
];

function samplePolyline(pts: Point2D[], count: number, skipStart = 0, skipEnd = 0): Point2D[] {
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dy = pts[i + 1].y - pts[i].y;
    const len = Math.hypot(dx, dy);
    segLens.push(len);
    total += len;
  }
  const usableStart = skipStart;
  const usableEnd = total - skipEnd;
  const out: Point2D[] = [];
  for (let k = 0; k < count; k++) {
    const t = count === 1 ? 0 : k / (count - 1);
    const d = usableStart + t * (usableEnd - usableStart);
    let acc = 0;
    let placed = pts[pts.length - 1];
    for (let i = 0; i < segLens.length; i++) {
      if (d <= acc + segLens[i] + 1e-6) {
        const local = segLens[i] === 0 ? 0 : (d - acc) / segLens[i];
        placed = {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * local,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * local,
        };
        break;
      }
      acc += segLens[i];
    }
    out.push(placed);
  }
  return out;
}

function build(): Record<string, Tile> {
  const map: Record<string, Tile> = {};
  const put = (d: Def, lane: Lane, x: number, y: number, next: string[]) => {
    map[d.id] = { ...d, lane, x, y, next } as Tile;
  };

  const trunkPts = samplePolyline(ROAD_POLY_TRUNK, TRUNK.length, 0, 0);
  TRUNK.forEach((d, i) => {
    const next =
      i < TRUNK.length - 1
        ? [TRUNK[i + 1].id]
        : (['uni', 'assoc', 'vtc', 'work'] as Route[]).map((r) => LANE_DEFS[r][0].id);
    put(d, 'trunk', trunkPts[i].x, trunkPts[i].y, next);
  });

  (Object.keys(LANE_DEFS) as Route[]).forEach((route) => {
    const defs = LANE_DEFS[route];
    const pts = samplePolyline(ROAD_POLY_LANES[route], defs.length, 1.8, 2.0);
    defs.forEach((d, i) => {
      const next = i < defs.length - 1 ? [defs[i + 1].id] : [CAREER[0].id];
      put(d, route, pts[i].x, pts[i].y, next);
    });
  });

  const careerPts = samplePolyline(ROAD_POLY_CAREER, CAREER.length, 0, 0);
  CAREER.forEach((d, i) => {
    put(d, 'career', careerPts[i].x, careerPts[i].y, i < CAREER.length - 1 ? [CAREER[i + 1].id] : []);
  });

  return map;
}

export const TILES: Record<string, Tile> = build();
export const TILE_LIST: Tile[] = Object.values(TILES);
export const START_TILE = 't00';
export const DSE_TILE = 't19';
export const LANE_START: Record<Route, string> = { uni: 'u01', assoc: 'a01', vtc: 'v01', work: 'w01' };

export const STOP_KINDS: TileKind[] = ['dse', 'transfer', 'job', 'finish'];

export function isVisible(tile: Tile, mode: GameMode): boolean {
  return !(mode === 'short' && tile.skipInShort);
}

/** 由某格向前一步（處理分岔與一節課模式略過的格子） */
export function stepFrom(tileId: string, route: Route | undefined, mode: GameMode): string | null {
  let tile = TILES[tileId];
  for (let guard = 0; guard < 10; guard++) {
    if (!tile || tile.next.length === 0) return null;
    let nextId: string;
    if (tile.next.length > 1) {
      if (!route) return null;
      nextId = LANE_START[route];
    } else {
      nextId = tile.next[0];
    }
    tile = TILES[nextId];
    if (isVisible(tile, mode)) return nextId;
  }
  return null;
}

/** 用於畫連線：可見格之間的下一格 */
export function visibleNexts(tileId: string, mode: GameMode): string[] {
  const tile = TILES[tileId];
  if (tile.next.length > 1) return tile.next.map((n) => (isVisible(TILES[n], mode) ? n : stepFrom(n, undefined, mode))).filter(Boolean) as string[];
  const n = stepFrom(tileId, undefined, mode);
  return n ? [n] : [];
}

export const ROUTE_INFO: Record<Route, { name: string; short: string; studySalary: number; jobTitle: string; jobSalary: number; entry: { debt?: number; study?: number; exp?: number }; entryText: string; color: string }> = {
  uni: {
    name: '學位線（大學）', short: '學位', studySalary: 2000,
    jobTitle: '專業人員', jobSalary: 15000,
    entry: { debt: 15000, study: 1 }, entryText: '學費貸款 +$15,000，Study +1',
    color: '#6366f1',
  },
  assoc: {
    name: '副學位線（副學士／高級文憑）', short: '副學位', studySalary: 2200,
    jobTitle: '助理專業人員', jobSalary: 12000,
    entry: { debt: 10000, study: 1 }, entryText: '學費貸款 +$10,000，Study +1',
    color: '#0ea5e9',
  },
  vtc: {
    name: 'VTC 職專線', short: 'VTC', studySalary: 3200,
    jobTitle: '技術員', jobSalary: 8000,
    entry: { exp: 1 }, entryText: '學費較低，Exp +1',
    color: '#f59e0b',
  },
  work: {
    name: '直接就業線', short: '就業', studySalary: 4200,
    jobTitle: '前線員工', jobSalary: 6500,
    entry: { exp: 1 }, entryText: '即時有全職收入，Exp +1',
    color: '#10b981',
  },
};

export function eligible(p: Player, rule: TransferRule): boolean {
  const r = rule.require;
  if (r.study !== undefined && p.study < r.study) return false;
  if (r.exp !== undefined && p.exp < r.exp) return false;
  if (r.money !== undefined && p.money < r.money) return false;
  if (r.badge && !has(p, r.badge)) return false;
  return true;
}

export function optionAllowed(p: Player, o: ChoiceOption): boolean {
  if (o.requireElectives && (!p.electives || !o.requireElectives.some((el) => p.electives!.includes(el)))) {
    return false;
  }
  if (!o.require) return true;
  return eligible(p, { require: o.require } as TransferRule);
}
