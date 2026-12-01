import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

export default {
  id: 'fdi',
  modulo: 'gtm',
  titulo: 'FDI · formas de ingresso',
  descricao: 'Formas de ingresso disponíveis para cada curso ativo, por marca e forma de entrega. (Significado e origem do FDI ainda em confirmação.)',
  filtros: ['marca', 'forma_entrega', 'area', 'grau'],
  extras: { q: '' },

  montar(estado) {
    return `
      <div id="f-kpis">${R.kpisCarregando(3)}</div>
      <form class="busca" role="search" id="f-form">
        <label for="f-texto" class="visualmente-oculto">Procurar curso</label>
        <input id="f-texto" type="search" autocomplete="off" placeholder="Procurar curso…" value="${R.esc(estado.extras.q)}">
      </form>
      <div class="grade">
        ${R.bloco({ id: 'f-resumo', titulo: 'Cursos por forma de ingresso', largura: 'terco', conteudo: R.areaGrafico('g-f-resumo', 'alto') })}
        ${R.bloco({ id: 'f-matriz', titulo: 'Curso × forma de ingresso', largura: 'dois-tercos' })}
      </div>`;
  },

  carregar(params, estado) {
    const { p_marca, p_forma_entrega, p_area, p_grau } = params;
    return rpc('rpc_gtm_fdi', { p_marca, p_forma_entrega, p_area, p_grau, p_texto: estado.extras.q || null });
  },

  atualizar(d, _estado, ctx) {
    const campo = document.getElementById('f-texto');
    if (!campo.dataset.ligado) {
      campo.dataset.ligado = '1';
      campo.addEventListener('input', () => ctx.mudarExtra('q', campo.value, { imediato: false }));
      document.getElementById('f-form').addEventListener('submit', (ev) => ev.preventDefault());
    }
    const total = d.cursos.length;
    R.preencher('f-kpis', R.kpis([
      { rotulo: 'Ofertas ativas', valor: total, nota: 'curso × marca × forma' },
      { rotulo: 'Formas de ingresso', valor: d.formas_ingresso.length },
      { rotulo: 'Sem FDI cadastrada', valor: d.sem_fdi, nota: d.sem_fdi ? 'precisa de atenção' : 'todas com FDI', notaClasse: d.sem_fdi ? 'negativo' : '' },
    ]));
    R.grafico('g-f-resumo', {
      rotulos: d.resumo.map((r) => R.titulo(r.forma_ingresso)),
      series: [{ rotulo: 'Ofertas', dados: d.resumo.map((r) => r.cursos) }],
      opcoes: { indexAxis: 'y', scales: { x: { grid: { display: true } }, y: { grid: { display: false } } } },
      descricao: d.resumo.map((r) => `${R.titulo(r.forma_ingresso)}: ${R.num(r.cursos)} ofertas`).join('; '),
    });
    const fis = d.formas_ingresso;
    R.tabela('f-matriz', {
      legenda: 'Formas de ingresso por curso',
      linhas: d.cursos,
      porPagina: 30,
      vazio: 'Nenhum curso ativo neste recorte.',
      colunas: [
        { rotulo: 'Curso', classe: 'forte', html: (l) => `${R.esc(R.titulo(l.curso))}<br><span class="rotulo">${R.esc(R.titulo(l.marca))} · ${R.esc(R.titulo(l.forma_entrega))}</span>` },
        ...fis.map((fi) => ({
          rotulo: R.titulo(fi),
          html: (l) => (l.formas_ingresso.includes(fi) ? '<span class="c n5" aria-label="disponível">●</span>' : '<span class="c n0" aria-label="indisponível">·</span>'),
        })),
      ],
    });
    document.getElementById('f-matriz').classList.add('calor');
  },
};
