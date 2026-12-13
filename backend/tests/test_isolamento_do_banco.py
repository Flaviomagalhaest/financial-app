"""O banco de cada teste começa limpo, mesmo depois de um teste que sujou dados e esquema.

Os dois testes são um par: o primeiro suja o banco, o segundo confere que não sobrou nada.
Rodados em ordem trocada ou isolados, continuam verdes.
"""

import psycopg


def test_sujar_dados_e_esquema_do_banco(database_url: str):
    with psycopg.connect(database_url, autocommit=True) as conn:
        conn.execute("CREATE TABLE sujeira (id int)")
        conn.execute("INSERT INTO sujeira VALUES (1)")
        conn.execute(
            "INSERT INTO contas (id, nome, tipo, criado_por)"
            " VALUES (gen_random_uuid(), 'x', 'corrente', 'flavio')"
        )


def test_o_banco_seguinte_nao_tem_sobra_do_anterior(database_url: str):
    with psycopg.connect(database_url, autocommit=True) as conn:
        assert conn.execute("SELECT to_regclass('sujeira')").fetchone()[0] is None
        assert conn.execute("SELECT count(*) FROM contas").fetchone()[0] == 0


def test_o_banco_do_teste_ja_vem_migrado(database_url: str):
    with psycopg.connect(database_url) as conn:
        assert conn.execute("SELECT count(*) FROM controle_de_migrations").fetchone()[0] > 0
