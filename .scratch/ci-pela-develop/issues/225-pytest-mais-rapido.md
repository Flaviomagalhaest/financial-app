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
- **Banco-modelo migrado uma vez, um banco novo por teste** (`CREATE DATABASE ... TEMPLATE` + `DROP DATABASE`): 210 s sequencial, 87 s com xdist, 127 s no CI na primeira execução e **835 s** na segunda, com o mesmo código: o `DROP DATABASE` força um checkpoint e, com 4 workers numa máquina de CI de disco lento, as execuções ficam em fila.
- **Versão final: um banco de trabalho por processo, `TRUNCATE` antes de cada teste** (`DROP`/recriação só se o teste mudou o esquema ou deixou um lock): 68 s local com xdist (4 núcleos). Tempo no CI: ver abaixo.

## O que mudou

- `tests/conftest.py`: `database_url` devolve o banco de trabalho do processo, migrado e zerado (`deixar_limpo`); `database_url_vazio` entrega um banco sem migration para quem confere o caminho das migrations (`test_saude`, `test_formato_do_backup`, `test_lambda`). `DATABASE_URL` do ambiente aponta para o banco do teste (a linha de comando de `restauracao` a lê). Os bancos do processo são apagados ao fim, com `FORCE`.
- `tests/test_isolamento_do_banco.py`: cobre dados zerados, esquema mexido que volta ao do modelo e lock preso por conexão esquecida.
- `pyproject.toml`: `pytest-xdist` e `addopts = "-n auto"`. `tests/test_lancamentos.py`: id fixo no parametrize (UUID aleatório quebra a coleta do xdist).

- **CI (PR 598), versão final**: pytest em 104 s (passo "Backend, lint e testes" em 1 min 48 s), contra ~5,5 min antes, segundo a spec. É uma execução só; a anterior, com o `DROP` por teste, variou de 127 s a 835 s, então vale olhar os próximos PRs. O passo segue vermelho só pelas 12 falhas do ticket 232.

Também ficou fora: sobra de bancos Sobra de bancos `financial_app_t<pid>_*` só se o processo for morto no meio; apague com `DROP DATABASE`.
