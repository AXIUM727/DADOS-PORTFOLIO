-- 0005 · Materialized views (schema resumo) e função de atualização
--
-- Materialized views não têm RLS. Por isso ficam no schema "resumo", que NÃO
-- é exposto pela API e não tem grant para anon/authenticated. O front só chega
-- a elas pelas RPCs (0006/0007), que checam public.pode_ler().
--
-- Estratégia de agregação: COUNT(DISTINCT) não se soma entre linhas agregadas,
-- e oito filtros combinados tornam inviável pré-agregar toda combinação.
-- Então cada view é o DETALHE já desnormalizado e padronizado (um join feito
-- uma vez por dia), e as RPCs agregam a partir dele com os filtros aplicados.

-- ─── SKU desnormalizado: base de todas as páginas de portfólio ─────────
create materialized view resumo.sku_base as
select
  s.cod_sku,
  s.cod_curso_mestre,
  c.nome_padronizado                            as curso,
  c.area_conhecimento,
  c.grau,
  u.marca,
  s.forma_entrega,
  s.cod_unidade,
  u.nome                                        as unidade,
  u.cluster,
  s.cod_polo,
  coalesce(p.nome, 'SEM POLO')                  as polo,
  coalesce(p.tipologia, 'SEM POLO')             as tipologia,
  coalesce(p.tipo_operacao, 'SEM POLO')         as tipo_operacao,
  -- Local do SKU: o polo quando existe, senão a unidade.
  coalesce(p.regiao, u.regiao)                  as regiao,
  coalesce(p.uf, u.uf)                          as uf,
  coalesce(p.municipio, u.municipio)            as municipio,
  s.ativo,
  s.data_inicio,
  s.data_fim,
  s.classificacao_lancamento
from public.fato_sku s
join public.dim_curso   c on c.cod_curso_mestre = s.cod_curso_mestre
join public.dim_unidade u on u.cod_unidade      = s.cod_unidade
left join public.dim_polo p on p.cod_polo       = s.cod_polo;

create unique index sku_base_pk         on resumo.sku_base (cod_sku);
create index sku_base_marca_forma_idx   on resumo.sku_base (marca, forma_entrega);
create index sku_base_unidade_idx       on resumo.sku_base (cod_unidade);
create index sku_base_curso_idx         on resumo.sku_base (cod_curso_mestre);
create index sku_base_polo_idx          on resumo.sku_base (cod_polo) where cod_polo is not null;

-- ─── Movimento mensal por SKU (Dinâmica) ───────────────────────────────
-- entrou:         ativo no mês e não ativo (ou ausente) no mês anterior.
-- sai_no_proximo: ativo no mês e não ativo (ou ausente) no mês seguinte;
--                 a saída é contada no mês seguinte.
-- O primeiro mês não tem "entrou" e o último não tem "sai_no_proximo"
-- (sem mês vizinho para comparar). Feito com janela, sem self-join.
create materialized view resumo.sku_mensal as
with w as (
  select
    sm.mes_ref,
    sm.cod_sku,
    sm.ativo,
    lag(sm.mes_ref)  over j as mes_ant,
    lag(sm.ativo)    over j as ativo_ant,
    lead(sm.mes_ref) over j as mes_prox,
    lead(sm.ativo)   over j as ativo_prox,
    min(sm.mes_ref)  over () as primeiro_mes,
    max(sm.mes_ref)  over () as ultimo_mes
  from public.sku_snapshot_mensal sm
  window j as (partition by sm.cod_sku order by sm.mes_ref)
)
select
  w.mes_ref,
  w.cod_sku,
  w.ativo,
  w.ativo
    and w.mes_ref > w.primeiro_mes
    and not coalesce(w.mes_ant = (w.mes_ref - interval '1 month')::date and w.ativo_ant, false) as entrou,
  w.ativo
    and w.mes_ref < w.ultimo_mes
    and not coalesce(w.mes_prox = (w.mes_ref + interval '1 month')::date and w.ativo_prox, false) as sai_no_proximo
from w;

