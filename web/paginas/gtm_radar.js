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
      <div class="grade">
        ${R.bloco({ id: 'r-mes', titulo: 'Lançamentos por mês', largura: 'dois-tercos',
          nota: 'Em azul, cursos novos na marca; em branco, inclusão de forma de entrega.', conteudo: R.areaGrafico('g-r-mes') })}
        ${R.bloco({ id: 'r-status', titulo: 'Por status', largura: 'terco', conteudo: R.areaGrafico('g-r-status') })}
      </div>
      <div id="r-radar"></div>`;
  },

  carregar: (params) => rpc('rpc_gtm_radar', params),

  atualizar(d) {
    R.preencher('r-kpis', R.kpis([
      { rotulo: 'Solicitações', valor: d.kpis.solicitacoes, nota: 'IDs e sub-IDs' },
      { rotulo: 'IDs principais', valor: d.kpis.ids_principais },
      { rotulo: 'Cursos', valor: d.kpis.cursos },
    ]));
    const conta = (m, tipo) => m.itens.filter((i) => i.tipo_demanda === tipo).length;
    R.grafico('g-r-mes', {
      rotulos: d.meses.map((m) => R.mesCurto(m.mes)),
      series: [
        { rotulo: 'Curso novo na marca', dados: d.meses.map((m) => conta(m, 'CURSO NOVO NA MARCA')), cor: R.CORES.destaque },
        { rotulo: 'Nova forma de entrega', dados: d.meses.map((m) => conta(m, 'INCLUSÃO DE FORMA DE ENTREGA')), cor: R.CORES.tinta },
      ],
      opcoes: { scales: { x: { stacked: true }, y: { stacked: true, ticks: { precision: 0 } } } },
      descricao: d.meses.map((m) => `${R.mesCurto(m.mes)}: ${m.total}`).join('; '),
    });
    const status = new Map();
    d.meses.forEach((m) => m.itens.forEach((i) => status.set(i.status, (status.get(i.status) || 0) + 1)));
    const st = [...status.entries()].sort((a, b) => b[1] - a[1]);
    R.grafico('g-r-status', {
      tipo: 'doughnut',
      rotulos: st.map(([s]) => R.titulo(s)),
      series: [{
        rotulo: 'Solicitações',
        dados: st.map(([, n]) => n),
        cor: st.map(([s], i) => (s === 'PUBLICADA' ? R.CORES.destaque : [R.CORES.tinta, R.CORES.azulClaro, R.CORES.cinza, R.CORES.cinzaClaro, R.CORES.azulEscuro][i % 5])),
      }],
      opcoes: { cutout: '64%', plugins: { legend: { display: true, position: 'bottom' } } },
      descricao: st.map(([s, n]) => `${R.titulo(s)}: ${n}`).join('; '),
    });
    if (!d.meses.length) {
      R.preencher('r-radar', R.vazio('Nenhum lançamento previsto neste recorte.', ' Tire algum filtro para ver resultados.'));
      return;
    }
    // mês corrente ganha destaque; meses passados ficam mais discretos
    const agora = new Date();
    const mesAtual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-01`;
    R.preencher('r-radar', `<div class="radar">${d.meses.map((m) => {
      const fase = m.mes === mesAtual ? 'atual' : m.mes < mesAtual ? 'passado' : 'futuro';
      return `
      <section class="radar__mes radar__mes--${fase}" aria-label="${R.esc(R.mesLongo(m.mes))}">
        <div class="radar__cabeca">
          <h3 class="radar__nome">${R.esc(R.mesLongo(m.mes))}</h3>
          <span class="radar__total">${fase === 'atual' ? '<span class="radar__agora">este mês</span>' : ''}<b>${R.num(m.total)}</b> ${m.total === 1 ? 'item' : 'itens'}</span>
        </div>
        <ul class="radar__itens">${m.itens.map((i) => `
          <li class="radar__item${i.id_pai ? ' radar__item--sub' : ''} radar__item--${i.tipo_demanda === 'CURSO NOVO NA MARCA' ? 'novo' : 'forma'}">
            <p class="radar__curso">${R.esc(R.titulo(i.curso))}</p>
            <p class="radar__meta">
              ${R.esc(R.titulo(i.marca))} · ${R.esc(R.titulo(i.forma_entrega))} · subida ${R.esc(R.dia(i.data_prevista_subida))}
            </p>
            <p class="radar__rodape">
              <span class="mono">${i.id_pai ? '↳ ' : ''}${R.esc(i.id_portflow)}</span>
              ${R.status(i.status)}
              <span class="etiqueta">${i.tipo_demanda === 'CURSO NOVO NA MARCA' ? 'Curso novo' : 'Nova forma'}</span>
            </p>
          </li>`).join('')}
        </ul>
      </section>`;
    }).join('')}</div>`);
  },
};
