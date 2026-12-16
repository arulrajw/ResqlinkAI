/** Every past booking for this citizen, straight from the database. */

import { useEffect, useState } from 'react';
import { Ambulance, Loader2 } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import StatusPill from '../../components/StatusPill';
import apiService from '../../services/apiService';
import { useStore } from '../../store/useStore';
import type { Booking } from '../../types/emergency';
import { formatDate, formatDistance, formatTime } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

export default function CitizenHistory() {
  const user = useStore((s) => s.user);
  const [rows, setRows] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();

  useEffect(() => {
    if (!user) return;
    apiService
      .getBookingHistory('citizen', user.id, 100)
      .then(setRows)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('cit.hist.title')}</h1>
      <p className="rq-page-sub">{t('cit.hist.sub')}</p>

      <div className="rq-card">
        {loading ? (
          <div className="rq-empty">
            <Loader2 size={26} className="rq-spin" />
            <div className="rq-empty-text" style={{ marginTop: 12 }}>{t('cit.hist.loading')}</div>
          </div>
        ) : rows.length === 0 ? (
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <Ambulance size={26} />
            </div>
            <div className="rq-empty-title">{t('cit.hist.emptyTitle')}</div>
            <div className="rq-empty-text">{t('cit.hist.emptyText')}</div>
          </div>
        ) : (
          <div className="rq-table-wrap">
            <table className="rq-table">
              <thead>
                <tr>
                  <th>{t('cit.hist.colBooking')}</th>
                  <th>{t('cit.hist.colPatient')}</th>
                  <th>{t('cit.hist.colEmerg')}</th>
                  <th>{t('cit.hist.colAmb')}</th>
                  <th>{t('cit.hist.colDate')}</th>
                  <th>{t('cit.hist.colStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((booking) => (
                  <tr key={booking.booking_id}>
                    <td className="rq-mono">{booking.booking_id}</td>
                    <td>
                      <strong>{booking.patient_name}</strong>
                      {booking.age ? <span className="rq-muted">, {booking.age}</span> : null}
                    </td>
                    <td>{booking.emergency_type ?? '--'}</td>
                    <td>
                      {booking.ambulance_number ?? '--'}
                      <div className="rq-muted" style={{ fontSize: 11.5 }}>
                        {booking.driver?.driver_name ?? ''}
                      </div>
                    </td>
                    <td>
                      {formatDate(booking.created_at)}
                      <div className="rq-muted" style={{ fontSize: 11.5 }}>{formatTime(booking.created_at)}</div>
                    </td>
                    <td>
                      <StatusPill status={booking.status} label={booking.status === 'CANCELLED' ? t('cit.hist.cancelled') : t('cit.hist.completed')} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
