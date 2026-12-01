import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const POR_PAGINA = 50;
const ETAPAS_FUNIL = [['PORTFÓLIO', 'Portfólio'], ['SITES', 'Sites'], ['MÍDIA', 'Mídia'], ['CONCLUÍDA', 'Concluída']];

export default {
  id: 'consulta-gtm',
  modulo: 'gtm',
  titulo: 'Consulta centralizada',
  descricao: 'Todas as solicitações de lançamento numa tabela só, no lugar das planilhas separadas por marca.',
  extras: { q: '', pag: '1' },

  montar(estado) {
    return `
      <div id="g-kpis">${R.kpisCarregando(4)}</div>
      <div class="grade">
        ${R.secao('Onde estão as solicitações')}
        ${R.bloco({ id: 'g-funil', titulo: 'Etapa atual', largura: 'dois-tercos',
          nota: 'Quantas solicitações (não canceladas) estão em cada etapa do caminho Portfólio → Sites → Mídia.' })}
        ${R.bloco({ id: 'g-status-g', titulo: 'Por status', largura: 'terco', conteudo: R.areaGrafico('g-g-status', 'baixo') })}
        ${R.secao('Solicitações')}
        <section class="bloco bloco--inteiro" aria-labelledby="g-tabela-titulo">
          <div class="bloco__cabeca">
            <h3 class="bloco__titulo" id="g-tabela-titulo">Lista completa</h3>
            <span class="bloco__lado"><span class="rotulo" data-contagem="g-tabela"></span></span>
          </div>
          <form class="busca busca--compacta" role="search" id="g-form">
            <label for="g-texto" class="visualmente-oculto">Procurar por curso ou ID do PortFlow</label>
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3.5 3.5"/></svg>
            <input id="g-texto" type="search" autocomplete="off" placeholder="Procurar curso ou ID do PortFlow (ex.: PF-001238)" value="${R.esc(estado.extras.q)}">
          </form>
          <div id="g-tabela"></div>
        </section>
      </div>`;
  },

  carregar(params, estado) {
    const pag = Math.max(1, Number(estado.extras.pag) || 1);
    return rpc('rpc_gtm_consulta', {
      ...params, p_texto: estado.extras.q || null, p_limite: POR_PAGINA, p_offset: (pag - 1) * POR_PAGINA,
    });
  },

  atualizar(d, estado, ctx) {
    const campo = document.getElementById('g-texto');
    if (!campo.dataset.ligado) {
      campo.dataset.ligado = '1';
      campo.addEventListener('input', () => {
        estado.extras.pag = '1';
        ctx.mudarExtra('q', campo.value, { imediato: false });
      });
      document.getElementById('g-form').addEventListener('submit', (ev) => ev.preventDefault());
      document.getElementById('g-tabela').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-pag-servidor]');
        if (b) ctx.mudarExtra('pag', b.dataset.pagServidor);
      });
    }

    const r = d.resumo;
    const st = r.por_status || {};
    const andamento = (st['EM ANÁLISE'] || 0) + (st.APROVADA || 0) + (st['EM IMPLANTAÇÃO'] || 0);
    R.preencher('g-kpis', R.kpis([
      { rotulo: 'Solicitações', valor: d.total, nota: `${R.num(r.ids_principais)} IDs principais` },
      { rotulo: 'Em andamento', valor: andamento, nota: 'em análise, aprovadas ou em implantação' },
      { rotulo: 'Publicadas', valor: st.PUBLICADA || 0, nota: d.total ? `${R.pct((st.PUBLICADA || 0) / d.total)} do total` : '' },
      { rotulo: 'Cursos', valor: r.cursos, nota: st.CANCELADA ? `${R.num(st.CANCELADA)} canceladas` : 'nenhuma cancelada' },
    ]));

    // Funil por etapa: barras horizontais desenhadas em HTML
    const etapa = r.por_etapa || {};
    const maxEtapa = Math.max(1, ...ETAPAS_FUNIL.map(([k]) => etapa[k] || 0));
    R.preencher('g-funil', `<ol class="funil">${ETAPAS_FUNIL.map(([k, nome], i) => `
      <li class="funil__etapa">
        <span class="funil__nome"><b>${i + 1}</b>${nome}</span>
        <span class="funil__barra"><span class="barra__valor${k === 'CONCLUÍDA' ? ' cheia' : ''}" data-largura="${((etapa[k] || 0) / maxEtapa * 100).toFixed(1)}"></span></span>
        <span class="funil__n">${R.num(etapa[k] || 0)}</span>
      </li>`).join('')}</ol>`);

    const ordem = R.ORDEM_STATUS.filter((s) => st[s]);
    const coresStatus = { 'EM ANÁLISE': R.CORES.cinzaClaro, APROVADA: R.CORES.cinza, 'EM IMPLANTAÇÃO': R.CORES.azulClaro, PUBLICADA: R.CORES.destaque, CANCELADA: R.CORES.azulEscuro };
    R.grafico('g-g-status', {
      tipo: 'doughnut',
      rotulos: ordem.map(R.titulo),
      series: [{ rotulo: 'Solicitações', dados: ordem.map((s) => st[s]), cor: ordem.map((s) => coresStatus[s]) }],
      opcoes: { cutout: '66%', plugins: { legend: { display: true, position: 'right' } } },
      descricao: ordem.map((s) => `${R.titulo(s)}: ${st[s]}`).join('; '),
    });

    // Tabela: ID principal seguido dos sub-IDs, status em etiqueta e trilha de etapas
    const paginas = Math.max(1, Math.ceil(d.total / POR_PAGINA));
    const pag = Math.floor(d.offset / POR_PAGINA) + 1;
    R.contagem('g-tabela', `${R.num(d.total)} solicitações`);
    if (!d.linhas.length) {
      R.preencher('g-tabela', R.vazio('Nenhuma solicitação encontrada.', ' Confira os filtros e o texto procurado.'));
      return;
    }
    let mesAnterior = null;
    const linhas = d.linhas.map((l) => {
      const mes = l.mes_previsto !== mesAnterior
        ? `<tr class="linha-grupo"><th colspan="6" scope="rowgroup">${R.esc(R.mesLongo(l.mes_previsto))}</th></tr>` : '';
      mesAnterior = l.mes_previsto;
      const sub = Boolean(l.id_pai);
      return `${mes}<tr class="${sub ? 'linha-sub' : ''}">
        <td class="mono" data-rotulo="ID PortFlow">${sub ? '<span class="seta-sub" aria-hidden="true">↳</span>' : ''}${R.esc(l.id_portflow)}${sub ? `<span class="visualmente-oculto">, sub-ID de ${R.esc(l.id_pai)}</span>` : ''}</td>
        <td data-rotulo="Curso"><span class="celula-curso">${R.esc(R.titulo(l.curso))}</span>
            <span class="celula-meta">${R.esc(R.titulo(l.marca))} · ${R.esc(R.titulo(l.forma_entrega))} · ${l.tipo_demanda === 'CURSO NOVO NA MARCA' ? 'curso novo na marca' : 'nova forma de entrega'}</span></td>
        <td class="num" data-rotulo="Subida prevista">${R.esc(R.dia(l.data_prevista_subida))}</td>
        <td data-rotulo="Status">${R.status(l.status)}</td>
        <td data-rotulo="Etapas">${R.trilha(l.etapas)}</td>
        <td class="celula-meta" data-rotulo="Grau · área">${R.esc(R.titulo(l.grau))}<br>${R.esc(R.titulo(l.area))}</td>
      </tr>`;
    }).join('');
    R.preencher('g-tabela', `
      <div class="tabela-rolagem" tabindex="0" role="region" aria-label="Solicitações">
        <table class="tabela-gtm empilhavel">
          <thead><tr>
            <th scope="col">ID PortFlow</th><th scope="col">Curso</th><th scope="col" class="num">Subida prevista</th>
            <th scope="col">Status</th><th scope="col">Etapas</th><th scope="col">Grau · área</th>
          </tr></thead>
          <tbody>${linhas}</tbody>
        </table>
      </div>
      <div class="tabela__rodape">
        <span class="rotulo">${R.num(d.offset + 1)}–${R.num(d.offset + d.linhas.length)} de ${R.num(d.total)}</span>
        <nav class="paginacao" aria-label="Paginação">
          <button type="button" data-pag-servidor="${pag - 1}" ${pag <= 1 ? 'disabled' : ''} aria-label="Página anterior">‹</button>
          <span class="rotulo">${pag} / ${paginas}</span>
          <button type="button" data-pag-servidor="${pag + 1}" ${pag >= paginas ? 'disabled' : ''} aria-label="Próxima página">›</button>
        </nav>
      </div>`);
  },
};
