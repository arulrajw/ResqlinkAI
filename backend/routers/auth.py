"""Role-based demo login. Every account lives in the centralized database."""

import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db
from seed import hash_password, verify_password

logger = logging.getLogger("resqlink.auth")

router = APIRouter(prefix="/api", tags=["Authentication"])


@router.post("/login", response_model=schemas.UserResponse)
def login(req: schemas.LoginRequest, db: Session = Depends(get_db)):
    email = (req.email or "").strip().lower()
    if not email:
        raise HTTPException(status_code=422, detail="Email is required.")

    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise HTTPException(
            status_code=404,
            detail=(
                "Account not found. Use citizen@resqlink.com, driver@resqlink.com "
                "or hospital@resqlink.com."
            ),
        )

    if req.password is not None and not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect password.")

    logger.info("login ok: %s (%s)", user.email, user.role)
    return user.to_dict()


@router.post("/signup", response_model=schemas.UserResponse, status_code=201)
def signup(req: schemas.SignupRequest, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    name = req.name.strip()
    phone = req.phone.strip()
    if not name or not email or not phone or len(req.password) < 8:
        raise HTTPException(status_code=422, detail="Name, email, phone and an 8-character password are required.")
    if db.query(models.User).filter(models.User.email == email).first() is not None:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user_id = f"usr_{uuid.uuid4().hex[:12]}"
    user = models.User(
        id=user_id,
        name=name,
        email=email,
        role=req.role,
        phone=phone,
        password_hash=hash_password(req.password),
    )
    db.add(user)
    db.flush()

    if req.role == models.ROLE_DRIVER:
        if not req.ambulance_number or not req.ambulance_type:
            raise HTTPException(status_code=422, detail="Ambulance number and ambulance type are required for drivers.")
        if db.query(models.Driver).filter(models.Driver.ambulance_number == req.ambulance_number.strip()).first():
            raise HTTPException(status_code=409, detail="That ambulance number is already registered.")
        db.add(models.Driver(
            driver_id=user_id,
            driver_name=name,
            ambulance_number=req.ambulance_number.strip(),
            ambulance_type=req.ambulance_type.strip(),
            phone=phone,
        ))
    elif req.role == models.ROLE_HOSPITAL:
        hospital_name = (req.hospital_name or name).strip()
        if not hospital_name or not req.address or req.total_beds is None or req.icu_beds is None:
            raise HTTPException(status_code=422, detail="Hospital name, address, total beds and ICU beds are required.")
        if req.total_beds < 0 or req.icu_beds < 0 or req.icu_beds > req.total_beds:
            raise HTTPException(status_code=422, detail="Bed counts must be valid and ICU beds cannot exceed total beds.")
        db.add(models.Hospital(
            id=f"hsp_{uuid.uuid4().hex[:12]}",
            user_id=user_id,
            name=hospital_name,
            address=req.address.strip(),
            phone=phone,
            total_beds=req.total_beds,
            available_beds=req.total_beds,
            icu_beds=req.icu_beds,
            available_icu_beds=req.icu_beds,
        ))

    db.commit()
    db.refresh(user)
    logger.info("signup ok: %s (%s)", user.email, user.role)
    return user.to_dict()


@router.get("/users/{user_id}", response_model=schemas.UserResponse)
def get_user(user_id: str, db: Session = Depends(get_db)):
    user = db.get(models.User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found.")
    return user.to_dict()
