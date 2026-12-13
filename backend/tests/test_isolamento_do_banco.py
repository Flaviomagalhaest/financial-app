"""Cada teste ganha um banco só dele, migrado e limpo, mesmo que outro tenha sujado dados e esquema."""

import psycopg

from tests.conftest import _banco_proprio


def test_o_banco_novo_nao_tem_sobra_do_banco_sujo(database_url: str, _url_base: str, _banco_modelo):
    with psycopg.connect(database_url, autocommit=True) as conn:
        conn.execute("CREATE TABLE sujeira (id int)")
        conn.execute("INSERT INTO sujeira VALUES (1)")
        conn.execute(
            "INSERT INTO contas (id, nome, tipo, criado_por)"
            " VALUES (gen_random_uuid(), 'x', 'corrente', 'flavio')"
        )

    with _banco_proprio(_url_base, _banco_modelo) as outro, psycopg.connect(outro) as conn:
        assert conn.execute("SELECT to_regclass('sujeira')").fetchone()[0] is None
        assert conn.execute("SELECT count(*) FROM contas").fetchone()[0] == 0
        assert conn.execute("SELECT count(*) FROM controle_de_migrations").fetchone()[0] > 0
