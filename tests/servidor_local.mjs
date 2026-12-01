// Servidor local de desenvolvimento: serve web/ e imita as partes do Supabase
// que o site usa, em cima do PGlite com migrations + seed (dados fictícios).
//
//   cd tests && npm run dev        →  http://localhost:5173
//
// - /rest/v1/rpc/<nome>        chama a função como anon/authenticated (RLS real)
// - /rest/v1/<tabela>?select=  leitura simples (usada para checar autorização)
// - /auth/v1/*                 link mágico com PKCE: o "e-mail" é impresso no
//                              terminal (e fica em /__dev/ultimo-link)
// NÃO é para produção. Os tokens daqui não têm assinatura de verdade.

import http from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { montarBanco, comoPapel, RAIZ } from './banco_local.mjs';

const PORTA = Number(process.env.PORTA || 5173);
const ORIGEM = `http://localhost:${PORTA}`;
const CHAVE_ANON = 'chave-anon-local';
const PASTA_WEB = join(RAIZ, 'web');

console.log('Montando banco local (migrations + seed)…');
const db = await montarBanco();
console.log('Banco pronto.');

// ─── Auth simulado ─────────────────────────────────────────────────────
const codigosPkce = new Map();     // code -> { email, challenge }
const refreshTokens = new Map();   // refresh -> email
let ultimoLink = null;

const b64url = (buf) => Buffer.from(buf).toString('base64url');
function emitirJwt(email) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const payload = { sub: idDoEmail(email), email, role: 'authenticated', aud: 'authenticated', exp };
  return `${b64url(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${b64url(JSON.stringify(payload))}.local`;
}
function lerJwt(token) {
  try {
    const p = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    return p.exp > Date.now() / 1000 ? p : null;
  } catch {
    return null;
  }
}
const idDoEmail = (email) => createHash('sha256').update(email).digest('hex').slice(0, 32)
  .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
function usuario(email) {
  return {
    id: idDoEmail(email), aud: 'authenticated', role: 'authenticated', email,
    email_confirmed_at: new Date().toISOString(), app_metadata: { provider: 'email' },
    user_metadata: {}, created_at: new Date().toISOString(),
  };
}
function sessao(email) {
  const refresh = b64url(randomBytes(24));
  refreshTokens.set(refresh, email);
  return {
    access_token: emitirJwt(email), token_type: 'bearer', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: refresh, user: usuario(email),
  };
}

// Papel e e-mail a partir do cabeçalho Authorization, como o PostgREST faz.
function identidade(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token || token === CHAVE_ANON) return { papel: 'anon', email: null };
  const jwt = lerJwt(token);
  return jwt ? { papel: 'authenticated', email: jwt.email } : null;
}

// ─── Utilidades HTTP ───────────────────────────────────────────────────
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
};
function enviar(res, status, corpo, tipo = 'application/json') {
  const dados = typeof corpo === 'string' || Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo);
  res.writeHead(status, { 'content-type': tipo, 'cache-control': 'no-store' });
  res.end(dados);
}
const erroPg = (res, status, code, message) => enviar(res, status, { code, message, details: null, hint: null });
async function lerCorpo(req) {
  let s = '';
  for await (const c of req) s += c;
  try {
    return s ? JSON.parse(s) : {};
  } catch {
    return {};
  }
}

