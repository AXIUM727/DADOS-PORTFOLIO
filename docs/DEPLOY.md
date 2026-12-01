# Deploy

Há duas formas de publicar: a **demonstração** (dados fictícios, sem backend, já no ar) e a **produção** (Supabase com dados reais e login).

## Demonstração

Publicada em **https://portfolio-consulta-demo.vercel.app** (projeto Vercel `portfolio-consulta-demo`).

```bash
cd deploy
npm install                 # uma vez
npm run build               # gera deploy/dist e deploy/saida/portfolio-consulta.html
npm run servir              # opcional: testa em http://localhost:5174
cd dist
npx vercel login            # uma vez por máquina
npx vercel deploy --prod --yes
```

O build:

1. monta o banco (migrations + seed) em memória e o salva pronto em `dist/demo/banco.tar.gz`;
2. copia o WebAssembly do PGlite e a extensão `pg_trgm` para `dist/demo/`;
3. empacota o JS (esbuild) com `AMBIENTE = 'demo'`;
4. ajusta a CSP para permitir WebAssembly (`'wasm-unsafe-eval'`);
5. gera `vercel.json` com cabeçalhos de segurança;
6. gera o **arquivo HTML único** `deploy/saida/portfolio-consulta.html`.

### Arquivo HTML único

`portfolio-consulta.html` (~33 MB) leva **tudo dentro**: código, estilos, fontes, Chart.js, o Postgres em WebAssembly e o banco com os dados fictícios. Abre com dois cliques, sem internet e sem instalar nada. Serve para mandar por e-mail/Teams ou abrir numa reunião sem rede.

## Produção (Supabase)

### 1. Criar o projeto

1. Crie o projeto no Supabase (região São Paulo).
2. *Settings → API → Exposed schemas*: deixe só `public`. **Não** inclua `resumo`.
3. *Database → Extensions*: confirme `pg_trgm` e `pg_cron` (as migrations tentam habilitar).

### 2. Aplicar as migrations

Pelo SQL Editor, rode os arquivos de `supabase/migrations/` **em ordem**. Ou, com o Supabase CLI:

```bash
supabase link --project-ref SEU_PROJETO
supabase db push
```

### 3. Acesso

1. *Authentication → Providers → Email*: habilite **Magic Link**.
2. *Authentication → Sign In / Up*: **desligue o cadastro aberto** (*Allow new users to sign up*). O site pede o link com `shouldCreateUser: false`; só entra quem foi convidado.
3. *Authentication → URL Configuration*: em **Site URL** e **Redirect URLs**, coloque o endereço do site.
4. Convide cada pessoa em *Authentication → Users → Invite* e cadastre o e-mail na lista de autorizados (pelo SQL Editor, nunca pelo front):

   ```sql
   insert into public.usuario_autorizado (email, nome, area) values
     ('nome.sobrenome@empresa.com.br', 'Nome Sobrenome', 'GTM');
   -- desligar alguém sem apagar:
   update public.usuario_autorizado set ativo = false where email = '…';
   ```

### 4. Dados

- **Para testar** com dados fictícios: rode `supabase/seed/seed.sql` no SQL Editor.
- **Base real**: pelo script de carga (`carga/`), quando o formato da base for definido. Ver [carga/README.md](../carga/README.md).

### 5. Ligar o site

Em `web/js/config.js`:

```js
export const CONFIG = Object.freeze({
  SUPABASE_URL: 'https://SEU_PROJETO.supabase.co',
  SUPABASE_ANON_KEY: 'chave anon public',   // Settings → API. NUNCA a service_role.
  AMBIENTE: 'producao',
});
```

A chave **anon** é pública por natureza; quem protege os dados é o RLS + login.

### 6. Publicar o site

O site de produção é a pasta `web/` como está (sem build). Na Vercel:

```bash
cd web
npx vercel deploy --prod --yes
```

Confira a CSP em `web/index.html`: `connect-src` já permite `https://*.supabase.co`.

### 7. Antes de abrir para as pessoas

Siga o [checklist de segurança](SEGURANCA.md#checklist-antes-de-publicar), inclusive a auditoria.

## Plano gratuito do Supabase: pausa por inatividade

Projetos gratuitos **pausam após 7 dias sem acesso**. Pausado, o site mostra "Sem conexão com o banco" e o `pg_cron` não roda. Opções: plano pago, ou uma rotina externa que acesse o site periodicamente.
