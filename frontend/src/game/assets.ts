export interface Frame { x: number; y: number; w: number; h: number; ax: number; ay: number }
interface ActorFrame { x:number; y:number; w:number; h:number; pivot:{x:number;y:number}; animation:string; index:number; character?:string|null; skinId?:string|null; petId?:string|null; fps:number; loop:boolean }
interface ActorManifest { frames: Record<string,ActorFrame> }
export interface Src { img: CanvasImageSource; x: number; y: number; w: number; h: number }
/** Entrada de public/assets/phases/catalog.json (gerada por tools/build_phase_assets.py). */
export interface AnimalFrame { x: number; y: number; w: number; h: number; ax: number; by: number; tx: number; ty: number; bw: number; bh: number }
export interface AnimalClips { fly: boolean; idle: AnimalFrame[]; move: AnimalFrame[] }
export interface CatalogEntry { name: string; src: string; w: number; h: number; hitbox?: { x: number; y: number; w: number; h: number }; lip?: number; modular?: boolean; category: string; role: string; phase: number }
export interface DrawOpts { scale?: number; flip?: boolean; alpha?: number; rot?: number; anchor?: 'feet' | 'center'; pivot?: { x: number; y: number }; pixelArt?: boolean }

const BASE = '/assets/game/';
/** Tamanho do portal em tela (1 = arte original 300 px de largura) e altura aproximada do vórtice acima do chão. */
const PORTAL_SCALE = 0.95;
export const PORTAL_CY = 68;

/** Pasta dos quadros de cada herói em public/assets/characters (gerada por tools/build_hero_sprites.py). */
export const HERO_FOLDER: Record<string, string> = { crisoman: 'crisomer', crisogirl: 'quisogril' };
/** Chefão Grande Lixo: usa o mesmo formato de quadro animado dos personagens. */
export const SPRITE_SETS: Record<string, string> = { ...HERO_FOLDER, grande_lixo: 'grande_lixo' };
/** Ilhas com portal_custom.png próprio (nenhuma por enquanto: o motor usa o portal padrão). */
const PORTAL_ISLANDS = new Set<string>();
/** Atlas legado de animais e spritesheets de criaturas: ausentes neste pacote. Ligue quando os arquivos voltarem. */
const LEGACY_CREATURE_SHEETS = false;
interface HeroManifest { image: string; cell: { w: number; h: number }; pivot: { x: number; y: number }; displayScale: number; animations: Record<string, { fps: number; loop: boolean; frames: string[] }>; frames: Record<string, { x: number; y: number; w: number; h: number }> }
interface HeroSheet { meta: HeroManifest; img: HTMLImageElement; variants: Map<string, CanvasImageSource> }
/** Recolor só do uniforme (pixels verdes); pele, cabelo e fones pretos ficam intactos. hue = ângulo absoluto alvo. */
interface SuitTint { hue?: number; sat: number; light: number }
export function suitTintFor(skinId: string): SuitTint | null {
  if (/urbano|urbana/.test(skinId)) return { hue: 205, sat: 0.22, light: 1.08 };
  if (/natureza|floresta/.test(skinId)) return { hue: 28, sat: 0.78, light: 0.92 };
  if (/agua/.test(skinId)) return { hue: 205, sat: 1.0, light: 1.06 };
  if (/fogo/.test(skinId)) return { hue: 24, sat: 1.15, light: 1.0 };
  if (skinId === 'skin-crisogirl-rosa') return { hue: 358, sat: 1.12, light: 0.98 }; // visual padrão da Crisogirl: uniforme vermelho
  return null;
}
function tintSheet(img: HTMLImageElement, tint: SuitTint): CanvasImageSource {
  if (typeof document === 'undefined') return img;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); if (!g) return img;
  g.drawImage(img, 0, 0); const im = g.getImageData(0, 0, c.width, c.height); const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]!; if (!a) continue; const r = d[i]! / 255, gg = d[i + 1]! / 255, b = d[i + 2]! / 255;
    if (!(gg > r * 1.12 && gg > b * 1.12 && gg > 0.16)) continue;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dd = mx - mn;
    let sat = dd === 0 ? 0 : dd / (1 - Math.abs(2 * l - 1)); let h = 120;
    if (dd !== 0) { h = mx === r ? ((gg - b) / dd) % 6 : mx === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4; h *= 60; if (h < 0) h += 360; }
    if (tint.hue !== undefined) h = tint.hue; sat = Math.min(1, sat * tint.sat); const nl = Math.min(0.96, l * tint.light);
    const cc = (1 - Math.abs(2 * nl - 1)) * sat, x = cc * (1 - Math.abs(((h / 60) % 2) - 1)), m = nl - cc / 2; let rr = 0, g2 = 0, bb = 0;
    if (h < 60) { rr = cc; g2 = x; } else if (h < 120) { rr = x; g2 = cc; } else if (h < 180) { g2 = cc; bb = x; } else if (h < 240) { g2 = x; bb = cc; } else if (h < 300) { rr = x; bb = cc; } else { rr = cc; bb = x; }
    d[i] = Math.round((rr + m) * 255); d[i + 1] = Math.round((g2 + m) * 255); d[i + 2] = Math.round((bb + m) * 255);
  }
  g.putImageData(im, 0, 0); return c;
}

