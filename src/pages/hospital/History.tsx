/** Closed emergency cases handled by the network. */

import { useEffect, useState } from 'react';
import { Building2, Loader2 } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import StatusPill from '../../components/StatusPill';
import apiService from '../../services/apiService';
import type { Booking } from '../../types/emergency';
import { formatDate, formatTime } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

export default function HospitalHistory() {
  const [rows, setRows] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();

  useEffect(() => {
    apiService
      .getBookingHistory(undefined, undefined, 100)
      .then(setRows)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('hosp.hist.title')}</h1>
      <p className="rq-page-sub">{t('hosp.hist.sub')}</p>

      <div className="rq-card">
        {loading ? (
          <div className="rq-empty">
            <Loader2 size={26} className="rq-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <Building2 size={26} />
            </div>
            <div className="rq-empty-title">{t('hosp.hist.emptyTitle')}</div>
            <div className="rq-empty-text">{t('hosp.hist.emptyText')}</div>
          </div>
        ) : (
          <div className="rq-table-wrap">
            <table className="rq-table">
              <thead>
                <tr>
                  <th>{t('hosp.hist.thBook')}</th>
                  <th>{t('hosp.hist.thPat')}</th>
                  <th>{t('hosp.hist.thEmg')}</th>
                  <th>{t('hosp.hist.thAmb')}</th>
                  <th>{t('hosp.hist.thDate')}</th>
                  <th>{t('hosp.hist.thStat')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((booking) => (
                  <tr key={booking.booking_id}>
                    <td className="rq-mono">{booking.booking_id}</td>
                    <td>
                      <strong>{booking.patient_name}</strong>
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
                      <div className="rq-muted" style={{ fontSize: 11.5 }}>
                        {formatTime(booking.created_at)}
                      </div>
                    </td>
                    <td>
                      <StatusPill status={booking.status} />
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
