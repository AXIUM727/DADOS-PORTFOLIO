-- 0006 · RPCs das páginas de portfólio
--
-- Convenção: todas recebem os 8 filtros globais como text[] (NULL ou vazio =
-- não filtrar), devolvem um único jsonb com tudo que a página desenha, rodam
-- como SECURITY DEFINER com search_path vazio e começam por exigir_acesso().
-- Contagens distintas são sempre calculadas do detalhe (resumo.sku_base).
--
-- Chamada no front (supabase-js):
--   supabase.rpc('rpc_composicao', { p_marca: ['ESTÁCIO'], p_forma_entrega: null, ... })

-- ─── Opções dos filtros em cascata ─────────────────────────────────────
-- As opções de cada filtro vêm dos dados filtrados pelos OUTROS filtros.
create function public.rpc_filtros(
  p_marca text[] default null, p_forma_entrega text[] default null, p_regiao text[] default null,
  p_unidade text[] default null, p_tipologia text[] default null, p_tipo_operacao text[] default null,
  p_area text[] default null, p_grau text[] default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform resumo.exigir_acesso();
  -- DISTINCT aqui é o próprio objetivo: listar os valores possíveis de cada filtro.
  return jsonb_build_object(
    'marca', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct f.marca v
      from resumo.sku_filtrado(null, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) f where f.ativo) x),
    'forma_entrega', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct f.forma_entrega v
      from resumo.sku_filtrado(p_marca, null, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) f where f.ativo) x),
    'regiao', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct f.regiao v
      from resumo.sku_filtrado(p_marca, p_forma_entrega, null, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) f where f.ativo) x),
    'unidade', (select coalesce(jsonb_agg(jsonb_build_object('cod', x.cod_unidade, 'nome', x.unidade, 'marca', x.marca) order by x.unidade), '[]')
      from (select distinct f.cod_unidade, f.unidade, f.marca
      from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, null, p_tipologia, p_tipo_operacao, p_area, p_grau) f where f.ativo) x),
    'tipologia', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct f.tipologia v
      from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, null, p_tipo_operacao, p_area, p_grau) f where f.ativo) x),
    'tipo_operacao', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct f.tipo_operacao v
      from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, null, p_area, p_grau) f where f.ativo) x),
    'area', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct f.area_conhecimento v
      from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, null, p_grau) f where f.ativo) x),
    'grau', (select coalesce(jsonb_agg(v order by v), '[]') from (select distinct f.grau v
      from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, null) f where f.ativo) x),
    'meses', (select coalesce(jsonb_agg(x.mes order by x.mes), '[]')
      from (select distinct sm.mes_ref as mes from resumo.sku_mensal sm) x),
    'atualizado_em', (select max(sm.mes_ref) from resumo.sku_mensal sm)
  );
end;
$$;

-- ─── Composição ────────────────────────────────────────────────────────
create function public.rpc_composicao(
  p_marca text[] default null, p_forma_entrega text[] default null, p_regiao text[] default null,
  p_unidade text[] default null, p_tipologia text[] default null, p_tipo_operacao text[] default null,
  p_area text[] default null, p_grau text[] default null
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
  with f as (
    select x.cod_sku, x.cod_curso_mestre, x.curso, x.cod_unidade, x.cod_polo, x.marca, x.forma_entrega,
           x.area_conhecimento, x.grau, x.regiao
    from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) x
    where x.ativo
  ),
  top_cursos as (
    select f.cod_curso_mestre, min(f.curso) as curso, count(*) as skus,
           count(distinct f.cod_unidade) as unidades, count(distinct f.forma_entrega) as formas
    from f group by f.cod_curso_mestre
    order by count(*) desc, min(f.curso)
    limit 15
  ),
  dim as (
    select 'marca' as dimensao, f.marca as valor, count(*) as skus, count(distinct f.cod_curso_mestre) as cursos from f group by f.marca
    union all
    select 'forma_entrega', f.forma_entrega, count(*), count(distinct f.cod_curso_mestre) from f group by f.forma_entrega
    union all
    select 'area', f.area_conhecimento, count(*), count(distinct f.cod_curso_mestre) from f group by f.area_conhecimento
    union all
    select 'grau', f.grau, count(*), count(distinct f.cod_curso_mestre) from f group by f.grau
    union all
    select 'regiao', f.regiao, count(*), count(distinct f.cod_curso_mestre) from f group by f.regiao
  )
  select jsonb_build_object(
    'kpis', (select jsonb_build_object(
        'cursos',   count(distinct f.cod_curso_mestre),
        'skus',     count(*),
        'unidades', count(distinct f.cod_unidade),
        'polos',    count(distinct f.cod_polo),
        -- largura = nº de cursos distintos; profundidade = SKUs por curso
        'media_skus_por_curso', round(count(*)::numeric / nullif(count(distinct f.cod_curso_mestre), 0), 2)
      ) from f),
    'por_dimensao', (select coalesce(jsonb_object_agg(d.dimensao, d.itens), '{}') from (
        select dim.dimensao,
               jsonb_agg(jsonb_build_object('valor', dim.valor, 'skus', dim.skus, 'cursos', dim.cursos,
                 'skus_por_curso', round(dim.skus::numeric / nullif(dim.cursos, 0), 2))
                 order by dim.skus desc) as itens
        from dim group by dim.dimensao) d),
    'top_cursos', (select coalesce(jsonb_agg(jsonb_build_object('cod', t.cod_curso_mestre, 'curso', t.curso,
        'skus', t.skus, 'unidades', t.unidades, 'formas', t.formas) order by t.skus desc, t.curso), '[]') from top_cursos t)
  ) into v;
  return v;
