from datetime import datetime
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict
from sqlalchemy import String, Text, UniqueConstraint, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from supertokens_python.asyncio import get_user
from supertokens_python.recipe.session.framework.fastapi import verify_session

from .api import EXCHANGE, HOST_ROUTES, PUBLIC_ROUTES
from .database import database


class CurrentUser(BaseModel):
    model_config = ConfigDict(frozen=True)
    userId: UUID

    def require_owner(self, owner: UUID) -> None:
        if self.userId != owner:
            raise HTTPException(403, "owner_mismatch")


class Profile(CurrentUser):
    email: str
    nickname: str
    emailVerified: bool = False
    avatar: str | None = None


class Base(DeclarativeBase):
    pass


class Account(Base):
    __tablename__ = "accounts"
    __table_args__ = (UniqueConstraint("issuer", "subject"),)
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    issuer: Mapped[str]
    subject: Mapped[str]
    verified_email: Mapped[str | None]
    nickname: Mapped[str | None] = mapped_column(String(32))
    avatar: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


async def request_user(
    request: Request,
    db: Annotated[AsyncSession, Depends(database)],
) -> CurrentUser | None:
    from .credentials import authenticate

    key = (request.method, request.scope["route"].path)
    if key in HOST_ROUTES and (
        "authorization" in request.headers or key[1].startswith("/navo/v1/host/")
    ):
        return await authenticate(request, db, HOST_ROUTES[key])
    if "authorization" in request.headers:
        raise HTTPException(403, "host_forbidden")
    if key in PUBLIC_ROUTES:
        return None
    if key == EXCHANGE:
        from .link import exchange

        return await exchange(request, db)
    session = await verify_session(check_database=True)(request)
    if session is None:
        raise HTTPException(401, "session_required")
    request.state.session = session
    return await resolve_user(db, session.get_user_id())


async def require_user(
    user: Annotated[CurrentUser | None, Depends(request_user)],
) -> CurrentUser:
    if user is None:
        raise HTTPException(401, "session_required")
    return user


Owner = Annotated[CurrentUser, Depends(require_user)]


async def require_profile(
    user: Owner,
    db: Annotated[AsyncSession, Depends(database)],
) -> Profile:
    account = await db.get(Account, user.userId)
    if account is None or not account.active:
        raise HTTPException(403, "identity_unavailable")
    identity = await get_user(account.subject)
    if identity is None or not identity.emails:
        raise HTTPException(403, "identity_unavailable")
    email = identity.emails[0]
    return Profile(
        userId=user.userId,
        email=email,
        nickname=account.nickname or email.split("@")[0],
        avatar=account.avatar,
        emailVerified=account.verified_email == email.lower(),
    )


async def resolve_user(db: AsyncSession, subject: str) -> CurrentUser:
    identity = {"issuer": "supertokens", "subject": subject}
    query = select(Account).filter_by(**identity)
    async with db.begin():
        account = await db.scalar(query)
        if account is None:
            await db.execute(
                insert(Account)
                .values(**identity)
                .on_conflict_do_nothing(index_elements=["issuer", "subject"])
            )
            account = (await db.scalars(query)).one()
        if not account.active:
            raise HTTPException(403, "account_disabled")
        return CurrentUser(userId=account.id)
