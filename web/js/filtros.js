// ─── Bloco 2: FILTRAR ──────────────────────────────────────────────────
// Estado único dos filtros + aplicarFiltros(), a única função que recalcula,
// redesenha e grava o estado na URL (location.hash).
//
// Formato da URL:  #/composicao?marca=ESTÁCIO&marca=WYDEN&forma_entrega=EAD

import { rpc } from './dados.js';
import * as R from './render.js';
import { PAGINAS, paginaPorId, PAGINA_INICIAL } from '../paginas/index.js';

// ─── Definição dos filtros ─────────────────────────────────────────────
export const FILTROS = {
  marca:          { rotulo: 'Marca',                param: 'p_marca' },
  forma_entrega:  { rotulo: 'Forma de entrega',     param: 'p_forma_entrega' },
  regiao:         { rotulo: 'Região',               param: 'p_regiao' },
  unidade:        { rotulo: 'Unidade',              param: 'p_unidade', busca: true },
  tipologia:      { rotulo: 'Tipologia de polo',    param: 'p_tipologia' },
  tipo_operacao:  { rotulo: 'Tipo de operação',     param: 'p_tipo_operacao' },
  area:           { rotulo: 'Área do conhecimento', param: 'p_area', busca: true },
  grau:           { rotulo: 'Grau',                 param: 'p_grau' },
  tipo_demanda:   { rotulo: 'Tipo de demanda',      param: 'p_tipo_demanda' },
  status:         { rotulo: 'Status',               param: 'p_status' },
  ciclo:          { rotulo: 'Ciclo',                param: 'p_ciclo' },
  mes_ini:        { rotulo: 'De',                   param: 'p_mes_ini', tipo: 'mes', opcoes: 'meses' },
  mes_fim:        { rotulo: 'Até',                  param: 'p_mes_fim', tipo: 'mes', opcoes: 'meses' },
};

export const MODULOS = {
  portfolio: {
    rotulo: 'Análise de portfólio',
    rpcOpcoes: 'rpc_filtros',
    filtros: ['marca', 'forma_entrega', 'regiao', 'unidade', 'tipologia', 'tipo_operacao', 'area', 'grau'],
  },
  gtm: {
    rotulo: 'GTM',
    rpcOpcoes: 'rpc_gtm_filtros',
    filtros: ['marca', 'forma_entrega', 'tipo_demanda', 'status', 'area', 'grau', 'mes_ini', 'mes_fim'],
  },
};

// ─── Estado único ──────────────────────────────────────────────────────
export const estado = {
  pagina: PAGINA_INICIAL,
  filtros: Object.fromEntries(Object.keys(FILTROS).map((k) => [k, []])),
  extras: {},
};

let opcoesAtuais = {};
let dadosRecentes = null; // últimos dados desenhados (usados na exportação)
export const ultimosDados = () => dadosRecentes;
let versao = 0;
let filtroAberto = null;
let temporizador = null;

const pagina = () => paginaPorId(estado.pagina);
const filtrosDaPagina = (p = pagina()) => p.filtros ?? MODULOS[p.modulo].filtros;

// Parâmetros da RPC a partir do estado (só os filtros pedidos).
export function parametros(chaves) {
  const saida = {};
  for (const chave of chaves) {
    const def = FILTROS[chave];
    const valores = estado.filtros[chave] || [];
    if (!valores.length) continue;
    saida[def.param] = def.tipo === 'mes' ? valores[0] : valores;
  }
  return saida;
}

