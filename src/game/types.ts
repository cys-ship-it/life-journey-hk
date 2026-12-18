// 《生命之旅 v3》型別定義：資源經營 + DSE 分科 + JUPAS 競爭 + 20 張職業卡 + 公開人生目標

export type Route = 'uni' | 'assoc' | 'vtc' | 'work';
export type Lane = 'trunk' | Route | 'career';
export type TileKind =
  | 'start'
  | 'rest' // 日常／風景格（無事件）
  | 'event' // 事件卡
  | 'pay' // 發薪／津貼
  | 'card' // 抽手牌工具卡
  | 'crisis' // 危機
  | 'choice' // 抉擇（經過後可繼續行完剩餘步數，不會攔下！）
  | 'milestone' // 里程碑
  | 'dse' // DSE 放榜站
  | 'transfer' // 轉軌站
  | 'job' // 職場入口
  | 'finish';

export type GameMode = 'standard' | 'short';
export type AvatarColor = 'blue' | 'pink' | 'green' | 'amber' | 'purple' | 'teal';
export type DseTier = 'high' | 'mid' | 'low';

export type ElectiveId = 'phy' | 'chem' | 'bio' | 'bafs' | 'econ' | 'ict' | 'va' | 'apl';
export type SubjectKey = 'chi' | 'eng' | 'math' | 'e1' | 'e2';

export interface SubjectScores {
  chi: number; // 1..7 (7 = 5**)
  eng: number;
  math: number;
  e1: number;
  e2: number;
}

export type LifeGoalId =
  | 'balance_easy'
  | 'social_easy'
  | 'steady_wealth'
  | 'wealth'
  | 'pro'
  | 'dream'
  | 'allround';

export type BadgeId =
  | 'dse_star'
  | 'volunteer'
  | 'degree'
  | 'diploma'
  | 'pro_cert'
  | 'craft'
  | 'transfer'
  | 'ai_pioneer'
  | 'promotion'
  | 'debt_free'
  | 'balance';

export type HandCardId =
  | 'tutor_note'
  | 'ref_letter'
  | 'headhunt'
  | 'snatch'
  | 'scholarship'
  | 'coop_biz'
  | 'double'
  | 'tweak';

export interface Delta {
  money?: number;
  debt?: number;
  study?: number;
  mental?: number;
  exp?: number;
}

export interface Requirement {
  study?: number;
  exp?: number;
  money?: number;
  badge?: BadgeId;
}

export interface Player {
  id: string;
  name: string;
  avatar: AvatarColor;
  tileId: string;
  money: number;
  debt: number;
  study: number; // 綜合學業力 (0–10)
  mental: number; // 精神健康 (0–10)
  exp: number; // 人脈與經歷 (0–10)
  salary: number;
  lifeGoal: LifeGoalId;
  goalOptions?: [LifeGoalId, LifeGoalId]; // 開局隨機抽出 2 個目標供玩家睇完屬性後 2 選 1
  originLabel?: string; // 先天開局類型描述
  electives: [ElectiveId, ElectiveId] | null;
  subjects: SubjectScores;
  dseResults?: SubjectScores; // 放榜實際各科分數 (1..7)
  jupasProgram?: string;
  hasRefLetter?: boolean; // 校長推薦信優先權
  hasHeadhunt?: boolean; // 獵頭優先權
  route?: Route;
  careerId?: string;
  jobTitle?: string;
  hand: HandCardId[];
  badges: BadgeId[];
  skipTurns: number;
  forcedRest?: boolean; // 精神歸零觸發下回合強制休息（時間點歸 0，+1~2 Mental）
  finished: boolean;
  finishOrder?: number;
  history: string[];
}

export interface TileResult {
  delta: Delta;
  lines: string[];
  badge?: BadgeId;
  salaryBonus?: number;
}

export interface ChoiceOption {
  id: string;
  label: string;
  detail: string;
  delta: Delta;
  requireElectives?: ElectiveId[];
  require?: Requirement;
  requireText?: string;
}

export interface TransferRule {
  id: string;
  label: string;
  detail: string;
  require: Requirement;
  requireText: string;
  to: string;
  toRoute: Route;
  delta: Delta;
  skipTurns: number;
  resit?: boolean;
}

