# Renovar o secret PROJECT_TOKEN

Type: task
Status: resolved
Blocked by: —
Skills: HITL (o dono gera o token e grava o secret); apoio: `wizard`
Modelo recomendado: Sonnet
Effort recomendado: low
Issue: #589
Origem: PR #588 (spec e tickets do CI pela develop): o workflow "Sincronizar projeto" falhou em 13/12/2026 com `gh: Bad credentials (HTTP 401)`. A última execução verde foi em 21/11/2026, então o token do secret `PROJECT_TOKEN` provavelmente expirou ou foi revogado.

## O problema

Sem o token, nenhum push move os cards do projeto, e a `main` não põe as issues novas (224 a 230) no projeto ao mesclar. Os tickets continuam certos nos arquivos; só o espelho no projeto fica para trás.

## Checklist

- [x] Gerar um PAT novo com escopos `project` e `repo` (como no [ticket 07](07-criar-secret-project-token.md)), de preferência com validade longa e lembrete de renovação
- [x] Gravar no secret `PROJECT_TOKEN` do repositório
- [ ] Rodar o workflow "Sincronizar projeto" à mão (`workflow_dispatch`) na `main` e conferir que ficou verde e que as issues 224 a 230 aparecem no projeto

## Answer

O dono renovou o token e gravou o secret em 13/12/2026. O workflow "Sincronizar projeto" ficou verde às 22:48 UTC no PR #588 (run 49172127798), depois de três falhas com 401. A última caixa (issues 224 a 231 no projeto) se confere no merge do PR #588, que roda a sincronização na `main`.
