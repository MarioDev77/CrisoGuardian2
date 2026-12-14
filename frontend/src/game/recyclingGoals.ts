import type { Material } from './levels/layouts';

export interface RecyclingMission {
  material: Material;
  spriteIndex: number;
  name: string;
  lesson: string;
  canBecome: string;
  safety?: string;
}

/** Cada fase foca em um único objeto, ilustrado pelo atlas real recycling-waste-sprites.png. */
export const RECYCLING_MISSIONS: readonly RecyclingMission[] = [
  { material: 'plastico', spriteIndex: 0, name: 'Garrafa plástica (PET)', lesson: 'Esta garrafa é de plástico.', canBecome: 'Quando a coleta local aceita, o PET pode virar fibras para tecidos ou novas embalagens.' },
  { material: 'papel', spriteIndex: 4, name: 'Folha de papel', lesson: 'Papel limpo e seco pode ser separado para reciclagem.', canBecome: 'Ele pode virar papel reciclado. Papel engordurado ou muito sujo pode ter outro destino.' },
  { material: 'vidro', spriteIndex: 8, name: 'Garrafa de vidro', lesson: 'O vidro inteiro pode voltar à cadeia de reciclagem, se houver coleta na região.', canBecome: 'Pode virar uma nova embalagem de vidro.', safety: 'Nunca toque em vidro quebrado ou cortado. Afaste-se e chame um adulto.' },
  { material: 'metal', spriteIndex: 12, name: 'Lata de aço (ferro)', lesson: 'Esta lata é de aço, um metal que contém ferro.', canBecome: 'O metal separado pode virar novas peças ou embalagens, conforme a coleta local.' },
  { material: 'plastico', spriteIndex: 1, name: 'Frasco plástico', lesson: 'Embalagens plásticas podem ser feitas de tipos diferentes de plástico.', canBecome: 'Quando aceito pela coleta local, o material pode virar novas embalagens ou outros produtos.' },
  { material: 'papel', spriteIndex: 5, name: 'Jornal', lesson: 'Jornais limpos e secos podem ser separados do lixo comum.', canBecome: 'As fibras podem ser usadas para produzir papel reciclado. Confira a coleta da sua cidade.' },
  { material: 'vidro', spriteIndex: 10, name: 'Pote de vidro', lesson: 'Este pote está inteiro e pode seguir para a coleta de vidro onde ela existir.', canBecome: 'O vidro pode ser transformado em novas embalagens.', safety: 'Não pegue cacos nem vidro cortado. Chame um adulto para resolver com segurança.' },
  { material: 'metal', spriteIndex: 14, name: 'Lata de alumínio', lesson: 'Esta lata é de alumínio, um metal diferente do aço.', canBecome: 'O alumínio separado pode virar novas latas ou outros objetos de metal.' },
  { material: 'plastico', spriteIndex: 2, name: 'Pote plástico', lesson: 'Este pote é uma embalagem plástica.', canBecome: 'Se a coleta local aceitar esse tipo de plástico, ele pode virar uma nova embalagem ou outro produto.' },
  { material: 'papel', spriteIndex: 6, name: 'Caixa de papelão', lesson: 'Uma caixa limpa e seca é papelão.', canBecome: 'O papelão pode virar novas caixas e outros produtos de papel.' },
  { material: 'vidro', spriteIndex: 11, name: 'Garrafa de vidro âmbar', lesson: 'Esta garrafa inteira é de vidro.', canBecome: 'O vidro separado pode virar outra embalagem, conforme o sistema de coleta local.', safety: 'Nunca toque em vidro quebrado ou cortado. Afaste-se e chame um adulto.' },
  { material: 'metal', spriteIndex: 13, name: 'Lata de aço', lesson: 'Latas de conserva podem ser de aço, que contém ferro.', canBecome: 'O aço separado pode voltar como novas peças de metal.' },
  { material: 'plastico', spriteIndex: 3, name: 'Embalagem plástica flexível', lesson: 'Embalagens flexíveis nem sempre são aceitas na coleta de rua.', canBecome: 'Quando existe um ponto que aceita esse material, ele pode ser transformado em novos produtos.', safety: 'Confira a orientação local com um adulto antes de descartar.' },
  { material: 'papel', spriteIndex: 7, name: 'Papelão achatado', lesson: 'Papelão limpo e seco pode ser reaproveitado.', canBecome: 'Pode virar outras caixas e produtos de papel reciclado.' },
  { material: 'vidro', spriteIndex: 9, name: 'Garrafa de vidro transparente', lesson: 'Esta garrafa está inteira. Separe vidro apenas se a coleta local aceitar.', canBecome: 'Pode virar uma nova embalagem de vidro.', safety: 'Nunca toque em vidro quebrado ou cortado. Afaste-se e chame um adulto.' },
  { material: 'metal', spriteIndex: 15, name: 'Lata de alumínio', lesson: 'Esta embalagem é de alumínio.', canBecome: 'O alumínio pode voltar como novas latas e outros objetos metálicos, conforme a coleta local.' },
];

export const RECYCLING_GOALS: readonly Material[] = RECYCLING_MISSIONS.map((mission) => mission.material);

export const MATERIAL_LABELS: Readonly<Record<Material, string>> = {
  papel: 'papel e papelão', plastico: 'plástico', metal: 'metal', vidro: 'vidro', fruta: 'casca de fruta',
  restos: 'resíduo orgânico', folhas: 'folhas', bateria: 'bateria', tinta: 'tinta', eletronico: 'eletrônico',
};

export function recyclingMissionFor(level: number): RecyclingMission {
  return RECYCLING_MISSIONS[level] ?? RECYCLING_MISSIONS[0]!;
}

export function recyclingGoalFor(level: number): Material { return recyclingMissionFor(level).material; }
