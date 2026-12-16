<<<<<<< HEAD
# DT_AMBUL — ResQLink AI

A real-time ambulance emergency network. **One backend, one database, one frontend URL**, three
role-based dashboards that stay in sync across laptops on the same Wi-Fi.

```
                        CENTRAL BACKEND (FastAPI)
                                  │
                   ┌──────────────┼──────────────┐
                   ▼              ▼              ▼
               CITIZEN         DRIVER        HOSPITAL
                   └──────────────┼──────────────┘
                          REAL-TIME WEBSOCKET
                                  │
                      CENTRAL DATABASE (SQLite)
```

---

## 1. Quick start

```bash
npm install
python start.py
```

`start.py` installs the Python dependencies if needed, starts both servers on `0.0.0.0`, detects this
machine's LAN IP and prints the URLs to open. Nothing is hard-coded.

Prefer two terminals? Use:

```bash
npm run dev            # backend + frontend together
# or separately:
npm run dev:backend    # python backend/main.py   → 0.0.0.0:8000
npm run dev:frontend   # vite --host              → 0.0.0.0:5173
```

### URLs

Replace `192.168.1.10` with the IP `start.py` prints.

| What | URL |
|---|---|
| Frontend (all three dashboards) | `http://192.168.1.10:5173` |
| Backend API | `http://192.168.1.10:8000/api` |
| Interactive API docs | `http://192.168.1.10:8000/docs` |
| Health check | `http://192.168.1.10:8000/api/health` |

### Demo accounts — password `password123`

| Role | Email | Dashboard |
|---|---|---|
| Citizen | `citizen@resqlink.com` | `/citizen/dashboard` |
| Driver | `driver@resqlink.com` | `/driver/dashboard` |
| Driver 2 | `driver2@resqlink.com` | `/driver/dashboard` |
| Hospital | `hospital@resqlink.com` | `/hospital/dashboard` |

---

## 2. Multi-laptop test

All laptops join the **same Wi-Fi** and open the **same URL**: `http://<SERVER-LAN-IP>:5173`.
Only the login differs.

| | Laptop 1 | Laptop 2 | Laptop 3 |
|---|---|---|---|
| Login | citizen@resqlink.com | driver@resqlink.com | hospital@resqlink.com |

1. **Laptop 2 (Driver)** — press **GO ONLINE** and allow location access when the browser asks.
2. **Laptop 1 (Citizen)** — *Request Ambulance* → fill the patient details → confirm the location →
   **CONFIRM AMBULANCE BOOKING**.
3. The request appears on **Laptop 2** within a second as **NEW AMBULANCE REQUEST**, and on
   **Laptop 3** in the active-cases table. *No refresh.*
4. **Laptop 2** — **ACCEPT REQUEST**. Laptop 1 immediately shows *Ambulance Assigned* with the
   ambulance number and driver name; Laptop 3 shows **AMBULANCE INCOMING**.
5. As Laptop 2 moves, its ambulance marker moves on Laptop 1 and Laptop 3, with live distance and ETA.
6. **Laptop 2** — walk the trip through *Start Trip → Arrived at Pickup → Patient Picked Up →
   Arrived at Hospital → Complete Trip*. Every step updates the other two laptops instantly.
7. **Laptop 3** — set *Bay Ready / Receiving Patient / Patient Arrived*; the citizen and driver see it.

> **Testing on one machine?** Open three browsers (or normal + two private windows) at
> `http://localhost:5173`. Each window keeps its own session.

### GPS note

Browsers only expose `geolocation` on `https://` **or** on `localhost`. Over plain
`http://<LAN-IP>:5173`, Chrome blocks it by default. Two options on the driver laptop:

- **Chrome/Edge:** open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add
  `http://192.168.1.10:5173`, set it to **Enabled**, and restart the browser.
- **Firefox:** works over plain HTTP on the LAN without changes.

The rest of the system (booking, accepting, status changes) works regardless.

---

## 3. Windows Firewall

If another laptop cannot open the URL, Windows is blocking the ports. In **PowerShell as
Administrator**, on the machine running the servers:

```powershell
New-NetFirewallRule -DisplayName "ResQLink Frontend 5173" -Direction Inbound -LocalPort 5173 -Protocol TCP -Action Allow
New-NetFirewallRule -DisplayName "ResQLink Backend 8000"  -Direction Inbound -LocalPort 8000 -Protocol TCP -Action Allow
```

Then check:

- Both machines are on the **same** network (not one on Wi-Fi and one on a phone hotspot).
- The network profile is **Private**, not Public:
  `Settings → Network & Internet → Wi-Fi → your network → Private`.
- Client isolation / "AP isolation" is off on the router — common on guest and hotel Wi-Fi.
- From the other laptop: `ping 192.168.1.10`, then open `http://192.168.1.10:8000/api/health`.
  If the health check responds but the app does not, the frontend port is the one being blocked.

To remove the rules later:

```powershell
Remove-NetFirewallRule -DisplayName "ResQLink Frontend 5173"
Remove-NetFirewallRule -DisplayName "ResQLink Backend 8000"
```

---

## 4. How the network works

### Storage

All emergency data lives in **SQLite** at `backend/resqlink.db` — bookings, drivers, hospitals, GPS
pings and a full audit trail. Records survive a backend restart. `localStorage` is used only for the
signed-in session, notification preferences and the optional "saved patients" shortcut list.

### Real-time

Each dashboard opens one WebSocket: `ws://<host>:8000/ws/{role}/{user_id}`. The backend keeps
role-scoped rooms and pushes each event only to the dashboards that need it.

