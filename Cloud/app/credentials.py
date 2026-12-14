import re
from hashlib import sha256
from secrets import token_hex
from time import time
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import BigInteger, ForeignKey, delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Mapped, mapped_column
from supertokens_python.recipe.session.asyncio import get_session_information

from .database import database
from .identity import Account, Base, CurrentUser, Owner

router = APIRouter()


class Credential(Base):
    __tablename__ = "host_credentials"
    host_id: Mapped[UUID] = mapped_column(primary_key=True)
    session_handle: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"))
    digest: Mapped[bytes] = mapped_column(unique=True)
    scope: Mapped[str]
    expires_at: Mapped[int] = mapped_column(BigInteger)
    revoked: Mapped[bool]


def mint(expiry: int):
    token = token_hex(32)
    deadline = min(int(time()) + 86400, expiry // 1000)
    if deadline <= time() + 1:
        raise HTTPException(401, "expired_session")
    return token, {"digest": sha256(token.encode()).digest(), "expires_at": deadline}


async def issue(
    db: AsyncSession, user: CurrentUser, host: UUID, handle: str, expiry: int
):
    token, fields = mint(expiry)
    values = dict(user_id=user.userId, scope="identity:read", revoked=False, **fields)
    async with db.begin():
        await db.execute(
            delete(Credential).where(
                Credential.user_id == user.userId, Credential.expires_at <= int(time())
            )
        )
        await db.execute(
            insert(Credential)
            .values(host_id=host, session_handle=handle, **values)
            .on_conflict_do_update(
                index_elements=["host_id", "session_handle"], set_=values
            )
        )
    return token


async def authenticate(request: Request, db: AsyncSession, scope: str) -> CurrentUser:
    values = request.headers.getlist("authorization")
    if request.headers.get("cookie") or len(values) != 1:
        raise HTTPException(403, "mixed_credentials")
    if not re.fullmatch(r"Bearer [0-9a-f]{64}", values[0]):
        raise HTTPException(401, "invalid_host")
    digest = sha256(values[0][7:].encode()).digest()
    async with db.begin():
        row = (
            await db.execute(
                select(Credential, Account)
                .join(Account, Account.id == Credential.user_id)
                .where(Credential.digest == digest)
            )
        ).one_or_none()
        if not row or row[0].revoked or row[0].expires_at <= time():
            raise HTTPException(401, "expired_host")
        grant, account = row
        if not account.active or scope not in grant.scope.split():
            raise HTTPException(403, "host_forbidden")
        request.state.scopes = grant.scope.split()
        handle, subject, deadline = (
            grant.session_handle,
            account.subject,
            grant.expires_at,
        )
        owner = CurrentUser(userId=account.id)
    session = await get_session_information(handle)
    if not session or session.user_id != subject or session.expiry <= time() * 1000:
        raise HTTPException(401, "expired_session")
    request.state.digest = digest
    request.state.expiry = session.expiry
    request.state.seconds = min(300, int(min(deadline, session.expiry / 1000) - time()))
    if request.state.seconds < 1:
        raise HTTPException(401, "expired_host")
    return owner


Database = Annotated[AsyncSession, Depends(database)]


async def replace(db: AsyncSession, request: Request, **fields):
    async with db.begin():
        changed = await db.scalar(
            update(Credential)
            .where(
                Credential.digest == request.state.digest,
                Credential.revoked.is_(False),
                Credential.expires_at > int(time()),
            )
            .values(**fields)
            .returning(Credential.host_id)
        )
        if changed is None:
            raise HTTPException(401, "expired_host")


# Revalidate an existing Host without revealing account profile data.
@router.post("/navo/v1/host/session")
async def check(user: Owner, request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return {
        "userId": user.userId,
        "seconds": request.state.seconds,
        "scopes": request.state.scopes,
    }


# Atomically replace a valid Host credential.
@router.post("/navo/v1/host/rotate")
async def rotate(user: Owner, request: Request, response: Response, db: Database):
    token, fields = mint(request.state.expiry)
    await replace(db, request, **fields)
    response.headers["Cache-Control"] = "no-store"
    return {
        "userId": user.userId,
        "seconds": request.state.seconds,
        "scopes": request.state.scopes,
        "token": token,
    }


# Revoke only the presenting Host credential.
@router.post("/navo/v1/host/revoke")
async def revoke(user: Owner, request: Request, db: Database):
    await replace(db, request, revoked=True)
    return {"status": "OK"}
