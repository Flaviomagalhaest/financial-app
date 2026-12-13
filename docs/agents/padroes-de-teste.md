# Padrões de teste

Fonte de padrões da `code-review` (eixo Standards): a revisão aponta o que quebra a regra abaixo.

## Regra de negócio no pytest, navegador para a tela

- **pytest** (`backend/tests/`): toda regra de negócio nova (conta, cálculo, validação, estado que a API devolve). Chama a API ou o serviço e confere o resultado.
- **Playwright** (`web/e2e/`): só o que só a tela mostra: navegação, fila, sem internet, aparelho.
- **Teste novo de navegador que só confere conta ou regra é achado da revisão**: pedir o teste equivalente no pytest.
- Os testes de navegador atuais ficam onde estão; a migração é caso a caso, quando a spec antiga der problema.

## Exemplo

Regra: "fatura paga some do saldo previsto".

- pytest: cria a fatura, paga, chama a API e confere o saldo previsto.
- navegador: confere que o aviso aparece na tela da fatura paga e que o app guarda o lançamento na fila sem internet.

Origem: ticket 230, spec "CI pela develop" (histórias 26 e 27).
