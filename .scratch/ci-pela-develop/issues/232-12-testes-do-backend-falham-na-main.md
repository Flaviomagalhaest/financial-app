# 12 testes do backend falham na sessão de hoje

Type: bug
Status: ready-for-agent
Blocked by: —
Skills: `diagnosing-bugs`, `tdd`
Modelo recomendado: Sonnet
Effort recomendado: medium
Issue: #597
Origem: ticket 225 (pytest mais rápido). A suíte inteira, antes e depois da mudança do 225, dá 12 falhas em 943 testes, numa sessão na nuvem em 2026-12-13 (Python 3.14, Postgres 16).

## O que construir

Achar por que estes testes falham e corrigir a causa (código ou teste):

- `tests/test_categorias_e_tags.py::test_juntar_tags_leva_as_da_recorrencia_e_do_parcelamento`: `POST /api/recorrencias` devolve 422 em vez de 201.
- 11 testes de `tests/test_edicao_em_lote_nas_partes.py`: `parcelas(...)` devolve 1 parcela onde o teste espera 3.

Evidência: o CI do PR 598 (2026-12-13) falha nos mesmos 12, igual à suíte local antes da mudança do 225; o último CI verde da `main` é de 2026-11-09. Os testes usam datas fixas (ex.: `recorrencia` com `inicio: 2026-11-10`) e o app trata de modo especial ocorrências "antes de hoje" (`app/recorrencias.py`). Hipótese mais provável, ainda não confirmada: o relógio passou das datas dos testes. Confirmar com um relógio fixo (ou datas relativas a hoje).

## Checklist

- [ ] Causa achada e dita aqui (com a falha reproduzida por um comando)
- [ ] Os 12 testes verdes sem mexer em relógio de produção
- [ ] Suíte inteira verde
