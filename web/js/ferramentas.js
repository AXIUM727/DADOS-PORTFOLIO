// Ferramentas da interface: exportar dados, ampliar gráfico e trocar o tema.
// Usa os três blocos (dados, filtros, render) e o gerador de arquivos.

import { rpcPaginado } from './dados.js';
import { estado, parametros, MODULOS, aplicarFiltros, ultimosDados } from './filtros.js';
import * as R from './render.js';
import { baixar, baixarBlob, paraNumero } from './exportar.js';
import { paginaPorId } from '../paginas/index.js';

// ─── Diálogo único reaproveitado ───────────────────────────────────────
function dialogo() {
  let d = document.getElementById('dialogo');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'dialogo';
    d.className = 'dialogo';
    d.setAttribute('aria-labelledby', 'dialogo-titulo');
    document.body.append(d);
    // clique no fundo escuro fecha
    d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); });
    d.addEventListener('close', () => {
      d.querySelector('canvas')?.remove(); // libera o gráfico ampliado
      R.liberarGraficos();
      d.innerHTML = '';
    });
  }
  return d;
}

const cabecalhoDialogo = (titulo, subtitulo = '') => `
  <header class="dialogo__cabeca">
    <div>
      <h2 class="dialogo__titulo" id="dialogo-titulo">${R.esc(titulo)}</h2>
      ${subtitulo ? `<p class="rotulo">${R.esc(subtitulo)}</p>` : ''}
    </div>
    <button type="button" class="dialogo__fechar" data-fechar-dialogo aria-label="Fechar">✕</button>
  </header>`;

document.addEventListener('click', (ev) => {
  if (ev.target.closest('[data-fechar-dialogo]')) document.getElementById('dialogo')?.close();
});

// Resumo do recorte atual ("Estácio · EAD") para mostrar no diálogo.
const recorteAtual = () => document.querySelector('[data-recorte]')?.textContent || 'Sem filtros';

// ─── Exportação ────────────────────────────────────────────────────────
const COLUNAS_SKU = [
  ['cod_sku', 'Código do SKU'], ['cod_curso_mestre', 'Código do curso mestre'], ['curso', 'Curso'],
  ['area_conhecimento', 'Área do conhecimento'], ['grau', 'Grau'], ['marca', 'Marca'],
  ['forma_entrega', 'Forma de entrega'], ['cod_unidade', 'Código da unidade'], ['unidade', 'Unidade'],
  ['cluster', 'Cluster'], ['cod_polo', 'Código do polo'], ['polo', 'Polo'], ['tipologia', 'Tipologia de polo'],
  ['tipo_operacao', 'Tipo de operação'], ['regiao', 'Região'], ['uf', 'UF'], ['municipio', 'Município'],
  ['ativo', 'Ativo'], ['data_inicio', 'Data de início'], ['data_fim', 'Data de fim'],
  ['classificacao_lancamento', 'Classificação do lançamento'],
];
const COLUNAS_SOLICITACAO = [
  ['id_portflow', 'ID PortFlow'], ['id_pai', 'ID principal (pai)'], ['cod_curso_mestre', 'Código do curso mestre'],
  ['curso', 'Curso'], ['area_conhecimento', 'Área do conhecimento'], ['grau', 'Grau'], ['marca', 'Marca'],
  ['forma_entrega', 'Forma de entrega'], ['tipo_demanda', 'Tipo de demanda'], ['mes_previsto', 'Mês previsto'],
  ['data_prevista_subida', 'Subida prevista'], ['status', 'Status'], ['etapa_atual', 'Etapa atual'],
];
// Colunas com texto padronizado em maiúsculas que ficam melhores em "Título".
const EM_TITULO = new Set(['curso', 'area_conhecimento', 'grau', 'marca', 'forma_entrega', 'unidade', 'cluster', 'polo',
  'tipologia', 'tipo_operacao', 'regiao', 'municipio', 'classificacao_lancamento', 'tipo_demanda', 'status', 'etapa_atual']);

function valorDaBase(chave, v) {
  if (v == null) return null;
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return R.data(v);
  if (EM_TITULO.has(chave)) return R.titulo(v);
  return v;
}

