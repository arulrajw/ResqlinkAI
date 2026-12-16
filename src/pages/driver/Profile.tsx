/** Driver and ambulance details held on the backend. */

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import StatusPill from '../../components/StatusPill';
import apiService from '../../services/apiService';
import { useStore } from '../../store/useStore';
import type { Driver } from '../../types/emergency';
import { formatCoords, relativeTime } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

export default function DriverProfile() {
  const user = useStore((s) => s.user);
  const [driver, setDriver] = useState<Driver | null>(null);
  const [stats, setStats] = useState<any>(null);
  const { t } = useTranslation();

  useEffect(() => {
    if (!user) return;
    apiService.getDriver(user.id).then(setDriver).catch(() => undefined);
    apiService.getDriverStats(user.id).then(setStats).catch(() => undefined);
  }, [user]);

  if (!user) return null;

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('drv.prof.title')}</h1>
      <p className="rq-page-sub">{t('drv.prof.sub')}</p>

      <div className="rq-card">
        <div className="rq-card-head">
          <h2 className="rq-card-title">{t('drv.prof.amb')}</h2>
          {driver && <StatusPill status={driver.status} label={driver.status} />}
        </div>

        {!driver ? (
          <Loader2 size={22} className="rq-spin" />
        ) : (
          <div className="rq-kv">
            <div>
              <div className="rq-kv-label">{t('drv.prof.dname')}</div>
              <div className="rq-kv-value">{driver.driver_name}</div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.prof.anum')}</div>
              <div className="rq-kv-value">{driver.ambulance_number}</div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.prof.atype')}</div>
              <div className="rq-kv-value">{driver.ambulance_type ?? '--'}</div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.prof.phone')}</div>
              <div className="rq-kv-value">{driver.phone ?? '--'}</div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.prof.rate')}</div>
              <div className="rq-kv-value">{driver.rating ? `${driver.rating} ★` : '--'}</div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.prof.lastPos')}</div>
              <div className="rq-kv-value rq-mono" style={{ fontSize: 13 }}>
                {formatCoords(driver.latitude, driver.longitude)}
              </div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.prof.lastGps')}</div>
              <div className="rq-kv-value">{relativeTime(driver.updated_at)}</div>
            </div>
            <div>
              <div className="rq-kv-label">{t('drv.prof.did')}</div>
              <div className="rq-kv-value rq-mono">{driver.driver_id}</div>
            </div>
          </div>
        )}
      </div>

      <div className="rq-card">
        <h2 className="rq-card-title">{t('drv.prof.perf')}</h2>
        <div className="rq-metrics">
          <div className="rq-metric">
            <div className="rq-metric-label">{t('drv.prof.today')}</div>
            <div className="rq-metric-value">{stats?.trips_today ?? '—'}</div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('drv.prof.total')}</div>
            <div className="rq-metric-value">{stats?.trips_total ?? '—'}</div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('drv.prof.avgRes')}</div>
            <div className="rq-metric-value">
              {stats?.avg_response_seconds
                ? `${Math.floor(stats.avg_response_seconds / 60)}m ${stats.avg_response_seconds % 60}s`
                : '--'}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