// ─── URL ───────────────────────────────────────────────────────────────
export function lerDoHash() {
  const bruto = location.hash.replace(/^#\/?/, '');
  const [id, consulta = ''] = bruto.split('?');
  const p = paginaPorId(id) ? id : PAGINA_INICIAL;
  const busca = new URLSearchParams(consulta);
  estado.pagina = p;
  for (const chave of Object.keys(FILTROS)) estado.filtros[chave] = busca.getAll(chave).filter(Boolean);
  const extrasPadrao = paginaPorId(p).extras || {};
  estado.extras = {};
  for (const [chave, padrao] of Object.entries(extrasPadrao)) estado.extras[chave] = busca.get(chave) ?? padrao;
}

function hashDoEstado() {
  const busca = new URLSearchParams();
  for (const [chave, valores] of Object.entries(estado.filtros)) valores.forEach((v) => busca.append(chave, v));
  const padrao = pagina().extras || {};
  for (const [chave, valor] of Object.entries(estado.extras)) {
    if (valor !== '' && valor != null && valor !== padrao[chave]) busca.set(chave, valor);
  }
  const q = busca.toString();
  return `#/${estado.pagina}${q ? `?${q}` : ''}`;
}

function gravarNoHash(empilhar = false) {
  const novo = hashDoEstado();
  if (novo === location.hash) return;
  history[empilhar ? 'pushState' : 'replaceState'](null, '', novo);
}

// ─── aplicarFiltros: recalcula, redesenha, grava na URL ────────────────
export async function aplicarFiltros({ empilhar = false } = {}) {
  clearTimeout(temporizador);
  gravarNoHash(empilhar);
  const p = pagina();
  const modulo = MODULOS[p.modulo];
  const minhaVersao = ++versao;

  desenharRecorte();
  R.carregando(true);
  // conteúdo já desenhado esmaece enquanto o novo recorte carrega
  document.getElementById('corpo-pagina')?.classList.add('atualizando');
  const [opcoes, dados] = await Promise.allSettled([
    rpc(modulo.rpcOpcoes, parametros(modulo.filtros)),
    p.carregar(parametros(filtrosDaPagina(p)), estado),
  ]);
  R.carregando(false);
  if (minhaVersao !== versao) return; // chegou resposta de um estado antigo
  document.getElementById('corpo-pagina')?.classList.remove('atualizando');

  const erroArea = document.getElementById('erro-pagina');
  if (opcoes.status === 'fulfilled') {
    opcoesAtuais = { ...opcoes.value };
    const base = document.getElementById('base-atualizada');
    if (base && opcoesAtuais.atualizado_em) base.textContent = `Base: ${R.mesCurto(opcoesAtuais.atualizado_em)}`;
  }
  if (dados.status === 'fulfilled') {
    dadosRecentes = dados.value;
    if (p.opcoes) Object.assign(opcoesAtuais, p.opcoes(dados.value));
    erroArea.innerHTML = '';
    document.getElementById('corpo-pagina').hidden = false;
    try {
      p.atualizar(dados.value, estado, contexto);
    } catch (e) {
      console.error(e);
      erroArea.innerHTML = R.avisoErro({ titulo: 'Não foi possível desenhar esta página.', detalhe: e.message });
    }
    R.revelar(document.getElementById('corpo-pagina')); // blocos criados pelos dados (fichas, radar)
    R.animarNumeros(document.getElementById('corpo-pagina'));
    R.faixa(document.getElementById('corpo-pagina'));
  } else {
    erroArea.innerHTML = R.avisoErro(dados.reason);
    document.getElementById('corpo-pagina').hidden = true;
    R.faixa(document.createElement('div'));
  }
  if (opcoes.status === 'rejected' && dados.status === 'fulfilled') {
    erroArea.innerHTML = R.avisoErro(opcoes.reason);
  }
  atualizarBarra();
}

// Pequeno atraso para juntar vários cliques seguidos numa só consulta.
function agendarAplicacao() {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => aplicarFiltros(), 250);
}

// O que a página pode pedir de volta (ex.: mudar um extra e reaplicar).
export const contexto = {
  mudarExtra(chave, valor, { imediato = true } = {}) {
    estado.extras[chave] = valor;
    if (imediato) aplicarFiltros();
    else agendarAplicacao();
  },
  filtrarPor(chave, valores) {
    estado.filtros[chave] = valores;
    aplicarFiltros({ empilhar: true });
  },
  irPara(id, extras = {}) {
    mudarPagina(id, extras);
  },
};

