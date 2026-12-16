/**
 * Citizen live tracking.
 *
 * The map holds the citizen pickup pin and the ambulance marker. The ambulance
 * marker moves on its own as ambulance_location_updated events arrive over the
 * WebSocket - no refresh, no polling loop in this component.
 */

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, MapPin, Phone, RefreshCw, XCircle } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import LiveMap from '../../components/LiveMap';
import StatusPill from '../../components/StatusPill';
import apiService, { ApiError } from '../../services/apiService';
import { selectActiveBooking, useStore } from '../../store/useStore';
import type { BookingEvent } from '../../types/emergency';
import {
  HOSPITAL_STATE_LABELS,
  formatDistance,
  formatEta,
  formatSpeed,
  formatTime,
  relativeTime,
  statusLabel,
} from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

const STAGES = ['REQUESTED', 'ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'PATIENT_PICKED_UP', 'AT_HOSPITAL', 'COMPLETED'];

export default function LiveTracking() {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const booking = useStore(selectActiveBooking);
  const ambulanceLocations = useStore((s) => s.ambulanceLocations);
  const pushToast = useStore((s) => s.pushToast);
  const upsertBooking = useStore((s) => s.upsertBooking);
  const { t } = useTranslation();

  const [events, setEvents] = useState<BookingEvent[]>([]);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!booking) return;
    let cancelled = false;
    apiService
      .getBookingEvents(booking.booking_id)
      .then((rows) => {
        if (!cancelled) setEvents(rows);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [booking?.booking_id, booking?.status, booking?.hospital_state]);

  if (!booking) {
    return (
      <>
        <BackendBanner />
        <div className="rq-card">
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <MapPin size={26} />
            </div>
            <div className="rq-empty-title">{t('cit.trk.empty.title')}</div>
            <div className="rq-empty-text">
              {t('cit.trk.empty.desc')}
            </div>
            <div className="rq-actions" style={{ justifyContent: 'center', marginTop: 20 }}>
              <button className="rq-btn primary" onClick={() => navigate('/citizen/request')}>
                {t('cit.trk.empty.btnReq')}
              </button>
              <button className="rq-btn ghost" onClick={() => navigate('/citizen/dashboard')}>
                {t('cit.trk.empty.btnBack')}
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  const assignedDriverId = booking.driver_id ?? null;
  const fix = assignedDriverId ? ambulanceLocations[assignedDriverId] : undefined;
  const headingToHospital = ['PATIENT_PICKED_UP', 'AT_HOSPITAL'].includes(booking.status);
  const currentStage = STAGES.indexOf(booking.status);

  const cancel = async () => {
    if (!window.confirm(t('cit.trk.confirmCancel'))) return;
    setCancelling(true);
    try {
      const updated = await apiService.cancelBooking(booking.booking_id, {
        role: 'citizen',
        id: user?.id,
        reason: 'Cancelled by the citizen.',
      });
      upsertBooking(updated);
      pushToast({ tone: 'info', title: 'Booking cancelled', message: booking.booking_id });
      navigate('/citizen/dashboard');
    } catch (error) {
      pushToast({
        tone: 'error',
        title: 'Could not cancel',
        message: error instanceof ApiError ? error.message : 'Please try again.',
      });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <BackendBanner />

      <div className="rq-card">
        <div className="rq-card-head">
          <div className="rq-row">
            <button
              className="rq-btn ghost"
              style={{ padding: '9px 12px' }}
              onClick={() => navigate('/citizen/dashboard')}
            >
              <ChevronLeft size={18} />
            </button>
            <div>
              <h2 className="rq-card-title">{t('cit.trk.title')}</h2>
              <p className="rq-card-sub rq-mono">{booking.booking_id}</p>
            </div>
          </div>
          <StatusPill status={booking.status} />
        </div>

        <div className="rq-metrics">
          <div className="rq-metric">
            <div className="rq-metric-label">{headingToHospital ? t('cit.trk.toHosp') : t('cit.trk.dist')}</div>
            <div className="rq-metric-value">
              {formatDistance(headingToHospital ? booking.hospital_distance_km : booking.distance_km)}
            </div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('cit.trk.eta')}</div>
            <div className="rq-metric-value" style={{ fontSize: booking.eta_minutes == null ? 14 : 22 }}>
              {formatEta(booking.eta_minutes)}
            </div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('cit.trk.speed')}</div>
            <div className="rq-metric-value">{formatSpeed(fix?.speed)}</div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('cit.trk.lastGps')}</div>
            <div className="rq-metric-value" style={{ fontSize: 15 }}>
              {fix?.timestamp ? relativeTime(fix.timestamp) : t('cit.trk.waiting')}
            </div>
          </div>
        </div>

        <LiveMap
          height={380}
          pickup={{
            latitude: booking.pickup_latitude,
            longitude: booking.pickup_longitude,
            label: booking.pickup_address ?? t('cit.trk.yourPickup'),
          }}
          ambulance={
            fix
              ? {
                  latitude: fix.latitude,
                  longitude: fix.longitude,
                  heading: fix.heading,
                  label: `${booking.ambulance_number ?? t('cit.trk.amb')} · ${booking.driver?.driver_name ?? ''}`,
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
          showHospitalRoute={headingToHospital}
          showPickupRoute={!headingToHospital}
        />

        {booking.driver ? (
          <div className="rq-card" style={{ background: '#f8fafc', marginTop: 18 }}>
            <div className="rq-card-head" style={{ marginBottom: 12 }}>
              <div>
                <h3 className="rq-card-title" style={{ fontSize: 16 }}>
                  {booking.driver.driver_name}
                </h3>
                <p className="rq-card-sub">
                  {booking.ambulance_number} · {booking.driver.ambulance_type ?? t('cit.trk.amb')}
                  {booking.driver.rating ? ` · ★ ${booking.driver.rating}` : ''}
                </p>
              </div>
              {booking.driver.phone && (
                <a className="rq-btn green" href={`tel:${booking.driver.phone}`}>
                  <Phone size={16} /> {t('cit.trk.call')}
                </a>
              )}
            </div>
            {booking.hospital && (
              <p className="rq-muted" style={{ fontSize: 13, margin: 0 }}>
                {t('cit.trk.recvHosp')} <strong>{booking.hospital.name}</strong> —{' '}
                {HOSPITAL_STATE_LABELS[booking.hospital_state] ?? booking.hospital_state}
              </p>
            )}
          </div>
        ) : (
          <div className="rq-banner info" style={{ marginTop: 18, marginBottom: 0 }}>
            <RefreshCw size={18} className="rq-spin" />
            <span>{t('cit.trk.waitDriver')}</span>
          </div>
        )}

        {/* Progress timeline */}
        <h3 className="rq-card-title" style={{ fontSize: 15, margin: '24px 0 14px' }}>
          {t('cit.trk.progress')}
        </h3>
        <ul className="rq-timeline">
          {STAGES.map((stage, index) => {
            const match = events.find(
              (e) =>
                e.message?.includes(stage) ||
                (stage === 'ACCEPTED' && e.event_type === 'booking_accepted') ||
                (stage === 'REQUESTED' && e.event_type === 'booking_created'),
            );
            return (
              <li key={stage} className={index <= currentStage ? 'done' : ''}>
                <div className="rq-timeline-title">{statusLabel(stage)}</div>
                <div className="rq-timeline-time">
                  {index <= currentStage ? formatTime(match?.created_at) : t('cit.trk.pending')}
                </div>
              </li>
            );
          })}
        </ul>

        {!['COMPLETED', 'CANCELLED'].includes(booking.status) && (
          <div className="rq-actions" style={{ marginTop: 20 }}>
            <button className="rq-btn danger" onClick={cancel} disabled={cancelling}>
              <XCircle size={17} /> {cancelling ? t('cit.trk.cancelling') : t('cit.trk.btnCancel')}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
