// ─── Bloco 1: BUSCAR ───────────────────────────────────────────────────
// Tudo que fala com o Supabase passa por aqui: sessão, autorização e RPCs.
// Nenhuma outra parte do site chama a rede.

import { CONFIG } from './config.js';

const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map(); // chave "rpc|params" -> { quando, promessa }

let sb = null;

// Modo demonstração: banco no navegador (js/demo.js), carregado só quando
// AMBIENTE = 'demo'. O import dinâmico mantém o PGlite fora do site normal.
export const DEMO = CONFIG.AMBIENTE === 'demo';
let moduloDemo = null;
const demo = async () => (moduloDemo ??= await import('./demo.js'));
export async function prepararDemo(aoProgresso) {
  const m = await demo();
  await m.iniciar(aoProgresso);
}

export function configurado() {
  return DEMO || Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
}

// Chamada de RPC no Supabase ou no banco da demonstração; mesma resposta { data, error }.
async function chamarRpc(nome, p, faixa) {
  if (DEMO) return (await demo()).rpc(nome, p, faixa);
  const consulta = cliente().rpc(nome, p);
  return faixa ? consulta.range(faixa.de, faixa.ate) : consulta;
}

export function cliente() {
  if (sb) return sb;
  if (!configurado()) throw new ErroDados('O site ainda não foi ligado ao banco.', 'Preencha web/js/config.js com a URL e a chave anon do Supabase.');
  sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
    auth: {
      flowType: 'pkce',          // o link mágico volta com ?code=, sem token na URL
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'portfolio-consulta-sessao',
    },
  });
  return sb;
}

export class ErroDados extends Error {
  constructor(titulo, detalhe = '', codigo = '') {
    super(titulo);
    this.titulo = titulo;
    this.detalhe = detalhe;
    this.codigo = codigo;
  }
}

// Erros do PostgREST/Postgres → mensagem que a pessoa entende.
function traduzir(error) {
  const msg = error?.message || String(error);
  const code = error?.code || '';
  if (code === '42501' || /Acesso não autorizado|permission denied/i.test(msg)) {
    return new ErroDados('Seu acesso não está liberado.', 'Peça ao time de Portfólio para incluir seu e-mail na lista de acesso.', code);
  }
  if (code === 'PGRST301' || /JWT/i.test(msg)) {
    return new ErroDados('Sua sessão expirou.', 'Entre de novo com o link enviado por e-mail.', code);
  }
  if (code === 'PGRST202') {
    return new ErroDados('Esta consulta não existe no banco.', 'As migrations podem não ter sido aplicadas. ' + msg, code);
  }
  if (code === 'P0002' || code === '22023') return new ErroDados(msg, '', code);
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
    return new ErroDados('Sem conexão com o banco.', 'Confira a internet. Se persistir, o projeto do Supabase pode estar pausado por inatividade.', 'rede');
  }
  return new ErroDados('Não foi possível carregar os dados.', msg, code);
}

// ─── Sessão e autorização ──────────────────────────────────────────────
export async function sessaoAtual() {
  if (DEMO) return { user: { email: (await demo()).EMAIL_DEMO } };
  const { data, error } = await cliente().auth.getSession();
  if (error) throw traduzir(error);
  return data.session;
}

export async function enviarLinkMagico(email) {
  const destino = location.origin + location.pathname;
  const { error } = await cliente().auth.signInWithOtp({
    email,
    // Só entra quem já foi convidado no Supabase Auth; ninguém se cadastra sozinho.
    options: { emailRedirectTo: destino, shouldCreateUser: false },
  });
  if (error) {
    if (/signups not allowed|not allowed|user not found/i.test(error.message)) {
      throw new ErroDados('Este e-mail não tem acesso.', 'Peça ao time de Portfólio para liberar seu e-mail.');
    }
    if (/rate limit|too many/i.test(error.message)) {
      throw new ErroDados('Muitos pedidos de link em pouco tempo.', 'Espere um minuto e tente de novo.');
    }
    throw traduzir(error);
  }
}

export async function sair() {
  cache.clear();
  if (DEMO) return;
  await cliente().auth.signOut();
}

export function aoMudarSessao(callback) {
  if (DEMO) return null;
  return cliente().auth.onAuthStateChange((evento, sessao) => callback(evento, sessao));
}

// A política RLS só devolve a linha da própria pessoa, e só se ela estiver ativa.
export async function estaAutorizado() {
  if (DEMO) return true;
  const { data, error } = await cliente().from('usuario_autorizado').select('email').limit(1);
  if (error) throw traduzir(error);
  return data.length > 0;
}

// ─── RPCs com cache por combinação de filtros ──────────────────────────
// Parâmetros vazios viram null (= não filtrar) e a ordem das chaves é
// normalizada para que a mesma combinação sempre caia na mesma entrada.
function normalizar(params) {
  const saida = {};
  for (const chave of Object.keys(params).sort()) {
    const v = params[chave];
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    saida[chave] = Array.isArray(v) ? [...v].sort() : v;
  }
  return saida;
}

export async function rpc(nome, params = {}, { semCache = false } = {}) {
  const p = normalizar(params);
  const chave = `${nome}|${JSON.stringify(p)}`;
  const agora = Date.now();
  const emCache = cache.get(chave);
  if (!semCache && emCache && agora - emCache.quando < CACHE_TTL_MS) return emCache.promessa;

  const promessa = chamarRpc(nome, p).then(({ data, error }) => {
    if (error) throw traduzir(error);
    return data;
  });
  cache.set(chave, { quando: agora, promessa });
  promessa.catch(() => cache.delete(chave)); // erro não fica em cache
  return promessa;
}

// RPC que devolve linhas, buscada de 1000 em 1000 (limite do PostgREST).
// Sem cache: é usada na exportação, que precisa do dado mais recente.
export async function rpcPaginado(nome, params = {}, { aoProgresso = () => {}, tamanho = 1000, maximo = 500000 } = {}) {
  const p = normalizar(params);
  const linhas = [];
  for (let de = 0; de < maximo; de += tamanho) {
    const { data, error } = await chamarRpc(nome, p, { de, ate: de + tamanho - 1 });
    if (error) throw traduzir(error);
    linhas.push(...data);
    aoProgresso(linhas.length);
    if (data.length < tamanho) break;
  }
  return linhas;
}

export function limparCache() {
  cache.clear();
}
