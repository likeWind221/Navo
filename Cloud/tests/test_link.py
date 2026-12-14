from hashlib import sha256
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app import identity, link
from app.database import database
from app.main import app


@pytest.fixture()
def browser(monkeypatch):
    user = identity.CurrentUser(userId=uuid4())
    session = SimpleNamespace(get_user_id=lambda: "sub", get_handle=lambda: "handle")
    monkeypatch.setitem(app.dependency_overrides, database, lambda: AsyncMock())
    monkeypatch.setattr(
        identity, "verify_session", lambda **kw: AsyncMock(return_value=session)
    )
    monkeypatch.setattr(identity, "resolve_user", AsyncMock(return_value=user))
    monkeypatch.setattr(link, "resolve_user", AsyncMock(return_value=user))
    monkeypatch.setattr(
        link,
        "get_session_information",
        AsyncMock(return_value=SimpleNamespace(user_id="sub", expiry=10**14)),
    )
    monkeypatch.setattr(link, "issue_credential", AsyncMock(return_value="x"))
    monkeypatch.setattr(link, "pending", {})
    with TestClient(app) as client:
        yield client, str(user.userId)


def issue(browser):
    client, owner = browser
    verifier = "b" * 64
    body = {"userId": owner, "challenge": sha256(verifier.encode()).hexdigest()}
    result = client.post("/navo/v1/account/link", headers={"rid": "session"}, json=body)
    assert result.status_code == 200
    return {"hostId": str(uuid4()), "code": result.json()["code"], "verifier": verifier}


def test_one_use(browser):
    client, owner = browser
    proof = issue(browser)
    response = client.post("/navo/v1/host/exchange", json=proof)
    assert response.json() == {
        "userId": owner,
        "seconds": 300,
        "scopes": ["identity:read"],
        "token": "x",
    }
    assert client.post("/navo/v1/host/exchange", json=proof).status_code == 401


@pytest.mark.parametrize("case", ["wrong_host", "revoked", "timeout", "other_user"])
def test_denied(browser, monkeypatch, case):
    client, _ = browser
    proof = issue(browser)
    if case == "wrong_host":
        proof["verifier"] = "c" * 64
    if case == "revoked":
        monkeypatch.setattr(
            link, "get_session_information", AsyncMock(return_value=None)
        )
    if case == "timeout":
        monkeypatch.setattr(link, "monotonic", lambda: 10**15)
    if case == "other_user":
        monkeypatch.setattr(
            link,
            "resolve_user",
            AsyncMock(return_value=identity.CurrentUser(userId=uuid4())),
        )
    response = client.post("/navo/v1/host/exchange", json=proof)
    assert response.status_code == (403 if case == "other_user" else 401)


def test_browser_cannot_select_owner(browser):
    client, _ = browser
    result = client.post(
        "/navo/v1/account/link",
        headers={"rid": "session"},
        json={"userId": str(uuid4()), "challenge": "a" * 64},
    )
    assert result.status_code == 403
