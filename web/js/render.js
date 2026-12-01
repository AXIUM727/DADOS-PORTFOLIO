// ─── Bloco 3: DESENHAR ─────────────────────────────────────────────────
// KPIs, tabelas, gráficos, avisos e formatação. Não busca dados nem guarda
// estado de filtro: recebe dados prontos e desenha.

export const reduzMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

// ─── Texto ─────────────────────────────────────────────────────────────
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const SIGLAS = new Set(['EAD', 'TI', 'RH', 'UF', 'IA', 'ENEM', 'SKU', 'SKUS', 'FDI', 'GTM', 'BU', 'II', 'III', 'MBA']);
const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'para', 'a', 'o', 'na', 'no', 'com', 'ao']);
const UFS = new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));

// Os dados chegam padronizados em MAIÚSCULAS; na tela viram "Título".
export function titulo(texto) {
  if (texto == null) return '';
  return String(texto)
    .split(/(\s+|-|\/)/)
    .map((parte, i) => {
      if (!/\p{L}/u.test(parte)) return parte;
      const maiusc = parte.toUpperCase();
      if (SIGLAS.has(maiusc) || (UFS.has(maiusc) && parte.length === 2 && i > 0)) return maiusc;
      const minusc = parte.toLocaleLowerCase('pt-BR');
      if (i > 0 && MINUSCULAS.has(minusc)) return minusc;
      return minusc.charAt(0).toLocaleUpperCase('pt-BR') + minusc.slice(1);
    })
    .join('');
}

// ─── Números e datas ───────────────────────────────────────────────────
const fmtInt = new Intl.NumberFormat('pt-BR');
const fmtDec = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtDec2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtPct = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const num = (v) => (v == null || Number.isNaN(Number(v)) ? '—' : fmtInt.format(v));
export const dec = (v, casas = 1) => (v == null ? '—' : (casas === 2 ? fmtDec2 : fmtDec).format(v));
export const pct = (v) => (v == null ? '—' : fmtPct.format(v));
export const sinal = (v) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + fmtInt.format(Math.abs(v)));

// "2026-11-01" → Date local (sem pular de dia pelo fuso)
export function data(iso) {
  if (!iso) return null;
  const [a, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d || 1);
}
const fmtMesCurto = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' });
const fmtMesLongo = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const fmtDia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const mesCurto = (iso) => (iso ? fmtMesCurto.format(data(iso)).replace('. de ', '/').replace('.', '') : '—');
export const mesLongo = (iso) => {
  if (!iso) return '—';
  const s = fmtMesLongo.format(data(iso));
  return s.charAt(0).toLocaleUpperCase('pt-BR') + s.slice(1); // "Setembro de 2026"
};
export const dia = (iso) => (iso ? fmtDia.format(data(iso)) : '—');

// ─── Estrutura de página ───────────────────────────────────────────────
export function cabecalho({ titulo: t, descricao, recorte = '' }) {
  return `
    <header class="pagina__cabeca">
      <h1 class="pagina__titulo" id="titulo-pagina" tabindex="-1">${esc(t)}</h1>
      <p class="rotulo pagina__recorte" data-recorte>${recorte}</p>
      ${descricao ? `<p class="pagina__descricao">${esc(descricao)}</p>` : ''}
    </header>`;
}

export function bloco({ id, titulo: t, nota = '', largura = '', conteudo = '' }) {
  const classe = largura ? ` bloco--${largura}` : '';
  return `
    <section class="bloco${classe}" aria-labelledby="${id}-titulo">
      <div class="bloco__cabeca">
        <h2 class="bloco__titulo" id="${id}-titulo">${esc(t)}</h2>
        <span class="rotulo" data-contagem="${id}"></span>
      </div>
      ${nota ? `<p class="bloco__nota">${nota}</p>` : ''}
      <div id="${id}">${conteudo}</div>
    </section>`;
}

export const areaGrafico = (id, altura = '') =>
  `<div class="grafico${altura ? ` grafico--${altura}` : ''}"><canvas id="${id}" role="img" aria-label=""></canvas></div>`;

export function preencher(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
  if (el) aplicarLarguras(el);
}

export function contagem(id, texto) {
  const el = document.querySelector(`[data-contagem="${id}"]`);
  if (el) el.textContent = texto;
}

