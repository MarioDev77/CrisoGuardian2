/** Leitura de controles de videogame (Gamepad API). Funções puras + mapeamento salvo no aparelho. */
export type PadAction = 'left' | 'right' | 'up' | 'down' | 'jump' | 'shoot' | 'special' | 'pause';
export type PadState = Record<PadAction | 'confirm' | 'back', boolean>;
export type Remappable = 'jump' | 'shoot' | 'special' | 'pause';
export type PadMap = Record<Remappable, number[]>;
/** Índices do layout padrão: 0 baixo, 1 direita, 2 esquerda, 3 cima, 5/7 ombro direito, 9 Start. */
export const DEFAULT_MAP: PadMap = { jump: [0], shoot: [2, 5, 7], special: [3, 1], pause: [9] };
const KEY = 'crisoguardian-gamepad-v1';

export function loadMap(): PadMap {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as PadMap | null;
    if (raw && (Object.keys(DEFAULT_MAP) as Remappable[]).every((a) => Array.isArray(raw[a]) && raw[a].every(Number.isInteger))) return raw;
  } catch { /* ignore */ }
  return DEFAULT_MAP;
}
export function saveMap(map: PadMap): void { try { localStorage.setItem(KEY, JSON.stringify(map)); } catch { /* ignore */ } }

export const pressedButtons = (p: Gamepad): number[] => p.buttons.flatMap((b, i) => (b.pressed || b.value > 0.5 ? [i] : []));

export function readPad(p: Gamepad, map: PadMap): PadState {
  const on = new Set(pressedButtons(p));
  const std = p.mapping === 'standard';
  let x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
  let left = x < -0.35, right = x > 0.35, up = y < -0.6, down = y > 0.6;
  if (std || p.buttons.length > 15) { up ||= on.has(12); down ||= on.has(13); left ||= on.has(14); right ||= on.has(15); }
  if (!std) {
    // controles genéricos: o direcional costuma vir em um par de eixos (6/7)
    x = p.axes[6] ?? 0; y = p.axes[7] ?? 0;
    left ||= x < -0.5; right ||= x > 0.5; up ||= y < -0.5; down ||= y > 0.5;
    // ...ou em um único eixo "hat" (9): -1 = cima, girando em passos de 2/7; parado fica fora de [-1, 1]
    const hat = p.axes[9];
    if (hat !== undefined && Math.abs(hat) <= 1.01 && Math.abs(hat) > 0.05) {
      const d = Math.round((hat + 1) * 3.5) % 8;
      up ||= d === 7 || d <= 1; right ||= d >= 1 && d <= 3; down ||= d >= 3 && d <= 5; left ||= d >= 5;
    }
  }
  const any = (list: number[]) => list.some((i) => on.has(i));
  return { left, right, up, down, jump: any(map.jump), shoot: any(map.shoot), special: any(map.special), pause: any(map.pause), confirm: any(map.jump), back: on.has(1) };
}

export function padLabels(id: string, map: PadMap): Record<Remappable | 'back', string> {
  const s = id.toLowerCase();
  const names = /054c|playstation|dualsense|dualshock/.test(s) ? ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options']
    : /057e|nintendo|joy-con|pro controller/.test(s) ? ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+']
    : ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu'];
  const label = (list: number[]) => list.map((i) => names[i] ?? `Botão ${i + 1}`).join(' ou ');
  return { jump: label(map.jump), shoot: label(map.shoot), special: label(map.special), pause: label(map.pause), back: names[1]! };
}

/** O que a tela de jogo expõe para o controle. */
export interface GameTarget { playing: () => boolean; set: (c: Exclude<PadAction, 'pause'>, v: boolean) => void; pause: (v?: boolean) => void }
let target: GameTarget | null = null;
export const getGameTarget = () => target;
export function setGameTarget(t: GameTarget): () => void { target = t; return () => { if (target === t) target = null; }; }
