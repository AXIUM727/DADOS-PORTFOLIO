# Guia de uso

Para quem consulta o site no dia a dia. Nenhum conhecimento técnico é necessário.

## Entrar

1. Abra o endereço do site e digite seu **e-mail corporativo**.
2. Clique em **Enviar link de acesso**. Chega um e-mail com um link.
3. Abra o link **no mesmo navegador** em que pediu. Ele vale por uma hora.

Só entra quem foi liberado pelo time de Portfólio. Se aparecer **"Acesso não liberado"**, peça para incluírem seu e-mail.

> Na demonstração (https://portfolio-consulta-demo.vercel.app) não há login: o site abre direto, com dados fictícios.

## A tela

```
┌ Portfólio · Consulta   [Análise de portfólio] [GTM]          ☀ Modo claro   Sair ┐
├ Composição  Dinâmica  Cobertura  Polos …                       ← páginas do módulo │
├ FILTROS [Marca ▾] [Forma de entrega ▾] [Região ▾] … [Limpar filtros]            │
├ ◆ CURSOS 139 ◆ SKUS ATIVOS 2.355 ◆ …                          ← faixa de números │
│                                                                                  │
│  Título da página                                     Estácio · EAD  [Exportar]  │
│  [números principais em cartões]                                                 │
│  ── VISÃO GERAL ──                                                               │
│  [gráfico  ⛶ Ampliar]   [gráfico  ⛶ Ampliar]                                     │
│  ── DETALHAMENTO ──                                                              │
│  [tabela]                                                                        │
└──────────────────────────────────────────────────────────────────────────────────┘
```

- **Módulos** no topo: *Análise de portfólio* e *GTM*.
- **Páginas** logo abaixo. Os filtros que existem nas duas páginas (como Marca) **continuam valendo** quando você troca de página.
- No canto direito do título aparece o **recorte atual** (ex.: "Estácio · EAD") e o botão **Exportar**.

## Filtros

- Clique num filtro para abrir a lista e marque uma ou mais opções. Os filtros com algo marcado ficam **azuis**.
- **Cascata**: as opções de cada filtro mostram só o que existe com os outros filtros aplicados. Ex.: com *Marca = Wyden*, a forma *Ao vivo* some, porque a Wyden não oferece.
- Uma opção marcada que deixou de existir no recorte continua visível, com a nota *"sem dados no recorte atual"*, para você poder desmarcar.
- **Limpar filtros** zera tudo da página.
- **O recorte fica no endereço da página.** Copie o link da barra do navegador e mande para alguém: a pessoa abre exatamente a mesma visão. Voltar e avançar no navegador também funcionam.
- Na **Dinâmica** e no **GTM** há os campos **De / Até** para escolher o período.

## Ler os números

- Os cartões grandes no topo são os indicadores da página. Passe o mouse para ver o número em azul.
- Quando você muda um filtro, os números **contam até o valor novo** e piscam em azul. Assim dá para ver o que mudou.
- Em quase todo número há uma linha pequena explicando o que ele é (ex.: *"entradas ÷ ativos no início"*).

## Gráficos

- Passe o mouse (ou toque) para ver o valor exato.
- **⛶ Ampliar** abre o gráfico em tela cheia, com três downloads:
  - **Baixar imagem** (PNG): para colar em apresentações;
  - **Dados em CSV** e **Dados em Excel**: os números exatos do gráfico.
- Feche com **Esc**, com o **✕** ou clicando fora.

![Gráfico ampliado](imagens/grafico-ampliado.png)

## Exportar dados

Clique em **Exportar**, no canto do título. A janela tem três passos:

1. **O que exportar**
   - **Base detalhada**: uma linha por SKU (portfólio) ou por solicitação (GTM), **com os filtros atuais aplicados**. É a opção para fazer análises próprias.
   - **Qualquer tabela da página**: exatamente o que está na tela, com todas as linhas (não só a página visível).
2. **Colunas**: desmarque o que não precisa. Use *Marcar todas* ou *Desmarcar todas*. Na base de SKUs dá para **incluir os inativos** (encerrados).
3. **Formato**
   - **Excel (.xlsx)**: cabeçalho fixo, filtro em cada coluna, datas como data e porcentagens como porcentagem.
   - **CSV**: separado por ponto e vírgula, abre direto no Excel em português.

O nome do arquivo leva a página, o conteúdo e a data, ex.: `portfolio_composicao-base-detalhada-de-skus_2026-11-30.xlsx`.

![Janela de exportação](imagens/exportar.png)

## Tema claro e escuro

O botão **☀ Modo claro / ☾ Modo escuro** fica no topo. A escolha fica salva no seu navegador.

## No celular

Tudo funciona no celular:

- os filtros rolam para o lado (a borda esmaecida indica que há mais);
- as tabelas viram **cartões**, um por linha, com o nome de cada campo;
- as matrizes (curso × unidade, FDI) rolam para o lado, com a primeira coluna fixa.

![Celular](imagens/celular.png)

---

## As páginas

### Análise de portfólio

| Página | Para que serve | Destaques |
|---|---|---|
| **Composição** | Quantos cursos e SKUs existem e como se distribuem | por marca, forma de entrega, região, grau e área; cursos com mais SKUs; largura × profundidade |
| **Dinâmica** | Como o portfólio muda mês a mês | ativos por mês, entradas e saídas, saldo de cada mês, taxa de renovação, acumulados, saldo por marca/forma/região/área |
| **Cobertura** | Quanto do portfólio da marca cada unidade oferece | ranking de cobertura (abaixo da média em azul), **cursos ausentes** de cada unidade (clique em "ver"), matrizes curso × unidade e curso × forma, base × nichados, densidade por município, calor por região |
| **Polos e tipo de operação** | Oferta nos polos | por tipologia e tipo de operação, **mapa dos polos** (cada ponto é um polo), ranking, cursos ausentes por tipologia |
| **Comparação** | Unidades lado a lado | marque as unidades na tabela; cursos em comum e exclusivos; clusters por porte; **lacunas de vizinhança** (cursos que vizinhas oferecem e a unidade não) |
| **Sobreposição** | Onde o portfólio se repete | mesmo curso em mais de uma marca; mais de uma forma na mesma praça; **nomes parecidos** que podem ser o mesmo curso |
| **Consulta** | Ficha de um curso ou de uma unidade | busca por parte do nome (aceita erro de acento); a ficha mostra onde existe, códigos, formas de ingresso e solicitações |

### GTM

| Página | Para que serve | Destaques |
|---|---|---|
| **Radar de lançamentos** | O que sobe em cada mês | um cartão por mês (o **mês atual** em destaque); curso, forma, data, ID do PortFlow e status |
| **Consulta centralizada** | Todas as solicitações numa tabela | busca por curso ou **ID do PortFlow**; sub-IDs logo abaixo do ID principal; **trilha de etapas** Portfólio → Sites → Mídia |
| **Calendário de captação** | Datas de cada ciclo | **próximos marcos** com contagem regressiva; linha do tempo por ciclo (captação, ◆ virada, ● início das aulas, linha do "hoje") |
| **Tipo de demanda** | Curso novo na marca × nova forma de entrega | por mês, por forma, por marca e lista com status |
| **FDI** | Formas de ingresso por curso ativo | cobertura de cada forma; quantas formas cada oferta tem; matriz com ● disponível / ○ indisponível |
| **Mapeamento de solicitações** | O que mais pedem ao time de Portfólio | horas gastas por tema (automatizáveis em azul), quem pede, por onde chega |

### Status e etapas (GTM)

| Etiqueta | Significado |
|---|---|
| **Publicada** (azul cheio) | já está no ar |
| **Em implantação** (azul, ponto pulsando) | em andamento em Sites ou Mídia |
| **Aprovada** | aprovada, ainda não começou a implantação |
| **Em análise** | em avaliação pelo Portfólio |
| ~~Cancelada~~ | cancelada |

Trilha de etapas: **●** concluída · **◉** em andamento · **○** pendente.

## Dúvidas comuns

**"Sem conexão com o banco."** Confira a internet. Se persistir, o banco pode estar pausado por inatividade; avise quem mantém o site.

**"Sua sessão expirou."** Entre de novo pelo link enviado por e-mail.

**Um número não bate com a minha planilha.** Confira os filtros (o recorte aparece ao lado do título) e a data da base, no topo ("Base: nov/26"). O site é atualizado uma vez por dia, de madrugada.

**Quero um dado que não está no site.** Use **Exportar → Base detalhada** e trabalhe no Excel, ou registre o pedido para entrar na página **Mapeamento de solicitações**.
