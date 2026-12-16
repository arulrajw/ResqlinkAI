/**
 * Incoming ambulances.
 *
 * The hospital prepares for each arriving patient and moves the case through
 * READY -> RECEIVING PATIENT -> PATIENT ARRIVED -> COMPLETED. Each change is
 * written to the backend and pushed to the citizen and driver instantly.
 */

import { useState } from 'react';
import { Ambulance, BedDouble, CheckCircle2, Loader2, Stethoscope, UserCheck } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import StatusPill from '../../components/StatusPill';
import apiService, { ApiError } from '../../services/apiService';
import { selectLiveBookings, useStore } from '../../store/useStore';
import {
  HOSPITAL_STATE_LABELS,
  formatDistance,
  formatEta,
  relativeTime,
} from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

const HOSPITAL_ACTIONS = [
  { state: 'READY', labelKey: 'hosp.inc.actReady', icon: BedDouble, tone: 'blue' },
  { state: 'RECEIVING_PATIENT', labelKey: 'hosp.inc.actRecv', icon: Stethoscope, tone: 'amber' },
  { state: 'PATIENT_ARRIVED', labelKey: 'hosp.inc.actArr', icon: UserCheck, tone: 'blue' },
  { state: 'COMPLETED', labelKey: 'hosp.inc.actComp', icon: CheckCircle2, tone: 'green' },
] as const;

export default function HospitalIncoming() {
  const bookings = useStore(selectLiveBookings);
  const hospitals = useStore((s) => s.hospitals);
  const upsertBooking = useStore((s) => s.upsertBooking);
  const pushToast = useStore((s) => s.pushToast);
  const { t } = useTranslation();

  const [busy, setBusy] = useState<string | null>(null);

  const setState = async (bookingId: string, state: string) => {
    setBusy(`${bookingId}:${state}`);
    try {
      const updated = await apiService.updateHospitalState(bookingId, state, hospitals[0]?.id);
      upsertBooking(updated);
      pushToast({
        tone: 'success',
        title: HOSPITAL_STATE_LABELS[state] ?? state,
        message: bookingId,
      });
    } catch (error) {
      pushToast({
        tone: 'error',
        title: 'Update failed',
        message: error instanceof ApiError ? error.message : 'Please try again.',
      });
    } finally {
      setBusy(null);
    }
  };

  const relevant = bookings.filter((b) => b.driver_id);

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('hosp.inc.title')}</h1>
      <p className="rq-page-sub">
        {t('hosp.inc.sub')}
      </p>

      {relevant.length === 0 ? (
        <div className="rq-card">
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <Ambulance size={26} />
            </div>
            <div className="rq-empty-title">{t('hosp.inc.emptyTitle')}</div>
            <div className="rq-empty-text">
              {t('hosp.inc.emptyText')}
            </div>
          </div>
        </div>
      ) : (
        relevant.map((booking) => (
          <div className="rq-card" key={booking.booking_id}>
            <div className="rq-card-head">
              <div>
                <h2 className="rq-card-title">
                  {booking.patient_name}
                  {booking.age ? `, ${booking.age}` : ''}
                </h2>
                <p className="rq-card-sub rq-mono">{booking.booking_id}</p>
              </div>
              <div className="rq-row">
                <StatusPill status={booking.status} />
                <span className="rq-pill" style={{ background: '#475569' }}>
                  {HOSPITAL_STATE_LABELS[booking.hospital_state] ?? booking.hospital_state}
                </span>
              </div>
            </div>

            <div className="rq-kv">
              <div>
                <div className="rq-kv-label">{t('hosp.inc.amb')}</div>
                <div className="rq-kv-value">{booking.ambulance_number ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.inc.driver')}</div>
                <div className="rq-kv-value">{booking.driver?.driver_name ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.inc.emg')}</div>
                <div className="rq-kv-value">{booking.emergency_type ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.inc.cond')}</div>
                <div className="rq-kv-value">
                  {booking.condition ?? '--'}
                  {booking.cpr_required === 'Yes' ? ` · ${t('hosp.inc.cpr')}` : ''}
                </div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.inc.dist')}</div>
                <div className="rq-kv-value">{formatDistance(booking.hospital_distance_km)}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.inc.eta')}</div>
                <div className="rq-kv-value">{formatEta(booking.eta_minutes)}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.inc.last')}</div>
                <div className="rq-kv-value">{relativeTime(booking.updated_at)}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.inc.req')}</div>
                <div className="rq-kv-value" style={{ fontSize: 13 }}>
                  {booking.special_requirements.length > 0
                    ? booking.special_requirements.join(', ')
                    : t('hosp.inc.reqNone')}
                </div>
              </div>
            </div>

            {booking.notes && (
              <p className="rq-muted" style={{ fontSize: 13, marginTop: 14, lineHeight: 1.6 }}>
                {t('hosp.inc.notes')} “{booking.notes}”
              </p>
            )}

            <div className="rq-actions" style={{ marginTop: 18 }}>
              {HOSPITAL_ACTIONS.map((action) => {
                const key = `${booking.booking_id}:${action.state}`;
                const isCurrent = booking.hospital_state === action.state;
                return (
                  <button
                    key={action.state}
                    className={`rq-btn ${isCurrent ? 'ghost' : action.tone}`}
                    onClick={() => setState(booking.booking_id, action.state)}
                    disabled={busy === key || isCurrent}
                  >
                    {busy === key ? <Loader2 size={16} className="rq-spin" /> : <action.icon size={16} />}
                    {t(action.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>
        ))
      )}
    </>
  );
}