end;
$$;

-- ─── Dinâmica ──────────────────────────────────────────────────────────
-- p_mes_ini / p_mes_fim: primeiro dia do mês; NULL = todo o histórico disponível.
-- Definições (ajustáveis; confirmar com o time):
--   saldo_mes            = ativos(m) − ativos(m−1)  = entradas(m) − saidas(m)
--   saldo_ano            = ativos(m) − ativos(m−12)
--   lancamentos          = SKUs com data_inicio no período, por classificacao_lancamento
--   peso_lancamentos     = lancamentos / ativos no fim do período
--   taxa_renovacao       = entradas no período / ativos no início do período
create function public.rpc_dinamica(
  p_marca text[] default null, p_forma_entrega text[] default null, p_regiao text[] default null,
  p_unidade text[] default null, p_tipologia text[] default null, p_tipo_operacao text[] default null,
  p_area text[] default null, p_grau text[] default null,
  p_mes_ini date default null, p_mes_fim date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ini date;
  v_fim date;
  v jsonb;
begin
  perform resumo.exigir_acesso();
  select date_trunc('month', coalesce(p_mes_ini, min(sm.mes_ref)))::date,
         date_trunc('month', coalesce(p_mes_fim, max(sm.mes_ref)))::date
    into v_ini, v_fim
  from resumo.sku_mensal sm;

  if v_ini > v_fim then
    raise exception 'Mês inicial depois do mês final.' using errcode = '22023';
  end if;

  with f as (
    select x.cod_sku, x.marca, x.forma_entrega, x.regiao, x.area_conhecimento,
           x.data_inicio, x.classificacao_lancamento
    from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) x
  ),
  m as (
    select sm.mes_ref, sm.ativo, sm.entrou, sm.sai_no_proximo,
           f.marca, f.forma_entrega, f.regiao, f.area_conhecimento
    from resumo.sku_mensal sm
    join f on f.cod_sku = sm.cod_sku
  ),
  por_mes as (
    select m.mes_ref,
           count(*) filter (where m.ativo)  as ativos,
           count(*) filter (where m.entrou) as entradas
    from m group by m.mes_ref
  ),
  saidas as (
    select (m.mes_ref + interval '1 month')::date as mes_ref, count(*) as saidas
    from m where m.sai_no_proximo group by 1
  ),
  serie as (
    select p.mes_ref, p.ativos, p.entradas, coalesce(s.saidas, 0) as saidas,
           case when lag(p.mes_ref) over o = (p.mes_ref - interval '1 month')::date
                then p.ativos - lag(p.ativos) over o end as saldo_mes,
           case when lag(p.mes_ref, 12) over o = (p.mes_ref - interval '12 months')::date
                then p.ativos - lag(p.ativos, 12) over o end as saldo_ano
    from por_mes p
    left join saidas s on s.mes_ref = p.mes_ref
    window o as (order by p.mes_ref)
  ),
  lanc as (
    select f.classificacao_lancamento as classificacao, count(*) as skus
    from f
    where f.data_inicio between v_ini and (v_fim + interval '1 month - 1 day')::date
    group by f.classificacao_lancamento
  ),
  saldo_dim as (
    select 'marca' as dimensao, m.marca as valor,
           count(*) filter (where m.ativo and m.mes_ref = v_fim) - count(*) filter (where m.ativo and m.mes_ref = v_ini) as saldo
    from m group by m.marca
    union all
    select 'forma_entrega', m.forma_entrega,
           count(*) filter (where m.ativo and m.mes_ref = v_fim) - count(*) filter (where m.ativo and m.mes_ref = v_ini)
    from m group by m.forma_entrega
    union all
    select 'regiao', m.regiao,
           count(*) filter (where m.ativo and m.mes_ref = v_fim) - count(*) filter (where m.ativo and m.mes_ref = v_ini)
    from m group by m.regiao
    union all
    select 'area', m.area_conhecimento,
           count(*) filter (where m.ativo and m.mes_ref = v_fim) - count(*) filter (where m.ativo and m.mes_ref = v_ini)
    from m group by m.area_conhecimento
  ),
  totais as (
    select
      (select s.ativos from serie s where s.mes_ref = v_ini) as ativos_ini,
      (select s.ativos from serie s where s.mes_ref = v_fim) as ativos_fim,
      (select sum(s.entradas) from serie s where s.mes_ref > v_ini and s.mes_ref <= v_fim) as entradas,
      (select sum(s.saidas)   from serie s where s.mes_ref > v_ini and s.mes_ref <= v_fim) as saidas,
      (select sum(l.skus) from lanc l) as lancamentos
  )
  select jsonb_build_object(
    'periodo', jsonb_build_object('mes_ini', v_ini, 'mes_fim', v_fim),
    'kpis', (select jsonb_build_object(
        'ativos_inicio', coalesce(t.ativos_ini, 0),
        'ativos_fim', coalesce(t.ativos_fim, 0),
        'saldo_periodo', coalesce(t.ativos_fim, 0) - coalesce(t.ativos_ini, 0),
        'entradas', coalesce(t.entradas, 0),
        'saidas', coalesce(t.saidas, 0),
        'lancamentos', coalesce(t.lancamentos, 0),
        'peso_lancamentos', round(coalesce(t.lancamentos, 0)::numeric / nullif(t.ativos_fim, 0), 4),
        'taxa_renovacao', round(coalesce(t.entradas, 0)::numeric / nullif(t.ativos_ini, 0), 4),
        'saldo_ano', (select s.saldo_ano from serie s where s.mes_ref = v_fim)
      ) from totais t),
    'serie', (select coalesce(jsonb_agg(jsonb_build_object(
        'mes', s.mes_ref, 'ativos', s.ativos, 'entradas', s.entradas, 'saidas', s.saidas,
        'saldo_mes', s.saldo_mes, 'saldo_ano', s.saldo_ano) order by s.mes_ref), '[]')
      from serie s where s.mes_ref between v_ini and v_fim),
    'lancamentos_por_classificacao', (select coalesce(jsonb_agg(jsonb_build_object(
        'classificacao', l.classificacao, 'skus', l.skus) order by l.skus desc), '[]') from lanc l),
    'saldo_por_dimensao', (select coalesce(jsonb_object_agg(d.dimensao, d.itens), '{}') from (
        select sd.dimensao, jsonb_agg(jsonb_build_object('valor', sd.valor, 'saldo', sd.saldo) order by sd.saldo) as itens
        from saldo_dim sd group by sd.dimensao) d)
  ) into v;
  return v;
