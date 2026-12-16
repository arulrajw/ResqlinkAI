"""Hospital directory, capacity and the hospital dashboard's own summary feed."""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import models
import schemas
import services
from database import get_db
from ws_manager import make_event, manager

logger = logging.getLogger("resqlink.hospitals")

router = APIRouter(prefix="/api/hospitals", tags=["Hospitals"])


@router.get("")
def list_hospitals(db: Session = Depends(get_db)):
    return [h.to_dict() for h in db.query(models.Hospital).all()]


@router.get("/by-user/{user_id}")
def hospital_for_user(user_id: str, db: Session = Depends(get_db)):
    """Resolve the hospital record behind a logged-in hospital account."""
    hospital = db.query(models.Hospital).filter(models.Hospital.user_id == user_id).first()
    if hospital is None:
        hospital = db.query(models.Hospital).first()
    if hospital is None:
        raise HTTPException(status_code=404, detail="No hospital configured.")
    return hospital.to_dict()


@router.get("/{hospital_id}")
def get_hospital(hospital_id: str, db: Session = Depends(get_db)):
    hospital = db.get(models.Hospital, hospital_id)
    if hospital is None:
        raise HTTPException(status_code=404, detail="Hospital not found.")
    return hospital.to_dict()


@router.patch("/{hospital_id}")
async def update_hospital(
    hospital_id: str,
    body: schemas.HospitalUpdateRequest,
    db: Session = Depends(get_db),
):
    hospital = db.get(models.Hospital, hospital_id)
    if hospital is None:
        raise HTTPException(status_code=404, detail="Hospital not found.")

    if body.available_beds is not None:
        hospital.available_beds = max(0, min(body.available_beds, hospital.total_beds))
    if body.available_icu_beds is not None:
        hospital.available_icu_beds = max(0, min(body.available_icu_beds, hospital.icu_beds))
    if body.emergency_ready is not None:
        hospital.emergency_ready = body.emergency_ready

    db.commit()
    db.refresh(hospital)

    await manager.broadcast(make_event("hospital_updated", hospital.to_dict()))
    return hospital.to_dict()


@router.get("/{hospital_id}/summary")
def hospital_summary(hospital_id: str, db: Session = Depends(get_db)):
    """
    Everything the hospital overview needs, computed from real rows:
    live bookings, incoming ambulances, waiting requests and bed capacity.
    """
    hospital = db.get(models.Hospital, hospital_id)
    if hospital is None:
        raise HTTPException(status_code=404, detail="Hospital not found.")

    active = services.active_bookings_query(db).all()
    payloads = [services.booking_payload(db, b) for b in active]

    incoming = [p for p in payloads if p["status"] in ("ACCEPTED", "EN_ROUTE", "ARRIVED", "PATIENT_PICKED_UP")]
    at_hospital = [p for p in payloads if p["status"] == "AT_HOSPITAL"]
    waiting = [p for p in payloads if p["status"] == "REQUESTED"]

    completed_today = (
        db.query(models.Booking)
        .filter(
            models.Booking.status == "COMPLETED",
            models.Booking.completed_at.isnot(None),
        )
        .all()
    )
    today = models.utcnow().date()
    completed_today = [b for b in completed_today if b.completed_at.date() == today]

    return {
        "hospital": hospital.to_dict(),
        "active_bookings": payloads,
        "incoming_ambulances": incoming,
        "at_hospital": at_hospital,
        "waiting_requests": waiting,
        "counts": {
            "active": len(payloads),
            "incoming": len(incoming),
            "at_hospital": len(at_hospital),
            "waiting": len(waiting),
            "completed_today": len(completed_today),
        },
        "ambulances": [d.to_dict() for d in db.query(models.Driver).all()],
    }
