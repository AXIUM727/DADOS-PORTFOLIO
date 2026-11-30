-- 0001 · Extensões, schema interno e parâmetros configuráveis
-- pg_trgm: busca por nome e pares de nomes semelhantes.
-- pg_cron é habilitado na migration de agendamento (0006).

create extension if not exists pg_trgm with schema extensions;

-- Schema interno: materialized views e funções auxiliares.
-- NÃO adicionar "resumo" em "Exposed schemas" da API do Supabase.
create schema if not exists resumo;
revoke all on schema resumo from public, anon, authenticated;

-- Parâmetros que dependem das pendências da seção 8 do brief.
-- Mudar aqui não exige mudar código.
create table public.config (
  chave      text primary key,
  valor      text not null,
  descricao  text not null
);

insert into public.config (chave, valor, descricao) values
  ('modo_acesso',            'login', 'login = só e-mails em usuario_autorizado; publico = leitura sem login (pendência 1)'),
  ('limiar_similaridade',    '0.45',  'similarity() mínima para sugerir par de nomes duplicados (pg_trgm)'),
  ('raio_vizinhanca_km',     '50',    'raio para considerar unidades vizinhas (pendência: critério de vizinhança)'),
  ('vizinhanca_mesmo_municipio', 'true', 'unidades da mesma marca no mesmo município são vizinhas'),
  ('cluster_faixa_media_skus',  '100', 'a partir deste nº de SKUs ativos a unidade é MÉDIA (pendência: critério de cluster)'),
  ('cluster_faixa_grande_skus', '180', 'a partir deste nº de SKUs ativos a unidade é GRANDE'),
  ('limiar_portfolio_base',  '0.5',   'curso presente em ao menos esta fração das unidades da marca = portfólio base; abaixo = nichado');
