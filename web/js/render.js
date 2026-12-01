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
      <div class="pagina__acoes">
        <p class="rotulo pagina__recorte" data-recorte>${recorte}</p>
        <button type="button" class="botao botao--pequeno" data-exportar>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M3 13h10"/></svg>Exportar
        </button>
      </div>
      ${descricao ? `<p class="pagina__descricao">${esc(descricao)}</p>` : ''}
    </header>`;
}

export function bloco({ id, titulo: t, nota = '', largura = '', conteudo = '' }) {
  const classe = largura ? ` bloco--${largura}` : '';
  // Blocos com gráfico ganham o botão "Ampliar" (abre em tela cheia).
  const canvas = conteudo.match(/<canvas id="([^"]+)"/);
  const ampliar = canvas
    ? `<button type="button" class="bloco__acao" data-ampliar="${canvas[1]}" aria-label="Ampliar o gráfico ${esc(t)}">
         <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4"/></svg>Ampliar</button>`
    : '';
  return `
    <section class="bloco${classe}" aria-labelledby="${id}-titulo">
      <div class="bloco__cabeca">
        <h3 class="bloco__titulo" id="${id}-titulo">${esc(t)}</h3>
        <span class="bloco__lado"><span class="rotulo" data-contagem="${id}"></span>${ampliar}</span>
      </div>
      ${nota ? `<p class="bloco__nota">${nota}</p>` : ''}
      <div id="${id}">${conteudo}</div>
    </section>`;
}

// Título de seção dentro da grade ("Visão geral", "Detalhamento").
export const secao = (titulo_, texto = '') =>
  `<div class="secao"><h2 class="secao__titulo">${esc(titulo_)}</h2>${texto ? `<p class="secao__texto">${esc(texto)}</p>` : ''}</div>`;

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