end;
$$;

-- ─── Cobertura ─────────────────────────────────────────────────────────
-- Universo da marca = cursos ativos da marca com os mesmos filtros, exceto unidade
-- (senão, ao filtrar uma unidade, a cobertura dela seria sempre 100%).
create function public.rpc_cobertura(
  p_marca text[] default null, p_forma_entrega text[] default null, p_regiao text[] default null,
  p_unidade text[] default null, p_tipologia text[] default null, p_tipo_operacao text[] default null,
  p_area text[] default null, p_grau text[] default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limiar numeric := (select c.valor::numeric from public.config c where c.chave = 'limiar_portfolio_base');
  v jsonb;
begin
  perform resumo.exigir_acesso();
  with f as (
    select x.cod_sku, x.cod_curso_mestre, x.curso, x.cod_unidade, x.unidade, x.marca,
           x.forma_entrega, x.area_conhecimento, x.regiao, x.uf, x.municipio, x.cod_polo
    from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) x
    where x.ativo
  ),
  universo as (
    select x.marca, x.cod_unidade, x.cod_curso_mestre, x.curso
    from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, null, p_tipologia, p_tipo_operacao, p_area, p_grau) x
    where x.ativo
  ),
  cursos_marca as (
    select u.marca, u.cod_curso_mestre, min(u.curso) as curso,
           count(distinct u.cod_unidade) as unidades_com_curso
    from universo u group by u.marca, u.cod_curso_mestre
  ),
  unidades_marca as (
    select u.marca, count(distinct u.cod_unidade) as total_unidades from universo u group by u.marca
  ),
  oferta_unidade as (
    select f.cod_unidade, min(f.unidade) as unidade, min(f.marca) as marca,
           count(distinct f.cod_curso_mestre) as cursos, count(*) as skus
    from f group by f.cod_unidade
  ),
  cobertura as (
    select o.cod_unidade, o.unidade, o.marca, o.cursos, o.skus,
           cm.total as cursos_marca,
           round(o.cursos::numeric / nullif(cm.total, 0), 4) as indice
    from oferta_unidade o
    join (select c.marca, count(*) as total from cursos_marca c group by c.marca) cm on cm.marca = o.marca
  ),
  ausentes as (
    select o.cod_unidade, c.cod_curso_mestre, c.curso
    from oferta_unidade o
    join cursos_marca c on c.marca = o.marca
    where not exists (select 1 from f where f.cod_unidade = o.cod_unidade and f.cod_curso_mestre = c.cod_curso_mestre)
  ),
  formas_curso as (
    select f.cod_curso_mestre, min(f.curso) as curso,
           count(distinct f.forma_entrega) as n_formas,
           array_agg(distinct f.forma_entrega order by f.forma_entrega) as formas
    from f group by f.cod_curso_mestre
  )
  select jsonb_build_object(
    'por_unidade', (select coalesce(jsonb_agg(jsonb_build_object(
        'cod_unidade', c.cod_unidade, 'unidade', c.unidade, 'marca', c.marca, 'cursos', c.cursos,
        'skus', c.skus, 'cursos_marca', c.cursos_marca, 'indice', c.indice,
        'ausentes', c.cursos_marca - c.cursos) order by c.indice desc), '[]') from cobertura c),
    'ausentes_por_unidade', (select coalesce(jsonb_agg(jsonb_build_object(
        'cod_unidade', a.cod_unidade, 'cursos', a.cursos)), '[]') from (
          select au.cod_unidade, jsonb_agg(jsonb_build_object('cod', au.cod_curso_mestre, 'curso', au.curso) order by au.curso) as cursos
          from ausentes au group by au.cod_unidade) a),
    'matriz_curso_unidade', (select coalesce(jsonb_agg(jsonb_build_array(mx.cod_curso_mestre, mx.cod_unidade, mx.skus)), '[]') from (
        select f.cod_curso_mestre, f.cod_unidade, count(*) as skus from f group by f.cod_curso_mestre, f.cod_unidade) mx),
    'matriz_curso_forma', (select coalesce(jsonb_agg(jsonb_build_array(mx.cod_curso_mestre, mx.forma_entrega, mx.skus, mx.unidades)), '[]') from (
        select f.cod_curso_mestre, f.forma_entrega, count(*) as skus, count(distinct f.cod_unidade) as unidades
        from f group by f.cod_curso_mestre, f.forma_entrega) mx),
    'cursos', (select coalesce(jsonb_agg(jsonb_build_object('cod', fc.cod_curso_mestre, 'curso', fc.curso,
        'formas', fc.formas) order by fc.curso), '[]') from formas_curso fc),
    'cursos_uma_forma', (select coalesce(jsonb_agg(jsonb_build_object('cod', fc.cod_curso_mestre, 'curso', fc.curso,
        'forma_entrega', fc.formas[1]) order by fc.curso), '[]') from formas_curso fc where fc.n_formas = 1),
    'base_vs_nichado', (select coalesce(jsonb_agg(jsonb_build_object(
        'marca', c.marca, 'cod', c.cod_curso_mestre, 'curso', c.curso,
        'unidades', c.unidades_com_curso, 'total_unidades', um.total_unidades,
        'fracao', round(c.unidades_com_curso::numeric / um.total_unidades, 4),
        'tipo', case when c.unidades_com_curso::numeric / um.total_unidades >= v_limiar then 'BASE' else 'NICHADO' end)
        order by c.marca, c.unidades_com_curso desc), '[]')
      from cursos_marca c join unidades_marca um on um.marca = c.marca),
    'limiar_portfolio_base', v_limiar,
    'densidade_municipio', (select coalesce(jsonb_agg(jsonb_build_object(
        'municipio', d.municipio, 'uf', d.uf, 'regiao', d.regiao, 'skus', d.skus, 'cursos', d.cursos,
        'pontos', d.pontos) order by d.skus desc), '[]') from (
          select f.municipio, f.uf, min(f.regiao) as regiao, count(*) as skus,
                 count(distinct f.cod_curso_mestre) as cursos,
                 count(distinct coalesce(f.cod_polo, f.cod_unidade)) as pontos
          from f group by f.municipio, f.uf) d),
    'calor_regiao_area', (select coalesce(jsonb_agg(jsonb_build_array(h.regiao, h.area_conhecimento, h.skus, h.cursos)), '[]') from (
        select f.regiao, f.area_conhecimento, count(*) as skus, count(distinct f.cod_curso_mestre) as cursos
        from f group by f.regiao, f.area_conhecimento) h)
  ) into v;
  return v;
