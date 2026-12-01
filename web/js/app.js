// Inicialização: sessão → autorização → casca do site → página da URL.

import { CONFIG } from './config.js';
import * as D from './dados.js';
import * as R from './render.js';
import { estado, lerDoHash, aplicarFiltros, montarBarra, definirMontagem, mudarPagina, MODULOS } from './filtros.js';
import { PAGINAS, paginaPorId } from '../paginas/index.js';
import { abrirExportacao, abrirGrafico, alternarTema, rotuloTema, temaAtual } from './ferramentas.js';

const app = document.getElementById('app');

// Botão de tema (topo do site e tela de entrada)
const botaoTema = () => `
  <button type="button" class="botao-tema" data-tema-botao aria-pressed="${temaAtual() === 'claro'}">
    <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.2"/><path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3 3l1.1 1.1M11.9 11.9 13 13M3 13l1.1-1.1M11.9 4.1 13 3"/></svg>
    <span data-tema-texto>${rotuloTema()}</span>
  </button>`;

// Ações globais por delegação: tema, exportar e ampliar gráfico.
document.addEventListener('click', (ev) => {
  if (ev.target.closest('[data-tema-botao]')) return alternarTema();
  if (ev.target.closest('[data-exportar]')) return abrirExportacao();
  const ampliar = ev.target.closest('[data-ampliar]');
  if (ampliar) abrirGrafico(ampliar.dataset.ampliar);
});

// ─── Telas fora do site (sem sessão, sem acesso, sem config) ───────────
function telaEntrada({ mensagem = '', erro = false, email = '' } = {}) {
  document.title = 'Entrar · Portfólio · Consulta';
  const local = CONFIG.AMBIENTE === 'local';
  app.innerHTML = `
    <div class="entrada entra">
      <div class="entrada__marca"><span class="rotulo">YDUQS · Portfólio</span><span class="entrada__lado"><span class="rotulo">Acesso restrito</span>${botaoTema()}</span></div>
      <main class="entrada__corpo" id="conteudo">
        <h1 class="entrada__titulo">Portfólio<br><em>em consulta<span class="ponto">.</span></em></h1>
        <p class="entrada__texto">O que existe, onde existe e o que vai ser lançado: portfólio de cursos e calendário de GTM num só lugar.</p>
        <form class="entrada__form" id="form-entrada" novalidate>
          <label class="rotulo" for="email">E-mail corporativo</label>
          <input id="email" name="email" type="email" autocomplete="email" inputmode="email" required value="${R.esc(email || (local ? 'pessoa.portfolio@exemplo.com.br' : ''))}" placeholder="nome@empresa.com.br">
          <button class="botao" type="submit">Enviar link de acesso</button>
        </form>
        <div class="entrada__aviso" id="aviso-entrada" role="status" aria-live="polite">${mensagem ? (erro ? R.avisoErro(mensagem) : `<div class="aviso"><p>${mensagem}</p></div>`) : ''}</div>
      </main>
      <div class="entrada__rodape">
        <span class="rotulo">Entrada sem senha: você recebe um link por e-mail.</span>
        ${local ? '<span class="rotulo">Ambiente local · dados fictícios · teste com pessoa.portfolio@exemplo.com.br</span>' : ''}
      </div>
    </div>`;

  const form = document.getElementById('form-entrada');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const campo = form.email;
    const valor = campo.value.trim().toLowerCase();
    const aviso = document.getElementById('aviso-entrada');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(valor)) {
      aviso.innerHTML = R.avisoErro({ titulo: 'Confira o e-mail.', detalhe: 'Use o endereço completo, como nome@empresa.com.br.' });
      campo.focus();
      return;
    }
    const botao = form.querySelector('button');
    botao.disabled = true;
    botao.textContent = 'Enviando…';
    try {
      await D.enviarLinkMagico(valor);
      if (local) {
        // Servidor local: não há e-mail; abre o link de acesso direto.
        const r = await fetch('/__dev/ultimo-link');
        const { link } = await r.json();
        if (link) {
          location.href = link;
          return;
        }
      }
      aviso.innerHTML = `<div class="aviso"><p class="aviso__titulo">Link enviado para ${R.esc(valor)}.</p>
        <p>Abra o e-mail <strong>neste mesmo navegador</strong> e clique no link. Ele vale por uma hora.</p></div>`;
      botao.textContent = 'Reenviar link';
    } catch (e) {
      aviso.innerHTML = R.avisoErro(e);
      botao.textContent = 'Enviar link de acesso';
    } finally {
      botao.disabled = false;
    }
  });
}

