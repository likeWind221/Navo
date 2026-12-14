from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app import identity
from app.database import database
from app.identity import Account, CurrentUser, request_user
from app.main import app


def test_owner():
    a, b = uuid4(), uuid4()
    user = CurrentUser(userId=a)
    user.require_owner(a)
    with pytest.raises(HTTPException) as error:
        user.require_owner(b)
    assert error.value.status_code == 403


def test_client_cannot_choose_account(monkeypatch):
    account = Account(id=uuid4(), subject="auth-a", active=True)
    session = SimpleNamespace(get_user_id=lambda: account.subject)
    verify = Mock(return_value=AsyncMock(return_value=session))
    resolve = AsyncMock(return_value=CurrentUser(userId=account.id))
    db = AsyncMock()
    db.get.return_value = account
    monkeypatch.setitem(app.dependency_overrides, database, lambda: db)
    monkeypatch.setattr(identity, "verify_session", verify)
    monkeypatch.setattr(identity, "resolve_user", resolve)
    monkeypatch.setattr(
        identity,
        "get_user",
        AsyncMock(return_value=SimpleNamespace(emails=["a@example.test"])),
    )
    with TestClient(app) as client:
        response = client.get("/navo/v1/me", params={"userId": str(uuid4())})
        assert response.status_code == 200
        assert response.json()["userId"] == str(account.id)
    verify.assert_called_once_with(check_database=True)
    resolve.assert_awaited_once_with(db, account.subject)
    db.get.assert_awaited_once_with(Account, account.id)


def test_origin_and_header():
    with TestClient(app) as client:
        assert client.post("/auth/signup").status_code == 403
        assert (
            client.post(
                "/auth/signin",
                headers={"origin": "https://example.org", "rid": "emailpassword"},
            ).status_code
            == 403
        )
        assert client.post("/auth/user/password/reset").status_code == 404


def test_new_routes_are_private_by_default(monkeypatch):
    from fastapi import APIRouter

    monkeypatch.setattr(app.router, "routes", list(app.router.routes))
    router = APIRouter()

    # Exercise the default policy without declaring an owner dependency.
    @router.get("/navo/v1/test/private")
    async def private():
        return {"status": "OK"}

    app.include_router(router)
    with TestClient(app) as client:
        assert client.get("/navo/v1/test/private").status_code == 401


def test_access_policy():
    from app.api import PUBLIC_ROUTES

    assert PUBLIC_ROUTES == {
        ("GET", "/health"),
        ("POST", "/navo/v1/account/code"),
        ("POST", "/navo/v1/account/reset"),
    }
    with TestClient(app, headers={"rid": "session"}) as client:
        assert client.get("/navo/v1/me").status_code == 401
        for path in ("profile", "email/code", "email", "password"):
            assert client.post("/navo/v1/account/" + path, json={}).status_code == 401
        for path in ("code", "reset"):
            assert client.post("/navo/v1/account/" + path, json={}).status_code == 422


@pytest.mark.parametrize("path", ["profile", "email/code", "email", "password"])
def test_stale_account_rejected_before_changes(path, monkeypatch):
    monkeypatch.setitem(
        app.dependency_overrides, request_user, lambda: CurrentUser(userId=uuid4())
    )
    payload = {
        "userId": str(uuid4()),
        "nickname": "other",
        "avatar": None,
        "email": "other@example.test",
        "code": "000000",
        "password": "Example123",
        "newPassword": "Example456",
    }
    with TestClient(app, headers={"rid": "session"}) as client:
        response = client.post("/navo/v1/account/" + path, json=payload)
        assert response.status_code == 403
        assert response.json()["detail"] == "owner_mismatch"


def test_rest_registry_excludes_test_fixtures():
    from app.api import EXCHANGE, HOST_ROUTES, PUBLIC_ROUTES

    paths = app.openapi()["paths"]
    assert "/navo/v1/demo/search" not in paths
    assert not set(HOST_ROUTES).intersection(PUBLIC_ROUTES)
    for method, path in {*HOST_ROUTES, *PUBLIC_ROUTES, EXCHANGE}:
        assert method.lower() in paths[path]
    assert all(path.startswith("/navo/v1/host/") for _, path in HOST_ROUTES)
