import { useEffect, useRef, useState } from 'react';
import { DEFAULT_MAP, getGameTarget, loadMap, padLabels, pressedButtons, readPad, saveMap, type PadAction, type PadMap, type PadState, type Remappable } from '../app/gamepad';
import { keyLabel } from '../app/settings';
import { useSettings } from '../hooks/useSettings';
import s from './Screens.module.css';

const CONTROLS: Exclude<PadAction, 'pause'>[] = ['left', 'right', 'up', 'down', 'jump', 'shoot', 'special'];
const STEPS: Remappable[] = ['jump', 'shoot', 'special', 'pause'];
const NAME: Record<Remappable, string> = { jump: 'Pular', shoot: 'Atirar', special: 'Ataque especial', pause: 'Pausar' };
type Dir = 'left' | 'right' | 'up' | 'down';

const topDialog = () => Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).pop();
function focusables(): HTMLElement[] {
  const root: ParentNode = topDialog() ?? document;
  return Array.from(root.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex="0"]'))
    .filter((el) => !el.matches(':disabled') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
}
/** Move o foco para o item mais próximo na direção pedida. */
function move(dir: Dir): void {
  const list = focusables(); const cur = document.activeElement as HTMLElement | null;
  if (!cur || !list.includes(cur)) { list[0]?.focus(); return; }
  if (cur instanceof HTMLInputElement && cur.type === 'range' && (dir === 'left' || dir === 'right')) {
    const before = cur.value; const next = Number(before) + (dir === 'right' ? 5 : -5);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(cur, String(next));
    cur.dispatchEvent(new Event('input', { bubbles: true })); return;
  }
  const a = cur.getBoundingClientRect(); let best: HTMLElement | undefined; let score = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect();
    const dx = b.x + b.width / 2 - a.x - a.width / 2, dy = b.y + b.height / 2 - a.y - a.height / 2;
    const main = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (main > 4 && main + side * 2 < score) { score = main + side * 2; best = el; }
  }
  best?.focus(); best?.scrollIntoView?.({ block: 'nearest' });
}
function goBack(): void {
  const game = getGameTarget();
  if (topDialog() || game) { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); return; }
  focusables().find((el) => /voltar|fechar|^\W*(fases|mapa 1)/i.test(el.getAttribute('aria-label') ?? el.textContent ?? ''))?.click();
}