create unique index sku_mensal_pk on resumo.sku_mensal (mes_ref, cod_sku);
create index sku_mensal_sku_idx   on resumo.sku_mensal (cod_sku);

-- ─── Vizinhança entre unidades (Comparação) ────────────────────────────
-- Critério é pendência: mesma marca e (mesmo município, se ligado em config,
-- ou distância ≤ raio_vizinhanca_km). Par de unidades exige juntar a tabela
-- com ela mesma; é o único self-join, sobre ~dezenas de linhas.
create materialized view resumo.vizinhanca as
with cfg as (
  select
    (select c.valor::numeric from public.config c where c.chave = 'raio_vizinhanca_km') as raio,
    (select c.valor::boolean from public.config c where c.chave = 'vizinhanca_mesmo_municipio') as mesmo_mun
),
pares as (
  select
    a.cod_unidade,
    b.cod_unidade as cod_vizinha,
    a.municipio = b.municipio and a.uf = b.uf as mesmo_municipio,
    case when a.lat is not null and b.lat is not null then
      round((6371 * 2 * asin(sqrt(
        power(sin(radians((b.lat - a.lat)::float8) / 2), 2)
        + cos(radians(a.lat::float8)) * cos(radians(b.lat::float8))
          * power(sin(radians((b.lon - a.lon)::float8) / 2), 2)
      )))::numeric, 1)
    end as distancia_km
  from public.dim_unidade a
  join public.dim_unidade b on b.marca = a.marca and b.cod_unidade <> a.cod_unidade
)
select p.cod_unidade, p.cod_vizinha, p.mesmo_municipio, p.distancia_km
from pares p cross join cfg
where (cfg.mesmo_mun and p.mesmo_municipio) or p.distancia_km <= cfg.raio;

create unique index vizinhanca_pk on resumo.vizinhanca (cod_unidade, cod_vizinha);

-- ─── Solicitações desnormalizadas (GTM) ────────────────────────────────
create materialized view resumo.solicitacao_base as
select
  s.id_portflow,
  s.id_pai,
  coalesce(s.id_pai, s.id_portflow)  as id_principal,
  s.cod_curso_mestre,
  c.nome_padronizado                 as curso,
  c.area_conhecimento,
  c.grau,
  s.marca,
  s.forma_entrega,
  s.tipo_demanda,
  s.mes_previsto,
  s.data_prevista_subida,
  s.status,
  s.etapa_atual
from public.solicitacao s
join public.dim_curso c on c.cod_curso_mestre = s.cod_curso_mestre;

create unique index solicitacao_base_pk        on resumo.solicitacao_base (id_portflow);
create index solicitacao_base_mes_marca_idx    on resumo.solicitacao_base (mes_previsto, marca);
create index solicitacao_base_principal_idx    on resumo.solicitacao_base (id_principal);
create index solicitacao_base_curso_trgm_idx   on resumo.solicitacao_base
  using gin (curso extensions.gin_trgm_ops);

-- ─── Filtro global (usado por todas as RPCs de portfólio) ──────────────
-- NULL ou array vazio = não filtrar. Função SQL simples e sem SECURITY DEFINER
-- para o planejador poder "inlinear" e usar os índices da view.
create function resumo.sku_filtrado(
  p_marca          text[],
  p_forma_entrega  text[],
  p_regiao         text[],
  p_unidade        text[],
  p_tipologia      text[],
  p_tipo_operacao  text[],
  p_area           text[],
  p_grau           text[]
)
returns setof resumo.sku_base
language sql
stable
as $$
  select
    b.cod_sku, b.cod_curso_mestre, b.curso, b.area_conhecimento, b.grau, b.marca,
    b.forma_entrega, b.cod_unidade, b.unidade, b.cluster, b.cod_polo, b.polo,
    b.tipologia, b.tipo_operacao, b.regiao, b.uf, b.municipio, b.ativo,
    b.data_inicio, b.data_fim, b.classificacao_lancamento
  from resumo.sku_base b
  where (coalesce(cardinality(p_marca), 0) = 0         or b.marca             = any (p_marca))
    and (coalesce(cardinality(p_forma_entrega), 0) = 0 or b.forma_entrega     = any (p_forma_entrega))
    and (coalesce(cardinality(p_regiao), 0) = 0        or b.regiao            = any (p_regiao))
    and (coalesce(cardinality(p_unidade), 0) = 0       or b.cod_unidade       = any (p_unidade::integer[]))
    and (coalesce(cardinality(p_tipologia), 0) = 0     or b.tipologia         = any (p_tipologia))
    and (coalesce(cardinality(p_tipo_operacao), 0) = 0 or b.tipo_operacao     = any (p_tipo_operacao))
    and (coalesce(cardinality(p_area), 0) = 0          or b.area_conhecimento = any (p_area))
    and (coalesce(cardinality(p_grau), 0) = 0          or b.grau              = any (p_grau));