// Contagem animada dos KPIs: conta do último valor mostrado até o novo
// (ao mudar um filtro o número "corre" até o resultado). Desligada com
// prefers-reduced-motion.
const ultimosValores = new Map(); // "página|rótulo" -> número
export function animarNumeros(raiz) {
  const pagina = location.hash.split('?')[0];
  raiz.querySelectorAll('.kpi').forEach((kpi) => {
    const el = kpi.querySelector('.kpi__valor[data-valor]');
    if (!el || el.dataset.valor === '') return;
    const alvo = Number(el.dataset.valor);
    if (!Number.isFinite(alvo)) return;
    const chave = `${pagina}|${kpi.querySelector('.rotulo')?.textContent}`;
    const jaTinha = ultimosValores.has(chave);
    const de = jaTinha ? ultimosValores.get(chave) : 0;
    ultimosValores.set(chave, alvo);
    if (reduzMovimento.matches || de === alvo) return;
    if (jaTinha) {
      // valor mudou por causa de um filtro: pisca em azul
      kpi.classList.remove('mudou');
      void kpi.offsetWidth; // reinicia a animação
      kpi.classList.add('mudou');
    }
    const formato = el.dataset.formato;
    const inteiro = formato === 'num' || formato === 'sinal';
    const sufixo = el.querySelector('small')?.outerHTML ?? '';
    const inicio = performance.now();
    const duracao = 1100;
    const passo = (t) => {
      const p = Math.min(Math.max((t - inicio) / duracao, 0), 1);
      const e = 1 - Math.pow(1 - p, 4);
      const v = de + (alvo - de) * e;
      el.innerHTML = formatar(inteiro ? Math.round(v) : v, formato) + sufixo;
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
}

// ─── Letreiro de aeroporto (split-flap) ────────────────────────────────
// As letras giram por caracteres aleatórios até assentar, da esquerda para a
// direita. O texto real fica no aria-label, então leitores de tela não
// ouvem a animação.
const FLAP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÇÃÉ0123456789';
export function letreiro(el, { duracao = 750 } = {}) {
  if (!el || reduzMovimento.matches) return;
  const final = el.textContent;
  el.setAttribute('aria-label', final);
  const inicio = performance.now();
  const n = final.length;
  const passo = (t) => {
    // o 1º quadro pode ter timestamp anterior a "inicio": nunca deixar p < 0
    const p = Math.min(Math.max((t - inicio) / duracao, 0), 1);
    const fixas = Math.floor(p * n);
    let s = final.slice(0, fixas);
    for (let i = fixas; i < n; i++) {
      const c = FLAP[(Math.random() * FLAP.length) | 0];
      s += final[i] === ' ' ? ' ' : final[i] === final[i].toLowerCase() ? c.toLowerCase() : c;
    }
    el.textContent = s;
    if (p < 1) requestAnimationFrame(passo);
    else el.textContent = final;
  };
  requestAnimationFrame(passo);
}

// ─── Faixa rolante com os números da página (placar eletrônico) ────────
// É decorativa (aria-hidden): repete os KPIs, que já estão na página.
export function faixa(raiz) {
  const el = document.getElementById('faixa');
  if (!el) return;
  const itens = [...raiz.querySelectorAll('.kpis:not(.carregando) .kpi')].map((k) => {
    const r = k.querySelector('.rotulo')?.textContent ?? '';
    const v = k.querySelector('.kpi__valor');
    const valor = v ? formatar(Number(v.dataset.valor), v.dataset.formato) : '';
    return `<span class="faixa__item"><span class="faixa__rotulo">${esc(r)}</span><b>${esc(valor)}</b></span>`;
  });
  if (!itens.length) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const bloco = itens.join('<span class="faixa__sep">◆</span>') + '<span class="faixa__sep">◆</span>';
  // repete até encher a tela e duplica para o laço ficar sem emenda
  const vezes = Math.max(2, Math.ceil(12 / itens.length));
  const metade = bloco.repeat(vezes);
  el.innerHTML = `<div class="faixa__trilho">${metade}${metade}</div>`;
}

// ─── Brilho que segue o ponteiro (só mouse, só com movimento) ──────────
if (!reduzMovimento.matches && window.matchMedia('(pointer: fine)').matches) {
  let pendente = false;
  let x = 0;
  let y = 0;
  window.addEventListener('pointermove', (ev) => {
    x = ev.clientX;
    y = ev.clientY;
    if (pendente) return;
    pendente = true;
    requestAnimationFrame(() => {
      document.documentElement.style.setProperty('--mx', `${x}px`);
      document.documentElement.style.setProperty('--my', `${y}px`);
      pendente = false;
    });
  }, { passive: true });
}

// ─── Blocos que surgem ao rolar ────────────────────────────────────────
// Só esconde (.revelar) quando o JS está rodando e o movimento é permitido,
// e mostra (.visivel) quando o bloco entra na tela.
const pendentes = new Map(); // id do canvas -> função que cria o gráfico
const observador = 'IntersectionObserver' in window ? new IntersectionObserver((entradas) => {
  for (const ent of entradas) {
    if (!ent.isIntersecting) continue;
    ent.target.classList.add('visivel');
    observador.unobserve(ent.target);
    ent.target.querySelectorAll('canvas').forEach((c) => {
      const criar = pendentes.get(c.id);
      if (criar) {
        pendentes.delete(c.id);
        criar();
      }
    });
    ent.target.querySelectorAll('[data-largura]').forEach(encher);
  }
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }) : null;

export function revelar(raiz) {
  if (reduzMovimento.matches || !observador) return;
  raiz.querySelectorAll('.bloco:not(.revelar), .radar__mes:not(.revelar)').forEach((el, i) => {
    el.classList.add('revelar');
    el.style.transitionDelay = `${Math.min(i, 6) * 60}ms`;
    observador.observe(el);
  });
}

// ─── Tabelas paginadas ─────────────────────────────────────────────────
// O HTML é montado numa única string e inserido uma vez.
const tabelas = new Map(); // id -> { colunas, linhas, porPagina, pagina, vazio }

/** colunas: [{ chave, rotulo, tipo: 'num'|'pct'|'mono'|'texto', html: (linha) => string, classe }] */
// empilhar: no celular cada linha vira um cartão "rótulo: valor" (false nas matrizes)
export function tabela(id, { colunas, linhas, porPagina = 50, vazio = 'Nenhum resultado para os filtros escolhidos.', legenda = '', empilhar = true }) {
  const anterior = tabelas.get(id);
  const mesmaQtd = anterior && anterior.linhas.length === linhas.length;
  tabelas.set(id, { colunas, linhas, porPagina, pagina: mesmaQtd ? anterior.pagina : 1, vazio, legenda, empilhar });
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
    return `<td${classes ? ` class="${classes}"` : ''} data-rotulo="${esc(c.rotulo)}">${conteudo}</td>`;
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
      <table${t.empilhar ? ' class="empilhavel"' : ''}>${t.legenda ? `<caption class="visualmente-oculto">${esc(t.legenda)}</caption>` : ''}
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

// ─── Tabelas para exportação ───────────────────────────────────────────
// Valor "bruto" de uma célula: c.valor(l) se existir, senão o campo cru,
// senão o texto do HTML desenhado (sem tags). c.exportar === false pula.
const leitor = new DOMParser();
const textoDoHtml = (html) => leitor.parseFromString(`<body>${html}</body>`, 'text/html').body.textContent.replace(/\s+/g, ' ').trim();

export function valorBruto(c, linha) {
  if (c.valor) return c.valor(linha);
  if (c.chave && !c.html) return linha[c.chave];
  return c.html ? textoDoHtml(c.html(linha)) : '';
}

export function tabelasDaPagina() {
  return [...tabelas.entries()]
    .filter(([id, t]) => document.getElementById(id) && t.linhas.length)
    .map(([id, t]) => ({
      id,
      titulo: document.getElementById(`${id}-titulo`)?.textContent || t.legenda || id,
      colunas: t.colunas.filter((c) => c.exportar !== false),
      linhas: t.linhas,
    }));
}

// Barra proporcional dentro de célula. A largura é aplicada via CSSOM
// (el.style), que a CSP permite, em vez de atributo style="" no HTML.
// destaque = true pinta a barra de azul (ex.: o maior valor da coluna)
export const barra = (valor, maximo, texto, destaque = false) => {
  const p = maximo > 0 ? Math.max(0, Math.min(1, valor / maximo)) : 0;
  return `<span class="barra"><span class="barra__trilho"><span class="barra__valor${destaque ? ' cheia' : ''}" data-largura="${(p * 100).toFixed(1)}"></span></span><span>${texto}</span></span>`;
};
// A barra começa vazia (CSS) e se enche quando o bloco está visível.
function encher(el) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    el.style.width = `${el.dataset.largura}%`;
  }));
}
export function aplicarLarguras(raiz) {
  // posição horizontal (linhas do tempo): aplicada já, sem animação
  raiz.querySelectorAll('[data-esq]').forEach((el) => { el.style.left = `${el.dataset.esq}%`; });
  const escondido = raiz.closest('.revelar:not(.visivel)');
  raiz.querySelectorAll('[data-largura]').forEach((el) => {
    if (reduzMovimento.matches) el.style.width = `${el.dataset.largura}%`;
    else if (!escondido) encher(el);
  });
}

