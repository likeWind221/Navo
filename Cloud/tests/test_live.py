import os
import re
from uuid import uuid4

import httpx
import pytest


@pytest.mark.skipif(os.getenv("NAVO_TEST_LIVE") != "1", reason="requires local Cloud")
def test_real_sessions():
    base = "http://127.0.0.1:8128"
    email = f"{uuid4()}@example.test"
    password = f"Test1{uuid4()}"
    me = "/navo/v1/me"

    def issue(client, email, purpose):
        response = client.post(
            "/navo/v1/account/code", json={"email": email, "purpose": purpose}
        )
        assert response.status_code == 200, response.text
        return read_code(email)

    def read_code(email):
        with httpx.Client(base_url="http://127.0.0.1:58028", trust_env=False) as inbox:
            messages = inbox.get("/api/v1/messages").json()["messages"]
            message = next(m for m in messages if m["To"][0]["Address"] == email)
            body = inbox.get("/api/v1/message/" + message["ID"]).json()["Text"]
            return re.search(r"[0-9]{6}", body).group()

    def auth(client, path, email, password=password, code=None):
        return client.post(
            "/auth/" + path,
            json={
                "code": code,
                "formFields": [
                    {"id": "email", "value": email},
                    {"id": "password", "value": password},
                ],
            },
        ).json()["status"]

    def browser():
        return httpx.Client(
            base_url=base, trust_env=False, headers={"rid": "emailpassword"}, timeout=15
        )

    with browser() as a, browser() as b, browser() as other, browser() as stale:
        assert a.get("/health").status_code == 200
        assert a.get(me).status_code == 401
        assert auth(a, "signup", email, "a") == "FIELD_ERROR"
        assert auth(a, "signup", email) == "GENERAL_ERROR"
        code = issue(a, email, "register")
        assert (
            a.post(
                "/navo/v1/account/code", json={"email": email, "purpose": "register"}
            ).status_code
            == 429
        )
        assert auth(a, "signup", email, code=code) == "OK"
        profile = a.get(me).json()
        assert profile["email"] == email and profile["emailVerified"]
        assert profile["nickname"] == email.split("@")[0]
        user = profile["userId"]
        assert auth(b, "signup", email, code=code) == "GENERAL_ERROR"
        assert auth(b, "signin", email, "WrongPassword1") == "WRONG_CREDENTIALS_ERROR"
        second = f"{uuid4()}@example.test"
        assert auth(b, "signup", second, code=issue(b, second, "register")) == "OK"
        assert b.get(me, params={"userId": user}).json()["userId"] != user
        assert auth(other, "signin", email) == "OK"
        assert other.get(me).json()["userId"] == user
        a.headers["rid"] = "session"
        assert a.post("/auth/session/refresh").status_code == 200
        assert a.get(me).json()["userId"] == user
        edit = {"userId": user, "nickname": "测试昵称", "avatar": None}
        endpoint = "/navo/v1/account/profile"
        assert b.post(endpoint, json=edit).status_code == 403
        assert a.post(endpoint, json={**edit, "avatar": "invalid"}).status_code == 400
        assert a.post(endpoint, json=edit).status_code == 200
        assert other.get(me).json()["nickname"] == "测试昵称"
        stale.cookies.update(a.cookies)
        assert stale.get(me).status_code == 200
        assert a.post("/auth/signout").json()["status"] == "OK"
        assert stale.get(me).status_code == 401
        assert other.get(me).json()["userId"] == user
        reset = issue(a, email, "reset")
        new = f"Next2{uuid4()}"
        payload = {"email": email, "code": reset, "password": new}
        endpoint = "/navo/v1/account/reset"
        assert (
            a.post(
                endpoint, json={**payload, "code": f"{(int(reset) + 1) % 1000000:06d}"}
            ).status_code
            == 400
        )
        assert a.post(endpoint, json=payload).status_code == 200
        assert a.post(endpoint, json=payload).status_code == 400
        assert other.get(me).status_code == 401
        assert auth(a, "signin", email) == "WRONG_CREDENTIALS_ERROR"
        assert auth(a, "signin", email, new) == "OK"
        assert a.get(me).json()["userId"] == user
        password_api = "/navo/v1/account/password"
        change = {"userId": user, "password": "WrongPassword1", "newPassword": password}
        assert a.post(password_api, json=change).status_code == 400
        assert a.post(password_api, json={**change, "password": new}).status_code == 200
        assert a.get(me).status_code == 401
        assert auth(a, "signin", email, password) == "OK"
        assert a.get(me).json()["nickname"] == "测试昵称"

        owner = b.get(me).json()["userId"]
        old_code = issue(b, second, "reset")
        target = {"email": f"{uuid4()}@example.test", "userId": owner}
        endpoint = "/navo/v1/account/email"
        assert b.post(endpoint + "/code", json=target).status_code == 200
        payload = {**target, "password": password, "code": read_code(target["email"])}
        assert a.post(endpoint, json=payload).status_code == 403
        assert b.post(endpoint, json=payload).status_code == 200
        assert b.get(me).status_code == 401
        assert (
            b.post(
                "/navo/v1/account/reset",
                json={"email": second, "code": old_code, "password": new},
            ).status_code
            == 400
        )
        assert auth(b, "signin", second) == "WRONG_CREDENTIALS_ERROR"
        assert auth(b, "signin", target["email"]) == "OK"
        changed = b.get(me).json()
        assert changed["userId"] == owner and changed["emailVerified"]
