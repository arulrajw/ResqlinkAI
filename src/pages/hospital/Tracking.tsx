/**
 * Hospital ambulance tracking.
 *
 * Shows the patient pickup, the ambulance's live position and this hospital on
 * one map, with the route drawn between them, so staff can watch the ambulance
 * approach.
 */

import { useEffect, useState } from 'react';
import { Ambulance } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import LiveMap from '../../components/LiveMap';
import StatusPill from '../../components/StatusPill';
import apiService from '../../services/apiService';
import { selectLiveBookings, useStore } from '../../store/useStore';
import type { Hospital } from '../../types/emergency';
import { formatDistance, formatEta, formatSpeed, relativeTime } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

export default function HospitalTracking() {
  const user = useStore((s) => s.user);
  const bookings = useStore(selectLiveBookings);
  const ambulanceLocations = useStore((s) => s.ambulanceLocations);

  const [hospital, setHospital] = useState<Hospital | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    if (!user) return;
    apiService.getHospitalForUser(user.id).then(setHospital).catch(() => undefined);
  }, [user]);

  const tracked = bookings.filter((b) => b.driver_id);
  const selected = tracked.find((b) => b.booking_id === selectedId) ?? tracked[0] ?? null;
  const selectedDriverId = selected?.driver_id ?? null;
  const fix = selectedDriverId ? ambulanceLocations[selectedDriverId] : undefined;

  const otherUnits = Object.entries(ambulanceLocations)
    .filter(([driverId]) => driverId !== selectedDriverId)
    .map(([driverId, position]) => ({
      id: driverId,
      latitude: position.latitude,
      longitude: position.longitude,
      label: `Ambulance ${driverId}`,
    }));

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('hosp.trk.title')}</h1>
      <p className="rq-page-sub">{t('hosp.trk.sub')}</p>

      {tracked.length > 1 && (
        <div className="rq-chips" style={{ marginBottom: 18 }}>
          {tracked.map((booking) => (
            <button
              key={booking.booking_id}
              className={`rq-chip ${selected?.booking_id === booking.booking_id ? 'selected' : ''}`}
              onClick={() => setSelectedId(booking.booking_id)}
            >
              {booking.ambulance_number ?? booking.booking_id} · {booking.patient_name}
            </button>
          ))}
        </div>
      )}

      <div className="rq-card">
        {selected ? (
          <>
            <div className="rq-card-head">
              <div>
                <h2 className="rq-card-title">
                  {selected.ambulance_number ?? t('hosp.trk.ambPrefix')} → {hospital?.name ?? t('hosp.trk.hospFallback')}
                </h2>
                <p className="rq-card-sub">
                  {t('hosp.trk.carry')} {selected.patient_name} · {selected.emergency_type ?? t('hosp.trk.emgFallback')}
                </p>
              </div>
              <StatusPill status={selected.status} />
            </div>

            <div className="rq-metrics" style={{ marginTop: 0 }}>
              <div className="rq-metric">
                <div className="rq-metric-label">{t('hosp.trk.toPick')}</div>
                <div className="rq-metric-value">{formatDistance(selected.distance_km)}</div>
              </div>
              <div className="rq-metric">
                <div className="rq-metric-label">{t('hosp.trk.toHosp')}</div>
                <div className="rq-metric-value">{formatDistance(selected.hospital_distance_km)}</div>
              </div>
              <div className="rq-metric">
                <div className="rq-metric-label">{t('hosp.trk.eta')}</div>
                <div className="rq-metric-value" style={{ fontSize: selected.eta_minutes == null ? 14 : 22 }}>
                  {formatEta(selected.eta_minutes)}
                </div>
              </div>
              <div className="rq-metric">
                <div className="rq-metric-label">{t('hosp.trk.speed')}</div>
                <div className="rq-metric-value">{formatSpeed(fix?.speed)}</div>
              </div>
              <div className="rq-metric">
                <div className="rq-metric-label">{t('hosp.trk.lastGps')}</div>
                <div className="rq-metric-value" style={{ fontSize: 15 }}>
                  {fix?.timestamp ? relativeTime(fix.timestamp) : t('hosp.trk.wait')}
                </div>
              </div>
            </div>

            <LiveMap
              height={430}
              routeColor="#1d4ed8"
              pickup={{
                latitude: selected.pickup_latitude,
                longitude: selected.pickup_longitude,
                label: `${t('hosp.trk.mapPickup')} · ${selected.patient_name}`,
              }}
              ambulance={
                fix
                  ? {
                      latitude: fix.latitude,
                      longitude: fix.longitude,
                      heading: fix.heading,
                      label: `${selected.ambulance_number ?? t('hosp.trk.ambPrefix')} · ${selected.driver?.driver_name ?? ''}`,
                    }
                  : null
              }
              hospital={
                hospital?.latitude != null
                  ? { latitude: hospital.latitude, longitude: hospital.longitude!, label: hospital.name }
                  : null
              }
              fleet={otherUnits}
              showPickupRoute
              showHospitalRoute
            />

            {!fix && (
              <p className="rq-muted" style={{ fontSize: 12.5, marginTop: 12 }}>
                {t('hosp.trk.noGps')}
              </p>
            )}
          </>
        ) : (
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <Ambulance size={26} />
            </div>
            <div className="rq-empty-title">{t('hosp.trk.emptyTitle')}</div>
            <div className="rq-empty-text">
              {t('hosp.trk.emptyText')}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
