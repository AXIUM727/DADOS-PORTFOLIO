-- 0009 · RPCs de exportação (base detalhada com os filtros da tela)
--
-- Devolvem linhas (setof), não jsonb, para o front paginar com .range()
-- (o PostgREST limita a 1000 linhas por requisição).
-- Mesma barreira de acesso das demais RPCs.

create function public.rpc_exportar_skus(
  p_marca text[] default null, p_forma_entrega text[] default null, p_regiao text[] default null,
  p_unidade text[] default null, p_tipologia text[] default null, p_tipo_operacao text[] default null,
  p_area text[] default null, p_grau text[] default null,
  p_somente_ativos boolean default true
)
returns table (
  cod_sku bigint, cod_curso_mestre integer, curso text, area_conhecimento text, grau text,
  marca text, forma_entrega text, cod_unidade integer, unidade text, cluster text,
  cod_polo integer, polo text, tipologia text, tipo_operacao text,
  regiao text, uf text, municipio text, ativo boolean,
  data_inicio date, data_fim date, classificacao_lancamento text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform resumo.exigir_acesso();
  return query
    select x.cod_sku, x.cod_curso_mestre, x.curso, x.area_conhecimento, x.grau,
           x.marca, x.forma_entrega, x.cod_unidade, x.unidade, x.cluster,
           x.cod_polo, x.polo, x.tipologia, x.tipo_operacao,
           x.regiao, x.uf::text, x.municipio, x.ativo,
           x.data_inicio, x.data_fim, x.classificacao_lancamento
    from resumo.sku_filtrado(p_marca, p_forma_entrega, p_regiao, p_unidade, p_tipologia, p_tipo_operacao, p_area, p_grau) x
    where x.ativo or not coalesce(p_somente_ativos, true)
    order by x.cod_sku;
end;
$$;

create function public.rpc_exportar_solicitacoes(
  p_marca text[] default null, p_forma_entrega text[] default null, p_tipo_demanda text[] default null,
  p_status text[] default null, p_area text[] default null, p_grau text[] default null,
  p_mes_ini date default null, p_mes_fim date default null
)
returns table (
  id_portflow text, id_pai text, id_principal text, cod_curso_mestre integer, curso text,
  area_conhecimento text, grau text, marca text, forma_entrega text, tipo_demanda text,
  mes_previsto date, data_prevista_subida date, status text, etapa_atual text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform resumo.exigir_acesso();
  return query
    select s.id_portflow, s.id_pai, s.id_principal, s.cod_curso_mestre, s.curso,
           s.area_conhecimento, s.grau, s.marca, s.forma_entrega, s.tipo_demanda,
           s.mes_previsto, s.data_prevista_subida, s.status, s.etapa_atual
    from resumo.solicitacao_filtrada(p_marca, p_forma_entrega, p_tipo_demanda, p_status, p_area, p_grau, p_mes_ini, p_mes_fim) s
    order by s.mes_previsto, s.id_portflow;
end;
$$;

grant execute on function
  public.rpc_exportar_skus(text[], text[], text[], text[], text[], text[], text[], text[], boolean),
  public.rpc_exportar_solicitacoes(text[], text[], text[], text[], text[], text[], date, date)
to anon, authenticated;