function telaSemAcesso(email) {
  document.title = 'Sem acesso · Portfólio · Consulta';
  app.innerHTML = `
    <div class="entrada entra">
      <div class="entrada__marca"><span class="rotulo">YDUQS · Portfólio</span><span class="rotulo">Acesso restrito</span></div>
      <main class="entrada__corpo" id="conteudo">
        <h1 class="entrada__titulo">Acesso<br><em>não liberado<span class="ponto">.</span></em></h1>
        <p class="entrada__texto">Você entrou como <strong>${R.esc(email)}</strong>, mas este e-mail não está na lista de acesso (ou está inativo). Peça ao time de Portfólio para liberar.</p>
        <button class="botao botao--fantasma" type="button" id="sair">Sair e usar outro e-mail</button>
      </main>
      <div class="entrada__rodape"><span class="rotulo">Portfólio · Consulta</span></div>
    </div>`;
  document.getElementById('sair')?.addEventListener('click', async () => {
    await D.sair();
    telaEntrada();
  });
}

function telaCarregando(texto) {
  app.innerHTML = `
    <div class="carregando-tela" role="status" aria-live="polite">
      <div class="carregando-tela__marca">Portfólio <span>· Consulta</span></div>
      <div class="carregando-tela__barra"><span></span></div>
      <p id="carregando-msg">${R.esc(texto)}</p>
      <p class="rotulo">Demonstração com dados fictícios</p>
    </div>`;
}

function telaMensagem(tituloTela, erro) {
  app.innerHTML = `
    <div class="entrada">
      <div class="entrada__marca"><span class="rotulo">YDUQS · Portfólio</span></div>
      <main class="entrada__corpo" id="conteudo">
        <h1 class="entrada__titulo">${tituloTela}</h1>
        ${R.avisoErro(erro)}
      </main>
      <div class="entrada__rodape"></div>
    </div>`;
}

// ─── Casca do site ─────────────────────────────────────────────────────
function montarCasca(email) {
  app.innerHTML = `
    <header class="topo">
      <div class="topo__linha">
        <a class="topo__marca" href="#/" data-inicio>Portfólio <span>· Consulta</span></a>
        <nav class="modulos" aria-label="Módulos" id="modulos"></nav>
        <div class="topo__usuario">
          <span class="rotulo" id="base-atualizada"></span>
          <span class="rotulo topo__email" title="${R.esc(email)}">${R.esc(email)}</span>
          ${botaoTema()}
          ${D.DEMO ? '<span class="selo-demo">Demonstração</span>' : '<button type="button" class="link-acao" id="sair">Sair</button>'}
        </div>
      </div>
      <nav class="abas" aria-label="Páginas do módulo" id="abas"></nav>
    </header>
    <section class="filtros" id="filtros" aria-labelledby="filtros-titulo">
      <div class="filtros__linha" id="filtros-linha"></div>
    </section>
    <div class="faixa" id="faixa" aria-hidden="true" hidden></div>
    ${D.DEMO ? '<p class="aviso-demo"><b>Demonstração</b> · dados fictícios gerados para teste, rodando no seu navegador. Nada aqui é dado real.</p>' : ''}
    <main id="conteudo" tabindex="-1"></main>`;

  window.addEventListener('resize', () => {
    posicionarIndicador('modulos', false);
    posicionarIndicador('abas', false);
  });

  document.getElementById('sair')?.addEventListener('click', async () => {
    await D.sair();
    location.hash = '';
    telaEntrada({ mensagem: 'Você saiu.' });
  });

  // Links de navegação: interceptados para manter os filtros em comum.
  app.addEventListener('click', (ev) => {
    const link = ev.target.closest('a[data-pagina], a[data-inicio]');
    if (!link || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button !== 0) return;
    ev.preventDefault();
    mudarPagina(link.dataset.pagina || PAGINAS[0].id);
  });
}

// Marcador azul que desliza da aba anterior até a aba atual.
const posicoes = new Map(); // id da nav -> { x, w }
function posicionarIndicador(navId, animar = true) {
  const nav = document.getElementById(navId);
  const ind = nav?.querySelector('.indicador');
  const ativo = nav?.querySelector('[aria-current]');
  if (!ind || !ativo) return;
  const x = ativo.offsetLeft;
  const w = ativo.offsetWidth;
  const antes = posicoes.get(navId);
  if (antes && animar && !R.reduzMovimento.matches) {
    ind.style.transition = 'none';
    ind.style.transform = `translateX(${antes.x}px)`;
    ind.style.width = `${antes.w}px`;
    void ind.offsetWidth; // aplica a posição antiga antes de animar
    ind.style.transition = '';
  }
  ind.style.transform = `translateX(${x}px)`;
  ind.style.width = `${w}px`;
  posicoes.set(navId, { x, w });
}

