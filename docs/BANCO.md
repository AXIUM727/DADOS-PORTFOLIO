# Banco de dados

PostgreSQL no Supabase. Tudo é criado pelas migrations em `supabase/migrations/`, aplicadas em ordem.

| Migration | Conteúdo |
|---|---|
| `…01_extensoes_e_config` | `pg_trgm`, schema `resumo`, tabela `config` |
| `…02_tabelas` | dimensões, fatos, GTM, acesso |
| `…03_indices` | índices de filtro e de busca (GIN trigram) |
| `…04_rls_e_acesso` | `pode_ler()`, RLS em todas as tabelas, privilégios só de leitura |
| `…05_resumos` | materialized views, funções de filtro, `resumo.atualizar()` |
| `…06_rpcs_portfolio` | RPCs das páginas de portfólio + busca e fichas |
| `…07_rpcs_gtm` | RPCs do GTM |
| `…08_agendamento_cron` | refresh diário via `pg_cron` |
| `…09_rpcs_exportacao` | base detalhada de SKUs e de solicitações (paginada) |

## Padronização dos valores

Textos chegam **padronizados pela carga**: `TRIM` + `UPPER` + `COALESCE(…, 'SEM …')`. Exemplos: `ESTÁCIO`, `EAD`, `AO VIVO`, `SEM POLO`, `SEM CLASSIFICAÇÃO`. O site converte para "Título" na tela. Nunca padronizar no `WHERE`.

Formas de entrega aceitas (CHECK): `EAD`, `AO VIVO`, `PRESENCIAL`, `SEMIPRESENCIAL`.

## Tabelas (`public`)

### Análise de portfólio

| Tabela | Chave | Colunas |
|---|---|---|
| `dim_curso` | `cod_curso_mestre` | `nome_padronizado`, `area_conhecimento`, `grau` |
| `map_curso_codigo` | `cod_curso_original` | `cod_curso_mestre` → dim_curso, `marca`, `forma_entrega` |
| `dim_unidade` | `cod_unidade` | `nome`, `marca`, `municipio`, `uf`, `regiao`, `cluster`, `lat`, `lon` |
| `dim_polo` | `cod_polo` | `nome`, `cod_unidade` → dim_unidade, `tipologia`, `tipo_operacao`, `municipio`, `uf`, `regiao`, `lat`, `lon` |
| `fato_sku` | `cod_sku` | `cod_curso_original`, `cod_curso_mestre`, `cod_unidade`, `cod_polo` (opcional), `forma_entrega`, `data_inicio`, `data_fim`, `ativo`, `classificacao_lancamento` |
| `sku_snapshot_mensal` | (`mes_ref`, `cod_sku`) | `ativo` — **vem pronto da base, não recalcular** |
| `par_nome_semelhante` | (`cod_curso_a`, `cod_curso_b`) | `similaridade`, `revisado` — gerado na carga |

SKU = curso × unidade × forma de entrega. Em EAD/semipresencial o SKU tem `cod_polo` e `cod_unidade` é a unidade-mãe do polo (pendência: confirmar).

### GTM

| Tabela | Chave | Colunas |
|---|---|---|
| `solicitacao` | `id_portflow` | `id_pai` (sub-ID → principal), `cod_curso_mestre`, `marca`, `forma_entrega`, `tipo_demanda` (`CURSO NOVO NA MARCA` \| `INCLUSÃO DE FORMA DE ENTREGA`), `mes_previsto`, `data_prevista_subida`, `status`, `etapa_atual` |
| `solicitacao_etapa` | (`id_portflow`, `etapa`) | `status`, `data` — etapas PORTFÓLIO → SITES → MÍDIA |
| `calendario_captacao` | (`marca`, `forma_entrega`, `ciclo`, `tipo_marco`, `data`) | ciclo no formato `27.1` |
| `curso_fdi` | (`cod_curso_mestre`, `marca`, `forma_entrega`, `forma_ingresso`) | `ativo` |
| `pedido_informacao` | `id` | `data_pedido`, `area_solicitante`, `tema`, `descricao`, `canal`, `tempo_resposta_min`, `automatizavel` |

### Acesso e configuração

| Tabela | Conteúdo |
|---|---|
| `usuario_autorizado` | `email` (minúsculo), `nome`, `area`, `ativo`. Só a própria pessoa vê a própria linha. |
| `config` | parâmetros das pendências (chave → valor). **Ninguém do front lê.** |

Parâmetros em `config`:

