// Monta um Postgres em memória (PGlite) com migrations + seed, simulando
// o que o Supabase traz pronto (schemas auth/extensions, papéis, grants padrão).
// Usado pelos testes e pelo servidor local de desenvolvimento.

import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function montarBanco({ log = () => {} } = {}) {
  const db = new PGlite({ extensions: { pg_trgm } });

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

  const pastaMig = join(RAIZ, 'supabase', 'migrations');
  for (const arq of readdirSync(pastaMig).filter((f) => f.endsWith('.sql')).sort()) {
    if (arq.includes('cron')) {
      log(`  --   ${arq} (pulada: pg_cron não existe no PGlite)`);
      continue;
    }
    try {
      await db.exec(readFileSync(join(pastaMig, arq), 'utf8'));
      log(`  ok   migration ${arq}`);
    } catch (e) {
      throw new Error(`migration ${arq}: ${e.message}`);
    }
  }

  await db.exec(readFileSync(join(RAIZ, 'supabase', 'seed', 'seed.sql'), 'utf8'));
  return db;
}

// Executa uma consulta como um papel do Supabase (anon/authenticated) com o
// e-mail do JWT, dentro de uma transação para não vazar o papel.
export async function comoPapel(db, papel, email, sql, params = []) {
  if (!['anon', 'authenticated'].includes(papel)) throw new Error('papel inválido');
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${papel}`);
    await tx.query(`select set_config('request.jwt.claim.email', $1, true)`, [email ?? '']);
    return tx.query(sql, params);
  });
}
