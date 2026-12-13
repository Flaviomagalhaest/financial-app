# Primeira publicação pela develop

Type: task
Status: ready-for-agent
Blocked by: 228, 224
Skills: `implement`, `pr`; HITL no merge (só o dono mescla a publicação)
Modelo recomendado: Sonnet
Effort recomendado: medium
Issue: #586
Origem: [spec](../spec.md) "CI pela develop", histórias 7 a 13.

## O que construir

Um jeito de gerar o corpo do PR de publicação (os tickets mudados entre a `main` e a `develop`, com título e número) e a primeira publicação de ponta a ponta: o PR `Publicação AAAA-MM-DD` da `develop` para a `main` roda tudo, o dono mescla com merge comum, prod é publicado e o teste de fumaça passa.

## Checklist

- [ ] Script ou passo na seção de publicação do AGENTS.md que gera o corpo do PR
- [ ] PR de publicação com todos os checks verdes (número aqui)
- [ ] Depois do merge: deploy de prod verde, teste de fumaça passou, a `main` e a `develop` sem divergência
- [ ] O push na `main` não mexeu nas colunas do projeto
