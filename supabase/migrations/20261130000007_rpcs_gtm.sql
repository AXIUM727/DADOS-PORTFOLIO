-- 0007 · RPCs do módulo GTM
-- Filtros do GTM: marca, forma de entrega, tipo de demanda, status, área, grau
-- (text[]; NULL/vazio = não filtrar) e intervalo de mês previsto (date).

-- ─── Opções dos filtros do GTM (em cascata) ────────────────────────────
create function public.rpc_gtm_filtros(
  p_marca text[] default null, p_forma_entrega text[] default null, p_tipo_demanda text[] default null,
  p_status text[] default null, p_area text[] default null, p_grau text[] default null,
  p_mes_ini date default null, p_mes_fim date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform resumo.exigir_acesso();
  return jsonb_build_object(
    'marca', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct s.marca v
      from resumo.solicitacao_filtrada(null, p_forma_entrega, p_tipo_demanda, p_status, p_area, p_grau, p_mes_ini, p_mes_fim) s) x),
    'forma_entrega', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct s.forma_entrega v
      from resumo.solicitacao_filtrada(p_marca, null, p_tipo_demanda, p_status, p_area, p_grau, p_mes_ini, p_mes_fim) s) x),
    'tipo_demanda', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct s.tipo_demanda v
      from resumo.solicitacao_filtrada(p_marca, p_forma_entrega, null, p_status, p_area, p_grau, p_mes_ini, p_mes_fim) s) x),
    'status', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct s.status v
      from resumo.solicitacao_filtrada(p_marca, p_forma_entrega, p_tipo_demanda, null, p_area, p_grau, p_mes_ini, p_mes_fim) s) x),
    'area', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct s.area_conhecimento v
      from resumo.solicitacao_filtrada(p_marca, p_forma_entrega, p_tipo_demanda, p_status, null, p_grau, p_mes_ini, p_mes_fim) s) x),
    'grau', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct s.grau v
      from resumo.solicitacao_filtrada(p_marca, p_forma_entrega, p_tipo_demanda, p_status, p_area, null, p_mes_ini, p_mes_fim) s) x),
    'meses', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct s.mes_previsto v
      from resumo.solicitacao_base s) x)
  );
end;
$$;

