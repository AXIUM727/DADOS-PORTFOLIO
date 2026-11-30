# Pendências (seção 8 do brief) — o que cada uma afeta

Nenhuma foi decidida no código. O padrão adotado é configurável e listado abaixo.

| # | Pendência | Padrão adotado agora | Onde muda |
|---|---|---|---|
| 1 | Acesso público ou com login | **Login** (link mágico + `usuario_autorizado`) | `update public.config set valor = 'publico' where chave = 'modo_acesso'` — nada mais muda |
| 2 | Chave do curso mestre: código comum ou nome padronizado? | `cod_curso_mestre integer` (código) | Se for nome: trocar o tipo da PK em `dim_curso` e FKs (migration 0002); RPCs não mudam |
| 3 | SKU de EAD/semipresencial: polo ou unidade? | `cod_unidade` sempre preenchido (unidade-mãe) + `cod_polo` opcional | `fato_sku`; o seed registra EAD/semi no polo |
| 4 | Turno ou outra dimensão compõe o SKU? | Não | Se sim: nova coluna em `fato_sku` + `sku_base` + um filtro a mais |
| 5 | Critério de cluster | Faixas por porte em nº de SKUs ativos: MÉDIA ≥ 100, GRANDE ≥ 180 | `config.cluster_faixa_*`; hoje o cluster vem pronto em `dim_unidade.cluster` (calculado na carga) |
| 6 | Critério de vizinhança | Mesma marca **e** (mesmo município **ou** ≤ 50 km) | `config.raio_vizinhanca_km`, `config.vizinhanca_mesmo_municipio`; vale no próximo refresh |
| 7 | Significado e origem do FDI | Tratado como "formas de ingresso" (VESTIBULAR, ENEM, …) — valores do seed são ilustrativos | `curso_fdi` |
| 8 | Origem das datas de virada e previsões de subida | Seed fictício | `calendario_captacao`, `solicitacao.data_prevista_subida` |
| 9 | Como os dados do PortFlow chegam | — | Define o formato da carga (`carga/`) |

## Definições de indicadores a confirmar com o time

Estão nos comentários das RPCs; mudar é só ajustar a fórmula.

- **Peso dos lançamentos** = SKUs lançados no período ÷ SKUs ativos no fim do período.
- **Taxa de renovação** = entradas no período ÷ SKUs ativos no início do período.
- **Índice de cobertura da unidade** = cursos da unidade ÷ cursos ativos da marca (mesmos filtros, exceto unidade).
- **Portfólio base vs. nichado**: base = curso presente em ≥ 50% das unidades da marca (`config.limiar_portfolio_base`).
- **Saldo vs. ano anterior** = ativos(m) − ativos(m−12); exige 13 meses de snapshot.
- **Nomes semelhantes**: `similarity ≥ 0,45` (`config.limiar_similaridade`). Pares com o mesmo nome e grau diferente (ex.: HISTÓRIA bacharelado × licenciatura) também aparecem, com o grau ao lado.

## Fora do modelo original (acrescentado)

- `pedido_informacao`: necessário para a página "Mapeamento de solicitações" (5.2).
- `par_nome_semelhante`: pares gerados na carga para revisão humana (com campo `revisado`).
- `config`: parâmetros das pendências acima.
