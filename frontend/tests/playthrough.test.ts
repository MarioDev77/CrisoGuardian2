// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { Engine } from '../src/game/engine';
import { Assets } from '../src/game/assets';
import { layouts } from '../src/game/levels/layouts';
import { recyclingGoalFor } from '../src/game/recyclingGoals';

class FakeAssets {
  scenes = new Map(); tiles = new Map(); meta = {}; geyserAnimation = { width: 1024, height: 1024 };
  size() { return { w: 48, h: 40 }; }
  src() { return null; } has() { return true; }
  draw() { /* no-op */ } region() { /* no-op */ }
}
interface Internals { update(dt: number): void; recycleGoalComplete(): boolean; missionWasteRequired: Set<string>; bins: { sprite: string }[]; p: { x: number; y: number; w: number; h: number; hp: number; maxHp: number; shield: number; inv: number; onGround: boolean; vx: number; dieT: number }; enemies: unknown[]; world: { width: number; goal: { x: number }; bins: { x:number;y:number }[]; waste: {x:number;y:number;type:string}[]; decor: {x:number;y:number;tile:string;scale:number;hazard:boolean;hazardType?:string}[]; ladders: { x: number; y: number; w: number; h: number }[]; surfaces: { x: number; w: number; top: number; kind:string; solid: boolean }[] }; boss: { state: string } | null; ended: boolean; deliveries: { id:string; material:string }[]; setControl(c: string, v: boolean): void; keys: Record<string, boolean> }

function makeEngine(level: number, done: { won: boolean; lost: boolean }) {
  const canvas = document.createElement('canvas');
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() { /* */ } }), set: () => true });
  (canvas as unknown as { getContext: () => unknown }).getContext = () => ctx;
  vi.stubGlobal('ResizeObserver', class { observe() { /* */ } disconnect() { /* */ } });
  return new Engine(canvas, new FakeAssets() as unknown as Assets, level, { onWin: () => { done.won = true; }, onLose: () => { done.lost = true; } }) as unknown as Internals;
}

