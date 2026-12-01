# Contexto do projeto

Resumo de tudo o que foi feito, onde as coisas estão e como continuar. Atualizado em **30/11/2026**.

## Em uma frase

Site de consulta do portfólio de cursos (Estácio, Wyden…) com dois módulos, **Análise de portfólio** e **GTM**, feito em Supabase + HTML/CSS/JS puro, pronto e testado com **dados fictícios**, esperando o Supabase real e a base de dados real.

## Onde está cada coisa

| O quê | Onde |
|---|---|
| Código (cópia de trabalho principal) | `D:\Projetos\DADOS-PORTFOLIO` |
| Cópia na Área de Trabalho | `C:\Users\Pichau\Desktop\DADOS-PORTFOLIO` |
| Repositório no GitHub (**privado**) | https://github.com/AXIUM727/DADOS-PORTFOLIO |
| Testes automáticos do GitHub | aba **Actions** do repositório (rodam a cada envio) |
| Demonstração publicada (dados fictícios) | https://portfolio-consulta-demo.vercel.app |
| Arquivo HTML único da demonstração | `demonstracao/portfolio-consulta.html` (na cópia da Área de Trabalho) ou gerado por `deploy/` |
| Especificação original | `docs/BRIEF.md` |

## Contas usadas

| Serviço | Conta | Observação |
|---|---|---|
| GitHub (dono do repositório) | **AXIUM727** | conta ativa no `gh` desta máquina, com permissão `workflow` |
| GitHub (outra conta) | Josejunior-unv | também logada no `gh`; só tem leitura no repositório. Trocar: `gh auth switch` |
| Vercel | josejunior-unv | projeto `portfolio-consulta-demo`, no escopo `vest-paratodos` |
| Supabase | — | **ainda não criado** |

## O que foi feito (em ordem)

1. **Fundação:** repositório, `.gitignore`, `.env.example`, regras do projeto.
2. **Banco:** 9 migrations com tabelas, índices, `pg_trgm`, RLS em todas as tabelas, materialized views no schema `resumo`, 19 RPCs (uma por página + busca, fichas e exportação) e refresh diário via `pg_cron`.
3. **Dados fictícios:** gerador determinístico com 2 marcas, 20 unidades, 40 polos, 150 cursos, ~2.500 SKUs, 13 meses de histórico, 55 solicitações com sub-IDs, calendário, FDI e pedidos.
4. **Testes sem Supabase:** Postgres em memória (PGlite) para testar migrations, RLS e RPCs, mais um servidor local que imita o Supabase para rodar o site.
5. **Site:** 13 páginas (7 de portfólio, 6 do GTM), filtros em cascata salvos na URL, login por link mágico.
6. **Visual**, ajustado várias vezes a pedido:
   - preto e branco claro (Archivo);
   - escuro e laranja;
   - fontes "placar" (Big Shoulders);
   - **final: preto e azul com Nunito Sans**, mantendo todas as animações.
7. **Mais gráficos e animações:** letreiro no título, transições entre páginas, faixa rolante de números, números que contam, gráficos em cascata.
8. **Ferramentas:** modo claro/escuro, exportação em **Excel (.xlsx) e CSV** com escolha de fonte e colunas, gráficos ampliáveis com download, layout em cartões e seções.
9. **GTM reformulado:** linha do tempo no calendário, trilha de etapas, etiquetas de status, FDI em pontos.
10. **Celular:** tabelas viram cartões, testado em 320 e 390 px.
11. **Demonstração:** banco rodando no navegador, publicada na Vercel, mais um arquivo HTML único que abre sem internet.
12. **Repositório organizado:** documentação completa, testes automáticos no GitHub e repositório privado na conta AXIUM727.

Detalhes e motivos de cada escolha: `docs/DECISOES.md`.

## Preferências do usuário (valem para o que vier)

- Visual **preto e azul**, nunca roxo/lilás; tema claro opcional.
- Fonte **arredondada e larga** (Nunito Sans). Fontes condensadas ou quadradas foram recusadas.
- **Muito movimento e transições**, mas sempre respeitando "reduzir movimento".
- Organização em **cartões e seções**; celular no mesmo nível do computador.
- Em escolhas subjetivas (cor, fonte), mostrar 2 ou 3 opções antes de trocar.

## Como retomar

```bash
# rodar o site com dados fictícios (sem Supabase)
cd tests
npm install
npm run dev                         # http://localhost:5173 → "Enviar link de acesso" entra direto

# testar
npm test                            # banco, RLS e RPCs
python tests/verificar_site.py      # com o servidor rodando: todas as páginas no navegador

# atualizar a demonstração publicada
cd deploy
npm install
npm run build
cd dist
npx vercel deploy --prod --yes
```

Para continuar com um assistente de IA: abra esta pasta e peça para ler `CLAUDE.md` e este `CONTEXTO.md`.

## O que falta

| Pendência | Próximo passo |
|---|---|
| **Supabase real** | criar o projeto e seguir `docs/DEPLOY.md` (migrations, login, convidar pessoas, preencher `web/js/config.js`) |
| **Carga da base real** | definir o formato da base e escrever `carga/carregar.py` (ver `carga/README.md`) |
| **Decisões de negócio** | chave do curso mestre, SKU de EAD no polo ou na unidade, critérios de cluster e vizinhança, significado do FDI, origem das datas e do PortFlow (ver `docs/PENDENCIAS.md`) |
| **Valores reais** | confirmar nomes de status, etapas, tipologias e marcos, que hoje são inventados no seed |
| **Auditoria de segurança** | antes de abrir com dados reais (`docs/SEGURANCA.md`) |
| Aviso nos testes do GitHub | as ações usadas rodam em Node 20, que está sendo descontinuado; atualizar as versões quando sair a próxima |

## Documentação

`README.md` (visão geral) · `docs/GUIA_DE_USO.md` · `docs/ARQUITETURA.md` · `docs/BANCO.md` · `docs/DESENVOLVIMENTO.md` · `docs/DEPLOY.md` · `docs/REGRAS.md` · `docs/SEGURANCA.md` · `docs/DECISOES.md` · `docs/PENDENCIAS.md` · `CLAUDE.md` · `CONTRIBUTING.md`
