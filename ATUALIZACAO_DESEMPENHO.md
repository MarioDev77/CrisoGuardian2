# Atualização 1.1.4.0 — desempenho sem perder qualidade

## O que estava errado
- O jogo reduzia a própria resolução sozinho quando o FPS caía (até 60%) e a qualidade "Alta" estava travada em 1x. Isso deixava o gráfico borrado sem resolver a causa.
- O cenário estático era uma imagem única de ~8000 px de largura, feita uma vez e nunca refeita ao mudar o tamanho da janela/tela cheia.
- Todo quadro reamostrava imagens de 2048 px (fundos), misturava duas camadas "soft-light" em tela cheia e perdia a velocidade do jogo abaixo de 30 FPS (câmera lenta).
- No celular aparecia a versão antiga porque o app instalado/service worker ficava com o cache.

## O que mudou
- Qualidade Alta = resolução nativa (até 2x). Removida a queda automática de resolução.
- Cenário estático em blocos de até 4096 px, refeito na resolução certa ao redimensionar.
- Fundos/parallax e cenas das fases são reduzidos uma vez para o tamanho exato da tela; por quadro é só cópia 1:1.
- Luz + vinheta viraram uma única camada (1 desenho por quadro em vez de 2 misturas pesadas).
- Câmera alinhada ao pixel (cenário mais nítido), canvas opaco.
- Simulação em passos de até 1/55 s: se um quadro demorar, o jogo mantém a velocidade certa.
- Contador de FPS (Configurações → Mostrar FPS) agora também mostra os ms de desenho por quadro.
- Celular: o app procura versão nova ao abrir e ao voltar para ele, e recarrega sozinho. Headers no-cache para index/sw/manifest (vercel.json).
- Versão do jogo: 1.1.4.0 (aparece na tela inicial para confirmar que atualizou).
