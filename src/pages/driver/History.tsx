/** Completed and cancelled trips for this driver, from the database. */

import { useEffect, useState } from 'react';
import { History as HistoryIcon, Loader2 } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import StatusPill from '../../components/StatusPill';
import apiService from '../../services/apiService';
import { useStore } from '../../store/useStore';
import type { Booking } from '../../types/emergency';
import { formatDate, formatTime } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

export default function DriverHistory() {
  const user = useStore((s) => s.user);
  const [rows, setRows] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();

  useEffect(() => {
    if (!user) return;
    apiService
      .getBookingHistory('driver', user.id, 100)
      .then(setRows)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user]);

  const completed = rows.filter((r) => r.status === 'COMPLETED');

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('drv.hist.title')}</h1>
      <p className="rq-page-sub">{t('drv.hist.sub')}</p>

      <div className="rq-metrics" style={{ marginTop: 0 }}>
        <div className="rq-metric">
          <div className="rq-metric-label">{t('drv.hist.total')}</div>
          <div className="rq-metric-value">{loading ? '—' : rows.length}</div>
        </div>
        <div className="rq-metric">
          <div className="rq-metric-label">{t('drv.hist.comp')}</div>
          <div className="rq-metric-value">{loading ? '—' : completed.length}</div>
        </div>
        <div className="rq-metric">
          <div className="rq-metric-label">{t('drv.hist.canc')}</div>
          <div className="rq-metric-value">{loading ? '—' : rows.length - completed.length}</div>
        </div>
      </div>

      <div className="rq-card">
        {loading ? (
          <div className="rq-empty">
            <Loader2 size={26} className="rq-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <HistoryIcon size={26} />
            </div>
            <div className="rq-empty-title">{t('drv.hist.emptyTitle')}</div>
            <div className="rq-empty-text">{t('drv.hist.emptyText')}</div>
          </div>
        ) : (
          <div className="rq-table-wrap">
            <table className="rq-table">
              <thead>
                <tr>
                  <th>{t('drv.hist.thBook')}</th>
                  <th>{t('drv.hist.thPat')}</th>
                  <th>{t('drv.hist.thEmg')}</th>
                  <th>{t('drv.hist.thHosp')}</th>
                  <th>{t('drv.hist.thDate')}</th>
                  <th>{t('drv.hist.thStat')}</th>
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
                    <td>{booking.hospital?.name ?? '--'}</td>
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
