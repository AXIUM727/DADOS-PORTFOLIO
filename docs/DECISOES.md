# Decisões

Registro do que foi decidido, quando e por quê. Decisões de negócio ainda em aberto ficam em [PENDENCIAS.md](PENDENCIAS.md).

## Arquitetura

| Data | Decisão | Por quê |
|---|---|---|
| 30/11/2026 | **Supabase + site estático sem framework** | definido no brief: banco faz o trabalho pesado agendado; página só filtra e desenha |
| 30/11/2026 | Views materializadas no schema `resumo`, lidas só por RPCs | views materializadas não têm RLS; fora da API ficam protegidas |
| 30/11/2026 | Views guardam o **detalhe desnormalizado**; RPCs agregam com os filtros | `COUNT(DISTINCT)` não se soma; 8 filtros combinados tornam inviável pré-agregar tudo |
| 30/11/2026 | Uma RPC por página devolvendo **um JSON** | uma ida ao banco por tela; contrato estável |
| 30/11/2026 | Parâmetros de pendências em `public.config` | mudar critério (vizinhança, cluster, limiar) sem mexer em código |
| 30/11/2026 | Modo de acesso decidido por `pode_ler()` | trocar login ↔ público muda uma linha da `config` |
| 30/11/2026 | 13 meses de snapshot no seed (o brief pedia 12) | sem o 13º mês não há "saldo vs. ano anterior" |
| 30/11/2026 | Tabelas acrescentadas ao modelo: `pedido_informacao`, `par_nome_semelhante`, `config` | página de Mapeamento; pares de nomes revisáveis; parâmetros |
| 30/11/2026 | Login por **link mágico com PKCE** e cadastro aberto desligado | sem senha; token fora da URL; só convidados |
| 30/11/2026 | **Postgres em memória (PGlite)** para testes e desenvolvimento | testar migrations, RLS e RPCs sem instalar nada e sem Supabase |
| 30/11/2026 | Servidor local que imita o Supabase | desenvolver e testar o site inteiro sem projeto no ar |
| 30/11/2026 | Bibliotecas e fontes **servidas pelo site** (sem CDN) | CSP fechada; nada de terceiro no caminho dos dados |
| 30/11/2026 | **.xlsx gerado no navegador**, sem biblioteca | Excel de verdade (cabeçalho fixo, filtro, datas, %) sem dependência nova |
| 30/11/2026 | Exportação da base pela RPC paginada de 1000 em 1000 | limite do PostgREST |
| 30/11/2026 | **Modo demonstração** com PGlite no navegador | publicar e mostrar o site antes do Supabase existir, sem backend |
| 30/11/2026 | **Arquivo HTML único** (~33 MB) com tudo embutido | abrir sem internet e mandar por e-mail/Teams |
| 30/11/2026 | Demonstração na **Vercel**, abrindo **direto no painel** | escolha do usuário; dados fictícios, sem login |

## Visual

A direção visual mudou algumas vezes, sempre por pedido do usuário:

| Data | Decisão | Motivo |
|---|---|---|
| 30/11/2026 | 1ª versão: claro, preto e branco, estilo relatório impresso (Archivo) | leitura literal do brief ("preto e branco") |
| 30/11/2026 | → **Tema escuro** com destaque laranja, mais animação e mais gráficos | o usuário não gostou das cores e pediu mais movimento |
| 30/11/2026 | → Fontes "com origem real" (Big Shoulders, Schibsted, Martian Mono), muitas transições | pedido: "muito animado" e "fontes sem cara de IA" |
| 30/11/2026 | → **Preto e azul** + **Nunito Sans** (arredondada, larga, sem caixa alta) | o usuário achou moderno demais e a fonte quadrada; **manteve todas as animações** |
| 30/11/2026 | **Tema claro** opcional, layout em **cartões** e **seções** | pedido: modo branco e algo "mais organizado, não tão bagunçado" |
| 30/11/2026 | Gráficos ampliáveis com download | pedido: "a pessoa poder abrir os gráficos" |
| 30/11/2026 | GTM: linha do tempo no calendário, trilha de etapas, FDI em pontos | pedido: deixar o GTM mais bonito |
| 30/11/2026 | Celular: tabelas viram cartões | pedido: deixar o celular mais bonito |

**Regra que vale daqui para frente:** movimento forte, mas sempre desligado com `prefers-reduced-motion`; tipografia arredondada e amigável; preto e azul; nunca roxo/lilás.

## Animações em uso

Letreiro de aeroporto no título · troca de página com View Transitions · marcador deslizante nas abas · faixa rolante de números · números que contam até o valor novo e piscam quando o filtro muda · blocos que surgem ao rolar · barras de gráfico em cascata e linhas desenhadas ponto a ponto · barras de tabela que se enchem · linhas de tabela em cascata · brilho que segue o mouse · conteúdo que esmaece enquanto carrega.
