/** Dicas curtas para a primeira coleta de cada material em uma fase. A aceitação varia por região. */
const MATERIAL_TIPS: Readonly<Record<string, string>> = {
  plastico: 'Plástico: veja a coleta local.',
  papel: 'Papel sujo pode ter outro destino.',
  vidro: 'Vidro: peça ajuda a um adulto.',
  metal: 'Metal: confira a coleta local.',
  fruta: 'Fruta pode virar composto.',
  restos: 'Orgânicos podem ter coleta própria.',
  folhas: 'Folhas podem virar composto.',
  bateria: 'Baterias vão a um ponto especial.',
  eletronico: 'Eletrônicos: procure um ponto especial.',
  tinta: 'Tinta exige descarte especial.',
};

export function recyclingTipFor(material: string): string {
  return MATERIAL_TIPS[material] ?? 'Separe por tipo; consulte a coleta local.';
}

export interface RecyclingChallenge {
  material: string;
  question: string;
  options: [string, string, string];
  answer: number;
  feedback: string;
}

const SPECIAL = new Set(['vidro', 'bateria', 'eletronico', 'tinta']);
const ORGANIC = new Set(['fruta', 'restos', 'folhas']);

/** Pequena decisão prática, sem depender de cores de lixeira nem de regras municipais específicas. */
export function recyclingChallengeFor(material: string): RecyclingChallenge {
  if (SPECIAL.has(material)) return {
    material, question: `Você encontrou ${material}. Qual é o próximo passo mais seguro?`,
    options: ['Levar com cuidado a um adulto e conferir o ponto adequado', 'Misturar com restos de comida', 'Colocar junto de qualquer material sem verificar'], answer: 0,
    feedback: 'Alguns materiais pedem cuidado ou ponto de coleta especial. Peça ajuda a um adulto e confira a orientação local.',
  };
  if (ORGANIC.has(material)) return {
    material, question: `Você encontrou ${material}. O que pode ser feito com esse resíduo?`,
    options: ['Misturar com pilhas e eletrônicos', 'Ver se há compostagem ou coleta de orgânicos na região', 'Deixar em um bueiro'], answer: 1,
    feedback: 'Restos orgânicos podem virar composto quando há compostagem disponível. A coleta varia de lugar para lugar.',
  };
  return {
    material, question: `Você encontrou ${material}. Como decidir o descarte correto?`,
    options: ['Misturar com restos de comida e pilhas', 'Descartar sem conferir se a região aceita', 'Conferir a coleta seletiva e as regras da região'], answer: 2,
    feedback: 'A coleta e as cores podem variar. Confira a orientação local e mantenha os materiais separados quando a coleta aceitar.',
  };
}
