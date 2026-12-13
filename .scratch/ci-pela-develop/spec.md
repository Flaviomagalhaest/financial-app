# CI pela develop: features rápidas, publicação estável

Status: ready-for-agent
Origem: conversa de 09/11/2026 a 13/12/2026 sobre o CI demorado e intermitente (`/ask-matt` → `/grill-with-docs`). Decisões aceitas pelo dono em três rodadas.

## Problem Statement

O job `verificar` do CI leva uns 20 minutos em cada PR: o backend (ruff + pytest, ~5,5 min) roda antes dos testes de navegador (Playwright, 341 testes com um worker só, 14 a 22 min), tudo num job só. Cada sessão que termina um ticket espera esse tempo antes de o PR ficar pronto para merge, e cerca de 15% das execuções (6 das 39 anteriores a 09/11/2026) falham por teste intermitente, como os tickets 197, 198, 200 e 201. O merge das funcionalidades fica lento e a falha que não tem a ver com o PR trava o dono.

Além disso, o deploy de prod roda no merge para a `main` sem esperar o CI da `main`, e toda branch publica em dev, disputando a mesma pilha.

## Solution

As features deixam de passar pelos testes de navegador. Elas abrem PR para uma branch de integração nova, a `develop`, que exige só as verificações rápidas (lint, pytest, contrato e tipos, build do app, synth da infra). Os testes de navegador rodam a cada push na `develop`, sem bloquear ninguém, e no PR de publicação da `develop` para a `main`, que só mescla com tudo verde. O merge na `main` publica em prod; a `develop` publica em dev.

O tempo dos testes de navegador deixa de ser problema, porque eles só travam a publicação. A estabilidade continua necessária: o Playwright repete uma vez o teste que falha, e o teste que só passa na repetição aparece como aviso e vira ticket.

## User Stories

1. Como dono, quero que o PR de uma feature fique pronto para merge sem esperar os testes de navegador, para mesclar funcionalidades com agilidade.
2. Como sessão do agente, quero que o PR do ticket aponte para a `develop` por padrão, para não precisar escolher a base a cada PR.
3. Como sessão do agente, quero que as verificações rápidas (ruff, pytest, contrato OpenAPI e tipos, build do app, synth da infra) continuem exigidas no PR para a `develop`, para que os erros comuns sejam pegos antes do merge.
4. Como sessão do agente, quero que o pytest do PR termine mais rápido do que os 5,5 min de hoje, porque ele é a espera que sobra no PR da feature.
5. Como dono, quero que os testes de navegador rodem a cada push na `develop`, para que a falha aponte para um ou poucos merges, e não para uma pilha deles.
6. Como dono, quero que a `develop` vermelha não impeça novas features de entrar, para que uma falha não pare todo o trabalho.
7. Como dono, quero que a publicação fique travada enquanto a `develop` estiver vermelha, para que nada quebrado chegue a prod.
8. Como dono, quero abrir o PR de publicação da `develop` para a `main` quando eu quiser publicar, para decidir o ritmo das versões em prod.
9. Como dono, quero que o PR de publicação rode as verificações completas, incluindo os testes de navegador, e só mescle com tudo verde, para que prod receba só código verificado.
10. Como dono, quero que o PR de publicação se chame `Publicação AAAA-MM-DD` e liste os tickets que entram, para saber o que vai para prod.
11. Como dono, quero que a publicação use merge comum (sem squash), para que a `main` não divirja da `develop` a cada publicação.
12. Como dono, quero que nenhuma correção vá direto para a `main`, para que todo código em prod tenha passado pela `develop`.
13. Como dono, quero que o merge na `main` publique em prod, como hoje.
14. Como dono, quero que dev mostre só a `develop`, para que dev seja um retrato fiel do que vai para prod e as branches parem de disputar a pilha.
15. Como dono, quero que o card do ticket vá para FINISHED no merge para a `develop`, porque é ali que o trabalho termina.
16. Como dono, quero que a `develop` seja a branch que põe e tira issues do projeto, para que o kanban reflita o que está integrado.
17. Como dono, quero ser avisado pelo GitHub quando a `develop` ficar vermelha, sem automação que abra issue sozinha, para que o projeto não ganhe issues sem ticket.
18. Como sessão do agente que conserta a `develop` vermelha, quero abrir o ticket `bug` em arquivo com o teste que falhou e o merge suspeito, como qualquer outra pendência.
19. Como dono, quero que o teste de navegador que falha seja repetido uma vez automaticamente, para que uma falha intermitente rara não trave a publicação.
20. Como dono, quero que o teste que só passou na repetição apareça como aviso no resumo do job, para que a intermitência não suma em silêncio.
21. Como sessão do agente, quero que todo teste marcado como intermitente vire ticket na mesma sessão, para que ele seja consertado e não esquecido.
22. Como dono, quero que nenhum teste seja desligado ou posto em quarentena para o CI ficar verde.
23. Como dono, quero que as seis specs que falham numa `main` limpa (ticket 212) sejam consertadas antes de a `develop` existir, para que ela não nasça vermelha.
24. Como sessão do agente, quero que o AGENTS.md e as skills digam "PR para `develop`" e expliquem a publicação, para seguir o fluxo novo sem ler a conversa.
25. Como dono, quero um passo a passo para configurar no GitHub a branch padrão e a proteção da `develop` e da `main`, porque essa configuração é minha.
26. Como dono, quero que a regra de negócio nova seja testada no pytest, e não no navegador, para que os testes de navegador não cresçam com o que a API já confere.
27. Como sessão do agente que revisa um PR, quero esse padrão escrito nas fontes de padrões, para apontá-lo na revisão.
28. Como leitor futuro, quero ADRs que expliquem por que as features não rodam os testes de navegador e por que existe uma repetição automática, para não desfazer as decisões sem saber o custo.

