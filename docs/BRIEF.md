# Brief para o Claude Code — Site de Consulta do Portfólio (Portfólio + GTM)

Atualizado em 30/11/2026. Este documento é a especificação completa do projeto. Leia inteiro antes de começar e siga as regras da seção 9 sem exceção.

---

## 1. Contexto e objetivo

Site de consulta do portfólio de cursos da YDUQS (marcas Estácio, Wyden e demais), usado por um grupo restrito de pessoas da empresa (Portfólio, GTM, BUs, Sites e áreas relacionadas).

O site tem dois blocos:

1. **Análise de portfólio** — o que existe, onde existe e como muda ao longo do tempo.
2. **Módulo GTM** — o que vai ser lançado, quando e de que tipo, substituindo as planilhas separadas por marca por um único link com filtros.

Requisitos gerais:
- Visual limpo, de grande escala, **preto e branco** como cores principais (cinzas permitidos; cor só para destaque pontual em gráficos, nunca roxo/lilás).
- Rápido mesmo com muitos filtros combinados.
- Seguro: nenhuma chave privilegiada no front-end.
- Interface toda em **português**.

---

## 2. Vocabulário obrigatório

| Termo | Significado |
|---|---|
| **Forma de entrega** | EAD, ao vivo, presencial, semipresencial. **Não** usar "modalidade", "modelo" nem "formato de entrega" na interface. No banco, usar a coluna `forma_entrega`. |
| **Curso mestre** | Chave comum do curso. O código original do curso muda conforme a forma de entrega, por isso existe `cod_curso_mestre`. |
| **SKU** | Curso × unidade × forma de entrega. |
| **Unidade** | A faculdade (campus/IES). |
| **Polo** | Ponto de apoio, entidade separada da unidade. |
| **PortFlow** | App de solicitações de portfólio (Power Apps). Cada solicitação tem um ID. |
| **FDI** | Formas de ingresso disponíveis por curso (significado ainda a confirmar — ver pendências). |
| **Ciclo** | Período de captação, ex.: `27.1`. |

---

## 3. Stack e arquitetura

```
Fonte externa (arquivos/planilhas — NÃO é o Databricks)
        │  script de carga (Python), fora da página, com service_role em variável de ambiente
        ▼
Supabase (PostgreSQL)
  ├─ tabelas de staging (dado bruto)
  ├─ tabelas dimensão e fato (dado padronizado)
  ├─ materialized views de resumo por página  ← atualizadas pelo pg_cron
  └─ funções RPC com todos os filtros globais
        │  supabase-js com chave anon + sessão do usuário logado (RLS ativo)
        ▼
Site estático HTML/CSS/JavaScript (sem framework)
  ├─ js/dados.js    → buscar no Supabase
  ├─ js/filtros.js  → estado único + aplicar filtros
  └─ js/render.js   → KPIs, gráficos (Chart.js), tabelas
```

**Princípio:** o banco faz o trabalho pesado uma vez, de forma agendada; a página só filtra e desenha.

Estrutura de pastas sugerida:

```
/
├─ CLAUDE.md                 (cópia resumida das regras da seção 9)
├─ .gitignore                (inclui .env)
├─ .env.example
├─ supabase/
│  ├─ migrations/            (DDL numerado: tabelas, índices, RLS, views, RPCs, cron)
│  └─ seed/                  (dados fictícios para desenvolvimento)
├─ carga/
│  ├─ carregar.py            (lê a fonte, padroniza, grava no Supabase)
│  └─ requirements.txt
└─ web/
   ├─ index.html
   ├─ css/estilo.css
   ├─ js/config.js           (URL e chave anon — nunca service_role)
   ├─ js/dados.js
   ├─ js/filtros.js
   ├─ js/render.js
   └─ paginas/               (uma por módulo/aba)
```

---

## 4. Modelo de dados

Usar este modelo como ponto de partida (rascunho aprovado). Tipos corretos: `date` para datas, `integer` para códigos numéricos, `boolean` para sim/não.

```
-- Análise de portfólio
dim_curso            cod_curso_mestre (PK), nome_padronizado, area_conhecimento, grau
map_curso_codigo     cod_curso_original (PK), cod_curso_mestre (FK), marca, forma_entrega
dim_unidade          cod_unidade (PK), nome, marca, municipio, uf, regiao, cluster, lat, lon
dim_polo             cod_polo (PK), nome, cod_unidade (FK), tipologia, tipo_operacao,
                     municipio, uf, regiao, lat, lon
fato_sku             cod_sku (PK), cod_curso_original (FK), cod_curso_mestre (FK),
                     cod_unidade (FK), cod_polo (FK, opcional), forma_entrega,
                     data_inicio, data_fim, ativo, classificacao_lancamento
sku_snapshot_mensal  mes_ref, cod_sku (PK composta), ativo

-- Módulo GTM
calendario_captacao  marca, forma_entrega, ciclo, tipo_marco, data (PK composta)
solicitacao          id_portflow (PK), id_pai (FK opcional → sub-IDs), cod_curso_mestre (FK),
                     marca, forma_entrega, tipo_demanda, mes_previsto,
                     data_prevista_subida, status, etapa_atual
solicitacao_etapa    id_portflow (FK), etapa (Portfólio, Sites, Mídia...), status, data
curso_fdi            cod_curso_mestre (FK), marca, forma_entrega, forma_ingresso, ativo

-- Acesso
usuario_autorizado   email (PK), nome, area, ativo
```

