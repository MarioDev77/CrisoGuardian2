import type { Assets } from './assets';
import { layouts, SCENE_W, type EnemyKind, type Layout, type Material, type Surface } from './levels/layouts';
import type { Rect } from './entities';
import { recyclingGoalFor } from './recyclingGoals';

export const VIEW_W = 960;
export const VIEW_H = 600;

export interface WSurface { x: number; y: number; w: number; h: number; kind: Surface['kind']; tile: string; rows: number; solid: boolean; top: number }
export interface WLadder extends Rect { }
export interface WDecor { x: number; y: number; tile: string; scale: number; hazard: boolean; hazardType?: 'geyser' }
export interface Spawn<T> { x: number; y: number; type: T; minX?: number; maxX?: number }
export interface World {
  layout: Layout; index: number; scale: number; screenW: number; width: number; bottom: number;
  surfaces: WSurface[]; ladders: WLadder[]; decor: WDecor[];
  walkers: Spawn<EnemyKind>[]; flyers: Spawn<EnemyKind>[];
  waste: Spawn<Material>[]; coins: { x: number; y: number }[]; powers: Spawn<'escudo' | 'velocidade' | 'vida'>[];
  bins: { x: number; y: number }[]; goal: { x: number; y: number }; start: { x: number; y: number };
  bossAt: { x: number; y: number } | null;
}

function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}


/** Obstáculos que causam dano nas fases 9–16 (índices 8–15): sprites do catálogo `pNN_d_*` colocados no chão por `placeHazards`.
 *  `w` = largura em tela (px) desejada; os tiles alternam ao longo da fase. */
const ISLAND_HAZARDS: Record<number, { tiles: string[]; w: number; count: number }> = {
  8: { tiles: ['p09_d_espinhos', 'p09_d_estacas'], w: 140, count: 7 },
  9: { tiles: ['p10_d_espinhos'], w: 140, count: 7 },
  10: { tiles: ['p11_custom_spikes', 'p11_custom_lava_pool', 'p11_custom_geyser', 'p11_custom_spiked_ball', 'p11_custom_saw', 'p11_custom_fireball', 'p11_custom_rock', 'p11_custom_flail', 'p11_custom_flame', 'p11_custom_lava_rock', 'p11_custom_vine'], w: 138, count: 9 },
  11: { tiles: ['p12_d_espinhos'], w: 140, count: 7 },
  12: { tiles: ['p13_d_estacas', 'p13_d_estacas'], w: 110, count: 7 },
  13: { tiles: ['p14_d_coral3'], w: 100, count: 7 },
  14: { tiles: ['p15_d_espinhos'], w: 140, count: 7 },
  15: { tiles: ['p16_d_espinhos'], w: 140, count: 7 },
};

/** Espalha obstáculos perigosos sobre chão aberto, sem os esconder atrás de plataformas ou decoração. */
function placeHazards(w: { index: number; scale: number; goal: { x: number }; start: { x: number }; bins: { x: number }[]; bossAt: { x: number } | null; decor: WDecor[]; surfaces: WSurface[] }, assets: Assets, rnd: () => number): void {
  const cfg = ISLAND_HAZARDS[w.index]; if (!cfg) return;
  const grounds = w.surfaces.filter((g) => g.kind === 'ground' && g.w >= 220 && g.x + g.w > 560 && g.x < w.goal.x - 380).sort((a, b) => a.x - b.x);
  if (!grounds.length) return;
  const crates = w.surfaces.filter((c) => c.kind === 'crates');
  // Várias posições candidatas por trecho permitem desviar de pedras e plataformas sem deixar o perigo escondido.
  const cands: { x: number; top: number }[] = [];
  for (const g of grounds) {
    const half = cfg.w / 2 + 45, lo = Math.max(g.x + half, 520), hi = Math.min(g.x + g.w - half, w.goal.x - 380);
    for (let x = lo; x <= hi; x += 160) cands.push({ x: Math.min(hi, Math.max(lo, x + (rnd() - 0.5) * 48)), top: g.top });
  }
  let placed = 0;
  for (const c of cands) {
    if (placed >= cfg.count) break;
    const tile = cfg.tiles[placed % cfg.tiles.length]!, sz = assets.size(tile); if (!sz.w) continue;
    const x = c.x;
    if (w.bossAt && Math.abs(x - w.bossAt.x) < 420) continue;
    if (w.bins.some((b) => Math.abs(b.x - x) < 170)) continue;
    if (w.decor.some((d) => d.hazard && Math.abs(d.x - x) < 260)) continue;
    const imageH = sz.h * cfg.w / sz.w;
    const coveredByPlatform = w.surfaces.some((surface) => surface.kind !== 'ground'
      && surface.x < x + cfg.w / 2 && surface.x + surface.w > x - cfg.w / 2
      && surface.top < c.top && surface.top > c.top - imageH);
    const hiddenByDecor = w.decor.some((d) => {
      const ds = assets.size(d.tile), dw = ds.w * d.scale, dh = ds.h * d.scale;
      return d.x + dw / 2 > x - cfg.w / 2 && d.x - dw / 2 < x + cfg.w / 2
        && d.y > c.top - imageH && d.y - dh < c.top;
    });
    if (coveredByPlatform || hiddenByDecor || crates.some((cr) => x + cfg.w / 2 + 40 > cr.x && x - cfg.w / 2 - 40 < cr.x + cr.w && cr.y < c.top + 4 && cr.y > c.top - 260)) continue;
    w.decor.push({ x, y: c.top, tile, scale: cfg.w / sz.w, hazard: true, ...(tile === 'p11_custom_geyser' ? { hazardType: 'geyser' as const } : {}) }); placed++;
  }
}

