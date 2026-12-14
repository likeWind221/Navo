from dataclasses import dataclass
from hashlib import sha256
from secrets import compare_digest, token_hex
from threading import Lock
from time import monotonic, time
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy.ext.asyncio import AsyncSession
from supertokens_python.recipe.session.asyncio import get_session_information

from .credentials import issue as issue_credential
from .identity import CurrentUser, Owner, resolve_user

router = APIRouter()


class Link(BaseModel):
    model_config = ConfigDict(extra="forbid")
    userId: UUID
    challenge: str = Field(pattern="^[a-f0-9]{64}$")


class Proof(BaseModel):
    hostId: UUID
    model_config = ConfigDict(extra="forbid")
    code: str = Field(pattern="^[a-f0-9]{64}$")
    verifier: str = Field(pattern="^[a-f0-9]{64}$")


@dataclass(frozen=True)
class Ticket:
    link: Link
    handle: str
    deadline: float


# Single-process dev deployment. Restart invalidates outstanding tickets.
pending: dict[bytes, Ticket] = {}
lock = Lock()


# Bind the verified browser session to a Host challenge for 30 seconds.
@router.post("/navo/v1/account/link")
async def issue(body: Link, request: Request, response: Response, user: Owner):
    user.require_owner(body.userId)
    code = token_hex(32)
    now = monotonic()
    with lock:
        for key in [k for k, v in pending.items() if v.deadline <= now]:
            del pending[key]
        if len(pending) >= 1024:
            raise HTTPException(429, "too_many_links")
        pending[sha256(code.encode()).digest()] = Ticket(
            body, request.state.session.get_handle(), now + 30
        )
    response.headers["Cache-Control"] = "no-store"
    return {"code": code}


async def exchange(request: Request, db: AsyncSession) -> CurrentUser:
    if request.headers.get("cookie") or request.headers.get("authorization"):
        raise HTTPException(403, "mixed_credentials")
    try:
        proof = Proof.model_validate_json(await request.body())
    except ValidationError:
        raise HTTPException(401, "invalid_link") from None
    with lock:
        ticket = pending.pop(sha256(proof.code.encode()).digest(), None)
    if (
        not ticket
        or ticket.deadline <= monotonic()
        or not compare_digest(
            ticket.link.challenge, sha256(proof.verifier.encode()).hexdigest()
        )
    ):
        raise HTTPException(401, "invalid_link")
    session = await get_session_information(ticket.handle)
    if not session or session.expiry <= time() * 1000:
        raise HTTPException(401, "expired_session")
    user = await resolve_user(db, session.user_id)
    user.require_owner(ticket.link.userId)
    request.state.token = await issue_credential(
        db, user, proof.hostId, ticket.handle, session.expiry
    )
    request.state.lease = min(300, int(session.expiry / 1000 - time()))
    return user


# Return identity and a Host-only credential after proof verification.
@router.post("/navo/v1/host/exchange")
async def identify(request: Request, response: Response, user: Owner):
    response.headers["Cache-Control"] = "no-store"
    return {
        "userId": user.userId,
        "seconds": request.state.lease,
        "scopes": ["identity:read"],
        "token": request.state.token,
    }
