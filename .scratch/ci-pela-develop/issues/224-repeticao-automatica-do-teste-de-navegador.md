# Repetição automática do teste de navegador, com aviso no resumo

Type: task
Status: claimed
Blocked by: —
Skills: `implement`; apoio: `domain-modeling` (ADR), `run`
Modelo recomendado: Sonnet
Effort recomendado: medium
Issue: #581
Origem: [spec](../spec.md) "CI pela develop", histórias 19 a 22.

## O que construir

No CI de hoje, o teste de navegador que falha é repetido uma vez. O que só passa na repetição (*flaky*) deixa o job verde, mas aparece como aviso no resumo do job, com o nome do teste, e o trace e o vídeo dele sobem no artefato, como os da falha. Nenhum teste é desligado ou posto em quarentena.

Registrar a decisão num ADR: uma repetição automática, com aviso no resumo e ticket obrigatório para cada *flaky* (a sessão que o vê abre o ticket na mesma sessão, como em AGENTS.md "Pendências vão para o tracker").

## Checklist

- [x] A repetição vale só no CI; local continua sem repetição
- [x] O resumo do job lista os testes *flaky* como aviso
- [x] O artefato com trace e vídeo sobe também quando há *flaky*, não só na falha
- [ ] Conferido numa branch descartável (sem PR para merge) com um teste propositalmente intermitente: job verde, aviso no resumo, artefato presente; número da execução registrado aqui
  - Conferido só local (`CI=1`, teste que falha na 1ª tentativa): exit verde, `flaky` no resumo e `flaky=true` na saída; sem `CI` o teste falha sem repetir. Falta a execução no GitHub Actions: o `ci.yml` só dispara em PR e push na `main`, então precisa de PR descartável (não mesclado) com um teste intermitente. Ticket [232](232-conferir-repeticao-no-actions.md).
- [x] ADR da repetição automática em `docs/adr/`
- [x] AGENTS.md diz o que fazer com o aviso de *flaky* (abrir ticket)
