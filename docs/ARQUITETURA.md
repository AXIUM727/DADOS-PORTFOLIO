# Arquitetura

## Visão geral

```
┌──────────────────────┐     ┌──────────────────────────────────────────────┐
│ Fonte da base        │     │ Supabase (PostgreSQL)                         │
│ arquivos / planilhas │──►  │                                               │
│ PortFlow (a definir) │     │  public  ─ tabelas dimensão, fato, GTM       │
└──────────────────────┘     │          ─ RLS em todas (só leitura)          │
     carga/ (Python)         │          ─ RPCs: uma por página               │
     service_role no .env    │  resumo  ─ materialized views (fora da API)   │
                             │          ─ refresh diário 03:00 (pg_cron)     │
                             └───────────────────────┬──────────────────────┘
                                                     │ supabase-js
                                                     │ chave anon + sessão do usuário
                             ┌───────────────────────▼──────────────────────┐
                             │ web/ — site estático (HTML, CSS, JS puro)     │
                             │  dados.js ─ buscar   filtros.js ─ filtrar     │
                             │  render.js ─ desenhar  paginas/ ─ 13 páginas  │
                             └──────────────────────────────────────────────┘
```

**Princípio:** o banco faz o trabalho pesado uma vez, de forma agendada; a página só filtra e desenha.

## Banco (resumo)

Detalhes completos em [BANCO.md](BANCO.md).

1. **Tabelas** (`public`): dimensões (`dim_curso`, `dim_unidade`, `dim_polo`, `map_curso_codigo`), fatos (`fato_sku`, `sku_snapshot_mensal`), GTM (`solicitacao`, `solicitacao_etapa`, `calendario_captacao`, `curso_fdi`, `pedido_informacao`) e acesso (`usuario_autorizado`, `config`).
2. **Materialized views** (`resumo`): o detalhe já desnormalizado e padronizado (`sku_base`, `sku_mensal`, `vizinhanca`, `solicitacao_base`). Ficam num schema **não exposto** pela API, porque views materializadas não têm RLS.
3. **RPCs** (`public.rpc_*`): uma por página. Recebem todos os filtros como `text[]` (`NULL` = não filtrar), checam o acesso e devolvem **um único JSON** com tudo que a página desenha.

### Por que "detalhe + agregação na RPC" e não um resumo por combinação

`COUNT(DISTINCT)` não pode ser somado entre linhas agregadas, e 8 filtros combinados tornam inviável pré-calcular todas as combinações. Então cada view guarda o **detalhe já pronto** (os joins são feitos uma vez por dia) e a RPC agrega a partir dele com os filtros aplicados. A função de filtro (`resumo.sku_filtrado`) é SQL simples e o Postgres a "inlina", usando os índices da view.

## Front-end

Sem framework. Módulos ES nativos. Três blocos independentes, como pede o brief:

| Arquivo | Bloco | Responsabilidade |
|---|---|---|
| `js/dados.js` | **buscar** | única parte que fala com a rede: sessão, autorização, RPCs com cache por combinação de filtros, paginação de 1000 em 1000, tradução de erros |
| `js/filtros.js` | **filtrar** | estado único dos filtros e a função `aplicarFiltros()`, que recalcula, redesenha e grava o estado na URL; barra de filtros em cascata |
| `js/render.js` | **desenhar** | KPIs, tabelas paginadas, gráficos (Chart.js), etiquetas, trilha de etapas, animações, formatação pt-BR |
| `js/app.js` | casca | entrada (login), navegação, troca de página com View Transitions |
| `js/ferramentas.js` | ferramentas | janelas de exportar e de gráfico ampliado, troca de tema |
| `js/exportar.js` | arquivos | gera CSV e **.xlsx real** no navegador (zip + XML), sem biblioteca |
| `js/demo.js` | demonstração | banco PGlite no navegador (só no modo `demo`) |
| `js/tema.js` | tema | aplica o tema salvo antes de a página desenhar |
| `js/config.js` | configuração | URL e chave **anon** do Supabase; ambiente |

### Ciclo de uma interação