function fontesDeExportacao() {
  const pagina = paginaPorId(estado.pagina);
  const fontes = [];

  // 1. Base detalhada do módulo, com os filtros globais aplicados
  if (pagina.modulo === 'portfolio') {
    fontes.push({
      id: 'base-skus',
      titulo: 'Base detalhada de SKUs',
      descricao: 'Um SKU por linha, com todos os filtros atuais. Ideal para análises próprias.',
      colunas: COLUNAS_SKU,
      opcaoInativos: true,
      async obter({ inativos, aoProgresso }) {
        const p = { ...parametros(MODULOS.portfolio.filtros), p_somente_ativos: !inativos };
        return rpcPaginado('rpc_exportar_skus', p, { aoProgresso });
      },
    });
  } else {
    fontes.push({
      id: 'base-solicitacoes',
      titulo: 'Base de solicitações',
      descricao: 'Uma solicitação (ID ou sub-ID do PortFlow) por linha, com os filtros atuais.',
      colunas: COLUNAS_SOLICITACAO,
      async obter({ aoProgresso }) {
        return rpcPaginado('rpc_exportar_solicitacoes', parametros(MODULOS.gtm.filtros), { aoProgresso });
      },
    });
  }

  // 2. Tabelas que estão na página agora
  for (const t of R.tabelasDaPagina()) {
    fontes.push({
      id: `tabela:${t.id}`,
      titulo: t.titulo,
      descricao: `Tabela desta página · ${R.num(t.linhas.length)} linhas`,
      colunas: t.colunas.map((c, i) => [String(i), c.rotulo]),
      tabela: t,
    });
  }

  // 3. Conjuntos extras que a página declara (ex.: calendário)
  for (const extra of pagina.exportaveis?.(ultimosDados()) || []) {
    fontes.push({
      id: `extra:${extra.titulo}`,
      titulo: extra.titulo,
      descricao: `Dados desta página · ${R.num(extra.linhas.length)} linhas`,
      colunas: extra.colunas.map((c, i) => [String(i), c]),
      linhasProntas: extra.linhas,
    });
  }
  return fontes;
}