export interface Tile {
  id: string;
  kind: TileKind;
  lane: Lane;
  title: string;
  desc: string;
  showLabel?: boolean; // 只在重大／有意義格子顯示文字，其餘僅顯示圖示
  x: number;
  y: number;
  next: string[];
  stage: 1 | 2 | 3 | 4 | 5;
  skipInShort?: boolean;
  options?: ChoiceOption[];
  transfers?: TransferRule[];
  resolve?: (p: Player) => TileResult;
}

export type Phase =
  | 'setup_electives' // 開局中三選科（不攔截擲骰！）
  | 'handoff' // 輪流交機
  | 'time_alloc' // 每回合 3 點時間分配
  | 'pre_roll' // 打出工具卡／擲骰
  | 'pick_die'
  | 'adjust'
  | 'choice'
  | 'dse_sync' // 全員同步放榜與 JUPAS 填報
  | 'dse_choose' // 未獲 JUPAS 者選擇副學位/VTC/DAE/就業
  | 'career_market' // 20 張職業卡搶位市場
  | 'transfer'
  | 'reveal'
  | 'turn_end'
  | 'finished';

export interface Reveal {
  kind: 'event' | 'hand' | 'crisis' | 'milestone' | 'job' | 'finish';
  title: string;
  body: string;
  lines: string[];
}

export interface MoveAnim {
  playerId: string;
  path: string[];
  nonce: number;
  fromRoll: boolean;
}

export interface Fx {
  type: 'pay' | 'crisis' | 'badge';
  nonce: number;
}

export interface JupasChoiceSubmission {
  playerId: string;
  choices: string[]; // JUPAS program IDs (A1, A2, A3)
}

export interface GameState {
  version: 2;
  mode: GameMode;
  seed: number;
  rng: number;
  players: Player[];
  current: number;
  phase: Phase;
  turn: number;
  round: number;
  stageRounds: { schoolEnd: number; tertiaryEnd: number; careerEnd: number };
  // 時間分配暫存
  apLeft: number;
  studiedThisTurn: number;
  tutoredThisTurn: boolean;
  workedThisTurn: boolean;
  lastAllocResult?: string; // 剛才時間點行動的隨機成效反饋
  // 擲骰與移動暫存
  dice: number[];
  rollNonce: number;
  pendingSteps: number;
  doubleRoll: boolean;
  tweak: boolean;
  usedCard: boolean;
  // DSE 同步放榜暫存
  dseSyncDone?: boolean;
  jupasSeats: Record<string, number>; // programId -> remaining seats
  jupasQueue: number[]; // player indices waiting to submit Band A or pick fallback
  jupasSubmissions: Record<string, string[]>;
  dseResultsAnnounced?: string[];
  // 職業市場（20 張職業卡中的當期職缺）
  takenCareers: string[];
  careerMarketPool: string[];
  // 職場結束與終點追蹤（方案 A）
  firstFinishRound?: number;
  // 視覺回饋
  reveal?: Reveal;
  afterReveal?: Phase;
  anim?: MoveAnim;
  fx?: Fx;
  nonce: number;
  log: string[];
}

export type Action =
  | { type: 'PICK_ELECTIVES'; electives: [ElectiveId, ElectiveId]; lifeGoal?: LifeGoalId }
  | { type: 'READY' }
  | { type: 'ALLOC_TIME'; kind: 'study' | 'tutor' | 'parttime' | 'slp' | 'rest' | 'work_ot' | 'cef' | 'network'; subject?: SubjectKey }
  | { type: 'FINISH_ALLOC' }
  | { type: 'PLAY_CARD'; card: HandCardId; targetId?: string; subject?: SubjectKey }
  | { type: 'ROLL' }
  | { type: 'PICK_DIE'; index: number }
  | { type: 'ADJUST'; delta: -1 | 0 | 1 }
  | { type: 'CHOOSE'; optionId: string }
  | { type: 'SUBMIT_JUPAS'; choices: string[] }
  | { type: 'PICK_FALLBACK_ROUTE'; route: Route; subLabel?: string }
  | { type: 'PICK_CAREER'; careerId: string }
  | { type: 'TRANSFER'; ruleId: string | null }
  | { type: 'ACK' }
  | { type: 'END_TURN' };
