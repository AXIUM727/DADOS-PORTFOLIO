-- 0008 · Atualização diária dos resumos via pg_cron
-- No Supabase: Database → Extensions → habilitar pg_cron (ou esta migration o faz).
-- Horário em UTC: 06:00 UTC = 03:00 em Brasília, antes do expediente.
--
-- Atenção ao plano gratuito: o projeto pausa após 7 dias sem atividade e o
-- pg_cron não roda com o projeto pausado (item do checklist de publicação).

create extension if not exists pg_cron;

select cron.unschedule(jobid) from cron.job where jobname = 'atualizar-resumos';

select cron.schedule(
  'atualizar-resumos',
  '0 6 * * *',
  $$select resumo.atualizar()$$
);