function desenharNavegacao() {
  const atual = paginaPorId(estado.pagina);
  document.getElementById('modulos').innerHTML = Object.entries(MODULOS).map(([id, m]) => {
    const primeira = PAGINAS.find((p) => p.modulo === id);
    const curto = id === 'portfolio' ? 'Portfólio' : m.rotulo;
    return `<a href="#/${primeira.id}" data-pagina="${primeira.id}"${atual.modulo === id ? ' aria-current="true"' : ''}><span class="longo">${R.esc(m.rotulo)}</span><span class="curto" aria-hidden="true">${R.esc(curto)}</span></a>`;
  }).join('') + '<span class="indicador" aria-hidden="true"></span>';
  const mudouModulo = document.getElementById('abas').dataset.modulo !== atual.modulo;
  document.getElementById('abas').dataset.modulo = atual.modulo;
  document.getElementById('abas').innerHTML = PAGINAS.filter((p) => p.modulo === atual.modulo)
    .map((p) => `<a href="#/${p.id}" data-pagina="${p.id}"${p.id === atual.id ? ' aria-current="page"' : ''}>${R.esc(p.titulo)}</a>`)
    .join('') + '<span class="indicador" aria-hidden="true"></span>';
  if (mudouModulo) posicoes.delete('abas'); // outro módulo: o marcador nasce no lugar
  posicionarIndicador('modulos');
  posicionarIndicador('abas');
  document.querySelector('#abas [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// Troca de página com View Transitions (o conteúdo sai para cima e o novo
// sobe), quando o navegador suporta e o movimento é permitido.
function trocarPagina(opcoes) {
  if (opcoes?.focar && document.startViewTransition && !R.reduzMovimento.matches) {
    return document.startViewTransition(() => montarPagina(opcoes)).updateCallbackDone;
  }
  montarPagina(opcoes);
  return Promise.resolve();
}

function montarPagina({ focar = false } = {}) {
  const p = paginaPorId(estado.pagina);
  document.title = `${p.titulo} · Portfólio · Consulta`;
  desenharNavegacao();
  montarBarra();
  R.esquecerTabelas();
  const main = document.getElementById('conteudo');
  main.innerHTML = `
    <div class="entra">
      ${R.cabecalho({ titulo: p.titulo, descricao: p.descricao })}
      <div id="erro-pagina"></div>
      <div id="corpo-pagina">${p.montar(estado)}</div>
    </div>`;
  R.liberarGraficos();
  R.revelar(main);
  R.letreiro(document.getElementById('titulo-pagina'));
  if (focar) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.getElementById('titulo-pagina')?.focus({ preventScroll: true });
  }
}

// ─── Início ────────────────────────────────────────────────────────────
async function iniciar() {
  if (!D.configurado()) {
    telaMensagem('Configuração<br><em>pendente<span class="ponto">.</span></em>', {
      titulo: 'O site ainda não foi ligado ao banco.',
      detalhe: 'Preencha web/js/config.js com a URL do projeto e a chave anon do Supabase.',
    });
    return;
  }
  if (D.DEMO) {
    // banco da demonstração sobe no navegador (alguns segundos na 1ª vez)
    telaCarregando('Abrindo a demonstração…');
    try {
      await D.prepararDemo((msg) => { const el = document.getElementById('carregando-msg'); if (el) el.textContent = msg; });
    } catch (e) {
      telaMensagem('Não foi possível<br><em>abrir a demonstração<span class="ponto">.</span></em>', {
        titulo: 'O banco da demonstração não carregou.', detalhe: e.message,
      });
      return;
    }
  }
  let sessao;
  try {
    sessao = await D.sessaoAtual(); // também troca o ?code= do link mágico pela sessão
  } catch (e) {
    telaEntrada({ mensagem: e, erro: true });
    return;
  }
  if (new URLSearchParams(location.search).has('code')) {
    history.replaceState(null, '', location.pathname + location.hash);
  }
  if (!sessao) {
    telaEntrada();
    return;
  }

  try {
    if (!(await D.estaAutorizado())) {
      telaSemAcesso(sessao.user.email);
      return;
    }
  } catch (e) {
    telaMensagem('Não foi possível<br><em>verificar o acesso.</em>', e);
    return;
  }

  D.aoMudarSessao((evento) => {
    if (evento === 'SIGNED_OUT') telaEntrada({ mensagem: 'Sua sessão terminou. Entre de novo.' });
  });

  montarCasca(sessao.user.email);
  definirMontagem(trocarPagina);
  lerDoHash();
  montarPagina();
  aplicarFiltros();
}

iniciar();
