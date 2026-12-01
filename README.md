# Portfólio · Consulta

Site de consulta do portfólio de cursos (marcas Estácio, Wyden e demais) para o time de Portfólio, GTM, BUs, Sites e áreas relacionadas. Num só lugar:

- **Análise de portfólio**: o que existe, onde existe e como muda ao longo do tempo.
- **Módulo GTM**: o que vai ser lançado, quando e de que tipo. Substitui as planilhas separadas por marca por um único link com filtros.

**Demonstração (dados fictícios):** https://portfolio-consulta-demo.vercel.app

![Página Composição no tema escuro](docs/imagens/composicao-escuro.png)

| Tema claro | Calendário de captação (GTM) |
|---|---|
| ![Tema claro](docs/imagens/composicao-claro.png) | ![Calendário](docs/imagens/calendario.png) |

---

## O que o site faz

| Módulo | Páginas |
|---|---|
| Análise de portfólio | Composição · Dinâmica · Cobertura · Polos e tipo de operação · Comparação · Sobreposição · Consulta (fichas) |
| GTM | Radar de lançamentos · Consulta centralizada · Calendário de captação · Tipo de demanda · FDI · Mapeamento de solicitações |

Em todas as páginas:

- filtros globais em cascata, salvos no endereço (dá para mandar o link de um recorte);
- exportação em **Excel (.xlsx)** ou **CSV**, escolhendo a fonte e as colunas;
- gráficos que abrem em tela cheia, com download em imagem ou dados;
- tema escuro ou claro;
- funciona igual no celular.

Como usar cada página: [docs/GUIA_DE_USO.md](docs/GUIA_DE_USO.md).

## Como funciona (resumo)

```
Fonte (arquivos/planilhas) ──► carga/ (Python, service_role) ──► Supabase (Postgres)
                                                                   ├─ public: tabelas + RLS + RPCs
                                                                   └─ resumo: materialized views (fora da API)
                                                                              │ supabase-js (chave anon + sessão)
                                                                              ▼
                                                               web/ — HTML, CSS e JS puro (sem framework)
```

O banco faz o trabalho pesado uma vez por dia; a página só filtra e desenha. Detalhes: [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Começar em 1 minuto (sem Supabase)

Requisitos: Node 20+ (e Python 3 com Playwright, só para os testes de navegador).

```bash
cd tests
npm install
npm run dev        # http://localhost:5173 — clique em "Enviar link de acesso" e entra direto
```

O servidor local imita o Supabase (RPCs, RLS e link mágico) sobre um Postgres em memória com dados fictícios.

```bash
npm test                         # testes do banco: migrations, RLS e todas as RPCs
python tests/verificar_site.py   # com o servidor rodando: todas as páginas em 1440px e 320px
```

## Documentação

| Documento | Para quem | Conteúdo |
|---|---|---|
| [GUIA_DE_USO.md](docs/GUIA_DE_USO.md) | quem usa o site | páginas, filtros, exportação, gráficos, tema |
| [ARQUITETURA.md](docs/ARQUITETURA.md) | quem mantém | camadas, fluxo de dados, estrutura de pastas, modo demonstração |
| [BANCO.md](docs/BANCO.md) | quem mantém | tabelas, views, RPCs (parâmetros e retorno), RLS, atualização |
| [DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) | quem mantém | rodar, testar, criar página, criar filtro, convenções |
| [DEPLOY.md](docs/DEPLOY.md) | quem publica | Supabase passo a passo, Vercel, arquivo HTML único, carga real |
| [REGRAS.md](docs/REGRAS.md) | todos | regras obrigatórias do projeto (SQL, segurança, JS, visual, vocabulário) |
| [SEGURANCA.md](docs/SEGURANCA.md) | quem mantém | modelo de acesso, RLS, CSP, segredos, checklist |
| [DECISOES.md](docs/DECISOES.md) | todos | por que cada escolha foi feita |
| [PENDENCIAS.md](docs/PENDENCIAS.md) | Portfólio | o que ainda precisa ser decidido e onde muda no código |
| [BRIEF.md](docs/BRIEF.md) | todos | especificação original do projeto |
| [CLAUDE.md](CLAUDE.md) | assistentes de IA | resumo das regras para quem edita o código com IA |
| [CONTEXTO.md](CONTEXTO.md) | quem retoma o projeto | histórico, onde está cada coisa, contas, como retomar e o que falta |

## Estrutura do repositório

```
├─ web/                  site (HTML/CSS/JS puro)
│  ├─ index.html
│  ├─ css/estilo.css     todo o visual (temas escuro e claro, celular)
│  ├─ js/                dados · filtros · render · app · ferramentas · exportar · demo · tema · config
│  ├─ paginas/           uma página por arquivo (13 no total)
│  ├─ fontes/            Nunito Sans (servida pelo site)
│  └─ vendor/            supabase-js e Chart.js (versões fixas, sem CDN)
├─ supabase/
│  ├─ migrations/        SQL numerado: tabelas, índices, RLS, views, RPCs, cron, exportação
│  └─ seed/              gerador de dados fictícios (gerar_seed.py → seed.sql)
├─ tests/                testes do banco, servidor local e verificação no navegador
├─ deploy/               build da demonstração (site estático + HTML único)
├─ carga/                script de carga da base real (a fazer — aguarda formato da base)
├─ docs/                 documentação
└─ .github/              testes automáticos, modelos de issue e pull request
```

## Estado

| Etapa | Situação |
|---|---|
| Banco: tabelas, índices, RLS, views, RPCs, cron | pronto e testado |
| Site: 13 páginas, filtros, exportação, temas, celular | pronto e testado |
| Demonstração publicada + arquivo HTML único | pronto |
| Ligar ao Supabase de verdade | aguardando projeto Supabase |
| Carga da base real (`carga/`) | aguardando formato da base e [pendências](docs/PENDENCIAS.md) |
| Auditoria de segurança antes de publicar com dados reais | a fazer ([checklist](docs/SEGURANCA.md#checklist-antes-de-publicar)) |

---

Uso interno. Os dados do repositório e da demonstração são **fictícios**.
