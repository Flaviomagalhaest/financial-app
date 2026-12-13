import itertools
import os
from contextlib import contextmanager
from urllib.parse import urlsplit, urlunsplit

import psycopg
import psycopg.errors
import pytest
from fastapi.testclient import TestClient

from app import banco
from app.main import create_app
from app.migrations import aplicar_migrations
from tests.emissor import Emissor
from tests.exemplo_ficticio import criar_exemplo_ficticio


@pytest.fixture(scope="session")
def emissor() -> Emissor:
    return Emissor()


# Os testes trocam `psycopg.connect` (falhar_ao_confirmar); criar e apagar bancos usa a original.
_conectar_de_verdade = psycopg.connect


def _url_do_banco(url: str, nome: str) -> str:
    partes = urlsplit(url)
    return urlunsplit(partes._replace(path=f"/{nome}"))


def _recusar_banco_que_nao_e_de_teste(conn: psycopg.Connection) -> str:
    banco = conn.execute("SELECT current_database()").fetchone()[0]
    if "financial_app" not in banco:
        pytest.fail(f"recusado: os testes criam e apagam bancos e '{banco}' não parece de teste")
    return banco


@pytest.fixture(scope="session")
def _url_base() -> str:
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.fail("DATABASE_URL não definida: veja o README (scripts/postgres-local.sh)")
    with _conectar_de_verdade(url, autocommit=True) as conn:
        _recusar_banco_que_nao_e_de_teste(conn)
    return url


@pytest.fixture(scope="session")
def _banco_modelo(_url_base: str) -> str:
    """Banco com as migrations aplicadas uma vez; cada teste ganha uma cópia dele."""
    nome = f"financial_app_modelo_{os.getpid()}"
    with _conectar_de_verdade(_url_base, autocommit=True) as conn:
        conn.execute(f"DROP DATABASE IF EXISTS {nome} WITH (FORCE)")
        conn.execute(f"CREATE DATABASE {nome}")
    aplicar_migrations(_url_do_banco(_url_base, nome))
    yield nome
    with _conectar_de_verdade(_url_base, autocommit=True) as conn:
        conn.execute(f"DROP DATABASE IF EXISTS {nome} WITH (FORCE)")


@contextmanager
def _banco_proprio(url_base: str, modelo: str | None):
    """Um banco só do teste, copiado de `modelo` (ou vazio), apagado ao fim."""
    nome = f"financial_app_t{os.getpid()}_{next(_contador)}"
    modelo_sql = f" TEMPLATE {modelo}" if modelo else ""
    with _conectar_de_verdade(url_base, autocommit=True) as conn:
        conn.execute(f"CREATE DATABASE {nome}{modelo_sql}")
    try:
        yield _url_do_banco(url_base, nome)
    finally:
        with _conectar_de_verdade(url_base, autocommit=True) as conn:
            conn.execute(f"DROP DATABASE IF EXISTS {nome} WITH (FORCE)")


_contador = itertools.count()


@pytest.fixture
def database_url(_url_base: str, _banco_modelo: str, monkeypatch: pytest.MonkeyPatch) -> str:
    """Banco só deste teste, já migrado (cópia do modelo); `DATABASE_URL` aponta para ele."""
    with _banco_proprio(_url_base, _banco_modelo) as url:
        monkeypatch.setenv("DATABASE_URL", url)
        yield url


@pytest.fixture
def database_url_vazio(_url_base: str, monkeypatch: pytest.MonkeyPatch) -> str:
    """Banco só deste teste, sem nenhuma migration: para quem confere o caminho das migrations."""
    with _banco_proprio(_url_base, None) as url:
        monkeypatch.setenv("DATABASE_URL", url)
        yield url


@pytest.fixture
def client(database_url: str, emissor: Emissor, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("PESSOAS", '{"flavio": "Flávio", "esposa": "Fulana"}')
    return TestClient(create_app(database_url, verificador=emissor.verificador()))


@pytest.fixture
def banco_ficticio(database_url: str):
    """Banco migrado com o exemplo fictício do backup (tests/exemplo_ficticio.py)."""
    with psycopg.connect(database_url, autocommit=True) as conn:
        criar_exemplo_ficticio(conn)
        yield conn


class Casal:
    """O casal falando com a API: cada um com o seu token."""

    def __init__(self, client: TestClient, emissor: Emissor) -> None:
        self.client, self.emissor = client, emissor

    def pedir(self, quem: str, metodo: str, caminho: str, **corpo):
        return self.client.request(metodo, caminho, headers=self.emissor.cabecalho(quem), **corpo)

    def conta(self, nome="Conta corrente", tipo="corrente") -> str:
        resposta = self.pedir("flavio", "POST", "/api/contas", json={"nome": nome, "tipo": tipo})
        assert resposta.status_code == 201
        return resposta.json()["id"]

    def categoria(self, nome="Alimentação", tipo="despesa") -> str:
        resposta = self.pedir(
            "flavio", "POST", "/api/categorias", json={"nome": nome, "tipo": tipo}
        )
        assert resposta.status_code == 201
        return resposta.json()["id"]


@pytest.fixture
def casal(client: TestClient, emissor: Emissor) -> Casal:
    return Casal(client, emissor)


class ConexaoQueFalhaNoCommit:
    """Conexão real que, quando `falhar`, perde a disputa otimista ao confirmar (40001)."""

    def __init__(self, real, falhar: bool):
        self._real, self._falhar = real, falhar

    def __getattr__(self, nome):
        return getattr(self._real, nome)

    def __enter__(self):
        self._real.__enter__()
        return self

    def __exit__(self, tipo, valor, tb):
        if tipo is None and self._falhar:
            self._real.rollback()
            self._real.__exit__(None, None, None)
            raise psycopg.errors.SerializationFailure("OC000")
        return self._real.__exit__(tipo, valor, tb)


@pytest.fixture
def falhar_ao_confirmar(monkeypatch: pytest.MonkeyPatch):
    """Faz as `n` primeiras transações de escrita terminarem em erro de serialização (40001)."""

    def preparar(n: int) -> list[int]:
        abertas = [0]
        original = psycopg.connect

        def conectar(*args, **kwargs):
            abertas[0] += 1
            return ConexaoQueFalhaNoCommit(original(*args, **kwargs), abertas[0] <= n)

        monkeypatch.setattr(banco.psycopg, "connect", conectar)
        return abertas

    return preparar
