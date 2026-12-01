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

// Uma cor por tipologia (a primeira em azul), estável entre atualizações.
const CORES_TIPOLOGIA = [R.CORES.destaque, R.CORES.tinta, R.CORES.azulClaro, R.CORES.cinza, R.CORES.cinzaClaro];
const horizontal = {
  indexAxis: 'y',
  scales: { x: { grid: { display: true } }, y: { grid: { display: false }, ticks: { autoSkip: false } } },
};

export default {
  id: 'polos',
  modulo: 'portfolio',
  titulo: 'Polos e tipo de operação',
  descricao: 'Oferta nos polos por tipologia e tipo de operação: volume, cobertura, cursos ausentes e distribuição geográfica.',

  montar() {
    return `
      <div id="p-kpis">${R.kpisCarregando(5)}</div>
      <div id="p-vazio"></div>
      <div class="grade" id="p-grade">
        ${R.secao('Visão geral')}
        ${R.bloco({ id: 'p-tip-g', titulo: 'Por tipologia', largura: 'terco', conteudo: R.areaGrafico('g-p-tip') })}
        ${R.bloco({ id: 'p-op-g', titulo: 'SKUs por tipo de operação', largura: 'terco', conteudo: R.areaGrafico('g-p-op') })}
        ${R.bloco({ id: 'p-cob-g', titulo: 'Cobertura média', largura: 'terco',
          nota: 'Quanto do portfólio de polos da marca cada polo oferece, em média.', conteudo: R.areaGrafico('g-p-cob') })}
        ${R.secao('Polo a polo')}
        ${R.bloco({ id: 'p-disp', titulo: 'Mapa dos polos', largura: 'dois-tercos',
          nota: 'Cada ponto é um polo: mais à direita, mais cursos; mais acima, mais SKUs. A cor é a tipologia.',
          conteudo: R.areaGrafico('g-p-disp', 'alto') })}
        ${R.bloco({ id: 'p-top', titulo: 'Polos com mais SKUs', largura: 'terco', conteudo: R.areaGrafico('g-p-top', 'alto') })}
        ${R.bloco({ id: 'p-reg-g', titulo: 'Por região', largura: 'terco', conteudo: R.areaGrafico('g-p-reg') })}
        ${R.bloco({ id: 'p-aus-g', titulo: 'Cursos ausentes por tipologia', largura: 'terco',
          nota: 'Cursos que a marca oferece em polos, mas em nenhum polo da tipologia.', conteudo: R.areaGrafico('g-p-aus') })}
        ${R.bloco({ id: 'p-media-g', titulo: 'Cursos por polo', largura: 'terco',
          nota: 'Média de cursos por polo em cada tipo de operação.', conteudo: R.areaGrafico('g-p-media') })}
        ${R.secao('Detalhamento')}
        ${R.bloco({ id: 'p-tip', titulo: 'Tipologia', largura: 'inteiro' })}
        ${R.bloco({ id: 'p-op', titulo: 'Tipo de operação', largura: 'inteiro' })}
        ${R.bloco({ id: 'p-aus', titulo: 'Quais cursos faltam em cada tipologia', largura: 'inteiro' })}
        ${R.bloco({ id: 'p-mun', titulo: 'Por município', largura: 'inteiro' })}
        ${R.bloco({ id: 'p-polos', titulo: 'Todos os polos', largura: 'inteiro' })}
      </div>`;
  },

  carregar: (params) => rpc('rpc_polos', params),

  atualizar(d) {
    const polos = d.polos;
    const skus = polos.reduce((s, p) => s + p.skus, 0);
    const proprios = polos.filter((p) => p.tipo_operacao === 'PRÓPRIO').length;
    R.preencher('p-kpis', R.kpis([
      { rotulo: 'Polos com oferta', valor: polos.length },
      { rotulo: 'SKUs em polos', valor: skus },
      { rotulo: 'Cursos por polo', valor: polos.length ? polos.reduce((s, p) => s + p.cursos, 0) / polos.length : null, formato: 'dec', nota: 'média' },
      { rotulo: 'Operação própria', valor: polos.length ? proprios / polos.length : null, formato: 'pct', nota: `${R.num(proprios)} polos` },
      { rotulo: 'Tipologias', valor: d.por_tipologia.length },
    ]));
    const semDados = !polos.length;
    document.getElementById('p-grade').hidden = semDados;
    R.preencher('p-vazio', semDados ? R.vazio('Nenhum SKU em polo neste recorte.', ' Formas presenciais não usam polo; tente incluir EAD ou semipresencial.') : '');
    if (semDados) return;

    const tipologias = d.por_tipologia.map((t) => t.tipologia).sort();
    const corTip = (t) => CORES_TIPOLOGIA[tipologias.indexOf(t) % CORES_TIPOLOGIA.length];

    R.grafico('g-p-tip', {
      rotulos: d.por_tipologia.map((x) => R.titulo(x.tipologia)),
      series: [{ rotulo: 'SKUs', dados: d.por_tipologia.map((x) => x.skus) }, { rotulo: 'Cursos', dados: d.por_tipologia.map((x) => x.cursos) }],
      descricao: d.por_tipologia.map((x) => `${R.titulo(x.tipologia)}: ${R.num(x.skus)} SKUs em ${R.num(x.polos)} polos`).join('; '),
    });
    R.grafico('g-p-op', {
      tipo: 'doughnut',
      rotulos: d.por_tipo_operacao.map((x) => R.titulo(x.tipo_operacao)),
      series: [{ rotulo: 'SKUs', dados: d.por_tipo_operacao.map((x) => x.skus), cor: [R.CORES.destaque, R.CORES.tinta, R.CORES.cinza] }],
      opcoes: { cutout: '66%', plugins: { legend: { display: true, position: 'bottom' } } },
      descricao: d.por_tipo_operacao.map((x) => `${R.titulo(x.tipo_operacao)}: ${R.pct(x.skus / skus)} dos SKUs`).join('; '),
    });
    const grupos = [
      ...d.por_tipologia.map((t) => ({ nome: R.titulo(t.tipologia), v: t.cobertura_media, tipo: 'tip' })),
      ...d.por_tipo_operacao.map((t) => ({ nome: R.titulo(t.tipo_operacao), v: t.cobertura_media, tipo: 'op' })),
    ];
    R.grafico('g-p-cob', {
      rotulos: grupos.map((g) => g.nome),
      series: [{ rotulo: 'Cobertura', dados: grupos.map((g) => g.v * 100), cor: grupos.map((g) => (g.tipo === 'tip' ? R.CORES.tinta : R.CORES.destaque)) }],
      opcoes: {
        ...horizontal,
        scales: { ...horizontal.scales, x: { max: 100, grid: { display: true }, ticks: { callback: (v) => `${v}%` } } },
        plugins: { tooltip: { callbacks: { label: (c) => ` ${R.dec(c.parsed.x)}% de cobertura média` } } },
      },
      descricao: grupos.map((g) => `${g.nome}: ${R.pct(g.v)}`).join('; '),
    });

    // Dispersão: um conjunto de pontos por tipologia
    R.grafico('g-p-disp', {
      tipo: 'scatter',
      series: tipologias.map((t) => ({
        rotulo: R.titulo(t),
        dados: polos.filter((p) => p.tipologia === t).map((p) => ({ x: p.cursos, y: p.skus, nome: p.polo, marca: p.marca, op: p.tipo_operacao })),
        cor: corTip(t),
      })),
      opcoes: {
        plugins: {
          legend: { display: true },
          tooltip: {
            callbacks: {
              title: (itens) => R.titulo(itens[0].raw.nome),
              label: (c) => ` ${R.num(c.raw.x)} cursos · ${R.num(c.raw.y)} SKUs`,
              afterLabel: (c) => ` ${R.titulo(c.raw.marca)} · ${R.titulo(c.raw.op)}`,
            },
          },
        },
        scales: {
          x: { title: { display: true, text: 'cursos no polo', color: R.CORES.texto } },
          y: { title: { display: true, text: 'SKUs no polo', color: R.CORES.texto } },
        },
      },
      descricao: `${R.num(polos.length)} polos entre ${R.num(Math.min(...polos.map((p) => p.cursos)))} e ${R.num(Math.max(...polos.map((p) => p.cursos)))} cursos`,
    });

    const top = polos.slice(0, 12);
    R.grafico('g-p-top', {
      rotulos: top.map((p) => R.titulo(p.polo).replace(/^Polo (Wyden )?/, '')),
      series: [{ rotulo: 'SKUs', dados: top.map((p) => p.skus), cor: top.map((p) => corTip(p.tipologia)) }],
      opcoes: horizontal,
      descricao: top.slice(0, 5).map((p) => `${R.titulo(p.polo)}: ${R.num(p.skus)}`).join('; '),
    });
    R.grafico('g-p-reg', {
      rotulos: d.por_regiao.map((x) => R.titulo(x.regiao)),
      series: [{ rotulo: 'SKUs', dados: d.por_regiao.map((x) => x.skus) }, { rotulo: 'Polos', dados: d.por_regiao.map((x) => x.polos) }],
      opcoes: horizontal,
      descricao: d.por_regiao.map((x) => `${R.titulo(x.regiao)}: ${R.num(x.skus)} SKUs`).join('; '),
    });
    const aus = d.ausentes_por_tipologia;
    R.grafico('g-p-aus', {
      rotulos: aus.map((a) => `${R.titulo(a.tipologia)} · ${R.titulo(a.marca)}`),
      series: [{ rotulo: 'Cursos ausentes', dados: aus.map((a) => a.qtd), cor: aus.map((a) => corTip(a.tipologia)) }],
      opcoes: horizontal,
      descricao: aus.map((a) => `${R.titulo(a.tipologia)} ${R.titulo(a.marca)}: ${a.qtd}`).join('; ') || 'Sem ausências',
    });
    R.grafico('g-p-media', {
      rotulos: d.por_tipo_operacao.map((x) => R.titulo(x.tipo_operacao)),
      series: [{ rotulo: 'Cursos por polo', dados: d.por_tipo_operacao.map((x) => x.media_cursos_por_polo), cor: [R.CORES.destaque, R.CORES.tinta] }],
      opcoes: { plugins: { tooltip: { callbacks: { label: (c) => ` ${R.dec(c.parsed.y)} cursos por polo` } } } },
      descricao: d.por_tipo_operacao.map((x) => `${R.titulo(x.tipo_operacao)}: ${R.dec(x.media_cursos_por_polo)}`).join('; '),
    });

    R.tabela('p-tip', { legenda: 'Polos por tipologia', linhas: d.por_tipologia, colunas: colunasGrupo('tipologia', 'Tipologia') });
    R.tabela('p-op', { legenda: 'Polos por tipo de operação', linhas: d.por_tipo_operacao, colunas: colunasGrupo('tipo_operacao', 'Tipo de operação') });
    R.tabela('p-aus', {
      legenda: 'Cursos ausentes por tipologia',
      linhas: aus,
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
        { rotulo: 'SKUs', html: (l) => R.barra(l.skus, maxMun, R.num(l.skus), l.skus === maxMun) },
      ],
    });
    R.tabela('p-polos', {
      legenda: 'Todos os polos com oferta no recorte',
      linhas: polos,
      porPagina: 20,
      colunas: [
        { rotulo: 'Polo', classe: 'forte', html: (l) => R.esc(R.titulo(l.polo)) },
        { rotulo: 'Código', chave: 'cod_polo', tipo: 'mono' },
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Tipologia', html: (l) => R.etiquetas([l.tipologia]) },
        { rotulo: 'Operação', html: (l) => R.etiquetas([l.tipo_operacao]) },
        { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
        { rotulo: 'SKUs', chave: 'skus', tipo: 'num' },
      ],
    });
  },
};
