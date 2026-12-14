import { describe, expect, it } from 'vitest';
import { recyclingChallengeFor, recyclingTipFor } from '../src/game/recyclingLearning';
import { RECYCLING_MISSIONS, recyclingMissionFor } from '../src/game/recyclingGoals';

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

  it('define 16 missões específicas com um sprite e uma lixeira compatível por fase', () => {
    expect(RECYCLING_MISSIONS).toHaveLength(16);
    expect(new Set(RECYCLING_MISSIONS.map((mission) => mission.spriteIndex)).size).toBe(16);
    expect(RECYCLING_MISSIONS.map((mission) => mission.material)).toEqual([
      'plastico', 'papel', 'vidro', 'metal', 'plastico', 'papel', 'vidro', 'metal',
      'plastico', 'papel', 'vidro', 'metal', 'plastico', 'papel', 'vidro', 'metal',
    ]);
    expect(recyclingMissionFor(2).safety).toMatch(/nunca toque em vidro quebrado ou cortado/i);
    expect(RECYCLING_MISSIONS.every((mission) => mission.canBecome.length > 20)).toBe(true);
  });
});
