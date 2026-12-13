# pytest mais rápido

Type: task
Status: resolved
Blocked by: —
Skills: `implement`, `tdd`; apoio: `diagnosing-bugs` (para medir)
Modelo recomendado: Sonnet
Effort recomendado: medium
Issue: #582
Origem: [spec](../spec.md) "CI pela develop", história 4. O pytest (~5,5 min no CI) passa a ser a espera do PR da feature.

## O que construir

A suíte do backend termina bem mais rápido, local e no CI, sem perder o isolamento entre os testes. Medir primeiro onde vai o tempo; a suspeita é a fixture do banco apagar o schema e rodar as migrations a cada teste. Trocar por migrar uma vez e limpar os dados entre os testes. Se não bastar, `pytest-xdist` com um banco por worker.

## Checklist

- [x] Medição antes (`--durations` e tempo total, local e no CI) registrada aqui (local; o CI, abaixo)
- [x] Os testes continuam isolados: a suíte inteira verde, e testes que dependem de banco limpo verdes isolados e em ordem trocada
- [x] O teste que confere migrations (se houver) continua partindo de um banco vazio
- [x] Medição depois registrada aqui, com o tempo do passo no CI
- [x] README atualizado se o jeito de rodar os testes mudar

## Medição

Postgres local 16, 4 núcleos, 943 testes. As mesmas 12 falhas aparecem antes e depois (datas fixas; veja o ticket de pendência).

- **Antes**: 316 s (5 min 16 s), sequencial. Os 928 testes duram ~0,34 s cada; o `--durations` não mostra teste isolado lento (o maior, 1,5 s), o custo é diluído. CPU de usuário só 1 min 53 s: o resto é espera do banco (`DROP SCHEMA` + 40 migrations a cada teste).
- **Banco-modelo migrado uma vez** (`CREATE DATABASE ... TEMPLATE` por teste): 210 s, sequencial. Cada teste passou a custar ~0,18 s, quase tudo trabalho do próprio teste.
- **Mais `pytest-xdist -n auto`**: 87 s (1 min 27 s), 4 workers. Os bancos já eram um por teste e por processo, então o paralelismo não pediu mais mudança.

## O que mudou

- `tests/conftest.py`: `database_url` devolve um banco só do teste, cópia do modelo migrado; `database_url_vazio` entrega um banco sem migration para quem confere o caminho das migrations (`test_saude`, `test_formato_do_backup`, `test_lambda`). `DATABASE_URL` do ambiente aponta para o banco do teste (a linha de comando de `restauracao` a lê). O banco é apagado ao fim, com `FORCE`.
- `tests/test_isolamento_do_banco.py`: suja dados e esquema do banco do teste e confere que um banco novo vem limpo e migrado.
- `pyproject.toml`: `pytest-xdist` e `addopts = "-n auto"`. `tests/test_lancamentos.py`: id fixo no parametrize (UUID aleatório quebra a coleta do xdist).

- **CI (PR 598)**: o passo "Backend, lint e testes" levou 2 min 10 s (`uv sync`, ruff e pytest com xdist), contra ~5,5 min do pytest sozinho antes, segundo a spec. O passo termina em falha só pelas 12 falhas do ticket 232 (datas fixas), que a `main` já tem.

Também ficou fora: sobra de bancos Sobra de bancos `financial_app_t<pid>_*` só se o processo for morto no meio; apague com `DROP DATABASE`.