end;
$$;

-- ─── Polos e tipo de operação ──────────────────────────────────────────
create function public.rpc_polos(
  p_marca text[] default null, p_forma_entrega text[] default null, p_regiao text[] default null,
  p_unidade text[] default null, p_tipologia text[] default null, p_tipo_operacao text[] default null,
  p_area text[] default null, p_grau text[] default null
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
  with f as (
    select x.cod_sku, x.cod_curso_mestre, x.curso, x.cod_polo, x.polo, x.marca, x.tipologia,
           x.tipo_operacao, x.regiao, x.uf, x.municipio
    from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) x
    where x.ativo and x.cod_polo is not null
  ),
  por_polo as (
    select f.cod_polo, min(f.polo) as polo, min(f.marca) as marca, min(f.tipologia) as tipologia,
           min(f.tipo_operacao) as tipo_operacao, count(distinct f.cod_curso_mestre) as cursos, count(*) as skus
    from f group by f.cod_polo
  ),
  cursos_marca as (  -- cursos ofertados em pelo menos um polo da marca
    select f.marca, f.cod_curso_mestre, min(f.curso) as curso from f group by f.marca, f.cod_curso_mestre
  ),
  cobertura_polo as (
    select p.cod_polo, p.marca, p.tipologia, p.tipo_operacao,
           p.cursos::numeric / nullif(t.total, 0) as indice
    from por_polo p
    join (select c.marca, count(*) as total from cursos_marca c group by c.marca) t on t.marca = p.marca
  ),
  ausentes_tip as (
    select t.marca, t.tipologia, c.cod_curso_mestre, c.curso
    from (select pp.marca, pp.tipologia from por_polo pp group by pp.marca, pp.tipologia) t
    join cursos_marca c on c.marca = t.marca
    where not exists (select 1 from f where f.marca = t.marca and f.tipologia = t.tipologia
                                        and f.cod_curso_mestre = c.cod_curso_mestre)
  )
  select jsonb_build_object(
    'por_tipologia', (select coalesce(jsonb_agg(jsonb_build_object(
        'tipologia', a.tipologia, 'polos', a.polos, 'cursos', a.cursos, 'skus', a.skus,
        'media_cursos_por_polo', a.media_cursos, 'cobertura_media', a.cobertura) order by a.skus desc), '[]') from (
          select pp.tipologia, count(*) as polos,
                 (select count(distinct f.cod_curso_mestre) from f where f.tipologia = pp.tipologia) as cursos,
                 sum(pp.skus) as skus, round(avg(pp.cursos), 1) as media_cursos,
                 (select round(avg(cp.indice), 4) from cobertura_polo cp where cp.tipologia = pp.tipologia) as cobertura
          from por_polo pp group by pp.tipologia) a),
    'por_tipo_operacao', (select coalesce(jsonb_agg(jsonb_build_object(
        'tipo_operacao', a.tipo_operacao, 'polos', a.polos, 'cursos', a.cursos, 'skus', a.skus,
        'media_cursos_por_polo', a.media_cursos, 'cobertura_media', a.cobertura) order by a.skus desc), '[]') from (
          select pp.tipo_operacao, count(*) as polos,
                 (select count(distinct f.cod_curso_mestre) from f where f.tipo_operacao = pp.tipo_operacao) as cursos,
                 sum(pp.skus) as skus, round(avg(pp.cursos), 1) as media_cursos,
                 (select round(avg(cp.indice), 4) from cobertura_polo cp where cp.tipo_operacao = pp.tipo_operacao) as cobertura
          from por_polo pp group by pp.tipo_operacao) a),
    'ausentes_por_tipologia', (select coalesce(jsonb_agg(jsonb_build_object(
        'marca', a.marca, 'tipologia', a.tipologia, 'qtd', a.qtd, 'cursos', a.cursos) order by a.marca, a.tipologia), '[]') from (
          select au.marca, au.tipologia, count(*) as qtd,
                 jsonb_agg(jsonb_build_object('cod', au.cod_curso_mestre, 'curso', au.curso) order by au.curso) as cursos
          from ausentes_tip au group by au.marca, au.tipologia) a),
    'por_regiao', (select coalesce(jsonb_agg(jsonb_build_object(
        'regiao', r.regiao, 'polos', r.polos, 'skus', r.skus, 'cursos', r.cursos) order by r.skus desc), '[]') from (
          select f.regiao, count(distinct f.cod_polo) as polos, count(*) as skus,
                 count(distinct f.cod_curso_mestre) as cursos
          from f group by f.regiao) r),
    'por_municipio', (select coalesce(jsonb_agg(jsonb_build_object(
        'municipio', r.municipio, 'uf', r.uf, 'polos', r.polos, 'skus', r.skus, 'cursos', r.cursos) order by r.skus desc), '[]') from (
          select f.municipio, f.uf, count(distinct f.cod_polo) as polos, count(*) as skus,
                 count(distinct f.cod_curso_mestre) as cursos
          from f group by f.municipio, f.uf) r),
    'polos', (select coalesce(jsonb_agg(jsonb_build_object(
        'cod_polo', pp.cod_polo, 'polo', pp.polo, 'marca', pp.marca, 'tipologia', pp.tipologia,
        'tipo_operacao', pp.tipo_operacao, 'cursos', pp.cursos, 'skus', pp.skus) order by pp.skus desc), '[]') from por_polo pp)
  ) into v;
  return v;