// ─── KPIs (faixa de números grandes) ───────────────────────────────────
// itens: [{ rotulo, valor, formato: 'num'|'dec'|'pct'|'sinal', unidade, nota, notaClasse }]
export function kpis(itens) {
  return `<div class="kpis">${itens.map((k) => `
    <div class="kpi">
      <span class="rotulo">${esc(k.rotulo)}</span>
      <span class="kpi__valor" data-valor="${k.valor ?? ''}" data-formato="${k.formato || 'num'}">${formatar(k.valor, k.formato)}${k.unidade ? `<small>${esc(k.unidade)}</small>` : ''}</span>
      ${k.nota ? `<span class="kpi__nota">${k.notaClasse ? `<span class="${k.notaClasse}">` : ''}${k.nota}${k.notaClasse ? '</span>' : ''}</span>` : ''}
    </div>`).join('')}</div>`;
}

export const kpisCarregando = (n = 4) =>
  `<div class="kpis carregando" aria-hidden="true">${'<div class="kpi"><span class="rotulo">&nbsp;</span><span class="kpi__valor">0000</span></div>'.repeat(n)}</div>`;

function formatar(v, formato = 'num') {
  if (formato === 'pct') return pct(v);
  if (formato === 'dec') return dec(v);
  if (formato === 'dec2') return dec(v, 2);
  if (formato === 'sinal') return sinal(v);
  return num(v);
}

