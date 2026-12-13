# Virada para a develop

Type: task
Status: ready-for-agent
Blocked by: 226, 212
Skills: `implement`; apoio: `domain-modeling` (ADR), `writing-for-agents` (AGENTS.md e skills)
Modelo recomendado: Opus
Effort recomendado: high
Issue: #584
Origem: [spec](../spec.md) "CI pela develop", histórias 1 a 18 e 24. Bloqueado pelo [ticket 212](../../v1-substituir-mobills/issues/212-specs-e2e-falhando-na-main.md): a `develop` não pode nascer vermelha.

## O que construir

As features passam a integrar na `develop`, e a `main` vira só produção:

- a `develop` nasce da `main` verde;
- o PR para a `develop` roda só os checks rápidos; o push na `develop` e o PR para a `main` rodam também o de navegador;
- um check recusa o PR para a `main` cuja cabeça não seja a `develop`;
- o deploy publica dev a partir da `develop` (push ou botão) e prod a partir da `main`; push em outras branches não publica;
- a sincronização do projeto passa o papel da `main` para a `develop`: pôr e tirar issue do projeto, estado completo no push, espelho completo no `workflow_dispatch`; o ticket `resolved` vai para FINISHED no merge para a `develop`; o push na `main` não mexe no projeto;
- AGENTS.md e as skills (`implement`, `implement-spec`, `conflitos-de-pr`, `pr`, `ask-matt` e as demais que citam PR para `main`) passam a dizer `develop`, e uma seção nova descreve a publicação: PR `Publicação AAAA-MM-DD`, corpo com os tickets que entram, merge comum, só o dono mescla, a `develop` vermelha trava a publicação, sem atalho direto para a `main`;
- ADR "Integração pela develop e publicação pela main".

A troca da branch padrão e a proteção no GitHub são do dono (ticket 228); esta sessão só cria a `develop` e deixa os workflows prontos.

## Checklist

- [ ] `develop` criada a partir da `main` verde e enviada
- [ ] PR de teste para a `develop`: só os checks rápidos rodam (número da execução aqui)
- [ ] Push na `develop`: navegador roda e dev é publicado (números aqui)
- [ ] PR de outra branch para a `main`: o check de origem falha
- [ ] Push numa branch de feature: nenhum deploy
- [ ] `scripts/sincronizar-projeto.sh --dry-run` com a `develop` no papel da `main`; um ticket `resolved` mesclado na `develop` vai para FINISHED
- [ ] AGENTS.md e skills atualizados; nenhuma menção a "PR para `main`" fora da publicação
- [ ] ADR em `docs/adr/`
- [ ] O próprio PR deste ticket vai para a `main` (a `develop` ainda não é a padrão); dizer na resposta que o dono precisa do ticket 228 logo depois do merge
