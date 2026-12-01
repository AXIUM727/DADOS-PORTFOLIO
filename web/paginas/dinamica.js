import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const FILTROS_PORTFOLIO = ['marca', 'forma_entrega', 'regiao', 'unidade', 'tipologia', 'tipo_operacao', 'area', 'grau'];
const DIMENSOES = [
  ['marca', 'Marca'], ['forma_entrega', 'Forma de entrega'], ['regiao', 'Região'], ['area', 'Área do conhecimento'],
];

const notaSaldo = (v, texto) => (v == null ? { nota: 'sem base de comparação' }
  : { nota: `${R.sinal(v)} ${texto}`, notaClasse: v < 0 ? 'negativo' : v > 0 ? 'positivo' : '' });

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
        ${R.bloco({ id: 'd-ativos', titulo: 'SKUs ativos por mês', largura: 'inteiro', conteudo: R.areaGrafico('g-d-ativos') })}
        ${R.bloco({ id: 'd-mov', titulo: 'Entradas e saídas', largura: 'dois-tercos',
          nota: 'Entrada: SKU ativo no mês que não estava ativo no mês anterior. Saída: o contrário.',
          conteudo: R.areaGrafico('g-d-mov') })}
        ${R.bloco({ id: 'd-lanc', titulo: 'Lançamentos por classificação', largura: 'terco',
          nota: 'SKUs com início no período. A classificação vem pronta da base.',
          conteudo: R.areaGrafico('g-d-lanc') })}
        ${DIMENSOES.map(([id, nome]) => R.bloco({ id: `d-saldo-${id}`, titulo: `Saldo por ${nome.toLowerCase()}`,
          nota: id === 'marca' ? 'Ativos no fim menos ativos no início do período.' : '' })).join('')}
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
    R.grafico('g-d-ativos', {
      tipo: 'line',
      rotulos,
      series: [{ rotulo: 'SKUs ativos', dados: serie.map((m) => m.ativos), extra: { fill: false, tension: 0.25, pointRadius: 3 } }],
      opcoes: { scales: { y: { beginAtZero: false } } },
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
      series: [{ rotulo: 'SKUs', dados: lanc.map((l) => l.skus), cor: R.SERIE.slice(0, lanc.length), extra: { borderColor: '#fff', borderWidth: 2 } }],
      opcoes: { cutout: '62%', plugins: { legend: { display: true, position: 'bottom' } } },
      descricao: lanc.map((l) => `${R.titulo(l.classificacao)}: ${R.num(l.skus)}`).join('; ') || 'Sem lançamentos no período',
    });

    for (const [id] of DIMENSOES) {
      const itens = d.saldo_por_dimensao?.[id] || [];
      const max = Math.max(1, ...itens.map((x) => Math.abs(x.saldo)));
      R.tabela(`d-saldo-${id}`, {
        legenda: `Saldo por ${id}`,
        linhas: itens,
        porPagina: 12,
        vazio: 'Sem SKUs no recorte.',
        colunas: [
          { rotulo: 'Valor', html: (l) => R.esc(R.titulo(l.valor)) },
          { rotulo: 'Saldo', html: (l) => R.barra(Math.abs(l.saldo), max, `<span${l.saldo < 0 ? ' class="negativo"' : ''}>${R.sinal(l.saldo)}</span>`) },
        ],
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
        { rotulo: 'Saldo no mês', tipo: 'num', html: (l) => R.sinal(l.saldo_mes) },
        { rotulo: 'Saldo vs. ano anterior', tipo: 'num', html: (l) => R.sinal(l.saldo_ano) },
      ],
    });
  },
};
