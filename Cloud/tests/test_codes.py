import asyncio
import os
import sys
import time
from uuid import uuid4

import pytest
from sqlalchemy import delete, update

from app.database import engine, sessions
from app.mail import EmailCode, consume, digest, ttl


@pytest.mark.skipif(os.getenv("NAVO_TEST_DB") != "1", reason="requires local postgres")
def test_code_lifetime_and_single_use():
    factory = (
        asyncio.SelectorEventLoop if sys.platform == "win32" else asyncio.new_event_loop
    )
    with asyncio.Runner(loop_factory=factory) as runner:
        runner.run(check_codes())


async def check_codes():
    email = f"{uuid4()}@example.test"
    purpose = "register"
    code = "012345"
    now = int(time.time())
    try:
        async with sessions.begin() as db:
            db.add(
                EmailCode(
                    email=email,
                    purpose=purpose,
                    sent=now - ttl,
                    digest=digest(email, purpose, code),
                    remaining=5,
                )
            )
        assert await consume(email, purpose, code) is None
        async with sessions.begin() as db:
            await db.execute(
                update(EmailCode).where(EmailCode.email == email).values(sent=now)
            )
        assert await consume(email, "reset", code) is None
        for _ in range(5):
            assert await consume(email, purpose, "999999") is None
        assert await consume(email, purpose, code) is None
        async with sessions.begin() as db:
            await db.execute(
                update(EmailCode).where(EmailCode.email == email).values(remaining=5)
            )
        results = await asyncio.gather(
            consume(email, purpose, code), consume(email, purpose, code)
        )
        assert results.count(email) == 1 and results.count(None) == 1
    finally:
        async with sessions.begin() as db:
            await db.execute(delete(EmailCode).where(EmailCode.email == email))
        await engine.dispose()