-- ─── Radar mensal de lançamentos ───────────────────────────────────────
create function public.rpc_gtm_radar(
  p_marca text[] default null, p_forma_entrega text[] default null, p_tipo_demanda text[] default null,
  p_status text[] default null, p_area text[] default null, p_grau text[] default null,
  p_mes_ini date default null, p_mes_fim date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform resumo.exigir_acesso();
  with s as (
    select x.id_portflow, x.id_pai, x.id_principal, x.curso, x.cod_curso_mestre, x.marca,
           x.forma_entrega, x.tipo_demanda, x.mes_previsto, x.data_prevista_subida, x.status, x.etapa_atual
    from resumo.solicitacao_filtrada(p_marca, p_forma_entrega, p_tipo_demanda, p_status, p_area, p_grau, p_mes_ini, p_mes_fim) x
  )
  select jsonb_build_object(
    'kpis', (select jsonb_build_object(
        'solicitacoes', count(*),
        'ids_principais', count(distinct s.id_principal),
        'cursos', count(distinct s.cod_curso_mestre)) from s),
    'meses', (select coalesce(jsonb_agg(jsonb_build_object(
        'mes', m.mes_previsto, 'total', m.total, 'cursos', m.cursos, 'itens', m.itens) order by m.mes_previsto), '[]') from (
          select s.mes_previsto, count(*) as total, count(distinct s.cod_curso_mestre) as cursos,
                 jsonb_agg(jsonb_build_object(
                   'curso', s.curso, 'cod_curso_mestre', s.cod_curso_mestre, 'marca', s.marca,
                   'forma_entrega', s.forma_entrega, 'tipo_demanda', s.tipo_demanda,
                   'data_prevista_subida', s.data_prevista_subida, 'id_portflow', s.id_portflow,
                   'id_pai', s.id_pai, 'status', s.status, 'etapa_atual', s.etapa_atual)
                   order by s.curso, s.id_portflow) as itens
          from s group by s.mes_previsto) m)
  ) into v;
  return v;
end;
$$;

-- ─── Consulta centralizada (paginada) ──────────────────────────────────
create function public.rpc_gtm_consulta(
  p_marca text[] default null, p_forma_entrega text[] default null, p_tipo_demanda text[] default null,
  p_status text[] default null, p_area text[] default null, p_grau text[] default null,
  p_mes_ini date default null, p_mes_fim date default null,
  p_texto text default null, p_limite integer default 50, p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_txt text := nullif(upper(trim(coalesce(p_texto, ''))), '');
  v_padrao text;
  v_lim integer := least(greatest(coalesce(p_limite, 50), 1), 100);
  v_off integer := greatest(coalesce(p_offset, 0), 0);
  v jsonb;
begin
  perform resumo.exigir_acesso();
  if v_txt is not null then
    v_padrao := '%' || replace(replace(replace(v_txt, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  with s as (
    select x.id_portflow, x.id_pai, x.id_principal, x.curso, x.cod_curso_mestre, x.area_conhecimento, x.grau, x.marca,
           x.forma_entrega, x.tipo_demanda, x.mes_previsto, x.data_prevista_subida, x.status, x.etapa_atual
    from resumo.solicitacao_filtrada(p_marca, p_forma_entrega, p_tipo_demanda, p_status, p_area, p_grau, p_mes_ini, p_mes_fim) x
    where v_padrao is null or x.curso ilike v_padrao or x.id_portflow ilike v_padrao
  ),
  -- Ordem: mês, curso, e cada ID principal seguido dos seus sub-IDs.
  pagina as (
    select s.id_portflow, s.id_pai, s.curso, s.cod_curso_mestre, s.area_conhecimento, s.grau, s.marca,
           s.forma_entrega, s.tipo_demanda, s.mes_previsto, s.data_prevista_subida, s.status, s.etapa_atual,
           row_number() over (order by s.mes_previsto, s.curso, s.id_principal, s.id_pai nulls first, s.id_portflow) as ordem
    from s
    order by ordem
    limit v_lim offset v_off
  )
  select jsonb_build_object(
    'total', (select count(*) from s),
    'limite', v_lim,
    'offset', v_off,
    'resumo', jsonb_build_object(
      'ids_principais', (select count(distinct s.id_principal) from s),
      'cursos', (select count(distinct s.cod_curso_mestre) from s),
      'por_status', (select coalesce(jsonb_object_agg(t.status, t.n), '{}') from (
          select s.status, count(*) as n from s group by s.status) t),
      'por_etapa', (select coalesce(jsonb_object_agg(t.etapa_atual, t.n), '{}') from (
          select s.etapa_atual, count(*) as n from s where s.status <> 'CANCELADA' group by s.etapa_atual) t)
    ),
    'linhas', (select coalesce(jsonb_agg(jsonb_build_object(
        'id_portflow', p.id_portflow, 'id_pai', p.id_pai, 'curso', p.curso, 'cod_curso_mestre', p.cod_curso_mestre,
        'area', p.area_conhecimento, 'grau', p.grau, 'marca', p.marca, 'forma_entrega', p.forma_entrega,
        'tipo_demanda', p.tipo_demanda, 'mes_previsto', p.mes_previsto,
        'data_prevista_subida', p.data_prevista_subida, 'status', p.status, 'etapa_atual', p.etapa_atual,
        'etapas', (select coalesce(jsonb_agg(jsonb_build_object('etapa', e.etapa, 'status', e.status, 'data', e.data)
                     order by e.data nulls last, e.etapa), '[]')
                   from public.solicitacao_etapa e where e.id_portflow = p.id_portflow))
        order by p.ordem), '[]') from pagina p)
  ) into v;
  return v;
end;
$$;

-- ─── Calendário de captação ────────────────────────────────────────────
-- Tabela pequena (marcos × ciclos): lida direto, sem view de resumo.
create function public.rpc_gtm_calendario(
  p_marca text[] default null, p_forma_entrega text[] default null, p_ciclo text[] default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform resumo.exigir_acesso();
  return jsonb_build_object(
    'ciclos', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct c.ciclo v from public.calendario_captacao c) x),
    'marcos', (select coalesce(jsonb_agg(jsonb_build_object('marca', c.marca, 'forma_entrega', c.forma_entrega,
        'ciclo', c.ciclo, 'tipo_marco', c.tipo_marco, 'data', c.data)
        order by c.ciclo, c.data, c.marca, c.forma_entrega), '[]')
      from public.calendario_captacao c
      where (coalesce(cardinality(p_marca), 0) = 0 or c.marca = any (p_marca))
        and (coalesce(cardinality(p_forma_entrega), 0) = 0 or c.forma_entrega = any (p_forma_entrega))
        and (coalesce(cardinality(p_ciclo), 0) = 0 or c.ciclo = any (p_ciclo)))
  );
end;
$$;

-- ─── Tipo de demanda ───────────────────────────────────────────────────
create function public.rpc_gtm_tipo_demanda(
  p_marca text[] default null, p_forma_entrega text[] default null, p_tipo_demanda text[] default null,
  p_status text[] default null, p_area text[] default null, p_grau text[] default null,
  p_mes_ini date default null, p_mes_fim date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform resumo.exigir_acesso();
  with s as (
    select x.id_portflow, x.cod_curso_mestre, x.curso, x.marca, x.forma_entrega, x.tipo_demanda, x.mes_previsto, x.status
    from resumo.solicitacao_filtrada(p_marca, p_forma_entrega, p_tipo_demanda, p_status, p_area, p_grau, p_mes_ini, p_mes_fim) x
  )
  select jsonb_build_object(
    'por_tipo', (select coalesce(jsonb_agg(jsonb_build_object('tipo_demanda', t.tipo_demanda,
        'solicitacoes', t.n, 'cursos', t.cursos) order by t.tipo_demanda), '[]') from (
          select s.tipo_demanda, count(*) as n, count(distinct s.cod_curso_mestre) as cursos
          from s group by s.tipo_demanda) t),
    'por_tipo_marca', (select coalesce(jsonb_agg(jsonb_build_array(t.tipo_demanda, t.marca, t.n)), '[]') from (
          select s.tipo_demanda, s.marca, count(*) as n from s group by s.tipo_demanda, s.marca) t),
    'por_tipo_forma', (select coalesce(jsonb_agg(jsonb_build_array(t.tipo_demanda, t.forma_entrega, t.n)), '[]') from (
          select s.tipo_demanda, s.forma_entrega, count(*) as n from s group by s.tipo_demanda, s.forma_entrega) t),
    'por_mes_tipo', (select coalesce(jsonb_agg(jsonb_build_array(t.mes_previsto, t.tipo_demanda, t.n)
        order by t.mes_previsto), '[]') from (
          select s.mes_previsto, s.tipo_demanda, count(*) as n from s group by s.mes_previsto, s.tipo_demanda) t),
    'lista', (select coalesce(jsonb_agg(jsonb_build_object('id_portflow', s.id_portflow, 'curso', s.curso,
        'marca', s.marca, 'forma_entrega', s.forma_entrega, 'tipo_demanda', s.tipo_demanda,
        'mes_previsto', s.mes_previsto, 'status', s.status) order by s.tipo_demanda, s.mes_previsto, s.curso), '[]') from s)
  ) into v;
  return v;
end;
$$;

-- ─── FDI ───────────────────────────────────────────────────────────────
-- Formas de ingresso por curso ATIVO (existe SKU ativo da marca/forma).
create function public.rpc_gtm_fdi(
  p_marca text[] default null, p_forma_entrega text[] default null,
  p_area text[] default null, p_grau text[] default null, p_texto text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_txt text := nullif(upper(trim(coalesce(p_texto, ''))), '');
  v_padrao text;
  v jsonb;
begin
  perform resumo.exigir_acesso();
  if v_txt is not null then
    v_padrao := '%' || replace(replace(replace(v_txt, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  with ativos as (  -- (curso, marca, forma) com oferta ativa no recorte
    select b.cod_curso_mestre, b.marca, b.forma_entrega, min(b.curso) as curso,
           min(b.area_conhecimento) as area, min(b.grau) as grau
    from resumo.sku_filtrado(p_marca, p_forma_entrega, null, null, null, null, p_area, p_grau) b
    where b.ativo and (v_padrao is null or b.curso ilike v_padrao)
    group by b.cod_curso_mestre, b.marca, b.forma_entrega
  ),
  d as (
    select a.cod_curso_mestre, a.curso, a.area, a.grau, a.marca, a.forma_entrega,
           coalesce(array_agg(fd.forma_ingresso order by fd.forma_ingresso)
                      filter (where fd.forma_ingresso is not null), '{}') as formas_ingresso
    from ativos a
    left join public.curso_fdi fd
      on fd.cod_curso_mestre = a.cod_curso_mestre and fd.marca = a.marca
     and fd.forma_entrega = a.forma_entrega and fd.ativo
    group by a.cod_curso_mestre, a.curso, a.area, a.grau, a.marca, a.forma_entrega
  )
  select jsonb_build_object(
    'formas_ingresso', (select coalesce(jsonb_agg(x.fi order by x.fi), '[]') from (
        select distinct fd.forma_ingresso as fi from public.curso_fdi fd where fd.ativo) x),
    'resumo', (select coalesce(jsonb_agg(jsonb_build_object('forma_ingresso', r.fi, 'cursos', r.n) order by r.n desc), '[]') from (
        select u.fi, count(*) as n from d cross join lateral unnest(d.formas_ingresso) as u(fi) group by u.fi) r),
    'sem_fdi', (select count(*) from d where cardinality(d.formas_ingresso) = 0),
    'cursos', (select coalesce(jsonb_agg(jsonb_build_object('cod', d.cod_curso_mestre, 'curso', d.curso,
        'area', d.area, 'grau', d.grau, 'marca', d.marca, 'forma_entrega', d.forma_entrega,
        'formas_ingresso', d.formas_ingresso) order by d.curso, d.marca, d.forma_entrega), '[]') from d)
  ) into v;
  return v;
end;
$$;

-- ─── Mapeamento de solicitações ao time de Portfólio ───────────────────
create function public.rpc_gtm_mapeamento()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform resumo.exigir_acesso();
  return jsonb_build_object(
    'por_tema', (select coalesce(jsonb_agg(jsonb_build_object('tema', t.tema, 'pedidos', t.n,
        'tempo_medio_min', t.tempo, 'tempo_total_min', t.total, 'automatizavel', t.auto) order by t.n desc), '[]') from (
          select p.tema, count(*) as n, round(avg(p.tempo_resposta_min)) as tempo,
                 sum(p.tempo_resposta_min) as total, bool_or(p.automatizavel) as auto
          from public.pedido_informacao p group by p.tema) t),
    'por_area', (select coalesce(jsonb_agg(jsonb_build_object('area', t.area_solicitante, 'pedidos', t.n) order by t.n desc), '[]') from (
          select p.area_solicitante, count(*) as n from public.pedido_informacao p group by p.area_solicitante) t),
    'por_canal', (select coalesce(jsonb_agg(jsonb_build_object('canal', t.canal, 'pedidos', t.n) order by t.n desc), '[]') from (
          select p.canal, count(*) as n from public.pedido_informacao p group by p.canal) t),
    'linhas', (select coalesce(jsonb_agg(jsonb_build_object('data', p.data_pedido, 'area', p.area_solicitante,
        'tema', p.tema, 'descricao', p.descricao, 'canal', p.canal, 'tempo_resposta_min', p.tempo_resposta_min,
        'automatizavel', p.automatizavel) order by p.data_pedido desc), '[]')
      from public.pedido_informacao p)
  );
end;
$$;

grant execute on function
  public.rpc_gtm_filtros(text[], text[], text[], text[], text[], text[], date, date),
  public.rpc_gtm_radar(text[], text[], text[], text[], text[], text[], date, date),
  public.rpc_gtm_consulta(text[], text[], text[], text[], text[], text[], date, date, text, integer, integer),
  public.rpc_gtm_calendario(text[], text[], text[]),
  public.rpc_gtm_tipo_demanda(text[], text[], text[], text[], text[], text[], date, date),
  public.rpc_gtm_fdi(text[], text[], text[], text[], text),
  public.rpc_gtm_mapeamento()
to anon, authenticated;
