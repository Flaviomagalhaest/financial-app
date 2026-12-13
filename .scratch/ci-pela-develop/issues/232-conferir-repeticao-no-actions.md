# Conferir no GitHub Actions a repetição automática do teste de navegador

Type: task
Status: ready-for-agent
Blocked by: 224
Skills: `run`, `implement`
Modelo recomendado: Sonnet
Effort recomendado: low
Issue: #591
Origem: [ticket 224](224-repeticao-automatica-do-teste-de-navegador.md), item "Conferido numa branch descartável".

## O que construir

O reporter e o `retries` do ticket 224 só foram conferidos local (`CI=1`). Falta ver no Actions: o `ci.yml` dispara só em PR e em push na `main`, então a conferência precisa de um PR descartável (nunca mesclado, fechado ao fim) com um teste propositalmente intermitente.

## Checklist

- [ ] PR descartável com um teste que falha na 1ª tentativa e passa na 2ª (`info.retry`)
- [ ] Job verde, aviso "Testes intermitentes" no resumo, artefato `testes-com-navegador` presente
- [ ] Número da execução registrado no ticket 224 e aqui; PR fechado sem merge
