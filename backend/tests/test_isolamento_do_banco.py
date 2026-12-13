"""Cada teste começa com um banco migrado e sem dados; mudança de esquema não passa adiante."""

import psycopg

from tests.conftest import BancosDoProcesso, deixar_limpo


def test_os_dados_do_teste_anterior_somem(database_url: str, bancos_do_processo: BancosDoProcesso):
    with psycopg.connect(database_url, autocommit=True) as conn:
        conn.execute(
            "INSERT INTO contas (id, nome, tipo, criado_por)"
            " VALUES (gen_random_uuid(), 'x', 'corrente', 'flavio')"
        )
        assert conn.execute("SELECT count(*) FROM contas").fetchone()[0] == 1

    url = deixar_limpo(bancos_do_processo)

    with psycopg.connect(url) as conn:
        assert conn.execute("SELECT count(*) FROM contas").fetchone()[0] == 0
        assert conn.execute("SELECT count(*) FROM controle_de_migrations").fetchone()[0] > 0


def test_o_esquema_mexido_pelo_teste_anterior_volta_ao_do_modelo(
    database_url: str, bancos_do_processo: BancosDoProcesso
):
    with psycopg.connect(database_url, autocommit=True) as conn:
        conn.execute("CREATE TABLE sujeira (id int)")
        conn.execute("ALTER TABLE contas ADD COLUMN apelido text")

    url = deixar_limpo(bancos_do_processo)

    with psycopg.connect(url) as conn:
        assert conn.execute("SELECT to_regclass('sujeira')").fetchone()[0] is None
        colunas = {
            linha[0]
            for linha in conn.execute(
                "SELECT column_name FROM information_schema.columns WHERE table_name = 'contas'"
            )
        }
        assert "apelido" not in colunas


def test_o_lock_preso_por_uma_conexao_esquecida_nao_trava_o_teste_seguinte(
    database_url: str, bancos_do_processo: BancosDoProcesso
):
    esquecida = psycopg.connect(database_url)
    esquecida.execute("LOCK TABLE contas IN ACCESS EXCLUSIVE MODE")  # transação aberta

    url = deixar_limpo(bancos_do_processo)

    with psycopg.connect(url) as conn:
        assert conn.execute("SELECT count(*) FROM contas").fetchone()[0] == 0