type RGB = [number, number, number];
/** Paleta extraída do cenário da fase: usada para integrar sprites, sombras e iluminação ao fundo. */
export interface Look { ambient: RGB; haze: RGB; shadow: RGB; light: RGB }
const DEFAULT_LOOK: Look = { ambient: [1, 1, 1], haze: [200, 220, 235], shadow: [14, 24, 34], light: [255, 244, 214] };

const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Lê a paleta do cenário: cor média do chão (ambiente), do horizonte (névoa), das sombras e do céu iluminado (luz). */
function lookFromScene(img: HTMLImageElement): Look {
  if (typeof document === 'undefined') return DEFAULT_LOOK;
  const w = img.width, h = img.height; const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); if (!g) return DEFAULT_LOOK;
  g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, w, h).data;
  const avg = (y0: number, y1: number): RGB => {
    let r = 0, gg = 0, b = 0, n = 0;
    for (let y = Math.floor(h * y0); y < Math.floor(h * y1); y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; r += d[i]!; gg += d[i + 1]!; b += d[i + 2]!; n++; }
    return [r / n, gg / n, b / n];
  };
  const ground = avg(0.5, 1), sky = avg(0.08, 0.4);
  // sombra: média dos 12% pixels mais escuros da metade de baixo
  const lows: number[] = [];
  for (let y = Math.floor(h * 0.5); y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; lows.push(lum(d[i]!, d[i + 1]!, d[i + 2]!) * 4096 + (i / 4) % 4096); }
  lows.sort((a, b) => a - b);
  let sr = 0, sg = 0, sb = 0; const cnt = Math.max(1, Math.floor(lows.length * 0.12));
  for (let k = 0; k < cnt; k++) { const idx = ((lows[k]! % 4096) | 0); const i = ((Math.floor(h * 0.5) * w) + idx) * 4; sr += d[i] ?? 0; sg += d[i + 1] ?? 0; sb += d[i + 2] ?? 0; }
  const L = lum(...ground) || 1;
  const ambient: RGB = [clamp(ground[0] / L, 0.82, 1.18), clamp(ground[1] / L, 0.82, 1.18), clamp(ground[2] / L, 0.82, 1.18)];
  const sh: RGB = [sr / cnt * 0.55, sg / cnt * 0.55, sb / cnt * 0.62];
  const sl = lum(...sky) || 1; const light: RGB = [clamp(255 * (sky[0] / sl) * 0.5 + 150, 190, 255), clamp(255 * (sky[1] / sl) * 0.5 + 150, 190, 255), clamp(255 * (sky[2] / sl) * 0.5 + 150, 190, 255)];
  return { ambient, haze: sky, shadow: sh, light };
}

/** Desfoque de caixa separável (2 passadas ≈ gaussiano), só RGB. */
function boxBlur(src: Uint8ClampedArray, w: number, h: number, r: number): Uint8ClampedArray {
  const tmp = new Uint8ClampedArray(src.length), out = new Uint8ClampedArray(src.length); const n = r * 2 + 1;
  for (let ch = 0; ch < 3; ch++) {
    for (let y = 0; y < h; y++) {
      let s = 0; const row = y * w;
      for (let x = -r; x <= r; x++) s += src[(row + clamp(x, 0, w - 1)) * 4 + ch]!;
      for (let x = 0; x < w; x++) { tmp[(row + x) * 4 + ch] = s / n; s += src[(row + clamp(x + r + 1, 0, w - 1)) * 4 + ch]! - src[(row + clamp(x - r, 0, w - 1)) * 4 + ch]!; }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += tmp[(clamp(y, 0, h - 1) * w + x) * 4 + ch]!;
      for (let y = 0; y < h; y++) { out[(y * w + x) * 4 + ch] = s / n; s += tmp[(clamp(y + r + 1, 0, h - 1) * w + x) * 4 + ch]! - tmp[(clamp(y - r, 0, h - 1) * w + x) * 4 + ch]!; }
    }
  }
  return out;
}

/**
 * Cenário em arte de baixa resolução, ampliado ~2,4x na tela: ampliamos 3x uma única vez (suave) e aplicamos
 * máscara de nitidez, o que define cachoeiras, pedras e folhagem sem criar serrilhado nem halos.
 */
function sharpenScene(img: HTMLImageElement): CanvasImageSource {
  if (typeof document === 'undefined') return img;
  const F = 3, w = img.width * F, h = img.height * F;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (!g) return img;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h); const d = im.data;
  let b = boxBlur(d, w, h, 2); b = boxBlur(b, w, h, 2);
  const amt = 0.75;
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) {
    const diff = d[i + k]! - b[i + k]!; if (diff > -2 && diff < 2) continue; d[i + k] = clamp(d[i + k]! + diff * amt, 0, 255);
  }
  g.putImageData(im, 0, 0); return c;
}

