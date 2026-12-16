/**
 * Driver active trip.
 *
 * Shows the pickup pin, the driver's own ambulance marker and the receiving
 * hospital on one map, and carries the trip through its stages. Every button
 * writes to the backend, which then pushes the change to the citizen and the
 * hospital dashboards.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  Flag,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Play,
  UserCheck,
  XCircle,
} from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import LiveMap from '../../components/LiveMap';
import StatusPill from '../../components/StatusPill';
import apiService, { ApiError } from '../../services/apiService';
import { selectActiveBooking, useStore } from '../../store/useStore';
import {
  formatCoords,
  formatDistance,
  formatEta,
  formatSpeed,
  statusLabel,
} from '../../utils/geo';
import { useTranslation, type TranslationKey } from '../../i18n/useTranslation';

/** The single next action available at each stage of the trip. */
const FLOW: Array<{ from: string; to: string; labelKey: string; icon: typeof Play }> = [
  { from: 'ACCEPTED', to: 'EN_ROUTE', labelKey: 'drv.act.flowStart', icon: Play },
  { from: 'EN_ROUTE', to: 'ARRIVED', labelKey: 'drv.act.flowArrPick', icon: MapPin },
  { from: 'ARRIVED', to: 'PATIENT_PICKED_UP', labelKey: 'drv.act.flowPick', icon: UserCheck },
  { from: 'PATIENT_PICKED_UP', to: 'AT_HOSPITAL', labelKey: 'drv.act.flowArrHosp', icon: Flag },
  { from: 'AT_HOSPITAL', to: 'COMPLETED', labelKey: 'drv.act.flowComp', icon: CheckCircle2 },
];