// ─── GTM: status e trilha de etapas ────────────────────────────────────
const CLASSE_STATUS = {
  PUBLICADA: 'publicada', 'EM IMPLANTAÇÃO': 'implantacao', APROVADA: 'aprovada',
  'EM ANÁLISE': 'analise', CANCELADA: 'cancelada',
};
export const ORDEM_STATUS = ['EM ANÁLISE', 'APROVADA', 'EM IMPLANTAÇÃO', 'PUBLICADA', 'CANCELADA'];
export const status = (s) =>
  `<span class="status status--${CLASSE_STATUS[s] || 'analise'}"><i aria-hidden="true"></i>${esc(titulo(s))}</span>`;

// Portfólio → Sites → Mídia. Cada passo: concluído, em andamento, cancelado ou pendente.
const PASSOS = ['PORTFÓLIO', 'SITES', 'MÍDIA'];
export function trilha(etapas = []) {
  const por = new Map(etapas.map((e) => [e.etapa, e]));
  const passos = PASSOS.map((p) => {
    const e = por.get(p);
    const estado = !e ? 'pendente' : e.status === 'CONCLUÍDA' ? 'feito' : e.status === 'CANCELADA' ? 'cancelado' : 'atual';
    const quando = e?.data ? ` em ${dia(e.data)}` : '';
    const texto = { feito: 'concluída', atual: 'em andamento', cancelado: 'cancelada', pendente: 'pendente' }[estado];
    return `<li class="trilha__passo trilha__passo--${estado}" title="${esc(titulo(p))}: ${texto}${quando}">
      <span class="trilha__ponto" aria-hidden="true"></span><span class="trilha__nome">${esc(titulo(p))}</span>
      <span class="visualmente-oculto">: ${texto}${quando}</span></li>`;
  }).join('');
  return `<ol class="trilha" aria-label="Etapas">${passos}</ol>`;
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
// As cores vêm das variáveis CSS do tema ativo (escuro ou claro). CORES e
// SERIE são objetos mutáveis: lerCores() os atualiza quando o tema muda.
export const CORES = {};
export const SERIE = [];
export function lerCores() {
  const s = getComputedStyle(document.documentElement);
  const v = (nome) => s.getPropertyValue(nome).trim();
  Object.assign(CORES, {
    tinta: v('--grafico-principal'),
    cinza: v('--grafico-medio'),
    cinzaClaro: v('--grafico-fraco'),
    azulClaro: v('--grafico-azul-claro'),
    azulEscuro: v('--grafico-azul-escuro'),
    linha: v('--cinza-2'),
    texto: v('--cinza-5'),
    destaque: v('--destaque'),
    fundo: v('--superficie'),
    destaqueRgb: v('--destaque-rgb'),
  });
  SERIE.length = 0;
  SERIE.push(CORES.tinta, CORES.destaque, CORES.cinza, CORES.azulClaro, CORES.cinzaClaro);
}
lerCores();

// Preenchimento em degradê azul embaixo de linhas (precisa da área do gráfico).
export function degrade(cor = null, forca = 0.38) {
  return (ctx) => {
    cor ??= CORES.destaqueRgb;
    const { chart } = ctx;
    const area = chart.chartArea;
    if (!area) return 'transparent';
    const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
    g.addColorStop(0, `rgba(${cor}, ${forca})`);
    g.addColorStop(1, `rgba(${cor}, 0)`);
    return g;
  };
}

let chartConfigurado = false;
function coresDoChart() {
  const C = window.Chart;
  C.defaults.color = CORES.texto;
  C.defaults.borderColor = CORES.linha;
  C.defaults.plugins.tooltip.titleColor = CORES.fundo;
  C.defaults.plugins.tooltip.bodyColor = CORES.fundo;
  C.defaults.plugins.tooltip.backgroundColor = CORES.tinta;
}
function configurarChart() {
  if (chartConfigurado || !window.Chart) return;
  const C = window.Chart;
  C.defaults.font.family = getComputedStyle(document.body).fontFamily;
  C.defaults.font.size = 12;
  coresDoChart();
  C.defaults.maintainAspectRatio = false;
  C.defaults.animation.duration = reduzMovimento.matches ? 0 : 900;
  C.defaults.animation.easing = 'easeOutQuart';
  C.defaults.plugins.tooltip.titleFont = { weight: '600' };
  C.defaults.plugins.legend.labels.boxWidth = 10;
  C.defaults.plugins.legend.labels.boxHeight = 10;
  C.defaults.plugins.legend.align = 'start';
  C.defaults.plugins.tooltip.cornerRadius = 8;
  C.defaults.plugins.tooltip.padding = 10;
  C.defaults.plugins.tooltip.callbacks.label = (ctx) => {
    const v = ctx.parsed.y ?? ctx.parsed.x ?? ctx.parsed;
    const nome = ctx.dataset.label ? `${ctx.dataset.label}: ` : '';
    return `${nome}${typeof v === 'number' ? num(v) : v}`;
  };
  C.defaults.elements.bar.borderRadius = 4;
  C.defaults.elements.line.borderWidth = 2;
  C.defaults.elements.point.radius = 0;
  C.defaults.elements.point.hoverRadius = 4;
  chartConfigurado = true;
}

const graficos = new Map(); // id do canvas -> instância
const configs = new Map();  // id do canvas -> última configuração (para ampliar e exportar)

// Troca de tema: relê as cores e destrói os gráficos; a próxima
// atualização da página os recria já com as cores novas.
export function trocarCoresDosGraficos() {
  lerCores();
  if (window.Chart && chartConfigurado) coresDoChart();
  for (const chart of graficos.values()) chart.destroy();
  graficos.clear();
}

export const configDoGrafico = (id) => configs.get(id);

/**
 * Cria o gráfico na primeira vez e, nas seguintes, só troca os dados e chama
 * chart.update() — nunca recria enquanto o canvas continuar na página.
 * descricao: texto alternativo (o gráfico é role="img").
 */
export function grafico(id, { tipo = 'bar', rotulos = [], series, opcoes = {}, descricao = '' }) {
  configurarChart();
  const canvas = document.getElementById(id);
  if (!canvas || !window.Chart) return null;
  canvas.setAttribute('aria-label', descricao);
  configs.set(id, { tipo, rotulos, series, opcoes, descricao });
  // Bloco ainda fora da tela: o gráfico nasce (e anima) quando aparecer.
  const bloco = canvas.closest('.revelar');
  if (bloco && !bloco.classList.contains('visivel') && !graficos.has(id)) {
    pendentes.set(id, () => grafico(id, { tipo, rotulos, series, opcoes, descricao }));
    return null;
  }

  const datasets = series.map((s, i) => {
    const cor = s.cor ?? SERIE[i % SERIE.length];
    const base = { label: s.rotulo, data: s.dados, backgroundColor: cor, borderColor: cor };
    if (tipo === 'line') {
      // linha azul com brilho em degradê embaixo
      Object.assign(base, {
        borderColor: s.cor ?? (i === 0 ? CORES.destaque : SERIE[i % SERIE.length]),
        backgroundColor: degrade(),
        fill: i === 0,
        tension: 0.35,
        pointRadius: 0,
        pointHoverRadius: 6,
        pointBackgroundColor: CORES.destaque,
        pointBorderColor: CORES.fundo,
        pointBorderWidth: 2,
        borderWidth: 2.5,
      });
    } else if (tipo === 'bar') {
      Object.assign(base, { hoverBackgroundColor: CORES.destaque, hoverBorderColor: CORES.destaque, borderSkipped: false });
    } else if (tipo === 'doughnut') {
      Object.assign(base, { borderColor: CORES.fundo, borderWidth: 3, hoverOffset: 10 });
    } else if (tipo === 'scatter') {
      Object.assign(base, {
        pointRadius: 6, pointHoverRadius: 10, pointBorderColor: CORES.fundo, pointBorderWidth: 1.5,
        pointHoverBackgroundColor: CORES.destaque,
      });
    }
    return { ...base, ...(s.extra || {}) };
  });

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
  // Primeira aparição: barras/pontos entram um a um (cascata). Nas
  // atualizações de filtro o Chart.js só anima de um valor para o outro.
  let jaDesenhou = false;
  const animacao = reduzMovimento.matches ? false : {
    duration: 900,
    easing: 'easeOutQuart',
    delay: (c) => (c.type === 'data' && c.mode === 'default' && !jaDesenhou
      ? c.dataIndex * (tipo === 'line' ? 45 : 60) + c.datasetIndex * 140 : 0),
    onComplete: () => { jaDesenhou = true; },
  };
  const opc = mesclar({
    responsive: true,
    animation: animacao,
    ...(tipo === 'doughnut' ? { animation: animacao && { ...animacao, animateRotate: true, animateScale: true } } : {}),
    interaction: { mode: 'index', intersect: false, axis: cat },
    plugins: { legend: { display: series.length > 1 } },
    scales: tipo === 'doughnut' ? {} : {
      // poucas categorias: mostrar todas, sem inclinar o texto
      [cat]: { grid: { display: false }, border: { color: CORES.cinzaClaro },
        ticks: rotulos.length <= 8 ? { autoSkip: false, maxRotation: 0 } : { autoSkipPadding: 8 } },
      [val]: { beginAtZero: true, grid: { display: true }, border: { display: false }, ticks: { callback: (v) => num(v), maxTicksLimit: 6 } },
    },
  }, opcoes);
  if (tipo === 'scatter') {
    opc.interaction = { mode: 'nearest', intersect: true };
    opc.scales.x = mesclar({ type: 'linear', grid: { display: true }, border: { display: false }, ticks: { callback: (v) => num(v) } }, opcoes.scales?.x || {});
  }
  // Linha que se desenha da esquerda para a direita, ponto a ponto.
  if (tipo === 'line' && animacao) {
    const pontos = Math.max(1, ...series.map((s) => s.dados.length));
    const passo = 1300 / pontos;
    const yAnterior = (c) => (c.index === 0
      ? c.chart.scales.y.getPixelForValue(c.chart.scales.y.min)
      : c.chart.getDatasetMeta(c.datasetIndex).data[c.index - 1].getProps(['y'], true).y);
    opc.animations = {
      x: { type: 'number', easing: 'linear', duration: passo, from: NaN,
        delay: (c) => { if (c.type !== 'data' || c.xIniciou) return 0; c.xIniciou = true; return c.index * passo + c.datasetIndex * 200; } },
      y: { type: 'number', easing: 'linear', duration: passo, from: yAnterior,
        delay: (c) => { if (c.type !== 'data' || c.yIniciou) return 0; c.yIniciou = true; return c.index * passo + c.datasetIndex * 200; } },
    };
  }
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
  pendentes.clear();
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
