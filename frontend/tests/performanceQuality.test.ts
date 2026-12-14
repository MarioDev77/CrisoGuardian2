import { describe, expect, it } from 'vitest';
import { QUALITY } from '../src/app/settings';

describe('qualidade gráfica x desempenho', () => {
  it('a qualidade Alta usa a resolução nativa da tela (até 2x), sem reduzir a imagem', () => {
    expect(QUALITY.high.cap).toBeGreaterThanOrEqual(2);
    expect(QUALITY.medium.cap).toBeLessThan(QUALITY.high.cap);
    expect(QUALITY.low.cap).toBeGreaterThanOrEqual(1);
  });
});
