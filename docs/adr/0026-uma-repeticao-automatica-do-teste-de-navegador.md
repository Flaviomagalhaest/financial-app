---
status: accepted
---

# Uma repetição automática do teste de navegador, com aviso no resumo e ticket para cada intermitente

No CI, o Playwright repete uma vez o teste de navegador que falha (`retries: 1`, só com `CI` definido; local não repete). O teste que só passa na repetição (*flaky*) deixa o job verde, mas aparece como aviso no resumo do job, com o nome dele, e o trace e o vídeo da falha sobem no artefato `testes-com-navegador`, como os de uma falha. Quem vê o aviso abre o ticket do teste na mesma sessão. Nenhum teste é desligado nem posto em quarentena para o CI ficar verde.

## Considered Options

- **Sem repetição**: cerca de 15% das execuções falhavam por teste intermitente (tickets 197, 198, 200 e 201), e uma falha rara sem relação com o PR travaria a publicação.
- **Várias repetições**: esconderiam a intermitência; um teste que falha duas vezes seguidas já não é "raro".
- **Quarentena ou `test.skip` do teste intermitente**: tira a cobertura sem consertar a causa.
- **Repetição em silêncio**: o *flaky* sumiria e a causa nunca seria consertada. Por isso o aviso e o ticket obrigatório.

## Consequences

- O reporter `web/e2e/resumo-flaky.ts` escreve o aviso no resumo do job e liga a saída `flaky`, que faz o passo do artefato rodar também com o job verde.
- Todo *flaky* vira ticket (AGENTS.md, "Teste intermitente"); o ticket é o que impede o aviso de virar ruído.
- Uma falha que se repete nas duas tentativas continua vermelha.
