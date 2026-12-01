import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const POR_PAGINA = 50;

export default {
  id: 'consulta-gtm',
  modulo: 'gtm',
  titulo: 'Consulta centralizada',
  descricao: 'Todas as solicitações de lançamento numa tabela só, no lugar das planilhas separadas por marca.',
  extras: { q: '', pag: '1' },

  montar(estado) {
    return `
      <form class="busca" role="search" id="g-form">
        <label for="g-texto" class="visualmente-oculto">Procurar por curso ou ID do PortFlow</label>
        <input id="g-texto" type="search" autocomplete="off" placeholder="Curso ou ID do PortFlow…" value="${R.esc(estado.extras.q)}">
      </form>
      <div class="grade">${R.bloco({ id: 'g-tabela', titulo: 'Solicitações', largura: 'inteiro' })}</div>`;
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

    const paginas = Math.max(1, Math.ceil(d.total / POR_PAGINA));
    const pag = Math.floor(d.offset / POR_PAGINA) + 1;
    R.contagem('g-tabela', `${R.num(d.total)} solicitações`);
    if (!d.linhas.length) {
      R.preencher('g-tabela', R.vazio('Nenhuma solicitação encontrada.', ' Confira os filtros e o texto procurado.'));
      return;
    }
    const linhas = d.linhas.map((l) => `<tr>
      <td class="mono">${R.esc(l.id_portflow)}${l.id_pai ? `<br><span class="rotulo">sub de ${R.esc(l.id_pai)}</span>` : ''}</td>
      <td class="forte">${R.esc(R.titulo(l.curso))}<br><span class="rotulo">${R.esc(R.titulo(l.grau))} · ${R.esc(R.titulo(l.area))}</span></td>
      <td>${R.esc(R.titulo(l.marca))}</td>
      <td>${R.etiquetas([l.forma_entrega])}</td>
      <td>${l.tipo_demanda === 'CURSO NOVO NA MARCA' ? 'Curso novo na marca' : 'Inclusão de forma de entrega'}</td>
      <td class="num">${R.esc(R.mesCurto(l.mes_previsto))}</td>
      <td class="num">${R.esc(R.dia(l.data_prevista_subida))}</td>
      <td>${R.etiquetas([l.status], l.status === 'CANCELADA' ? 'etiqueta--destaque' : l.status === 'PUBLICADA' ? 'etiqueta--cheia' : '')}</td>
      <td>${l.etapas.map((e) => `<span class="etiqueta${e.status === 'CONCLUÍDA' ? ' etiqueta--cheia' : e.status === 'CANCELADA' ? ' etiqueta--destaque' : ''}" title="${R.esc(R.titulo(e.status))}">${R.esc(R.titulo(e.etapa))}</span>`).join('') || '—'}</td>
    </tr>`).join('');
    R.preencher('g-tabela', `
      <div class="tabela-rolagem" tabindex="0" role="region" aria-label="Solicitações">
        <table>
          <thead><tr>
            <th scope="col">ID PortFlow</th><th scope="col">Curso</th><th scope="col">Marca</th><th scope="col">Forma</th>
            <th scope="col">Tipo de demanda</th><th scope="col" class="num">Mês previsto</th><th scope="col" class="num">Subida prevista</th>
            <th scope="col">Status</th><th scope="col">Etapas</th>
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
