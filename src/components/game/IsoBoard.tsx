'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Briefcase, CalendarCheck, Coffee, Flag, GitFork, GraduationCap, Layers, Map as MapIcon, Medal, Minus,
  Navigation, Plus, Route as RouteIcon, Siren, Sparkles, Trophy, Wallet,
} from 'lucide-react';
import {
  TILES,
  TILE_LIST,
  isVisible,
  ROUTE_INFO,
  ROAD_POLY_TRUNK,
  ROAD_POLY_LANES,
  ROAD_POLY_CAREER,
  Point2D,
} from '@/game/board';
import { GameState, Route, Tile, TileKind } from '@/game/types';
import { sfx } from '@/game/sfx';
import { AVATAR_HEX, AVATAR_SPRITE } from './avatar';

/* eslint-disable @next/next/no-img-element */

// 等距投影
const U = 72;
const COS = 0.866;
const SIN = 0.5;
export function iso(x: number, y: number) {
  return { sx: (x - y) * COS * U, sy: (x + y) * SIN * U };
}

function toSvgPoints(pts: Point2D[]): string {
  return pts
    .map((p) => {
      const { sx, sy } = iso(p.x, p.y);
      return `${sx},${sy}`;
    })
    .join(' ');
}

const KIND_STYLE: Record<TileKind, { top: string; side: string; Icon: typeof Wallet; label: string }> = {
  start: { top: '#fde047', side: '#ca8a04', Icon: Flag, label: '起點' },
  rest: { top: '#f1f5f9', side: '#cbd5e1', Icon: Coffee, label: '日常' },
  event: { top: '#bae6fd', side: '#38bdf8', Icon: Sparkles, label: '事件' },
  pay: { top: '#bbf7d0', side: '#22c55e', Icon: Wallet, label: '發薪' },
  card: { top: '#ddd6fe', side: '#8b5cf6', Icon: Layers, label: '抽卡' },
  crisis: { top: '#fecdd3', side: '#f43f5e', Icon: Siren, label: '危機' },
  choice: { top: '#fde68a', side: '#f59e0b', Icon: GitFork, label: '抉擇' },
  milestone: { top: '#f5d0fe', side: '#d946ef', Icon: Medal, label: '里程碑' },
  dse: { top: '#fcd34d', side: '#d97706', Icon: GraduationCap, label: 'DSE' },
  transfer: { top: '#99f6e4', side: '#14b8a6', Icon: RouteIcon, label: '轉軌' },
  job: { top: '#c7d2fe', side: '#6366f1', Icon: Briefcase, label: '入職' },
  finish: { top: '#fef08a', side: '#eab308', Icon: Trophy, label: '終點' },
};

const LANE_LABEL: { lane: keyof typeof ROUTE_INFO; text: string }[] = [
  { lane: 'uni', text: ROUTE_INFO.uni.name },
  { lane: 'assoc', text: ROUTE_INFO.assoc.name },
  { lane: 'vtc', text: ROUTE_INFO.vtc.name },
  { lane: 'work', text: ROUTE_INFO.work.name },
];

interface Props {
  game: GameState;
  reducedMotion: boolean;
  onAnimDone: () => void;
  onTileTap: (t: Tile) => void;
}

