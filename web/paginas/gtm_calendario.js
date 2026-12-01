import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const ORDEM_FORMA = ['PRESENCIAL', 'AO VIVO', 'SEMIPRESENCIAL', 'EAD'];
const DIA_MS = 86400000;
const hoje = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
const diasAte = (iso) => Math.round((R.data(iso) - hoje()) / DIA_MS);
const quando = (n) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 0 ? `em ${n} dias` : n === -1 ? 'ontem' : `há ${-n} dias`);

// Marcos com papel visual próprio na linha do tempo
const INICIO = 'INÍCIO DA CAPTAÇÃO';
const FIM = 'FIM DA CAPTAÇÃO';

export default {
  id: 'calendario',
  modulo: 'gtm',
  titulo: 'Calendário de captação',
  descricao: 'Datas de abertura, virada e fim de captação e início das aulas, por marca e forma de entrega, em cada ciclo.',
  filtros: ['marca', 'forma_entrega', 'ciclo'],

  montar() {
    return `
      <div class="grade">
        ${R.secao('Próximos marcos')}
        <div class="bloco--inteiro proximos" id="cal-proximos"><div class="esqueleto"></div></div>
        ${R.secao('Linha do tempo por ciclo', 'A barra é o período de captação; ◆ é a virada; ● é o início das aulas. A linha azul vertical é hoje.')}
        <div class="bloco--inteiro" id="cal-ciclos"></div>
      </div>`;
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
      R.preencher('cal-proximos', R.vazio('Nenhuma data neste recorte.', ''));
      R.preencher('cal-ciclos', '');
      return;
    }

    // ── Próximos marcos: agrupa marca/forma que caem no mesmo dia ──
    const futuros = new Map();
    for (const m of d.marcos) {
      if (diasAte(m.data) < 0) continue;
      const chave = `${m.data}|${m.ciclo}|${m.tipo_marco}`;
      if (!futuros.has(chave)) futuros.set(chave, { ...m, quem: [] });
      futuros.get(chave).quem.push(`${R.titulo(m.marca)} ${R.titulo(m.forma_entrega).toLowerCase()}`);
    }
    const proximos = [...futuros.values()].sort((a, b) => a.data.localeCompare(b.data)).slice(0, 4);
    R.preencher('cal-proximos', proximos.length ? proximos.map((m, i) => {
      const n = diasAte(m.data);
      return `
        <article class="marco${i === 0 ? ' marco--proximo' : ''}">
          <p class="rotulo">Ciclo ${R.esc(m.ciclo)} · ${R.esc(R.titulo(m.tipo_marco))}</p>
          <p class="marco__data">${R.esc(R.dia(m.data))}</p>
          <p class="marco__quando">${quando(n)}</p>
          <p class="marco__quem">${R.esc(m.quem.slice(0, 3).join(', '))}${m.quem.length > 3 ? ` e mais ${m.quem.length - 3}` : ''}</p>
        </article>`;
    }).join('') : R.vazio('Nenhum marco futuro neste recorte.', ' Todas as datas já passaram.'));

    // ── Linha do tempo de cada ciclo ──
    const ciclos = [...new Set(d.marcos.map((m) => m.ciclo))];
    const agora = hoje();
    R.preencher('cal-ciclos', ciclos.map((ciclo) => {
      const doCiclo = d.marcos.filter((m) => m.ciclo === ciclo);
      const datas = doCiclo.map((m) => R.data(m.data));
      // eixo do 1º dia do mês da primeira data ao fim do mês da última
      const min = new Date(Math.min(...datas));
      const max = new Date(Math.max(...datas));
      const ini = new Date(min.getFullYear(), min.getMonth(), 1);
      const fim = new Date(max.getFullYear(), max.getMonth() + 1, 1);
      const pos = (data) => (((data - ini) / (fim - ini)) * 100).toFixed(2);

      const meses = [];
      for (let m = new Date(ini); m < fim; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) meses.push(new Date(m));
      const situacao = agora < min ? 'Futuro' : agora > max ? 'Encerrado' : 'Em andamento';

      const linhas = [...new Map(doCiclo.map((m) => [`${m.marca}|${m.forma_entrega}`, m])).values()]
        .sort((a, b) => a.marca.localeCompare(b.marca) || ORDEM_FORMA.indexOf(a.forma_entrega) - ORDEM_FORMA.indexOf(b.forma_entrega));
      const marcosDe = (l) => doCiclo.filter((m) => m.marca === l.marca && m.forma_entrega === l.forma_entrega);

      const trilhas = linhas.map((l) => {
        const ms = marcosDe(l);
        const a = ms.find((m) => m.tipo_marco === INICIO);
        const b = ms.find((m) => m.tipo_marco === FIM);
        const esq = a ? pos(R.data(a.data)) : 0;
        const larg = a && b ? (pos(R.data(b.data)) - esq).toFixed(2) : 0;
        const descricao = ms.map((m) => `${R.titulo(m.tipo_marco)}: ${R.dia(m.data)}`).join('; ');
        const pontos = ms.filter((m) => m.tipo_marco !== INICIO && m.tipo_marco !== FIM).map((m) => `
          <span class="linha-tempo__marco ${m.tipo_marco.includes('VIRADA') ? 'linha-tempo__marco--virada' : 'linha-tempo__marco--aulas'}"
                data-esq="${pos(R.data(m.data))}" title="${R.esc(R.titulo(m.tipo_marco))}: ${R.esc(R.dia(m.data))}"></span>`).join('');
        return `
          <li class="linha-tempo__linha">
            <span class="linha-tempo__nome">${R.esc(R.titulo(l.marca))} <small>${R.esc(R.titulo(l.forma_entrega))}</small></span>
            <span class="linha-tempo__trilho" title="${R.esc(descricao)}">
              <span class="linha-tempo__barra" data-esq="${esq}" data-largura="${larg}"></span>
              ${pontos}
              <span class="visualmente-oculto">${R.esc(descricao)}</span>
            </span>
          </li>`;
      }).join('');

      const linhaHoje = agora >= ini && agora < fim
        ? `<span class="linha-tempo__hoje" data-esq="${pos(agora)}"><span>hoje</span></span>` : '';
      const marcos = [...new Set(doCiclo.map((m) => m.tipo_marco))];
      const data = new Map(doCiclo.map((m) => [`${m.marca}|${m.forma_entrega}|${m.tipo_marco}`, m.data]));

      return `
        <section class="bloco bloco--inteiro ciclo" aria-labelledby="ciclo-${ciclo.replace('.', '-')}">
          <div class="bloco__cabeca">
            <h3 class="bloco__titulo" id="ciclo-${ciclo.replace('.', '-')}">Ciclo ${R.esc(ciclo)}</h3>
            <span class="bloco__lado">
              <span class="rotulo">${R.esc(R.dia(min.toISOString()))} a ${R.esc(R.dia(max.toISOString()))}</span>
              <span class="status status--${situacao === 'Em andamento' ? 'publicada' : situacao === 'Futuro' ? 'implantacao' : 'analise'}"><i aria-hidden="true"></i>${situacao}</span>
            </span>
          </div>
          <div class="linha-tempo">
            <div class="linha-tempo__meses" aria-hidden="true">
              ${meses.map((m) => `<span data-esq="${pos(m)}">${R.esc(R.mesCurto(m.toISOString()))}</span>`).join('')}
            </div>
            <div class="linha-tempo__area">
              <div class="linha-tempo__sobre" aria-hidden="true">${linhaHoje}</div>
              <ol class="linha-tempo__lista">${trilhas}</ol>
            </div>
          </div>
          <details class="ciclo__tabela">
            <summary>Ver as datas em tabela</summary>
            <div class="tabela-rolagem" tabindex="0" role="region" aria-label="Datas do ciclo ${R.esc(ciclo)}">
              <table>
                <thead><tr><th scope="col">Marca</th><th scope="col">Forma de entrega</th>
                  ${marcos.map((m) => `<th scope="col" class="num">${R.esc(R.titulo(m))}</th>`).join('')}</tr></thead>
                <tbody>${linhas.map((l) => `<tr>
                  <td class="forte">${R.esc(R.titulo(l.marca))}</td>
                  <td>${R.etiquetas([l.forma_entrega])}</td>
                  ${marcos.map((m) => {
                    const iso = data.get(`${l.marca}|${l.forma_entrega}|${m}`);
                    return `<td class="num${iso && diasAte(iso) >= 0 ? ' forte' : ''}">${iso ? R.esc(R.dia(iso)) : '—'}</td>`;
                  }).join('')}
                </tr>`).join('')}</tbody>
              </table>
            </div>
          </details>
        </section>`;
    }).join(''));
  },
};