/** Cópia do atlas "assentada" no cenário: tinge pela luz ambiente, dessatura um pouco e puxa para a névoa do horizonte. */
function gradeAtlas(atlas: HTMLImageElement, look: Look, k: number, haze: number, desat: number): HTMLCanvasElement | HTMLImageElement {
  if (typeof document === 'undefined') return atlas;
  const c = document.createElement('canvas'); c.width = atlas.width; c.height = atlas.height;
  const g = c.getContext('2d'); if (!g) return atlas;
  g.drawImage(atlas, 0, 0); const im = g.getImageData(0, 0, c.width, c.height); const d = im.data;
  const [mr, mg, mb] = look.ambient.map((m) => 1 + (m - 1) * k) as RGB; const [hr, hg, hb] = look.haze;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    let r = d[i]! * mr, gg = d[i + 1]! * mg, b = d[i + 2]! * mb;
    const l = lum(r, gg, b); r = l + (r - l) * (1 - desat); gg = l + (gg - l) * (1 - desat); b = l + (b - l) * (1 - desat);
    d[i] = clamp(r + (hr - r) * haze, 0, 255); d[i + 1] = clamp(gg + (hg - gg) * haze, 0, 255); d[i + 2] = clamp(b + (hb - b) * haze, 0, 255);
  }
  g.putImageData(im, 0, 0); return c;
}

/**
 * Sprites (atlas) são arte de baixa resolução ampliada por um fator não inteiro.
 * `false` mantém a suavização (visual macio); `true` desenha em vizinho-mais-próximo, só quando ampliado
 * (visual "pixel art" nítido, porém com pixels de largura irregular). O sangramento entre frames já é
 * coberto pelo padding extrudido de 2px do atlas, então não depende desta chave.
 */
const CRISP_SPRITES = false;

/** Fração da altura onde a superfície sólida começa (linhas com >50% de pixels opacos). Tiles com arbusto/folhagem transparente no topo
 *  têm esse valor bem acima do `lip` genérico do catálogo; sem medir, o chão fica desenhado abaixo da linha onde o personagem pisa. */
function solidTopFraction(img: HTMLImageElement): number | null {
  if (typeof document === 'undefined' || !img.width || !img.height) return null;
  try {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true }); if (!g) return null;
    g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) {
      let solid = 0; for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 200) solid++;
      if (solid / c.width > 0.5) return y / c.height;
    }
  } catch { /* canvas bloqueado: mantém o lip do catálogo */ }
  return null;
}