// ─── Navegação entre páginas ───────────────────────────────────────────
let aoMontarPagina = () => {};
export function definirMontagem(fn) {
  aoMontarPagina = fn;
}

export function mudarPagina(id, extras = {}) {
  const destino = paginaPorId(id) ? id : PAGINA_INICIAL;
  estado.pagina = destino;
  estado.extras = { ...(paginaPorId(destino).extras || {}), ...extras };
  // A estrutura nova precisa existir antes de os dados chegarem
  // (com View Transitions a montagem acontece de forma assíncrona).
  Promise.resolve(aoMontarPagina({ focar: true })).then(() => aplicarFiltros({ empilhar: true }));
}

window.addEventListener('popstate', () => {
  const antes = estado.pagina;
  lerDoHash();
  const montagem = estado.pagina !== antes ? aoMontarPagina({ focar: true }) : (montarBarra(), null);
  Promise.resolve(montagem).then(() => aplicarFiltros());
});

// ─── Barra de filtros ──────────────────────────────────────────────────
function rotuloOpcao(chave, valor) {
  if (chave === 'unidade') {
    const u = (opcoesAtuais.unidade || []).find((x) => String(x.cod) === String(valor));
    return u ? R.titulo(u.nome) : `Unidade ${valor}`;
  }
  if (FILTROS[chave].tipo === 'mes') return R.mesCurto(valor);
  return R.titulo(valor);
}

function opcoesDe(chave) {
  const def = FILTROS[chave];
  const brutas = opcoesAtuais[def.opcoes || chave] || [];
  const lista = brutas.map((o) => (typeof o === 'object'
    ? { valor: String(o.cod), texto: R.titulo(o.nome), nota: o.marca ? R.titulo(o.marca) : '' }
    : { valor: String(o), texto: rotuloOpcao(chave, o), nota: '' }));
  // Seleções que sumiram pela cascata continuam visíveis para poder desmarcar.
  for (const v of estado.filtros[chave]) {
    if (!lista.some((o) => o.valor === v)) lista.unshift({ valor: v, texto: rotuloOpcao(chave, v), nota: 'sem dados no recorte atual' });
  }
  return lista;
}

export function montarBarra() {
  const linha = document.getElementById('filtros-linha');
  if (!linha) return;
  const chaves = filtrosDaPagina();
  const barra = document.getElementById('filtros');
  barra.hidden = chaves.length === 0;
  filtroAberto = null;

  const meses = chaves.filter((c) => FILTROS[c].tipo === 'mes');
  const multi = chaves.filter((c) => FILTROS[c].tipo !== 'mes');
  linha.innerHTML = `
    <span class="rotulo filtros__titulo" id="filtros-titulo">Filtros</span>
    ${multi.map((c) => `
      <div class="filtro" data-filtro="${c}">
        <button type="button" class="filtro__botao" aria-expanded="false" aria-controls="painel-${c}" aria-haspopup="true">
          <span data-rotulo>${R.esc(FILTROS[c].rotulo)}</span><span class="filtro__qtd" data-qtd></span><span class="filtro__seta" aria-hidden="true"></span>
        </button>
        <div class="filtro__painel" id="painel-${c}" role="group" aria-label="${R.esc(FILTROS[c].rotulo)}" hidden></div>
      </div>`).join('')}
    ${meses.map((c) => `
      <label class="filtro__mes"><span class="rotulo">${R.esc(FILTROS[c].rotulo)}</span>
        <select data-mes="${c}"><option value="">—</option></select>
      </label>`).join('')}
    <button type="button" class="link-acao filtros__limpar" data-limpar hidden>Limpar filtros</button>`;
  atualizarBarra();
}

