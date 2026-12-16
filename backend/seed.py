"""
Seed the centralized database with the demo accounts.

Runs on every startup and is idempotent: existing rows are left alone, so a
restart never wipes real bookings.

    citizen@resqlink.com   / password123
    driver@resqlink.com    / password123
    driver2@resqlink.com   / password123
    hospital@resqlink.com  / password123
"""

import hashlib
import logging

from sqlalchemy.orm import Session

import models
from database import SessionLocal

logger = logging.getLogger("resqlink.seed")

DEMO_PASSWORD = "password123"

# Pollachi / Coimbatore region, matching the map defaults already in the UI.
DEMO_HOSPITALS = [
    {
        "id": "hsp_1",
        "name": "LifeLink Hospital",
        "address": "Mahalingapuram Road, Pollachi, Tamil Nadu",
        "phone": "+91 422 220 1108",
        "latitude": 10.6589,
        "longitude": 77.0085,
        "total_beds": 180,
        "available_beds": 45,
        "icu_beds": 24,
        "available_icu_beds": 7,
    },
]

DEMO_USERS = [
    {
        "id": "usr_c1",
        "name": "Citizen User",
        "email": "citizen@resqlink.com",
        "role": models.ROLE_CITIZEN,
        "phone": "+91 98400 11111",
    },
    {
        "id": "usr_d1",
        "name": "Raj Kumar",
        "email": "driver@resqlink.com",
        "role": models.ROLE_DRIVER,
        "phone": "+91 98400 22222",
    },
    {
        "id": "usr_d2",
        "name": "Suresh Babu",
        "email": "driver2@resqlink.com",
        "role": models.ROLE_DRIVER,
        "phone": "+91 98400 33333",
    },
    {
        "id": "usr_h1",
        "name": "LifeLink Hospital",
        "email": "hospital@resqlink.com",
        "role": models.ROLE_HOSPITAL,
        "phone": "+91 422 220 1108",
    },
]

DEMO_DRIVERS = [
    {
        "driver_id": "usr_d1",
        "driver_name": "Raj Kumar",
        "ambulance_number": "TN 38 AB 1234",
        "ambulance_type": "Advanced Life Support",
        "phone": "+91 98400 22222",
        "rating": 4.8,
        "home_hospital_id": "hsp_1",
    },
    {
        "driver_id": "usr_d2",
        "driver_name": "Suresh Babu",
        "ambulance_number": "TN 38 CD 5678",
        "ambulance_type": "Basic Life Support",
        "phone": "+91 98400 33333",
        "rating": 4.6,
        "home_hospital_id": "hsp_1",
    },
]


def hash_password(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def verify_password(raw: str, hashed: str) -> bool:
    if not hashed:
        return True  # accounts created without a password accept any password
    return hash_password(raw) == hashed


def seed_database() -> None:
    db: Session = SessionLocal()
    try:
        created = 0

        for row in DEMO_HOSPITALS:
            if db.get(models.Hospital, row["id"]) is None:
                db.add(models.Hospital(**row))
                created += 1

        for row in DEMO_USERS:
            if db.get(models.User, row["id"]) is None:
                db.add(models.User(password_hash=hash_password(DEMO_PASSWORD), **row))
                created += 1

        db.flush()

        for row in DEMO_DRIVERS:
            if db.get(models.Driver, row["driver_id"]) is None:
                db.add(models.Driver(status=models.DRIVER_OFFLINE, **row))
                created += 1

        # Link the hospital account to its hospital record.
        hospital = db.get(models.Hospital, "hsp_1")
        if hospital is not None and not hospital.user_id:
            hospital.user_id = "usr_h1"

        db.commit()
        if created:
            logger.info("Seeded %d demo rows into the database.", created)
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
