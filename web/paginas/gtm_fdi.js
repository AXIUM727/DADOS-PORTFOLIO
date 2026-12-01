import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

export default {
  id: 'fdi',
  modulo: 'gtm',
  titulo: 'FDI · formas de ingresso',
  descricao: 'Formas de ingresso disponíveis para cada curso ativo, por marca e forma de entrega. (Significado e origem do FDI ainda em confirmação.)',
  filtros: ['marca', 'forma_entrega', 'area', 'grau'],
  extras: { q: '' },

  montar() {
    return `
      <div id="f-kpis">${R.kpisCarregando(4)}</div>
      <div class="grade">
        ${R.secao('Visão geral')}
        ${R.bloco({ id: 'f-resumo', titulo: 'Cobertura de cada forma de ingresso', largura: 'dois-tercos',
          nota: 'Em quantas das ofertas ativas cada forma de ingresso está disponível.', conteudo: R.areaGrafico('g-f-resumo') })}
        ${R.bloco({ id: 'f-qtd', titulo: 'Formas por oferta', largura: 'terco',
          nota: 'Quantas formas de ingresso cada oferta tem.', conteudo: R.areaGrafico('g-f-qtd') })}
        ${R.secao('Curso a curso')}
        <section class="bloco bloco--inteiro" aria-labelledby="f-matriz-titulo">
          <div class="bloco__cabeca">
            <h3 class="bloco__titulo" id="f-matriz-titulo">Curso × forma de ingresso</h3>
            <span class="bloco__lado"><span class="rotulo" data-contagem="f-matriz"></span></span>
          </div>
          <form class="busca busca--compacta" role="search" id="f-form">
            <label for="f-texto" class="visualmente-oculto">Procurar curso</label>
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3.5 3.5"/></svg>
            <input id="f-texto" type="search" autocomplete="off" placeholder="Procurar curso…">
          </form>
          <p class="legenda-pontos"><span class="ponto-fdi ponto-fdi--sim" aria-hidden="true"></span> disponível
            <span class="ponto-fdi ponto-fdi--nao" aria-hidden="true"></span> não disponível</p>
          <div id="f-matriz"></div>
        </section>
      </div>`;
  },

  carregar(params, estado) {
    const { p_marca, p_forma_entrega, p_area, p_grau } = params;
    return rpc('rpc_gtm_fdi', { p_marca, p_forma_entrega, p_area, p_grau, p_texto: estado.extras.q || null });
  },

  atualizar(d, estado, ctx) {
    const campo = document.getElementById('f-texto');
    if (!campo.dataset.ligado) {
      campo.dataset.ligado = '1';
      campo.value = estado.extras.q;
      campo.addEventListener('input', () => ctx.mudarExtra('q', campo.value, { imediato: false }));
      document.getElementById('f-form').addEventListener('submit', (ev) => ev.preventDefault());
    }
    const total = d.cursos.length;
    const fis = d.formas_ingresso;
    const completas = d.cursos.filter((c) => c.formas_ingresso.length === fis.length).length;
    const enem = d.resumo.find((r) => r.forma_ingresso === 'ENEM')?.cursos ?? 0;
    R.preencher('f-kpis', R.kpis([
      { rotulo: 'Ofertas ativas', valor: total, nota: 'curso × marca × forma' },
      { rotulo: 'Com todas as formas', valor: total ? completas / total : null, formato: 'pct', nota: `${R.num(completas)} ofertas com as ${fis.length} formas` },
      { rotulo: 'Aceitam ENEM', valor: total ? enem / total : null, formato: 'pct', nota: `${R.num(enem)} ofertas` },
      { rotulo: 'Sem FDI cadastrada', valor: d.sem_fdi, nota: d.sem_fdi ? 'precisa de atenção' : 'todas com FDI', notaClasse: d.sem_fdi ? 'negativo' : '' },
    ]));

    const res = [...d.resumo].sort((a, b) => b.cursos - a.cursos);
    R.grafico('g-f-resumo', {
      rotulos: res.map((r) => R.titulo(r.forma_ingresso)),
      series: [{
        rotulo: 'Cobertura',
        dados: res.map((r) => (total ? (r.cursos / total) * 100 : 0)),
        cor: res.map((_, i) => (i === 0 ? R.CORES.destaque : R.CORES.tinta)),
      }],
      opcoes: {
        indexAxis: 'y',
        scales: { x: { max: 100, grid: { display: true }, ticks: { callback: (v) => `${v}%` } }, y: { grid: { display: false } } },
        plugins: { tooltip: { callbacks: { label: (c) => ` ${R.dec(c.parsed.x)}% · ${R.num(res[c.dataIndex].cursos)} de ${R.num(total)} ofertas` } } },
      },
      descricao: res.map((r) => `${R.titulo(r.forma_ingresso)}: ${R.pct(total ? r.cursos / total : 0)}`).join('; '),
    });

    // distribuição: quantas ofertas têm 1, 2, … N formas de ingresso
    const contagem = Array.from({ length: fis.length + 1 }, (_, n) => d.cursos.filter((c) => c.formas_ingresso.length === n).length);
    const faixas = contagem.map((n, i) => ({ i, n })).filter((x) => x.n > 0);
    const tons = [R.CORES.cinzaClaro, R.CORES.cinza, R.CORES.azulEscuro, R.CORES.azulClaro, R.CORES.tinta, R.CORES.destaque];
    R.grafico('g-f-qtd', {
      tipo: 'doughnut',
      rotulos: faixas.map((x) => (x.i === 1 ? '1 forma' : `${x.i} formas`)),
      series: [{ rotulo: 'Ofertas', dados: faixas.map((x) => x.n), cor: faixas.map((x) => tons[Math.min(x.i, tons.length - 1)]) }],
      opcoes: { cutout: '64%', plugins: { legend: { display: true, position: 'bottom' } } },
      descricao: faixas.map((x) => `${x.i} formas: ${x.n} ofertas`).join('; '),
    });

    R.contagem('f-matriz', `${R.num(total)} ofertas`);
    R.tabela('f-matriz', {
      legenda: 'Formas de ingresso por curso',
      empilhar: false,
      linhas: d.cursos,
      porPagina: 30,
      vazio: 'Nenhum curso ativo neste recorte.',
      colunas: [
        { rotulo: 'Curso', valor: (l) => R.titulo(l.curso), html: (l) => `<span class="celula-curso">${R.esc(R.titulo(l.curso))}</span><span class="celula-meta">${R.esc(R.titulo(l.grau))}</span>` },
        { rotulo: 'Marca', chave: 'marca', valor: (l) => R.titulo(l.marca), html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Forma de entrega', valor: (l) => R.titulo(l.forma_entrega), html: (l) => R.etiquetas([l.forma_entrega]) },
        ...fis.map((fi) => ({
          rotulo: R.titulo(fi),
          classe: 'centro',
          valor: (l) => (l.formas_ingresso.includes(fi) ? 'Sim' : 'Não'),
          html: (l) => (l.formas_ingresso.includes(fi)
            ? '<span class="ponto-fdi ponto-fdi--sim"></span><span class="visualmente-oculto">disponível</span>'
            : '<span class="ponto-fdi ponto-fdi--nao"></span><span class="visualmente-oculto">não disponível</span>'),
        })),
        { rotulo: 'Total', tipo: 'num', valor: (l) => l.formas_ingresso.length, html: (l) => `<b>${l.formas_ingresso.length}</b>/${fis.length}` },
      ],
    });
    document.getElementById('f-matriz').classList.add('matriz-pontos');
  },
};
