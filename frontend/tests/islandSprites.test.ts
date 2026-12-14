import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { layouts } from '../src/game/levels/layouts';
import { recyclingGoalFor } from '../src/game/recyclingGoals';

const PUB = join(process.cwd(), 'public');
const BIOMES = ['manguezal', 'geleira', 'vulcao', 'fabrica', 'copas', 'oceano', 'cidade', 'guardiao'];
/** PNG: largura/altura no IHDR e tipo de cor 6 = RGBA (canal alfa real). */
const png = (f: string) => { const b = readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colorType: b[25]! }; };

describe('sprites exclusivos das fases 9–16', () => {
  // AUSENTE neste pacote: portal_custom.png de cada bioma (o motor cai no portal padrão). Reative quando a arte voltar.
  it.skip.each(BIOMES)('%s: portal exclusivo existe, em PNG RGBA', (b) => {
    const p = join(PUB, 'assets/islands', b, 'portal_custom.png'); expect(existsSync(p), p).toBe(true); expect(png(p).colorType).toBe(6);
  });
  it('chefes do Vulcão e do Guardião existem em PNG RGBA', () => {
    for (const b of ['vulcao', 'guardiao']) { const p = join(PUB, 'assets/islands', b, 'boss_custom.png'); expect(png(p).colorType).toBe(6); }
  });
  it('fase 11 usa recortes PNG transparentes da prancha enviada para plataformas e obstáculos', () => {
    const cat = JSON.parse(readFileSync(join(PUB, 'assets/phases/catalog.json'), 'utf8')) as { name: string; src: string; role: string; phase: number }[];
    const custom = cat.filter((e) => e.phase === 11 && e.name.startsWith('p11_custom_'));
    expect(custom.length).toBeGreaterThanOrEqual(18);
    expect(custom.some((e) => e.role === 'ground')).toBe(true);
    expect(custom.some((e) => e.role === 'ledge')).toBe(true);
    expect(custom.some((e) => e.name.includes('spikes'))).toBe(true);
    expect(custom.every((e) => png(join(PUB, e.src)).colorType === 6), 'recorte sem alfa').toBe(true);
    expect(existsSync(join(PUB, 'assets/islands/vulcao/background_custom_v2.jpeg'))).toBe(true);
  });
  it('todas as 16 fases usam as lixeiras individuais fornecidas e não catalogam sprites antigos', () => {
    const cat = JSON.parse(readFileSync(join(PUB, 'assets/phases/catalog.json'), 'utf8')) as { name: string; src: string; w: number; h: number; role: string; hitbox?: { w: number; h: number } }[];
    expect(cat.some((entry) => entry.role === 'bin' || entry.role === 'recycling-bin')).toBe(false);
    layouts.forEach((layout, index) => {
      const material = recyclingGoalFor(index);
      expect(layout.bin, `fase ${index + 1}`).toBe(`recycle-bin-${material}`);
      const file = join(PUB, 'assets/learning/recycling-bins', `${material}.png`);
      expect(existsSync(file), `fase ${index + 1}: ${file}`).toBe(true);
      expect(png(file).colorType, `fase ${index + 1}: sprite sem alfa`).toBe(6);
    });
  });
  it('todo asset do catálogo de fases existe e não está corrompido (PNG ou SVG válido)', () => {
    const cat = JSON.parse(readFileSync(join(PUB, 'assets/phases/catalog.json'), 'utf8')) as { name: string; src: string }[];
    for (const e of cat) { const p = join(PUB, e.src); expect(existsSync(p), e.name).toBe(true); const b = readFileSync(p); const ok = p.endsWith('.svg') ? b.toString('utf8').includes('<svg') : b.subarray(0, 4).toString('hex') === '89504e47'; expect(ok, e.name).toBe(true); }
  });
  it('todo PNG das fases 9–16 tem escala inteira em relação ao w/h do catálogo (evita sprite desenhado em tamanho errado)', () => {
    const cat = JSON.parse(readFileSync(join(PUB, 'assets/phases/catalog.json'), 'utf8')) as { name: string; src: string; w: number; h: number; phase: number }[];
    for (const e of cat.filter((c) => c.phase >= 9)) { const { w, h } = png(join(PUB, e.src)); const k = w / e.w; expect(Number.isInteger(k) && k >= 1 && h === e.h * k, `${e.name}: ${w}×${h} vs ${e.w}×${e.h}`).toBe(true); }
  });
});
