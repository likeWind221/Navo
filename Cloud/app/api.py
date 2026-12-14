"""Cloud REST registration and access policy. Unlisted business routes require a browser session."""

from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, FastAPI
from fastapi.routing import APIRoute
from sqlalchemy import text

from .database import engine, settings

PUBLIC_ROUTES = frozenset(
    {
        ("GET", "/health"),
        ("POST", "/navo/v1/account/code"),
        ("POST", "/navo/v1/account/reset"),
    }
)


HOST_ROUTES = {
    ("POST", "/navo/v1/host/session"): "identity:read",
    ("POST", "/navo/v1/host/rotate"): "identity:read",
    ("POST", "/navo/v1/host/revoke"): "identity:read",
}


EXCHANGE = ("POST", "/navo/v1/host/exchange")
AUTH_PATHS = frozenset(
    {"/auth/signup", "/auth/signin", "/auth/signout", "/auth/session/refresh"}
)


def register_api(app: FastAPI) -> frozenset[str]:
    from .credentials import router as credentials
    from .identity import Profile, require_profile
    from .link import router as links
    from .mail import router as mail
    from .profile import router as profile

    system = APIRouter()

    # Check the business schema and authentication service.
    @system.get("/health")
    async def health():
        async with engine.connect() as connection:
            await connection.execute(text("SELECT id FROM accounts LIMIT 0"))
        async with httpx.AsyncClient(timeout=3, trust_env=False) as client:
            response = await client.get(settings.core_url + "/hello")
            response.raise_for_status()
        return {"status": "ok"}

    # Return the verified Navo account for this session.
    @system.get("/navo/v1/me")
    async def me(user: Annotated[Profile, Depends(require_profile)]) -> Profile:
        return user

    account_paths: set[str] = set()
    seen: set[tuple[str, str]] = set()
    for domain in (system, mail, profile, links, credentials):
        for route in domain.routes:
            if not isinstance(route, APIRoute):
                raise TypeError("Expected REST route")
            for method in route.methods or ():
                key = method, route.path
                if key in seen:
                    raise RuntimeError(f"Duplicate Cloud route {key}")
                seen.add(key)
                if method == "POST" and route.path.startswith("/navo/v1/account/"):
                    account_paths.add(route.path)
        app.include_router(domain)
    protected = set(HOST_ROUTES) | {EXCHANGE}
    if (
        not (PUBLIC_ROUTES | protected) <= seen
        or PUBLIC_ROUTES.intersection(protected)
        or EXCHANGE in HOST_ROUTES
        or any(path.startswith("/navo/v1/account/") for _, path in HOST_ROUTES)
    ):
        raise RuntimeError("Invalid Cloud access policy")
    return frozenset(account_paths)
