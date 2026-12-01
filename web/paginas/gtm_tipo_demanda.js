import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const TIPOS = ['CURSO NOVO NA MARCA', 'INCLUSÃO DE FORMA DE ENTREGA'];

export default {
  id: 'tipo-demanda',
  modulo: 'gtm',
  titulo: 'Tipo de demanda',
  descricao: 'Separação entre curso novo na marca e inclusão de nova forma de entrega para um curso que a marca já tem.',

  montar() {
    return `
      <div id="t-kpis">${R.kpisCarregando(2)}</div>
      <div class="grade">
        ${R.secao('Visão geral')}
        ${R.bloco({ id: 't-mes', titulo: 'Por mês previsto', largura: 'dois-tercos', conteudo: R.areaGrafico('g-t-mes') })}
        ${R.bloco({ id: 't-forma', titulo: 'Por forma de entrega', largura: 'terco', conteudo: R.areaGrafico('g-t-forma') })}
        ${R.secao('Detalhamento')}
        ${R.bloco({ id: 't-marca', titulo: 'Por marca', largura: 'terco' })}
        ${R.bloco({ id: 't-lista', titulo: 'Solicitações', largura: 'dois-tercos' })}
      </div>`;
  },

  carregar: (params) => rpc('rpc_gtm_tipo_demanda', params),

  atualizar(d) {
    const por = new Map(d.por_tipo.map((t) => [t.tipo_demanda, t]));
    const totalSol = TIPOS.reduce((s, t) => s + (por.get(t)?.solicitacoes ?? 0), 0);
    R.preencher('t-kpis', R.kpis(TIPOS.map((t) => ({
      rotulo: R.titulo(t),
      valor: por.get(t)?.solicitacoes ?? 0,
      nota: `${R.pct(totalSol ? (por.get(t)?.solicitacoes ?? 0) / totalSol : 0)} das solicitações · ${R.num(por.get(t)?.cursos ?? 0)} cursos`,
    }))));

    const meses = [...new Set(d.por_mes_tipo.map((x) => x[0]))].sort();
    const valor = new Map(d.por_mes_tipo.map(([m, t, n]) => [`${m}|${t}`, n]));
    R.grafico('g-t-mes', {
      rotulos: meses.map(R.mesCurto),
      series: TIPOS.map((t, i) => ({ rotulo: R.titulo(t), dados: meses.map((m) => valor.get(`${m}|${t}`) || 0), cor: i ? R.CORES.tinta : R.CORES.destaque })),
      opcoes: { scales: { x: { stacked: true }, y: { stacked: true } } },
      descricao: `Solicitações por mês e tipo de demanda, de ${R.mesCurto(meses[0])} a ${R.mesCurto(meses.at(-1))}`,
    });
    const formas = [...new Set(d.por_tipo_forma.map((x) => x[1]))].sort();
    const vf = new Map(d.por_tipo_forma.map(([t, f, n]) => [`${t}|${f}`, n]));
    R.grafico('g-t-forma', {
      rotulos: formas.map(R.titulo),
      series: TIPOS.map((t, i) => ({ rotulo: R.titulo(t), dados: formas.map((f) => vf.get(`${t}|${f}`) || 0), cor: i ? R.CORES.tinta : R.CORES.destaque })),
      opcoes: { indexAxis: 'y', scales: { x: { stacked: true, grid: { display: true } }, y: { stacked: true, grid: { display: false } } } },
      descricao: 'Solicitações por forma de entrega e tipo de demanda',
    });

    const marcas = [...new Set(d.por_tipo_marca.map((x) => x[1]))].sort();
    const vm = new Map(d.por_tipo_marca.map(([t, m, n]) => [`${t}|${m}`, n]));
    R.tabela('t-marca', {
      legenda: 'Solicitações por marca e tipo',
      linhas: marcas.map((m) => ({ marca: m })),
      vazio: 'Sem solicitações.',
      colunas: [
        { rotulo: 'Marca', classe: 'forte', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Curso novo', tipo: 'num', html: (l) => R.num(vm.get(`${TIPOS[0]}|${l.marca}`) || 0) },
        { rotulo: 'Nova forma', tipo: 'num', html: (l) => R.num(vm.get(`${TIPOS[1]}|${l.marca}`) || 0) },
      ],
    });
    R.tabela('t-lista', {
      legenda: 'Solicitações por tipo de demanda',
      linhas: d.lista,
      porPagina: 15,
      colunas: [
        { rotulo: 'Tipo', html: (l) => `<span class="etiqueta${l.tipo_demanda === TIPOS[0] ? ' etiqueta--azul' : ''}">${l.tipo_demanda === TIPOS[0] ? 'Curso novo' : 'Nova forma'}</span>` },
        { rotulo: 'Curso', classe: 'forte', html: (l) => R.esc(R.titulo(l.curso)) },
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Forma', html: (l) => R.etiquetas([l.forma_entrega]) },
        { rotulo: 'Mês', html: (l) => R.esc(R.mesCurto(l.mes_previsto)) },
        { rotulo: 'Status', valor: (l) => R.titulo(l.status), html: (l) => R.status(l.status) },
        { rotulo: 'ID', chave: 'id_portflow', tipo: 'mono' },
      ],
    });
  },
};
