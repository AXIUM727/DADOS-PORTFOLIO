import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

const lerSelecao = (estado) => (estado.extras.comparar || '').split(',').filter(Boolean);

export default {
  id: 'comparacao',
  modulo: 'portfolio',
  titulo: 'Comparação',
  descricao: 'Unidades lado a lado, polos da mesma tipologia, clusters por porte e cursos que as unidades vizinhas oferecem e a unidade não.',
  extras: { comparar: '' },

  montar() {
    return `
      <div id="cp-kpis">${R.kpisCarregando(4)}</div>
      <div class="grade">
        ${R.secao('Escolha as unidades')}
        ${R.bloco({ id: 'cp-unidades', titulo: 'Unidades', largura: 'inteiro',
          nota: 'Marque as unidades para comparar os cursos lado a lado. Sem marcação, a comparação usa todas as unidades do recorte.' })}
        ${R.secao('Comparação')}
        ${R.bloco({ id: 'cp-cursos', titulo: 'Cursos nas unidades selecionadas', largura: 'inteiro' })}
        ${R.bloco({ id: 'cp-cluster', titulo: 'Por cluster', largura: 'terco',
          nota: 'Cluster por porte (critério em validação: faixas de SKUs ativos).' })}
        ${R.bloco({ id: 'cp-lacunas', titulo: 'Lacunas de vizinhança', largura: 'dois-tercos',
          nota: 'Cursos que unidades vizinhas da mesma marca oferecem e a unidade não. Vizinhança: mesmo município ou até o raio configurado.' })}
        ${R.bloco({ id: 'cp-polos', titulo: 'Polos da mesma tipologia', largura: 'inteiro' })}
      </div>`;
  },

  carregar(params, estado) {
    const sel = lerSelecao(estado);
    return rpc('rpc_comparacao', { ...params, p_comparar: sel.length ? sel : null });
  },

  atualizar(d, estado, ctx) {
    const sel = new Set(lerSelecao(estado));
    const cs = d.cursos_selecao;
    R.preencher('cp-kpis', R.kpis([
      { rotulo: 'Unidades comparadas', valor: cs.total_unidades, nota: sel.size ? 'selecionadas' : 'todas do recorte' },
      { rotulo: 'Cursos em comum', valor: cs.comuns_a_todas, nota: 'presentes em todas' },
      { rotulo: 'Cursos exclusivos', valor: cs.exclusivos, nota: 'em uma só unidade' },
      { rotulo: 'Lacunas de vizinhança', valor: d.lacunas_vizinhanca.filter((l) => !sel.size || sel.has(String(l.cod_unidade))).length },
    ]));

    const unidades = d.unidades;
    const nome = new Map(unidades.map((u) => [u.cod_unidade, R.titulo(u.unidade)]));
    R.tabela('cp-unidades', {
      legenda: 'Unidades do recorte',
      linhas: unidades,
      porPagina: 25,
      colunas: [
        {
          rotulo: 'Comparar',
          exportar: false,
          html: (l) => `<input type="checkbox" data-comparar="${l.cod_unidade}" aria-label="Comparar ${R.esc(R.titulo(l.unidade))}"${sel.has(String(l.cod_unidade)) ? ' checked' : ''}>`,
        },
        { rotulo: 'Unidade', classe: 'forte', html: (l) => R.esc(R.titulo(l.unidade)) },
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Cluster', html: (l) => R.etiquetas([l.cluster]) },
        { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
        { rotulo: 'SKUs', chave: 'skus', tipo: 'num' },
        { rotulo: 'Formas', chave: 'formas', tipo: 'num' },
        { rotulo: 'Polos', chave: 'polos', tipo: 'num' },
      ],
    });
    document.getElementById('cp-unidades').onchange = (ev) => {
      const caixa = ev.target.closest('[data-comparar]');
      if (!caixa) return;
      const atual = new Set(lerSelecao(estado));
      if (caixa.checked) atual.add(caixa.dataset.comparar);
      else atual.delete(caixa.dataset.comparar);
      ctx.mudarExtra('comparar', [...atual].join(','), { imediato: false });
    };

    // Presença dos cursos nas unidades selecionadas (até 8 colunas para caber)
    const colunasSel = (sel.size ? [...sel].map(Number) : unidades.map((u) => u.cod_unidade)).slice(0, 8);
    R.contagem('cp-cursos', `${R.num(cs.lista.length)} cursos${colunasSel.length < cs.total_unidades ? ` · mostrando ${colunasSel.length} unidades` : ''}`);
    R.tabela('cp-cursos', {
      legenda: 'Presença de cada curso nas unidades comparadas',
      empilhar: false,
      linhas: cs.lista,
      porPagina: 30,
      colunas: [
        { rotulo: 'Curso', classe: 'forte', html: (l) => R.esc(R.titulo(l.curso)) },
        { rotulo: 'Em', tipo: 'num', html: (l) => `${l.unidades.length}/${cs.total_unidades}` },
        ...colunasSel.map((cod) => ({
          rotulo: (nome.get(cod) || String(cod)).replace(/^(Estácio|Wyden)\s+/, ''),
          html: (l) => (l.unidades.includes(cod) ? '<span class="c n5">●</span>' : '<span class="c n0">·</span>'),
        })),
      ],
    });
    document.getElementById('cp-cursos').classList.add('calor');

    R.tabela('cp-cluster', {
      legenda: 'Médias por cluster',
      linhas: d.por_cluster,
      colunas: [
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Cluster', html: (l) => R.etiquetas([l.cluster]) },
        { rotulo: 'Unid.', chave: 'unidades', tipo: 'num' },
        { rotulo: 'Cursos', tipo: 'num', html: (l) => R.dec(l.media_cursos) },
        { rotulo: 'SKUs', tipo: 'num', html: (l) => R.dec(l.media_skus) },
      ],
    });

    const lacunas = d.lacunas_vizinhanca.filter((l) => !sel.size || sel.has(String(l.cod_unidade)));
    R.tabela('cp-lacunas', {
      legenda: 'Cursos oferecidos por vizinhas e ausentes na unidade',
      linhas: lacunas,
      porPagina: 15,
      vazio: 'Nenhuma lacuna: ou não há vizinhas no critério atual, ou as vizinhas não têm cursos a mais.',
      colunas: [
        { rotulo: 'Unidade', html: (l) => R.esc(nome.get(l.cod_unidade) || l.cod_unidade) },
        { rotulo: 'Curso ausente', classe: 'forte', html: (l) => R.esc(R.titulo(l.curso)) },
        { rotulo: 'Vizinhas que oferecem', chave: 'vizinhas_que_oferecem', tipo: 'num' },
      ],
    });

    const polos = d.polos_por_tipologia.flatMap((t) => t.polos.map((p) => ({ ...p, tipologia: t.tipologia, media: t.media_cursos })));
    R.tabela('cp-polos', {
      legenda: 'Polos comparados dentro da tipologia',
      linhas: polos,
      porPagina: 20,
      vazio: 'Nenhum polo no recorte.',
      colunas: [
        { rotulo: 'Tipologia', html: (l) => R.etiquetas([l.tipologia]) },
        { rotulo: 'Polo', classe: 'forte', html: (l) => R.esc(R.titulo(l.polo)) },
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
        { rotulo: 'Média da tipologia', tipo: 'num', html: (l) => R.dec(l.media) },
        { rotulo: 'Diferença', tipo: 'num', html: (l) => { const v = l.cursos - l.media; return `<span${v < 0 ? ' class="negativo"' : ''}>${v > 0 ? '+' : v < 0 ? '−' : ''}${R.dec(Math.abs(v))}</span>`; } },
        { rotulo: 'SKUs', chave: 'skus', tipo: 'num' },
      ],
    });
  },
};
