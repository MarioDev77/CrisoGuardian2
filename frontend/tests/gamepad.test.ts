import { describe, expect, it } from 'vitest';
import { DEFAULT_MAP, padLabels, readPad } from '../src/app/gamepad';

const pad = (pressed: number[] = [], axes = [0, 0, 0, 0], mapping = 'standard', n = 17) =>
  ({ mapping, axes, buttons: Array.from({ length: n }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })) }) as unknown as Gamepad;

describe('controle de videogame', () => {
  it('lê botões, direcional e analógico', () => {
    expect(readPad(pad([0, 14, 9]), DEFAULT_MAP)).toMatchObject({ jump: true, left: true, pause: true, shoot: false });
    expect(readPad(pad([], [0.9, 0]), DEFAULT_MAP).right).toBe(true);
    expect(readPad(pad([], [0.2, -0.4]), DEFAULT_MAP)).toMatchObject({ right: false, up: false });
  });
  it('entende o direcional "hat" de controle genérico', () => {
    const axes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1.29];
    expect(readPad(pad([], axes, '', 12), DEFAULT_MAP)).toMatchObject({ up: false, down: false, left: false, right: false });
    axes[9] = -1; expect(readPad(pad([], axes, '', 12), DEFAULT_MAP).up).toBe(true);
    axes[9] = -3 / 7; expect(readPad(pad([], axes, '', 12), DEFAULT_MAP).right).toBe(true);
  });
  it('usa o nome dos botões de cada marca', () => {
    expect(padLabels('Vendor: 054c', DEFAULT_MAP).jump).toBe('✕');
    expect(padLabels('Xbox Wireless', DEFAULT_MAP).jump).toBe('A');
  });
});
