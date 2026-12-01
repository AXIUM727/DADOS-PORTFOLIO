import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

export default {
  id: 'radar',
  modulo: 'gtm',
  titulo: 'Radar de lançamentos',
  descricao: 'O que está previsto para subir em cada mês: curso, forma de entrega, data prevista e ID do PortFlow.',

  montar() {
    return `
      <div id="r-kpis">${R.kpisCarregando(3)}</div>
      <div id="r-radar"></div>`;
  },

  carregar: (params) => rpc('rpc_gtm_radar', params),

  atualizar(d) {
    R.preencher('r-kpis', R.kpis([
      { rotulo: 'Solicitações', valor: d.kpis.solicitacoes, nota: 'IDs e sub-IDs' },
      { rotulo: 'IDs principais', valor: d.kpis.ids_principais },
      { rotulo: 'Cursos', valor: d.kpis.cursos },
    ]));
    if (!d.meses.length) {
      R.preencher('r-radar', R.vazio('Nenhum lançamento previsto neste recorte.', ' Tire algum filtro para ver resultados.'));
      return;
    }
    R.preencher('r-radar', `<div class="radar">${d.meses.map((m) => `
      <section class="radar__mes" aria-label="${R.esc(R.mesLongo(m.mes))}">
        <div class="radar__cabeca">
          <h2 class="radar__nome">${R.esc(R.mesLongo(m.mes))}</h2>
          <span class="rotulo">${R.num(m.total)} ${m.total === 1 ? 'item' : 'itens'}</span>
        </div>
        <ul class="radar__itens">${m.itens.map((i) => `
          <li class="radar__item">
            <p class="radar__curso">${R.esc(R.titulo(i.curso))}</p>
            <p class="radar__meta">
              ${R.esc(R.titulo(i.marca))} · ${R.esc(R.titulo(i.forma_entrega))} · subida ${R.esc(R.dia(i.data_prevista_subida))}
            </p>
            <p class="radar__meta">
              <span class="mono">${R.esc(i.id_portflow)}</span>
              ${i.id_pai ? `<span class="rotulo">sub-ID de ${R.esc(i.id_pai)}</span>` : ''}
              <span class="etiqueta${i.status === 'CANCELADA' ? ' etiqueta--destaque' : i.status === 'PUBLICADA' ? ' etiqueta--cheia' : ''}">${R.esc(R.titulo(i.status))}</span>
              <span class="etiqueta">${i.tipo_demanda === 'CURSO NOVO NA MARCA' ? 'Curso novo' : 'Nova forma'}</span>
            </p>
          </li>`).join('')}
        </ul>
      </section>`).join('')}</div>`);
  },
};
