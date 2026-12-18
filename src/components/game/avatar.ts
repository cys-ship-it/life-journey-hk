import { AvatarColor } from '@/game/types';

export const AVATAR_HEX: Record<AvatarColor, string> = {
  blue: '#3b82f6',
  pink: '#ec4899',
  green: '#22c55e',
  amber: '#f59e0b',
  purple: '#8b5cf6',
  teal: '#14b8a6',
};

export const AVATAR_NAME: Record<AvatarColor, string> = {
  blue: '校服生',
  pink: '雙馬尾',
  green: '耳機生',
  amber: '眼鏡生',
  purple: '紫衣生',
  teal: '運動生',
};

export const AVATAR_SPRITE: Record<AvatarColor, string> = {
  blue: '/sprites/char_blue.png',
  pink: '/sprites/char_pink.png',
  green: '/sprites/char_green.png',
  amber: '/sprites/char_amber.png',
  purple: '/sprites/char_purple.png',
  teal: '/sprites/char_teal.png',
};

export const AVATARS: AvatarColor[] = ['blue', 'pink', 'green', 'amber', 'purple', 'teal'];
