import { rpc } from '../js/dados.js';
import * as R from '../js/render.js';

export default {
  id: 'sobreposicao',
  modulo: 'portfolio',
  titulo: 'Sobreposição',
  descricao: 'Onde o portfólio se repete: o mesmo curso em mais de uma marca, em mais de uma forma de entrega na mesma praça, e nomes parecidos que podem ser o mesmo curso.',

  montar() {
    return `
      <div id="s-kpis">${R.kpisCarregando(3)}</div>
      <div class="grade">
        ${R.secao('Entre marcas')}
        ${R.bloco({ id: 's-marcas-g', titulo: 'Cursos por combinação de marcas', largura: 'terco',
          nota: 'Este bloco ignora o filtro de marca, para haver o que comparar.', conteudo: R.areaGrafico('g-s-marcas') })}
        ${R.bloco({ id: 's-marcas', titulo: 'Cursos em mais de uma marca', largura: 'dois-tercos' })}
        ${R.secao('Na mesma praça')}
        ${R.bloco({ id: 's-praca-r', titulo: 'Praças com sobreposição de formas', largura: 'terco' })}
        ${R.bloco({ id: 's-praca', titulo: 'Mesmo curso, mais de uma forma de entrega, mesma praça', largura: 'dois-tercos' })}
        ${R.secao('Nomenclatura')}
        ${R.bloco({ id: 's-nomes', titulo: 'Nomes parecidos para revisar', largura: 'inteiro',
          nota: 'Pares sugeridos automaticamente por semelhança de texto (pg_trgm). É uma sugestão para revisão humana, não uma fusão.' })}
      </div>`;
  },

  carregar: (params) => rpc('rpc_sobreposicao', params),

  atualizar(d) {
    const pendentes = d.nomes_semelhantes.filter((p) => !p.revisado).length;
    R.preencher('s-kpis', R.kpis([
      { rotulo: 'Cursos em mais de uma marca', valor: d.entre_marcas_cursos.length },
      { rotulo: 'Cursos com formas na mesma praça', valor: d.formas_mesma_praca.length, nota: 'curso × marca × município' },
      { rotulo: 'Pares de nomes a revisar', valor: pendentes, nota: `${R.num(d.nomes_semelhantes.length)} sugeridos` },
    ]));

    const comb = d.entre_marcas_resumo;
    R.grafico('g-s-marcas', {
      rotulos: comb.map((c) => c.marcas.map(R.titulo).join(' + ')),
      series: [{
        rotulo: 'Cursos',
        dados: comb.map((c) => c.cursos),
        cor: comb.map((c) => (c.marcas.length > 1 ? R.CORES.destaque : R.CORES.tinta)),
      }],
      descricao: comb.map((c) => `${c.marcas.map(R.titulo).join(' e ')}: ${R.num(c.cursos)} cursos`).join('; '),
    });
    R.tabela('s-marcas', {
      legenda: 'Cursos oferecidos por mais de uma marca',
      linhas: d.entre_marcas_cursos,
      porPagina: 15,
      vazio: 'Nenhum curso aparece em mais de uma marca no recorte.',
      colunas: [
        { rotulo: 'Curso', classe: 'forte', html: (l) => R.esc(R.titulo(l.curso)) },
        { rotulo: 'Código', chave: 'cod', tipo: 'mono' },
        { rotulo: 'Marcas', html: (l) => R.etiquetas(l.marcas) },
      ],
    });
    R.tabela('s-praca-r', {
      legenda: 'Municípios com cursos em mais de uma forma de entrega',
      linhas: d.formas_mesma_praca_resumo,
      porPagina: 15,
      vazio: 'Sem sobreposição de formas.',
      colunas: [
        { rotulo: 'Município', classe: 'forte', html: (l) => `${R.esc(R.titulo(l.municipio))} <span class="rotulo">${R.esc(l.uf)}</span>` },
        { rotulo: 'Cursos', chave: 'cursos', tipo: 'num' },
      ],
    });
    R.tabela('s-praca', {
      legenda: 'Cursos com mais de uma forma de entrega no mesmo município',
      linhas: d.formas_mesma_praca,
      porPagina: 15,
      vazio: 'Sem sobreposição de formas.',
      colunas: [
        { rotulo: 'Município', html: (l) => `${R.esc(R.titulo(l.municipio))} <span class="rotulo">${R.esc(l.uf)}</span>` },
        { rotulo: 'Marca', html: (l) => R.esc(R.titulo(l.marca)) },
        { rotulo: 'Curso', classe: 'forte', html: (l) => R.esc(R.titulo(l.curso)) },
        { rotulo: 'Formas', html: (l) => R.etiquetas(l.formas) },
      ],
    });
    R.tabela('s-nomes', {
      legenda: 'Pares de nomes de curso semelhantes',
      linhas: d.nomes_semelhantes,
      porPagina: 20,
      vazio: 'Nenhum par acima do limiar de semelhança.',
      colunas: [
        { rotulo: 'Curso A', classe: 'forte', html: (l) => `${R.esc(R.titulo(l.curso_a))} <span class="rotulo">${R.esc(l.cod_a)} · ${R.esc(R.titulo(l.grau_a))}</span>` },
        { rotulo: 'Curso B', classe: 'forte', html: (l) => `${R.esc(R.titulo(l.curso_b))} <span class="rotulo">${R.esc(l.cod_b)} · ${R.esc(R.titulo(l.grau_b))}</span>` },
        { rotulo: 'Semelhança', html: (l) => R.barra(l.similaridade, 1, R.pct(l.similaridade)) },
        {
          rotulo: 'Situação',
          html: (l) => (l.revisado ? '<span class="etiqueta">Revisado</span>'
            : l.grau_a !== l.grau_b ? '<span class="etiqueta">Grau diferente</span>'
              : '<span class="etiqueta etiqueta--destaque">A revisar</span>'),
        },
      ],
    });
  },
};