export function abrirExportacao() {
  const d = dialogo();
  const fontes = fontesDeExportacao();
  const formatoSalvo = localStorage.getItem('portfolio-formato') || 'xlsx';
  const pagina = paginaPorId(estado.pagina);

  d.innerHTML = `
    <form class="dialogo__corpo" id="form-exportar">
      ${cabecalhoDialogo('Exportar dados', `${pagina.titulo} · ${recorteAtual()}`)}
      <div class="dialogo__conteudo exportar">
        <fieldset class="exportar__grupo">
          <legend class="exportar__legenda"><span class="exportar__passo">1</span> O que exportar</legend>
          <div class="exportar__fontes">
            ${fontes.map((f, i) => `
              <label class="opcao-cartao">
                <input type="radio" name="fonte" value="${R.esc(f.id)}"${i === 0 ? ' checked' : ''}>
                <span><strong>${R.esc(f.titulo)}</strong><small>${R.esc(f.descricao)}</small></span>
              </label>`).join('')}
          </div>
        </fieldset>
        <fieldset class="exportar__grupo">
          <legend class="exportar__legenda"><span class="exportar__passo">2</span> Colunas</legend>
          <div class="exportar__atalhos">
            <button type="button" class="link-acao" data-colunas="todas">Marcar todas</button>
            <button type="button" class="link-acao" data-colunas="nenhuma">Desmarcar todas</button>
            <span class="rotulo" id="exportar-qtd-colunas"></span>
          </div>
          <div class="exportar__colunas" id="exportar-colunas"></div>
          <label class="exportar__extra" id="exportar-inativos" hidden>
            <input type="checkbox" name="inativos"> Incluir SKUs inativos (encerrados)
          </label>
        </fieldset>
        <fieldset class="exportar__grupo">
          <legend class="exportar__legenda"><span class="exportar__passo">3</span> Formato</legend>
          <div class="exportar__formatos">
            <label class="opcao-cartao opcao-cartao--compacta">
              <input type="radio" name="formato" value="xlsx"${formatoSalvo === 'xlsx' ? ' checked' : ''}>
              <span><strong>Excel</strong><small>.xlsx com cabeçalho fixo e filtro</small></span>
            </label>
            <label class="opcao-cartao opcao-cartao--compacta">
              <input type="radio" name="formato" value="csv"${formatoSalvo === 'csv' ? ' checked' : ''}>
              <span><strong>CSV</strong><small>separado por ponto e vírgula</small></span>
            </label>
          </div>
        </fieldset>
      </div>
      <footer class="dialogo__rodape">
        <p class="rotulo" id="exportar-status" role="status" aria-live="polite"></p>
        <button type="button" class="botao botao--fantasma" data-fechar-dialogo>Cancelar</button>
        <button type="submit" class="botao">Baixar arquivo</button>
      </footer>
    </form>`;

  const form = d.querySelector('#form-exportar');
  const fonteAtual = () => fontes.find((f) => f.id === form.fonte.value);
  const caixas = () => [...form.querySelectorAll('#exportar-colunas input')];
  const contar = () => {
    const n = caixas().filter((c) => c.checked).length;
    form.querySelector('#exportar-qtd-colunas').textContent = `${n} de ${caixas().length} colunas`;
  };
  const desenharColunas = () => {
    const f = fonteAtual();
    form.querySelector('#exportar-colunas').innerHTML = f.colunas.map(([chave, rotulo]) => `
      <label class="exportar__coluna"><input type="checkbox" value="${R.esc(chave)}" checked> ${R.esc(rotulo)}</label>`).join('');
    form.querySelector('#exportar-inativos').hidden = !f.opcaoInativos;
    contar();
  };
  desenharColunas();

  form.addEventListener('change', (ev) => {
    if (ev.target.name === 'fonte') desenharColunas();
    else contar();
  });
  form.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-colunas]');
    if (!b) return;
    caixas().forEach((c) => { c.checked = b.dataset.colunas === 'todas'; });
    contar();
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = fonteAtual();
    const escolhidas = caixas().filter((c) => c.checked).map((c) => c.value);
    const status = form.querySelector('#exportar-status');
    if (!escolhidas.length) {
      status.textContent = 'Escolha ao menos uma coluna.';
      return;
    }
    const formato = form.formato.value;
    localStorage.setItem('portfolio-formato', formato);
    const botao = form.querySelector('button[type=submit]');
    botao.disabled = true;
    try {
      let colunas;
      let linhas;
      if (f.tabela) {
        const cols = escolhidas.map((i) => f.tabela.colunas[Number(i)]);
        colunas = cols.map((c) => ({ rotulo: c.rotulo }));
        linhas = f.tabela.linhas.map((l) => cols.map((c) => paraNumero(R.valorBruto(c, l))));
      } else if (f.linhasProntas) {
        colunas = escolhidas.map((i) => ({ rotulo: f.colunas[Number(i)][1] }));
        linhas = f.linhasProntas.map((l) => escolhidas.map((i) => l[Number(i)]));
      } else {
        status.textContent = 'Buscando dados…';
        const brutas = await f.obter({
          inativos: form.inativos?.checked,
          aoProgresso: (n) => { status.textContent = `Buscando dados… ${R.num(n)} linhas`; },
        });
        const mapa = new Map(f.colunas);
        colunas = escolhidas.map((ch) => ({ rotulo: mapa.get(ch) }));
        linhas = brutas.map((l) => escolhidas.map((ch) => valorDaBase(ch, l[ch])));
      }
      if (!linhas.length) {
        status.textContent = 'Nada para exportar com os filtros atuais.';
        return;
      }
      status.textContent = `Gerando arquivo com ${R.num(linhas.length)} linhas…`;
      await new Promise((r) => setTimeout(r, 30)); // deixa a mensagem aparecer
      baixar({ nome: `${pagina.titulo} ${f.titulo}`, formato, colunas, linhas });
      status.textContent = `Pronto: ${R.num(linhas.length)} linhas em ${formato === 'xlsx' ? 'Excel' : 'CSV'}.`;
    } catch (e) {
      status.textContent = `Não foi possível exportar: ${e.titulo || e.message}`;
    } finally {
      botao.disabled = false;
    }
  });

  d.showModal();
  form.querySelector('input[name=fonte]:checked')?.focus();
}

