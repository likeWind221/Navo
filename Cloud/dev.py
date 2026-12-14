import subprocess
import sys
import time

import httpx


def main():
    subprocess.run(["docker", "compose", "up", "-d", "--wait"], check=True)
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], check=True)
    with httpx.Client(trust_env=False, timeout=2) as client:
        for _ in range(30):
            try:
                if client.get("http://127.0.0.1:53568/hello").is_success:
                    break
            except httpx.HTTPError:
                pass
            time.sleep(2)
        else:
            raise SystemExit("Core unavailable. Check docker compose logs core")
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=8128,
        reload=True,
        reload_dirs=["app"],
        proxy_headers=False,
        access_log=False,
    )


if __name__ == "__main__":
    main()