// Assinaturas das funções RPC (nome do parâmetro -> tipo), lidas do catálogo.
const assinaturas = new Map();
async function assinatura(nome) {
  if (assinaturas.has(nome)) return assinaturas.get(nome);
  const { rows } = await db.query(`
    select a.nome, format_type(a.tipo, null) as tipo
    from pg_proc p
    cross join lateral unnest(p.proargnames, p.proargtypes::oid[]) as a(nome, tipo)
    where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [nome]);
  const { rows: proc } = await db.query(
    `select proretset from pg_proc where pronamespace = 'public'::regnamespace and proname = $1`, [nome]);
  const mapa = proc.length ? new Map(rows.map((r) => [r.nome, r.tipo])) : null;
  if (mapa) mapa.conjunto = proc[0].proretset; // devolve várias linhas (setof/table)
  assinaturas.set(nome, mapa);
  return mapa;
}

const STATUS_PG = { '42501': 403, P0002: 404, '22023': 400, '22P02': 400, '22007': 400, '22008': 400 };

// ─── Rotas ─────────────────────────────────────────────────────────────
async function rotear(req, res) {
  const url = new URL(req.url, ORIGEM);
  const caminho = decodeURIComponent(url.pathname);

  // RPC
  const mRpc = caminho.match(/^\/rest\/v1\/rpc\/([a-z0-9_]+)$/);
  if (mRpc && req.method === 'POST') {
    const quem = identidade(req);
    if (!quem) return erroPg(res, 401, 'PGRST301', 'JWT expirado ou inválido.');
    const args = await assinatura(mRpc[1]);
    if (!args) return erroPg(res, 404, 'PGRST202', `Função public.${mRpc[1]} não encontrada.`);
    const corpo = await lerCorpo(req);
    const nomes = Object.keys(corpo);
    const desconhecido = nomes.find((n) => !args.has(n));
    if (desconhecido) return erroPg(res, 404, 'PGRST202', `Parâmetro ${desconhecido} não existe em ${mRpc[1]}.`);
    const chamada = `public.${mRpc[1]}(${nomes.map((n, i) => `${n} => $${i + 1}::${args.get(n)}`).join(', ')})`;
    // Funções que devolvem linhas: paginação com offset/limit, como o PostgREST.
    const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
    const limite = Math.min(1000, Number(url.searchParams.get('limit')) || 1000);
    const sql = args.conjunto
      ? `select t.* from ${chamada} as t offset ${offset} limit ${limite}`
      : `select ${chamada} as r`;
    try {
      const r = await comoPapel(db, quem.papel, quem.email, sql, nomes.map((n) => corpo[n]));
      return enviar(res, 200, args.conjunto ? r.rows : r.rows[0].r);
    } catch (e) {
      const status = STATUS_PG[e.code] ?? 400;
      return erroPg(res, e.code === '42501' && quem.papel === 'anon' ? 401 : status, e.code, e.message);
    }
  }

  // Leitura simples de tabela: /rest/v1/<tabela>?select=a,b&limit=n
  const mTab = caminho.match(/^\/rest\/v1\/([a-z_]+)$/);
  if (mTab && req.method === 'GET') {
    const quem = identidade(req);
    if (!quem) return erroPg(res, 401, 'PGRST301', 'JWT expirado ou inválido.');
    const cols = (url.searchParams.get('select') || '').split(',').filter((c) => /^[a-z_]+$/.test(c));
    const limite = Math.min(Number(url.searchParams.get('limit')) || 1000, 1000);
    if (!cols.length) return erroPg(res, 400, 'PGRST100', 'select obrigatório (nunca *).');
    try {
      const r = await comoPapel(db, quem.papel, quem.email,
        `select ${cols.join(', ')} from public.${mTab[1]} limit ${limite}`);
      return enviar(res, 200, r.rows);
    } catch (e) {
      return erroPg(res, e.code === '42501' ? 403 : 400, e.code, e.message);
    }
  }

  // Auth
  if (caminho === '/auth/v1/otp' && req.method === 'POST') {
    const c = await lerCorpo(req);
    const email = String(c.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+$/.test(email)) return enviar(res, 400, { code: 400, msg: 'E-mail inválido.' });
    const code = randomUUID();
    codigosPkce.set(code, { email, challenge: c.code_challenge });
    const destino = new URL(url.searchParams.get('redirect_to') || `${ORIGEM}/`);
    destino.searchParams.set('code', code);
    ultimoLink = destino.toString();
    console.log(`\n[link mágico simulado] ${email}\n  ${ultimoLink}\n`);
    return enviar(res, 200, {});
  }
  if (caminho === '/auth/v1/token' && req.method === 'POST') {
    const c = await lerCorpo(req);
    const tipo = url.searchParams.get('grant_type');
    if (tipo === 'pkce') {
      const reg = codigosPkce.get(c.auth_code);
      const desafio = c.code_verifier ? createHash('sha256').update(c.code_verifier).digest('base64url') : null;
      if (!reg || (reg.challenge && reg.challenge !== desafio)) {
        return enviar(res, 400, { error: 'invalid_grant', error_description: 'Link inválido ou já usado.' });
      }
      codigosPkce.delete(c.auth_code);
      return enviar(res, 200, sessao(reg.email));
    }
    if (tipo === 'refresh_token') {
      const email = refreshTokens.get(c.refresh_token);
      if (!email) return enviar(res, 400, { error: 'invalid_grant', error_description: 'Sessão expirada.' });
      refreshTokens.delete(c.refresh_token);
      return enviar(res, 200, sessao(email));
    }
    return enviar(res, 400, { error: 'unsupported_grant_type' });
  }
  if (caminho === '/auth/v1/user' && req.method === 'GET') {
    const quem = identidade(req);
    if (!quem || quem.papel !== 'authenticated') return enviar(res, 401, { code: 401, msg: 'Sem sessão.' });
    return enviar(res, 200, usuario(quem.email));
  }
  if (caminho === '/auth/v1/logout' && req.method === 'POST') {
    res.writeHead(204);
    return res.end();
  }
  if (caminho === '/__dev/ultimo-link') return enviar(res, 200, { link: ultimoLink });

  // Config do front apontando para este servidor
  if (caminho === '/js/config.js') {
    return enviar(res, 200, `export const CONFIG = Object.freeze({
  SUPABASE_URL: '${ORIGEM}',
  SUPABASE_ANON_KEY: '${CHAVE_ANON}',
  AMBIENTE: 'local',
});\n`, TIPOS['.js']);
  }

  // Arquivos estáticos de web/
  if (req.method !== 'GET' && req.method !== 'HEAD') return enviar(res, 405, { message: 'Método não permitido.' });
  const relativo = normalize(caminho === '/' ? '/index.html' : caminho).replace(/^([/\\])+/, '');
  const arquivo = join(PASTA_WEB, relativo);
  if (!arquivo.startsWith(PASTA_WEB + sep)) return enviar(res, 403, 'Proibido', 'text/plain');
  try {
    const dados = await readFile(arquivo);
    return enviar(res, 200, dados, TIPOS[extname(arquivo)] || 'application/octet-stream');
  } catch {
    return enviar(res, 404, 'Não encontrado', 'text/plain; charset=utf-8');
  }
}

http.createServer((req, res) => {
  rotear(req, res).catch((e) => {
    console.error(e);
    if (!res.headersSent) enviar(res, 500, { message: 'Erro interno do servidor local.' });
  });
}).listen(PORTA, () => {
  console.log(`\nSite local: ${ORIGEM}`);
  console.log('E-mails liberados no seed: pessoa.portfolio@exemplo.com.br, pessoa.gtm@exemplo.com.br');
});
