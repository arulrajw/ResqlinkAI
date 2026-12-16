"""
ResQLink / DT_AMBUL - centralized ambulance emergency network backend.

One FastAPI process serves all three dashboards (citizen, driver, hospital) on
every laptop in the LAN:

    HTTP  ->  http://<LAN-IP>:8000/api/...
    WS    ->  ws://<LAN-IP>:8000/ws/{role}/{user_id}
    Docs  ->  http://<LAN-IP>:8000/docs

Run it with:
    python backend/main.py
    # or
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload   (from inside backend/)
"""

import logging
import os
import socket

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import models
from database import SessionLocal, init_db
from routers import auth as auth_router
from routers import bookings as bookings_router
from routers import drivers as drivers_router
from routers import hospitals as hospitals_router
from seed import seed_database
from ws_manager import make_event, manager

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-7s %(name)s  %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("resqlink")

VALID_ROLES = ("citizen", "driver", "hospital", "tracking")

app = FastAPI(
    title="ResQLink AI - Ambulance Emergency Network",
    version="2.0.0",
    description="Centralized backend connecting citizen, driver and hospital dashboards in real time.",
)

# Wide-open CORS: dashboards are opened from arbitrary LAN IPs during testing.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(bookings_router.router)
app.include_router(drivers_router.router)
app.include_router(hospitals_router.router)


# --------------------------------------------------------------------------
# Startup
# --------------------------------------------------------------------------

def local_ip() -> str:
    """Best-effort LAN IP of this machine (never hard-coded)."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0.2)
        s.connect(("8.8.8.8", 80))  # no packet is actually sent
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        try:
            return socket.gethostbyname(socket.gethostname())
        except Exception:
            return "127.0.0.1"


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    seed_database()
    ip = local_ip()
    port = int(os.getenv("PORT", "8000"))
    logger.info("=" * 66)
    logger.info("  ResQLink backend is live")
    logger.info("  API      http://%s:%s/api", ip, port)
    logger.info("  Docs     http://%s:%s/docs", ip, port)
    logger.info("  WebSocket ws://%s:%s/ws/{role}/{user_id}", ip, port)
    logger.info("=" * 66)


# --------------------------------------------------------------------------
# Health / meta
# --------------------------------------------------------------------------

@app.get("/api/health", tags=["Meta"])
def health():
    db = SessionLocal()
    try:
        counts = {
            "users": db.query(models.User).count(),
            "drivers": db.query(models.Driver).count(),
            "hospitals": db.query(models.Hospital).count(),
            "bookings": db.query(models.Booking).count(),
        }
    finally:
        db.close()

    return {
        "status": "ok",
        "service": "resqlink-backend",
        "version": app.version,
        "lan_ip": local_ip(),
        "websocket_clients": manager.count(),
        "online": {role: manager.online_users(role) for role in VALID_ROLES},
        "database": counts,
    }


@app.get("/api/network", tags=["Meta"])
def network_info():
    """Lets the frontend display the exact LAN URLs to open on other laptops."""
    ip = local_ip()
    port = int(os.getenv("PORT", "8000"))
    return {
        "lan_ip": ip,
        "backend_url": f"http://{ip}:{port}",
        "api_url": f"http://{ip}:{port}/api",
        "ws_url": f"ws://{ip}:{port}/ws",
        "docs_url": f"http://{ip}:{port}/docs",
    }


# --------------------------------------------------------------------------
# WebSocket endpoints
# --------------------------------------------------------------------------

async def _serve_socket(websocket: WebSocket, role: str, user_id: str) -> None:
    await manager.connect(websocket, role, user_id)
    try:
        await websocket.send_json(
            make_event(
                "connected",
                {
                    "role": role,
                    "user_id": user_id,
                    "clients": manager.count(),
                    "message": "Connected to the ResQLink emergency network.",
                },
            )
        )
        while True:
            data = await websocket.receive_text()
            # Keep-alive from the client; answer so the round trip is verifiable.
            if data in ("ping", '"ping"', "{\"type\":\"ping\"}"):
                await websocket.send_json(make_event("pong", {"user_id": user_id}))
    except WebSocketDisconnect:
        await manager.disconnect(websocket)
    except Exception as exc:
        logger.warning("WS error (%s:%s): %s", role, user_id, exc)
        await manager.disconnect(websocket)


@app.websocket("/ws/tracking/{tracking_token}")
async def websocket_tracking_endpoint(websocket: WebSocket, tracking_token: str):
    """Anonymous tracking endpoint: pushes live status and driver location for one booking."""
    await _serve_socket(websocket, "tracking", tracking_token)


@app.websocket("/ws/{role}/{user_id}")
async def websocket_role_endpoint(websocket: WebSocket, role: str, user_id: str):
    """Primary endpoint: /ws/citizen/usr_c1, /ws/driver/usr_d1, /ws/hospital/usr_h1."""
    if role not in VALID_ROLES:
        await websocket.close(code=4004, reason=f"Unknown role '{role}'")
        return
    await _serve_socket(websocket, role, user_id)


@app.websocket("/ws/{user_id}")
async def websocket_legacy_endpoint(websocket: WebSocket, user_id: str):
    """
    Backwards-compatible endpoint for the original /ws/{user_id} clients.
    The role is looked up from the database.
    """
    db = SessionLocal()
    try:
        user = db.get(models.User, user_id)
        role = user.role if user else "citizen"
    finally:
        db.close()
    await _serve_socket(websocket, role, user_id)


# --------------------------------------------------------------------------
# Error handling
# --------------------------------------------------------------------------

@app.exception_handler(Exception)
async def unhandled_exception_handler(request, exc):
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Check the backend console for details."},
    )


if __name__ == "__main__":
    import pathlib

    import uvicorn

    # Allow `python backend/main.py` from the project root: uvicorn's reloader
    # re-imports "main:app" relative to the working directory.
    os.chdir(pathlib.Path(__file__).resolve().parent)

    # host="0.0.0.0" is what makes the backend reachable from other laptops.
    uvicorn.run(
        "main:app",
        host=os.getenv("HOST", "0.0.0.0"),
        port=int(os.getenv("PORT", "8000")),
        reload=os.getenv("RELOAD", "1") == "1",
        log_level="info",
    )
