// Testes das RPCs (chamado por testar_banco.mjs depois do seed).

const USUARIO = 'pessoa.portfolio@exemplo.com.br';

export async function testarRpcs({ db, ok, um, comoPapel }) {
  const rpc = async (chamada, papel = 'authenticated', email = USUARIO) => {
    const r = await comoPapel(papel, email, `select ${chamada} as j`);
    if (r.erro) {
      if (process.env.DEBUG) console.log(`       [erro] ${chamada}: ${r.erro}`);
      return { erro: r.erro };
    }
    return { j: r.linhas[0].j };
  };

  console.log('\nRPCs — acesso');
  let r = await rpc('public.rpc_composicao()', 'anon', null);
  ok(r.erro && /Acesso não autorizado/.test(r.erro), 'anon recebe "Acesso não autorizado" na RPC');
  r = await rpc('public.rpc_composicao()', 'authenticated', 'intruso@exemplo.com');
  ok(!!r.erro, 'e-mail fora da lista recebe erro na RPC');
  r = await comoPapel('authenticated', USUARIO, 'select count(*) from resumo.sku_base');
  ok(!!r.erro, 'views do schema resumo não são acessíveis diretamente');
  r = await comoPapel('authenticated', USUARIO, 'select resumo.atualizar()');
  ok(!!r.erro, 'front não consegue disparar o refresh');

  console.log('\nRPCs — Composição');
  const totalAtivos = (await um('select count(*)::int n from public.fato_sku where ativo')).n;
  r = await rpc('public.rpc_composicao()');
  ok(!r.erro && r.j.kpis.skus === totalAtivos, `sem filtros: SKUs = ativos em fato_sku (${totalAtivos})`);
  const somaMarcas = r.j.por_dimensao.marca.reduce((s, x) => s + x.skus, 0);
  ok(somaMarcas === totalAtivos, 'soma de SKUs por marca = total');
  const sem = await rpc(`public.rpc_composicao(p_marca => array['MARCA INEXISTENTE'])`);
  ok(!sem.erro && sem.j.kpis.skus === 0 && Object.keys(sem.j.por_dimensao).length === 0,
    'combinação sem resultado devolve zeros, sem erro');
  const vazio = await rpc(`public.rpc_composicao(p_marca => array[]::text[])`);
  ok(!vazio.erro && vazio.j.kpis.skus === totalAtivos, 'array vazio = não filtrar');
  const est = await rpc(`public.rpc_composicao(p_marca => array['ESTÁCIO'], p_forma_entrega => array['EAD'])`);
  const esperado = (await um(`select count(*)::int n from public.fato_sku s join public.dim_unidade u using (cod_unidade)
    where s.ativo and u.marca = 'ESTÁCIO' and s.forma_entrega = 'EAD'`)).n;
  ok(!est.erro && est.j.kpis.skus === esperado, `filtro marca + forma bate com consulta direta (${esperado})`);

  console.log('\nRPCs — Filtros em cascata');
  r = await rpc(`public.rpc_filtros(p_marca => array['WYDEN'])`);
  ok(!r.erro && r.j.unidade.every((u) => u.marca === 'WYDEN'), 'com marca WYDEN, só unidades WYDEN aparecem');
  ok(!r.erro && r.j.marca.length === 2, 'o filtro de marca continua mostrando todas as marcas (ignora a si mesmo)');
  ok(!r.erro && !r.j.forma_entrega.includes('AO VIVO'), 'WYDEN não oferece AO VIVO no seed → opção some');

  console.log('\nRPCs — Dinâmica');
  r = await rpc('public.rpc_dinamica()');
  ok(!r.erro && r.j.serie.length === 13, 'série com 13 meses');
  const s = r.j?.serie ?? [];
  const invariante = s.slice(1).every((m) => m.saldo_mes === m.entradas - m.saidas);
  ok(invariante, 'ativos(m) − ativos(m−1) = entradas(m) − saídas(m) em todos os meses');
  ok(s.at(-1)?.saldo_ano !== null && s[0]?.saldo_ano === null, 'saldo vs ano anterior só onde há mês −12');
  ok(r.j?.kpis.lancamentos > 0 && r.j.lancamentos_por_classificacao.length > 0, 'há lançamentos por classificação');
  const ultimo = s.at(-1);
  ok(ultimo?.ativos === totalAtivos, 'ativos no último mês = SKUs ativos hoje');
  r = await rpc(`public.rpc_dinamica(p_mes_ini => '2026-12-01', p_mes_fim => '2026-01-01')`);
  ok(!!r.erro, 'período invertido gera erro legível');

  console.log('\nRPCs — Cobertura, Polos, Comparação, Sobreposição');
  r = await rpc('public.rpc_cobertura()');
  ok(!r.erro && r.j.por_unidade.length === 20 && r.j.por_unidade.every((u) => u.indice > 0 && u.indice <= 1),
    'índice de cobertura entre 0 e 1 para as 20 unidades');
  const u1 = r.j?.por_unidade[0];
  r = await rpc(`public.rpc_cobertura(p_unidade => array['${u1?.cod_unidade}'])`);
  ok(!r.erro && r.j.por_unidade.length === 1 && r.j.por_unidade[0].indice === u1.indice,
    'filtrar uma unidade não infla a cobertura dela para 100%');
  r = await rpc('public.rpc_polos()');
  ok(!r.erro && r.j.polos.length === 40 && r.j.por_tipologia.length > 0, 'polos: 40 polos e quebra por tipologia');
  r = await rpc('public.rpc_comparacao()');
  ok(!r.erro && r.j.vizinhas.some((v) => v.mesmo_municipio), 'vizinhança: unidades do mesmo município se enxergam');
  ok(!r.erro && r.j.lacunas_vizinhanca.length > 0, 'lacunas de vizinhança calculadas');
  r = await rpc('public.rpc_sobreposicao()');
  ok(!r.erro && r.j.entre_marcas_cursos.length > 0, 'cursos em mais de uma marca');
  const nomes = r.j?.nomes_semelhantes ?? [];
  ok(nomes.some((p) => p.curso_a.startsWith('AN') && p.curso_b.startsWith('AN') && p.curso_b.includes('DESENVOLVIMENTO')),
    'pg_trgm sugere "ANÁLISE/ANALISE E DESENVOLVIMENTO DE SISTEMAS" como par');
  console.log(`       ${nomes.length} pares sugeridos, ex.: ${nomes.slice(0, 3).map((p) => `${p.curso_a} ~ ${p.curso_b} (${p.similaridade})`).join('; ')}`);

  console.log('\nRPCs — Consulta');
  r = await rpc(`public.rpc_busca('enfermag')`);
  ok(!r.erro && r.j.cursos[0]?.nome === 'ENFERMAGEM', 'busca "enfermag" acha ENFERMAGEM primeiro');
  r = await rpc(`public.rpc_busca('100%_')`);
  ok(!r.erro, 'busca com curingas do LIKE não quebra');
  r = await rpc(`public.rpc_busca('a')`);
  ok(!r.erro && r.j.cursos.length === 0, 'busca com 1 caractere não consulta');
  r = await rpc('public.rpc_ficha_curso(100)');
  ok(!r.erro && r.j.curso.nome && Array.isArray(r.j.unidades), 'ficha do curso');
  r = await rpc('public.rpc_ficha_unidade(1000)');
  ok(!r.erro && r.j.unidade.nome && r.j.kpis.skus > 0, 'ficha da unidade');
  r = await rpc('public.rpc_ficha_curso(999999)');
  ok(r.erro && /não encontrado/.test(r.erro), 'curso inexistente → mensagem clara');

  console.log('\nRPCs — GTM');
  const totalSol = (await um('select count(*)::int n from public.solicitacao')).n;
  r = await rpc('public.rpc_gtm_radar()');
  ok(!r.erro && r.j.kpis.solicitacoes === totalSol, `radar sem filtros traz todas as ${totalSol} solicitações`);
  ok(!r.erro && r.j.meses.every((m) => m.itens.every((i) => i.curso && i.id_portflow)), 'cada item do radar tem nome do curso e ID');
  r = await rpc(`public.rpc_gtm_consulta(p_limite => 10, p_offset => 0)`);
  ok(!r.erro && r.j.total === totalSol && r.j.linhas.length === 10, 'consulta centralizada paginada (10 de N)');
  r = await rpc(`public.rpc_gtm_consulta(p_limite => 5000)`);
  ok(!r.erro && r.j.limite === 100, 'limite de página travado em 100');
  r = await rpc(`public.rpc_gtm_calendario(p_ciclo => array['27.1'])`);
  ok(!r.erro && r.j.marcos.length > 0 && r.j.marcos.every((m) => m.ciclo === '27.1'), 'calendário filtrado por ciclo');
  r = await rpc('public.rpc_gtm_tipo_demanda()');
  ok(!r.erro && r.j.por_tipo.length === 2, 'tipo de demanda: os dois tipos');
  r = await rpc(`public.rpc_gtm_fdi(p_marca => array['WYDEN'])`);
  ok(!r.erro && r.j.cursos.length > 0 && r.j.cursos.every((c) => c.marca === 'WYDEN'), 'FDI filtrado por marca');
  r = await rpc('public.rpc_gtm_mapeamento()');
  ok(!r.erro && r.j.por_tema.length > 0, 'mapeamento de solicitações');
  r = await rpc(`public.rpc_gtm_filtros(p_tipo_demanda => array['CURSO NOVO NA MARCA'])`);
  ok(!r.erro && r.j.tipo_demanda.length === 2, 'filtros GTM em cascata');

  console.log('\nRPCs — Exportação');
  let ex = await comoPapel('authenticated', USUARIO, 'select count(*)::int n from public.rpc_exportar_skus()');
  ok(!ex.erro && ex.linhas[0].n === totalAtivos, `exportar SKUs sem filtro = ${totalAtivos} ativos`);
  ex = await comoPapel('authenticated', USUARIO, 'select count(*)::int n from public.rpc_exportar_skus(p_somente_ativos => false)');
  ok(!ex.erro && ex.linhas[0].n > totalAtivos, 'exportar SKUs incluindo inativos traz mais linhas');
  ex = await comoPapel('authenticated', USUARIO, `select count(*)::int n from public.rpc_exportar_skus(p_marca => array['WYDEN']) where marca <> 'WYDEN'`);
  ok(!ex.erro && ex.linhas[0].n === 0, 'exportação respeita o filtro de marca');
  ex = await comoPapel('anon', null, 'select count(*)::int n from public.rpc_exportar_skus()');
  ok(!!ex.erro, 'anon não exporta');
  ex = await comoPapel('authenticated', USUARIO, 'select count(*)::int n from public.rpc_exportar_solicitacoes()');
  ok(!ex.erro && ex.linhas[0].n === totalSol, 'exportar solicitações sem filtro traz todas');

  console.log('\nRPCs — Plano de execução');
  const plano = (await db.query(`explain select cod_sku from resumo.sku_filtrado(
    array['ESTÁCIO'], null, null, array['1000'], null, null, null, null)`)).rows.map((x) => x['QUERY PLAN']).join('\n');
  ok(/Index|Bitmap/.test(plano), 'filtro por unidade usa índice da view (função inlinada)');
}