// Contagem animada dos KPIs (desligada com prefers-reduced-motion).
export function animarNumeros(raiz) {
  if (reduzMovimento.matches) return;
  raiz.querySelectorAll('.kpi__valor[data-valor]').forEach((el) => {
    const alvo = Number(el.dataset.valor);
    const formato = el.dataset.formato;
    if (!Number.isFinite(alvo) || alvo === 0 || formato === 'pct' || formato === 'sinal') return;
    const sufixo = el.querySelector('small')?.outerHTML ?? '';
    const inicio = performance.now();
    const duracao = 700;
    const passo = (t) => {
      const p = Math.min((t - inicio) / duracao, 1);
      const e = 1 - Math.pow(1 - p, 3);
      el.innerHTML = formatar(formato === 'num' ? Math.round(alvo * e) : alvo * e, formato) + sufixo;
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
}

// ─── Tabelas paginadas ─────────────────────────────────────────────────
// O HTML é montado numa única string e inserido uma vez.
const tabelas = new Map(); // id -> { colunas, linhas, porPagina, pagina, vazio }

/** colunas: [{ chave, rotulo, tipo: 'num'|'pct'|'mono'|'texto', html: (linha) => string, classe }] */
export function tabela(id, { colunas, linhas, porPagina = 50, vazio = 'Nenhum resultado para os filtros escolhidos.', legenda = '' }) {
  const anterior = tabelas.get(id);
  const mesmaQtd = anterior && anterior.linhas.length === linhas.length;
  tabelas.set(id, { colunas, linhas, porPagina, pagina: mesmaQtd ? anterior.pagina : 1, vazio, legenda });
  desenharTabela(id);
}

function desenharTabela(id) {
  const t = tabelas.get(id);
  const el = document.getElementById(id);
  if (!t || !el) return;
  if (!t.linhas.length) {
    el.innerHTML = `<p class="vazio">${esc(t.vazio)}</p>`;
    return;
  }
  const paginas = Math.max(1, Math.ceil(t.linhas.length / t.porPagina));
  t.pagina = Math.min(Math.max(1, t.pagina), paginas);
  const ini = (t.pagina - 1) * t.porPagina;
  const fatia = t.linhas.slice(ini, ini + t.porPagina);

  const cabeca = t.colunas.map((c) =>
    `<th scope="col"${c.tipo === 'num' || c.tipo === 'pct' ? ' class="num"' : ''}>${esc(c.rotulo)}</th>`).join('');
  const corpo = fatia.map((linha) => `<tr>${t.colunas.map((c) => {
    const classes = [c.tipo === 'num' || c.tipo === 'pct' ? 'num' : '', c.tipo === 'mono' ? 'mono' : '', c.classe || '']
      .filter(Boolean).join(' ');
    const conteudo = c.html ? c.html(linha)
      : c.tipo === 'num' ? num(linha[c.chave])
      : c.tipo === 'pct' ? pct(linha[c.chave])
      : esc(linha[c.chave]);
    return `<td${classes ? ` class="${classes}"` : ''}>${conteudo}</td>`;
  }).join('')}</tr>`).join('');

  const rodape = paginas > 1 ? `
    <div class="tabela__rodape">
      <span class="rotulo">${num(ini + 1)}–${num(ini + fatia.length)} de ${num(t.linhas.length)}</span>
      <nav class="paginacao" aria-label="Paginação">
        <button type="button" data-pag="anterior" ${t.pagina === 1 ? 'disabled' : ''} aria-label="Página anterior">‹</button>
        <span class="rotulo">${t.pagina} / ${paginas}</span>
        <button type="button" data-pag="proxima" ${t.pagina === paginas ? 'disabled' : ''} aria-label="Próxima página">›</button>
      </nav>
    </div>` : `<div class="tabela__rodape"><span class="rotulo">${num(t.linhas.length)} ${t.linhas.length === 1 ? 'linha' : 'linhas'}</span></div>`;

  el.innerHTML = `
    <div class="tabela-rolagem" tabindex="0" role="region" aria-label="${esc(t.legenda || 'Tabela')}">
      <table>${t.legenda ? `<caption class="visualmente-oculto">${esc(t.legenda)}</caption>` : ''}
        <thead><tr>${cabeca}</tr></thead>
        <tbody>${corpo}</tbody>
      </table>
    </div>${rodape}`;
  aplicarLarguras(el);
}

// Paginação por delegação de eventos (um único ouvinte para todas as tabelas).
document.addEventListener('click', (ev) => {
  const botao = ev.target.closest('[data-pag]');
  if (!botao) return;
  const alvo = botao.closest('[id]');
  const id = [...tabelas.keys()].find((k) => document.getElementById(k)?.contains(botao));
  if (!id || !alvo) return;
  const t = tabelas.get(id);
  t.pagina += botao.dataset.pag === 'proxima' ? 1 : -1;
  desenharTabela(id);
  document.getElementById(id)?.querySelector('.tabela-rolagem')?.focus({ preventScroll: false });
});

export function esquecerTabelas() {
  tabelas.clear();
}

// Barra proporcional dentro de célula. A largura é aplicada via CSSOM
// (el.style), que a CSP permite, em vez de atributo style="" no HTML.
export const barra = (valor, maximo, texto) => {
  const p = maximo > 0 ? Math.max(0, Math.min(1, valor / maximo)) : 0;
  return `<span class="barra"><span class="barra__trilho"><span class="barra__valor" data-largura="${(p * 100).toFixed(1)}"></span></span><span>${texto}</span></span>`;
};
export function aplicarLarguras(raiz) {
  raiz.querySelectorAll('[data-largura]').forEach((el) => {
    el.style.width = `${el.dataset.largura}%`;
  });
}

export const etiquetas = (lista, classe = '') =>
  (lista || []).map((x) => `<span class="etiqueta${classe ? ` ${classe}` : ''}">${esc(titulo(x))}</span>`).join('');

// ─── Avisos ────────────────────────────────────────────────────────────
export function avisoErro(erro) {
  const tituloErro = erro?.titulo || 'Algo deu errado.';
  const detalhe = erro?.detalhe || (erro?.titulo ? '' : erro?.message || '');
  return `<div class="aviso aviso--erro" role="alert">
    <p class="aviso__titulo">${esc(tituloErro)}</p>
    ${detalhe ? `<p>${esc(detalhe)}</p>` : ''}
  </div>`;
}
export const vazio = (titulo_, texto = '') =>
  `<div class="vazio"><strong>${esc(titulo_)}</strong>${esc(texto)}</div>`;

// ─── Gráficos (Chart.js) ───────────────────────────────────────────────
export const CORES = {
  tinta: '#0b0b0b',
  cinza: '#9a9a95',
  cinzaClaro: '#cdcdc8',
  linha: '#e7e7e4',
  texto: '#5f5f5a',
  destaque: '#d9381e',
};
export const SERIE = [CORES.tinta, CORES.cinza, CORES.cinzaClaro, '#55554f', '#dededa'];

let chartConfigurado = false;
function configurarChart() {
  if (chartConfigurado || !window.Chart) return;
  const C = window.Chart;
  C.defaults.font.family = getComputedStyle(document.body).fontFamily;
  C.defaults.font.size = 12;
  C.defaults.color = CORES.texto;
  C.defaults.borderColor = CORES.linha;
  C.defaults.maintainAspectRatio = false;
  C.defaults.animation.duration = reduzMovimento.matches ? 0 : 450;
  C.defaults.plugins.legend.labels.boxWidth = 10;
  C.defaults.plugins.legend.labels.boxHeight = 10;
  C.defaults.plugins.legend.align = 'start';
  C.defaults.plugins.tooltip.backgroundColor = CORES.tinta;
  C.defaults.plugins.tooltip.cornerRadius = 2;
  C.defaults.plugins.tooltip.padding = 10;
  C.defaults.plugins.tooltip.callbacks.label = (ctx) => {
    const v = ctx.parsed.y ?? ctx.parsed.x ?? ctx.parsed;
    const nome = ctx.dataset.label ? `${ctx.dataset.label}: ` : '';
    return `${nome}${typeof v === 'number' ? num(v) : v}`;
  };
  C.defaults.elements.bar.borderRadius = 0;
  C.defaults.elements.line.borderWidth = 2;
  C.defaults.elements.point.radius = 0;
  C.defaults.elements.point.hoverRadius = 4;
  chartConfigurado = true;
}

const graficos = new Map(); // id do canvas -> instância

/**
 * Cria o gráfico na primeira vez e, nas seguintes, só troca os dados e chama
 * chart.update() — nunca recria enquanto o canvas continuar na página.
 * descricao: texto alternativo (o gráfico é role="img").
 */
export function grafico(id, { tipo = 'bar', rotulos, series, opcoes = {}, descricao = '' }) {
  configurarChart();
  const canvas = document.getElementById(id);
  if (!canvas || !window.Chart) return null;
  canvas.setAttribute('aria-label', descricao);

  const datasets = series.map((s, i) => ({
    label: s.rotulo,
    data: s.dados,
    backgroundColor: s.cor ?? SERIE[i % SERIE.length],
    borderColor: s.cor ?? SERIE[i % SERIE.length],
    ...(s.extra || {}),
  }));

  const existente = graficos.get(id);
  if (existente && existente.canvas === canvas) {
    existente.data.labels = rotulos;
    // Atualiza datasets no lugar para o Chart.js animar a transição.
    existente.data.datasets.length = datasets.length;
    datasets.forEach((d, i) => {
      if (existente.data.datasets[i]) Object.assign(existente.data.datasets[i], d);
      else existente.data.datasets[i] = d;
    });
    existente.update();
    return existente;
  }
  existente?.destroy();
  // Eixo de categorias × eixo de valores (invertidos em barras horizontais).
  const horizontal = opcoes.indexAxis === 'y';
  const cat = horizontal ? 'y' : 'x';
  const val = horizontal ? 'x' : 'y';
  const opc = mesclar({
    responsive: true,
    interaction: { mode: 'index', intersect: false, axis: cat },
    plugins: { legend: { display: series.length > 1 } },
    scales: tipo === 'doughnut' ? {} : {
      [cat]: { grid: { display: false }, border: { color: CORES.tinta }, ticks: { autoSkipPadding: 8 } },
      [val]: { beginAtZero: true, grid: { display: true }, border: { display: false }, ticks: { callback: (v) => num(v), maxTicksLimit: 6 } },
    },
  }, opcoes);
  if (horizontal) {
    opc.plugins.tooltip = mesclar(opc.plugins.tooltip || {}, {
      callbacks: { label: (ctx) => `${ctx.dataset.label ? `${ctx.dataset.label}: ` : ''}${num(ctx.parsed.x)}` },
    });
  }
  const chart = new window.Chart(canvas, { type: tipo, data: { labels: rotulos, datasets }, options: opc });
  graficos.set(id, chart);
  return chart;
}

function mesclar(base, extra) {
  for (const [k, v] of Object.entries(extra)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && typeof v !== 'function' && base[k] && typeof base[k] === 'object') {
      base[k] = mesclar({ ...base[k] }, v);
    } else {
      base[k] = v;
    }
  }
  return base;
}

// Ao trocar de página os canvas saem do DOM: libera os gráficos órfãos.
export function liberarGraficos() {
  for (const [id, chart] of graficos) {
    if (!chart.canvas?.isConnected) {
      chart.destroy();
      graficos.delete(id);
    }
  }
}

// Mapa de calor em tabela: classes n0..n5 por intensidade.
export function nivel(v, max) {
  if (!v) return 'n0';
  return `n${Math.min(5, Math.max(1, Math.ceil((v / max) * 5)))}`;
}

// ─── Indicador de carregamento global ──────────────────────────────────
let carregamentos = 0;
export function carregando(ativo) {
  carregamentos = Math.max(0, carregamentos + (ativo ? 1 : -1));
  const barra_ = document.getElementById('progresso');
  if (!barra_) return;
  barra_.classList.toggle('ativo', carregamentos > 0);
  document.body.setAttribute('aria-busy', carregamentos > 0 ? 'true' : 'false');
}
