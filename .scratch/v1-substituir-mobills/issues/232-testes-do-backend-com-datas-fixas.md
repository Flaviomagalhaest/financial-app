# Testes do backend com datas fixas falham com o relógio de dezembro

Type: bug
Status: ready-for-agent
Blocked by: —
Skills: `diagnosing-bugs`, `tdd`
Modelo recomendado: Sonnet
Effort recomendado: low
Issue: #594
Origem: CI do PR #590 ([ticket 226](../../ci-pela-develop/issues/226-separar-o-ci-em-checks-rapidos-e-de-navegador.md)) em 13/12/2026. A `main` não roda CI desde 09/11, então a falha é anterior ao PR.

## O problema

12 testes do backend falham (928 passam). Ex.: `tests/test_categorias_e_tags.py::test_juntar_tags_leva_as_da_recorrencia_e_do_parcelamento` recebe 422 em `POST /api/recorrencias` com `inicio` fixo `2026-11-10`; vários em `tests/test_edicao_em_lote_nas_partes.py`. Hipótese (não verificada): dependem do dia de hoje, como o ticket 143.

## Checklist

- [ ] Reproduzir e achar a causa
- [ ] Teste que falhe antes e passe depois
- [ ] Backend verde no CI