end;
$$;

-- ─── Comparação ────────────────────────────────────────────────────────
-- p_comparar: códigos de unidade a comparar lado a lado (NULL = todas as filtradas).
create function public.rpc_comparacao(
  p_marca text[] default null, p_forma_entrega text[] default null, p_regiao text[] default null,
  p_unidade text[] default null, p_tipologia text[] default null, p_tipo_operacao text[] default null,
  p_area text[] default null, p_grau text[] default null,
  p_comparar text[] default null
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
  with f as (
    select x.cod_sku, x.cod_curso_mestre, x.curso, x.cod_unidade, x.unidade, x.marca, x.cluster,
           x.forma_entrega, x.cod_polo, x.polo, x.tipologia
    from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) x
    where x.ativo
  ),
  unid as (
    select f.cod_unidade, min(f.unidade) as unidade, min(f.marca) as marca, min(f.cluster) as cluster,
           count(distinct f.cod_curso_mestre) as cursos, count(*) as skus,
           count(distinct f.forma_entrega) as formas, count(distinct f.cod_polo) as polos
    from f group by f.cod_unidade
  ),
  sel as (
    select u.cod_unidade from unid u
    where coalesce(cardinality(p_comparar), 0) = 0 or u.cod_unidade = any (p_comparar::integer[])
  ),
  curso_sel as (  -- em quantas das unidades selecionadas cada curso aparece
    select f.cod_curso_mestre, min(f.curso) as curso, count(distinct f.cod_unidade) as n_unidades,
           array_agg(distinct f.cod_unidade order by f.cod_unidade) as unidades
    from f join sel on sel.cod_unidade = f.cod_unidade
    group by f.cod_curso_mestre
  ),
  oferta as (  -- (unidade, curso) ofertados no recorte atual
    select f.cod_unidade, f.cod_curso_mestre, min(f.curso) as curso
    from f group by f.cod_unidade, f.cod_curso_mestre
  ),
  lacunas as (
    -- curso ofertado por ao menos uma vizinha e ausente na unidade
    select vz.cod_unidade, o.cod_curso_mestre, min(o.curso) as curso, count(*) as vizinhas_que_oferecem
    from resumo.vizinhanca vz
    join unid u on u.cod_unidade = vz.cod_unidade
    join oferta o on o.cod_unidade = vz.cod_vizinha
    where not exists (select 1 from oferta o2
                      where o2.cod_unidade = vz.cod_unidade and o2.cod_curso_mestre = o.cod_curso_mestre)
    group by vz.cod_unidade, o.cod_curso_mestre
  ),
  polo as (
    select f.cod_polo, min(f.polo) as polo, min(f.tipologia) as tipologia, min(f.marca) as marca,
           count(distinct f.cod_curso_mestre) as cursos, count(*) as skus
    from f where f.cod_polo is not null group by f.cod_polo
  )
  select jsonb_build_object(
    'unidades', (select coalesce(jsonb_agg(jsonb_build_object(
        'cod_unidade', u.cod_unidade, 'unidade', u.unidade, 'marca', u.marca, 'cluster', u.cluster,
        'cursos', u.cursos, 'skus', u.skus, 'formas', u.formas, 'polos', u.polos,
        'selecionada', u.cod_unidade in (select sel.cod_unidade from sel)) order by u.skus desc), '[]') from unid u),
    'cursos_selecao', (select jsonb_build_object(
        'total_unidades', (select count(*) from sel),
        'comuns_a_todas', count(*) filter (where cs.n_unidades = (select count(*) from sel)),
        'exclusivos', count(*) filter (where cs.n_unidades = 1),
        'lista', coalesce(jsonb_agg(jsonb_build_object('cod', cs.cod_curso_mestre, 'curso', cs.curso,
          'unidades', cs.unidades) order by cs.n_unidades desc, cs.curso), '[]'))
      from curso_sel cs),
    'por_cluster', (select coalesce(jsonb_agg(jsonb_build_object(
        'marca', c.marca, 'cluster', c.cluster, 'unidades', c.unidades, 'media_cursos', c.media_cursos,
        'media_skus', c.media_skus) order by c.marca, c.cluster), '[]') from (
          select u.marca, u.cluster, count(*) as unidades, round(avg(u.cursos), 1) as media_cursos,
                 round(avg(u.skus), 1) as media_skus
          from unid u group by u.marca, u.cluster) c),
    'polos_por_tipologia', (select coalesce(jsonb_agg(jsonb_build_object(
        'tipologia', t.tipologia, 'media_cursos', t.media_cursos, 'polos', t.polos) order by t.tipologia), '[]') from (
          select p.tipologia, round(avg(p.cursos), 1) as media_cursos,
                 jsonb_agg(jsonb_build_object('cod_polo', p.cod_polo, 'polo', p.polo, 'marca', p.marca,
                   'cursos', p.cursos, 'skus', p.skus) order by p.cursos desc) as polos
          from polo p group by p.tipologia) t),
    'lacunas_vizinhanca', (select coalesce(jsonb_agg(jsonb_build_object(
        'cod_unidade', l.cod_unidade, 'cod', l.cod_curso_mestre, 'curso', l.curso,
        'vizinhas_que_oferecem', l.vizinhas_que_oferecem)
        order by l.cod_unidade, l.vizinhas_que_oferecem desc, l.curso), '[]') from lacunas l),
    'vizinhas', (select coalesce(jsonb_agg(jsonb_build_object(
        'cod_unidade', vz.cod_unidade, 'cod_vizinha', vz.cod_vizinha, 'distancia_km', vz.distancia_km,
        'mesmo_municipio', vz.mesmo_municipio)), '[]')
      from resumo.vizinhanca vz join unid u on u.cod_unidade = vz.cod_unidade)
  ) into v;
  return v;