describe('layouts', () => {
  it('has 16 missions with continuous ground at both mirror seams', () => {
    expect(layouts).toHaveLength(16);
    for (const l of layouts) {
      const g = (l.parts ? l.parts.flatMap((q) => q.surfaces) : l.surfaces).filter((s) => s.kind === 'ground');
      expect(g.length, l.id).toBeGreaterThan(0);
      if (!['river-02', 'beach-05'].includes(l.id)) expect(g.some((s) => s.x === 0) && g.some((s) => s.x + s.w >= 357), l.id).toBe(true);
    }
  });
  it('each phase declares and spawns only its one target material', () => {
    layouts.forEach((layout, index) => {
      expect(layout.materials, `fase ${index + 1}`).toEqual([recyclingGoalFor(index)]);
      const e = makeEngine(index, { won: false, lost: false });
      expect(e.world.waste.length, `fase ${index + 1}`).toBeGreaterThan(0);
      expect(e.world.waste.every((item) => item.type === recyclingGoalFor(index)), `fase ${index + 1}`).toBe(true);
      expect(e.world.waste.every((item) => e.world.surfaces.some((surface) => surface.kind === 'ground' && item.x >= surface.x && item.x <= surface.x + surface.w && Math.abs(item.y + 44 - surface.top) < 1)), `fase ${index + 1} materials remain reachable on the main path: ${JSON.stringify(e.world.waste)}`).toBe(true);
    });
  });
  it('places every recycling bin on open ground rather than below a platform', () => {
    layouts.forEach((_, index) => {
      const e = makeEngine(index, { won: false, lost: false });
      expect(e.world.bins.length, `fase ${index + 1}`).toBeGreaterThan(0);
      for (const bin of e.world.bins) {
        expect(e.world.surfaces.some((surface) => surface.kind === 'ground' && Math.abs(surface.top - bin.y) < 1 && bin.x > surface.x && bin.x < surface.x + surface.w), `fase ${index + 1} bin ground`).toBe(true);
        expect(e.world.surfaces.some((surface) => surface.kind !== 'ground' && surface.x < bin.x + 55 && surface.x + surface.w > bin.x - 55 && surface.top < bin.y && surface.top > bin.y - 150), `fase ${index + 1} bin clearance`).toBe(false);
      }
    });
  });
  it('uses the provided individual material bin throughout every phase', () => {
    layouts.forEach((_, index) => {
      const e = makeEngine(index, { won: false, lost: false });
      expect(e.bins.length, `fase ${index + 1}`).toBeGreaterThan(0);
      expect(e.bins.every((bin) => bin.sprite === `recycle-bin-${recyclingGoalFor(index)}`), `fase ${index + 1}`).toBe(true);
      expect(layouts[index]!.bin, `fase ${index + 1} layout bin`).toBe(`recycle-bin-${recyclingGoalFor(index)}`);
      expect(layouts[index]!.bin, `fase ${index + 1} must not reference legacy bin art`).not.toMatch(/^p\d+_bin$/);
    });
  });
  it('fase 11 has small, jumpable ground gaps and stepped player platforms', () => {
    const e = makeEngine(10, { won: false, lost: false });
    const parts = layouts[10]!.parts!;
    expect(parts).toHaveLength(5);
    for (const part of parts) {
      const ground = part.surfaces.filter((surface) => surface.kind === 'ground').sort((a, b) => a.x - b.x);
      for (let i = 1; i < ground.length; i++) expect(ground[i]!.x - ground[i - 1]!.x - ground[i - 1]!.w).toBeLessThanOrEqual(45);
      const platforms = part.surfaces.filter((surface) => surface.kind !== 'ground');
      expect(platforms.length).toBeGreaterThan(0);
      expect(Math.max(...platforms.map((surface) => 220 - surface.y))).toBeLessThanOrEqual(70);
    }
    expect(e.world.decor.some((decoration) => decoration.hazard)).toBe(true);
  });
  it('fase 11 não esconde perigos atrás de plataformas e o gêiser avisa antes de causar dano', () => {
    const e = makeEngine(10, { won: false, lost: false });
    const hazards = e.world.decor.filter((d) => d.hazard);
    expect(hazards.length).toBeGreaterThan(0);
    for (const d of hazards) {
      const size = new FakeAssets().size(); const width = 138; const height = size.h * width / size.w;
      expect(e.world.surfaces.some((s) => s.kind !== 'ground' && s.x < d.x + width / 2 && s.x + s.w > d.x - width / 2 && s.top < d.y && s.top > d.y - height), `perigo ${d.tile} reposicionado fora da plataforma`).toBe(false);
      expect(e.world.decor.some((other) => !other.hazard && other.x + size.w * other.scale / 2 > d.x - width / 2 && other.x - size.w * other.scale / 2 < d.x + width / 2 && other.y > d.y - height && other.y - size.h * other.scale < d.y), `perigo ${d.tile} sem pedra à frente`).toBe(false);
    }
    const geyser = hazards.find((d) => d.hazardType === 'geyser');
    expect(geyser, JSON.stringify(hazards.map((d) => ({ tile:d.tile, x:Math.round(d.x) })))).toBeDefined();
    e.enemies = []; e.boss = null;
    for (const d of hazards) if (d.hazardType !== 'geyser') d.hazard = false;
    e.p.hp = 99; e.p.x = geyser!.x - e.p.w / 2 - 100; e.p.y = geyser!.y - e.p.h; e.p.onGround = true;
    for (let i = 0; i < 80; i++) e.update(1 / 60);
    expect(e.p.hp).toBe(99);
    e.p.x = geyser!.x - e.p.w / 2; e.p.y = geyser!.y - e.p.h; e.p.onGround = true; e.p.inv = 0;
    for (let i = 0; i < 30; i++) e.update(1 / 60);
    expect(e.p.hp).toBeLessThan(99);
  });
  it('blocks the portal until every mission item is delivered', () => {
    const e = makeEngine(0, { won: false, lost: false });
    expect(e.missionWasteRequired.size).toBeGreaterThan(1);
    expect(e.recycleGoalComplete()).toBe(false);
    const ids = [...e.missionWasteRequired];
    e.deliveries = ids.slice(0, -1).map((id) => ({ id, material: recyclingGoalFor(0) }));
    expect(e.recycleGoalComplete()).toBe(false);
    e.deliveries.push({ id: ids.at(-1)!, material: recyclingGoalFor(0) });
    expect(e.recycleGoalComplete()).toBe(true);
  });
  it('nenhuma fase configura inimigos voadores', () => {
    layouts.forEach((layout, index) => expect(layout.flyers, `fase ${index + 1}`).toEqual([]));
  });
});

describe('bot playthrough (jump arcs, ladders, gaps)', () => {
  layouts.forEach((l, idx) => {
    it(`${idx + 1}. ${l.name} can be crossed from start to goal`, () => {
      const done = { won: false, lost: false }; const e = makeEngine(idx, done);
      e.p.hp = 9999; e.p.maxHp = 9999; // test geometry, not combat
      e.deliveries = [...e.missionWasteRequired].map((id) => ({ id, material: recyclingGoalFor(idx) })); // o teste isola a geometria, com a meta desta fase já cumprida
      if (e.boss) e.boss.state = 'dead';
      let t = 0, stuckT = 0, lastX = e.p.x, jumpTimer = 0;
      while (t < 240 && !done.won) {
        const p = e.p; const k = e.keys;
        k.right = true; k.left = false; k.shoot = true;
        const ahead = p.x + p.w + 70; const ladder = e.world.ladders.find((s) => p.x + p.w > s.x && p.x < s.x + s.w);
        const floorAhead = e.world.surfaces.some((s) => ahead >= s.x && ahead <= s.x + s.w && s.top >= p.y + p.h - 90);
        jumpTimer -= 1 / 60;
        k.jump = p.onGround && (!floorAhead || stuckT > 0.25 || jumpTimer < 0);
        if (k.jump && jumpTimer < 0) jumpTimer = 0.9;
        k.up = !!ladder && stuckT > 0.35 && p.y + p.h > ladder.y + 4;
        stuckT = Math.abs(p.x - lastX) < 0.3 ? stuckT + 1 / 60 : 0; lastX = p.x;
        e.update(1 / 60); t += 1 / 60;
      }
      expect(done.won, `${l.name}: stuck at x=${Math.round(e.p.x)} of ${Math.round(e.world.width)} y=${Math.round(e.p.y)} t=${Math.round(t)}`).toBe(true);
    });
  });
});
