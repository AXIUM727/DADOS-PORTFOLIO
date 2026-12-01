# Carga de dados (a fazer)

Script Python que lê a base real e grava no Supabase. **Aguardando o formato da base** e as respostas das [pendências](../docs/PENDENCIAS.md) (chave do curso mestre, SKU de EAD no polo ou na unidade, como chegam os dados do PortFlow).

## Como vai funcionar

```
arquivos da base (carga/entrada/, fora do git)
   │
   ▼  carregar.py  (service_role lida do .env, nunca do repositório)
staging (texto bruto)
   │  padronização: TRIM, UPPER, COALESCE(…, 'SEM …')
   ▼
dimensões e fatos (public.dim_*, fato_sku, sku_snapshot_mensal, solicitacao…)
   │
   ▼  select resumo.atualizar();
pares de nomes semelhantes + REFRESH MATERIALIZED VIEW CONCURRENTLY
```

## Regras

- Ler `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_DB_URL` do `.env` (modelo em `.env.example`).
- Padronizar **aqui**, nunca no `WHERE` das consultas.
- `sku_snapshot_mensal` e `classificacao_lancamento` vêm prontos da base: copiar, **não recalcular**.
- Joins por chave, nunca por nome.
- Ao terminar, chamar `select resumo.atualizar();`.
- Arquivos de entrada (`carga/entrada/`, `*.xlsx`, `*.csv`) estão no `.gitignore`.

Enquanto a base não chega, o site usa o seed fictício (`supabase/seed/`).
