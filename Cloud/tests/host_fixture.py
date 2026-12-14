"""Ephemeral loopback fixture for Backend/tests/linked.spec.ts only."""

import asyncio
import json
import os
import socket
import sys
from uuid import UUID, uuid4

import uvicorn
from sqlalchemy import delete
from supertokens_python.recipe.session.asyncio import (
    create_new_session_without_request_response,
    revoke_session,
)
from supertokens_python.types import RecipeUserId

from app.api import HOST_ROUTES
from app.database import sessions
from app.identity import Account, Owner, resolve_user
from app.main import app

records: dict[str, str] = {}
HOST_ROUTES[("POST", "/navo/v1/demo/search")] = "identity:read"


# Return only the current synthetic account's fixture.
@app.post("/navo/v1/demo/search")
async def search(user: Owner, body: dict):
    if body.get("query") == "empty":
        return []
    return [{"title": records[str(user.userId)], "ref": "fixture-1"}]


async def run():
    if os.getenv("NAVO_TEST_HOST") != "1":
        raise RuntimeError("Isolated test only")
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    server = uvicorn.Server(uvicorn.Config(app, access_log=False, log_level="error"))
    work = asyncio.create_task(server.serve(sockets=[sock]))
    handles = []
    users = []
    try:
        while not server.started:
            if work.done():
                await work
                raise RuntimeError("Startup failed")
            await asyncio.sleep(0.05)
        for label in ("Alice-demo", "Bob-demo"):
            subject = str(uuid4())
            session = await create_new_session_without_request_response(
                "public", RecipeUserId(subject)
            )
            handles.append(session.get_handle())
            async with sessions() as db:
                owner = await resolve_user(db, subject)
            records[str(owner.userId)] = label
            users.append(
                {"userId": str(owner.userId), "cookie": session.get_access_token()}
            )
        print(json.dumps({"port": sock.getsockname()[1], "users": users}), flush=True)
        await asyncio.to_thread(sys.stdin.readline)
    finally:
        for handle in handles:
            await revoke_session(handle)
        async with sessions.begin() as db:
            await db.execute(
                delete(Account).where(Account.id.in_([UUID(k) for k in records]))
            )
        server.should_exit = True
        await work


if __name__ == "__main__":
    factory = (
        asyncio.SelectorEventLoop if sys.platform == "win32" else asyncio.new_event_loop
    )
    with asyncio.Runner(loop_factory=factory) as runner:
        runner.run(run())