function atualizarBarra() {
  const linha = document.getElementById('filtros-linha');
  if (!linha) return;
  let algum = false;
  linha.querySelectorAll('[data-filtro]').forEach((el) => {
    const chave = el.dataset.filtro;
    const sel = estado.filtros[chave];
    const botao = el.querySelector('.filtro__botao');
    algum ||= sel.length > 0;
    botao.classList.toggle('tem-selecao', sel.length > 0);
    el.querySelector('[data-rotulo]').textContent = sel.length === 1
      ? `${FILTROS[chave].rotulo}: ${rotuloOpcao(chave, sel[0])}`
      : FILTROS[chave].rotulo;
    el.querySelector('[data-qtd]').textContent = sel.length > 1 ? `(${sel.length})` : '';
    botao.setAttribute('aria-label', `${FILTROS[chave].rotulo}${sel.length ? `, ${sel.length} selecionado${sel.length > 1 ? 's' : ''}` : ''}`);
    // O painel aberto não é redesenhado (as opções dele não mudam com a
    // própria seleção, e redesenhar tiraria o foco de quem está marcando).
    if (filtroAberto !== chave) el.querySelector('.filtro__painel').innerHTML = '';
  });
  linha.querySelectorAll('[data-mes]').forEach((sel) => {
    const chave = sel.dataset.mes;
    algum ||= estado.filtros[chave].length > 0;
    const atual = estado.filtros[chave][0] || '';
    const opcoes = opcoesAtuais[FILTROS[chave].opcoes] || [];
    sel.innerHTML = `<option value="">${chave === 'mes_ini' ? 'início' : 'fim'}</option>` +
      opcoes.map((m) => `<option value="${R.esc(m)}"${m === atual ? ' selected' : ''}>${R.esc(R.mesCurto(m))}</option>`).join('');
  });
  linha.querySelector('[data-limpar]').hidden = !algum;
}

function desenharPainel(chave, filtroTexto = '') {
  const el = document.querySelector(`[data-filtro="${chave}"] .filtro__painel`);
  if (!el) return;
  const def = FILTROS[chave];
  const lista = opcoesDe(chave);
  const termo = filtroTexto.trim().toLocaleLowerCase('pt-BR');
  const visiveis = termo ? lista.filter((o) => o.texto.toLocaleLowerCase('pt-BR').includes(termo)) : lista;
  const sel = new Set(estado.filtros[chave]);
  const itens = visiveis.map((o, i) => `
    <li class="filtro__opcao"><label>
      <input type="checkbox" value="${R.esc(o.valor)}"${sel.has(o.valor) ? ' checked' : ''} data-indice="${i}">
      <span>${R.esc(o.texto)}${o.nota ? `<small>${R.esc(o.nota)}</small>` : ''}</span>
    </label></li>`).join('');

  const jaTemBusca = el.querySelector('.filtro__busca');
  const lista_ = `<ul class="filtro__lista">${itens || ''}</ul>${visiveis.length ? '' : '<p class="filtro__vazio">Nenhuma opção.</p>'}`;
  if (jaTemBusca) {
    // só a lista muda enquanto a pessoa digita
    el.querySelector('.filtro__lista')?.remove();
    el.querySelector('.filtro__vazio')?.remove();
    el.insertAdjacentHTML('beforeend', lista_);
    return;
  }
  el.innerHTML = `
    <div class="filtro__painel-topo">
      <span class="rotulo">${R.esc(def.rotulo)}</span>
      <span>
        <button type="button" class="link-acao" data-limpar-filtro>Limpar</button>
        <button type="button" class="link-acao" data-fechar>Fechar</button>
      </span>
    </div>
    ${def.busca || lista.length > 12 ? `<input type="search" class="filtro__busca" placeholder="Procurar" aria-label="Procurar em ${R.esc(def.rotulo)}" value="${R.esc(filtroTexto)}">` : ''}
    ${lista_}`;
}

