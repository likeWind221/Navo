import asyncio
import hmac
import re
import secrets
import smtplib
import ssl
import time
from email.message import EmailMessage
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, SecretStr, field_validator
from sqlalchemy import BigInteger, delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Mapped, mapped_column
from supertokens_python.asyncio import list_users_by_account_info
from supertokens_python.recipe.emailpassword.asyncio import update_email_or_password
from supertokens_python.recipe.emailpassword.interfaces import (
    APIInterface,
    PasswordPolicyViolationError,
    SignUpPostOkResult,
    UpdateEmailOrPasswordOkResult,
)
from supertokens_python.recipe.session.asyncio import revoke_all_sessions_for_user
from supertokens_python.types import RecipeUserId
from supertokens_python.types.base import AccountInfoInput
from supertokens_python.types.response import GeneralErrorResponse

from .database import sessions, settings
from .identity import Account, Base

router = APIRouter()
secret = (settings.code_secret or secrets.token_hex(32)).encode()
ttl = 600


class EmailCode(Base):
    __tablename__ = "email_codes"
    email: Mapped[str] = mapped_column(primary_key=True)
    purpose: Mapped[str] = mapped_column(primary_key=True)
    digest: Mapped[str]
    subject: Mapped[str | None]
    sent: Mapped[int] = mapped_column(BigInteger)
    remaining: Mapped[int]


class Mailbox(BaseModel):
    email: str

    @field_validator("email")
    @classmethod
    def normalize(cls, value: str) -> str:
        value = value.strip().lower()
        if len(value) > 254 or not re.fullmatch(
            r"[a-z0-9_+.%'-]{1,64}@[a-z0-9-]+(?:[.][a-z0-9-]+)+", value
        ):
            raise ValueError("invalid_email")
        return value


class CodeRequest(Mailbox):
    purpose: Literal["register", "reset"]


class PasswordReset(Mailbox):
    code: str
    password: SecretStr


def deliver(email: str, purpose: str, code: str):
    action = {"register": "注册账号", "reset": "重置密码"}.get(purpose, "更换登录邮箱")
    mail = EmailMessage()
    mail["From"] = settings.mail_from
    mail["To"] = email
    mail["Subject"] = f"Navo · {action}验证码"
    mail.set_content(
        f"你正在申请{action}。\n\n验证码：{code}\n\n10 分钟内有效，仅可使用一次。请勿转发。\n若非本人操作，请忽略本邮件。\n\nNavo"
    )
    if settings.smtp_security != "plain" and email.endswith(".test"):
        raise smtplib.SMTPException("Test recipients require Mailpit")
    client: smtplib.SMTP
    if settings.smtp_security == "ssl":
        client = smtplib.SMTP_SSL(
            settings.smtp_host,
            settings.smtp_port,
            timeout=8,
            context=ssl.create_default_context(),
        )
    else:
        client = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=8)
    with client as smtp:
        if settings.smtp_security == "starttls":
            smtp.starttls(context=ssl.create_default_context())
        if settings.smtp_security != "plain":
            smtp.login(
                settings.smtp_username, settings.smtp_password.get_secret_value()
            )
        smtp.send_message(mail)


def digest(email: str, purpose: str, code: str) -> str:
    return hmac.digest(secret, f"{email}:{purpose}:{code}".encode(), "sha256").hex()


# Send a single-use code without disclosing account existence.
@router.post("/navo/v1/account/code")
async def send_code(payload: CodeRequest):
    return await issue_code(payload.email, payload.purpose)


async def issue_code(email: str, purpose: str, owner: str | None = None):
    code = f"{secrets.randbelow(1000000):06d}"
    now = int(time.time())
    async with sessions.begin() as db:
        await db.execute(delete(EmailCode).where(EmailCode.sent <= now - ttl))
        values = {
            "digest": digest(email, purpose, code),
            "sent": now,
            "remaining": 5,
            "subject": owner,
        }
        claim = insert(EmailCode).values(email=email, purpose=purpose, **values)
        row = await db.scalar(
            claim.on_conflict_do_update(
                index_elements=["email", "purpose"],
                set_=values,
                where=EmailCode.sent <= now - 60,
            ).returning(EmailCode)
        )
        if row is None:
            raise HTTPException(429, "cooldown")
        if purpose == "reset":
            users = await list_users_by_account_info(
                "public", AccountInfoInput(email=email)
            )
            if len(users) == 1:
                row.subject = users[0].id
        try:
            await asyncio.to_thread(deliver, email, purpose, code)
        except (OSError, smtplib.SMTPException):
            raise HTTPException(503, "mail_unavailable") from None
    return {"status": "OK"}


async def consume(email: str, purpose: str, code: str) -> str | None:
    if not isinstance(code, str) or not re.fullmatch("[0-9]{6}", code):
        return None
    async with sessions.begin() as db:
        row = await db.scalar(
            select(EmailCode).filter_by(email=email, purpose=purpose).with_for_update()
        )
        if not row or row.sent + ttl <= time.time() or row.remaining <= 0:
            return None
        row.remaining -= 1
        if not hmac.compare_digest(row.digest, digest(email, purpose, code)):
            return None
        row.remaining = 0
        return email if purpose == "register" else row.subject


async def mark_verified(subject: str, email: str):
    async with sessions.begin() as db:
        await db.execute(
            insert(Account)
            .values(issuer="supertokens", subject=subject, verified_email=email)
            .on_conflict_do_update(
                index_elements=["issuer", "subject"], set_={"verified_email": email}
            )
        )


def require_signup_code(api: APIInterface) -> APIInterface:
    original = api.sign_up_post

    async def verified(
        form_fields,
        tenant_id,
        session,
        should_try_linking_with_session_user,
        api_options,
        user_context,
    ):
        body = await api_options.request.json()
        email = (
            next(field.value for field in form_fields if field.id == "email")
            .strip()
            .lower()
        )
        if not await consume(email, "register", body.get("code")):
            return GeneralErrorResponse("invalid_code")
        result = await original(
            form_fields,
            tenant_id,
            session,
            should_try_linking_with_session_user,
            api_options,
            user_context,
        )
        if isinstance(result, SignUpPostOkResult):
            await mark_verified(result.user.id, email)
        return result

    api.sign_up_post = verified  # type: ignore[method-assign]
    return api


# Reset the password only for the identity bound when the code was issued.
@router.post("/navo/v1/account/reset")
async def reset_password(payload: PasswordReset):
    subject = await consume(payload.email, "reset", payload.code)
    if not subject:
        raise HTTPException(400, "invalid_code")
    async with sessions.begin() as db:
        await db.scalar(
            select(Account)
            .filter_by(issuer="supertokens", subject=subject)
            .with_for_update()
        )
        users = await list_users_by_account_info(
            "public", AccountInfoInput(email=payload.email)
        )
        if len(users) != 1 or users[0].id != subject:
            raise HTTPException(400, "invalid_code")
        await replace_password(subject, payload.password.get_secret_value())
        await db.execute(
            update(Account)
            .filter_by(issuer="supertokens", subject=subject)
            .values(verified_email=payload.email)
        )
    return {"status": "OK"}


async def replace_password(subject: str, password: str):
    result = await update_email_or_password(
        RecipeUserId(subject),
        password=password,
        apply_password_policy=True,
        tenant_id_for_password_policy="public",
    )
    if isinstance(result, PasswordPolicyViolationError):
        raise HTTPException(400, "password_policy")
    if not isinstance(result, UpdateEmailOrPasswordOkResult):
        raise HTTPException(400, "invalid_code")
    await revoke_all_sessions_for_user(subject)
