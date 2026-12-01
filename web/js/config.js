// Configuração pública do front-end.
// A chave anon é pública por natureza: quem protege os dados é o RLS + login.
// NUNCA coloque a service_role aqui (nem em nenhum arquivo de web/).
export const CONFIG = Object.freeze({
  SUPABASE_URL: '',        // ex.: https://SEU-PROJETO.supabase.co
  SUPABASE_ANON_KEY: '',   // Settings → API → anon public
  AMBIENTE: 'producao',
});
