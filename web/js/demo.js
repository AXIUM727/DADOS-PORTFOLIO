// Modo demonstração: o banco (migrations + seed fictício) roda dentro do
// navegador com PGlite (Postgres em WebAssembly). Responde às mesmas RPCs
// que o Supabase, com o mesmo RLS, no formato do PostgREST.
//
// Os arquivos vêm de duas formas:
//   - site publicado: buscados em demo/*.wasm|.data|.tar.gz
//   - arquivo HTML único: embutidos em base64 em window.__DEMO_RECURSOS__

import { PGlite } from '@electric-sql/pglite';

export const EMAIL_DEMO = 'pessoa.portfolio@exemplo.com.br';

let db = null;
let iniciando = null;
const assinaturas = new Map();

function base64ParaBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function recurso(nome) {
  const embutido = window.__DEMO_RECURSOS__?.[nome];
  if (embutido) return new Blob([base64ParaBytes(embutido)]);
  const r = await fetch(`demo/${nome}`);
  if (!r.ok) throw new Error(`Não foi possível carregar ${nome} (${r.status}).`);
  return r.blob();
}

export function iniciar(aoProgresso = () => {}) {
  iniciando ??= (async () => {
    aoProgresso('Carregando o banco de dados…');
    const [wasm, initdb, dados, trgm, banco] = await Promise.all([
      recurso('pglite.wasm'), recurso('initdb.wasm'), recurso('pglite.data'), recurso('pg_trgm.tar.gz'), recurso('banco.tar.gz'),
    ]);
    aoProgresso('Preparando o Postgres no navegador…');
    const [pgliteWasmModule, initdbWasmModule] = await Promise.all([
      WebAssembly.compile(await wasm.arrayBuffer()),
      WebAssembly.compile(await initdb.arrayBuffer()),
    ]);
    const urlTrgm = URL.createObjectURL(trgm);
    db = await PGlite.create({
      pgliteWasmModule,
      initdbWasmModule,
      fsBundle: dados,
      loadDataDir: banco,
      extensions: { pg_trgm: { name: 'pg_trgm', setup: async () => ({ bundlePath: new URL(urlTrgm) }) } },
    });
    aoProgresso('Pronto.');
    return db;
  })();
  return iniciando;
}

// Parâmetros de cada RPC (nome → tipo), lidos do catálogo do Postgres.
async function assinatura(nome) {
  if (assinaturas.has(nome)) return assinaturas.get(nome);
  const { rows: proc } = await db.query(
    `select proretset from pg_proc where pronamespace = 'public'::regnamespace and proname = $1`, [nome]);
  let mapa = null;
  if (proc.length) {
    const { rows } = await db.query(`
      select a.nome, format_type(a.tipo, null) as tipo
      from pg_proc p cross join lateral unnest(p.proargnames, p.proargtypes::oid[]) as a(nome, tipo)
      where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [nome]);
    mapa = new Map(rows.map((r) => [r.nome, r.tipo]));
    mapa.conjunto = proc[0].proretset;
  }
  assinaturas.set(nome, mapa);
  return mapa;
}

// Mesma resposta que o supabase-js daria: { data, error }.
export async function rpc(nome, params = {}, { de = 0, ate = null } = {}) {
  await iniciar();
  if (!/^[a-z0-9_]+$/.test(nome)) return { data: null, error: { code: 'PGRST202', message: 'Função inválida.' } };
  const args = await assinatura(nome);
  if (!args) return { data: null, error: { code: 'PGRST202', message: `Função public.${nome} não encontrada.` } };
  const nomes = Object.keys(params).filter((n) => args.has(n));
  const chamada = `public.${nome}(${nomes.map((n, i) => `${n} => $${i + 1}::${args.get(n)}`).join(', ')})`;
  const limite = ate == null ? 1000 : Math.min(1000, ate - de + 1);
  const sql = args.conjunto
    ? `select t.* from ${chamada} as t offset ${Number(de) || 0} limit ${limite}`
    : `select ${chamada} as r`;
  try {
    const r = await db.transaction(async (tx) => {
      await tx.exec('set local role authenticated');
      await tx.query(`select set_config('request.jwt.claim.email', $1, true)`, [EMAIL_DEMO]);
      return tx.query(sql, nomes.map((n) => params[n]));
    });
    // datas chegam como Date (meia-noite UTC); o PostgREST devolve "AAAA-MM-DD"
    const linhas = args.conjunto
      ? r.rows.map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v instanceof Date ? v.toISOString().slice(0, 10) : v])))
      : null;
    return { data: args.conjunto ? linhas : r.rows[0].r, error: null };
  } catch (e) {
    return { data: null, error: { code: e.code || '', message: e.message } };
  }
}
