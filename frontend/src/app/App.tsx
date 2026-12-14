import { useEffect, useRef, useState } from 'react';
import { audio } from '../game/audio';
import TitleScreen from '../components/TitleScreen';
import WorldMap from '../components/WorldMap';
import WorldMap2 from '../components/WorldMap2';
import GameView from '../components/GameView';
import Lobby from '../components/Lobby';
import Shop from '../components/Shop';
import Recycling from '../components/Recycling';
import Progression from '../components/Progression';
import { enterGameMode } from './pwa';
import { freshEconomy, type EconomyState } from './economy';
import { CATALOG } from './catalog';
import { api, getServerSnapshot, type ServerSnapshot, type PlayerStats } from './api';
import { AccountChip, AccountCreatedBadge, AccountDialog, AchievementToasts, Profile } from '../components/Account';
import { LEVEL_COUNT, loadProgress, type Progress } from './progress';
import { DIFFICULTY, getSettings } from './settings';

type Screen = { name: 'title' } | { name: 'map' } | { name: 'map2' } | { name: 'profile' } | { name: 'lobby' } | { name: 'shop' } | { name: 'recycle' } | { name: 'progression' } | { name: 'play'; level: number; runId: string };
type ApiSnapshot = ServerSnapshot & { message?: string; payout?: { coins: number; materials: number; discarded: number } };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'title' });
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [economy, setEconomy] = useState<EconomyState>(() => freshEconomy());
  const economyRef = useRef(economy);
  const [serverReady, setServerReady] = useState(false);
  const [serverError, setServerError] = useState('');
  /** true logo após concluir a fase 8 pela primeira vez: destaca o Mapa 2 recém-liberado. */
  const [map2Fresh, setMap2Fresh] = useState(false);
  const [mapReturn, setMapReturn] = useState<'map' | 'map2'>('map');
  const [account, setAccount] = useState<string | null>(null);
  const [achievements, setAchievements] = useState<Record<string, number>>({});
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [serverProgression, setServerProgression] = useState<ServerSnapshot['progression']>(() => ({ skills:{jump:0,speed:0,defense:0,magnet:0}, pets:{}, daily:{date:new Date().toISOString().slice(0,10),counts:{wins:0,materials:0,recycles:0},claimed:[]} }));
  const [accountOpen, setAccountOpen] = useState(false);
  const [toastIds, setToastIds] = useState<string[]>([]);
  const [createdBadge, setCreatedBadge] = useState(false);

  const applySnapshot = (snapshot: ServerSnapshot) => {
    economyRef.current = snapshot.economy;
    setEconomy(snapshot.economy);
    setProgress({ ...snapshot.progress, coins: snapshot.economy.coins });
    setAccount(snapshot.account?.username ?? null);
    setAchievements(snapshot.achievements ?? {});
    setStats(snapshot.stats ?? null);
    if (snapshot.progression) setServerProgression(snapshot.progression);
    if (snapshot.newAchievements?.length) { setToastIds(snapshot.newAchievements); audio.sfx('achievement'); }
    setServerError('');
    setServerReady(true);
  };
  /** Cadastro/entrada/saída: devolve uma mensagem de erro (ou null se deu certo). */
  const authCall = async (path: string, body: unknown): Promise<string | null> => {
    try { applySnapshot(await api<ServerSnapshot>(path, body)); return null; }
    catch (err) { return err instanceof Error ? err.message : 'Não foi possível concluir. Tente de novo.'; }
  };
  const startLevel = async (level:number) => { setServerError(''); try { const result=await api<{runId:string}>('/api/run/start',{level}); setScreen({name:'play',level,runId:result.runId}); } catch(err) { setServerError(err instanceof Error?err.message:'Não foi possível iniciar a fase.'); } };
  const reloadState = async () => {
    try { applySnapshot(await getServerSnapshot()); }
    catch (err) { setServerError(err instanceof Error ? err.message : 'Servidor de economia indisponível.'); }
  };
  useEffect(() => { void reloadState(); }, []);
  useEffect(() => {
    const go = () => audio.unlock();
    window.addEventListener('pointerdown', go); window.addEventListener('keydown', go);
    return () => { window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go); };
  }, []);
  const track = screen.name === 'play' ? screen.level : 'menu';
  useEffect(() => { audio.setTrack(track); }, [track]);
  const navigateHub = (name: 'lobby' | 'shop' | 'recycle' | 'profile') => {
    if (name === 'lobby') setScreen({ name: 'lobby' });
    else if (name === 'shop') setScreen({ name: 'shop' });
    else if (name === 'profile') setScreen({ name: 'profile' });
    else setScreen({ name: 'recycle' });
  };
  const returnToMap = () => { if (mapReturn === 'map2') setScreen({ name: 'map2' }); else setScreen({ name: 'map' }); };
  const openMap2Hub = (name: 'lobby' | 'shop' | 'recycle' | 'profile') => { setMapReturn('map2'); navigateHub(name); };

  const chrome = (view: JSX.Element, chip = true) => <>
    {view}
    {chip && !createdBadge && <AccountChip username={account} onOpen={() => setAccountOpen(true)} />}
    <AccountCreatedBadge show={createdBadge} onDone={() => setCreatedBadge(false)} />
    {accountOpen && <AccountDialog username={account} onClose={() => setAccountOpen(false)}
      onRegister={async (u, p) => { const msg = await authCall('/api/auth/register', { username: u, password: p }); if (!msg) setCreatedBadge(true); return msg; }} onLogin={(u, p) => authCall('/api/auth/login', { username: u, password: p })}
      onLogout={async () => { await authCall('/api/auth/logout', {}); }} onDelete={(p) => authCall('/api/auth/delete', { password: p })} onProfile={() => setScreen({ name: 'profile' })} />}
    <AchievementToasts ids={toastIds} onDone={() => setToastIds([])} />
  </>;

  if (!serverReady) return <div role="status" style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', gap: 12, alignContent: 'center', background: '#03140d', color: '#d8ffd0', fontFamily: 'system-ui' }}>
    {serverError ? <><span>Não foi possível carregar o progresso seguro. {serverError}</span><button onClick={() => { setServerError(''); void reloadState(); }}>Tentar novamente</button></> : 'Conectando ao servidor de economia…'}
  </div>;

  if (screen.name === 'title') return chrome(<TitleScreen onPlay={() => { void enterGameMode(); setMapReturn('map'); setScreen({ name: 'map' }); }} />);
  const mapHealthCount = DIFFICULTY[getSettings().difficulty].hp + serverProgression.skills.defense;
  if (screen.name === 'map') return chrome(<WorldMap progress={{ ...progress, coins: economy.coins }} healthCount={mapHealthCount} statusMessage={serverError} map2Fresh={map2Fresh} onOpenProfile={() => { setMapReturn('map'); setScreen({ name: 'profile' }); }} onOpenMap2={() => { setMap2Fresh(false); setMapReturn('map2'); setScreen({ name: 'map2' }); }} onPlay={(level) => { void startLevel(level); }} onOpenLobby={() => { setMapReturn('map'); setScreen({name:'lobby'}); }} onOpenShop={() => { setMapReturn('map'); setScreen({name:'shop'}); }} onOpenRecycle={() => { setMapReturn('map'); setScreen({name:'recycle'}); }} onBack={() => setScreen({ name: 'title' })} />);
  if (screen.name === 'map2') return chrome(<WorldMap2 progress={{ ...progress, coins: economy.coins }} healthCount={mapHealthCount} justUnlocked={map2Fresh} onPlay={(level) => { void startLevel(level); }} onBack={() => { setMapReturn('map'); setScreen({ name: 'map' }); }} onBackToTitle={() => setScreen({ name: 'title' })} onOpenLobby={() => openMap2Hub('lobby')} onOpenShop={() => openMap2Hub('shop')} onOpenRecycle={() => openMap2Hub('recycle')} onOpenProfile={() => openMap2Hub('profile')} />);
  if (screen.name === 'profile') return chrome(<Profile username={account} progress={{ ...progress, coins: economy.coins }} achievements={achievements} stats={stats} onBack={returnToMap} onOpenAccount={() => setAccountOpen(true)} />, false);
  if (screen.name === 'lobby') return chrome(<Lobby economy={economy} progress={progress} onMap={returnToMap} onPlay={() => { void startLevel(Math.min(progress.unlocked, LEVEL_COUNT) - 1); }} onProgression={() => { void reloadState(); setScreen({name:'progression'}); }} onNavigate={navigateHub} onEconomy={async(next)=>{
    const current=economyRef.current;
    const body=next.character!==current.character?{character:next.character}:next.equippedPet!==current.equippedPet?{petId:next.equippedPet}:next.equippedSkin.crisoman!==current.equippedSkin.crisoman?{skinId:next.equippedSkin.crisoman}:next.equippedSkin.crisogirl!==current.equippedSkin.crisogirl?{skinId:next.equippedSkin.crisogirl}:null;
    if(!body)return {ok:true,message:''};try{applySnapshot(await api<ApiSnapshot>('/api/economy/loadout',body));return {ok:true,message:'Seleção salva.'}}catch(err){return {ok:false,message:err instanceof Error?err.message:'Falha ao salvar a seleção.'}}
  }} />);
  if (screen.name === 'progression') return chrome(<Progression economy={economy} progress={progress} progression={serverProgression} onNavigate={navigateHub} onMap={returnToMap} onUpgrade={async(skill,expectedLevel)=>{try{const result=await api<ServerSnapshot>('/api/progression/upgrade',{skill,expectedLevel});applySnapshot(result);return {ok:true,message:'Habilidade aprimorada!'}}catch(err){return {ok:false,message:err instanceof Error?err.message:'Falha ao melhorar habilidade.'}}}} onClaim={async(taskId)=>{try{const result=await api<ServerSnapshot>('/api/daily/claim',{taskId});applySnapshot(result);return {ok:true,message:'Recompensa resgatada!'}}catch(err){return {ok:false,message:err instanceof Error?err.message:'Falha ao resgatar missão.'}}}} />, true);
  if (screen.name === 'shop') return chrome(<Shop economy={economy} unlocked={progress.unlocked} onMap={returnToMap} onNavigate={navigateHub} onPurchase={async(id)=>{try{const result=await api<ApiSnapshot>('/api/economy/purchase',{itemId:id});applySnapshot(result);return {ok:true,message:result.message??'Compra concluída.'}}catch(err){return {ok:false,message:err instanceof Error?err.message:'Falha ao comprar.'}}}} onEquip={async(id)=>{try{const item=id?CATALOG.find((entry)=>entry.id===id):undefined;const body=id===null?{petId:null}:item?.character?{skinId:id}:item?{petId:id}:null;if(!body)return {ok:false,message:'Item inválido.'};const result=await api<ApiSnapshot>('/api/economy/loadout',body);applySnapshot(result);return {ok:true,message:'Equipamento atualizado.'}}catch(err){return {ok:false,message:err instanceof Error?err.message:'Falha ao equipar.'}}}} />);
  if (screen.name === 'recycle') return chrome(<Recycling economy={economy} unlocked={progress.unlocked} onMap={returnToMap} onNavigate={navigateHub} onRecycle={async(material,batches)=>{try{const result=await api<ApiSnapshot>('/api/economy/recycle',{material,batches});applySnapshot(result);return {ok:true,message:result.message??'Troca concluída.'}}catch(err){return {ok:false,message:err instanceof Error?err.message:'Falha ao reciclar.'}}}} />);
  return chrome(<GameView key={`${screen.level}-${screen.runId}`} level={screen.level} runId={screen.runId}
    character={economy.character} skinId={economy.equippedSkin[economy.character]} petId={economy.equippedPet} skills={serverProgression.skills} petLevel={economy.equippedPet ? (serverProgression.pets[economy.equippedPet]?.level ?? 1) : 0}
    onExit={() => setScreen(screen.level >= 8 ? { name: 'map2' } : { name: 'map' })}
    onWin={async (level, result, stars, runId) => {
      const settled = await api<ApiSnapshot>('/api/run/settle', { runId, level, won: true, collectibles: result.collectibles, deliveries: result.deliveries, stars, score: result.score });
      // concluir a fase 8 pela primeira vez libera o Mapa 2
      if (level === 7 && progress.unlocked < 9 && settled.progress.unlocked >= 9) setMap2Fresh(true);
      applySnapshot(settled);
      return settled.payout ?? { coins: 0, materials: 0, discarded: 0 };
    }}
    onNext={(level) => { void startLevel(level); }} />, false);
}

