# Desenvolvimento

## Requisitos

- **Node 20+** (testado no 24)
- **Python 3.11+** para o gerador de dados e os testes de navegador
- **Playwright** para Python, só para `tests/verificar_site.py`:
  ```bash
  pip install playwright && playwright install chromium
  ```

Não precisa de Supabase, Docker nem Postgres instalado: o Postgres roda em memória (PGlite).

## Rodar o site localmente

```bash
cd tests
npm install
npm run dev            # http://localhost:5173
```

- Na tela de entrada o e-mail de teste já vem preenchido; **Enviar link de acesso** entra direto. No ambiente local, o "e-mail" é simulado e também aparece no terminal.
- E-mails liberados no seed: `pessoa.portfolio@exemplo.com.br` e `pessoa.gtm@exemplo.com.br`. Qualquer outro mostra a tela de **acesso não liberado**, um bom jeito de testar o RLS.
- O servidor serve `web/` direto do disco: editou, recarregou. Mudou **SQL**? Reinicie o servidor (o banco é montado na partida).

## Testes

```bash
cd tests
npm test                                  # banco: migrations, coerência, RLS, todas as RPCs
DEBUG=1 npm test                          # mostra o erro de cada RPC que falhar

# com npm run dev rodando, em outro terminal:
python tests/verificar_site.py [pasta]    # navegador: todas as páginas, 1440px e 320px
```

`verificar_site.py` falha se houver erro de console, aviso de erro na tela ou **rolagem lateral** no celular. Também testa filtro em cascata, estado na URL, combinação sem resultado, acesso negado, exportação (.xlsx e .csv), gráfico ampliado e tema claro. As capturas de tela ficam na pasta indicada.

Os testes de banco rodam no GitHub a cada push (ver `.github/workflows/testes.yml`).

## Como fazer as coisas mais comuns

### Mudar o banco

1. Crie uma migration **nova** em `supabase/migrations/` com o próximo número (`20261201000010_descricao.sql`). Não edite migrations já aplicadas em produção.
2. Se criar RPC: `SECURITY DEFINER`, `set search_path = ''`, comece com `perform resumo.exigir_acesso();` e faça `grant execute … to anon, authenticated` no fim do arquivo.
3. Acrescente testes em `tests/testar_rpcs.mjs` e rode `npm test`.

### Criar uma página

