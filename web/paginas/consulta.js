import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

export default {
  id: 'consulta',
  modulo: 'portfolio',
  titulo: 'Consulta',
  descricao: 'Ficha do curso e ficha da unidade. Procure pelo nome (aceita parte do nome e erros de acento).',
  filtros: [],
  extras: { q: '', curso: '', unidade: '' },

  montar(estado) {
    return `
      <form class="busca" role="search" id="q-form">
        <label for="q-texto" class="visualmente-oculto">Procurar curso, unidade ou polo</label>
        <input id="q-texto" type="search" autocomplete="off" placeholder="Curso, unidade ou município…" value="${R.esc(estado.extras.q)}">
      </form>
      <div class="grade">
        <section class="bloco bloco--terco" aria-labelledby="q-res-titulo">
          <div class="bloco__cabeca"><h2 class="bloco__titulo" id="q-res-titulo">Resultados</h2><span class="rotulo" data-contagem="q-res"></span></div>
          <div id="q-res"></div>
        </section>
        <section class="bloco bloco--dois-tercos" aria-live="polite" id="q-ficha"></section>
      </div>`;
  },

  async carregar(_params, estado) {
    const { q, curso, unidade } = estado.extras;
    const [busca, ficha] = await Promise.all([
      q.trim().length >= 2 ? rpc('rpc_busca', { p_texto: q }) : null,
      curso ? rpc('rpc_ficha_curso', { p_cod_curso_mestre: Number(curso) })
        : unidade ? rpc('rpc_ficha_unidade', { p_cod_unidade: Number(unidade) }) : null,
    ]);
    return { busca, ficha, tipo: curso ? 'curso' : unidade ? 'unidade' : null };
  },

  atualizar(d, estado, ctx) {
    const campo = document.getElementById('q-texto');
    if (!campo.dataset.ligado) {
      campo.dataset.ligado = '1';
      // Debounce: aplicarFiltros espera ~250 ms sem digitação antes de consultar.
      campo.addEventListener('input', () => ctx.mudarExtra('q', campo.value, { imediato: false }));
      document.getElementById('q-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        ctx.mudarExtra('q', campo.value);
      });
      document.getElementById('q-res').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-abrir]');
        if (!b) return;
        const [tipo, cod] = b.dataset.abrir.split(':');
        estado.extras.curso = tipo === 'curso' ? cod : '';
        estado.extras.unidade = tipo === 'unidade' ? cod : '';
        ctx.mudarExtra(tipo, cod);
      });
      document.getElementById('q-ficha').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-abrir]');
        if (!b) return;
        const [tipo, cod] = b.dataset.abrir.split(':');
        estado.extras.curso = tipo === 'curso' ? cod : '';
        estado.extras.unidade = tipo === 'unidade' ? cod : '';
        ctx.mudarExtra(tipo, cod);
        document.getElementById('q-ficha').scrollIntoView({ block: 'start', behavior: R.reduzMovimento.matches ? 'auto' : 'smooth' });
      });
      if (!campo.value) campo.focus();
    }

    // Resultados
    const b = d.busca;
    const atual = `${d.tipo}:${estado.extras[d.tipo] || ''}`;
    let html;
    if (!b) {
      html = R.vazio('Digite ao menos 2 letras.', '');
    } else {
      const grupos = [
        ['Cursos', b.cursos.map((c) => ({ chave: `curso:${c.cod}`, nome: R.titulo(c.nome), nota: `${R.titulo(c.grau)} · ${R.titulo(c.area)}` }))],
        ['Unidades', b.unidades.map((u) => ({ chave: `unidade:${u.cod}`, nome: R.titulo(u.nome), nota: `${R.titulo(u.municipio)} ${u.uf}` }))],
        ['Polos', b.polos.map((p) => ({ chave: `unidade:${p.cod_unidade}`, nome: R.titulo(p.nome), nota: 'abre a unidade-mãe' }))],
      ].filter(([, itens]) => itens.length);
      html = grupos.length ? grupos.map(([nome, itens]) => `
        <p class="rotulo">${nome}</p>
        <ul class="resultados">${itens.map((i) => `
          <li><button type="button" data-abrir="${i.chave}" aria-pressed="${i.chave === atual}">
            <span>${R.esc(i.nome)}</span><span class="rotulo">${R.esc(i.nota)}</span></button></li>`).join('')}
        </ul>`).join('<br>') : R.vazio('Nada encontrado.', ' Tente outra parte do nome.');
      R.contagem('q-res', `${R.num(b.cursos.length + b.unidades.length + b.polos.length)}`);
    }
    R.preencher('q-res', html);

    // Ficha
    const f = d.ficha;
    const ficha = document.getElementById('q-ficha');
    if (!f) {
      ficha.innerHTML = `<div class="bloco__cabeca"><h2 class="bloco__titulo">Ficha</h2></div>
        ${R.vazio('Escolha um curso ou uma unidade.', ' A ficha mostra onde o curso existe, em que formas de entrega, códigos, formas de ingresso e lançamentos previstos.')}`;
      return;
    }
    if (d.tipo === 'curso') fichaCurso(ficha, f);
    else fichaUnidade(ficha, f);
  },
};

