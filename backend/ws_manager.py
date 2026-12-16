"""
Role-aware WebSocket hub.

Every dashboard connects to  /ws/{role}/{user_id}  and is registered in a room
named "{role}:{user_id}" plus the broad room "{role}". The backend can then push
an event to exactly the dashboards that care about it:

    await manager.send_to_user("citizen", citizen_id, event)
    await manager.send_to_role("hospital", event)
    await manager.broadcast(event)

Multiple browser tabs / laptops signed in as the same user are all kept, so a
driver with the phone and the laptop open receives the event on both.
"""

import asyncio
import datetime as dt
import logging
from typing import Dict, List, Optional, Set

from fastapi import WebSocket

logger = logging.getLogger("resqlink.ws")


def _now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat()


def make_event(event_type: str, payload: dict) -> dict:
    """Uniform envelope for every event the backend pushes."""
    return {"type": event_type, "payload": payload, "timestamp": _now()}


class ConnectionManager:
    def __init__(self) -> None:
        # "citizen:usr_c1" -> {WebSocket, ...}
        self._rooms: Dict[str, Set[WebSocket]] = {}
        self._meta: Dict[WebSocket, tuple] = {}
        self._lock: Optional[asyncio.Lock] = None

    @property
    def lock(self) -> asyncio.Lock:
        if self._lock is None:
            self._lock = asyncio.Lock()
        return self._lock

    # -- registration ------------------------------------------------------

    async def connect(self, websocket: WebSocket, role: str, user_id: str) -> None:
        await websocket.accept()
        async with self.lock:
            self._rooms.setdefault(f"{role}:{user_id}", set()).add(websocket)
            self._rooms.setdefault(role, set()).add(websocket)
            self._rooms.setdefault("all", set()).add(websocket)
            self._meta[websocket] = (role, user_id)
        logger.info("WS connect  role=%s id=%s (total=%d)", role, user_id, self.count())

    async def disconnect(self, websocket: WebSocket) -> None:
        async with self.lock:
            meta = self._meta.pop(websocket, None)
            for room in list(self._rooms.values()):
                room.discard(websocket)
            self._rooms = {k: v for k, v in self._rooms.items() if v}
        if meta:
            logger.info("WS disconnect role=%s id=%s (total=%d)", meta[0], meta[1], self.count())

    def count(self) -> int:
        return len(self._meta)

    def online_users(self, role: str) -> List[str]:
        prefix = f"{role}:"
        return [key[len(prefix):] for key in self._rooms if key.startswith(prefix)]

    def is_online(self, role: str, user_id: str) -> bool:
        return bool(self._rooms.get(f"{role}:{user_id}"))

    # -- sending -----------------------------------------------------------

    async def _send_to_room(self, room: str, event: dict) -> None:
        targets = list(self._rooms.get(room, ()))
        if not targets:
            return
        dead = []
        for ws in targets:
            try:
                await ws.send_json(event)
            except Exception as exc:  # connection went away mid-send
                logger.warning("WS send failed on room %s: %s", room, exc)
                dead.append(ws)
        for ws in dead:
            await self.disconnect(ws)

    async def send_to_user(self, role: str, user_id: str, event: dict) -> None:
        if not user_id:
            return
        await self._send_to_room(f"{role}:{user_id}", event)

    async def send_to_role(self, role: str, event: dict) -> None:
        await self._send_to_room(role, event)

    async def broadcast(self, event: dict) -> None:
        await self._send_to_room("all", event)

    async def send_to_booking_parties(
        self,
        event: dict,
        citizen_id: str = None,
        driver_id: str = None,
        hospital_id: str = None,
        tracking_token: str = None,
        include_all_hospitals: bool = True,
    ) -> None:
        """
        Fan an event out to everyone involved in one booking: the citizen who
        booked it, the driver carrying it, the hospital receiving it, and any
        anonymous citizen tracking via tracking_token.
        """
        if citizen_id:
            await self.send_to_user("citizen", citizen_id, event)
        if tracking_token:
            await self._send_to_room(f"tracking:{tracking_token}", event)
        if driver_id:
            await self.send_to_user("driver", driver_id, event)
        if include_all_hospitals:
            # Hospitals run a shared control-room view, so every hospital
            # dashboard sees network-wide activity. The "hospital" room already
            # contains the assigned hospital, so it is not sent to twice.
            await self.send_to_role("hospital", event)
        elif hospital_id:
            await self.send_to_user("hospital", hospital_id, event)


manager = ConnectionManager()