export function IsoBoard({ game, reducedMotion, onAnimDone, onTileTap }: Props) {
  const tiles = useMemo(() => TILE_LIST.filter((t) => isVisible(t, game.mode)), [game.mode]);

  // 邊界（預留足夠空間容納轉角道路與立體建築）
  const bounds = useMemo(() => {
    const pts = tiles.map((t) => iso(t.x, t.y));
    const minX = Math.min(...pts.map((p) => p.sx)) - U * 2.6;
    const maxX = Math.max(...pts.map((p) => p.sx)) + U * 2.6;
    const minY = Math.min(...pts.map((p) => p.sy)) - U * 3.0;
    const maxY = Math.max(...pts.map((p) => p.sy)) + U * 2.0;
    return { minX, minY, w: maxX - minX, h: maxY - minY };
  }, [tiles]);

  // 逐格步進動畫（徹底修復瞬移與提前漂浮）
  const [animState, setAnimState] = useState<{ nonce: number; tile: string; step: number } | null>(null);
  const [doneNonce, setDoneNonce] = useState<number | undefined>(game.anim?.nonce);
  const lastStartedNonce = useRef<number | undefined>(game.anim?.nonce);

  useEffect(() => {
    const a = game.anim;
    if (!a || a.nonce === lastStartedNonce.current) return;
    const prev = lastStartedNonce.current;
    lastStartedNonce.current = a.nonce;
    let cancelled = false;
    let finished = false;
    const stepMs = reducedMotion ? 100 : 300;
    const startDelay = a.fromRoll ? (reducedMotion ? 150 : 720) : 140;

    const run = async () => {
      await new Promise((r) => setTimeout(r, startDelay));
      for (let i = 1; i < a.path.length; i++) {
        if (cancelled) return;
        setAnimState({ nonce: a.nonce, tile: a.path[i], step: i });
        sfx.step();
        await new Promise((r) => setTimeout(r, stepMs));
      }
      if (!cancelled) {
        finished = true;
        setDoneNonce(a.nonce);
        onAnimDone();
      }
    };
    void run();

    return () => {
      cancelled = true;
      if (!finished) lastStartedNonce.current = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.anim?.nonce]);

  const activeAnim = game.anim;
  const isAnimPending = Boolean(activeAnim && activeAnim.nonce !== doneNonce);

  const posOf = (pid: string, tileId: string) => {
    if (isAnimPending && activeAnim && activeAnim.playerId === pid) {
      return animState && animState.nonce === activeAnim.nonce ? animState.tile : activeAnim.path[0];
    }
    return tileId;
  };

  const active = game.players[game.current];
  const focusTile = TILES[posOf(active.id, active.tileId)];
  const focus = iso(focusTile.x, focusTile.y);

  // 鏡頭跟隨、地圖總覽與 Google Maps 式拖曳／雙指縮放
  const wrapRef = useRef<HTMLDivElement>(null);
  const [vp, setVp] = useState({ w: 900, h: 640 });
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setVp({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitScale = Math.min(vp.w / bounds.w, vp.h / bounds.h, 1) * 0.94;
  const minScale = Math.min(0.32, fitScale * 0.85);
  const maxScale = 1.75;

  const [cam, setCam] = useState<{
    manual: boolean;
    animNonce: number | undefined;
    x: number;
    y: number;
    scale: number;
  }>({ manual: false, animNonce: game.anim?.nonce, x: 0, y: 0, scale: 1 });
  const [isDragging, setIsDragging] = useState(false);

  const isManual = cam.manual && cam.animNonce === game.anim?.nonce;
  const autoX = Math.min(0, Math.max(vp.w - bounds.w, vp.w / 2 - (focus.sx - bounds.minX)));
  const autoY = Math.min(0, Math.max(vp.h - bounds.h, vp.h / 2 - (focus.sy - bounds.minY)));
  const viewScale = isManual ? cam.scale : 1;
  const viewX = isManual ? cam.x : autoX;
  const viewY = isManual ? cam.y : autoY;

  const clampPan = (nx: number, ny: number, sc: number) => {
    const bw = bounds.w * sc;
    const bh = bounds.h * sc;
    const padX = Math.min(180, vp.w * 0.25);
    const padY = Math.min(140, vp.h * 0.25);
    const minX = bw <= vp.w ? (vp.w - bw) / 2 - padX : vp.w - bw - padX;
    const maxX = bw <= vp.w ? (vp.w - bw) / 2 + padX : padX;
    const minY = bh <= vp.h ? (vp.h - bh) / 2 - padY : vp.h - bh - padY;
    const maxY = bh <= vp.h ? (vp.h - bh) / 2 + padY : padY;
    return {
      x: Math.min(maxX, Math.max(minX, nx)),
      y: Math.min(maxY, Math.max(minY, ny)),
    };
  };

  const zoomAt = (nextScaleRaw: number, cx: number, cy: number) => {
    const nextScale = Math.min(maxScale, Math.max(minScale, nextScaleRaw));
    const ratio = nextScale / viewScale;
    const rawX = cx - (cx - viewX) * ratio;
    const rawY = cy - (cy - viewY) * ratio;
    const clamped = clampPan(rawX, rawY, nextScale);
    setCam({ manual: true, animNonce: game.anim?.nonce, x: clamped.x, y: clamped.y, scale: nextScale });
  };

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number; midX: number; midY: number; x: number; y: number } | null>(null);
  const dragMovedRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMovedRef.current = false;
    setIsDragging(true);
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = wrapRef.current?.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0);
      const midY = (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0);
      pinchStartRef.current = { dist, scale: viewScale, midX, midY, x: viewX, y: viewY };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      dragMovedRef.current = true;
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / Math.max(1, pinchStartRef.current.dist);
      const nextScale = Math.min(maxScale, Math.max(minScale, pinchStartRef.current.scale * ratio));
      const appliedRatio = nextScale / pinchStartRef.current.scale;
      const rect = wrapRef.current?.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0);
      const midY = (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0);
      const rawX = midX - (pinchStartRef.current.midX - pinchStartRef.current.x) * appliedRatio;
      const rawY = midY - (pinchStartRef.current.midY - pinchStartRef.current.y) * appliedRatio;
      const clamped = clampPan(rawX, rawY, nextScale);
      setCam({ manual: true, animNonce: game.anim?.nonce, x: clamped.x, y: clamped.y, scale: nextScale });
      return;
    }

    if (pointersRef.current.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      if (Math.hypot(dx, dy) > 2) dragMovedRef.current = true;
      const clamped = clampPan(viewX + dx, viewY + dy, viewScale);
      setCam({ manual: true, animNonce: game.anim?.nonce, x: clamped.x, y: clamped.y, scale: viewScale });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) setIsDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    const cx = e.clientX - (rect?.left ?? 0);
    const cy = e.clientY - (rect?.top ?? 0);
    zoomAt(viewScale * (e.deltaY < 0 ? 1.12 : 0.89), cx, cy);
  };

  const showOverview = () => {
    setCam({
      manual: true,
      animNonce: game.anim?.nonce,
      x: (vp.w - bounds.w * fitScale) / 2,
      y: (vp.h - bounds.h * fitScale) / 2,
      scale: fitScale,
    });
  };

  const snapFollow = () => {
    setCam({ manual: false, animNonce: game.anim?.nonce, x: 0, y: 0, scale: 1 });
  };

  // 每格上的棋子分佈
  const occupants: Record<string, string[]> = {};
  game.players.forEach((p) => {
    const t = posOf(p.id, p.tileId);
    (occupants[t] ??= []).push(p.id);
  });

  const hw = U * COS * 0.45;
  const hh = U * SIN * 0.45;
  const depth = 12;

  // Q 版《大富翁4》風格公園地標（全數擺於道路環繞空地或外圍，不會擋住任何格子）
  const DECOR_BUILDINGS = [
    { src: '/sprites/bldg_school.png', x: 3.1, y: 2.3, size: 155, label: '中學校園' },
    { src: '/sprites/bldg_city.png', x: 9.8, y: 2.1, size: 145, label: '旺角補習街' },
    { src: '/sprites/bldg_uni.png', x: 1.6, y: 4.4, size: 165, label: '大專學府' },
    { src: '/sprites/bldg_city.png', x: 12.6, y: 14.3, size: 160, label: '商業中心' },
  ];

  const DECOR_TREES = [
    { x: -1.1, y: 0.6 },
    { x: 1.6, y: 1.8 },
    { x: 8.2, y: 1.6 },
    { x: 17.8, y: -1.0 },
    { x: 0.6, y: 6.8 },
    { x: 6.2, y: 13.8 },
    { x: 18.8, y: 13.8 },
    { x: 10.6, y: 13.8 },
  ];

  const trunkPoly = toSvgPoints(ROAD_POLY_TRUNK);
  const careerPoly = toSvgPoints(ROAD_POLY_CAREER);

  return (
    <div
      ref={wrapRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      className={`relative h-full w-full touch-none select-none overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_30%_20%,#dcfce7_0%,#e0f2fe_55%,#fef9c3_100%)] ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <motion.div
        className="absolute left-0 top-0"
        style={{ width: bounds.w, height: bounds.h, transformOrigin: '0 0' }}
        animate={{ x: viewX, y: viewY, scale: viewScale }}
        transition={reducedMotion || isDragging ? { duration: 0 } : { type: 'spring', stiffness: 75, damping: 20 }}
      >
        {/* 地面層（z-0）：《大富翁4》風格馬路與 3D 立體地磚 */}
        <svg width={bounds.w} height={bounds.h} className="absolute inset-0 z-0">
          <g transform={`translate(${-bounds.minX},${-bounds.minY})`}>
            {/* 主線馬路（轉彎圓角雙層路基） */}
            <polyline points={trunkPoly} fill="none" stroke="#334155" strokeWidth={34} strokeLinejoin="round" strokeLinecap="round" />
            <polyline points={trunkPoly} fill="none" stroke="#64748b" strokeWidth={27} strokeLinejoin="round" strokeLinecap="round" />
            <polyline points={trunkPoly} fill="none" stroke="#fef08a" strokeWidth={2.5} strokeDasharray="8 8" strokeLinejoin="round" />

            {/* 四條升學/就業支線彩色馬路 */}
            {(Object.keys(ROAD_POLY_LANES) as Route[]).map((r) => {
              const poly = toSvgPoints(ROAD_POLY_LANES[r]);
              const col = ROUTE_INFO[r].color;
              return (
                <g key={r}>
                  <polyline points={poly} fill="none" stroke="#334155" strokeWidth={28} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={0.75} />
                  <polyline points={poly} fill="none" stroke={col} strokeWidth={22} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={0.38} />
                  <polyline points={poly} fill="none" stroke="#ffffff" strokeWidth={2} strokeDasharray="6 7" strokeLinejoin="round" strokeOpacity={0.85} />
                </g>
              );
            })}

            {/* 職場大道馬路 */}
            <polyline points={careerPoly} fill="none" stroke="#1e293b" strokeWidth={34} strokeLinejoin="round" strokeLinecap="round" />
            <polyline points={careerPoly} fill="none" stroke="#475569" strokeWidth={27} strokeLinejoin="round" strokeLinecap="round" />
            <polyline points={careerPoly} fill="none" stroke="#fde047" strokeWidth={2.5} strokeDasharray="8 8" strokeLinejoin="round" />

            {/* 轉軌虛線 */}
            {tiles
              .filter((t) => t.transfers)
              .flatMap((t) =>
                t.transfers!.map((r) => {
                  const a = iso(t.x, t.y);
                  const b = iso(TILES[r.to].x, TILES[r.to].y);
                  return (
                    <line
                      key={r.id}
                      x1={a.sx}
                      y1={a.sy}
                      x2={b.sx}
                      y2={b.sy}
                      stroke="#0d9488"
                      strokeWidth={3}
                      strokeDasharray="6 6"
                      strokeOpacity={0.85}
                    />
                  );
                })
              )}

            {/* 立體格子地磚 */}
            {tiles.map((t) => {
              const { sx, sy } = iso(t.x, t.y);
              const st = KIND_STYLE[t.kind];
              const big = t.kind === 'dse' || t.kind === 'job' || t.kind === 'finish' || t.kind === 'start';
              const k = big ? 1.24 : 1;
              const top = `${sx},${sy - hh * k} ${sx + hw * k},${sy} ${sx},${sy + hh * k} ${sx - hw * k},${sy}`;
              const left = `${sx - hw * k},${sy} ${sx},${sy + hh * k} ${sx},${sy + hh * k + depth} ${sx - hw * k},${sy + depth}`;
              const right = `${sx + hw * k},${sy} ${sx},${sy + hh * k} ${sx},${sy + hh * k + depth} ${sx + hw * k},${sy + depth}`;
              const isFocus = t.id === focusTile.id;
              return (
                <g key={t.id} onClick={() => { if (!dragMovedRef.current) onTileTap(t); }} style={{ cursor: 'pointer' }}>
                  <polygon points={left} fill={st.side} stroke="#1e293b" strokeWidth={0.8} />
                  <polygon points={right} fill={st.side} opacity={0.78} stroke="#1e293b" strokeWidth={0.8} />
                  <polygon
                    points={top}
                    fill={st.top}
                    stroke={isFocus ? '#0f172a' : '#ffffff'}
                    strokeWidth={isFocus ? 2.8 : 1.6}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {/* 路線名稱 */}
        {LANE_LABEL.map(({ lane, text }) => {
          const first = tiles.find((t) => t.lane === lane);
          if (!first) return null;
          const { sx, sy } = iso(first.x + 0.5, first.y);
          return (
            <div
              key={lane}
              className="pointer-events-none absolute z-10 -translate-y-1/2 whitespace-nowrap rounded-full border border-slate-300 bg-white/95 px-2.5 py-0.5 text-[11px] font-bold shadow-sm"
              style={{ left: sx - bounds.minX + 20, top: sy - bounds.minY, color: ROUTE_INFO[lane].color }}
            >
              {text}
            </div>
          );
        })}

        {/* 格子圖示與名稱 */}
        {tiles.map((t) => {
          const { sx, sy } = iso(t.x, t.y);
          const st = KIND_STYLE[t.kind];
          const Icon = st.Icon;
          return (
            <div
              key={t.id}
              className="pointer-events-none absolute z-10 flex w-24 -translate-x-1/2 flex-col items-center"
              style={{ left: sx - bounds.minX, top: sy - bounds.minY + hh + 14 }}
            >
              {t.showLabel && (
                <span className="line-clamp-1 rounded-md border border-slate-200/80 bg-white/95 px-1.5 text-center text-[10px] font-bold leading-tight text-slate-800 shadow-xs">
                  {t.title}
                </span>
              )}
              <Icon className="absolute -top-[32px] h-4 w-4 text-slate-700" strokeWidth={2.2} />
            </div>
          );
        })}

        {/* 景深排序層（zIndex >= 200）：公園樹木 */}
        {DECOR_TREES.map((tr, i) => {
          const { sx, sy } = iso(tr.x, tr.y);
          const z = 200 + Math.round(sy - bounds.minY);
          return (
            <div
              key={`tree-${i}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full select-none"
              style={{ left: sx - bounds.minX, top: sy - bounds.minY + 8, zIndex: z }}
            >
              <TreeSprite />
            </div>
          );
        })}

        {/* 景深排序層（zIndex >= 200）：《大富翁4》Q 版立體建築 */}
        {DECOR_BUILDINGS.map((b, i) => {
          const { sx, sy } = iso(b.x, b.y);
          const z = 200 + Math.round(sy - bounds.minY);
          return (
            <div
              key={`bldg-${i}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full select-none"
              style={{ left: sx - bounds.minX, top: sy - bounds.minY + 12, width: b.size, height: b.size, zIndex: z }}
            >
              <img
                src={b.src}
                alt={b.label}
                className="h-full w-full object-contain drop-shadow-[0_10px_10px_rgba(15,23,42,0.22)]"
              />
            </div>
          );
        })}

        {/* 景深排序層（zIndex >= 200）：Q 版玩家棋子（不會提早瞬移或漂浮） */}
        {game.players.map((p) => {
          const tid = posOf(p.id, p.tileId);
          const t = TILES[tid];
          const { sx, sy } = iso(t.x, t.y);
          const list = occupants[tid];
          const k = list.indexOf(p.id);
          const offX = (k - (list.length - 1) / 2) * 16;
          const isActive = p.id === active.id;
          const isStepping = isAnimPending && activeAnim?.playerId === p.id && animState?.nonce === activeAnim.nonce;
          const z = 200 + Math.round(sy - bounds.minY) + (isActive ? 15 : 5);

          return (
            <motion.div
              key={p.id}
              className="pointer-events-none absolute"
              style={{ zIndex: z }}
              initial={false}
              animate={{ left: sx - bounds.minX + offX - 28, top: sy - bounds.minY - 58 }}
              transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 24 }}
            >
              <motion.div
                key={isStepping ? `step-${animState?.step}` : 'idle'}
                initial={false}
                animate={
                  !reducedMotion && isStepping
                    ? { y: [0, -18, 0] }
                    : { y: 0 }
                }
                transition={{ duration: 0.24, ease: 'easeOut' }}
                className="flex flex-col items-center"
              >
                <div className="relative">
                  {isActive && (
                    <motion.div
                      animate={reducedMotion ? undefined : { scale: [1, 1.18, 1], opacity: [0.75, 0.3, 0.75] }}
                      transition={{ duration: 1.6, repeat: Infinity }}
                      className="absolute bottom-0.5 left-1/2 h-4 w-11 -translate-x-1/2 rounded-full border-2"
                      style={{ borderColor: AVATAR_HEX[p.avatar], background: `${AVATAR_HEX[p.avatar]}33` }}
                    />
                  )}
                  <img
                    src={AVATAR_SPRITE[p.avatar]}
                    alt={p.name}
                    className={`h-14 w-14 object-contain drop-shadow-[0_4px_4px_rgba(15,23,42,0.3)] ${
                      isActive ? 'scale-105' : 'opacity-95'
                    }`}
                  />
                </div>
                <span
                  className={`-mt-1 whitespace-nowrap rounded-full px-1.5 py-0.2 text-[9px] font-bold shadow-sm ${
                    isActive ? 'bg-slate-900 text-white' : 'bg-white/95 text-slate-700'
                  }`}
                >
                  {p.name}
                </span>
              </motion.div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* 地圖縮放與總覽控制列（類似 Google Maps） */}
      <div className="absolute right-3 top-3 z-[900] flex items-center gap-1.5">
        <div className="flex items-center overflow-hidden rounded-full bg-white/95 shadow-md ring-1 ring-slate-200">
          <button
            type="button"
            aria-label="縮小地圖"
            onClick={() => zoomAt(viewScale * 0.82, vp.w / 2, vp.h / 2)}
            className="cursor-pointer px-2.5 py-2 text-slate-700 hover:bg-slate-100 active:bg-slate-200"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[40px] text-center text-[11px] font-bold tabular-nums text-slate-600">
            {Math.round(viewScale * 100)}%
          </span>
          <button
            type="button"
            aria-label="放大地圖"
            onClick={() => zoomAt(viewScale * 1.22, vp.w / 2, vp.h / 2)}
            className="cursor-pointer px-2.5 py-2 text-slate-700 hover:bg-slate-100 active:bg-slate-200"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={isManual ? snapFollow : showOverview}
          className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-2 text-xs font-bold text-slate-800 shadow-md ring-1 ring-slate-200 transition hover:bg-slate-50 active:scale-95"
        >
          {isManual ? (
            <>
              <Navigation className="h-3.5 w-3.5 text-sky-600" />
              <span>跟隨棋子</span>
            </>
          ) : (
            <>
              <MapIcon className="h-3.5 w-3.5 text-emerald-600" />
              <span>地圖總覽</span>
            </>
          )}
        </button>
      </div>

      {/* 階段提示 */}
      <div className="pointer-events-none absolute left-3 top-3 z-[900] rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm ring-1 ring-slate-200/80">
        {focusTile.stage <= 2
          ? '🏫 中學階段（中三至 DSE）'
          : focusTile.stage === 3
          ? '🎓 升學與職專分流'
          : '🏙️ 職場大道'}
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 z-[900] flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] text-slate-500 shadow-sm">
        <CalendarCheck className="h-3.5 w-3.5" /> 拖曳移動・滾輪／雙指縮放・點擊格子看說明
      </div>
    </div>
  );
}

function TreeSprite() {
  return (
    <svg width="44" height="54" viewBox="0 0 44 54" className="drop-shadow-sm">
      <ellipse cx="22" cy="49" rx="12" ry="4" fill="rgba(15,23,42,0.16)" />
      <rect x="19" y="34" width="6" height="15" rx="2" fill="#92400e" />
      <circle cx="22" cy="24" r="15" fill="#22c55e" stroke="#14532d" strokeWidth="2" />
      <circle cx="15" cy="20" r="8" fill="#4ade80" opacity="0.65" />
      <circle cx="28" cy="27" r="7" fill="#16a34a" opacity="0.45" />
    </svg>
  );
}
