import base64
from io import BytesIO
from uuid import UUID

from fastapi import APIRouter, HTTPException
from PIL import Image, ImageOps
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import delete
from supertokens_python.asyncio import get_user
from supertokens_python.recipe.emailpassword.asyncio import (
    update_email_or_password,
    verify_credentials,
)
from supertokens_python.recipe.emailpassword.interfaces import (
    SignInOkResult,
    UpdateEmailOrPasswordOkResult,
)
from supertokens_python.recipe.session.asyncio import revoke_all_sessions_for_user
from supertokens_python.types import RecipeUserId

from .database import sessions
from .identity import Account, Owner
from .mail import EmailCode, Mailbox, consume, issue_code, replace_password

router = APIRouter()


class EditProfile(BaseModel):
    userId: UUID
    nickname: str = Field(max_length=32)
    avatar: str | None = Field(max_length=150000)


class EmailTarget(Mailbox):
    userId: UUID


class ChangeEmail(EmailTarget):
    password: SecretStr
    code: str


class ChangePassword(BaseModel):
    userId: UUID
    password: SecretStr
    newPassword: SecretStr


def photo(data: str) -> str:
    try:
        raw = base64.b64decode(data, validate=True)
        with Image.open(BytesIO(raw), formats=["JPEG", "PNG", "WEBP"]) as image:
            if max(image.size) > 512:
                raise ValueError()
            thumb = ImageOps.fit(image.convert("RGB"), (192, 192))
            output = BytesIO()
            thumb.save(output, "JPEG", quality=88)
            return base64.b64encode(output.getvalue()).decode("ascii")
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(400, "invalid_avatar") from None


# Update only the current account's public display fields.
@router.post("/navo/v1/account/profile")
async def edit_profile(payload: EditProfile, user: Owner):
    user.require_owner(payload.userId)
    name = payload.nickname.strip()
    if not name or not name.isprintable():
        raise HTTPException(400, "invalid_nickname")
    avatar = photo(payload.avatar) if payload.avatar is not None else None
    async with sessions.begin() as db:
        account = await db.get_one(Account, user.userId, with_for_update=True)
        account.nickname = name
        account.avatar = avatar
    return {"status": "OK"}


# Bind the verification challenge to this account and destination.
@router.post("/navo/v1/account/email/code")
async def email_code(payload: EmailTarget, user: Owner):
    user.require_owner(payload.userId)
    return await issue_code(payload.email, "change", str(user.userId))


async def authenticate(account: Account, password: SecretStr) -> str:
    identity = await get_user(account.subject)
    if not identity or not identity.emails or not account.active:
        raise HTTPException(403, "identity_unavailable")
    email = identity.emails[0]
    verified = await verify_credentials("public", email, password.get_secret_value())
    if not isinstance(verified, SignInOkResult) or verified.user.id != account.subject:
        raise HTTPException(400, "wrong_password")
    return email


# Change the verified login address and invalidate old recovery codes.
@router.post("/navo/v1/account/email")
async def change_email(payload: ChangeEmail, user: Owner):
    user.require_owner(payload.userId)
    async with sessions.begin() as db:
        account = await db.get_one(Account, user.userId, with_for_update=True)
        old = await authenticate(account, payload.password)
        if await consume(payload.email, "change", payload.code) != str(user.userId):
            raise HTTPException(400, "invalid_code")
        if old.lower() != payload.email:
            result = await update_email_or_password(
                RecipeUserId(account.subject), email=payload.email
            )
            if not isinstance(result, UpdateEmailOrPasswordOkResult):
                raise HTTPException(409, "email_unavailable")
        account.verified_email = payload.email
        await db.execute(delete(EmailCode).where(EmailCode.subject == account.subject))
        await revoke_all_sessions_for_user(account.subject)
    return {"status": "OK"}


# Change the password after reauthentication and revoke all sessions.
@router.post("/navo/v1/account/password")
async def change_password(payload: ChangePassword, user: Owner):
    user.require_owner(payload.userId)
    async with sessions.begin() as db:
        account = await db.get_one(Account, user.userId, with_for_update=True)
        await authenticate(account, payload.password)
        if payload.password == payload.newPassword:
            raise HTTPException(400, "same_password")
        await replace_password(account.subject, payload.newPassword.get_secret_value())
        await db.execute(delete(EmailCode).where(EmailCode.subject == account.subject))
    return {"status": "OK"}
