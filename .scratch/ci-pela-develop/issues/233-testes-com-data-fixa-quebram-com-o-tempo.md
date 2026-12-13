# Testes do backend com data fixa quebram com o passar do tempo

Type: bug
Status: ready-for-agent
Blocked by: —
Skills: `diagnosing-bugs`, `tdd`
Modelo recomendado: Sonnet
Effort recomendado: medium
Issue: #595
Origem: PR #593 (ticket 224): o pytest do job `verificar` ficou vermelho em 13/12/2026 sem relação com o diff, que só mexe em CI, reporter do Playwright e docs.

## O que construir

Os testes que criam recorrência ou parcelamento com data fixa (ex.: `recorrencia()` em `backend/tests/test_recorrencias.py` usa `inicio: "2026-11-10"`) passaram a falhar: com a data no passado, a geração só lança de hoje em diante (ADR 0024) e a API responde 422. Falham, entre outros, `test_categorias_e_tags.py::test_juntar_tags_leva_as_da_recorrencia_e_do_parcelamento` e vários de `test_edicao_em_lote_nas_partes.py`. A última execução verde do CI na `main` é de 09/11/2026. Todo PR fica vermelho até isso ser corrigido.

Causa a confirmar: datas relativas a hoje (ou relógio congelado no teste) em vez de datas fixas.

## Checklist

- [ ] Confirmar a causa (rodar a suíte com o relógio de hoje)
- [ ] Testes com data derivada de hoje ou relógio fixo, sem depender do calendário
- [ ] Suíte inteira verde e CI verde numa branch limpa a partir da `main`
