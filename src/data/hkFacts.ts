// 香港升學／就業「現實資料卡」
// 規則：每項數據都要註明年份和來源；未有核實資料時保持「待補」，不要混用不同年份。
// 老師可直接編輯本檔，終局「人生回顧」頁會自動顯示。

import { Route } from '@/game/types';

export interface FactItem {
  label: string;
  value: string; // 例如「3322 + 公社科達標」；未核實時寫「待補」
  year: string; // 例如「2026/27 學年」
  source: string; // 例如「JUPAS 官方網站」
}

export const HK_FACTS: Record<Route, { title: string; summary: string; items: FactItem[] }> = {
  uni: {
    title: '學位（大學）',
    summary: '經 JUPAS 入讀資助學士學位課程，修讀年期一般為四年。',
    items: [
      { label: '一般入學要求', value: '待補', year: '待補', source: 'JUPAS' },
      { label: '畢業生平均起薪', value: '待補', year: '待補', source: '待補' },
    ],
  },
  assoc: {
    title: '副學位（副學士／高級文憑）',
    summary: '一般為兩年制，畢業後可升讀學士學位高年級（銜接學位）或就業。',
    items: [
      { label: '一般入學要求', value: '待補', year: '待補', source: 'iPASS／各院校' },
      { label: '銜接學位比率', value: '待補', year: '待補', source: '待補' },
    ],
  },
  vtc: {
    title: 'VTC 職專',
    summary: '職業專才教育，課程結合實習；部分課程設「職學計劃」邊學邊做。',
    items: [
      { label: '課程例子', value: '待補', year: '待補', source: 'VTC 網站' },
      { label: '畢業生就業情況', value: '待補', year: '待補', source: 'VTC' },
    ],
  },
  work: {
    title: '直接就業',
    summary: '提早累積工作經驗和收入，之後仍可透過兼讀課程或持續進修轉軌。',
    items: [
      { label: '持續進修資助', value: '待補', year: '待補', source: '持續進修基金' },
      { label: '入職薪金參考', value: '待補', year: '待補', source: '政府統計處' },
    ],
  },
};
