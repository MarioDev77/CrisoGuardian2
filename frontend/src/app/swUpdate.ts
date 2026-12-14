import { registerSW } from 'virtual:pwa-register';

/**
 * Mantém o jogo sempre na versão mais nova (principalmente no celular / app instalado):
 * procura atualização ao abrir e toda vez que o jogador volta para o app; quando há versão nova,
 * o service worker novo assume e a página recarrega sozinha (modo autoUpdate do vite-plugin-pwa).
 */
export function setupAutoUpdate(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => { if (navigator.onLine) void registration.update().catch(() => undefined); };
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
      window.addEventListener('focus', check);
      window.addEventListener('online', check);
    },
  });
}