function fichaCurso(el, f) {
  const c = f.curso;
  el.innerHTML = `
    <div class="bloco__cabeca">
      <h2 class="bloco__titulo">${R.esc(R.titulo(c.nome))}</h2>
      <span class="rotulo">Curso mestre ${R.esc(c.cod)} · ${R.esc(R.titulo(c.grau))} · ${R.esc(R.titulo(c.area))}</span>
    </div>
    ${R.kpis([
      { rotulo: 'SKUs ativos', valor: f.kpis.skus },
      { rotulo: 'Unidades', valor: f.kpis.unidades },
      { rotulo: 'Polos', valor: f.kpis.polos },
      { rotulo: 'Marcas', valor: f.kpis.marcas },
    ])}
    <div class="grade">
      ${R.bloco({ id: 'fc-oferta', titulo: 'Oferta por marca e forma', largura: 'inteiro' })}
      ${R.bloco({ id: 'fc-unidades', titulo: 'Onde existe', largura: 'inteiro' })}
      ${R.bloco({ id: 'fc-codigos', titulo: 'Códigos originais' })}
      ${R.bloco({ id: 'fc-fdi', titulo: 'Formas de ingresso' })}
      ${R.bloco({ id: 'fc-sol', titulo: 'Solicitações no PortFlow', largura: 'inteiro' })}
    </div>`;
  R.tabela('fc-oferta', {
    legenda: 'Oferta do curso por marca e forma de entrega', linhas: f.oferta, vazio: 'O curso não tem SKU ativo.',
    colunas: [
      { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
      { rotulo: 'Forma de entrega', html: (l) => R.etiquetas([l.forma_entrega]) },
      { rotulo: 'Unidades', chave: 'unidades', tipo: 'num' },
      { rotulo: 'SKUs', chave: 'skus', tipo: 'num' },
    ],
  });
  R.tabela('fc-unidades', {
    legenda: 'Unidades que oferecem o curso', linhas: f.unidades, porPagina: 20, vazio: 'Nenhuma unidade.',
    colunas: [
      { rotulo: 'Unidade', classe: 'forte', html: (l) => `<button type="button" class="link-acao" data-abrir="unidade:${l.cod_unidade}">${R.esc(R.titulo(l.unidade))}</button>` },
      { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
      { rotulo: 'Formas', html: (l) => R.etiquetas(l.formas) },
      { rotulo: 'Polos', chave: 'polos', tipo: 'num' },
    ],
  });
  R.tabela('fc-codigos', {
    legenda: 'Códigos originais do curso', linhas: f.codigos, porPagina: 12,
    colunas: [
      { rotulo: 'Código', chave: 'cod_curso_original', tipo: 'mono' },
      { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
      { rotulo: 'Forma', html: (l) => R.etiquetas([l.forma_entrega]) },
    ],
  });
  R.tabela('fc-fdi', {
    legenda: 'Formas de ingresso do curso', linhas: f.fdi, porPagina: 12, vazio: 'Sem formas de ingresso cadastradas.',
    colunas: [
      { rotulo: 'Marca · forma', html: (l) => `${R.esc(R.titulo(l.marca))} · ${R.esc(R.titulo(l.forma_entrega))}` },
      { rotulo: 'Formas de ingresso', html: (l) => R.etiquetas(l.formas_ingresso) },
    ],
  });
  R.tabela('fc-sol', {
    legenda: 'Solicitações do curso no PortFlow', linhas: f.solicitacoes, vazio: 'Nenhuma solicitação para este curso.',
    colunas: [
      { rotulo: 'ID PortFlow', chave: 'id_portflow', tipo: 'mono' },
      { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
      { rotulo: 'Forma', html: (l) => R.etiquetas([l.forma_entrega]) },
      { rotulo: 'Tipo', html: (l) => R.esc(R.titulo(l.tipo_demanda)) },
      { rotulo: 'Mês previsto', html: (l) => R.esc(R.mesCurto(l.mes_previsto)) },
      { rotulo: 'Status', html: (l) => R.etiquetas([l.status]) },
    ],
  });
}

function fichaUnidade(el, f) {
  const u = f.unidade;
  el.innerHTML = `
    <div class="bloco__cabeca">
      <h2 class="bloco__titulo">${R.esc(R.titulo(u.nome))}</h2>
      <span class="rotulo">Unidade ${R.esc(u.cod)} · ${R.esc(R.titulo(u.municipio))} ${R.esc(u.uf)} · ${R.esc(R.titulo(u.regiao))} · cluster ${R.esc(R.titulo(u.cluster))}</span>
    </div>
    ${R.kpis([
      { rotulo: 'Cursos', valor: f.kpis.cursos },
      { rotulo: 'SKUs ativos', valor: f.kpis.skus },
      { rotulo: 'Polos', valor: f.kpis.polos },
      { rotulo: 'Formas de entrega', valor: f.kpis.formas },
    ])}
    <div class="grade">
      ${R.bloco({ id: 'fu-cursos', titulo: 'Cursos', largura: 'inteiro' })}
      ${R.bloco({ id: 'fu-polos', titulo: 'Polos vinculados', largura: 'dois-tercos' })}
      ${R.bloco({ id: 'fu-viz', titulo: 'Unidades vizinhas', largura: 'terco' })}
    </div>`;
  R.tabela('fu-cursos', {
    legenda: 'Cursos oferecidos pela unidade', linhas: f.cursos, porPagina: 25,
    colunas: [
      { rotulo: 'Curso', classe: 'forte', html: (l) => `<button type="button" class="link-acao" data-abrir="curso:${l.cod}">${R.esc(R.titulo(l.curso))}</button>` },
      { rotulo: 'Área', html: (l) => R.esc(R.titulo(l.area)) },
      { rotulo: 'Grau', html: (l) => R.esc(R.titulo(l.grau)) },
      { rotulo: 'Formas', html: (l) => R.etiquetas(l.formas) },
    ],
  });
  R.tabela('fu-polos', {
    legenda: 'Polos da unidade', linhas: f.polos, vazio: 'Sem polos vinculados.',
    colunas: [
      { rotulo: 'Polo', classe: 'forte', html: (l) => R.esc(R.titulo(l.polo)) },
      { rotulo: 'Município', html: (l) => R.esc(R.titulo(l.municipio)) },
      { rotulo: 'Tipologia', html: (l) => R.etiquetas([l.tipologia]) },
      { rotulo: 'Operação', html: (l) => R.etiquetas([l.tipo_operacao]) },
      { rotulo: 'SKUs', chave: 'skus', tipo: 'num' },
    ],
  });
  R.tabela('fu-viz', {
    legenda: 'Unidades vizinhas', linhas: f.vizinhas, vazio: 'Nenhuma vizinha no critério atual.',
    colunas: [
      { rotulo: 'Unidade', html: (l) => `<button type="button" class="link-acao" data-abrir="unidade:${l.cod_unidade}">${R.esc(R.titulo(l.unidade))}</button>` },
      { rotulo: 'Distância', tipo: 'num', html: (l) => (l.mesmo_municipio ? 'mesmo município' : `${R.dec(l.distancia_km)} km`) },
    ],
  });
}
