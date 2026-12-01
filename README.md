# DADOS-PORTFOLIO

Site de consulta do portfólio de cursos (análise de portfólio + módulo GTM).
Especificação: [`docs/BRIEF.md`](docs/BRIEF.md) · Pendências: [`docs/PENDENCIAS.md`](docs/PENDENCIAS.md) · Regras: [`CLAUDE.md`](CLAUDE.md)

```
Fonte (arquivos) → carga/ (Python, service_role) → Supabase
                                                    ├─ public: tabelas + RLS + RPCs
                                                    └─ resumo: materialized views (fora da API)
                                                          ↓  supabase-js (anon + sessão)
                                                    web/ (HTML/CSS/JS estático)
```

## Estado

| Etapa | Situação |
|---|---|
| 1. Fundação | feita |
| 2. Banco (tabelas, índices, pg_trgm, RLS) | feita e testada |
| 3. Seed fictício | feito (150 cursos, 20 unidades, 40 polos, ~2.500 SKUs, 13 meses) |
| 4. Resumos + RPCs + pg_cron | feita e testada (cron só no Supabase) |
| 5. Casca do site (login, layout, navegação, filtros em cascata, URL) | feita e verificada no navegador |
| 6. Páginas de portfólio (7) | feitas |
| 7. Páginas GTM (6) | feitas |
| 8. Carga real | aguardando formato da base |
| 9. Revisão final + auditoria de segurança | a fazer |

## Banco

Migrations em `supabase/migrations/` (aplicar em ordem):

| Arquivo | Conteúdo |
|---|---|
| `…01_extensoes_e_config` | `pg_trgm`, schema `resumo`, tabela `config` |
| `…02_tabelas` | dimensões, fatos, GTM, acesso |
| `…03_indices` | índices de filtro e GIN trigram |
| `…04_rls_e_acesso` | `pode_ler()`, RLS em todas as tabelas, front só lê |
| `…05_resumos` | materialized views, filtro global, `resumo.atualizar()` |
| `…06_rpcs_portfolio` | uma RPC por página de portfólio + busca/fichas |
| `…07_rpcs_gtm` | RPCs do GTM |
| `…08_agendamento_cron` | refresh diário 03:00 (Brasília) |
| `…09_rpcs_exportacao` | base detalhada de SKUs e de solicitações para exportar (paginada) |

RPCs que o front chama: `rpc_filtros`, `rpc_composicao`, `rpc_dinamica`, `rpc_cobertura`, `rpc_polos`,
`rpc_comparacao`, `rpc_sobreposicao`, `rpc_busca`, `rpc_ficha_curso`, `rpc_ficha_unidade`,
`rpc_gtm_filtros`, `rpc_gtm_radar`, `rpc_gtm_consulta`, `rpc_gtm_calendario`, `rpc_gtm_tipo_demanda`,
`rpc_gtm_fdi`, `rpc_gtm_mapeamento`, `rpc_exportar_skus`, `rpc_exportar_solicitacoes`.

### Aplicar no Supabase

1. Criar o projeto. Em *Settings → API → Exposed schemas*, **não** incluir `resumo`.
2. Rodar as migrations em ordem (SQL Editor ou `supabase db push`).
3. Desenvolvimento: `python supabase/seed/gerar_seed.py` e rodar `supabase/seed/seed.sql`.
4. Cadastrar os e-mails liberados em `public.usuario_autorizado` (pelo SQL Editor, nunca pelo front).
5. *Authentication → Providers → Email*: ligar o link mágico e desligar o cadastro aberto, se possível.

### Rodar o site localmente (sem Supabase)

```
cd tests
npm install
npm run dev       # http://localhost:5173
```

O servidor local imita o Supabase (RPC, RLS, link mágico) sobre o seed fictício.
Entre com `pessoa.portfolio@exemplo.com.br`; o link de acesso aparece no terminal.
Para percorrer todas as páginas em desktop e 320px com screenshots:
`python tests/verificar_site.py` (com o servidor rodando).

### Testar o banco sem Supabase

```
cd tests
npm install
npm test          # DEBUG=1 npm test mostra os erros das RPCs
```

Roda tudo num Postgres em memória (PGlite): migrations, seed, RLS (anon, autorizado, inativo,
intruso, tentativa de escrita) e cada RPC, incluindo a checagem
`ativos(m) − ativos(m−1) = entradas(m) − saídas(m)`.

## Demonstração (sem Supabase)

Modo `demo`: o banco (migrations + seed fictício) roda dentro do navegador com PGlite.
Todas as páginas, filtros e exportações funcionam; nada é dado real.

```
cd deploy
npm install
npm run build      # gera deploy/dist (site) e deploy/saida/portfolio-consulta.html (arquivo único)
npm run servir     # testa o site em http://localhost:5174
cd dist && npx vercel deploy --prod --yes   # publica (login uma vez: npx vercel login)
```

- `deploy/dist`: site estático; o banco vai pronto em `demo/banco.tar.gz`.
- `portfolio-consulta.html`: um arquivo só (~33 MB) com tudo embutido; abre com dois cliques, sem internet.
- Quando o Supabase estiver ligado, o site normal (`web/` com `config.js` preenchido) substitui a demonstração.