Observações:
- `id_pai` permite um ID principal por solicitação com sub-IDs.
- `solicitacao_etapa` prepara o acompanhamento de ponta a ponta (Portfólio → Sites → Mídia).
- O histórico mensal (`sku_snapshot_mensal`) e a `classificacao_lancamento` **já vêm prontos na base**; não recalcular.
- `tipo_demanda`: `curso novo na marca` ou `inclusão de forma de entrega`.

---

## 5. Módulos e páginas

**Filtros globais (todas as páginas de portfólio):** marca, forma de entrega, região, unidade, tipologia de polo, tipo de operação, área do conhecimento e grau. Filtros em cascata (as opções de cada filtro vêm dos dados já filtrados pelos outros) e salvos na URL.

### 5.1 Análise de portfólio

| Página | Conteúdo |
|---|---|
| **Composição** | Volumetria de cursos e SKUs; média de SKUs por curso (largura × profundidade); SKUs por marca, forma de entrega, área do conhecimento e grau. |
| **Dinâmica** | Lançamentos no período; lançamentos por classificação; peso dos lançamentos; saldo vs. mês anterior e vs. ano anterior; saldo por marca/forma de entrega/região/área; entradas e saídas; taxa de renovação. |
| **Cobertura** | Índice de cobertura por unidade; cursos ausentes por unidade; matriz curso × unidade; matriz curso × forma de entrega; cursos com uma só forma de entrega; portfólio base vs. nichados; densidade por município; mapa de calor por região. |
| **Polos e tipo de operação** | Volumetria e SKUs por tipologia e por tipo de operação; cobertura e cursos ausentes por tipologia; distribuição por região e município. |
| **Comparação** | Entre unidades; entre polos da mesma tipologia; por cluster; lacunas de vizinhança. |
| **Sobreposição** | Entre marcas; entre formas de entrega na mesma praça; duplicidade de nomenclatura (pares sugeridos por `pg_trgm` para revisão humana). |
| **Consulta** | Ficha do curso e ficha da unidade (busca por nome com debounce). |

### 5.2 Módulo GTM

| Página | Conteúdo |
|---|---|
| **Calendário de captação** | Datas de virada por marca e forma de entrega, por ciclo. |
| **Radar mensal de lançamentos** | Cursos previstos por mês, com o **nome do curso em destaque** (não só o SKU), forma de entrega, previsão de subida e ID do PortFlow. |
| **Tipo de demanda** | Separação entre curso novo na marca e inclusão de forma de entrega. |
| **Consulta centralizada** | Uma única tabela filtrável substituindo as planilhas por marca. |
| **FDI** | Formas de ingresso disponíveis para cada curso ativo, apresentadas de forma intuitiva. |
| **Mapeamento de solicitações** | Registro das informações mais pedidas ao time de Portfólio, para identificar o que pode ser automatizado (pode começar como tabela simples). |

### 5.3 Evoluções futuras (não implementar agora; só não bloquear no modelo)
- Certificações, considerando o projeto do novo SIA.
- Conexão do PortFlow com o Agente de GTM.
- Acompanhamento completo por ID principal e sub-IDs (Portfólio → Sites → Mídia).

---

## 6. Acesso

- Grupo restrito → **login com Supabase Auth** (link mágico por e-mail), liberando apenas e-mails presentes em `usuario_autorizado`.
- RLS: política de `SELECT` para `authenticated` condicionada a `auth.email()` estar em `usuario_autorizado` com `ativo = true`. Nenhuma política de escrita para o front-end.
- Esta decisão ainda está marcada como pendente; implementar de forma que trocar para leitura pública (`anon`) seja uma alteração só nas políticas.

---

## 7. Carga de dados

- Script Python em `carga/`, executado fora da página, usando a `service_role` lida de variável de ambiente.
- Fluxo: arquivo fonte → staging → padronização (`TRIM`, `UPPER`, `COALESCE(..., 'SEM ...')`) → dimensões e fatos → `REFRESH MATERIALIZED VIEW CONCURRENTLY`.
- Gerar a tabela de pares de nomes semelhantes (`pg_trgm`, `similarity` acima de um limiar configurável) na carga.
- Enquanto o formato real da base não for entregue, criar **dados fictícios** em `supabase/seed/` que respeitem o modelo, para desenvolver as telas.

