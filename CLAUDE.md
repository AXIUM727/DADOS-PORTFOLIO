# DADOS-PORTFOLIO — Site de consulta do portfólio (Portfólio + GTM)

Site de consulta do portfólio de cursos da YDUQS para um grupo restrito de pessoas. A especificação completa está em `docs/BRIEF.md`; leia antes de mudar algo estrutural.

Stack: Supabase (Postgres + Auth + RLS + pg_cron) → site estático HTML/CSS/JS sem framework (`web/`). A carga em Python (`carga/`) roda fora da página.

## Vocabulário (obrigatório na interface)
- **Forma de entrega** (EAD, ao vivo, presencial, semipresencial). Nunca "modalidade", "modelo" nem "formato de entrega". Coluna: `forma_entrega`.
- **Curso mestre** (`cod_curso_mestre`), **SKU** (curso × unidade × forma de entrega), **Unidade** (faculdade), **Polo** (entidade separada), **PortFlow** (ID da solicitação), **FDI**, **Ciclo** (ex.: `27.1`).
- Interface toda em português. Tema escuro preto e branco (cinzas ok) com azul `#3D8BFF` como único destaque, **nunca roxo/lilás** (escolha do usuário em 30/11/2026).
- Fontes servidas pelo site (sem CDN): Nunito Sans (tudo; arredondada e larga — o usuário recusou fontes condensadas/quadradas como Big Shoulders).
- Muito movimento é desejado, mas sempre: desligado com `prefers-reduced-motion`, e nada escondido só por CSS (a classe que esconde é posta pelo JS).

## Regras — SQL
- Índice nas colunas de filtro; em índice composto, a coluna mais filtrada primeiro. Não indexar toda coluna.
- Busca por texto: `pg_trgm` + índice GIN.
- Resumo de cada página em materialized view com índice único (`REFRESH ... CONCURRENTLY`), atualização diária via `pg_cron`.
- `COUNT(DISTINCT)` não se soma entre linhas agregadas: calcular do detalhe ou pré-calcular por combinação.
- Uma função RPC por página, com todos os filtros como `text[]`; `NULL` = não filtrar.
- Nunca `SELECT *`. Padronizar na carga, nunca no `WHERE`. Join por chave, nunca por nome. `DISTINCT` só com motivo real. Funções de janela em vez de self-join.
- Consulta lenta → `EXPLAIN ANALYZE`; `Seq Scan` em tabela grande = índice faltando.
- `sku_snapshot_mensal` e `classificacao_lancamento` já vêm prontos da base: não recalcular.

## Regras — Segurança
- RLS ativo em **todas** as tabelas. Materialized views não têm RLS: ficam no schema `resumo` (fora da API) e só são lidas pelas RPCs, que checam `public.pode_ler()`.
- Front-end usa só a chave `anon` + sessão do usuário. A `service_role` nunca vai para `web/` nem para o repositório.
- `.env` no `.gitignore`; manter `.env.example` atualizado.
- Antes de publicar: auditoria de segurança seguindo https://github.com/cloudflare/security-audit-skill

## Regras — JavaScript
- Três blocos: buscar (`js/dados.js`), filtrar (`js/filtros.js`), desenhar (`js/render.js`).
- Estado único dos filtros; uma só `aplicarFiltros()` recalcula, redesenha e grava o estado em `location.hash`.
- supabase-js: limite de 1000 linhas → `.range()` ou resumo; nunca `.select('*')`; `count: 'estimated'`; preferir `.in()`; sempre tratar `error` e mostrar na tela.
- Debounce ~250 ms na busca; paginação de 50–100 linhas nas tabelas de detalhe.
- HTML de tabela montado numa string e inserido uma vez (nunca `innerHTML +=` em laço).
- Gráficos (Chart.js): `chart.update()`, não recriar.
- Cache em memória por combinação de filtros.
- Até ~50 mil linhas: filtrar em JS; acima disso, agregar no banco.

## Checklist antes de publicar
- [ ] RLS ativo em todas as tabelas
- [ ] Nenhuma `service_role` no front-end ou no repositório
- [ ] Índices nas colunas de filtro
- [ ] Materialized views com atualização agendada
- [ ] Nenhum `SELECT *` / `.select('*')`
- [ ] Paginação nas tabelas de detalhe
- [ ] Debounce na busca
- [ ] Erros visíveis na tela
- [ ] Testado com todos os filtros vazios e com combinações sem resultado
- [ ] Verificada a pausa por inatividade do plano do Supabase
- [ ] Auditoria de segurança executada

## Pendências (não decidir sozinho — deixar configurável e perguntar)
Ver `docs/BRIEF.md` seção 8 e `docs/PENDENCIAS.md`. Parâmetros configuráveis ficam na tabela `public.config`.
