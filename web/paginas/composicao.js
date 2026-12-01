import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

export default {
  id: 'composicao',
  modulo: 'portfolio',
  titulo: 'Composição',
  descricao: 'Quantos cursos e SKUs existem hoje e como se distribuem por marca, forma de entrega, área do conhecimento e grau.',

  montar() {
    return `
      <div id="c-kpis">${R.kpisCarregando(5)}</div>
      <div id="c-vazio"></div>
      <div class="grade" id="c-grade">
        ${R.bloco({ id: 'c-marca', titulo: 'Por marca', conteudo: R.areaGrafico('g-c-marca') })}
        ${R.bloco({ id: 'c-forma', titulo: 'Por forma de entrega', conteudo: R.areaGrafico('g-c-forma') })}
        ${R.bloco({ id: 'c-area', titulo: 'Por área do conhecimento', largura: 'dois-tercos', conteudo: R.areaGrafico('g-c-area', 'alto') })}
        ${R.bloco({ id: 'c-grau', titulo: 'Por grau', largura: 'terco', conteudo: R.areaGrafico('g-c-grau', 'alto') })}
        ${R.bloco({ id: 'c-tabela', titulo: 'Largura × profundidade por área', largura: 'inteiro',
          nota: 'Largura é o número de cursos distintos; profundidade é a média de SKUs por curso (quantas unidades e formas de entrega cada curso alcança).' })}
      </div>`;
  },

  carregar: (params) => rpc('rpc_composicao', params),

  atualizar(d) {
    const k = d.kpis;
    R.preencher('c-kpis', R.kpis([
      { rotulo: 'Cursos', valor: k.cursos, nota: 'largura do portfólio' },
      { rotulo: 'SKUs ativos', valor: k.skus, nota: 'curso × unidade × forma' },
      { rotulo: 'SKUs por curso', valor: k.media_skus_por_curso, formato: 'dec2', nota: 'profundidade média' },
      { rotulo: 'Unidades', valor: k.unidades },
      { rotulo: 'Polos', valor: k.polos },
    ]));
    const semDados = !k.skus;
    document.getElementById('c-grade').hidden = semDados;
    R.preencher('c-vazio', semDados ? R.vazio('Nenhum SKU ativo neste recorte.', ' Tire algum filtro para ver resultados.') : '');
    if (semDados) return;

    const dim = d.por_dimensao;
    const barrasDuplas = (canvas, itens, horizontal = false) => R.grafico(canvas, {
      rotulos: itens.map((x) => R.titulo(x.valor)),
      series: [
        { rotulo: 'SKUs', dados: itens.map((x) => x.skus) },
        { rotulo: 'Cursos', dados: itens.map((x) => x.cursos) },
      ],
      opcoes: horizontal ? {
        indexAxis: 'y',
        scales: {
          x: { grid: { display: true }, border: { display: false }, ticks: { callback: (v) => R.num(v) } },
          y: { grid: { display: false }, border: { color: R.CORES.tinta } },
        },
      } : {},
      descricao: itens.map((x) => `${R.titulo(x.valor)}: ${R.num(x.skus)} SKUs, ${R.num(x.cursos)} cursos`).join('; '),
    });
    barrasDuplas('g-c-marca', dim.marca || []);
    barrasDuplas('g-c-forma', dim.forma_entrega || []);
    barrasDuplas('g-c-area', dim.area || [], true);
    barrasDuplas('g-c-grau', dim.grau || []);

    const areas = dim.area || [];
    const maxSpc = Math.max(...areas.map((a) => a.skus_por_curso || 0));
    R.tabela('c-tabela', {
      legenda: 'Cursos, SKUs e SKUs por curso por área do conhecimento',
      linhas: areas,
      colunas: [
        { rotulo: 'Área do conhecimento', classe: 'forte', html: (l) => R.esc(R.titulo(l.valor)) },
        { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
        { rotulo: 'SKUs', chave: 'skus', tipo: 'num' },
        { rotulo: 'Participação nos SKUs', html: (l) => R.barra(l.skus, k.skus, R.pct(l.skus / k.skus)) },
        { rotulo: 'SKUs por curso', html: (l) => R.barra(l.skus_por_curso, maxSpc, R.dec(l.skus_por_curso, 2)) },
      ],
    });
  },
};