const BOSS_ISLANDS = new Set(['vulcao', 'guardiao']);
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar ${src}`));
    img.src = src;
  });
}

/** Holds the sprite atlas, per-phase tile pieces and the 8 scene backdrops cut from the official sprites. */
export class Assets {
  atlas!: HTMLImageElement;
  spriteAtlasV2!: HTMLImageElement;
  actorMeta: ActorManifest = { frames: {} };
  private actorCycles = new Map<string,string[]>();
  heroes = new Map<string, HeroSheet>();
  /** Portal de saída (anel de pedra + vórtice + feixe + símbolo): atlas em public/assets/portal. */
  portal: { img: HTMLImageElement; frames: Record<string, { x: number; y: number; w: number; h: number }>; hole: { x: number; y: number; w: number; h: number } } | null = null;
  islandLayers = new Map<number, Record<string,HTMLImageElement>>();
  /** Cenário panorâmico gerado no ChatGPT para a fase 11. */
  customIslandBackgrounds = new Map<number, HTMLImageElement>();
  /** Coletores com pictograma, gerados como sprites PNG com transparência. */
  recyclingBins = new Map<string, HTMLImageElement>();
  /** Atlas PNG RGBA de 16 resíduos, gerado no ChatGPT e fatiado diretamente no drawImage. */
  recyclingWasteAtlas: HTMLImageElement | null = null;
  /** Folha 4×4 gerada no Gemini para a erupção escalonada do gêiser da fase 11. */
  geyserAnimation: HTMLImageElement | null = null;
  /** Tira PNG RGBA em quatro poses para o saco azul disparado pelos chefes. */
  private bossProjectile: HTMLImageElement | null = null;
  /** Portais e chefes exclusivos de cada bioma (fases 9–16), por índice de fase: assets/islands/<bioma>/{portal,boss}_custom.png. */
  private islandPortals = new Map<number, HTMLImageElement>();
  private islandBosses = new Map<number, HTMLImageElement>();
  /** Atlas PNG RGBA de animação do chefe do Vulcão Verde (4×4 poses). */
  private islandBossAnimations = new Map<number, HTMLImageElement>();
  private curLevel = -1;
  meta: Record<string, Frame> = {};
  tiles = new Map<string, HTMLImageElement>();
  /** Recuo (fração da altura do tile) entre o topo da imagem e a linha onde o personagem pisa; vem do catálogo de sprites. */
  private lips = new Map<string, number>();
  /** Fator de exibição de sprites de alta resolução (lixeiras 192×240 das fases 9–16 → ~48×60 em jogo, como as das fases 1–8). */
  private fit = new Map<string, number>();
  scenes = new Map<number, CanvasImageSource>();
  /** Cenários originais (a paleta é lida deles; `scenes` passa a guardar a versão nítida da fase atual). */
  private rawScenes = new Map<number, HTMLImageElement>();
  private static shared: Promise<Assets> | null = null;
  /** Paleta do cenário atual e atlas já integrados a ela (objetos do mundo / atores). */
  look: Look = DEFAULT_LOOK;
  private worldAtlas: CanvasImageSource | null = null; private actorAtlas: CanvasImageSource | null = null;
  private graded = new Map<number, { look: Look; world: CanvasImageSource; actor: CanvasImageSource }>();

  /** Prepara a integração visual (cor, névoa, sombras) de uma fase. Resultado fica em cache. */
  setLevel(index: number): void {
    this.curLevel = index;
    let g = this.graded.get(index);
    if (!g) {
      const n = index + 1; const raw = this.rawScenes.get(n) ?? (this.scenes.get(n) as HTMLImageElement | undefined);
      if (raw && !this.rawScenes.has(n)) { this.rawScenes.set(n, raw); this.scenes.set(n, sharpenScene(raw)); }
      const look = raw ? lookFromScene(raw) : DEFAULT_LOOK;
      g = { look, world: gradeAtlas(this.atlas, look, 0.35, 0.05, 0.0), actor: gradeAtlas(this.atlas, look, 0.2, 0.02, 0.0) };
      this.graded.set(index, g);
    }
    this.look = g.look; this.worldAtlas = g.world; this.actorAtlas = g.actor;
  }

  /** Qual cópia do atlas usar: heroi = leve, inimigos/boss/objetos = completa, efeitos/itens/UI = original. */
  private atlasFor(name: string): CanvasImageSource {
    if (name.startsWith('p_')) return this.actorAtlas ?? this.atlas;
    if (/^(rat|roach|spider|fly|cloud|boss|ob)_/.test(name) && !name.startsWith('boss_portrait')) return this.worldAtlas ?? this.atlas;
    return this.atlas;
  }

  static get(): Promise<Assets> {
    if (!Assets.shared) {
      const a = new Assets();
      Assets.shared = a.load().then(() => a);
    }
    return Assets.shared;
  }

  private async load(): Promise<void> {
    const animalsReady = this.loadAnimals();
    const [atlas, meta, tileNames, actorAtlas, actorMeta, islandCatalog] = await Promise.all([
      loadImage(BASE + 'atlas.png'),
      fetch(BASE + 'atlas.json').then((r) => r.json() as Promise<Record<string, Frame>>),
      fetch(BASE + 'tiles.json').then((r) => r.json() as Promise<string[]>),
      loadImage('/assets/sprites/v2/actors.svg'),
      fetch('/assets/sprites/v2/actors.json').then((r) => r.json() as Promise<ActorManifest>),
      fetch('/assets/islands/catalog.json').then((r) => r.json() as Promise<{index:number;slug:string;layers:Record<string,string>}[]>),
    ]);
    this.recyclingWasteAtlas = await loadImage('/assets/learning/recycling-waste-sprites.png').catch(() => null);
    this.geyserAnimation = await loadImage('/assets/islands/vulcao/player-kit/obstacle_geyser_animation.png').catch(() => null);
    this.atlas = atlas;
    this.spriteAtlasV2 = actorAtlas;
    this.actorMeta = actorMeta;
    for (const [name, frame] of Object.entries(actorMeta.frames)) {
      const key = frame.petId ? `${frame.petId}|${frame.animation}` : `${frame.character}|${frame.skinId}|${frame.animation}`;
      this.actorCycles.set(key, [...(this.actorCycles.get(key) ?? []), name]);
    }
    for (const names of this.actorCycles.values()) names.sort((a,b) => actorMeta.frames[a]!.index - actorMeta.frames[b]!.index);
    this.meta = meta;
    const binMaterials = ['papel','plastico','metal','vidro','fruta','restos','folhas','bateria','eletronico','tinta'];
    // Os sprites individuais fornecidos são a única arte de lixeira usada nas fases.
    await Promise.all(binMaterials.map(async (material) => {
      try {
        const img = await loadImage(`/assets/learning/recycling-bins/${material}.png`);
        const name = `recycle-bin-${material}`;
        this.tiles.set(name, img); this.fit.set(name, 40 / img.width); this.recyclingBins.set(material, img);
      } catch { /* o engine não desenha lixeiras antigas se um sprite individual falhar */ }
    }));
    // catálogo de sprites por fase (terreno modular, caixas, lixeiras, decoração): public/assets/phases/catalog.json
    const catalog = await fetch('/assets/phases/catalog.json').then((r) => r.json() as Promise<CatalogEntry[]>).catch(() => [] as CatalogEntry[]);
    // Legacy phase-bin entries are not loaded: gameplay bins come only from the individual
    // supplied sprites under learning/recycling-bins/<material>.png.
    await Promise.all(catalog.filter((e) => e.role !== 'bin' && e.role !== 'recycling-bin').map(async (e) => {
      try { let img = await loadImage(e.src);
        // PNGs das fases 9–16 vêm exportados em 2×: reduz ao tamanho lógico do catálogo (e.w × e.h), senão o motor desenharia tudo dobrado
        if (e.w > 0 && e.h > 0 && img.width >= e.w * 1.5) { const c = document.createElement('canvas'); c.width = e.w; c.height = e.h; const g = c.getContext('2d'); if (g) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, e.w, e.h); img = c as unknown as HTMLImageElement; } }
        this.tiles.set(e.name, img); if (e.lip !== undefined) this.lips.set(e.name, e.lip);
        if ((e.role === 'ground' || e.role === 'ledge') && e.lip !== undefined) { const m = solidTopFraction(img); if (m !== null && m > e.lip) this.lips.set(e.name, Math.min(0.35, m)); } }
      catch { /* sprite ausente: o jogo segue sem ele */ }
    }));
    try {
      const pm = await fetch('/assets/portal/portal.json').then((r) => r.json() as Promise<{ image: string; frames: Record<string, { x: number; y: number; w: number; h: number }>; hole: { x: number; y: number; w: number; h: number } }>);
      this.portal = { img: await loadImage(pm.image), frames: pm.frames, hole: pm.hole };
    } catch { /* sem atlas do portal: o portal simplesmente não aparece */ }
    await Promise.all(Object.entries(SPRITE_SETS).map(async ([id, folder]) => {
      try {
        const meta = await fetch(`/assets/characters/${folder}/sprites.json`).then((r) => r.json() as Promise<HeroManifest>);
        this.heroes.set(id, { meta, img: await loadImage(meta.image), variants: new Map() });
      } catch { /* sem sprites novos: o motor volta ao atlas original */ }
    }));
    try { this.bossProjectile = await loadImage('/assets/characters/grande_lixo/projectiles.png'); } catch { /* o jogo ainda pode usar o sprite de resíduo como fallback */ }
    await Promise.all([
      ...tileNames.map(async (n) => this.tiles.set(n, await loadImage(`${BASE}tiles/${n}.png`))),
      ...Array.from({ length: 8 }, (_, i) => i + 1).map(async (i) =>
        this.scenes.set(i, await loadImage(`${BASE}scenes/f${String(i).padStart(2, '0')}.png`))),
    ]);    await Promise.all(islandCatalog.map(async (island) => {
      const layers = await Promise.all(['sky','far','mid','near'].map(async (layer) => [layer, await loadImage(island.layers[layer]!)] as const));
      this.islandLayers.set(island.index, Object.fromEntries(layers));
      const optional = async (file: string, into: Map<number, HTMLImageElement>): Promise<void> => {
        try { into.set(island.index, await loadImage(`/assets/islands/${island.slug}/${file}`)); } catch { /* sem arte própria: usa o padrão do motor */ }
      };
      // chefe próprio só existe em Vulcão Verde e Guardião do Planeta: não pede os outros (evita 404 no console)
      await Promise.all([PORTAL_ISLANDS.has(island.slug) ? optional('portal_custom.png', this.islandPortals) : Promise.resolve(), BOSS_ISLANDS.has(island.slug) ? optional('boss_custom.png', this.islandBosses) : Promise.resolve()]);
      if (island.slug === 'vulcao') {
        try { this.customIslandBackgrounds.set(island.index, await loadImage(`/assets/islands/${island.slug}/background_custom_v2.jpeg`)); }
        catch { await optional('background_custom.png', this.customIslandBackgrounds); }
        await Promise.all([
          optional('boss_animations.png', this.islandBossAnimations),
        ]);
      }
    }));
    await animalsReady;
  }

  private cycleFrame(key: string, time: number): string | null {
    const frames = this.actorCycles.get(key); if (!frames?.length) return null;
    const meta = this.actorMeta.frames[frames[0]!]!; const step = Math.floor(Math.max(0, time) * meta.fps);
    return frames[meta.loop ? step % frames.length : Math.min(frames.length - 1, step)]!;
  }
  actorFrame(character: string, skinId: string, animation: string, time: number): string | null { return this.cycleFrame(`${character}|${skinId}|${animation}`, time); }
  hasHero(character: string): boolean { return this.heroes.has(character); }
  heroFrameCount(character: string, anim: string): number { return this.heroes.get(character)?.meta.animations[anim]?.frames.length ?? 0; }
  heroScale(character: string): number { return this.heroes.get(character)?.meta.displayScale ?? 1; }
  /** Desenha um quadro do herói (pés no ponto x,y). `index` é recortado/enrolado conforme a animação seja em laço ou não. */
  drawHero(ctx: CanvasRenderingContext2D, character: string, skinId: string, anim: string, index: number, x: number, y: number, o: DrawOpts = {}): boolean {
    const hero = this.heroes.get(character); const an = hero?.meta.animations[anim]; if (!hero || !an) return false;
    const n = an.frames.length; const i = an.loop ? ((Math.floor(index) % n) + n) % n : Math.max(0, Math.min(n - 1, Math.floor(index)));
    const f = hero.meta.frames[an.frames[i]!]!; const tint = suitTintFor(skinId);
    let src: CanvasImageSource = hero.img;
    if (tint) { const key = skinId.replace(/^skin-(crisoman|crisogirl)-/, ''); let v = hero.variants.get(key); if (!v) { v = tintSheet(hero.img, tint); hero.variants.set(key, v); } src = v; }
    const sc = (o.scale ?? 1) * hero.meta.displayScale; const ax = o.anchor === 'center' ? hero.meta.cell.w / 2 : hero.meta.pivot.x; const ay = o.anchor === 'center' ? hero.meta.cell.h / 2 : hero.meta.pivot.y;
    this.blit(ctx, src, f.x, f.y, f.w, f.h, x, y, f.w, f.h, sc, o, ax, ay); return true;
  }
  drawBossProjectile(ctx: CanvasRenderingContext2D, index: number, x: number, y: number, height: number, rotation = 0): boolean {
    const img = this.bossProjectile; if (!img || img.width % 4 !== 0) return false;
    const fw = img.width / 4, fh = img.height, i = ((Math.floor(index) % 4) + 4) % 4, w = height * fw / fh;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rotation);
    ctx.drawImage(img, i * fw, 0, fw, fh, -w / 2, -height / 2, w, height); ctx.restore(); return true;
  }
  /** Posição (mundo) do centro do vórtice do portal cujo chão está em (x, groundY). */
  portalCenter(x: number, groundY: number): { x: number; y: number; rx: number; ry: number } {
    if (this.islandPortals.has(this.curLevel)) return { x, y: groundY - PORTAL_CY, rx: 60, ry: 60 };
    const P = this.portal; if (!P) return { x, y: groundY - PORTAL_CY, rx: 60, ry: 22 };
    const f = P.frames['ring_0']; if (!f) return { x, y: groundY - PORTAL_CY, rx: 60, ry: 22 }; const rx0 = x - f.w * PORTAL_SCALE / 2, ry0 = groundY + 4 - f.h * PORTAL_SCALE;
    return { x: rx0 + P.hole.x * PORTAL_SCALE, y: ry0 + P.hole.y * PORTAL_SCALE, rx: P.hole.w * PORTAL_SCALE / 2, ry: P.hole.h * PORTAL_SCALE / 2 };
  }
  /** Desenha o portal: anel de pedra, vórtice animado dentro do buraco, feixe de luz e símbolo de reciclagem flutuando. */
  drawPortal(ctx: CanvasRenderingContext2D, x: number, groundY: number, t: number, open: boolean, glow: number): void {
    const custom = this.islandPortals.get(this.curLevel);
    if (custom) { this.drawIslandPortal(ctx, custom, x, groundY, Number.isFinite(t) ? t : 0, open, glow); return; }
    const P = this.portal; if (!P) return; if (!Number.isFinite(t)) t = 0; const F = P.frames; const S = PORTAL_SCALE;
    const idx = (tt: number, fps: number, n: number): number => ((Math.floor(tt * fps) % n) + n) % n; const img = P.img;
    const ring = F['ring_0']; if (!ring) return; const c = this.portalCenter(x, groundY);
    const put = (n: string, cx: number, cy: number, sx: number, sy: number, alpha: number, add: boolean, bottom = false): void => {
      const f = F[n]; if (!f) return; ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, alpha)); if (add) ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(img, f.x, f.y, f.w, f.h, cx - f.w * sx / 2, bottom ? cy - f.h * sy : cy - f.h * sy / 2, f.w * sx, f.h * sy); ctx.restore();
    };
    put('ring_0', x, groundY + 4 - ring.h * S / 2, S, S, 1, false);
    ctx.save(); ctx.beginPath(); ctx.ellipse(c.x, c.y, c.rx * 1.04, c.ry * 1.08, 0, 0, 7); ctx.clip();
    const vi = open ? idx(t, 10, 6) : 0; const vs = 1 + 0.12 * glow; const vf = F[`vortex_${vi}`];
    if (vf) put(`vortex_${vi}`, c.x, c.y, (c.rx * 2.5 / vf.w) * vs, (c.ry * 2.6 / vf.h) * vs, open ? 1 : 0.55, false);
    ctx.restore();
    if (!open) return;
    const burst = glow > 0.55;
    const bn = burst ? `burst_${idx(t, 14, 3)}` : `beam_${idx(t, 9, 4)}`;
    put(bn, c.x, c.y + c.ry * 0.5, S * 1.25 * (1 + 0.5 * glow), S * 1.25 * (1 + 0.8 * glow), 0.85 + 0.15 * glow, true, true);
    const sn = `symbol_${idx(t, 6, 4)}`; const sc = 0.5 * (1 + 0.35 * glow);
    put(sn, c.x, c.y - 132 - 26 * glow + Math.sin(t * 2.2) * 7, sc, sc, 0.97, false);
  }
  /** Carrega o atlas legado e as oito spritesheets RGBA por bioma; os quadros são recortados e registrados como tiles animáveis. */
  private async loadAnimals(): Promise<void> {
    if (!LEGACY_CREATURE_SHEETS) return;
    // Atlas legado de animais: mantém compatibilidade com os quadros já usados nas fases 9–16.
    try {
      const m = await fetch('/assets/islands/animals/animals.json').then((r) => r.json() as Promise<{ image: string; animals: Record<string, AnimalClips> }>);
      const img = await loadImage(m.image);
      for (const [phase, clips] of Object.entries(m.animals)) clips.move.forEach((f, i) => {
        const c = document.createElement('canvas'); c.width = f.bw; c.height = f.bh;
        c.getContext('2d')?.drawImage(img, f.x + f.tx, f.y + f.ty, f.bw, f.bh, 0, 0, f.bw, f.bh);
        this.tiles.set(`an${phase}_m${i}`, c as unknown as HTMLImageElement);
      });
    } catch { /* o atlas antigo é opcional: as novas criaturas continuam disponíveis */ }

    // Spritesheets temáticos novos: um atlas transparente por fase, com frames de caminhada/voo.
    // Os PNGs individuais do catálogo continuam como fallback caso algum atlas não carregue.
    try {
      const index = await fetch('/assets/islands/creatures/catalog.json').then((r) => r.json() as Promise<{ phases: Record<string, string> }>);
      await Promise.all(Object.values(index.phases).map(async (manifestPath) => {
        try {
          const manifest = await fetch(manifestPath).then((r) => r.json() as Promise<{ image: string; animations: Record<string, { name: string; image: string; frameX: number; frameY: number; frameW: number; frameH: number }[]> }>);
          const frames = Object.values(manifest.animations).flat();
          try {
            const sheet = await loadImage(manifest.image);
            for (const frame of frames) {
              const c = document.createElement('canvas'); c.width = frame.frameW; c.height = frame.frameH;
              const g = c.getContext('2d');
              if (!g) continue;
              g.drawImage(sheet, frame.frameX, frame.frameY, frame.frameW, frame.frameH, 0, 0, frame.frameW, frame.frameH);
              this.tiles.set(frame.name, c as unknown as HTMLImageElement);
            }
          } catch {
            // Se o atlas falhar, usa os PNGs individuais do mesmo manifesto.
            await Promise.all(frames.map(async (frame) => { try { this.tiles.set(frame.name, await loadImage(frame.image)); } catch { /* frame opcional */ } }));
          }
        } catch { /* falha isolada de um bioma não impede os outros */ }
      }));
    } catch { /* spritesheets opcionais: o restante do jogo continua carregando */ }
  }
  /** Portal apagado: o filtro é aplicado uma única vez (ctx.filter a cada quadro é muito caro). */
  private closedPortals = new WeakMap<HTMLImageElement, CanvasImageSource>();
  private closedPortalOf(img: HTMLImageElement): CanvasImageSource {
    const hit = this.closedPortals.get(img); if (hit) return hit;
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); if (!g) return img;
    g.filter = 'grayscale(0.85) brightness(0.75)'; g.drawImage(img, 0, 0);
    this.closedPortals.set(img, c); return c;
  }
  /** Portal temático das fases 9–16 (PNG 256×288, anel de ~225 px com centro em ≈(128,135)): pulsa, flutua e brilha; fica apagado enquanto o chefe vive. */
  private drawIslandPortal(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, groundY: number, t: number, open: boolean, glow: number): void {
    const S = 0.72 * (1 + 0.04 * Math.sin(t * 2.4) + 0.22 * glow), cyWorld = groundY - PORTAL_CY, bob = open ? Math.sin(t * 1.8) * 3 : 0;
    const dx = x - 128 * S, dy = cyWorld - 135 * S + bob;
    ctx.save();
    if (!open) ctx.globalAlpha = 0.6;
    ctx.drawImage(open ? img : this.closedPortalOf(img), dx, dy, img.width * S, img.height * S);
    ctx.restore();
    if (!open) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const r = 112 * S; const gr = ctx.createRadialGradient(x, cyWorld + bob, r * 0.35, x, cyWorld + bob, r * 1.55);
    gr.addColorStop(0, `rgba(255,255,255,${0.10 + 0.08 * Math.sin(t * 3)})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, cyWorld + bob, r * 1.55, 0, 7); ctx.fill();
    ctx.restore();
  }
  /** Chefe exclusivo do bioma (fase 11), arte única animada por código no motor. Devolve false se a fase não tiver chefe próprio. */
  hasIslandBoss(levelIndex: number): boolean { return this.islandBosses.has(levelIndex); }
  drawIslandBoss(ctx: CanvasRenderingContext2D, levelIndex: number, x: number, y: number, scale: number, flip: boolean, frame = 0): boolean {
    const atlas = this.islandBossAnimations.get(levelIndex);
    if (atlas && atlas.width >= 4 && atlas.height >= 4) {
      const cols = 4, rows = 4, fw = atlas.width / cols, fh = atlas.height / rows;
      const i = ((Math.floor(frame) % (cols * rows)) + cols * rows) % (cols * rows);
      const sw = fw * scale, sh = fh * scale;
      ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
      ctx.drawImage(atlas, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh, -sw / 2, -sh + 6, sw, sh);
      ctx.restore(); return true;
    }
    const img = this.islandBosses.get(levelIndex); if (!img) return false;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -128 * scale, -240 * scale, img.width * scale, img.height * scale);
    ctx.restore(); return true;
  }
  petFrame(petId: string, animation: string, time: number): string | null { return this.cycleFrame(`${petId}|${animation}`, time); }

  /** Source rectangle of an atlas frame or tile piece, for custom slicing. */
  src(name: string): Src | null {
    const f = this.meta[name];
    if (f) return { img: this.atlasFor(name), x: f.x, y: f.y, w: f.w, h: f.h };
    const t = this.tiles.get(name);
    return t ? { img: t, x: 0, y: 0, w: t.width, h: t.height } : null;
  }

  /** Recuo do topo do terreno (fração da altura) definido no catálogo; undefined = usar o padrão do motor. */
  lipOf(name: string): number | undefined { return this.lips.get(name); }

  has(name: string): boolean { return name in this.meta || this.tiles.has(name); }

  /** Size in source pixels of an atlas frame or tile piece. */
  size(name: string): { w: number; h: number } {
    const f = this.meta[name];
    if (f) return { w: f.w, h: f.h };
    const t = this.tiles.get(name);
    const k = this.fit.get(name) ?? 1;
    return t ? { w: t.width * k, h: t.height * k } : { w: 0, h: 0 };
  }

  /** Desenha uma célula da arte original do ChatGPT; o atlas é apenas recortado, nunca redesenhado. */
  drawRecyclingWaste(ctx: CanvasRenderingContext2D, spriteIndex: number, x: number, y: number, w = 52, h = 52): boolean {
    const img = this.recyclingWasteAtlas;
    if (!img) return false;
    const index = ((Math.trunc(spriteIndex) % 16) + 16) % 16;
    const cellW = img.width / 4, cellH = img.height / 4;
    const sx = (index % 4) * cellW, sy = Math.floor(index / 4) * cellH;
    ctx.drawImage(img, sx, sy, cellW, cellH, x - w / 2, y - h / 2, w, h);
    return true;
  }

  /** Desenha um quadro da folha 4×4 do gêiser, sem recriar nem alterar a arte. */
  drawGeyserFrame(ctx: CanvasRenderingContext2D, frame: number, x: number, baseline: number, width: number): boolean {
    const img = this.geyserAnimation;
    if (!img || img.width % 4 || img.height % 4) return false;
    const index = Math.max(0, Math.min(15, Math.trunc(frame)));
    const cellW = img.width / 4, cellH = img.height / 4;
    const sx = index % 4 * cellW, sy = Math.floor(index / 4) * cellH;
    const height = width * cellH / cellW;
    ctx.drawImage(img, sx, sy, cellW, cellH, x - width / 2, baseline - height, width, height);
    return true;
  }

  /** Draws a frame with its anchor (feet / center) at world position x,y. */
  draw(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, o: DrawOpts = {}): void {
    const s = o.scale ?? 1;
    const actor = this.actorMeta.frames[name];
    if (actor) {
      const ax = o.pivot ? actor.w * o.pivot.x : o.anchor === 'center' ? actor.w / 2 : actor.pivot.x;
      const ay = o.pivot ? actor.h * o.pivot.y : o.anchor === 'center' ? actor.h / 2 : actor.pivot.y;
      this.blit(ctx, this.spriteAtlasV2, actor.x, actor.y, actor.w, actor.h, x, y, actor.w, actor.h, s, o, ax, ay); return;
    }
    const f = this.meta[name];
    if (!f) {
      const t = this.tiles.get(name);
      if (!t) return;
      this.blit(ctx, t, 0, 0, t.width, t.height, x, y, t.width, t.height, s * (this.fit.get(name) ?? 1), o, t.width * (o.pivot?.x ?? 0.5), t.height * (o.pivot?.y ?? (o.anchor === 'center' ? 0.5 : 1)));
      return;
    }
    const ax = o.pivot ? f.w * o.pivot.x : o.anchor === 'center' ? f.w / 2 : f.ax;
    const ay = o.pivot ? f.h * o.pivot.y : o.anchor === 'center' ? f.h / 2 : f.ay;
    this.blit(ctx, this.atlasFor(name), f.x, f.y, f.w, f.h, x, y, f.w, f.h, s, o, ax, ay);
  }

  private blit(ctx: CanvasRenderingContext2D, img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number,
    x: number, y: number, w: number, h: number, s: number, o: DrawOpts, ax: number, ay: number): void {
    ctx.save();
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    if ((o.pixelArt ?? CRISP_SPRITES) && s * ctx.getTransform().a >= 1) ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.flip) ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, sw, sh, -ax * s, -ay * s, w * s, h * s);
    ctx.restore();
  }

  /** Draws any image region stretched into dest rect. A pequena folga na origem evita puxar pixels vizinhos (riscos nas emendas). */
  region(ctx: CanvasRenderingContext2D, img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number, flip = false): void {
    if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) return;
    const e = sw > 3 && sh > 3 ? 0.3 : 0;
    if (!flip) { ctx.drawImage(img, sx + e, sy + e, sw - 2 * e, sh - 2 * e, dx, dy, dw, dh); return; }
    ctx.save(); ctx.translate(dx + dw, 0); ctx.scale(-1, 1);
    ctx.drawImage(img, sx + e, sy + e, sw - 2 * e, sh - 2 * e, 0, dy, dw, dh);
    ctx.restore();
  }
}