export default function GamepadLayer() {
  const [padId, setPadId] = useState<string | null>(null);
  const [tutorial, setTutorial] = useState(false);
  const [step, setStep] = useState<number | null>(null);
  const [map, setMap] = useState<PadMap>(loadMap);
  const keys = useSettings().keys;
  const live = useRef({ map, step, tutorial, draft: map });
  Object.assign(live.current, { map, step, tutorial });

  useEffect(() => {
    if (!navigator.getGamepads) return;
    let raf = 0, seen = false, current = -1, repeatAt = 0;
    let prev: PadState | null = null; let prevRaw: number[] = [];
    const sent = new Set<string>(), blocked = new Set<string>();
    const release = () => { const g = getGameTarget(); sent.forEach((c) => g?.set(c as 'jump', false)); sent.clear(); };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const pads = Array.from(navigator.getGamepads()).filter((p): p is Gamepad => !!p && p.connected);
      // com vários controles, vale o último que teve um botão apertado
      const active = pads.find((p) => pressedButtons(p).length);
      const pad = active ?? pads.find((p) => p.index === current) ?? pads[0];
      if (!pad) {
        if (current !== -1) { current = -1; prev = null; release(); getGameTarget()?.pause(true); setPadId(null); setTutorial(false); setStep(null); document.body.classList.remove('gp-active'); }
        return;
      }
      const { map: m, step: st, tutorial: tut, draft } = live.current;
      const state = readPad(pad, m); const raw = pressedButtons(pad);
      if (pad.index !== current) {
        current = pad.index; prev = state; prevRaw = raw; setPadId(pad.id); document.body.classList.add('gp-active');
        if (!seen) { seen = true; setTutorial(true); getGameTarget()?.pause(true); }
        return;
      }
      const hit = (k: keyof PadState) => state[k] && !prev![k];
      if (Object.values(state).some(Boolean)) document.body.classList.add('gp-active');

      if (st !== null) {
        // ajuste de botões: o próximo botão apertado vira o da ação pedida
        const b = raw.find((i) => !prevRaw.includes(i) && !STEPS.slice(0, st).some((a) => draft[a].includes(i)));
        if (b !== undefined) {
          live.current.draft = { ...draft, [STEPS[st]!]: [b] };
          if (st + 1 < STEPS.length) { live.current.step = st + 1; setStep(st + 1); }
          else { saveMap(live.current.draft); live.current.step = null; setMap(live.current.draft); setStep(null); }
        }
      } else {
        const game = getGameTarget();
        if (!tut && game?.playing()) {
          for (const c of CONTROLS) {
            if (!state[c]) blocked.delete(c);
            const v = state[c] && !blocked.has(c);
            if (v !== sent.has(c)) { game.set(c, v); if (v) sent.add(c); else sent.delete(c); }
          }
          if (hit('pause')) { release(); game.pause(); }
        } else {
          // fora da partida: o que ainda está apertado não "vaza" para o jogo quando ele voltar
          sent.clear(); CONTROLS.forEach((c) => { if (state[c]) blocked.add(c); });
          const dir = (['up', 'down', 'left', 'right'] as const).find((d) => state[d]);
          if (dir && (hit(dir) || now > repeatAt)) { repeatAt = now + (hit(dir) ? 380 : 140); move(dir); }
          if (hit('confirm')) { const el = document.activeElement as HTMLElement | null; if (el && focusables().includes(el)) el.click(); else move('down'); }
          else if (hit('back')) goBack();
          else if (hit('pause') && !tut) game?.pause();
        }
      }
      prev = state; prevRaw = raw;
    };
    const touch = () => document.body.classList.remove('gp-active');
    window.addEventListener('pointerdown', touch);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointerdown', touch); release(); };
  }, []);

  if (!padId || !tutorial) return null;
  const l = padLabels(padId, map);
  const k = (a: PadAction) => keyLabel(keys[a][0]);
  const rows: [string, string, string][] = [
    ['Andar', 'Direcional ou analógico', `${k('left')} ${k('right')}`],
    ['Subir / descer escada', 'Cima / baixo', `${k('up')} ${k('down')}`],
    ...STEPS.map((a): [string, string, string] => [NAME[a], l[a], k(a)]),
  ];
  const close = () => { setStep(null); setTutorial(false); };
  return (
    <div className={s.overlay} style={{ position: 'fixed', zIndex: 80 }}>
      <div className={`${s.dialog} ${s.dialogWide}`} role="dialog" aria-modal="true" aria-label="Como jogar com controle">
        <h2>🎮 Controle conectado</h2>
        {step !== null ? (
          <>
            <p role="status">Aperte no controle o botão para: <b>{NAME[STEPS[step]!]}</b></p>
            <button className={s.ghost} onClick={() => setStep(null)}>Cancelar</button>
          </>
        ) : (
          <>
            <table style={{ width: '100%', textAlign: 'left' }}>
              <thead><tr><th>Ação</th><th>Controle</th><th>Teclado</th></tr></thead>
              <tbody>{rows.map(([a, b, c]) => <tr key={a}><td>{a}</td><td><b>{b}</b></td><td>{c}</td></tr>)}</tbody>
            </table>
            <p>Nos menus: direcional escolhe, <b>{l.jump}</b> confirma, <b>{l.back}</b> volta.</p>
            <button autoFocus onClick={close}>Entendi, vamos jogar!</button>
            <button className={s.secondary} onClick={() => { live.current.draft = { ...DEFAULT_MAP }; setStep(0); }}>Botões trocados? Ajustar</button>
          </>
        )}
      </div>
    </div>
  );
}
