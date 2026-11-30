// Testa migrations + seed num Postgres em memória (PGlite), sem precisar de Supabase.
// Uso:  cd tests && npm install && npm test
//
// Simula o que o Supabase já traz pronto: schemas auth/extensions, papéis
// anon/authenticated e os grants padrão do schema public. pg_cron não existe
// no PGlite, então a migration de agendamento é pulada (só checada a sintaxe no Supabase).

import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const db = new PGlite({ extensions: { pg_trgm } });

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '  ok ' : '  FALHOU'}  ${msg}`);
  if (!cond) falhas++;
};

// ─── Stub do ambiente Supabase ─────────────────────────────────────────
await db.exec(`
  create schema extensions;
  create schema auth;
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create function auth.email() returns text language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.email', true), '') $$;
  grant usage on schema auth, extensions, public to anon, authenticated, service_role;
  grant execute on function auth.email() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);

// ─── Migrations ────────────────────────────────────────────────────────
const pastaMig = join(raiz, 'supabase', 'migrations');
for (const arq of readdirSync(pastaMig).filter((f) => f.endsWith('.sql')).sort()) {
  if (arq.includes('cron')) {
    console.log(`  --   ${arq} (pulada: pg_cron não existe no PGlite)`);
    continue;
  }
  try {
    await db.exec(readFileSync(join(pastaMig, arq), 'utf8'));
    console.log(`  ok   migration ${arq}`);
  } catch (e) {
    console.error(`  FALHOU migration ${arq}: ${e.message}`);
    process.exit(1);
  }
}

// ─── Seed ──────────────────────────────────────────────────────────────
await db.exec(readFileSync(join(raiz, 'supabase', 'seed', 'seed.sql'), 'utf8'));
const um = async (sql, params) => (await db.query(sql, params)).rows[0];

console.log('\nVolumes do seed');
for (const t of ['dim_curso', 'map_curso_codigo', 'dim_unidade', 'dim_polo', 'fato_sku',
  'sku_snapshot_mensal', 'calendario_captacao', 'solicitacao', 'solicitacao_etapa', 'curso_fdi',
  'pedido_informacao', 'usuario_autorizado']) {
  const { n } = await um(`select count(*)::int as n from public.${t}`);
  console.log(`       ${t.padEnd(22)} ${n}`);
}

console.log('\nCoerência');
ok((await um(`select count(*)::int n from public.sku_snapshot_mensal`)).n > 0, 'snapshot tem linhas');
ok((await um(`select count(distinct mes_ref)::int n from public.sku_snapshot_mensal`)).n === 13,
  'snapshot tem 13 meses (permite comparar com o ano anterior)');
ok((await um(`select count(*)::int n from public.solicitacao where id_pai is not null`)).n > 0, 'há sub-IDs');
ok((await um(`select count(*)::int n from public.fato_sku s join public.map_curso_codigo m
  using (cod_curso_original) where m.cod_curso_mestre <> s.cod_curso_mestre or m.forma_entrega <> s.forma_entrega`)).n === 0,
  'fato_sku coerente com map_curso_codigo (mestre e forma de entrega)');
ok((await um(`select count(*)::int n from public.fato_sku s join public.dim_polo p using (cod_polo)
  where p.cod_unidade <> s.cod_unidade`)).n === 0, 'SKU de polo aponta para a unidade-mãe do polo');

// ─── RLS ───────────────────────────────────────────────────────────────
console.log('\nSegurança (RLS)');
const comoPapel = async (papel, email, sql) => {
  await db.exec(`set role ${papel}; select set_config('request.jwt.claim.email', '${email ?? ''}', false);`);
  try {
    return { linhas: (await db.query(sql)).rows, erro: null };
  } catch (e) {
    return { linhas: [], erro: e.message };
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.email', '', false);`);
  }
};

const semRls = await um(`select count(*)::int n from pg_tables t join pg_class c on c.relname = t.tablename
  and c.relnamespace = 'public'::regnamespace where t.schemaname = 'public' and not c.relrowsecurity`);
ok(semRls.n === 0, 'RLS ativo em todas as tabelas do schema public');

let r = await comoPapel('anon', null, 'select count(*)::int n from public.fato_sku');
ok(!r.erro && r.linhas[0].n === 0, 'anon (modo login) não vê nenhum SKU');

r = await comoPapel('authenticated', 'pessoa.portfolio@exemplo.com.br', 'select count(*)::int n from public.fato_sku');
ok(!r.erro && r.linhas[0].n > 0, 'usuário autorizado vê os SKUs');

r = await comoPapel('authenticated', 'PESSOA.PORTFOLIO@exemplo.com.br', 'select count(*)::int n from public.fato_sku');
ok(!r.erro && r.linhas[0].n > 0, 'e-mail com maiúsculas também é reconhecido');

r = await comoPapel('authenticated', 'pessoa.inativa@exemplo.com.br', 'select count(*)::int n from public.fato_sku');
ok(!r.erro && r.linhas[0].n === 0, 'usuário inativo não vê nada');

r = await comoPapel('authenticated', 'intruso@exemplo.com', 'select count(*)::int n from public.fato_sku');
ok(!r.erro && r.linhas[0].n === 0, 'e-mail fora da lista não vê nada');

r = await comoPapel('authenticated', 'pessoa.gtm@exemplo.com.br', 'select email from public.usuario_autorizado');
ok(!r.erro && r.linhas.length === 1 && r.linhas[0].email === 'pessoa.gtm@exemplo.com.br',
  'lista de autorizados não vaza: cada um vê só a própria linha');

r = await comoPapel('authenticated', 'pessoa.portfolio@exemplo.com.br', 'select valor from public.config');
ok(!!r.erro, 'config não é legível pelo front');

r = await comoPapel('authenticated', 'pessoa.portfolio@exemplo.com.br',
  `update public.dim_curso set nome_padronizado = 'X' where cod_curso_mestre = 100`);
ok(!!r.erro, 'front não consegue escrever (update negado)');

r = await comoPapel('authenticated', 'pessoa.portfolio@exemplo.com.br',
  `insert into public.usuario_autorizado (email, nome, area) values ('eu@x.com', 'x', 'x')`);
ok(!!r.erro, 'front não consegue se autoautorizar (insert negado)');

await db.exec(`update public.config set valor = 'publico' where chave = 'modo_acesso'`);
r = await comoPapel('anon', null, 'select count(*)::int n from public.fato_sku');
ok(!r.erro && r.linhas[0].n > 0, 'modo público: anon passa a ler (troca só em config)');
await db.exec(`update public.config set valor = 'login' where chave = 'modo_acesso'`);

// ─── Testes das RPCs (se existirem) ────────────────────────────────────
try {
  const { testarRpcs } = await import('./testar_rpcs.mjs');
  await testarRpcs({ db, ok, um, comoPapel });
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
}

console.log(falhas ? `\n${falhas} teste(s) falharam.` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
