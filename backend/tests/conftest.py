import itertools
import os
from contextlib import contextmanager
from typing import NamedTuple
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
_contador = itertools.count()


def _url_do_banco(url: str, nome: str) -> str:
    partes = urlsplit(url)
    return urlunsplit(partes._replace(path=f"/{nome}"))


def _executar_no_servidor(url_base: str, *comandos: str) -> None:
    with _conectar_de_verdade(url_base, autocommit=True) as conn:
        for comando in comandos:
            conn.execute(comando)


def _recusar_banco_que_nao_e_de_teste(conn: psycopg.Connection) -> None:
    banco = conn.execute("SELECT current_database()").fetchone()[0]
    if "financial_app" not in banco:
        pytest.fail(f"recusado: os testes criam e apagam bancos e '{banco}' não parece de teste")


@pytest.fixture(scope="session")
def _url_base() -> str:
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.fail("DATABASE_URL não definida: veja o README (scripts/postgres-local.sh)")
    with _conectar_de_verdade(url, autocommit=True) as conn:
        _recusar_banco_que_nao_e_de_teste(conn)
    return url


_ASSINATURA_DO_ESQUEMA = """
SELECT md5(coalesce(string_agg(x, ',' ORDER BY x), '')) FROM (
  SELECT table_name || '.' || column_name || ':' || data_type || ':' || is_nullable AS x
    FROM information_schema.columns WHERE table_schema = 'public'
  UNION ALL SELECT indexdef FROM pg_indexes WHERE schemaname = 'public'
  UNION ALL SELECT conrelid::regclass::text || conname
    FROM pg_constraint WHERE connamespace = 'public'::regnamespace
  UNION ALL SELECT proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace
) t
"""


class BancosDoProcesso(NamedTuple):
    """Um banco-modelo migrado e o banco de trabalho deste processo, copiado dele."""

    url_base: str
    modelo: str
    trabalho: str
    assinatura: str

    @property
    def url(self) -> str:
        return _url_do_banco(self.url_base, self.trabalho)


def _recriar_banco_de_trabalho(bancos: BancosDoProcesso) -> None:
    _executar_no_servidor(
        bancos.url_base,
        f"DROP DATABASE IF EXISTS {bancos.trabalho} WITH (FORCE)",
        f"CREATE DATABASE {bancos.trabalho} TEMPLATE {bancos.modelo}",
    )


def deixar_limpo(bancos: BancosDoProcesso) -> str:
    """Zera os dados do banco de trabalho (TRUNCATE, barato) e devolve a URL dele.

    Se um teste mudou o esquema, ou se algo segura um lock, o banco é refeito a partir do modelo
    (DROP DATABASE força um checkpoint: caro, então só nesses casos).
    """
    try:
        with _conectar_de_verdade(bancos.url, autocommit=True) as conn:
            conn.execute("SET lock_timeout = '5s'")
            tabelas = [
                f'"{linha[0]}"'
                for linha in conn.execute(
                    "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
                    " AND tablename <> 'controle_de_migrations'"
                )
            ]
            conn.execute(f"TRUNCATE {', '.join(tabelas)} RESTART IDENTITY CASCADE")
            assinatura = conn.execute(_ASSINATURA_DO_ESQUEMA).fetchone()[0]
    except psycopg.errors.LockNotAvailable:
        assinatura = None
    if assinatura != bancos.assinatura:
        _recriar_banco_de_trabalho(bancos)
    return bancos.url


@pytest.fixture(scope="session")
def bancos_do_processo(_url_base: str):
    pid = os.getpid()
    modelo, trabalho = f"financial_app_modelo_{pid}", f"financial_app_w{pid}"
    _executar_no_servidor(
        _url_base,
        f"DROP DATABASE IF EXISTS {trabalho} WITH (FORCE)",
        f"DROP DATABASE IF EXISTS {modelo} WITH (FORCE)",
        f"CREATE DATABASE {modelo}",
    )
    url_modelo = _url_do_banco(_url_base, modelo)
    aplicar_migrations(url_modelo)
    with _conectar_de_verdade(url_modelo) as conn:
        assinatura = conn.execute(_ASSINATURA_DO_ESQUEMA).fetchone()[0]
    bancos = BancosDoProcesso(_url_base, modelo, trabalho, assinatura)
    _recriar_banco_de_trabalho(bancos)
    yield bancos
    _executar_no_servidor(
        _url_base,
        f"DROP DATABASE IF EXISTS {trabalho} WITH (FORCE)",
        f"DROP DATABASE IF EXISTS {modelo} WITH (FORCE)",
    )


@contextmanager
def _banco_vazio(url_base: str):
    """Um banco só do teste, sem migration, apagado ao fim."""
    nome = f"financial_app_t{os.getpid()}_{next(_contador)}"
    _executar_no_servidor(url_base, f"CREATE DATABASE {nome}")
    try:
        yield _url_do_banco(url_base, nome)
    finally:
        _executar_no_servidor(url_base, f"DROP DATABASE IF EXISTS {nome} WITH (FORCE)")


@pytest.fixture
def database_url(bancos_do_processo: BancosDoProcesso, monkeypatch: pytest.MonkeyPatch) -> str:
    """Banco migrado e sem dados, só deste teste; `DATABASE_URL` aponta para ele."""
    url = deixar_limpo(bancos_do_processo)
    monkeypatch.setenv("DATABASE_URL", url)
    return url


@pytest.fixture
def database_url_vazio(_url_base: str, monkeypatch: pytest.MonkeyPatch) -> str:
    """Banco só deste teste, sem nenhuma migration: para quem confere o caminho das migrations."""
    with _banco_vazio(_url_base) as url:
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
