#!/usr/bin/env python3
"""
One-command launcher for the whole DT_AMBUL network.

    python start.py

Starts the FastAPI backend on 0.0.0.0:8000 and the Vite dev server on
0.0.0.0:5173, then prints the exact LAN URLs to open on the other laptops.
The IP address is detected from this machine - nothing is hard-coded.

Press Ctrl+C once to stop both processes.
"""

import os
import platform
import shutil
import signal
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND_DIR = ROOT / "backend"
BACKEND_PORT = int(os.getenv("PORT", "8000"))
FRONTEND_PORT = int(os.getenv("FRONTEND_PORT", "5173"))

processes: list[subprocess.Popen] = []


def lan_ip() -> str:
    """Best-effort LAN IP of this machine."""
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.connect(("8.8.8.8", 80))  # no packet is actually sent
        ip = sock.getsockname()[0]
        sock.close()
        return ip
    except Exception:
        try:
            return socket.gethostbyname(socket.gethostname())
        except Exception:
            return "127.0.0.1"


def port_in_use(port: int) -> bool:
    """Return whether a local TCP port is already occupied."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        return sock.connect_ex(("127.0.0.1", port)) == 0


def npm_command() -> str:
    """npm is npm.cmd on Windows."""
    for candidate in ("npm.cmd", "npm") if platform.system() == "Windows" else ("npm",):
        if shutil.which(candidate):
            return candidate
    print("ERROR: npm was not found on PATH. Install Node.js 18+ and try again.")
    sys.exit(1)


def check_dependencies() -> None:
    if not (ROOT / "node_modules").exists():
        print("node_modules is missing - running 'npm install' first...\n")
        subprocess.run([npm_command(), "install"], cwd=ROOT, check=True)
        print()

    try:
        import fastapi  # noqa: F401
        import sqlalchemy  # noqa: F401
        import uvicorn  # noqa: F401
    except ImportError:
        print("Installing the Python backend dependencies...\n")
        subprocess.run(
            [sys.executable, "-m", "pip", "install", "-r", str(BACKEND_DIR / "requirements.txt")],
            check=True,
        )
        print()


def banner(ip: str) -> None:
    line = "=" * 68
    print(f"\n{line}")
    print("  ResQLink AI - ambulance emergency network is running")
    print(line)
    print("\n  Frontend URLs:\n")
    print(f"      Local:   http://localhost:{FRONTEND_PORT}/")
    print(f"      Network: http://{ip}:{FRONTEND_PORT}/\n")
    print("  Then log in with the role for that laptop:\n")
    print(f"      Citizen   http://{ip}:{FRONTEND_PORT}/citizen/dashboard   citizen@resqlink.com")
    print(f"      Driver    http://{ip}:{FRONTEND_PORT}/driver/dashboard    driver@resqlink.com")
    print(f"      Hospital  http://{ip}:{FRONTEND_PORT}/hospital/dashboard  hospital@resqlink.com")
    print("\n      Password for all demo accounts: password123\n")
    print(f"  Backend API   http://{ip}:{BACKEND_PORT}/api")
    print(f"  API docs      http://{ip}:{BACKEND_PORT}/docs")
    print(f"  Health check  http://{ip}:{BACKEND_PORT}/api/health")
    print(f"\n  Database      {BACKEND_DIR / 'resqlink.db'}")
    print(f"\n{line}")
    print("  Press Ctrl+C to stop both servers.")
    print(f"{line}\n")


def shutdown(*_args) -> None:
    print("\nStopping servers...")
    for process in processes:
        if process.poll() is None:
            try:
                process.terminate()
            except Exception:
                pass
    for process in processes:
        try:
            process.wait(timeout=6)
        except Exception:
            try:
                process.kill()
            except Exception:
                pass
    print("Stopped.")
    sys.exit(0)


def main() -> None:
    check_dependencies()

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    env = os.environ.copy()
    env["PORT"] = str(BACKEND_PORT)
    env["RELOAD"] = "0"

    occupied_ports = [
        ("backend", BACKEND_PORT),
        ("frontend", FRONTEND_PORT),
    ]
    occupied_ports = [(name, port) for name, port in occupied_ports if port_in_use(port)]
    if occupied_ports:
        print("A ResQLink instance is already using the required port(s):", flush=True)
        for name, port in occupied_ports:
            print(f"  {name}: http://localhost:{port}", flush=True)
        print("Stop the existing npm run dev process before starting another one.", flush=True)
        sys.exit(1)

    print("Starting the backend on 0.0.0.0:%d ..." % BACKEND_PORT)
    processes.append(subprocess.Popen([sys.executable, "main.py"], cwd=BACKEND_DIR, env=env))

    # Give the backend a moment so the frontend's first request succeeds.
    time.sleep(2.5)

    print("Starting the frontend on 0.0.0.0:%d ..." % FRONTEND_PORT)
    processes.append(
        subprocess.Popen(
            [npm_command(), "run", "dev:frontend", "--", "--port", str(FRONTEND_PORT)],
            cwd=ROOT,
            env=env,
        )
    )

    time.sleep(3)
    failed_processes = [process for process in processes if process.poll() is not None]
    if failed_processes:
        print("\nA server process failed to start. Check the output above for the cause.")
        shutdown()
    banner(lan_ip())

    while True:
        for process in processes:
            if process.poll() is not None:
                print("\nA server process exited. Shutting the other one down.")
                shutdown()
        time.sleep(1)


if __name__ == "__main__":
    main()