// ─── Gráfico ampliado ──────────────────────────────────────────────────
function dadosDoGrafico(cfg) {
  if (cfg.tipo === 'scatter') {
    const colunas = ['Série', 'Nome', 'X', 'Y'].map((rotulo) => ({ rotulo }));
    const linhas = cfg.series.flatMap((s) => s.dados.map((p) => [s.rotulo, p.nome ? R.titulo(p.nome) : '', p.x, p.y]));
    return { colunas, linhas };
  }
  const colunas = [{ rotulo: 'Categoria' }, ...cfg.series.map((s) => ({ rotulo: s.rotulo || 'Valor' }))];
  const linhas = cfg.rotulos.map((r, i) => [r, ...cfg.series.map((s) => s.dados[i] ?? null)]);
  return { colunas, linhas };
}

export function abrirGrafico(idCanvas) {
  const cfg = R.configDoGrafico(idCanvas);
  if (!cfg) return;
  const titulo = document.getElementById(idCanvas)?.closest('.bloco')?.querySelector('.bloco__titulo')?.textContent || 'Gráfico';
  const d = dialogo();
  d.innerHTML = `
    <div class="dialogo__corpo dialogo__corpo--grafico">
      ${cabecalhoDialogo(titulo, recorteAtual())}
      <div class="dialogo__conteudo">
        <p class="dialogo__descricao">${R.esc(cfg.descricao)}</p>
        <div class="grafico grafico--tela"><canvas id="g-ampliado" role="img" aria-label=""></canvas></div>
      </div>
      <footer class="dialogo__rodape">
        <button type="button" class="botao botao--fantasma" data-baixar="png">Baixar imagem</button>
        <button type="button" class="botao botao--fantasma" data-baixar="csv">Dados em CSV</button>
        <button type="button" class="botao" data-baixar="xlsx">Dados em Excel</button>
      </footer>
    </div>`;
  d.showModal();
  // legenda sempre visível no gráfico ampliado
  const opcoes = { ...cfg.opcoes, plugins: { ...(cfg.opcoes.plugins || {}), legend: { display: true, ...(cfg.opcoes.plugins?.legend || {}) } } };
  requestAnimationFrame(() => R.grafico('g-ampliado', { ...cfg, opcoes }));

  d.querySelector('.dialogo__rodape').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-baixar]');
    if (!b) return;
    if (b.dataset.baixar === 'png') {
      const canvas = d.querySelector('#g-ampliado');
      // fundo sólido (o canvas é transparente) para a imagem ficar legível
      const tela = document.createElement('canvas');
      tela.width = canvas.width;
      tela.height = canvas.height;
      const ctx = tela.getContext('2d');
      ctx.fillStyle = R.CORES.fundo;
      ctx.fillRect(0, 0, tela.width, tela.height);
      ctx.drawImage(canvas, 0, 0);
      tela.toBlob((blob) => baixarBlob(blob, `grafico_${titulo.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase()}.png`));
    } else {
      baixar({ nome: `grafico ${titulo}`, formato: b.dataset.baixar, ...dadosDoGrafico(cfg) });
    }
  });
}

// ─── Tema claro / escuro ───────────────────────────────────────────────
export const temaAtual = () => (document.documentElement.dataset.tema === 'claro' ? 'claro' : 'escuro');

export function rotuloTema() {
  return temaAtual() === 'claro' ? 'Modo escuro' : 'Modo claro';
}

export function alternarTema() {
  const novo = temaAtual() === 'claro' ? 'escuro' : 'claro';
  document.documentElement.dataset.tema = novo;
  localStorage.setItem('portfolio-tema', novo);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', novo === 'claro' ? '#f3f6fb' : '#07090d');
  document.querySelectorAll('[data-tema-botao]').forEach((b) => {
    b.setAttribute('aria-pressed', String(novo === 'claro'));
    b.querySelector('[data-tema-texto]').textContent = rotuloTema();
  });
  R.trocarCoresDosGraficos();
  if (document.getElementById('corpo-pagina')) aplicarFiltros(); // redesenha com as cores novas (vem do cache)
}
