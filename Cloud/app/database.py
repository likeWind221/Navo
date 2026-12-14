from collections.abc import AsyncIterator
from pathlib import Path
from typing import Literal

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8-sig",
        hide_input_in_errors=True,
    )
    smtp_security: Literal["plain", "ssl", "starttls"] = "plain"
    smtp_username: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_host: str = "127.0.0.1"
    smtp_port: int = 51028
    mail_from: str = "Navo <noreply@navo.test>"
    code_secret: str | None = None
    database_url: str = "postgresql+psycopg://navo:local_navo@127.0.0.1:55438/navo"
    core_url: str = "http://127.0.0.1:53568"
    core_key: str = "local-wt8-development-only-123456"
    api_origin: str = "http://127.0.0.1:8128"
    web_origin: str = "http://127.0.0.1:5188"

    @model_validator(mode="after")
    def validate_smtp(self) -> "Settings":
        if self.smtp_security == "plain":
            if (
                self.smtp_host != "127.0.0.1"
                or self.smtp_username
                or self.smtp_password
            ):
                raise ValueError("Plain SMTP is for unauthenticated local Mailpit only")
        elif not self.smtp_username or not self.smtp_password:
            raise ValueError("Encrypted SMTP requires credentials")
        elif self.mail_from == "Navo <noreply@navo.test>":
            self.mail_from = f"Navo <{self.smtp_username}>"
        return self


settings = Settings()
engine = create_async_engine(
    settings.database_url,
    pool_pre_ping=True,
    hide_parameters=True,
    connect_args={"connect_timeout": 4},
)
sessions = async_sessionmaker(engine)


async def database() -> AsyncIterator[AsyncSession]:
    async with sessions() as db:
        yield db
