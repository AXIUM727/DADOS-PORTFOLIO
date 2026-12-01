import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const ORDEM_FORMA = ['PRESENCIAL', 'AO VIVO', 'SEMIPRESENCIAL', 'EAD'];

export default {
  id: 'calendario',
  modulo: 'gtm',
  titulo: 'Calendário de captação',
  descricao: 'Datas de abertura, virada e fim de captação e início das aulas, por marca e forma de entrega, em cada ciclo.',
  filtros: ['marca', 'forma_entrega', 'ciclo'],

  montar() {
    return '<div id="cal-ciclos"><div class="esqueleto"></div></div>';
  },

  carregar(params) {
    const { p_marca, p_forma_entrega, p_ciclo } = params;
    return rpc('rpc_gtm_calendario', { p_marca, p_forma_entrega, p_ciclo });
  },

  opcoes: (d) => ({ ciclo: d.ciclos }),

  // O calendário é desenhado sem R.tabela; declara seus dados para a exportação.
  exportaveis: (d) => (d?.marcos?.length ? [{
    titulo: 'Calendário de captação',
    colunas: ['Ciclo', 'Marca', 'Forma de entrega', 'Marco', 'Data'],
    linhas: d.marcos.map((m) => [m.ciclo, R.titulo(m.marca), R.titulo(m.forma_entrega), R.titulo(m.tipo_marco), R.data(m.data)]),
  }] : []),

  atualizar(d) {
    if (!d.marcos.length) {
      R.preencher('cal-ciclos', R.vazio('Nenhuma data neste recorte.', ''));
      return;
    }
    const hoje = new Date();
    const ciclos = [...new Set(d.marcos.map((m) => m.ciclo))];
    const html = ciclos.map((ciclo) => {
      const doCiclo = d.marcos.filter((m) => m.ciclo === ciclo);
      const marcos = [...new Set(doCiclo.map((m) => m.tipo_marco))];
      const linhas = [...new Map(doCiclo.map((m) => [`${m.marca}|${m.forma_entrega}`, m])).values()]
        .sort((a, b) => a.marca.localeCompare(b.marca) || ORDEM_FORMA.indexOf(a.forma_entrega) - ORDEM_FORMA.indexOf(b.forma_entrega));
      const data = new Map(doCiclo.map((m) => [`${m.marca}|${m.forma_entrega}|${m.tipo_marco}`, m.data]));
      return `
        <section class="bloco bloco--inteiro" aria-labelledby="ciclo-${ciclo.replace('.', '-')}">
          <div class="bloco__cabeca">
            <h2 class="bloco__titulo" id="ciclo-${ciclo.replace('.', '-')}">Ciclo ${R.esc(ciclo)}</h2>
            <span class="rotulo">${R.num(linhas.length)} combinações de marca e forma</span>
          </div>
          <div class="tabela-rolagem" tabindex="0" role="region" aria-label="Datas do ciclo ${R.esc(ciclo)}">
            <table>
              <thead><tr><th scope="col">Marca</th><th scope="col">Forma de entrega</th>
                ${marcos.map((m) => `<th scope="col" class="num">${R.esc(R.titulo(m))}</th>`).join('')}</tr></thead>
              <tbody>${linhas.map((l) => `<tr>
                <td class="forte">${R.esc(R.titulo(l.marca))}</td>
                <td>${R.etiquetas([l.forma_entrega])}</td>
                ${marcos.map((m) => {
                  const iso = data.get(`${l.marca}|${l.forma_entrega}|${m}`);
                  const passou = iso && R.data(iso) < hoje;
                  return `<td class="num${passou ? '' : ' forte'}">${iso ? R.esc(R.dia(iso)) : '—'}${passou ? ' <span class="rotulo">passou</span>' : ''}</td>`;
                }).join('')}
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </section>`;
    }).join('');
    R.preencher('cal-ciclos', `<div class="grade">${html}</div>`);
  },
};