end;
$$;

-- ─── Sobreposição ──────────────────────────────────────────────────────
-- Entre marcas ignora o filtro de marca (senão não há o que comparar).
create function public.rpc_sobreposicao(
  p_marca text[] default null, p_forma_entrega text[] default null, p_regiao text[] default null,
  p_unidade text[] default null, p_tipologia text[] default null, p_tipo_operacao text[] default null,
  p_area text[] default null, p_grau text[] default null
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
  with todas_marcas as (
    select x.cod_curso_mestre, x.curso, x.marca
    from resumo.sku_filtrado(null, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) x
    where x.ativo
  ),
  curso_marcas as (
    select t.cod_curso_mestre, min(t.curso) as curso,
           array_agg(distinct t.marca order by t.marca) as marcas
    from todas_marcas t group by t.cod_curso_mestre
  ),
  f as (
    select x.cod_curso_mestre, x.curso, x.forma_entrega, x.municipio, x.uf, x.marca
    from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) x
    where x.ativo
  ),
  praca as (  -- mesmo curso, mesma marca, mesmo município, mais de uma forma de entrega
    select f.municipio, f.uf, f.marca, f.cod_curso_mestre, min(f.curso) as curso,
           array_agg(distinct f.forma_entrega order by f.forma_entrega) as formas
    from f group by f.municipio, f.uf, f.marca, f.cod_curso_mestre
    having count(distinct f.forma_entrega) > 1
  )
  select jsonb_build_object(
    'entre_marcas_resumo', (select coalesce(jsonb_agg(jsonb_build_object(
        'marcas', r.marcas, 'cursos', r.cursos) order by r.cursos desc), '[]') from (
          select cm.marcas, count(*) as cursos from curso_marcas cm group by cm.marcas) r),
    'entre_marcas_cursos', (select coalesce(jsonb_agg(jsonb_build_object(
        'cod', cm.cod_curso_mestre, 'curso', cm.curso, 'marcas', cm.marcas) order by cm.curso), '[]')
      from curso_marcas cm where cardinality(cm.marcas) > 1),
    'formas_mesma_praca_resumo', (select coalesce(jsonb_agg(jsonb_build_object(
        'municipio', r.municipio, 'uf', r.uf, 'cursos', r.cursos) order by r.cursos desc), '[]') from (
          select p.municipio, p.uf, count(*) as cursos from praca p group by p.municipio, p.uf) r),
    'formas_mesma_praca', (select coalesce(jsonb_agg(jsonb_build_object(
        'municipio', p.municipio, 'uf', p.uf, 'marca', p.marca, 'cod', p.cod_curso_mestre,
        'curso', p.curso, 'formas', p.formas) order by p.municipio, p.curso), '[]') from praca p),
    'nomes_semelhantes', (select coalesce(jsonb_agg(jsonb_build_object(
        'cod_a', ps.cod_curso_a, 'curso_a', a.nome_padronizado, 'grau_a', a.grau,
        'cod_b', ps.cod_curso_b, 'curso_b', b.nome_padronizado, 'grau_b', b.grau,
        'similaridade', round(ps.similaridade::numeric, 3), 'revisado', ps.revisado)
        order by ps.revisado, ps.similaridade desc), '[]')
      from public.par_nome_semelhante ps
      join public.dim_curso a on a.cod_curso_mestre = ps.cod_curso_a
      join public.dim_curso b on b.cod_curso_mestre = ps.cod_curso_b)
  ) into v;
  return v;
