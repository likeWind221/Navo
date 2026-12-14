import asyncio
import os
import sys
from hashlib import sha256
from uuid import uuid4

import httpx
import pytest
from sqlalchemy import delete, select, update
from supertokens_python.recipe.session.asyncio import (
    create_new_session_without_request_response,
    revoke_session,
)
from supertokens_python.types import RecipeUserId

from app.credentials import Credential
from app.database import engine, sessions
from app.identity import Account
from app.main import app


@pytest.mark.skipif(
    os.getenv("NAVO_TEST_HOST") != "1", reason="requires local db and core"
)
def test_host():
    factory = (
        asyncio.SelectorEventLoop if sys.platform == "win32" else asyncio.new_event_loop
    )
    with asyncio.Runner(loop_factory=factory) as runner:
        runner.run(check_host())


async def check_host():
    subject = str(uuid4())
    session = await create_new_session_without_request_response(
        "public", RecipeUserId(subject)
    )
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:8128"
        ) as client:
            async with sessions.begin() as db:
                account = Account(
                    id=uuid4(), subject=subject, issuer="supertokens", active=True
                )
                db.add(account)
                owner = account.id
            host = str(uuid4())

            async def link():
                verifier = uuid4().hex + uuid4().hex
                reply = await client.post(
                    "/navo/v1/account/link",
                    json={
                        "userId": str(owner),
                        "challenge": sha256(verifier.encode()).hexdigest(),
                    },
                    headers={
                        "rid": "session",
                        "cookie": "sAccessToken=" + session.get_access_token(),
                    },
                )
                assert reply.status_code == 200
                grant = await client.post(
                    "/navo/v1/host/exchange",
                    json={
                        "hostId": host,
                        "code": reply.json()["code"],
                        "verifier": verifier,
                    },
                )
                assert grant.status_code == 200
                assert grant.json()["userId"] == str(owner)
                return grant.json()["token"]

            async def call(token, path="session"):
                return await client.post(
                    "/navo/v1/host/" + path,
                    headers={"authorization": "Bearer " + token},
                )

            first = await link()
            assert (await call(first)).status_code == 200
            async with sessions() as db:
                assert (
                    await db.scalar(
                        select(Credential.digest).where(Credential.user_id == owner)
                    )
                    == sha256(first.encode()).digest()
                )
            headers = {"authorization": "Bearer " + first, "rid": "session"}
            assert (
                await client.post("/navo/v1/account/password", headers=headers)
            ).status_code == 403
            assert (await client.get("/navo/v1/me", headers=headers)).status_code == 403
            assert (
                await client.post(
                    "/navo/v1/host/session", headers={**headers, "cookie": "a=b"}
                )
            ).status_code == 403
            rotated = await asyncio.gather(call(first, "rotate"), call(first, "rotate"))
            assert sorted(r.status_code for r in rotated) == [200, 401]
            second = next(r.json()["token"] for r in rotated if r.status_code == 200)
            assert (await call(first)).status_code == 401
            assert (await call(second, "revoke")).status_code == 200
            assert (await call(second)).status_code == 401
            stale = await link()
            current = await link()
            assert (await call(stale)).status_code == 401
            async with sessions.begin() as db:
                await db.execute(
                    update(Account).where(Account.id == owner).values(active=False)
                )
            assert (await call(current)).status_code == 403
            async with sessions.begin() as db:
                await db.execute(
                    update(Account).where(Account.id == owner).values(active=True)
                )
                await db.execute(
                    update(Credential)
                    .where(Credential.user_id == owner)
                    .values(expires_at=0)
                )
            assert (await call(current)).status_code == 401
            current = await link()
            await revoke_session(session.get_handle())
            assert (await call(current)).status_code == 401
    finally:
        await revoke_session(session.get_handle())
        async with sessions.begin() as db:
            await db.execute(delete(Account).where(Account.subject == subject))
        await engine.dispose()