export default function ActiveTrip() {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const booking = useStore(selectActiveBooking);
  const myLocation = useStore((s) => s.myLocation);
  const upsertBooking = useStore((s) => s.upsertBooking);
  const setActiveBookingId = useStore((s) => s.setActiveBookingId);
  const pushToast = useStore((s) => s.pushToast);
  const { t } = useTranslation();

  const [busy, setBusy] = useState(false);

  if (!booking || booking.driver_id !== user?.id) {
    return (
      <>
        <BackendBanner />
        <div className="rq-card">
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <Navigation size={26} />
            </div>
            <div className="rq-empty-title">{t('drv.act.emptyTitle')}</div>
            <div className="rq-empty-text">
              {t('drv.act.emptyText')}
            </div>
            <div className="rq-actions" style={{ justifyContent: 'center', marginTop: 20 }}>
              <button className="rq-btn green" onClick={() => navigate('/driver/requests')}>
                {t('drv.act.btnViewReq')}
              </button>
              <button className="rq-btn ghost" onClick={() => navigate('/driver/dashboard')}>
                {t('drv.act.btnBack')}
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  const step = FLOW.find((entry) => entry.from === booking.status);
  const headingToHospital = ['PATIENT_PICKED_UP', 'AT_HOSPITAL'].includes(booking.status);
  const isClosed = ['COMPLETED', 'CANCELLED'].includes(booking.status);

  const advance = async (status: string) => {
    setBusy(true);
    try {
      const updated = await apiService.updateBookingStatus(booking.booking_id, status, {
        role: 'driver',
        id: user?.id,
      });
      upsertBooking(updated);
      pushToast({ tone: 'success', title: statusLabel(status), message: booking.booking_id });
      if (status === 'COMPLETED') {
        setActiveBookingId(null);
        setTimeout(() => navigate('/driver/dashboard'), 1200);
      }
    } catch (error) {
      pushToast({
        tone: 'error',
        title: 'Update failed',
        message: error instanceof ApiError ? error.message : 'Please try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!window.confirm(t('drv.act.confirmCancel'))) return;
    setBusy(true);
    try {
      const updated = await apiService.cancelBooking(booking.booking_id, {
        role: 'driver',
        id: user?.id,
        reason: 'Cancelled by the driver.',
      });
      upsertBooking(updated);
      setActiveBookingId(null);
      navigate('/driver/dashboard');
    } catch (error) {
      pushToast({
        tone: 'error',
        title: 'Could not cancel',
        message: error instanceof ApiError ? error.message : 'Please try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const mapsHref = `https://www.google.com/maps/dir/?api=1&destination=${
    headingToHospital && booking.hospital?.latitude != null
      ? `${booking.hospital.latitude},${booking.hospital.longitude}`
      : `${booking.pickup_latitude},${booking.pickup_longitude}`
  }`;

  return (
    <>
      <BackendBanner />

      <div className="rq-card">
        <div className="rq-card-head">
          <div className="rq-row">
            <button
              className="rq-btn ghost"
              style={{ padding: '9px 12px' }}
              onClick={() => navigate('/driver/dashboard')}
            >
              <ChevronLeft size={18} />
            </button>
            <div>
              <h2 className="rq-card-title">
                {headingToHospital ? t('drv.act.titleToHosp') : t('drv.act.titleToPat')}
              </h2>
              <p className="rq-card-sub rq-mono">{booking.booking_id}</p>
            </div>
          </div>
          <StatusPill status={booking.status} />
        </div>

        <div className="rq-metrics">
          <div className="rq-metric">
            <div className="rq-metric-label">{headingToHospital ? t('drv.act.toHosp') : t('drv.act.toPickup')}</div>
            <div className="rq-metric-value">
              {formatDistance(headingToHospital ? booking.hospital_distance_km : booking.distance_km)}
            </div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('drv.act.eta')}</div>
            <div className="rq-metric-value" style={{ fontSize: booking.eta_minutes == null ? 14 : 22 }}>
              {formatEta(booking.eta_minutes)}
            </div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('drv.act.yourSpeed')}</div>
            <div className="rq-metric-value">{formatSpeed(myLocation?.speed)}</div>
          </div>
        </div>

        <LiveMap
          height={360}
          routeColor="#10b981"
          pickup={{
            latitude: booking.pickup_latitude,
            longitude: booking.pickup_longitude,
            label: booking.pickup_address ?? t('drv.act.patPickup'),
          }}
          ambulance={
            myLocation
              ? {
                  latitude: myLocation.latitude,
                  longitude: myLocation.longitude,
                  heading: myLocation.heading,
                  label: `${booking.ambulance_number ?? t('drv.act.yourAmb')}`,
                }
              : null
          }
          hospital={
            booking.hospital?.latitude != null
              ? {
                  latitude: booking.hospital.latitude,
                  longitude: booking.hospital.longitude!,
                  label: booking.hospital.name,
                }
              : null
          }
          showPickupRoute={!headingToHospital}
          showHospitalRoute={headingToHospital}
        />

        {!myLocation && (
          <div className="rq-banner warning" style={{ marginTop: 14, marginBottom: 0 }}>
            <MapPin size={18} />
            <span>
              {t('drv.act.gpsWarn')}
            </span>
          </div>
        )}

        {/* ---------------- Patient card ---------------- */}
        <div className="rq-card" style={{ background: '#f8fafc', marginTop: 18 }}>
          <div className="rq-card-head" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h3 className="rq-card-title" style={{ fontSize: 16 }}>
                {booking.patient_name || 'Emergency Patient'}
                {booking.age ? `, ${booking.age}` : ''}
              </h3>
              {booking.request_type === 'anonymous' && (
                <span className="rq-pill" style={{ background: '#ef4444', fontSize: 10 }}>
                  ANONYMOUS
                </span>
              )}
            </div>
            {booking.cpr_required === 'Yes' && (
              <span className="rq-pill" style={{ background: '#dc2626' }}>{t('drv.act.cprReq')}</span>
            )}
          </div>

          <div className="rq-kv">
            <div>
              <div className="rq-kv-label">{t('drv.act.emg')}</div>
              <div className="rq-kv-value">{booking.emergency_type ?? '--'}</div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.act.cond')}</div>
              <div className="rq-kv-value">{booking.condition ?? '--'}</div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.act.pickup')}</div>
              <div className="rq-kv-value" style={{ fontSize: 13.5 }}>
                {booking.pickup_address ?? formatCoords(booking.pickup_latitude, booking.pickup_longitude)}
              </div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.act.destHosp')}</div>
              <div className="rq-kv-value" style={{ fontSize: 13.5 }}>
                {booking.hospital?.name ?? t('drv.act.notAssig')}
              </div>
            </div>
          </div>

          {booking.special_requirements.length > 0 && (
            <p className="rq-muted" style={{ fontSize: 12.5, marginTop: 12 }}>
              {t('drv.act.reqs')} {booking.special_requirements.join(', ')}
            </p>
          )}
          {booking.notes && (
            <p className="rq-muted" style={{ fontSize: 13, marginTop: 8, lineHeight: 1.6 }}>
              “{booking.notes}”
            </p>
          )}
        </div>

        {/* ---------------- Trip controls ---------------- */}
        <div className="rq-actions" style={{ marginTop: 20 }}>
          {step && !isClosed && (
            <button
              className="rq-btn green"
              style={{ flex: 1, minWidth: 220 }}
              onClick={() => advance(step.to)}
              disabled={busy}
            >
              {busy ? <Loader2 size={17} className="rq-spin" /> : <step.icon size={17} />}
              {t(step.labelKey as TranslationKey)}
            </button>
          )}

          <a className="rq-btn ghost" href={mapsHref} target="_blank" rel="noreferrer">
            <Navigation size={17} /> {t('drv.act.btnNav')}
          </a>

          {booking.citizen_phone && (
            <a className="rq-btn ghost" href={`tel:${booking.citizen_phone}`}>
              <Phone size={17} /> {t('drv.act.btnCall')}
            </a>
          )}

          {!isClosed && (
            <button className="rq-btn danger" onClick={cancel} disabled={busy}>
              <XCircle size={17} /> {t('drv.act.btnCancel')}
            </button>
          )}
        </div>

        {isClosed && (
          <div className="rq-banner success" style={{ marginTop: 18, marginBottom: 0 }}>
            <CheckCircle2 size={18} />
            <span>{t('drv.act.closedMsg').replace('{status}', booking.status.toLowerCase())}</span>
          </div>
        )}
      </div>
    </>
  );
}
