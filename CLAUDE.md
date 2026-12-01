# DADOS-PORTFOLIO — Site de consulta do portfólio (Portfólio + GTM)

Site de consulta do portfólio de cursos da YDUQS para um grupo restrito de pessoas. Especificação original: `docs/BRIEF.md`. Regras completas com o porquê: `docs/REGRAS.md`. Leia antes de mudar algo estrutural.

Stack: Supabase (Postgres + Auth + RLS + pg_cron) → site estático HTML/CSS/JS sem framework (`web/`). A carga em Python (`carga/`) roda fora da página. Demonstração com PGlite no navegador (`deploy/`).

## Onde está cada coisa
- Arquitetura e contrato de página: `docs/ARQUITETURA.md`
- Tabelas, views, RPCs e indicadores: `docs/BANCO.md`
- Rodar, testar, criar página/filtro, componentes de `render.js`: `docs/DESENVOLVIMENTO.md`
- Supabase, Vercel e HTML único: `docs/DEPLOY.md` · Segurança: `docs/SEGURANCA.md` · Decisões: `docs/DECISOES.md`

## Antes de terminar qualquer mudança
- `cd tests && npm test` (banco, RLS, RPCs). Mudou SQL? Reinicie `npm run dev`.
- Com `npm run dev` rodando: `python tests/verificar_site.py` (todas as páginas, 1440 e 320 px, exportação, tema).
- Mudança no banco = migration **nova**; nunca editar migration aplicada.

## Vocabulário (obrigatório na interface)
- **Forma de entrega** (EAD, ao vivo, presencial, semipresencial). Nunca "modalidade", "modelo" nem "formato de entrega". Coluna: `forma_entrega`.
- **Curso mestre** (`cod_curso_mestre`), **SKU** (curso × unidade × forma de entrega), **Unidade** (faculdade), **Polo** (entidade separada), **PortFlow** (ID da solicitação), **FDI**, **Ciclo** (ex.: `27.1`).
- Interface toda em português.

## Visual (decidido com o usuário — ver docs/DECISOES.md)
- Tema escuro **preto e azul** (`#3D8BFF`) por padrão + tema claro (`#1F6FE5`). Azul é o único destaque. **Nunca roxo/lilás.**
- Fonte **Nunito Sans** (arredondada, larga), títulos sem caixa alta. O usuário recusou fontes condensadas/quadradas.
- Conteúdo em cartões (`R.bloco`) e seções (`R.secao`). Cores sempre por variável CSS / `R.CORES`, nunca fixas no JS.
- Muito movimento é desejado, mas: desligado com `prefers-reduced-motion`, e nada escondido só por CSS (a classe que esconde é posta pelo JS).
- Celular no mesmo nível do desktop; testar em 320 px. Tabelas viram cartões (`empilhar: false` só em matrizes).

## Regras — SQL
- Índice nas colunas de filtro; em índice composto, a coluna mais filtrada primeiro. Não indexar toda coluna.
- Busca por texto: `pg_trgm` + índice GIN.
- Resumo em materialized view com índice único (`REFRESH ... CONCURRENTLY`), atualização diária via `pg_cron`.
- `COUNT(DISTINCT)` não se soma entre linhas agregadas: calcular do detalhe.
- Uma RPC por página, com todos os filtros como `text[]`; `NULL` = não filtrar. RPC: `SECURITY DEFINER`, `search_path = ''`, `perform resumo.exigir_acesso()` primeiro, grant explícito a anon/authenticated.
- Nunca `SELECT *`. Padronizar na carga, nunca no `WHERE`. Join por chave, nunca por nome. `DISTINCT` só com motivo real. Funções de janela em vez de self-join.
- `sku_snapshot_mensal` e `classificacao_lancamento` já vêm prontos da base: não recalcular.

## Regras — Segurança
- RLS ativo em **todas** as tabelas. Materialized views ficam no schema `resumo` (fora da API) e só são lidas pelas RPCs.
- Front-end usa só a chave `anon` + sessão. A `service_role` nunca vai para `web/` nem para o repositório.
- CSP restrita: nada de CDN, `style=""` ou `<script>` embutido; texto do banco sempre por `R.esc()`.
- `.env` no `.gitignore`; manter `.env.example` atualizado. `vercel link` cria `.env.local` na pasta vinculada: apague.
- Antes de publicar com dados reais: auditoria seguindo https://github.com/cloudflare/security-audit-skill

## Regras — JavaScript
- Três blocos: buscar (`js/dados.js`), filtrar (`js/filtros.js`), desenhar (`js/render.js`).
- Estado único dos filtros; só `aplicarFiltros()` recalcula, redesenha e grava em `location.hash`.
- supabase-js: limite de 1000 linhas → `.range()` ou resumo; sempre tratar `error` e mostrar na tela.
- Debounce ~250 ms; paginação de 50–100 linhas; HTML de tabela numa string só; `chart.update()`, não recriar; cache por combinação de filtros.

## Pendências (não decidir sozinho — deixar configurável e perguntar)
`docs/PENDENCIAS.md`. Parâmetros configuráveis ficam na tabela `public.config`.
