/**
 * Driver live GPS page.
 *
 * Shows exactly what this device is broadcasting to the centralized backend -
 * useful for confirming, before a trip, that tracking really is working.
 */

import BackendBanner from '../../components/BackendBanner';
import LiveMap from '../../components/LiveMap';
import { useDriverGPS } from '../../hooks/useDriverGPS';
import { selectActiveBooking, useStore } from '../../store/useStore';
import { formatCoords, formatDistance, formatSpeed, relativeTime } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

export default function DriverLiveLocation() {
  const user = useStore((s) => s.user);
  const driverStatus = useStore((s) => s.driverStatus);
  const booking = useStore(selectActiveBooking);
  const isOnline = driverStatus !== 'OFFLINE';

  const { location, gpsActive, error, lastSentAt } = useDriverGPS(
    isOnline,
    booking?.booking_id ?? null,
  );
  const { t } = useTranslation();

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('drv.loc.title')}</h1>
      <p className="rq-page-sub">
        {t('drv.loc.sub')}
      </p>

      {!isOnline && (
        <div className="rq-banner warning">
          <span>{t('drv.loc.warnOff')}</span>
        </div>
      )}

      {error && (
        <div className="rq-banner error">
          <span>{error}</span>
        </div>
      )}

      <div className="rq-card">
        <div className="rq-metrics" style={{ marginTop: 0 }}>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('drv.loc.gps')}</div>
            <div className="rq-metric-value" style={{ fontSize: 17, color: gpsActive ? '#047857' : '#b91c1c' }}>
              {gpsActive ? t('drv.loc.active') : t('drv.loc.inactive')}
            </div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('drv.loc.speed')}</div>
            <div className="rq-metric-value">{formatSpeed(location?.speed)}</div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('drv.loc.acc')}</div>
            <div className="rq-metric-value">
              {location?.accuracy != null ? `±${Math.round(location.accuracy)} m` : '--'}
            </div>
          </div>
          <div className="rq-metric">
            <div className="rq-metric-label">{t('drv.loc.last')}</div>
            <div className="rq-metric-value" style={{ fontSize: 15 }}>
              {lastSentAt ? relativeTime(new Date(lastSentAt).toISOString()) : t('drv.loc.notYet')}
            </div>
          </div>
        </div>

        <LiveMap
          height={400}
          routeColor="#10b981"
          ambulance={
            location
              ? {
                  latitude: location.latitude,
                  longitude: location.longitude,
                  heading: location.heading,
                  label: `${user?.ambulance_number ?? t('drv.act.yourAmb')}`,
                }
              : null
          }
          pickup={
            booking
              ? {
                  latitude: booking.pickup_latitude,
                  longitude: booking.pickup_longitude,
                  label: t('drv.loc.actPickup'),
                }
              : null
          }
          hospital={
            booking?.hospital?.latitude != null
              ? {
                  latitude: booking.hospital.latitude,
                  longitude: booking.hospital.longitude!,
                  label: booking.hospital.name,
                }
              : null
          }
        />

        <div className="rq-kv" style={{ marginTop: 18 }}>
          <div>
            <div className="rq-kv-label">{t('drv.loc.coords')}</div>
            <div className="rq-kv-value rq-mono">
              {formatCoords(location?.latitude, location?.longitude)}
            </div>
          </div>
          <div>
            <div className="rq-kv-label">{t('drv.loc.head')}</div>
            <div className="rq-kv-value">
              {location?.heading != null ? `${Math.round(location.heading)}°` : '--'}
            </div>
          </div>
          <div>
            <div className="rq-kv-label">{t('drv.loc.actBook')}</div>
            <div className="rq-kv-value rq-mono">{booking?.booking_id ?? t('drv.loc.none')}</div>
          </div>
          <div>
            <div className="rq-kv-label">{t('drv.loc.dist')}</div>
            <div className="rq-kv-value">{formatDistance(booking?.distance_km)}</div>
          </div>
        </div>
      </div>
    </>
  );
}