$$;

create function resumo.solicitacao_filtrada(
  p_marca          text[],
  p_forma_entrega  text[],
  p_tipo_demanda   text[],
  p_status         text[],
  p_area           text[],
  p_grau           text[],
  p_mes_ini        date,
  p_mes_fim        date
)
returns setof resumo.solicitacao_base
language sql
stable
as $$
  select
    s.id_portflow, s.id_pai, s.id_principal, s.cod_curso_mestre, s.curso,
    s.area_conhecimento, s.grau, s.marca, s.forma_entrega, s.tipo_demanda,
    s.mes_previsto, s.data_prevista_subida, s.status, s.etapa_atual
  from resumo.solicitacao_base s
  where (coalesce(cardinality(p_marca), 0) = 0         or s.marca             = any (p_marca))
    and (coalesce(cardinality(p_forma_entrega), 0) = 0 or s.forma_entrega     = any (p_forma_entrega))
    and (coalesce(cardinality(p_tipo_demanda), 0) = 0  or s.tipo_demanda      = any (p_tipo_demanda))
    and (coalesce(cardinality(p_status), 0) = 0        or s.status            = any (p_status))
    and (coalesce(cardinality(p_area), 0) = 0          or s.area_conhecimento = any (p_area))
    and (coalesce(cardinality(p_grau), 0) = 0          or s.grau              = any (p_grau))
    and (p_mes_ini is null or s.mes_previsto >= p_mes_ini)
    and (p_mes_fim is null or s.mes_previsto <= p_mes_fim);
$$;

-- Barreira de acesso usada no início de toda RPC.
create function resumo.exigir_acesso()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.pode_ler() then
    raise exception 'Acesso não autorizado.' using errcode = '42501';
  end if;
end;
$$;

-- ─── Pares de nomes semelhantes (Sobreposição) ─────────────────────────
-- Gerado na carga. Preserva o campo "revisado" de pares que continuam acima do limiar.
create function resumo.gerar_pares_nomes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limiar real := (select c.valor::real from public.config c where c.chave = 'limiar_similaridade');
  v_n integer;
begin
  insert into public.par_nome_semelhante (cod_curso_a, cod_curso_b, similaridade)
  select a.cod_curso_mestre, b.cod_curso_mestre,
         extensions.similarity(a.nome_padronizado, b.nome_padronizado)
  from public.dim_curso a
  join public.dim_curso b on b.cod_curso_mestre > a.cod_curso_mestre
  where extensions.similarity(a.nome_padronizado, b.nome_padronizado) >= v_limiar
  on conflict (cod_curso_a, cod_curso_b) do update set similaridade = excluded.similaridade;

  delete from public.par_nome_semelhante p
  where p.similaridade < v_limiar and not p.revisado;

  select count(*) into v_n from public.par_nome_semelhante;
  return v_n;
end;
$$;

-- ─── Atualização de tudo (pg_cron diário e fim da carga) ───────────────
create function resumo.atualizar()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform resumo.gerar_pares_nomes();
  refresh materialized view concurrently resumo.sku_base;
  refresh materialized view concurrently resumo.sku_mensal;
  refresh materialized view concurrently resumo.vizinhanca;
  refresh materialized view concurrently resumo.solicitacao_base;
end;
$$;

revoke all on all tables in schema resumo from public, anon, authenticated;
revoke execute on all functions in schema resumo from public, anon, authenticated;
