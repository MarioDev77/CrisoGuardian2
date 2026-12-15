# Atualização 1.1.5.0 — fluidez

## Causa encontrada
A 1.1.4 reduzia os fundos para o tamanho da tela, mas os desenhava com 1 px a mais e em posição quebrada.
Com isso o navegador redimensionava as camadas em tela cheia de novo a cada quadro.

## Corrigido
- Fundos, parallax e cenário estático: cópia 1:1 em pixel inteiro.
- Linhas totalmente transparentes do topo das camadas não são mais desenhadas.
- Portal fechado: filtro aplicado uma vez, não a cada quadro.
- Contador: FPS, pior quadro (ms), tempo de desenho (ms) e resolução do canvas.

## Medição (Chromium sem placa de vídeo, mediana do desenho de um quadro, ms)
| Fase | 1366x768 antes | depois | escala 150% antes | depois |
|---|---|---|---|---|
| 1 | 15,1 | 12,5 | 44,6 | 25,8 |
| 9 | 33,8 | 12,4 | 79,6 | 26,5 |
| 11 | 15,4 | 7,9 | 44,0 | 17,4 |
| 15 | 35,3 | 18,1 | 81,8 | 38,3 |

Servem para comparar antes e depois; não são o FPS do seu PC.

## Verificado
`tsc -b`, `vitest run` (307 passaram, 28 pulados) e `npm run build`. Não rodei os testes e2e nem testei em placa de vídeo real.

## Ainda pode pesar
Filtros de brilho/cor do chefe (fases 2 e 3 da luta) e dos inimigos atingidos.

## 1.1.6.0
- Sprites desenhados com suavização bilinear por quadro (na fase 15, em 150%, cerca de 26 ms para 15 ms no Chromium sem placa de vídeo).
- Nova página /diagnostico.html: mede o FPS do PC, a resolução e a placa de vídeo usada.

## 1.1.7.0
- Corrigido: moedas e poderes voltaram a aparecer no mapa (só os resíduos estavam sendo desenhados).
