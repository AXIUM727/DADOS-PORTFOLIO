import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const colunasGrupo = (chave, nome) => [
  { rotulo: nome, classe: 'forte', html: (l) => R.esc(R.titulo(l[chave])) },
  { rotulo: 'Polos', chave: 'polos', tipo: 'num' },
  { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
  { rotulo: 'SKUs', chave: 'skus', tipo: 'num' },
  { rotulo: 'Cursos por polo', tipo: 'num', html: (l) => R.dec(l.media_cursos_por_polo) },
  { rotulo: 'Cobertura média', html: (l) => R.barra(l.cobertura_media, 1, R.pct(l.cobertura_media)) },
];

export default {
  id: 'polos',
  modulo: 'portfolio',
  titulo: 'Polos e tipo de operação',
  descricao: 'Oferta nos polos por tipologia e tipo de operação: volume, cobertura, cursos ausentes e distribuição geográfica.',

  montar() {
    return `
      <div id="p-kpis">${R.kpisCarregando(4)}</div>
      <div id="p-vazio"></div>
      <div class="grade" id="p-grade">
        ${R.bloco({ id: 'p-tip-g', titulo: 'SKUs por tipologia', conteudo: R.areaGrafico('g-p-tip') })}
        ${R.bloco({ id: 'p-op-g', titulo: 'SKUs por tipo de operação', conteudo: R.areaGrafico('g-p-op') })}
        ${R.bloco({ id: 'p-tip', titulo: 'Tipologia', largura: 'inteiro',
          nota: 'Cobertura do polo = cursos do polo ÷ cursos que a marca oferece em algum polo no recorte.' })}
        ${R.bloco({ id: 'p-op', titulo: 'Tipo de operação', largura: 'inteiro' })}
        ${R.bloco({ id: 'p-aus', titulo: 'Cursos ausentes por tipologia', largura: 'inteiro',
          nota: 'Cursos que a marca oferece em polos, mas em nenhum polo desta tipologia.' })}
        ${R.bloco({ id: 'p-reg-g', titulo: 'Por região', largura: 'terco', conteudo: R.areaGrafico('g-p-reg') })}
        ${R.bloco({ id: 'p-mun', titulo: 'Por município', largura: 'dois-tercos' })}
        ${R.bloco({ id: 'p-polos', titulo: 'Todos os polos', largura: 'inteiro' })}
      </div>`;
  },

  carregar: (params) => rpc('rpc_polos', params),

  atualizar(d) {
    const polos = d.polos;
    const skus = polos.reduce((s, p) => s + p.skus, 0);
    R.preencher('p-kpis', R.kpis([
      { rotulo: 'Polos com oferta', valor: polos.length },
      { rotulo: 'SKUs em polos', valor: skus },
      { rotulo: 'Cursos por polo', valor: polos.length ? polos.reduce((s, p) => s + p.cursos, 0) / polos.length : null, formato: 'dec', nota: 'média' },
      { rotulo: 'Tipologias', valor: d.por_tipologia.length },
    ]));
    const semDados = !polos.length;
    document.getElementById('p-grade').hidden = semDados;
    R.preencher('p-vazio', semDados ? R.vazio('Nenhum SKU em polo neste recorte.', ' Formas presenciais não usam polo; tente incluir EAD ou semipresencial.') : '');
    if (semDados) return;

    const barras = (id, itens, chave) => R.grafico(id, {
      rotulos: itens.map((x) => R.titulo(x[chave])),
      series: [{ rotulo: 'SKUs', dados: itens.map((x) => x.skus) }, { rotulo: 'Cursos', dados: itens.map((x) => x.cursos) }],
      descricao: itens.map((x) => `${R.titulo(x[chave])}: ${R.num(x.skus)} SKUs em ${R.num(x.polos)} polos`).join('; '),
    });
    barras('g-p-tip', d.por_tipologia, 'tipologia');
    barras('g-p-op', d.por_tipo_operacao, 'tipo_operacao');
    R.grafico('g-p-reg', {
      tipo: 'bar',
      rotulos: d.por_regiao.map((x) => R.titulo(x.regiao)),
      series: [{ rotulo: 'SKUs', dados: d.por_regiao.map((x) => x.skus) }],
      opcoes: { indexAxis: 'y', scales: { x: { grid: { display: true } }, y: { grid: { display: false } } } },
      descricao: d.por_regiao.map((x) => `${R.titulo(x.regiao)}: ${R.num(x.skus)} SKUs`).join('; '),
    });

    R.tabela('p-tip', { legenda: 'Polos por tipologia', linhas: d.por_tipologia, colunas: colunasGrupo('tipologia', 'Tipologia') });
    R.tabela('p-op', { legenda: 'Polos por tipo de operação', linhas: d.por_tipo_operacao, colunas: colunasGrupo('tipo_operacao', 'Tipo de operação') });
    R.tabela('p-aus', {
      legenda: 'Cursos ausentes por tipologia',
      linhas: d.ausentes_por_tipologia,
      porPagina: 10,
      vazio: 'Toda tipologia oferece todos os cursos de polo da marca.',
      colunas: [
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Tipologia', classe: 'forte', html: (l) => R.esc(R.titulo(l.tipologia)) },
        { rotulo: 'Ausentes', chave: 'qtd', tipo: 'num' },
        {
          rotulo: 'Cursos',
          html: (l) => `<details><summary>${R.esc(l.cursos.slice(0, 3).map((c) => R.titulo(c.curso)).join(', '))}${l.cursos.length > 3 ? ` e mais ${l.cursos.length - 3}` : ''}</summary>
            <p>${R.esc(l.cursos.map((c) => R.titulo(c.curso)).join(' · '))}</p></details>`,
        },
      ],
    });
    const maxMun = Math.max(1, ...d.por_municipio.map((m) => m.skus));
    R.tabela('p-mun', {
      legenda: 'Polos por município',
      linhas: d.por_municipio,
      porPagina: 12,
      colunas: [
        { rotulo: 'Município', classe: 'forte', html: (l) => `${R.esc(R.titulo(l.municipio))} <span class="rotulo">${R.esc(l.uf)}</span>` },
        { rotulo: 'Polos', chave: 'polos', tipo: 'num' },
        { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
        { rotulo: 'SKUs', html: (l) => R.barra(l.skus, maxMun, R.num(l.skus)) },
      ],
    });
    R.tabela('p-polos', {
      legenda: 'Todos os polos com oferta no recorte',
      linhas: polos,
      porPagina: 20,
      colunas: [
        { rotulo: 'Código', chave: 'cod_polo', tipo: 'mono' },
        { rotulo: 'Polo', classe: 'forte', html: (l) => R.esc(R.titulo(l.polo)) },
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Tipologia', html: (l) => R.etiquetas([l.tipologia]) },
        { rotulo: 'Operação', html: (l) => R.etiquetas([l.tipo_operacao]) },
        { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
        { rotulo: 'SKUs', chave: 'skus', tipo: 'num' },
      ],
    });
  },
};