| Chave | Padrão | Efeito |
|---|---|---|
| `modo_acesso` | `login` | `publico` libera leitura sem login (troca só aqui) |
| `limiar_similaridade` | `0.45` | semelhança mínima para sugerir par de nomes |
| `raio_vizinhanca_km` | `50` | raio para considerar unidades vizinhas |
| `vizinhanca_mesmo_municipio` | `true` | mesmo município = vizinha |
| `cluster_faixa_media_skus` / `…grande_skus` | `100` / `180` | faixas de porte do cluster |
| `limiar_portfolio_base` | `0.5` | fração de unidades para um curso ser "base" |

Mudanças em `config` valem no próximo `resumo.atualizar()`.

## Materialized views (`resumo`)

| View | Uma linha por | Para quê |
|---|---|---|
| `sku_base` | SKU | detalhe desnormalizado (curso, área, grau, marca, unidade, cluster, polo, tipologia, operação, região, UF, município, datas, classificação). Base de todas as páginas de portfólio. |
| `sku_mensal` | (mês, SKU) | `ativo`, `entrou`, `sai_no_proximo` — calculados com funções de janela (sem self-join) |
| `vizinhanca` | (unidade, vizinha) | distância (haversine) e mesmo município, pelo critério de `config` |
| `solicitacao_base` | solicitação | detalhe com nome do curso, área, grau e `id_principal` |

Cada view tem índice **único** (necessário para `REFRESH … CONCURRENTLY`) e índices nas colunas de filtro.

Funções internas (sem acesso pelo front):

| Função | O que faz |
|---|---|
| `resumo.sku_filtrado(8 filtros)` | aplica os filtros globais sobre `sku_base` (inlinável, usa índices) |
| `resumo.solicitacao_filtrada(…)` | idem para o GTM |
| `resumo.exigir_acesso()` | barreira: erro `42501` se `pode_ler()` for falso |
| `resumo.gerar_pares_nomes()` | recalcula `par_nome_semelhante` preservando os marcados como revisados |
| `resumo.atualizar()` | pares de nomes + refresh de todas as views (rodada pelo cron e no fim da carga) |

## RPCs

Todas são `SECURITY DEFINER` com `search_path` vazio, começam por `resumo.exigir_acesso()` e só têm `EXECUTE` concedido explicitamente a `anon` e `authenticated`.

**Filtros globais de portfólio** (todos `text[]`, `NULL` ou vazio = não filtrar):
`p_marca`, `p_forma_entrega`, `p_regiao`, `p_unidade` (códigos), `p_tipologia`, `p_tipo_operacao`, `p_area`, `p_grau`.

**Filtros do GTM**: `p_marca`, `p_forma_entrega`, `p_tipo_demanda`, `p_status`, `p_area`, `p_grau` (`text[]`), `p_mes_ini`, `p_mes_fim` (`date`, primeiro dia do mês).

### Portfólio

| RPC | Parâmetros além dos filtros | Devolve (chaves do JSON) |
|---|---|---|
| `rpc_filtros` | — | opções em cascata de cada filtro, `meses`, `atualizado_em` |
| `rpc_composicao` | — | `kpis`, `por_dimensao` (marca, forma, área, grau, região), `top_cursos` |
| `rpc_dinamica` | `p_mes_ini`, `p_mes_fim` | `periodo`, `kpis`, `serie` (ativos, entradas, saídas, saldo mês/ano), `lancamentos_por_classificacao`, `saldo_por_dimensao` |
| `rpc_cobertura` | — | `por_unidade`, `ausentes_por_unidade`, `matriz_curso_unidade`, `matriz_curso_forma`, `cursos`, `cursos_uma_forma`, `base_vs_nichado`, `densidade_municipio`, `calor_regiao_area` |
| `rpc_polos` | — | `por_tipologia`, `por_tipo_operacao`, `ausentes_por_tipologia`, `por_regiao`, `por_municipio`, `polos` |
| `rpc_comparacao` | `p_comparar text[]` (unidades) | `unidades`, `cursos_selecao`, `por_cluster`, `polos_por_tipologia`, `lacunas_vizinhanca`, `vizinhas` |
| `rpc_sobreposicao` | — | `entre_marcas_resumo`, `entre_marcas_cursos`, `formas_mesma_praca(_resumo)`, `nomes_semelhantes` |
| `rpc_busca` | `p_texto`, `p_limite` (só esses) | `cursos`, `unidades`, `polos` |
| `rpc_ficha_curso` | `p_cod_curso_mestre` (só esse) | `curso`, `kpis`, `oferta`, `unidades`, `codigos`, `fdi`, `solicitacoes` |
| `rpc_ficha_unidade` | `p_cod_unidade` (só esse) | `unidade`, `kpis`, `cursos`, `polos`, `vizinhas` |
| `rpc_exportar_skus` | `p_somente_ativos boolean` | **linhas** (uma por SKU, 21 colunas) — paginar com `.range()` |

