import asyncio
import os
import sys
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import delete, update

from app.database import engine, sessions
from app.identity import Account, resolve_user


@pytest.mark.skipif(os.getenv("NAVO_TEST_DB") != "1", reason="requires local postgres")
def test_concurrent_identity_and_disabled_account():
    factory = (
        asyncio.SelectorEventLoop if sys.platform == "win32" else asyncio.new_event_loop
    )
    with asyncio.Runner(loop_factory=factory) as runner:
        runner.run(check_accounts())


async def check_accounts():
    a, b = str(uuid4()), str(uuid4())

    async def lookup(subject):
        async with sessions() as db:
            return await resolve_user(db, subject)

    try:
        first, second, other = await asyncio.gather(lookup(a), lookup(a), lookup(b))
        assert first == second and first != other
        async with sessions.begin() as db:
            await db.execute(
                update(Account).where(Account.subject == a).values(active=False)
            )
        with pytest.raises(HTTPException) as error:
            await lookup(a)
        assert error.value.status_code == 403
    finally:
        async with sessions.begin() as db:
            await db.execute(delete(Account).where(Account.subject.in_([a, b])))
        await engine.dispose()