| Event | Goes to |
|---|---|
| `booking_created` | all drivers, all hospitals |
| `booking_accepted` / `ambulance_assigned` | citizen, driver, hospitals |
| `booking_taken` | the other drivers, to clear the request |
| `ambulance_location_updated` | citizen, driver, hospital of that booking |
| `booking_status_updated`, `ambulance_arrived`, `patient_picked_up`, `patient_arrived_hospital` | citizen, driver, hospitals |
| `hospital_state_updated` | citizen, driver, hospitals |
| `booking_completed` / `booking_cancelled` | everyone involved |
| `driver_status_updated`, `hospital_updated` | broadcast |

The client reconnects with exponential backoff, shows 🟢 / 🟡 / 🔴, sends a heartbeat every 25 s, and
re-syncs over REST whenever the socket reconnects or the tab becomes visible. If the socket is down,
it falls back to polling every 15 s, so the UI is never stuck on stale data.

### Booking lifecycle

```
REQUESTED → ACCEPTED → EN_ROUTE → ARRIVED → PATIENT_PICKED_UP → AT_HOSPITAL → COMPLETED
                                                                            ↘ CANCELLED
```

Hospital-side preparation runs alongside: `PENDING → READY → RECEIVING_PATIENT → PATIENT_ARRIVED → COMPLETED`.

Booking IDs are sequential and human-readable: `AMB-2026-0001`.

### Distance and ETA

Distance uses the Haversine formula, computed on the backend from the driver's last GPS fix.
ETA uses the **real** GPS speed. When the device reports no usable speed, the UI prints
**"ETA unavailable"** rather than inventing a number.

---

## 5. API

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Status, connected dashboards, row counts |
| `GET` | `/api/network` | This machine's LAN IP and URLs |
| `POST` | `/api/login` | Role-based login |
| `GET` | `/api/users/{id}` | One account |
| `POST` | `/api/bookings` | Create a booking |
| `GET` | `/api/bookings/active` | Live bookings, scoped by `role` + `user_id` |
| `GET` | `/api/bookings/history` | Closed bookings |
| `GET` | `/api/bookings/{id}` | One booking with driver, hospital, distance, ETA |
| `GET` | `/api/bookings/{id}/events` | Audit trail |
| `POST` | `/api/bookings/{id}/accept` | Driver accepts |
| `POST` | `/api/bookings/{id}/reject` | Driver declines |
| `POST` | `/api/bookings/{id}/status` | Advance the trip |
| `POST` | `/api/bookings/{id}/hospital-state` | Hospital preparation state |
| `POST` | `/api/bookings/{id}/cancel` | Cancel |
| `GET` | `/api/drivers` | Fleet, optionally filtered by status |
| `GET` | `/api/drivers/{id}` · `/stats` | One driver · real trip counters |
| `POST` | `/api/drivers/status` | AVAILABLE / BUSY / OFFLINE |
| `POST` | `/api/drivers/location` | Live GPS ingest + broadcast |
| `GET` | `/api/hospitals` · `/{id}` · `/by-user/{id}` | Hospital directory |
| `PATCH` | `/api/hospitals/{id}` | Bed capacity |
| `GET` | `/api/hospitals/{id}/summary` | Everything the hospital overview needs |

Full interactive docs at `http://<LAN-IP>:8000/docs`.

---

## 6. Project layout

```
backend/
  main.py            FastAPI app, WebSocket endpoints, health, 0.0.0.0 binding
  database.py        SQLite engine + session
  models.py          User, Driver, Hospital, Booking, BookingEvent, LocationPing
  schemas.py         Pydantic request/response models
  services.py        Payload building, audit trail, event fan-out
  ws_manager.py      Role-scoped WebSocket rooms
  geo.py             Haversine + honest ETA
  seed.py            Idempotent demo data
  routers/           auth, bookings, drivers, hospitals
  resqlink.db        Created on first run

src/
  services/config.ts      LAN-aware API + WS URLs (ws→wss on https)
  services/apiService.ts  Typed REST client
  services/wsService.ts   Reconnecting WebSocket
  hooks/useRealtime.ts    Events → store; the heart of the sync
  hooks/useDriverGPS.ts   watchPosition + throttled upload
  store/useStore.ts       Client-side cache of backend state
  components/LiveMap.tsx  Leaflet map: citizen 📍 ambulance 🚑 hospital 🏥
  components/shells/      Per-role topbar + sidebar (original design)
  pages/citizen|driver|hospital|shared/
  styles/                 The original dashboard CSS, extracted
```

---

## 7. Troubleshooting

| Symptom | Fix |
|---|---|
| `Backend connection unavailable` | The backend is not running, or the firewall blocks port 8000. Open `/api/health`. |
| 🟡 Reconnecting that never clears | Backend restarted — it reconnects on its own. If not, check port 8000 from that laptop. |
| Driver's GPS never activates | See the **GPS note** above; the origin must be `localhost` or allow-listed. |
| Ambulance marker never appears | The driver must be online *and* have granted location permission. |
| `ETA unavailable` | The device is reporting no speed (stationary, or a laptop with no GPS chip). Expected, not a bug. |
| Request does not reach a driver | That driver is OFFLINE. Press **GO ONLINE**. |
| Want a clean slate | Stop the servers and delete `backend/resqlink.db`; the demo accounts are re-seeded on the next start. |
=======
# ResqlinkAI
>>>>>>> 9254f94ffe70b7cfc46eb37dbc3148c268204586