1. Crie `web/paginas/minha_pagina.js` seguindo o contrato (ver [ARQUITETURA.md](ARQUITETURA.md#contrato-de-uma-página-webpaginasjs)):

   ```js
   import { rpc } from '../js/dados.js';
   import * as R from '../js/render.js';

   export default {
     id: 'minha-pagina',
     modulo: 'portfolio',
     titulo: 'Minha página',
     descricao: 'Uma frase dizendo para que serve.',
     montar() {
       return `
         <div id="mp-kpis">${R.kpisCarregando(3)}</div>
         <div class="grade">
           ${R.secao('Visão geral')}
           ${R.bloco({ id: 'mp-grafico', titulo: 'Por marca', largura: 'dois-tercos', conteudo: R.areaGrafico('g-mp') })}
           ${R.bloco({ id: 'mp-tabela', titulo: 'Detalhe', largura: 'inteiro' })}
         </div>`;
     },
     carregar: (params) => rpc('rpc_minha_pagina', params),
     atualizar(d) {
       R.preencher('mp-kpis', R.kpis([{ rotulo: 'Cursos', valor: d.kpis.cursos }]));
       R.grafico('g-mp', { rotulos: [...], series: [{ rotulo: 'SKUs', dados: [...] }], descricao: 'texto alternativo' });
       R.tabela('mp-tabela', { legenda: 'Detalhe', linhas: d.linhas, colunas: [
         { rotulo: 'Curso', html: (l) => R.esc(R.titulo(l.curso)) },
         { rotulo: 'SKUs', chave: 'skus', tipo: 'num' },
       ] });
     },
   };
   ```

2. Registre em `web/paginas/index.js` (a ordem do array é a ordem das abas).
3. Acrescente o `id` na lista `PAGINAS` de `tests/verificar_site.py`.

O botão **Ampliar** aparece sozinho em todo bloco com gráfico, e toda tabela feita com `R.tabela` já entra na janela de **Exportar** e vira cartão no celular.

### Criar um filtro

1. Acrescente em `FILTROS` (`web/js/filtros.js`): `minha_chave: { rotulo: 'Meu filtro', param: 'p_minha_chave' }`.
2. Inclua a chave na lista do módulo (`MODULOS.portfolio.filtros` ou `MODULOS.gtm.filtros`) **ou** só no `filtros` da página que usa.
3. No banco: o parâmetro `p_minha_chave text[]` nas RPCs e as opções em `rpc_filtros` (ou `rpc_gtm_filtros`).

### Componentes prontos (`render.js`)

| Função | O que desenha |
|---|---|
| `R.kpis([{ rotulo, valor, formato, nota, notaClasse }])` | cartões de números (formatos: `num`, `dec`, `dec2`, `pct`, `sinal`) |
| `R.bloco({ id, titulo, nota, largura, conteudo })` | cartão; larguras: `''` (metade), `terco`, `dois-tercos`, `inteiro` |
| `R.secao(titulo, texto)` | título de seção na grade |
| `R.grafico(idCanvas, { tipo, rotulos, series, opcoes, descricao })` | Chart.js (`bar`, `line`, `doughnut`, `scatter`); atualiza sem recriar |
| `R.tabela(id, { colunas, linhas, porPagina, legenda, empilhar })` | tabela paginada; `empilhar: false` em matrizes |
| `R.barra(valor, max, texto, destaque)` | barra proporcional dentro da célula |
| `R.status(s)` · `R.trilha(etapas)` · `R.etiquetas(lista)` | etiquetas do GTM |
| `R.titulo(t)` · `R.num` · `R.pct` · `R.dec` · `R.sinal` · `R.mesCurto` · `R.dia` | formatação pt-BR |
| `R.esc(t)` | **sempre** escape texto vindo do banco antes de pôr em HTML |

Cores dos gráficos: use `R.CORES.destaque`, `R.CORES.tinta`, `R.CORES.cinza`… (vêm do tema ativo). Nunca escreva cor fixa no JS.

### Colunas de tabela

```js
{ rotulo: 'Ausentes',            // cabeçalho (e rótulo no cartão do celular)
  chave: 'ausentes',             // campo da linha (se não houver html)
  tipo: 'num',                   // num | pct | mono | texto
  html: (l) => '…',              // HTML da célula (escape com R.esc!)
  valor: (l) => l.ausentes,      // valor "cru" usado na exportação
  exportar: false,               // fora da exportação (ex.: checkbox)
  classe: 'forte' }
```

## Convenções

- **Português** em tudo: nomes de arquivos, funções, variáveis, comentários, mensagens de commit, interface.
- **Vocabulário do brief** (ver [REGRAS.md](REGRAS.md#vocabulário)): *forma de entrega*, nunca "modalidade".
- **Comentários** explicam o *porquê*, não o *o quê*.
- **Commits**: uma frase no imperativo ou descritiva no título; no corpo, o motivo das decisões. Exemplo:
  ```
  Calendário: linha do tempo por ciclo

  - Próximos marcos com contagem regressiva…
  - Tabela de datas recolhível (acessibilidade e exportação).
  ```
- **Fim de linha LF** e UTF-8 (`.gitattributes` e `.editorconfig` cuidam disso).
- **Nada de framework, nada de CDN.** Bibliotecas novas entram em `web/vendor/` com versão no nome do arquivo.

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| RPC devolve "não encontrada" no site local | o servidor foi iniciado antes da migration; reinicie `npm run dev` |
| Página em branco com erro de CSP no console | `style="…"` ou `<script>` embutido no HTML: use classes e `el.style` via JS |
| Gráfico não aparece | o bloco ainda não ficou visível (ele nasce ao entrar na tela) ou o `id` do canvas não bate |
| Número no celular estoura a largura | rode `verificar_site.py`; ele aponta o elemento |
