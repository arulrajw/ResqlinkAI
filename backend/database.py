"""
Centralized database configuration for the ResQLink / DT_AMBUL network.

Every dashboard (citizen, driver, hospital), on every laptop, talks to THIS one
database through the FastAPI backend. Nothing important lives in localStorage.

SQLite is used by default (good enough for the prototype). Point DATABASE_URL at
PostgreSQL and everything else keeps working unchanged.
"""

import os
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent

# The DB file sits next to this module, so it is the same file no matter which
# working directory uvicorn was started from.
DEFAULT_SQLITE_URL = f"sqlite:///{(BASE_DIR / 'resqlink.db').as_posix()}"

SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_SQLITE_URL)

_IS_SQLITE = SQLALCHEMY_DATABASE_URL.startswith("sqlite")

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    # check_same_thread=False is required because FastAPI serves HTTP requests
    # and WebSocket events from different threads / tasks.
    connect_args={"check_same_thread": False} if _IS_SQLITE else {},
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency: one session per request, always closed."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create every table and migrate schema if needed. Safe to call on each startup."""
    import models  # noqa: F401  (imported for its side effect: model registration)

    Base.metadata.create_all(bind=engine)

    if _IS_SQLITE:
        with engine.connect() as conn:
            try:
                cols = conn.execute(text("PRAGMA table_info(bookings)")).fetchall()
                if cols:
                    col_names = [c[1] for c in cols]
                    citizen_col = next((c for c in cols if c[1] == "citizen_id"), None)
                    patient_col = next((c for c in cols if c[1] == "patient_name"), None)

                    # If citizen_id or patient_name have NOT NULL constraints, migrate table
                    need_recreate = (citizen_col and citizen_col[3] == 1) or (patient_col and patient_col[3] == 1)
                    if need_recreate:
                        conn.execute(text("PRAGMA foreign_keys=off;"))
                        conn.execute(text("ALTER TABLE bookings RENAME TO bookings_old;"))
                        Base.metadata.tables["bookings"].create(conn)
                        old_cols = [c[1] for c in conn.execute(text("PRAGMA table_info(bookings_old)")).fetchall()]
                        new_cols = [c[1] for c in conn.execute(text("PRAGMA table_info(bookings)")).fetchall()]
                        common = [c for c in new_cols if c in old_cols]
                        common_str = ", ".join(common)
                        conn.execute(text(f"INSERT INTO bookings ({common_str}) SELECT {common_str} FROM bookings_old;"))
                        conn.execute(text("DROP TABLE bookings_old;"))
                        conn.execute(text("PRAGMA foreign_keys=on;"))
                        conn.commit()
                    else:
                        # Ensure new columns exist
                        if "request_type" not in col_names:
                            conn.execute(text("ALTER TABLE bookings ADD COLUMN request_type VARCHAR DEFAULT 'authenticated'"))
                        if "anonymous_id" not in col_names:
                            conn.execute(text("ALTER TABLE bookings ADD COLUMN anonymous_id VARCHAR"))
                        if "tracking_token" not in col_names:
                            conn.execute(text("ALTER TABLE bookings ADD COLUMN tracking_token VARCHAR"))
                        if "number_of_patients" not in col_names:
                            conn.execute(text("ALTER TABLE bookings ADD COLUMN number_of_patients INTEGER DEFAULT 1"))
                        conn.commit()
            except Exception as e:
                print(f"Schema migration notice: {e}")
