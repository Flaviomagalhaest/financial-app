# Seis specs e2e de parcelamento e recorrência falham na main

Type: bug
Status: resolved
Blocked by: —
Skills: `diagnosing-bugs`, `tdd`, `run`
Modelo recomendado: Sonnet
Effort recomendado: medium
Issue: #562
Origem: [ticket 211](211-aplicar-a-nova-barra-de-baixo.md): a suíte e2e completa (341 specs) falhou em seis, e as seis falham do mesmo jeito numa `main` limpa (`origin/main` em c5116dc), sem a mudança do 211. Rodadas em 08/11/2026.

## O que falha

- `estorno-de-parte-e-parcelas.spec.ts:77` (estorna todas as parcelas num estorno só)
- `janela-do-aparelho.spec.ts:220` (estorno de uma parcela na janela)
- `parcelamento.spec.ts:249` (muda uma parcela com alcance)
- `partes-na-compra-parcelada.spec.ts:77` (parcela que muda de valor se redivide)
- `recorrencia-mudar.spec.ts:278` e `:336` (recorrência descartada no meio do envio)

Sintomas vistos: o cabeçalho "Histórico" não aparece depois de lançar a compra parcelada ou a recorrência, e um `toHaveText("R$ 50,00")` do parcelamento erra o valor. Suspeita a conferir: dependência da data de hoje (08/11/2026) nos meses das parcelas, ou algo mudado depois do último verde da `main`.

## Checklist

- [x] Causa achada (data, dado de teste ou regressão) e dita aqui
- [x] As seis specs verdes na `main` (conferido na branch, banco limpo, 60 specs de estorno/parcelamento/recorrência/janela verdes)

## Causa (13/12/2026)

Na rodada de hoje só duas das seis ainda falhavam; as outras quatro passam (não dependiam da data, eram intermitentes ou foram consertadas por outra mudança). Não é a data de hoje.

- `janela-do-aparelho.spec.ts:220`: **regressão real no app**. `TelaDeLancamento` preenche o estorno uma vez só e disparava antes de `useParcelamentos` chegar; sem o total do parcelamento, o restante da parcela saía o valor dela (R$ 100,00, não R$ 50,00) e não se refazia. Corrigido esperando a lista de parcelamentos quando a compra é parcela.
- `estorno-de-parte-e-parcelas.spec.ts:77`: **spec frágil**. O `toHaveCount(0)` de "Estornar" passava antes de o menu ⋯ abrir (fechado, os itens nem existem), o Esc chegava antes do `useEffect` do menu e ele ficava aberto por cima da parcela seguinte. O spec agora espera o menu abrir e fechar.
- As outras quatro (`parcelamento.spec.ts:249`, `partes-na-compra-parcelada.spec.ts:77`, `recorrencia-mudar.spec.ts:278` e `:336`) passaram sem mudança, em banco limpo. Num banco que já rodou outras specs elas e a 77 acumulam dados; rodar com o banco zerado.

