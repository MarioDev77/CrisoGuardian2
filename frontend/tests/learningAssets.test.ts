import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const assets = resolve(process.cwd(), 'public/assets/learning');
const png = (file: string) => readFileSync(resolve(assets, file));

describe('assets educativos gerados', () => {
  it('mantém as cartelas dos companheiros em PNG RGBA 4×4', () => {
    for (const file of ['turtle-companion.png', 'macaw-companion.png']) {
      const data = png(file);
      expect(data.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(data.readUInt32BE(16)).toBe(1536);
      expect(data.readUInt32BE(20)).toBe(1024);
      expect(data[25]).toBe(6); // PNG truecolor com canal alfa.
    }
  });

  it('mantém a cartela 2×2 das lixeiras em PNG RGBA vertical', () => {
    const data = png('recycling-bins.png');
    expect(data.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(data.readUInt32BE(16)).toBe(1024);
    expect(data.readUInt32BE(20)).toBe(1536);
    expect(data[25]).toBe(6);
  });

  it('inclui a arte gerada dos quatro coletores por cor em PNG RGBA', () => {
    const data = png('recycling-bin-colors.png');
    expect(data.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(data.readUInt32BE(16)).toBe(2048);
    expect(data.readUInt32BE(20)).toBe(508);
    expect(data[25]).toBe(6);
  });

  it('inclui os dez sprites individuais de lixeira com transparência alfa', () => {
    for (const material of ['papel', 'plastico', 'metal', 'vidro', 'fruta', 'restos', 'folhas', 'bateria', 'eletronico', 'tinta']) {
      const data = readFileSync(resolve(assets, 'recycling-bins', `${material}.png`));
      expect(data.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(data.readUInt32BE(16)).toBeGreaterThan(0);
      expect(data.readUInt32BE(20)).toBeGreaterThan(0);
      expect(data[25]).toBe(6);
    }
  });

  it('inclui o atlas real de resíduos em PNG RGBA 4×4', () => {
    const data = png('recycling-waste-sprites.png');
    expect(data.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(data.readUInt32BE(16)).toBe(1229);
    expect(data.readUInt32BE(20)).toBe(1280);
    expect(data[25]).toBe(6);
  });
});