### GTM

| RPC | Parâmetros além dos filtros | Devolve |
|---|---|---|
| `rpc_gtm_filtros` | — | opções em cascata, `meses` |
| `rpc_gtm_radar` | — | `kpis`, `meses[]` com `itens` |
| `rpc_gtm_consulta` | `p_texto`, `p_limite` (≤100), `p_offset` | `total`, `resumo` (por status/etapa), `linhas` com `etapas` — principal seguido dos sub-IDs |
| `rpc_gtm_calendario` | só `p_marca`, `p_forma_entrega`, `p_ciclo` | `ciclos`, `marcos` |
| `rpc_gtm_tipo_demanda` | — | `por_tipo`, `por_tipo_marca`, `por_tipo_forma`, `por_mes_tipo`, `lista` |
| `rpc_gtm_fdi` | só `p_marca`, `p_forma_entrega`, `p_area`, `p_grau`, `p_texto` | `formas_ingresso`, `resumo`, `sem_fdi`, `cursos` |
| `rpc_gtm_mapeamento` | nenhum | `por_tema`, `por_area`, `por_canal`, `linhas` |
| `rpc_exportar_solicitacoes` | — | **linhas** (uma por solicitação) |

Exemplo de chamada no front:

```js
const dados = await supabase.rpc('rpc_cobertura', { p_marca: ['ESTÁCIO'], p_forma_entrega: ['EAD'] });
const pagina2 = await supabase.rpc('rpc_exportar_skus', { p_marca: ['WYDEN'] }).range(1000, 1999);
```

### Definições dos indicadores

| Indicador | Fórmula |
|---|---|
| Saldo do mês | ativos(m) − ativos(m−1) = entradas(m) − saídas(m) |
| Saldo vs. ano anterior | ativos(m) − ativos(m−12) — exige 13 meses de snapshot |
| Lançamentos | SKUs com `data_inicio` no período, por `classificacao_lancamento` |
| Peso dos lançamentos | lançamentos ÷ ativos no fim do período |
| Taxa de renovação | entradas no período ÷ ativos no início |
| Índice de cobertura | cursos da unidade ÷ cursos ativos da marca no mesmo recorte (sem o filtro de unidade) |
| Portfólio base | curso presente em ≥ `limiar_portfolio_base` das unidades da marca |

A igualdade `ativos(m) − ativos(m−1) = entradas(m) − saídas(m)` é testada em todos os meses.

## Acesso (RLS)

- **RLS ativo em todas as tabelas.** Política de `SELECT` para `anon, authenticated` condicionada a `public.pode_ler()`:
  - `modo_acesso = 'login'` → o e-mail da sessão (`auth.email()`) precisa estar em `usuario_autorizado` com `ativo = true`;
  - `modo_acesso = 'publico'` → leitura liberada.
- Nenhuma política de escrita: o front **só lê**. `INSERT/UPDATE/DELETE` revogados de `anon` e `authenticated`.
- `usuario_autorizado`: cada pessoa vê só a própria linha (a lista não vaza).
- Views materializadas não têm RLS → ficam em `resumo`, sem grant e fora dos *Exposed schemas*. Só as RPCs leem delas.

## Atualização

- `pg_cron` roda `resumo.atualizar()` todo dia às **06:00 UTC (03:00 em Brasília)**.
- A carga também chama `resumo.atualizar()` ao terminar.
- Atenção: no plano gratuito o projeto **pausa após 7 dias sem uso**, e o cron não roda enquanto estiver pausado.

## Dados fictícios (seed)

`supabase/seed/gerar_seed.py` gera `seed.sql` de forma determinística (mesma saída sempre): 2 marcas, 20 unidades, 40 polos, 150 cursos mestres, ~2.500 SKUs, 13 meses de snapshot, 55 solicitações com sub-IDs, calendário de 4 ciclos, FDI e 36 pedidos. Inclui de propósito nomes quase duplicados, para testar a página de Sobreposição.

```bash
python supabase/seed/gerar_seed.py
```
