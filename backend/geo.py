"""Geospatial helpers shared by the API and the WebSocket broadcasts."""

import math
from typing import Optional

EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1, lon1, lat2, lon2) -> Optional[float]:
    """Great-circle distance in kilometres, or None if any coordinate is missing."""
    if None in (lat1, lon1, lat2, lon2):
        return None
    p1, p2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2) ** 2
        + math.cos(p1) * math.cos(p2) * math.sin(d_lambda / 2) ** 2
    )
    return round(2 * EARTH_RADIUS_KM * math.asin(math.sqrt(a)), 3)


def eta_minutes(distance_km: Optional[float], speed_mps: Optional[float]) -> Optional[int]:
    """
    Minutes to cover `distance_km` at the driver's current GPS speed.

    Returns None when there is no usable speed reading - the dashboards then
    show "ETA unavailable" rather than inventing a number.
    """
    if distance_km is None or speed_mps is None:
        return None
    speed_kmh = speed_mps * 3.6
    if speed_kmh < 3:  # stationary or GPS noise: an ETA would be meaningless
        return None
    return max(1, int(round((distance_km / speed_kmh) * 60)))
