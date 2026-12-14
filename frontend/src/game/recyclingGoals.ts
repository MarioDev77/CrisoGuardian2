import type { Material } from './levels/layouts';
import catalog from '../app/catalog-data.json';

/** Um resíduo-alvo por fase. A sequência visita todos os tipos e depois reforça o descarte especial. */
export const RECYCLING_GOALS = catalog.recyclingGoals as readonly Material[];

export const MATERIAL_LABELS: Readonly<Record<Material, string>> = {
  papel: 'papel', plastico: 'plástico', metal: 'metal', vidro: 'vidro', fruta: 'casca de fruta',
  restos: 'resíduo orgânico', folhas: 'folhas', bateria: 'bateria', tinta: 'tinta', eletronico: 'eletrônico',
};

export function recyclingGoalFor(level: number): Material { return RECYCLING_GOALS[level] ?? 'papel'; }
