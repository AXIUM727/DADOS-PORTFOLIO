-- 0003 · Índices nas colunas de filtro e de join (FKs)
-- As páginas leem das materialized views (0005); estes índices servem
-- à construção das views, às fichas de consulta e às RPCs do GTM.

-- Portfólio
create index map_curso_codigo_mestre_idx on public.map_curso_codigo (cod_curso_mestre);
create index dim_unidade_marca_regiao_idx on public.dim_unidade (marca, regiao);
create index dim_polo_unidade_idx        on public.dim_polo (cod_unidade);
create index fato_sku_unidade_idx        on public.fato_sku (cod_unidade);
create index fato_sku_curso_mestre_idx   on public.fato_sku (cod_curso_mestre);
create index fato_sku_polo_idx           on public.fato_sku (cod_polo) where cod_polo is not null;
create index fato_sku_curso_original_idx on public.fato_sku (cod_curso_original);
-- A PK de sku_snapshot_mensal já começa por mes_ref (filtro mais usado).
create index sku_snapshot_sku_idx        on public.sku_snapshot_mensal (cod_sku);
create index par_nome_b_idx              on public.par_nome_semelhante (cod_curso_b);

-- Busca por nome (Consulta) com pg_trgm
create index dim_curso_nome_trgm_idx   on public.dim_curso
  using gin (nome_padronizado extensions.gin_trgm_ops);
create index dim_unidade_nome_trgm_idx on public.dim_unidade
  using gin (nome extensions.gin_trgm_ops);
create index dim_polo_nome_trgm_idx    on public.dim_polo
  using gin (nome extensions.gin_trgm_ops);

-- GTM
create index solicitacao_mes_marca_idx  on public.solicitacao (mes_previsto, marca);
create index solicitacao_pai_idx        on public.solicitacao (id_pai) where id_pai is not null;
create index solicitacao_curso_idx      on public.solicitacao (cod_curso_mestre);
-- A PK de calendario_captacao já começa por marca; ciclo é o segundo filtro mais usado.
create index calendario_ciclo_idx       on public.calendario_captacao (ciclo);
create index curso_fdi_marca_idx        on public.curso_fdi (marca, forma_entrega);
create index pedido_informacao_tema_idx on public.pedido_informacao (tema);
