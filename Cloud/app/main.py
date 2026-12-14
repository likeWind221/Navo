from contextlib import asynccontextmanager

import httpx
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from limits import parse
from limits.storage import MemoryStorage
from limits.strategies import FixedWindowRateLimiter
from sqlalchemy.exc import SQLAlchemyError
from supertokens_python import (
    InputAppInfo,
    SupertokensConfig,
    get_all_cors_headers,
    init,
)
from supertokens_python.framework.fastapi import get_middleware
from supertokens_python.recipe import emailpassword, session

from .api import AUTH_PATHS, register_api
from .database import engine, settings
from .identity import request_user
from .mail import require_signup_code

init(
    app_info=InputAppInfo(
        app_name="Navo",
        api_domain=settings.api_origin,
        website_domain=settings.web_origin,
        api_base_path="/auth",
    ),
    framework="fastapi",
    mode="asgi",
    telemetry=False,
    supertokens_config=SupertokensConfig(
        connection_uri=settings.core_url, api_key=settings.core_key
    ),
    recipe_list=[
        emailpassword.init(
            override=emailpassword.EmailPasswordOverrideConfig(apis=require_signup_code)
        ),
        session.init(
            cookie_same_site="lax",
            anti_csrf="VIA_CUSTOM_HEADER",
            get_token_transfer_method=lambda *_: "cookie",
        ),
    ],
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        yield
    finally:
        await engine.dispose()


app = FastAPI(
    title="Navo Cloud", lifespan=lifespan, dependencies=[Depends(request_user)]
)
account_paths = register_api(app)
app.add_middleware(get_middleware())
limiter = FixedWindowRateLimiter(MemoryStorage())
budget = parse("20/minute")
mail_budget = parse("10/minute")


@app.middleware("http")
async def boundary(request: Request, call_next):
    path = request.url.path
    if path.startswith(("/auth", "/navo/v1/account/")):
        if request.method != "POST" or path not in account_paths | AUTH_PATHS:
            return JSONResponse({"detail": "not_found"}, 404)
        if request.headers.get(
            "origin", settings.web_origin
        ) != settings.web_origin or not request.headers.get("rid"):
            return JSONResponse({"detail": "invalid_origin_or_header"}, 403)
        if path.startswith("/navo/v1/account/") and not limiter.hit(
            mail_budget if path.endswith("/code") else budget,
            path,
            request.client.host if request.client else "unknown",
        ):
            return JSONResponse({"detail": "rate_limited"}, 429)
        if path in {"/auth/signup", "/auth/signin"} and not limiter.hit(
            budget, request.client.host if request.client else "unknown"
        ):
            return JSONResponse({"detail": "rate_limited"}, 429)
    try:
        return await call_next(request)
    except (SQLAlchemyError, httpx.HTTPError):
        return JSONResponse({"detail": "cloud_unavailable"}, 503)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.web_origin],
    allow_credentials=True,
    expose_headers=["front-token", "anti-csrf", "st-auth-mode"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", *get_all_cors_headers()],
)
