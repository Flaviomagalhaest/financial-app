# pytest mais rápido

Type: task
Status: ready-for-agent
Blocked by: —
Skills: `implement`, `tdd`; apoio: `diagnosing-bugs` (para medir)
Modelo recomendado: Sonnet
Effort recomendado: medium
Issue: #582
Origem: [spec](../spec.md) "CI pela develop", história 4. O pytest (~5,5 min no CI) passa a ser a espera do PR da feature.

## O que construir

A suíte do backend termina bem mais rápido, local e no CI, sem perder o isolamento entre os testes. Medir primeiro onde vai o tempo; a suspeita é a fixture do banco apagar o schema e rodar as migrations a cada teste. Trocar por migrar uma vez e limpar os dados entre os testes. Se não bastar, `pytest-xdist` com um banco por worker.

## Checklist

- [ ] Medição antes (`--durations` e tempo total, local e no CI) registrada aqui
- [ ] Os testes continuam isolados: a suíte inteira verde, e testes que dependem de banco limpo verdes isolados e em ordem trocada
- [ ] O teste que confere migrations (se houver) continua partindo de um banco vazio
- [ ] Medição depois registrada aqui, com o tempo do passo no CI
- [ ] README atualizado se o jeito de rodar os testes mudar
