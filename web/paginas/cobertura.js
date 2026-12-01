import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const FORMAS = ['PRESENCIAL', 'AO VIVO', 'SEMIPRESENCIAL', 'EAD'];
const curtoUnidade = (nome, marca) => R.titulo(String(nome).replace(new RegExp(`^${marca}\\s+`), ''));

export default {
  id: 'cobertura',
  modulo: 'portfolio',
  titulo: 'Cobertura',
  descricao: 'Quanto do portfólio de cada marca cada unidade oferece, quais cursos faltam e onde a oferta se concentra.',
  extras: { ausentes: '' },

  montar() {
    return `
      <div id="cb-kpis">${R.kpisCarregando(5)}</div>
      <div class="grade">
        ${R.secao('Visão geral')}
        ${R.bloco({ id: 'cb-ranking', titulo: 'Ranking de cobertura', largura: 'dois-tercos',
          nota: 'Em azul, as unidades abaixo da cobertura média.', conteudo: R.areaGrafico('g-cb-ranking', 'alto') })}
        ${R.bloco({ id: 'cb-base-g', titulo: 'Base × nichados', largura: 'terco', conteudo: R.areaGrafico('g-cb-base', 'alto') })}
        ${R.secao('Por unidade')}
        ${R.bloco({ id: 'cb-unidades', titulo: 'Índice de cobertura por unidade', largura: 'inteiro',
          nota: 'Cursos da unidade ÷ cursos ativos da marca no mesmo recorte (o filtro de unidade não reduz o portfólio da marca). Clique em "ver" para listar os cursos ausentes.' })}
        ${R.bloco({ id: 'cb-ausentes', titulo: 'Cursos ausentes', largura: 'inteiro' })}
        ${R.secao('Matrizes', 'Quanto mais forte o azul, mais oferta.')}
        ${R.bloco({ id: 'cb-matriz', titulo: 'Matriz curso × unidade', largura: 'inteiro',
          nota: 'Número de SKUs de cada curso em cada unidade.' })}
        ${R.bloco({ id: 'cb-formas', titulo: 'Matriz curso × forma de entrega', largura: 'dois-tercos',
          nota: 'Número de unidades que oferecem o curso em cada forma de entrega.' })}
        ${R.bloco({ id: 'cb-uma', titulo: 'Cursos com uma só forma de entrega', largura: 'terco' })}
        ${R.secao('Distribuição do portfólio')}
        ${R.bloco({ id: 'cb-base', titulo: 'Portfólio base × nichados', largura: 'inteiro' })}
        ${R.bloco({ id: 'cb-municipio', titulo: 'Densidade por município', largura: 'dois-tercos' })}
        ${R.bloco({ id: 'cb-calor', titulo: 'Mapa de calor por região', largura: 'terco', nota: 'SKUs por região e área do conhecimento.' })}
      </div>`;
  },

  carregar: (params) => rpc('rpc_cobertura', params),

  atualizar(d, estado, ctx) {
    const un = d.por_unidade;
    const media = un.length ? un.reduce((s, u) => s + Number(u.indice), 0) / un.length : null;
    const base = d.base_vs_nichado.filter((c) => c.tipo === 'BASE').length;
    R.preencher('cb-kpis', R.kpis([
      { rotulo: 'Unidades', valor: un.length },
      { rotulo: 'Cobertura média', valor: media, formato: 'pct', nota: 'média do índice das unidades' },
      { rotulo: 'Cursos base', valor: base, nota: `presentes em ≥ ${R.pct(Number(d.limiar_portfolio_base))} das unidades` },
      { rotulo: 'Cursos nichados', valor: d.base_vs_nichado.length - base },
      { rotulo: 'Com uma só forma', valor: d.cursos_uma_forma.length, nota: 'cursos' },
    ]));

    R.grafico('g-cb-ranking', {
      rotulos: un.map((u) => curtoUnidade(u.unidade, u.marca) + (u.marca === 'WYDEN' ? ' (W)' : '')),
      series: [{
        rotulo: 'Cobertura',
        dados: un.map((u) => Number(u.indice) * 100),
        cor: un.map((u) => (Number(u.indice) < media ? R.CORES.destaque : R.CORES.tinta)),
      }],
      opcoes: {
        indexAxis: 'y',
        scales: {
          x: { max: 100, grid: { display: true }, ticks: { callback: (v) => `${v}%` } },
          y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 11 } } },
        },
        plugins: { tooltip: { callbacks: { label: (c) => ` ${R.pct(c.parsed.x / 100)} · ${R.num(un[c.dataIndex].cursos)} de ${R.num(un[c.dataIndex].cursos_marca)} cursos` } } },
      },
      descricao: `Cobertura por unidade, de ${R.pct(un[0]?.indice)} a ${R.pct(un.at(-1)?.indice)}; média ${R.pct(media)}`,
    });
    R.grafico('g-cb-base', {
      tipo: 'doughnut',
      rotulos: ['Base', 'Nichados'],
      series: [{ rotulo: 'Cursos', dados: [base, d.base_vs_nichado.length - base], cor: [R.CORES.destaque, R.CORES.cinzaClaro] }],
      opcoes: { cutout: '70%', plugins: { legend: { display: true, position: 'bottom' } } },
      descricao: `${R.num(base)} cursos base e ${R.num(d.base_vs_nichado.length - base)} nichados`,
    });

    const nomes = new Map(un.map((u) => [u.cod_unidade, u]));
    R.tabela('cb-unidades', {
      legenda: 'Índice de cobertura por unidade',
      linhas: un,
      porPagina: 25,
      colunas: [
        { rotulo: 'Unidade', classe: 'forte', html: (l) => R.esc(R.titulo(l.unidade)) },
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
        { rotulo: 'Da marca', chave: 'cursos_marca', tipo: 'num' },
        { rotulo: 'Índice', html: (l) => R.barra(l.indice, 1, R.pct(l.indice)) },
        { rotulo: 'Ausentes', tipo: 'num', valor: (l) => l.ausentes, html: (l) => `${R.num(l.ausentes)} <button type="button" class="link-acao" data-ver-ausentes="${l.cod_unidade}">ver</button>` },
      ],
    });
    document.getElementById('cb-unidades').onclick = (ev) => {
      const b = ev.target.closest('[data-ver-ausentes]');
      if (!b) return;
      ctx.mudarExtra('ausentes', b.dataset.verAusentes);
      requestAnimationFrame(() => document.getElementById('cb-ausentes-titulo')?.scrollIntoView({ behavior: R.reduzMovimento.matches ? 'auto' : 'smooth' }));
    };

    // Cursos ausentes da unidade escolhida
    const escolhida = estado.extras.ausentes || String(un[0]?.cod_unidade ?? '');
    const lista = d.ausentes_por_unidade.find((a) => String(a.cod_unidade) === escolhida);
    const u = nomes.get(Number(escolhida));
    const tituloAus = document.getElementById('cb-ausentes-titulo');
    if (tituloAus) tituloAus.textContent = u ? `Cursos ausentes · ${R.titulo(u.unidade)}` : 'Cursos ausentes';
    R.contagem('cb-ausentes', lista ? `${R.num(lista.cursos.length)} cursos` : '');
    R.tabela('cb-ausentes', {
      legenda: 'Cursos da marca que a unidade não oferece',
      linhas: lista?.cursos || [],
      porPagina: 30,
      vazio: u ? 'Esta unidade oferece todos os cursos da marca no recorte.' : 'Escolha uma unidade na tabela acima.',
      colunas: [
        { rotulo: 'Curso', classe: 'forte', html: (l) => R.esc(R.titulo(l.curso)) },
        { rotulo: 'Código', chave: 'cod', tipo: 'mono' },
      ],
    });

    // Matriz curso × unidade (linhas = cursos, colunas = unidades)
    const cursos = new Map(d.cursos.map((c) => [c.cod, c.curso]));
    const celulas = new Map();
    let max = 1;
    for (const [c, uni, n] of d.matriz_curso_unidade) {
      celulas.set(`${c}|${uni}`, n);
      max = Math.max(max, n);
    }
    const colsUn = [...un].sort((a, b) => a.marca.localeCompare(b.marca) || a.unidade.localeCompare(b.unidade));
    const linhasM = d.cursos.map((c) => ({ cod: c.cod, curso: c.curso }));
    R.tabela('cb-matriz', {
      legenda: 'SKUs por curso e unidade',
      empilhar: false,
      linhas: linhasM,
      porPagina: 40,
      colunas: [
        { rotulo: 'Curso', html: (l) => R.esc(R.titulo(l.curso)) },
        ...colsUn.map((u_) => ({
          rotulo: curtoUnidade(u_.unidade, u_.marca),
          html: (l) => {
            const n = celulas.get(`${l.cod}|${u_.cod_unidade}`) || 0;
            return `<span class="c ${R.nivel(n, max)}">${n || '·'}</span>`;
          },
        })),
      ],
    });
    document.getElementById('cb-matriz').classList.add('calor');
    R.contagem('cb-matriz', `${R.num(cursos.size)} cursos × ${R.num(colsUn.length)} unidades`);

    // Matriz curso × forma
    const porForma = new Map();
    let maxF = 1;
    for (const [c, f, , unidades] of d.matriz_curso_forma) {
      porForma.set(`${c}|${f}`, unidades);
      maxF = Math.max(maxF, unidades);
    }
    const formas = FORMAS.filter((f) => d.matriz_curso_forma.some((x) => x[1] === f));
    R.tabela('cb-formas', {
      legenda: 'Unidades por curso e forma de entrega',
      empilhar: false,
      linhas: linhasM,
      porPagina: 25,
      colunas: [
        { rotulo: 'Curso', html: (l) => R.esc(R.titulo(l.curso)) },
        ...formas.map((f) => ({
          rotulo: R.titulo(f),
          html: (l) => {
            const n = porForma.get(`${l.cod}|${f}`) || 0;
            return `<span class="c ${R.nivel(n, maxF)}">${n || '·'}</span>`;
          },
        })),
      ],
    });
    document.getElementById('cb-formas').classList.add('calor');

    R.tabela('cb-uma', {
      legenda: 'Cursos oferecidos em uma só forma de entrega',
      linhas: d.cursos_uma_forma,
      porPagina: 15,
      vazio: 'Todos os cursos têm mais de uma forma de entrega.',
      colunas: [
        { rotulo: 'Curso', html: (l) => R.esc(R.titulo(l.curso)) },
        { rotulo: 'Forma', html: (l) => R.etiquetas([l.forma_entrega]) },
      ],
    });

    R.tabela('cb-base', {
      legenda: 'Cursos base e nichados por marca',
      linhas: d.base_vs_nichado,
      porPagina: 25,
      colunas: [
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Curso', classe: 'forte', html: (l) => R.esc(R.titulo(l.curso)) },
        { rotulo: 'Unidades', tipo: 'num', html: (l) => `${R.num(l.unidades)} de ${R.num(l.total_unidades)}` },
        { rotulo: 'Presença', html: (l) => R.barra(l.fracao, 1, R.pct(l.fracao)) },
        { rotulo: 'Tipo', html: (l) => `<span class="etiqueta${l.tipo === 'BASE' ? ' etiqueta--cheia' : ''}">${l.tipo === 'BASE' ? 'Base' : 'Nichado'}</span>` },
      ],
    });

    const maxMun = Math.max(1, ...d.densidade_municipio.map((m) => m.skus));
    R.tabela('cb-municipio', {
      legenda: 'SKUs, cursos e pontos de oferta por município',
      linhas: d.densidade_municipio,
      porPagina: 15,
      colunas: [
        { rotulo: 'Município', classe: 'forte', html: (l) => `${R.esc(R.titulo(l.municipio))} <span class="rotulo">${R.esc(l.uf)}</span>` },
        { rotulo: 'Região', html: (l) => R.esc(R.titulo(l.regiao)) },
        { rotulo: 'Pontos', chave: 'pontos', tipo: 'num' },
        { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
        { rotulo: 'SKUs', html: (l) => R.barra(l.skus, maxMun, R.num(l.skus)) },
      ],
    });

    // Mapa de calor região × área (tabela, não precisa de biblioteca de mapa)
    const regioes = [...new Set(d.calor_regiao_area.map((x) => x[0]))].sort();
    const areas = [...new Set(d.calor_regiao_area.map((x) => x[1]))].sort();
    const val = new Map(d.calor_regiao_area.map(([r, a, s]) => [`${r}|${a}`, s]));
    const maxC = Math.max(1, ...d.calor_regiao_area.map((x) => x[2]));
    R.tabela('cb-calor', {
      legenda: 'SKUs por área do conhecimento e região',
      empilhar: false,
      linhas: areas.map((a) => ({ area: a })),
      porPagina: 20,
      colunas: [
        { rotulo: 'Área', html: (l) => R.esc(R.titulo(l.area)) },
        ...regioes.map((r) => ({
          rotulo: R.titulo(r).replace('Centro-Oeste', 'C.-Oeste'),
          html: (l) => {
            const n = val.get(`${r}|${l.area}`) || 0;
            return `<span class="c ${R.nivel(n, maxC)}">${n ? R.num(n) : '·'}</span>`;
          },
        })),
      ],
    });
    document.getElementById('cb-calor').classList.add('calor');
  },
};