end;
$$;

-- ─── Consulta: busca + fichas ──────────────────────────────────────────
-- A página Consulta tem três chamadas (busca com debounce, ficha do curso,
-- ficha da unidade) porque cada uma é disparada por uma ação diferente.
create function public.rpc_busca(p_texto text, p_limite integer default 20)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_txt text := upper(trim(coalesce(p_texto, '')));
  v_padrao text;
  v_lim integer := least(greatest(coalesce(p_limite, 20), 1), 50);
begin
  perform resumo.exigir_acesso();
  if length(v_txt) < 2 then
    return jsonb_build_object('cursos', '[]'::jsonb, 'unidades', '[]'::jsonb, 'polos', '[]'::jsonb);
  end if;
  -- escapa curingas do LIKE digitados pela pessoa
  v_padrao := '%' || replace(replace(replace(v_txt, '\', '\\'), '%', '\%'), '_', '\_') || '%';

  return jsonb_build_object(
    'cursos', (select coalesce(jsonb_agg(jsonb_build_object('cod', r.cod_curso_mestre, 'nome', r.nome_padronizado,
        'area', r.area_conhecimento, 'grau', r.grau)), '[]') from (
          select c.cod_curso_mestre, c.nome_padronizado, c.area_conhecimento, c.grau
          from public.dim_curso c
          where c.nome_padronizado ilike v_padrao
             or extensions.similarity(c.nome_padronizado, v_txt) >= 0.3
          order by (c.nome_padronizado ilike v_padrao) desc,
                   extensions.similarity(c.nome_padronizado, v_txt) desc, c.nome_padronizado
          limit v_lim) r),
    'unidades', (select coalesce(jsonb_agg(jsonb_build_object('cod', r.cod_unidade, 'nome', r.nome,
        'marca', r.marca, 'municipio', r.municipio, 'uf', r.uf)), '[]') from (
          select u.cod_unidade, u.nome, u.marca, u.municipio, u.uf
          from public.dim_unidade u
          where u.nome ilike v_padrao or u.municipio ilike v_padrao
          order by u.nome limit v_lim) r),
    'polos', (select coalesce(jsonb_agg(jsonb_build_object('cod', r.cod_polo, 'nome', r.nome,
        'cod_unidade', r.cod_unidade, 'municipio', r.municipio, 'uf', r.uf)), '[]') from (
          select p.cod_polo, p.nome, p.cod_unidade, p.municipio, p.uf
          from public.dim_polo p
          where p.nome ilike v_padrao or p.municipio ilike v_padrao
          order by p.nome limit v_lim) r)
  );
end;
$$;

create function public.rpc_ficha_curso(p_cod_curso_mestre integer)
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
  select jsonb_build_object(
    'curso', jsonb_build_object('cod', c.cod_curso_mestre, 'nome', c.nome_padronizado,
                                'area', c.area_conhecimento, 'grau', c.grau),
    'kpis', (select jsonb_build_object('skus', count(*), 'unidades', count(distinct b.cod_unidade),
        'polos', count(distinct b.cod_polo), 'marcas', count(distinct b.marca))
      from resumo.sku_base b where b.cod_curso_mestre = c.cod_curso_mestre and b.ativo),
    'oferta', (select coalesce(jsonb_agg(jsonb_build_object('marca', o.marca, 'forma_entrega', o.forma_entrega,
        'skus', o.skus, 'unidades', o.unidades) order by o.marca, o.forma_entrega), '[]') from (
          select b.marca, b.forma_entrega, count(*) as skus, count(distinct b.cod_unidade) as unidades
          from resumo.sku_base b where b.cod_curso_mestre = c.cod_curso_mestre and b.ativo
          group by b.marca, b.forma_entrega) o),
    'unidades', (select coalesce(jsonb_agg(jsonb_build_object('cod_unidade', o.cod_unidade, 'unidade', o.unidade,
        'marca', o.marca, 'formas', o.formas, 'polos', o.polos) order by o.marca, o.unidade), '[]') from (
          select b.cod_unidade, min(b.unidade) as unidade, min(b.marca) as marca,
                 array_agg(distinct b.forma_entrega order by b.forma_entrega) as formas,
                 count(distinct b.cod_polo) as polos
          from resumo.sku_base b where b.cod_curso_mestre = c.cod_curso_mestre and b.ativo
          group by b.cod_unidade) o),
    'codigos', (select coalesce(jsonb_agg(jsonb_build_object('cod_curso_original', m.cod_curso_original,
        'marca', m.marca, 'forma_entrega', m.forma_entrega) order by m.marca, m.forma_entrega), '[]')
      from public.map_curso_codigo m where m.cod_curso_mestre = c.cod_curso_mestre),
    'fdi', (select coalesce(jsonb_agg(jsonb_build_object('marca', d.marca, 'forma_entrega', d.forma_entrega,
        'formas_ingresso', d.formas) order by d.marca, d.forma_entrega), '[]') from (
          select fd.marca, fd.forma_entrega, array_agg(fd.forma_ingresso order by fd.forma_ingresso) as formas
          from public.curso_fdi fd where fd.cod_curso_mestre = c.cod_curso_mestre and fd.ativo
          group by fd.marca, fd.forma_entrega) d),
    'solicitacoes', (select coalesce(jsonb_agg(jsonb_build_object('id_portflow', s.id_portflow, 'id_pai', s.id_pai,
        'marca', s.marca, 'forma_entrega', s.forma_entrega, 'tipo_demanda', s.tipo_demanda,
        'mes_previsto', s.mes_previsto, 'status', s.status) order by s.mes_previsto, s.id_portflow), '[]')
      from resumo.solicitacao_base s where s.cod_curso_mestre = c.cod_curso_mestre)
  ) into v
  from public.dim_curso c
  where c.cod_curso_mestre = p_cod_curso_mestre;

  if v is null then
    raise exception 'Curso % não encontrado.', p_cod_curso_mestre using errcode = 'P0002';
  end if;
  return v;
end;
$$;

create function public.rpc_ficha_unidade(p_cod_unidade integer)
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
  select jsonb_build_object(
    'unidade', jsonb_build_object('cod', u.cod_unidade, 'nome', u.nome, 'marca', u.marca,
       'municipio', u.municipio, 'uf', u.uf, 'regiao', u.regiao, 'cluster', u.cluster),
    'kpis', (select jsonb_build_object('skus', count(*), 'cursos', count(distinct b.cod_curso_mestre),
        'polos', count(distinct b.cod_polo), 'formas', count(distinct b.forma_entrega))
      from resumo.sku_base b where b.cod_unidade = u.cod_unidade and b.ativo),
    'cursos', (select coalesce(jsonb_agg(jsonb_build_object('cod', o.cod_curso_mestre, 'curso', o.curso,
        'area', o.area_conhecimento, 'grau', o.grau, 'formas', o.formas) order by o.curso), '[]') from (
          select b.cod_curso_mestre, min(b.curso) as curso, min(b.area_conhecimento) as area_conhecimento,
                 min(b.grau) as grau, array_agg(distinct b.forma_entrega order by b.forma_entrega) as formas
          from resumo.sku_base b where b.cod_unidade = u.cod_unidade and b.ativo
          group by b.cod_curso_mestre) o),
    'polos', (select coalesce(jsonb_agg(jsonb_build_object('cod_polo', p.cod_polo, 'polo', p.nome,
        'tipologia', p.tipologia, 'tipo_operacao', p.tipo_operacao, 'municipio', p.municipio,
        'skus', (select count(*) from resumo.sku_base b where b.cod_polo = p.cod_polo and b.ativo))
        order by p.nome), '[]')
      from public.dim_polo p where p.cod_unidade = u.cod_unidade),
    'vizinhas', (select coalesce(jsonb_agg(jsonb_build_object('cod_unidade', vu.cod_unidade, 'unidade', vu.nome,
        'distancia_km', vz.distancia_km, 'mesmo_municipio', vz.mesmo_municipio) order by vz.distancia_km), '[]')
      from resumo.vizinhanca vz join public.dim_unidade vu on vu.cod_unidade = vz.cod_vizinha
      where vz.cod_unidade = u.cod_unidade)
  ) into v
  from public.dim_unidade u
  where u.cod_unidade = p_cod_unidade;

  if v is null then
    raise exception 'Unidade % não encontrada.', p_cod_unidade using errcode = 'P0002';
  end if;
  return v;
end;
$$;

grant execute on function
  public.rpc_filtros(text[], text[], text[], text[], text[], text[], text[], text[]),
  public.rpc_composicao(text[], text[], text[], text[], text[], text[], text[], text[]),
  public.rpc_dinamica(text[], text[], text[], text[], text[], text[], text[], text[], date, date),
  public.rpc_cobertura(text[], text[], text[], text[], text[], text[], text[], text[]),
  public.rpc_polos(text[], text[], text[], text[], text[], text[], text[], text[]),
  public.rpc_comparacao(text[], text[], text[], text[], text[], text[], text[], text[], text[]),
  public.rpc_sobreposicao(text[], text[], text[], text[], text[], text[], text[], text[]),
  public.rpc_busca(text, integer),
  public.rpc_ficha_curso(integer),
  public.rpc_ficha_unidade(integer)
to anon, authenticated;
