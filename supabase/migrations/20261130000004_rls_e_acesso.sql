-- 0004 · Acesso: RLS em todas as tabelas, só leitura, nada de escrita pelo front.
--
-- Como trocar login ↔ leitura pública (pendência 1):
--   update public.config set valor = 'publico' where chave = 'modo_acesso';
-- As políticas já cobrem anon e authenticated; a decisão fica toda em pode_ler().

-- ─── Funções de acesso ─────────────────────────────────────────────────

create or replace function public.usuario_liberado()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.usuario_autorizado u
    where u.email = lower(auth.email())
      and u.ativo
  );
$$;

create or replace function public.pode_ler()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select c.valor from public.config c where c.chave = 'modo_acesso') = 'publico' then true
    else public.usuario_liberado()
  end;
$$;

-- Funções não são executáveis por padrão (o Supabase concede EXECUTE a anon e
-- authenticated em toda função nova); cada RPC recebe grant explícito.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema resumo revoke execute on functions from public, anon, authenticated;
revoke execute on function public.usuario_liberado() from public, anon, authenticated;
revoke execute on function public.pode_ler() from public, anon, authenticated;
grant execute on function public.pode_ler() to anon, authenticated;

-- ─── Privilégios: front só lê ──────────────────────────────────────────

revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from anon, authenticated;
alter default privileges in schema public
  revoke insert, update, delete, truncate, references, trigger on tables from anon, authenticated;

-- Tabela interna: nem leitura.
revoke all on public.config from anon, authenticated;

-- ─── RLS ───────────────────────────────────────────────────────────────

alter table public.config               enable row level security;
alter table public.dim_curso            enable row level security;
alter table public.map_curso_codigo     enable row level security;
alter table public.dim_unidade          enable row level security;
alter table public.dim_polo             enable row level security;
alter table public.fato_sku             enable row level security;
alter table public.sku_snapshot_mensal  enable row level security;
alter table public.par_nome_semelhante  enable row level security;
alter table public.calendario_captacao  enable row level security;
alter table public.solicitacao          enable row level security;
alter table public.solicitacao_etapa    enable row level security;
alter table public.curso_fdi            enable row level security;
alter table public.pedido_informacao    enable row level security;
alter table public.usuario_autorizado   enable row level security;

-- config: sem política → ninguém do front lê.

-- Leitura condicionada a pode_ler(). O "(select ...)" faz o Postgres
-- avaliar a função uma vez por consulta, não uma vez por linha.
create policy leitura on public.dim_curso           for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.map_curso_codigo    for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.dim_unidade         for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.dim_polo            for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.fato_sku            for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.sku_snapshot_mensal for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.par_nome_semelhante for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.calendario_captacao for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.solicitacao         for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.solicitacao_etapa   for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.curso_fdi           for select to anon, authenticated using ((select public.pode_ler()));
create policy leitura on public.pedido_informacao   for select to anon, authenticated using ((select public.pode_ler()));

-- A lista de e-mails autorizados não é exposta: cada pessoa vê só a própria linha
-- (o front usa isso para saber se o login foi liberado).
create policy propria_linha on public.usuario_autorizado
  for select to authenticated
  using (email = lower((select auth.email())));
