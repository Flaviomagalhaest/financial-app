# Separar o CI em checks rápidos e de navegador

Type: task
Status: ready-for-agent
Blocked by: —
Skills: `implement`
Modelo recomendado: Sonnet
Effort recomendado: low
Issue: #583
Origem: [spec](../spec.md) "CI pela develop", preparação da virada (ticket 227).

## O que construir

O job único `verificar` vira jobs paralelos com nomes de check estáveis: os rápidos (backend; contrato, build do app e synth da infra) e o de navegador. Por enquanto todos continuam rodando em todo PR e no push na `main`; a mudança é só que o navegador não espera mais o backend, e o PR fica verde mais cedo. O ticket 227 depois muda em que evento cada um roda.

## Checklist

- [ ] Jobs paralelos com nomes estáveis, citados aqui (a proteção das branches vai se referir a eles no ticket 228)
- [ ] O de navegador continua com o seu Postgres, o artefato de trace e vídeo e o cache do npm
- [ ] O Chromium do Playwright em cache, se encurtar o job
- [ ] Execução de um PR com todos os jobs verdes, número registrado aqui, e o tempo total antes e depois
- [ ] Se a proteção da `main` exige o check `verificar`, avisar o dono no PR para trocar pelos nomes novos
