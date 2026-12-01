# Regras do projeto

Regras **obrigatórias**. Vêm do brief (seção 9) e das decisões tomadas com o time ao longo do projeto. Cada regra tem o motivo ao lado: se um caso fugir do motivo, discuta antes de abrir exceção.

## Vocabulário

| Use | Nunca use | Observação |
|---|---|---|
| **Forma de entrega** | modalidade, modelo, formato de entrega | coluna `forma_entrega`; valores EAD, ao vivo, presencial, semipresencial |
| **Curso mestre** | curso base, curso pai | chave comum (`cod_curso_mestre`); o código original muda por forma de entrega |
| **SKU** | oferta (em contexto técnico) | curso × unidade × forma de entrega |
| **Unidade** | campus, IES (na interface) | a faculdade |
| **Polo** | — | entidade separada da unidade |
| **PortFlow** / **ID PortFlow** | ticket, chamado | app de solicitações; cada uma tem um ID; sub-IDs ligados ao principal |
| **Ciclo** | semestre | período de captação, ex.: `27.1` |

Interface **toda em português**.

## SQL

| Regra | Por quê |
|---|---|
| Índice nas colunas de filtro; em índice composto, a mais filtrada primeiro. Não indexar toda coluna. | velocidade sem pagar escrita à toa |
| Busca por texto com `pg_trgm` + índice GIN | acha parte do nome e tolera erro de acento |
| Resumos em **materialized view** com índice **único**, atualizadas por `pg_cron` | o banco trabalha uma vez por dia; `REFRESH CONCURRENTLY` exige índice único |
| `COUNT(DISTINCT)` nunca é somado entre linhas agregadas: calcular do detalhe | somar contagens distintas dá número errado |
| **Uma RPC por página**, todos os filtros como `text[]`, `NULL` = não filtrar | uma ida ao banco por tela; contrato previsível |
| Nunca `SELECT *` (nem `.select('*')`) | colunas novas não vazam para o front sem querer |
| Padronizar **na carga**, nunca no `WHERE` | `UPPER(col) = …` impede o uso de índice |
| Join por **chave**, nunca por nome | nomes mudam e se repetem |
| `DISTINCT` só com motivo real (ex.: listar opções de filtro) | costuma esconder join errado |
| Funções de janela em vez de self-join | mais rápido e mais legível |
| Consulta lenta → `EXPLAIN ANALYZE`; `Seq Scan` em tabela grande = índice faltando | medir antes de otimizar |
| `sku_snapshot_mensal` e `classificacao_lancamento` vêm prontos: **não recalcular** | a base é a fonte da verdade |
| RPC: `SECURITY DEFINER`, `search_path = ''`, nomes qualificados, `exigir_acesso()` primeiro, grant explícito | evita sequestro de `search_path` e acesso sem checagem |
| Migration nova a cada mudança; não editar migration já aplicada | histórico reproduzível |

## Segurança

| Regra | Por quê |
|---|---|
| **RLS ativo em todas as tabelas** | a chave anon é pública; o RLS é a proteção |
| Front usa só a chave **anon** + sessão do usuário | o navegador é ambiente não confiável |
| `service_role` **nunca** no front nem no repositório; só no `.env` da carga | ela ignora o RLS |
| `.env` no `.gitignore`; `.env.example` sempre atualizado | segredo fora do git |
| Views materializadas fora da API (schema `resumo`) | não têm RLS |
| Nenhuma política de escrita para o front | o site é de consulta |
| Lista de autorizados não vaza (cada um vê só a própria linha) | e-mails são dado pessoal |
| CSP restrita: só o próprio site e o Supabase; nada de CDN, `style=""` ou `<script>` embutido | reduz o estrago de qualquer injeção |
| Todo texto do banco passa por `R.esc()` antes de virar HTML | evita XSS por dado da base |
| Auditoria de segurança antes de publicar com dados reais | ver [SEGURANCA.md](SEGURANCA.md) |

## JavaScript

| Regra | Por quê |
|---|---|
| Três blocos: buscar (`dados.js`), filtrar (`filtros.js`), desenhar (`render.js`) | cada coisa num lugar |
| **Estado único** dos filtros; só `aplicarFiltros()` recalcula, redesenha e grava em `location.hash` | o link reproduz a tela; não há estado escondido |
| supabase-js: limite de 1000 linhas → `.range()` ou resumo; `count: 'estimated'`; preferir `.in()` | limites do PostgREST |
| Sempre tratar `error` e **mostrar a mensagem na tela** | ninguém lê o console |
| Debounce de ~250 ms na busca e nos filtros | uma consulta por intenção, não por tecla |
| Paginação de 50–100 linhas nas tabelas de detalhe | DOM leve |
| HTML de tabela montado numa string e inserido uma vez (nunca `innerHTML +=` em laço) | performance |
| Gráficos: `chart.update()`, não recriar | animação suave e sem vazamento |
| Cache em memória por combinação de filtros | voltar a um recorte é instantâneo |
| Até ~50 mil linhas filtrar em JS; acima disso, agregar no banco | limite prático do navegador |
| Sem framework e sem CDN; bibliotecas versionadas em `web/vendor/` | site estático simples, CSP fechada |

## Visual

Decididas com o usuário (ver [DECISOES.md](DECISOES.md)):

| Regra | Detalhe |
|---|---|
| **Tema escuro preto e azul** por padrão, com **tema claro** opcional | azul `#3D8BFF` (escuro) / `#1F6FE5` (claro) como **único** destaque |
| **Nunca roxo ou lilás** | regra do brief |
| Fonte **Nunito Sans** (arredondada, larga), servida pelo próprio site | o usuário recusou fontes condensadas/quadradas |
| Títulos em letra normal (sem caixa alta) | idem |
| Cantos arredondados; conteúdo em **cartões**; páginas divididas em **seções** | organização visual |
| Cores sempre por variável CSS (`--tinta`, `--papel`, `--destaque`…) e, nos gráficos, por `R.CORES` | os dois temas funcionam sem duplicar código |
| **Muito movimento**, mas: desligado com `prefers-reduced-motion`, e nada escondido só por CSS | acessibilidade e robustez (se o JS falhar, o conteúdo aparece) |
| Celular no mesmo nível do desktop; testar em **320 px** | o estouro lateral nasce em telas pequenas |
| Contraste AA nos textos (≥ 4,5:1), inclusive o cinza secundário, nos dois temas | legibilidade |
| Teclado alcança tudo; foco visível; gráficos com texto alternativo | acessibilidade |

## Pendências

O que depende de decisão do negócio **não se decide no código**: fica configurável e documentado em [PENDENCIAS.md](PENDENCIAS.md).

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
