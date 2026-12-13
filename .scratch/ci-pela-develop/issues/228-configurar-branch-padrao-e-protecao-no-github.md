# Configurar a branch padrão e a proteção no GitHub

Type: task
Status: ready-for-human
Blocked by: 227
Skills: `wizard`; HITL (o dono faz a configuração no GitHub)
Modelo recomendado: Sonnet
Effort recomendado: low
Issue: #585
Origem: [spec](../spec.md) "CI pela develop", história 25.

## O que construir

O dono configura no GitHub, com um passo a passo (ou um script da skill `wizard`) que a sessão prepara:

- branch padrão do repositório: `develop`;
- proteção da `develop`: sem push direto, merge só por squash, checks rápidos exigidos (nomes do ticket 226);
- proteção da `main`: sem push direto, merge comum permitido para o PR de publicação, checks rápidos, de navegador e de origem exigidos;
- o GitHub Environment `prod` continua restrito à `main`; o `dev` aceita a `develop`;
- PRs ainda abertos para a `main` passam a apontar para a `develop`.

## Checklist

- [ ] Passo a passo pronto e seguido pelo dono
- [ ] Um PR novo aponta para a `develop` sem escolher a base
- [ ] Push direto na `develop` e na `main` recusado
- [ ] PRs abertos com a base trocada para a `develop`
