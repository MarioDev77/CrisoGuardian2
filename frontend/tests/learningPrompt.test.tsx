// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const game = vi.hoisted(() => ({ callbacks: null as null | { onLearningCheckpoint: (material: string) => void }, instance: null as null | { paused: boolean } }));
vi.mock('../src/game/assets', () => ({ Assets: { get: async () => ({}) } }));
vi.mock('../src/game/engine', () => ({ Engine: class {
  paused = false;
  constructor(_canvas: unknown, _assets: unknown, _level: number, callbacks: typeof game.callbacks) { game.callbacks = callbacks; game.instance = this; }
  start() { /* no animation loop in component test */ }
  destroy() { /* */ }
  releaseAll() { /* */ }
  setControl() { /* */ }
} }));
vi.mock('../src/app/progress', () => ({ starsFor: () => 1 }));
vi.mock('../src/app/settings', () => ({ actionForCode: () => null, getSettings: () => ({ keys: {} }) }));
vi.mock('../src/hooks/useSettings', () => ({ useSettings: () => ({ touchMode: false, touchSize: 'md' }) }));
vi.mock('../src/game/audio', () => ({ audio: { duck: vi.fn(), unlock: vi.fn(), sfx: vi.fn() } }));
vi.mock('../src/app/gamepad', () => ({ setGameTarget: vi.fn() }));
vi.mock('../src/app/pwa', () => ({ fullscreenSupported: () => false, toggleFullscreen: vi.fn() }));
vi.mock('../src/components/Dialogs', () => ({ SettingsDialog: () => null }));

import GameView from '../src/components/GameView';
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement; let root: Root;
beforeEach(() => { window.localStorage.setItem('crisoguardian-sort-tutorial-v1', 'done'); game.callbacks = null; game.instance = null; host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.clearAllMocks(); });

describe('missão educativa durante a fase', () => {
  it('mostra o tutorial da missão antes do jogo e retoma a fase', async () => {
    const ui = <GameView level={0} runId="learning-test" character="crisoman" skinId="skin-crisoman-verde" petId={null} skills={{ jump: 0, speed: 0, defense: 0, magnet: 0 }} petLevel={0} onExit={vi.fn()} onWin={async () => ({ coins: 0, materials: 0 })} onNext={vi.fn()} />;
    await act(async () => { root.render(ui); await Promise.resolve(); });
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('Plástico');
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('pontos de recebimento específicos');
    expect(host.querySelector('[role="dialog"] img')?.getAttribute('src')).toContain('/recycling-bins/papel.png');
    const missionButton = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Ver missão da fase'))!;
    await act(async () => { missionButton.click(); });
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('Missão: Garrafa plástica (PET)');
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('O que pode virar:');
    expect(host.querySelector('[role="dialog"] img[alt*="plástico"]')?.getAttribute('alt')).toContain('plástico');
    expect(host.querySelector('[role="dialog"] img[alt*="plástico"]')?.getAttribute('src')).toContain('/recycling-bins/plastico.png');
    expect(game.instance?.paused).toBe(true);
    const start = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Entendi, vamos jogar'))!;
    await act(async () => { start.click(); });
    expect(host.querySelector('[role="dialog"]')).toBeNull(); expect(game.instance?.paused).toBe(false);
    act(() => game.callbacks?.onLearningCheckpoint('plastico'));
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('Como decidir o descarte correto?');
    const wrong = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Misturar com restos'))!;
    await act(async () => { wrong.click(); });
    expect(host.textContent).toContain('A opção mais adequada é: Conferir a coleta seletiva e as regras da região.');
    const resume = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Continuar aventura'))!;
    await act(async () => { resume.click(); });
    expect(host.querySelector('[role="dialog"]')).toBeNull(); expect(game.instance?.paused).toBe(false);
  });

  it('mostra a missão específica de cada fase mesmo com tutorial antigo marcado como visto', async () => {
    const ui = <GameView level={2} runId="learning-level-3" character="crisoman" skinId="skin-crisoman-verde" petId={null} skills={{ jump: 0, speed: 0, defense: 0, magnet: 0 }} petLevel={0} onExit={vi.fn()} onWin={async () => ({ coins: 0, materials: 0 })} onNext={vi.fn()} />;
    await act(async () => { root.render(ui); await Promise.resolve(); });
    const allBins = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Ver missão da fase'))!;
    await act(async () => { allBins.click(); });
    const dialog = host.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain('Missão: Garrafa de vidro');
    expect(dialog?.textContent).toContain('Nunca toque em vidro quebrado ou cortado');
    expect(dialog?.querySelector('img[alt*="vidro"]')?.getAttribute('alt')).toContain('vidro');
  });
});
