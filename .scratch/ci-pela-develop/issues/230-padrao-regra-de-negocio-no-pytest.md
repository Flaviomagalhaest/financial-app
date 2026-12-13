# Padrão "regra de negócio no pytest" na revisão

Type: task
Status: ready-for-agent
Blocked by: —
Skills: `writing-for-agents`; apoio: `code-review`
Modelo recomendado: Sonnet
Effort recomendado: low
Issue: #587
Origem: [spec](../spec.md) "CI pela develop", histórias 26 e 27.

## O que construir

O padrão entra nas fontes de padrões que a `code-review` lê: regra de negócio nova se testa no pytest; teste novo de navegador só para o que só a tela mostra (navegação, fila, sem internet, aparelho). A revisão aponta teste de navegador novo que só confere conta ou regra. Os testes de navegador atuais não são migrados em massa.

## Checklist

- [ ] Padrão escrito onde a `code-review` procura os padrões do repo
- [ ] Exemplo curto do que vai para o pytest e do que fica no navegador