```
pessoa marca um filtro
  → filtros.js atualiza o estado único (espera 250 ms por outros cliques)
  → aplicarFiltros()
       ├─ grava o estado em location.hash
       ├─ dados.rpc('rpc_filtros', …)   opções em cascata   ┐ em paralelo,
       └─ pagina.carregar(params)       dados da página     ┘ com cache
  → pagina.atualizar(dados) → render.js atualiza KPIs, tabelas e gráficos (chart.update(), sem recriar)
```

### Contrato de uma página (`web/paginas/*.js`)

```js
export default {
  id: 'composicao',              // usado na URL: #/composicao
  modulo: 'portfolio',           // 'portfolio' | 'gtm'
  titulo: 'Composição',
  descricao: '…',
  filtros: [...],                // opcional: chaves de filtro (padrão: as do módulo)
  extras: { q: '' },             // opcional: estado próprio da página, salvo na URL
  montar(estado)   { return '<html da estrutura>' },  // uma vez por visita
  carregar(params, estado) { return rpc('rpc_x', params) },
  atualizar(dados, estado, ctx) { /* preenche KPIs, tabelas, gráficos */ },
  opcoes(dados)    { return { ciclo: [...] } },       // opcional: opções de filtros próprios
  exportaveis(dados) { return [{ titulo, colunas, linhas }] }, // opcional: dados extras para exportar
};
```

`montar` cria a estrutura uma vez; `atualizar` só troca o conteúdo. É isso que permite os gráficos fazerem `chart.update()` (com animação) em vez de serem recriados a cada filtro.

### Estado na URL

```
#/cobertura?marca=ESTÁCIO&forma_entrega=EAD&ausentes=1003
 └ página   └ filtros globais (repetidos = vários valores)  └ extras da página
```

## Modo demonstração

Quando `CONFIG.AMBIENTE = 'demo'`, `dados.js` carrega `demo.js` (import dinâmico) em vez do Supabase:

- O banco inteiro (migrations + seed já executados) vai empacotado em `banco.tar.gz` e é aberto pelo **PGlite** (Postgres compilado para WebAssembly) dentro do navegador.
- As RPCs são chamadas no mesmo formato do PostgREST, como o papel `authenticated`, com o mesmo RLS.
- Nenhum dado sai do navegador. Ninguém precisa de login.

O build (`deploy/construir.mjs`) gera duas saídas: o site estático (`deploy/dist`, publicado na Vercel) e um **arquivo HTML único** com tudo embutido em base64, que abre via `file://`.

## Ambientes

| Ambiente | `AMBIENTE` | Dados | Login |
|---|---|---|---|
| Produção | `producao` | Supabase real | link mágico + `usuario_autorizado` |
| Local | `local` | PGlite no servidor `tests/servidor_local.mjs` | link mágico simulado (entra em um clique) |
| Demonstração | `demo` | PGlite no navegador | nenhum |

## Estrutura de pastas

```
web/
  index.html              CSP restrita, carrega tema.js (síncrono), vendor e app.js (módulo)
  css/estilo.css          tokens (variáveis), temas escuro/claro, componentes, celular
  js/                     blocos descritos acima
  paginas/index.js        registro e ordem das páginas
  paginas/*.js            uma página por arquivo
supabase/
  migrations/             0001 extensões/config · 0002 tabelas · 0003 índices · 0004 RLS
                          0005 views + filtro + atualizar() · 0006 RPCs portfólio
                          0007 RPCs GTM · 0008 pg_cron · 0009 RPCs de exportação
  seed/gerar_seed.py      dados fictícios determinísticos → seed.sql
tests/
  banco_local.mjs         monta o Postgres em memória (stub do Supabase + migrations + seed)
  testar_banco.mjs        testes de migrations, coerência e RLS
  testar_rpcs.mjs         testes de cada RPC
  servidor_local.mjs      imita o Supabase (RPC, tabela, auth) para rodar o site local
  verificar_site.py       Playwright: todas as páginas em 1440px e 320px, exportação, tema
deploy/
  construir.mjs           build da demonstração (site + HTML único)
```
