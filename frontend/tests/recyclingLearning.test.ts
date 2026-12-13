import { describe, expect, it } from 'vitest';
import { recyclingChallengeFor, recyclingTipFor } from '../src/game/recyclingLearning';

describe('dicas socioambientais da coleta', () => {
  it('dá uma orientação curta para cada material recuperável', () => {
    for (const material of ['plastico', 'papel', 'vidro', 'metal']) {
      expect(recyclingTipFor(material).length).toBeLessThanOrEqual(45);
      expect(recyclingTipFor(material).length).toBeGreaterThan(10);
    }
  });

  it('encaminha resíduos especiais a pontos próprios e recomenda ajuda adulta', () => {
    expect(recyclingTipFor('bateria')).toMatch(/ponto especial/i);
    expect(recyclingTipFor('vidro')).toMatch(/adulto/i);
    expect(recyclingTipFor('tinta')).toMatch(/descarte especial/i);
  });

  it('usa uma mensagem segura para materiais não catalogados', () => {
    expect(recyclingTipFor('outro')).toMatch(/coleta local/i);
  });

  it('propõe uma escolha segura para vidro, pilhas, eletrônicos e tinta', () => {
    for (const material of ['vidro', 'bateria', 'eletronico', 'tinta']) {
      const challenge = recyclingChallengeFor(material);
      expect(challenge.material).toBe(material);
      expect(challenge.options[challenge.answer]).toMatch(/adulto|ponto adequado/i);
    }
  });

  it('ensina orgânicos e reforça que a orientação depende da coleta local', () => {
    const organic = recyclingChallengeFor('folhas');
    expect(organic.options[organic.answer]).toMatch(/compostagem|coleta/i);
    const recyclable = recyclingChallengeFor('plastico');
    expect(recyclable.options[recyclable.answer]).toMatch(/regras da região/i);
    expect(recyclable.feedback).toMatch(/podem variar/i);
  });
});