## Implementation Decisions

- **Branches.** Nasce a `develop`, a partir da `main` verde (depois do ticket 212). Ela vira a branch padrão do repositório. A `main` passa a ser só produção.
- **Proteção (configurada pelo dono no GitHub).** `develop`: sem push direto, merge por squash, checks rápidos exigidos. `main`: só PR vindo da `develop`, merge comum, checks completos exigidos (rápidos + testes de navegador). Exigir a `develop` como origem pode ser regra do GitHub ou um check do próprio workflow que falha quando a base é `main` e a cabeça não é `develop`.
- **Workflows de CI.** O job único `verificar` se divide:
  - verificações rápidas (backend; contrato, build e synth), no PR para `develop`, no push na `develop` e no PR para `main`;
  - testes de navegador, no push na `develop` e no PR para `main`, nunca no PR para `develop`.
  Os nomes dos checks ficam estáveis, porque a proteção das branches se refere a eles.
- **Repetição automática.** O Playwright no CI usa uma repetição (`retries` 1). O teste *flaky* deixa o job verde e é listado no resumo do job como aviso. O artefato com trace e vídeo continua sendo enviado também quando há *flaky*, não só na falha.
- **pytest mais rápido.** Medir primeiro onde vai o tempo (`--durations`). A suspeita é apagar o schema e rodar as migrations a cada teste: trocar por migrar uma vez e limpar os dados entre os testes. Se não bastar, `pytest-xdist` com um banco por worker. Os testes continuam passando um a um isolados e na suíte inteira.
- **Deploy.** dev publica a `develop` (push na `develop` ou o botão); prod publica a `main` (push na `main`). Push em outras branches não publica mais.
- **Sincronização do projeto.** No `sincronizar-projeto.sh` e no workflow, o papel que hoje é da `main` (aplicar o estado completo, pôr e tirar issue do projeto, `workflow_dispatch` que espelha tudo) passa para a `develop`. O ticket `resolved` vai para FINISHED no merge para a `develop`. O push na `main` (publicação) não mexe no projeto.
- **Publicação.** PR `Publicação AAAA-MM-DD` da `develop` para a `main`, aberto pelo dono ou por sessão a pedido dele, com o corpo listando os tickets entre a `main` e a `develop`. Merge comum. Exceção à regra de "corpo vazio" do AGENTS.md.
- **`develop` vermelha.** Sem automação: o GitHub avisa o dono pela falha do workflow; a sessão que conserta abre o ticket `bug` em `.scratch/`. A publicação espera a `develop` verde; features continuam entrando.
- **Documentação.** AGENTS.md ("Integração por PR", "Sessões em paralelo", "Sessões na nuvem", "GitHub Projects espelha o tracker") e as skills que falam em PR para `main` (`implement`, `implement-spec`, `conflitos-de-pr`, `pr`, entre outras) passam a dizer `develop`; uma seção nova descreve a publicação. O padrão "regra de negócio no pytest, navegador para tela, fila e sem internet" entra nas fontes de padrões que a `code-review` lê.
- **ADRs.** (1) Integração pela `develop` e publicação pela `main`, cobrindo verificações rápidas nas features, testes de navegador na `develop` e na publicação, deploy por branch e card em FINISHED na `develop`. (2) Uma repetição automática de teste de navegador, com aviso e ticket obrigatório.
- **Glossário.** Não muda: o `GLOSSARY.md` é do domínio financeiro, e estes termos são de processo.

## Testing Decisions

- O bom teste aqui confere o comportamento de fora: qual check roda em qual evento, e se ele bloqueia ou não. Não confere a forma do YAML.
- **Workflows**: a costura é a própria execução no GitHub Actions. Conferir com PRs de verdade: um PR para a `develop` mostra só os checks rápidos; um push na `develop` roda os testes de navegador; um PR da `develop` para a `main` roda tudo; um PR de outra branch para a `main` é recusado. Registrar os números das execuções no ticket.
- **Repetição**: conferir uma vez com um teste propositalmente intermitente numa branch descartável (não mesclada) que o job fica verde, o aviso aparece no resumo e o artefato sobe. Teste nenhum é desligado.
- **pytest**: a suíte inteira verde, cada teste verde isolado (`-k` de alguns que dependem de banco limpo), e o tempo antes e depois registrado no ticket.
- **Sincronização**: `scripts/sincronizar-projeto.sh --dry-run` mostra as colunas certas com a `develop` no papel da `main`; depois, um ticket `resolved` mesclado na `develop` vai para FINISHED de verdade.
- **Deploy**: um push na `develop` publica em dev; um push numa branch de feature não publica; o merge de publicação publica em prod e o teste de fumaça passa.
- Arte anterior: os tickets 11, 12 e 170 (sincronização), 15 (artefato do Playwright) e 109 (CPU saturada) de `processo-do-repositorio`.

## Out of Scope

- Dividir os testes de navegador em várias máquinas (`--shard`) ou rodar vários workers: o tempo deles deixa de travar as features.
- Mover em massa os testes de navegador atuais para o pytest: só o padrão para os testes novos, e a revisão de uma spec antiga quando ela der problema.
- Automação que abra issue quando a `develop` ficar vermelha.
- Atalho de correção urgente direto para a `main`.
- Os tickets de teste intermitente já abertos (como o 198) seguem no fluxo normal; só o 212 bloqueia esta spec.

## Further Notes

- O ticket 212 (`v1-substituir-mobills`) bloqueia a criação da `develop`.
- A configuração do GitHub (branch padrão, proteção, environments) é do dono: vira ticket `ready-for-human` com o passo a passo, possivelmente com a skill `wizard`.
- A troca da base dos PRs abertos para `main` no momento da virada fica para o ticket de virada.
