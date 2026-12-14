import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(__dirname, '../public/assets/characters');
const ANIMS = ['idle','walk','run','jump','fall','land','crouch','hurt','attack','death'];
describe.each(['crisomer','quisogril'])('sprites novos %s', (folder) => {
  const meta = JSON.parse(readFileSync(resolve(root, folder, 'sprites.json'), 'utf8'));
  it('tem todas as animações, frames existentes e dentro do spritesheet', () => {
    expect(existsSync(resolve(root, folder, 'spritesheet.png'))).toBe(true);
    const sheet = readFileSync(resolve(root, folder, 'spritesheet.png')); const W = sheet.readUInt32BE(16), H = sheet.readUInt32BE(20);
    for (const a of ANIMS) {
      expect(meta.animations[a]?.frames.length, a).toBeGreaterThan(0);
      for (const f of meta.animations[a].frames) { expect(meta.frames[f], f).toBeTruthy(); const r = meta.frames[f]; expect(r.x + r.w, f).toBeLessThanOrEqual(W); expect(r.y + r.h, f).toBeLessThanOrEqual(H); }
    }
    expect(meta.animations.attack.frames).toHaveLength(4);
    expect(meta.animations.death.frames).toHaveLength(4);
  });
});

describe('atlas do chefão Grande Lixo', () => {
  const folder = 'grande_lixo';
  const meta = JSON.parse(readFileSync(resolve(root, folder, 'sprites.json'), 'utf8'));
  it('usa PNG RGBA 4×4 e fornece poses para os estados do boss', () => {
    const path = resolve(root, folder, 'spritesheet.png');
    expect(existsSync(path)).toBe(true);
    const sheet = readFileSync(path);
    expect(sheet.readUInt32BE(16)).toBe(1536); expect(sheet.readUInt32BE(20)).toBe(1024);
    expect(sheet[25]).toBe(6); // PNG truecolor + alpha
    for (const anim of ['idle','walk','windup','attack1','attack2','recover','hurt','die']) {
      expect(meta.animations[anim]?.frames.length, anim).toBeGreaterThan(0);
      for (const key of meta.animations[anim].frames) {
        const frame = meta.frames[key]; expect(frame, key).toBeTruthy();
        expect(frame.x + frame.w).toBeLessThanOrEqual(1536); expect(frame.y + frame.h).toBeLessThanOrEqual(1024);
      }
    }
    expect(meta.animations.idle.frames).toHaveLength(4);
    expect(meta.animations.walk.frames).toHaveLength(4);
    expect(meta.animations.die.frames).toHaveLength(4);
    const projectilePath = resolve(root, folder, 'projectiles.png'); expect(existsSync(projectilePath)).toBe(true);
    const projectiles = readFileSync(projectilePath);
    expect(projectiles.readUInt32BE(16)).toBe(2172); expect(projectiles.readUInt32BE(20)).toBe(724); expect(projectiles[25]).toBe(6);
  });
});