/** Builds the world: the scene art is repeated and mirrored every other screen so geometry always lines up. */
export function buildWorld(index: number, assets: Assets): World {
  const layout = layouts[index] ?? layouts[0]!;
  const rnd = mulberry32(index * 7919 + 13);
  const s = VIEW_H / layout.sceneH;
  const screenW = SCENE_W * s;
  const width = screenW * layout.screens;
  const surfaces: WSurface[] = [];
  const ladders: WLadder[] = [];
  const decor: WDecor[] = [];

  for (let k = 0; k < layout.screens; k++) {
    // com `parts`, cada tela é um trecho diferente (A, B, C…) e não é espelhada
    const part = layout.parts ? layout.parts[k % layout.parts.length]! : layout;
    const flip = !layout.parts && k % 2 === 1;
    const mx = (x: number, w: number) => k * screenW + (flip ? screenW - (x + w) * s : x * s);
    for (const sf of part.surfaces) {
      const x = mx(sf.x, sf.w); const w = sf.w * s; const y = sf.y * s;
      if (sf.kind === 'crates') {
        const src = assets.size(sf.tile); const ch = src.h * (w / Math.max(1, src.w)); const rows = sf.rows ?? 1;
        surfaces.push({ x, y: y - ch * rows, w, h: ch * rows, kind: 'crates', tile: sf.tile, rows, solid: true, top: y - ch * rows });
      } else if (sf.kind === 'ground') {
        surfaces.push({ x, y, w, h: VIEW_H - y + 200, kind: 'ground', tile: sf.tile, rows: 1, solid: true, top: y });
      } else {
        const src = assets.size(sf.tile); const th = sf.kind === 'bridge' ? 14 : Math.max(18, Math.round(src.h * 0.55 * s));
        surfaces.push({ x, y, w, h: th, kind: sf.kind, tile: sf.tile, rows: 1, solid: false, top: y });
      }
    }
    for (const l of part.ladders) ladders.push({ x: mx(l.x, 0) - 22, y: l.top * s, w: 44, h: (l.bottom - l.top) * s });
    for (const d of part.decor) decor.push({ x: mx(d.x, 0), y: d.y * s, tile: d.tile, scale: (d.scale ?? 1) * s, hazard: !!d.hazard });
  }

  // merge abutting ground/plat pieces that share height & tile (mirror seams) so no visible join remains
  surfaces.sort((a, b) => a.x - b.x);
  const merged: WSurface[] = [];
  for (const sf of surfaces) {
    const prev = [...merged].reverse().find((m) => m.kind === sf.kind && m.tile === sf.tile && Math.abs(m.y - sf.y) < 1 && sf.kind !== 'crates' && Math.abs(m.x + m.w - sf.x) < 2);
    if (prev) prev.w = sf.x + sf.w - prev.x; else merged.push({ ...sf });
  }

  const topAt = (x: number): number => {
    let best = VIEW_H;
    for (const m of merged) if (m.kind === 'ground' && x >= m.x && x <= m.x + m.w) best = Math.min(best, m.top);
    return best;
  };
  const grounds = merged.filter((m) => m.kind === 'ground');
  const start = { x: 120, y: topAt(120) };

  // goal at the end of the last screen
  const goalX = width - 180; const goal = { x: goalX, y: topAt(goalX) };

  const walkers: Spawn<EnemyKind>[] = []; const flyers: Spawn<EnemyKind>[] = []; const waste: Spawn<Material>[] = [];
  const coins: { x: number; y: number }[] = []; const powers: World['powers'] = []; const bins: { x: number; y: number }[] = [];
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)]!;
  const bossAt = layout.boss ? { x: width - 640, y: topAt(width - 640) } : null;

  /** Faixa de patrulha de um bicho: a superfície inteira (margem de 6px) + vizinhas coladas que ele consegue pisar (degrau pequeno). */
  const walkSpan = (sf: WSurface): [number, number] => {
    const solid = sf.kind === 'ground'; const cand = merged.filter((m) => m.kind === sf.kind);
    const ok = (from: WSurface, to: WSurface) => solid ? (to.top - from.top <= 10 && from.top - to.top <= 14) : Math.abs(to.top - from.top) < 3;
    let lo = sf.x, hi = sf.x + sf.w, r = sf, l = sf;
    for (let i = 0; i < 8; i++) { const n = cand.find((m) => m !== r && Math.abs(m.x - hi) <= 4 && ok(r, m)); if (!n) break; r = n; hi = n.x + n.w; }
    for (let i = 0; i < 8; i++) { const n = cand.find((m) => m !== l && Math.abs(m.x + m.w - lo) <= 4 && ok(l, m)); if (!n) break; l = n; lo = n.x; }
    return [Math.max(0, lo + 6), Math.min(width, hi - 6)];
  };

  for (const sf of merged) {
    if (sf.kind === 'crates') continue;
    const top = sf.top; const cx = sf.x + sf.w / 2;
    const nearStart = sf.x + sf.w < 520; const nearGoal = sf.x > width - 420;
    // coins in a row above surface
    const n = Math.max(2, Math.min(7, Math.floor(sf.w / 120)));
    for (let i = 0; i < n; i++) {
      const x = sf.x + sf.w * ((i + 1) / (n + 1)); const arc = Math.sin(((i + 1) / (n + 1)) * Math.PI) * 24;
      if (sf.kind === 'ground' && sf.w > 700 && i % 2) continue;
      coins.push({ x, y: top - 56 - arc });
    }
    // waste items
    // Os itens obrigatórios da missão ficam no caminho principal, acessível pelo chão.
    // Plataformas continuam úteis para moedas e exploração, sem esconder o objetivo educativo.
    const wn = sf.kind === 'ground' ? (sf.w > 700 ? Math.floor(sf.w / 380) : sf.w > 70 ? 1 : 0) : 0;
    for (let i = 0; i < wn; i++) {
      const candidate = sf.x + sf.w * ((i + 0.5) / wn) + (rnd() - 0.5) * 60;
      const x = Math.max(sf.x + 18, Math.min(sf.x + sf.w - 18, candidate));
      if (nearStart && sf.kind === 'ground' && x < 380) continue;
      waste.push({ x, y: top - 44, type: recyclingGoalFor(index) });
    }
    // walkers on wide surfaces
    if (!nearStart && !nearGoal && sf.w > 150 && layout.walkers.length) {
      const k = cx / screenW;
      const [lo, hi] = walkSpan(sf);
      // caixas sobre o chão cortam a superfície: o bicho patrulha o maior trecho livre entre elas (sem bater nem tremer)
      const crates = merged.filter((c) => c.kind === 'crates' && c.x < hi && c.x + c.w > lo && Math.abs(c.top + c.h - sf.top) < 8).sort((a, b) => a.x - b.x);
      const segs: [number, number][] = []; let cut = lo;
      for (const c of crates) { if (c.x - 4 > cut) segs.push([cut, c.x - 4]); cut = Math.max(cut, c.x + c.w + 4); }
      if (hi > cut) segs.push([cut, hi]);
      const [a, b] = segs.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0] ?? [lo, hi];
      // (mantém o sorteio idêntico ao original: a chance menor só descarta o bicho, não muda os números sorteados depois)
      const roll = rnd(); const orig = 0.38 + 0.07 * k;
      if (roll < orig) {
        const xr = rnd(); const type = pick(layout.walkers);
        if (b - a >= 150 && roll < orig * (b - a < 260 ? 0.5 : 1)) walkers.push({ x: Math.max(a + 40, Math.min(b - 40, (a + b) / 2 + (xr - 0.5) * (b - a) * 0.3)), y: top, type, minX: a, maxX: b });
      }
      if (sf.w > 600 && rnd() < 0.7) { const xr = rnd(); walkers.push({ x: Math.max(a + 40, Math.min(b - 40, a + (b - a) * (0.25 + xr * 0.5))), y: top, type: pick(layout.walkers), minX: a, maxX: b }); }
      // chão muito longo (fases 7 e 8): mais bichos espalhados, cada um com seu trecho de ~800px (compensa as plataformas minúsculas que ficaram sem bicho; sem sorteio extra)
      if (b - a > 1400) {
        const extras = Math.floor((b - a) / 700) - 2;
        for (let i = 0; i < extras; i++) {
          const x = a + (b - a) * ((i + 1) / (extras + 1));
          if (x < 700 || x > width - 900) continue;
          walkers.push({ x, y: top, type: layout.walkers[(i + index) % layout.walkers.length]!, minX: Math.max(a, x - 400), maxX: Math.min(b, x + 400) });
        }
      }
    }
  }
  // A missão precisa estar disponível antes da primeira lixeira, sem depender de sorteios.
  const startGround = grounds.find((ground) => start.x >= ground.x && start.x <= ground.x + ground.w);
  const firstWasteX = startGround ? Math.max(startGround.x + 18, Math.min(startGround.x + startGround.w - 18, start.x + 190)) : start.x + 190;
  waste.push({ x: firstWasteX, y: start.y - 44, type: recyclingGoalFor(index) });
  // flyers
  // checkpoint bins at the middle of widest ground on screens 1..3
  for (let k = 1; k < layout.screens - 1; k++) {
    const inScreen = grounds.filter((g) => g.x < (k + 1) * screenW && g.x + g.w > k * screenW);
    const goalBin = `recycle-bin-${recyclingGoalFor(index)}`;
    // Layout bin keys are also the supplied mission sprites; old phase-bin art is never used for sizing.
    const logicalBin = assets.size(goalBin).w ? assets.size(goalBin) : { w: 40, h: 48 };
    const half = Math.max(36, logicalBin.w * s * 0.95 / 2 + 12);
    const clearance = Math.max(150, logicalBin.h * s * 1.8);
    const want = k * screenW + screenW * 0.5;
    const candidates = inScreen.flatMap((g) => {
      const lo = Math.max(g.x + half, k * screenW + half);
      const hi = Math.min(g.x + g.w - half, (k + 1) * screenW - half);
      if (lo > hi) return [];
      const xs: number[] = [];
      for (let x = lo; x <= hi; x += 24) xs.push(x);
      xs.push(Math.max(lo, Math.min(hi, want)));
      return xs.map((x) => ({ x, y: g.top, distance: Math.abs(x - want) }));
    }).sort((a, b) => a.distance - b.distance);
    const clear = candidates.find((p) => !merged.some((surface) => surface.kind !== 'ground'
      && surface.x < p.x + half + 12 && surface.x + surface.w > p.x - half - 12
      && surface.top < p.y && surface.top > p.y - clearance));
    if (clear) bins.push({ x: clear.x, y: clear.y });
  }
  // power-ups
  const plats = merged.filter((m) => m.kind !== 'ground' && m.kind !== 'crates');
  (['escudo', 'vida', 'velocidade'] as const).forEach((type, i) => {
    const k = i + 1; const cand = plats.filter((p) => p.x > k * screenW && p.x < (k + 1) * screenW);
    const p = cand.length ? pick(cand) : null;
    if (p) powers.push({ x: p.x + p.w / 2, y: p.top - 52, type }); else powers.push({ x: k * screenW + screenW / 2, y: topAt(k * screenW + screenW / 2) - 52, type });
  });

  placeHazards({ index, scale: s, goal, start, bins, bossAt, decor, surfaces: merged }, assets, rnd);
  return { layout, index, scale: s, screenW, width, bottom: VIEW_H, surfaces: merged, ladders, decor, walkers, flyers, waste, coins, powers, bins, goal, start, bossAt };
}
