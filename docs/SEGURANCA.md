# Segurança

## Modelo de acesso

```
Navegador ── chave anon (pública) + JWT da sessão ──► PostgREST ──► Postgres
                                                                    │
                     RLS em toda tabela: pode_ler()                 │
                       ├─ modo 'login':  e-mail da sessão ∈ usuario_autorizado (ativo)
                       └─ modo 'publico': liberado
                     RPCs: resumo.exigir_acesso() antes de qualquer leitura
                     Views materializadas: schema "resumo", sem grant, fora da API
```

- **Login** por link mágico (Supabase Auth, fluxo **PKCE**: o link volta com `?code=`, sem token na URL).
- **Cadastro aberto desligado**: só entra quem foi convidado no Auth **e** está ativo em `usuario_autorizado`.
- O front **só lê**. Não existe política de escrita; `INSERT/UPDATE/DELETE/TRUNCATE` estão revogados de `anon` e `authenticated`.
- A `service_role` (que ignora o RLS) só existe no `.env` do script de carga, fora do repositório.

## O que os testes garantem

`npm test` (em `tests/`) verifica a cada execução, também no GitHub a cada push:

- RLS ativo em **todas** as tabelas do schema `public`;
- `anon` não lê nada no modo login;
- usuário autorizado lê; inativo e e-mail fora da lista não leem;
- e-mail com maiúsculas é reconhecido;
- a lista de autorizados não vaza (cada um vê só a própria linha);
- `config` não é legível pelo front;
- o front não consegue escrever nem se autoautorizar;
- views do schema `resumo` não são acessíveis diretamente;
- o front não consegue disparar o refresh;
- as RPCs recusam `anon` e e-mails não autorizados (as 19 RPCs começam por `resumo.exigir_acesso()`; o teste cobre composição e exportação);
- exportação respeita filtros e acesso;
- o modo público libera leitura trocando só a `config`.

## Proteções no navegador

| Proteção | Onde |
|---|---|
| **CSP**: `default-src 'self'`; scripts, estilos e fontes só do próprio site; conexão só com `*.supabase.co`; `object-src 'none'`; `base-uri 'none'` | `web/index.html` |
| Sem CDN: bibliotecas e fontes servidas pelo site, com versão fixa | `web/vendor/`, `web/fontes/` |
| Sem `style=""` nem `<script>` embutido (exigência da CSP); larguras dinâmicas via `el.style` | `render.js` |
| Escape de todo texto vindo do banco (`R.esc`) antes de virar HTML | páginas |
| Busca escapa curingas do `LIKE` (`%`, `_`, `\`) no servidor | RPCs `rpc_busca`, `rpc_gtm_consulta`, `rpc_gtm_fdi` |
| `referrer: no-referrer`, `robots: noindex` | `web/index.html` |
| Demonstração: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Permissions-Policy` | `deploy/dist/vercel.json` (gerado) |
| Exportação gerada no navegador (nenhum dado vai para terceiros) | `exportar.js` |

## Segredos

| Segredo | Onde fica | Nunca |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | `.env` da máquina que roda a carga | no repositório, no front, em mensagem |
| `SUPABASE_DB_URL` (senha do banco) | `.env` da carga | idem |
| Chave **anon** | `web/js/config.js` | — (é pública por natureza) |
| Token da Vercel | `npx vercel login` (fica no perfil do usuário) | dentro da pasta publicada |

O `.gitignore` cobre `.env`, `.env.*` (exceto `.env.example`), `.vercel/` e as saídas de build.

> Lição registrada: `vercel link` cria um `.env.local` dentro da pasta vinculada. Na publicação da demo ele **não** foi servido (conferido: 404), e foi apagado em seguida. Ao vincular de novo, confira e apague.

## Repositório público

O repositório `AXIUM727/DADOS-PORTFOLIO` está **público**. Ele não contém segredos nem dados reais (o seed é fictício), mas contém o brief e a estrutura interna. Avalie torná-lo privado antes de incluir qualquer informação sensível.

## Checklist antes de publicar

Antes de abrir para as pessoas **com dados reais**:

- [ ] `npm test` passando (RLS e RPCs)
- [ ] `python tests/verificar_site.py` passando
- [ ] Nenhuma `service_role` no front ou no repositório (`git grep -n service_role -- web/` só deve achar o comentário de aviso)
- [ ] *Exposed schemas* sem `resumo`
- [ ] Cadastro aberto desligado no Supabase Auth; Redirect URLs só com o endereço do site
- [ ] `usuario_autorizado` revisada (quem está ativo)
- [ ] `config.modo_acesso = 'login'`
- [ ] `pg_cron` agendado e pausa por inatividade tratada
- [ ] **Auditoria de segurança** seguindo a skill de referência do projeto: https://github.com/cloudflare/security-audit-skill
