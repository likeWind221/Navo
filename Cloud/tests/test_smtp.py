import smtplib
import ssl
from unittest.mock import patch

import pytest
from pydantic import SecretStr, ValidationError

from app import mail
from app.database import Settings


@pytest.fixture(autouse=True)
def isolate(monkeypatch):
    monkeypatch.setitem(Settings.model_config, "env_file", None)
    for name in (
        "SMTP_HOST",
        "SMTP_PORT",
        "SMTP_SECURITY",
        "SMTP_USERNAME",
        "SMTP_PASSWORD",
        "MAIL_FROM",
    ):
        monkeypatch.delenv(name, raising=False)


@pytest.mark.parametrize("security", ["ssl", "starttls", "plain"])
def test_delivery(monkeypatch, security):
    config = (
        Settings()
        if security == "plain"
        else Settings(
            smtp_security=security,
            smtp_host="smtp.example.org",
            smtp_username="sender@example.org",
            smtp_password=SecretStr("dummy-password"),
        )
    )
    monkeypatch.setattr(mail, "settings", config)
    with patch("smtplib.SMTP_SSL") as encrypted, patch("smtplib.SMTP") as basic:
        factory = encrypted if security == "ssl" else basic
        client = factory.return_value.__enter__.return_value
        mail.deliver("user@example.org", "register", "123456")
        message = client.send_message.call_args.args[0]
        assert "123456" in message.get_content()
        if security == "plain":
            client.login.assert_not_called()
            return
        assert str(message["From"]) == "Navo <sender@example.org>"
        assert "dummy-password" not in repr(config)
        client.login.assert_called_once_with("sender@example.org", "dummy-password")
        handshake = client.starttls if security == "starttls" else encrypted
        context = handshake.call_args.kwargs["context"]
        assert context.check_hostname and context.verify_mode == ssl.CERT_REQUIRED
        if security == "starttls":
            assert client.method_calls[0][0] == "starttls"
        with pytest.raises(smtplib.SMTPException):
            mail.deliver("user@example.test", "register", "123456")
        factory.assert_called_once()


def test_reject_insecure_or_incomplete_config():
    with pytest.raises(ValidationError):
        Settings(smtp_password=SecretStr("dummy-password"))
    with pytest.raises(ValidationError):
        Settings(smtp_host="smtp.example.org")
    with pytest.raises(ValidationError):
        Settings(smtp_security="ssl")
