# Como contribuir

1. Leia as [regras do projeto](docs/REGRAS.md). Elas são obrigatórias.
2. Prepare o ambiente e rode localmente: [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md).
3. Crie um branch a partir de `main` (`git switch -c ajuste-calendario`).
4. Banco: toda mudança em **migration nova**. Site: siga o contrato de página e use os componentes de `render.js`.
5. Antes de abrir o pull request:
   ```bash
   cd tests && npm test
   npm run dev                      # em outro terminal:
   python tests/verificar_site.py
   ```
6. Abra o pull request preenchendo o modelo. Os testes rodam sozinhos no GitHub.

Dúvidas de negócio (critérios, definições de indicador) **não se decidem no código**: registre em [docs/PENDENCIAS.md](docs/PENDENCIAS.md) e deixe configurável.
