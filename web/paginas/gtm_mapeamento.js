import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

export default {
  id: 'mapeamento',
  modulo: 'gtm',
  titulo: 'Mapeamento de solicitações',
  descricao: 'O que mais pedem ao time de Portfólio e quanto tempo isso consome, para decidir o que automatizar primeiro.',
  filtros: [],

  montar() {
    return `
      <div id="m-kpis">${R.kpisCarregando(4)}</div>
      <div class="grade">
        ${R.secao('O que mais pedem')}
        ${R.bloco({ id: 'm-tema', titulo: 'Por tema', largura: 'dois-tercos',
          nota: 'Ordenado pelo número de pedidos. O tempo total indica onde a automação devolve mais horas.' })}
        ${R.bloco({ id: 'm-area-g', titulo: 'Quem pede', largura: 'terco', conteudo: R.areaGrafico('g-m-area', 'alto') })}
        ${R.secao('Registro completo')}
        ${R.bloco({ id: 'm-linhas', titulo: 'Registro', largura: 'inteiro' })}
      </div>`;
  },

  carregar: () => rpc('rpc_gtm_mapeamento'),

  atualizar(d) {
    const pedidos = d.linhas.length;
    const minutos = d.linhas.reduce((s, l) => s + (l.tempo_resposta_min || 0), 0);
    const auto = d.linhas.filter((l) => l.automatizavel).length;
    R.preencher('m-kpis', R.kpis([
      { rotulo: 'Pedidos registrados', valor: pedidos },
      { rotulo: 'Temas', valor: d.por_tema.length },
      { rotulo: 'Horas gastas', valor: minutos / 60, formato: 'dec', nota: 'soma do tempo de resposta' },
      { rotulo: 'Automatizáveis', valor: pedidos ? auto / pedidos : null, formato: 'pct', nota: 'dos pedidos' },
    ]));
    const maxT = Math.max(1, ...d.por_tema.map((t) => t.tempo_total_min || 0));
    R.tabela('m-tema', {
      legenda: 'Pedidos por tema',
      linhas: d.por_tema,
      colunas: [
        { rotulo: 'Tema', classe: 'forte', html: (l) => R.esc(R.titulo(l.tema)) },
        { rotulo: 'Pedidos', chave: 'pedidos', tipo: 'num' },
        { rotulo: 'Tempo médio', tipo: 'num', html: (l) => `${R.num(l.tempo_medio_min)} min` },
        { rotulo: 'Tempo total', html: (l) => R.barra(l.tempo_total_min, maxT, `${R.dec(l.tempo_total_min / 60)} h`) },
        { rotulo: 'Automatizável', html: (l) => (l.automatizavel ? '<span class="etiqueta etiqueta--cheia">Sim</span>' : '<span class="etiqueta">Não</span>') },
      ],
    });
    R.grafico('g-m-area', {
      rotulos: d.por_area.map((a) => R.titulo(a.area)),
      series: [{ rotulo: 'Pedidos', dados: d.por_area.map((a) => a.pedidos) }],
      opcoes: { indexAxis: 'y', scales: { x: { grid: { display: true } }, y: { grid: { display: false } } } },
      descricao: d.por_area.map((a) => `${R.titulo(a.area)}: ${R.num(a.pedidos)}`).join('; '),
    });
    R.tabela('m-linhas', {
      legenda: 'Registro de pedidos',
      linhas: d.linhas,
      porPagina: 20,
      colunas: [
        { rotulo: 'Data', html: (l) => R.esc(R.dia(l.data)) },
        { rotulo: 'Área', html: (l) => R.esc(R.titulo(l.area)) },
        { rotulo: 'Tema', classe: 'forte', html: (l) => R.esc(R.titulo(l.tema)) },
        { rotulo: 'Canal', html: (l) => R.etiquetas([l.canal]) },
        { rotulo: 'Tempo', tipo: 'num', html: (l) => `${R.num(l.tempo_resposta_min)} min` },
      ],
    });
  },
};