---

## 8. Pendências (não decidir sozinho — deixar configurável e perguntar)

- [ ] Acesso público ou com login (padrão adotado: login).
- [ ] Chave do curso mestre: código comum entre formas de entrega/marcas ou nome padronizado?
- [ ] SKU de EAD/semipresencial é registrado no polo ou na unidade?
- [ ] Turno ou outra dimensão compõe o SKU?
- [ ] Critério de cluster de unidades. Proposta: faixas por porte (pequena, média, grande) pela quantidade de SKUs e de cursos distintos.
- [ ] Critério de vizinhança. Proposta: mesma marca no mesmo município ou num raio configurável (ex.: 50 km) por latitude/longitude.
- [ ] Confirmar o significado de FDI e a origem desse dado.
- [ ] Origem das datas de virada de captação e das previsões de subida.
- [ ] Como os dados do PortFlow chegam ao Supabase (exportação, lista do SharePoint, Power Automate).

---

## 9. Regras do projeto (obrigatórias)

### 9.1 SQL
- Índice nas colunas de filtro; em índice composto, a coluna mais filtrada primeiro. Não indexar toda coluna.
- Busca por texto com `pg_trgm` + índice GIN.
- Resumos de cada página em **materialized view** com índice único (para `REFRESH CONCURRENTLY`) e atualização diária via `pg_cron`.
- `COUNT(DISTINCT)` não pode ser somado entre linhas agregadas: calcular a partir do detalhe ou pré-calcular por combinação.
- **Uma função RPC por página** recebendo todos os filtros como `text[]`; `NULL` = não filtrar.
- Nunca `SELECT *`. Padronizar na carga, nunca no `WHERE`. Joins por chave, nunca por nome. `DISTINCT` só com motivo real. Funções de janela em vez de self-joins.
- Consulta lenta → `EXPLAIN ANALYZE`; `Seq Scan` em tabela grande indica índice faltando.

### 9.2 Segurança
- **RLS ativo em todas as tabelas.**
- Front-end usa somente a chave `anon` (com a sessão do usuário). A `service_role` **nunca** vai para a página nem para o repositório.
- `.env` no `.gitignore`; fornecer `.env.example`.
- Antes de publicar, rodar uma auditoria de segurança seguindo a skill de referência do projeto: https://github.com/cloudflare/security-audit-skill

### 9.3 JavaScript
- Três blocos independentes: buscar (`dados.js`), filtrar (`filtros.js`), desenhar (`render.js`).
- **Estado único** dos filtros; uma só função `aplicarFiltros()` recalcula, redesenha e salva o estado na URL (`location.hash`).
- supabase-js: limite de 1000 linhas por requisição → `.range()` ou resumo; nunca `.select('*')`; `count: 'estimated'`; preferir `.in()`; sempre tratar `error` e mostrar mensagem na tela.
- Debounce de ~250 ms na busca; paginação de 50–100 linhas nas tabelas de detalhe.
- Montar HTML de tabela numa string e inserir uma vez (nunca `innerHTML +=` em laço).
- Gráficos: atualizar (`chart.update()`) em vez de recriar.
- Cache em memória por combinação de filtros.
- Volume no navegador: até ~50 mil linhas filtrar em JS; acima disso, agregar no banco.

### 9.4 Checklist antes de publicar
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

---

## 10. Ordem de execução sugerida

1. **Fundação:** repositório, `.gitignore`, `.env.example`, `CLAUDE.md` com as regras da seção 9.
2. **Banco:** migrations com tabelas, chaves, índices, `pg_trgm`, RLS e tabela `usuario_autorizado`.
3. **Seed:** dados fictícios coerentes (2 marcas, ~20 unidades, ~40 polos, ~150 cursos mestres, 12 meses de snapshot, solicitações com sub-IDs).
4. **Resumos e RPCs:** materialized views + funções com filtros globais + `pg_cron`.
5. **Casca do site:** login, layout preto e branco, navegação entre módulos, barra de filtros globais em cascata, estado na URL.
6. **Páginas de portfólio:** Composição → Dinâmica → Cobertura → Polos → Comparação → Sobreposição → Consulta.
7. **Páginas GTM:** Radar mensal → Consulta centralizada → Calendário → Tipo de demanda → FDI → Mapeamento.
8. **Carga real:** script Python, quando o formato da base for entregue.
9. **Revisão:** checklist da seção 9.4 e auditoria de segurança.

Ao fim de cada etapa, mostrar o que foi feito e o que depende de alguma pendência da seção 8.
