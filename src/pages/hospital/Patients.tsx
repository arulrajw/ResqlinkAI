/** Full patient information for every live case on the network. */

import { UserRound } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import StatusPill from '../../components/StatusPill';
import { selectLiveBookings, useStore } from '../../store/useStore';
import {
  HOSPITAL_STATE_LABELS,
  formatCoords,
  formatDistance,
  formatEta,
  formatTime,
} from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

export default function HospitalPatients() {
  const bookings = useStore(selectLiveBookings);
  const { t } = useTranslation();

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('hosp.pat.title')}</h1>
      <p className="rq-page-sub">
        {t('hosp.pat.sub')}
      </p>

      {bookings.length === 0 ? (
        <div className="rq-card">
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <UserRound size={26} />
            </div>
            <div className="rq-empty-title">{t('hosp.pat.emptyTitle')}</div>
            <div className="rq-empty-text">
              {t('hosp.pat.emptyText')}
            </div>
          </div>
        </div>
      ) : (
        bookings.map((booking) => (
          <div className="rq-card" key={booking.booking_id}>
            <div className="rq-card-head">
              <div>
                <h2 className="rq-card-title">
                  {booking.patient_name}
                  {booking.age ? `, ${booking.age}` : ''}
                  {booking.gender ? ` · ${booking.gender}` : ''}
                </h2>
                <p className="rq-card-sub rq-mono">{booking.booking_id}</p>
              </div>
              <div className="rq-row">
                {booking.cpr_required === 'Yes' && (
                  <span className="rq-pill" style={{ background: '#dc2626' }}>{t('hosp.pat.cprReq')}</span>
                )}
                <StatusPill status={booking.status} />
              </div>
            </div>

            <div className="rq-kv">
              <div>
                <div className="rq-kv-label">{t('hosp.pat.emgType')}</div>
                <div className="rq-kv-value">{booking.emergency_type ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.pat.cond')}</div>
                <div className="rq-kv-value">{booking.condition ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.pat.repBy')}</div>
                <div className="rq-kv-value">{booking.citizen_name ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.pat.contact')}</div>
                <div className="rq-kv-value">{booking.citizen_phone ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.pat.pickLoc')}</div>
                <div className="rq-kv-value" style={{ fontSize: 13 }}>
                  {booking.pickup_address ??
                    formatCoords(booking.pickup_latitude, booking.pickup_longitude)}
                </div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.pat.reqAt')}</div>
                <div className="rq-kv-value">{formatTime(booking.created_at)}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.pat.amb')}</div>
                <div className="rq-kv-value">
                  {booking.ambulance_number ?? t('hosp.pat.unassig')}
                </div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.pat.distEta')}</div>
                <div className="rq-kv-value">
                  {formatDistance(booking.hospital_distance_km)} · {formatEta(booking.eta_minutes)}
                </div>
              </div>
              <div>
                <div className="rq-kv-label">{t('hosp.pat.hospPrep')}</div>
                <div className="rq-kv-value" style={{ fontSize: 13.5 }}>
                  {HOSPITAL_STATE_LABELS[booking.hospital_state] ?? booking.hospital_state}
                </div>
              </div>
            </div>

            {booking.special_requirements.length > 0 && (
              <>
                <div className="rq-kv-label" style={{ marginTop: 16 }}>{t('hosp.pat.specReq')}</div>
                <div className="rq-chips" style={{ marginTop: 8 }}>
                  {booking.special_requirements.map((requirement) => (
                    <span key={requirement} className="rq-chip selected" style={{ cursor: 'default' }}>
                      {requirement}
                    </span>
                  ))}
                </div>
              </>
            )}

            {booking.notes && (
              <>
                <div className="rq-kv-label" style={{ marginTop: 16 }}>{t('hosp.pat.notes')}</div>
                <p style={{ fontSize: 13.5, lineHeight: 1.65, color: '#39495f', marginTop: 6 }}>
                  “{booking.notes}”
                </p>
              </>
            )}
          </div>
        ))
      )}
    </>
  );
}
