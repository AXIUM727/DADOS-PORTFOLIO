import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const FILTROS_PORTFOLIO = ['marca', 'forma_entrega', 'regiao', 'unidade', 'tipologia', 'tipo_operacao', 'area', 'grau'];
const DIMENSOES = [
  ['marca', 'Marca'], ['forma_entrega', 'Forma de entrega'], ['regiao', 'Região'], ['area', 'Área do conhecimento'],
];

const notaSaldo = (v, texto) => (v == null ? { nota: 'sem base de comparação' }
  : { nota: `${R.sinal(v)} ${texto}`, notaClasse: v < 0 ? 'negativo' : v > 0 ? 'positivo' : '' });

// Cor por sinal: crescimento em branco, queda em azul.
const corSinal = (v) => (v < 0 ? R.CORES.destaque : R.CORES.tinta);

export default {
  id: 'dinamica',
  modulo: 'portfolio',
  titulo: 'Dinâmica',
  descricao: 'Como o portfólio muda mês a mês: lançamentos, entradas, saídas e saldo, a partir do histórico mensal de SKUs.',
  filtros: [...FILTROS_PORTFOLIO, 'mes_ini', 'mes_fim'],

  montar() {
    return `
      <div id="d-kpis">${R.kpisCarregando(6)}</div>
      <div class="grade">
        ${R.secao('Evolução no tempo')}
        ${R.bloco({ id: 'd-ativos', titulo: 'SKUs ativos por mês', largura: 'inteiro', conteudo: R.areaGrafico('g-d-ativos') })}
        ${R.bloco({ id: 'd-mov', titulo: 'Entradas e saídas', largura: 'dois-tercos',
          nota: 'Entrada: SKU ativo no mês que não estava ativo no mês anterior. Saída: o contrário.',
          conteudo: R.areaGrafico('g-d-mov') })}
        ${R.bloco({ id: 'd-lanc', titulo: 'Lançamentos por classificação', largura: 'terco',
          nota: 'SKUs com início no período. A classificação vem pronta da base.',
          conteudo: R.areaGrafico('g-d-lanc') })}
        ${R.secao('Ritmo de mudança')}
        ${R.bloco({ id: 'd-saldo-mes', titulo: 'Saldo de cada mês', largura: 'dois-tercos',
          nota: 'Entradas menos saídas. Em azul, os meses em que o portfólio encolheu.',
          conteudo: R.areaGrafico('g-d-saldo-mes') })}
        ${R.bloco({ id: 'd-renov', titulo: 'Taxa de renovação mensal', largura: 'terco',
          nota: 'Entradas do mês ÷ SKUs ativos no mês anterior.',
          conteudo: R.areaGrafico('g-d-renov') })}
        ${R.bloco({ id: 'd-acum', titulo: 'Entradas e saídas acumuladas', largura: 'inteiro',
          nota: 'A distância entre as duas linhas é o crescimento líquido acumulado no período.',
          conteudo: R.areaGrafico('g-d-acum') })}
        ${DIMENSOES.map(([id, nome]) => R.bloco({
          id: `d-saldo-${id}`,
          titulo: `Saldo por ${nome.toLowerCase()}`,
          nota: id === 'marca' ? 'Ativos no fim menos ativos no início do período.' : '',
          conteudo: R.areaGrafico(`g-d-saldo-${id}`, id === 'area' ? 'alto' : ''),
        })).join('')}
        ${R.secao('Detalhamento')}
        ${R.bloco({ id: 'd-serie', titulo: 'Mês a mês', largura: 'inteiro' })}
      </div>`;
  },

  carregar: (params) => rpc('rpc_dinamica', params),

  atualizar(d) {
    const k = d.kpis;
    const p = d.periodo;
    R.preencher('d-kpis', R.kpis([
      { rotulo: `Ativos em ${R.mesCurto(p.mes_fim)}`, valor: k.ativos_fim, ...notaSaldo(k.saldo_periodo, `desde ${R.mesCurto(p.mes_ini)}`) },
      { rotulo: 'Saldo vs. ano anterior', valor: k.saldo_ano, formato: 'sinal',
        nota: k.saldo_ano == null ? 'precisa de 13 meses de histórico' : `${R.mesCurto(p.mes_fim)} contra 12 meses antes` },
      { rotulo: 'Entradas', valor: k.entradas, nota: `depois de ${R.mesCurto(p.mes_ini)}` },
      { rotulo: 'Saídas', valor: k.saidas, nota: `depois de ${R.mesCurto(p.mes_ini)}` },
      { rotulo: 'Lançamentos', valor: k.lancamentos, nota: `${R.pct(k.peso_lancamentos)} dos ativos no fim` },
      { rotulo: 'Taxa de renovação', valor: k.taxa_renovacao, formato: 'pct', nota: 'entradas ÷ ativos no início' },
    ]));

    const serie = d.serie;
    const rotulos = serie.map((m) => R.mesCurto(m.mes));
    // O primeiro mês da base não tem mês anterior: entradas/saídas dele não contam.
    const comBase = serie.map((m) => m.saldo_mes != null);

    R.grafico('g-d-ativos', {
      tipo: 'line',
      rotulos,
      series: [{ rotulo: 'SKUs ativos', dados: serie.map((m) => m.ativos), extra: { pointRadius: 3 } }],
      opcoes: { scales: { y: { beginAtZero: false, grace: '8%' } } },
      descricao: `SKUs ativos de ${rotulos[0]} a ${rotulos.at(-1)}: de ${R.num(serie[0]?.ativos)} para ${R.num(serie.at(-1)?.ativos)}`,
    });
    R.grafico('g-d-mov', {
      rotulos,
      series: [
        { rotulo: 'Entradas', dados: serie.map((m) => m.entradas), cor: R.CORES.tinta },
        { rotulo: 'Saídas', dados: serie.map((m) => -m.saidas), cor: R.CORES.destaque },
      ],
      opcoes: {
        scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } },
        plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${R.num(Math.abs(c.parsed.y))}` } } },
      },
      descricao: `Entradas e saídas por mês; total de ${R.num(k.entradas)} entradas e ${R.num(k.saidas)} saídas`,
    });
    const lanc = d.lancamentos_por_classificacao;
    R.grafico('g-d-lanc', {
      tipo: 'doughnut',
      rotulos: lanc.map((l) => R.titulo(l.classificacao)),
      series: [{ rotulo: 'SKUs', dados: lanc.map((l) => l.skus), cor: [R.CORES.destaque, R.CORES.tinta, R.CORES.cinza, R.CORES.cinzaClaro].slice(0, lanc.length) }],
      opcoes: { cutout: '62%', plugins: { legend: { display: true, position: 'bottom' } } },
      descricao: lanc.map((l) => `${R.titulo(l.classificacao)}: ${R.num(l.skus)}`).join('; ') || 'Sem lançamentos no período',
    });

    // Saldo de cada mês (barras para cima e para baixo)
    const saldos = serie.map((m) => m.saldo_mes ?? 0);
    R.grafico('g-d-saldo-mes', {
      rotulos,
      series: [{ rotulo: 'Saldo', dados: saldos, cor: saldos.map(corSinal) }],
      opcoes: {
        plugins: { tooltip: { callbacks: { label: (c) => ` Saldo: ${R.sinal(c.parsed.y)}` } } },
        scales: { y: { beginAtZero: true, ticks: { callback: (v) => R.sinal(v) } } },
      },
      descricao: `Saldo mensal entre ${R.sinal(Math.min(...saldos))} e ${R.sinal(Math.max(...saldos))}`,
    });

    // Taxa de renovação mês a mês (entradas ÷ ativos do mês anterior)
    const renov = serie.map((m, i) => (i > 0 && comBase[i] && serie[i - 1].ativos ? (m.entradas / serie[i - 1].ativos) * 100 : null));
    R.grafico('g-d-renov', {
      tipo: 'line',
      rotulos,
      series: [{ rotulo: 'Renovação', dados: renov, extra: { pointRadius: 2, spanGaps: true, tension: 0.15 } }],
      opcoes: {
        plugins: { tooltip: { callbacks: { label: (c) => ` ${R.dec(c.parsed.y, 2)}% de renovação` } } },
        scales: { y: { beginAtZero: true, ticks: { callback: (v) => `${R.dec(v)}%` } } },
      },
      descricao: 'Taxa de renovação mensal',
    });

    // Acumulados: duas linhas que se afastam
    let ent = 0;
    let sai = 0;
    const acEnt = serie.map((m, i) => (comBase[i] ? (ent += m.entradas) : 0));
    const acSai = serie.map((m, i) => (comBase[i] ? (sai += m.saidas) : 0));
    R.grafico('g-d-acum', {
      tipo: 'line',
      rotulos,
      series: [
        { rotulo: 'Entradas acumuladas', dados: acEnt },
        { rotulo: 'Saídas acumuladas', dados: acSai, cor: R.CORES.tinta, extra: { borderDash: [6, 5], fill: false, backgroundColor: 'transparent' } },
      ],
      descricao: `Entradas acumuladas: ${R.num(ent)}; saídas acumuladas: ${R.num(sai)}`,
    });

    // Saldo por dimensão: barras horizontais divergentes
    for (const [id, nome] of DIMENSOES) {
      const itens = [...(d.saldo_por_dimensao?.[id] || [])].sort((a, b) => b.saldo - a.saldo);
      R.grafico(`g-d-saldo-${id}`, {
        rotulos: itens.map((x) => R.titulo(x.valor)),
        series: [{ rotulo: 'Saldo', dados: itens.map((x) => x.saldo), cor: itens.map((x) => corSinal(x.saldo)) }],
        opcoes: {
          indexAxis: 'y',
          scales: {
            x: { grid: { display: true }, ticks: { callback: (v) => R.sinal(v) } },
            y: { grid: { display: false }, ticks: { autoSkip: false } },
          },
          plugins: { tooltip: { callbacks: { label: (c) => ` Saldo: ${R.sinal(c.parsed.x)}` } } },
        },
        descricao: `Saldo por ${nome.toLowerCase()}: ${itens.map((x) => `${R.titulo(x.valor)} ${R.sinal(x.saldo)}`).join('; ')}`,
      });
    }

    R.tabela('d-serie', {
      legenda: 'Série mensal de SKUs',
      linhas: [...serie].reverse(),
      porPagina: 13,
      colunas: [
        { rotulo: 'Mês', html: (l) => R.esc(R.mesCurto(l.mes)), classe: 'forte' },
        { rotulo: 'Ativos', chave: 'ativos', tipo: 'num' },
        { rotulo: 'Entradas', chave: 'entradas', tipo: 'num' },
        { rotulo: 'Saídas', chave: 'saidas', tipo: 'num' },
        { rotulo: 'Saldo no mês', tipo: 'num', html: (l) => `<span${l.saldo_mes < 0 ? ' class="negativo"' : ''}>${R.sinal(l.saldo_mes)}</span>` },
        { rotulo: 'Saldo vs. ano anterior', tipo: 'num', html: (l) => R.sinal(l.saldo_ano) },
      ],
    });
  },
};
