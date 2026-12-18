// 本機存檔與設定（只在瀏覽器使用）
import { GameState } from './types';

const SAVE_KEY = 'lj_save_v2';
const SETTINGS_KEY = 'lj_settings_v2';

export interface Settings {
  sound: boolean;
  reducedMotion: boolean;
}

export function saveGame(s: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // 空間不足或私隱模式：忽略
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    return s.version === 2 ? s : null;
  } catch {
    return null;
  }
}

export function clearGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function loadSettings(): Settings {
  const prefersReduced =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { sound: false, reducedMotion: !!prefersReduced, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { sound: false, reducedMotion: !!prefersReduced }; // 課室預設靜音
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}