function abrir(chave) {
  if (filtroAberto && filtroAberto !== chave) fechar(false);
  const raiz = document.querySelector(`[data-filtro="${chave}"]`);
  if (!raiz) return;
  filtroAberto = chave;
  desenharPainel(chave);
  raiz.querySelector('.filtro__painel').hidden = false;
  raiz.querySelector('.filtro__botao').setAttribute('aria-expanded', 'true');
  (raiz.querySelector('.filtro__busca') || raiz.querySelector('input[type=checkbox]') || raiz.querySelector('[data-fechar]'))?.focus();
}

function fechar(devolverFoco = true) {
  if (!filtroAberto) return;
  const raiz = document.querySelector(`[data-filtro="${filtroAberto}"]`);
  filtroAberto = null;
  if (!raiz) return;
  raiz.querySelector('.filtro__painel').hidden = true;
  const botao = raiz.querySelector('.filtro__botao');
  botao.setAttribute('aria-expanded', 'false');
  if (devolverFoco) botao.focus();
}

// Eventos da barra (delegação — a barra é redesenhada com frequência).
document.addEventListener('click', (ev) => {
  const linha = document.getElementById('filtros-linha');
  if (!linha) return;
  const botao = ev.target.closest('.filtro__botao');
  if (botao && linha.contains(botao)) {
    const chave = botao.closest('[data-filtro]').dataset.filtro;
    if (filtroAberto === chave) fechar();
    else abrir(chave);
    return;
  }
  if (ev.target.closest('[data-fechar]')) return fechar();
  if (ev.target.closest('[data-limpar-filtro]')) {
    estado.filtros[filtroAberto] = [];
    desenharPainel(filtroAberto, document.querySelector('.filtro__busca')?.value || '');
    atualizarBarra();
    agendarAplicacao();
    return;
  }
  if (ev.target.closest('[data-limpar]') && linha.contains(ev.target)) {
    for (const c of filtrosDaPagina()) estado.filtros[c] = [];
    fechar(false);
    montarBarra();
    aplicarFiltros({ empilhar: true });
    return;
  }
  if (filtroAberto && !ev.target.closest('.filtro')) fechar(false);
});

document.addEventListener('change', (ev) => {
  const caixa = ev.target.closest('.filtro__painel input[type=checkbox]');
  if (caixa) {
    const chave = caixa.closest('[data-filtro]').dataset.filtro;
    const atual = new Set(estado.filtros[chave]);
    if (caixa.checked) atual.add(caixa.value);
    else atual.delete(caixa.value);
    estado.filtros[chave] = [...atual];
    atualizarBarra();
    agendarAplicacao();
    return;
  }
  const mes = ev.target.closest('select[data-mes]');
  if (mes) {
    estado.filtros[mes.dataset.mes] = mes.value ? [mes.value] : [];
    aplicarFiltros();
  }
});

document.addEventListener('input', (ev) => {
  const busca = ev.target.closest('.filtro__busca');
  if (busca && filtroAberto) desenharPainel(filtroAberto, busca.value);
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && filtroAberto) {
    ev.preventDefault();
    fechar();
  }
});

// "Estácio · EAD · Nordeste" — resumo do recorte no cabeçalho da página.
function desenharRecorte() {
  const el = document.querySelector('[data-recorte]');
  if (!el) return;
  const partes = [];
  for (const chave of filtrosDaPagina()) {
    const sel = estado.filtros[chave];
    if (!sel.length) continue;
    if (FILTROS[chave].tipo === 'mes') partes.push(`${FILTROS[chave].rotulo.toLowerCase()} ${R.mesCurto(sel[0])}`);
    else partes.push(sel.length > 2 ? `${FILTROS[chave].rotulo}: ${sel.length}` : sel.map((v) => rotuloOpcao(chave, v)).join(' + '));
  }
  el.textContent = partes.length ? partes.join(' · ') : 'Sem filtros';
}

export { PAGINAS };
