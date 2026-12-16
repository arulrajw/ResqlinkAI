/**
 * Driver dashboard - live.
 *
 * Going online writes AVAILABLE to the backend and starts browser GPS. Incoming
 * requests arrive over the WebSocket and can be accepted or rejected straight
 * from here. Statistics come from real completed trips.
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  Power,
  Star,
  XCircle,
} from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import StatusPill from '../../components/StatusPill';
import apiService, { ApiError } from '../../services/apiService';
import { useDriverGPS } from '../../hooks/useDriverGPS';
import { selectActiveBooking, selectOpenRequests, useStore } from '../../store/useStore';
import {
  formatCoords,
  formatDistance,
  formatEta,
  formatSpeed,
  haversineKm,
  relativeTime,
  statusLabel,
} from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

function greeting(t: any): string {
  const hour = new Date().getHours();
  if (hour < 12) return t('drv.dash.greet.morn');
  if (hour < 17) return t('drv.dash.greet.aft');
  return t('drv.dash.greet.eve');
}

export default function DriverDashboard() {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const driverStatus = useStore((s) => s.driverStatus);
  const setDriverStatus = useStore((s) => s.setDriverStatus);
  const openRequests = useStore(selectOpenRequests);
  const activeBooking = useStore(selectActiveBooking);
  const upsertBooking = useStore((s) => s.upsertBooking);
  const removeBooking = useStore((s) => s.removeBooking);
  const setActiveBookingId = useStore((s) => s.setActiveBookingId);
  const pushToast = useStore((s) => s.pushToast);

  const [toggling, setToggling] = useState(false);
  const [busyOn, setBusyOn] = useState<string | null>(null);
  const [stats, setStats] = useState<any>(null);
  const { t } = useTranslation();

  const isOnline = driverStatus === 'AVAILABLE' || driverStatus === 'BUSY';

  // GPS runs whenever the driver is online, and tags fixes with the live trip.
  const { location, gpsActive, error: gpsError, lastSentAt } = useDriverGPS(
    isOnline,
    activeBooking?.booking_id ?? null,
  );

  // Pull the driver's real status and counters on mount.
  useEffect(() => {
    if (!user) return;
    apiService
      .getDriver(user.id)
      .then((driver) => setDriverStatus(driver.status))
      .catch(() => undefined);
    apiService.getDriverStats(user.id).then(setStats).catch(() => undefined);
  }, [user, setDriverStatus]);

  useEffect(() => {
    if (!user) return;
    apiService.getDriverStats(user.id).then(setStats).catch(() => undefined);
  }, [user, activeBooking?.status]);

  const toggleOnline = async () => {
    if (!user) return;
    setToggling(true);
    try {
      const driver = await apiService.updateDriverStatus(user.id, isOnline ? 'OFFLINE' : 'AVAILABLE');
      setDriverStatus(driver.status);
      pushToast({
        tone: driver.status === 'OFFLINE' ? 'info' : 'success',
        title: driver.status === 'OFFLINE' ? 'You are offline' : 'You are online',
        message:
          driver.status === 'OFFLINE'
            ? 'You will not receive new emergency requests.'
            : 'Emergency requests will now reach this dashboard.',
      });
    } catch (error) {
      pushToast({
        tone: 'error',
        title: 'Could not change status',
        message: error instanceof ApiError ? error.message : 'Please try again.',
      });
    } finally {
      setToggling(false);
    }
  };

  const accept = async (bookingId: string) => {
    if (!user) return;
    setBusyOn(bookingId);
    try {
      const booking = await apiService.acceptBooking(bookingId, user.id);
      upsertBooking(booking);
      setActiveBookingId(booking.booking_id);
      setDriverStatus('BUSY');
      pushToast({ tone: 'success', title: 'Request accepted', message: booking.booking_id });
      navigate('/driver/active');
    } catch (error) {
      pushToast({
        tone: 'error',
        title: 'Could not accept',
        message: error instanceof ApiError ? error.message : 'Please try again.',
      });
    } finally {
      setBusyOn(null);
    }
  };

  const reject = async (bookingId: string) => {
    if (!user) return;
    setBusyOn(bookingId);
    try {
      await apiService.rejectBooking(bookingId, user.id);
      removeBooking(bookingId);
    } catch {
      /* the request simply stays in the queue */
    } finally {
      setBusyOn(null);
    }
  };

  const avgResponse = stats?.avg_response_seconds;

  return (
    <>
      <BackendBanner />

      <section className="driver-greeting">
        <div>
          <div className="driver-eyebrow">{t('drv.dash.portal')}</div>
          <h1>
            {greeting(t)}, {user?.name?.split(' ')[0] ?? t('drv.dash.greet.name')} 👋
          </h1>
          <p>
            {isOnline
              ? t('drv.dash.onlineText')
              : t('drv.dash.offlineText')}
          </p>
        </div>

        <button
          className={`online-button ${isOnline ? 'online' : 'offline'}`}
          onClick={toggleOnline}
          disabled={toggling}
        >
          {toggling ? <Loader2 size={17} className="rq-spin" /> : <Power size={17} />}
          {isOnline ? t('drv.dash.btnOffline') : t('drv.dash.btnOnline')}
        </button>
      </section>

      {/* ---------------- GPS ---------------- */}
      <section className="gps-card">
        <div className="gps-left">
          <div className="gps-icon">
            <Navigation size={23} />
          </div>
          <div>
            <div className="gps-title">{t('drv.dash.gpsTitle')}</div>
            <div className="gps-subtitle">
              {!isOnline
                ? t('drv.dash.gpsOff')
                : gpsError
                  ? gpsError
                  : location
                    ? `${formatCoords(location.latitude, location.longitude)} · ${formatSpeed(location.speed)}${
                        lastSentAt ? ` · ${t('drv.dash.gpsSent')} ${relativeTime(new Date(lastSentAt).toISOString())}` : ''
                      }`
                    : t('drv.dash.gpsWait')}
            </div>
          </div>
        </div>
        <div className={`gps-status ${gpsActive ? 'active' : ''}`}>
          <span className="gps-dot" />
          {gpsActive ? t('drv.dash.gpsActive') : t('drv.dash.gpsInactive')}
        </div>
      </section>

      {gpsError && isOnline && (
        <div className="rq-banner error">
          <MapPin size={18} />
          <span>{gpsError}</span>
        </div>
      )}

      {/* ---------------- Incoming requests ---------------- */}
      {openRequests.length > 0 && (
        <div style={{ marginBottom: 22 }}>
          {openRequests.map((booking) => {
            const distance =
              location != null
                ? haversineKm(
                    location.latitude,
                    location.longitude,
                    booking.pickup_latitude,
                    booking.pickup_longitude,
                  )
                : null;

            return (
              <div className="rq-request" key={booking.booking_id}>
                <span className="rq-request-tag">{t('drv.dash.reqTag')}</span>

                <div className="rq-kv" style={{ marginBottom: 16 }}>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqPat')}</div>
                    <div className="rq-kv-value">
                      {booking.patient_name}
                      {booking.age ? `, ${booking.age}` : ''}
                      {booking.gender ? ` · ${booking.gender}` : ''}
                    </div>
                  </div>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqEmg')}</div>
                    <div className="rq-kv-value">{booking.emergency_type ?? '--'}</div>
                  </div>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqCond')}</div>
                    <div className="rq-kv-value">
                      {booking.condition ?? '--'}
                      {booking.cpr_required === 'Yes' ? ` · ${t('drv.dash.reqCpr')}` : ''}
                    </div>
                  </div>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqDist')}</div>
                    <div className="rq-kv-value">
                      {distance != null ? formatDistance(distance) : t('drv.dash.reqDistCalc')}
                    </div>
                  </div>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqPickup')}</div>
                    <div className="rq-kv-value" style={{ fontSize: 13.5 }}>
                      {booking.pickup_address ??
                        formatCoords(booking.pickup_latitude, booking.pickup_longitude)}
                    </div>
                  </div>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqTime')}</div>
                    <div className="rq-kv-value">{relativeTime(booking.created_at)}</div>
                  </div>
                </div>

                {booking.notes && (
                  <p className="rq-muted" style={{ fontSize: 13, marginBottom: 16, lineHeight: 1.6 }}>
                    “{booking.notes}”
                  </p>
                )}

                <div className="rq-actions">
                  <button
                    className="rq-btn green"
                    style={{ flex: 1, minWidth: 180 }}
                    onClick={() => accept(booking.booking_id)}
                    disabled={busyOn === booking.booking_id}
                  >
                    {busyOn === booking.booking_id ? (
                      <Loader2 size={17} className="rq-spin" />
                    ) : (
                      <CheckCircle2 size={17} />
                    )}
                    {t('drv.dash.btnAccept')}
                  </button>
                  <button
                    className="rq-btn ghost"
                    onClick={() => reject(booking.booking_id)}
                    disabled={busyOn === booking.booking_id}
                  >
                    <XCircle size={17} /> {t('drv.dash.btnReject')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ---------------- Stats ---------------- */}
      <section className="driver-stats">
        <div className="driver-stat">
          <div className="stat-top">
            <div className="driver-stat-label">{t('drv.dash.statTrips')}</div>
            <div className="stat-icon">
              <Ambulance size={17} />
            </div>
          </div>
          <div className="driver-stat-value">{stats?.trips_today ?? '—'}</div>
          <div className="driver-stat-subtitle">{t('drv.dash.statTripsSub')}</div>
        </div>

        <div className="driver-stat">
          <div className="stat-top">
            <div className="driver-stat-label">{t('drv.dash.statResp')}</div>
            <div className="stat-icon">
              <Clock size={17} />
            </div>
          </div>
          <div className="driver-stat-value">
            {avgResponse
              ? `${String(Math.floor(avgResponse / 60)).padStart(2, '0')}:${String(avgResponse % 60).padStart(2, '0')}`
              : '--'}
          </div>
          <div className="driver-stat-subtitle">{t('drv.dash.statRespSub')}</div>
        </div>

        <div className="driver-stat">
          <div className="stat-top">
            <div className="driver-stat-label">{t('drv.dash.statRate')}</div>
            <div className="stat-icon">
              <Star size={17} />
            </div>
          </div>
          <div className="driver-stat-value">{stats?.rating ? `${stats.rating} ★` : '--'}</div>
          <div className="driver-stat-subtitle">{t('drv.dash.statRateSub')}</div>
        </div>

        <div className="driver-stat">
          <div className="stat-top">
            <div className="driver-stat-label">{t('drv.dash.statTotal')}</div>
            <div className="stat-icon">
              <Activity size={17} />
            </div>
          </div>
          <div className="driver-stat-value">{stats?.trips_total ?? '—'}</div>
          <div className="driver-stat-subtitle">{t('drv.dash.statTotalSub')}</div>
        </div>
      </section>

      {/* ---------------- Current emergency ---------------- */}
      <section className="driver-bottom-grid">
        <div className="driver-card status-card">
          <div className="section-label">{t('drv.dash.curStatus')}</div>
          <h2 className="section-title">{t('drv.dash.curTitle')}</h2>

          {activeBooking ? (
            <>
              <div className="rq-row" style={{ marginBottom: 14 }}>
                <StatusPill status={activeBooking.status} />
                <span className="rq-mono rq-muted">{activeBooking.booking_id}</span>
                {activeBooking.request_type === 'anonymous' && (
                  <span className="rq-pill" style={{ background: '#ef4444', fontSize: 10 }}>
                    ANONYMOUS
                  </span>
                )}
              </div>

              <div className="rq-kv" style={{ marginBottom: 18 }}>
                <div>
                  <div className="rq-kv-label">{t('drv.dash.reqPat')}</div>
                  <div className="rq-kv-value">
                    {activeBooking.patient_name || 'Emergency Patient'}
                    {activeBooking.age ? `, ${activeBooking.age}` : ''}
                  </div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('drv.dash.reqEmg')}</div>
                  <div className="rq-kv-value">{activeBooking.emergency_type ?? '--'}</div>
                </div>
                {(activeBooking.citizen_phone || activeBooking.contact_phone) && (
                  <div>
                    <div className="rq-kv-label">Contact</div>
                    <div className="rq-kv-value">
                      <a
                        href={`tel:${activeBooking.citizen_phone || activeBooking.contact_phone}`}
                        style={{ color: '#0284c7', textDecoration: 'none' }}
                      >
                        📞 {activeBooking.citizen_phone || activeBooking.contact_phone}
                      </a>
                    </div>
                  </div>
                )}
                <div>
                  <div className="rq-kv-label">{t('drv.dash.curDist')}</div>
                  <div className="rq-kv-value">{formatDistance(activeBooking.distance_km)}</div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('drv.dash.curEta')}</div>
                  <div className="rq-kv-value">{formatEta(activeBooking.eta_minutes)}</div>
                </div>
              </div>

              <Link className="rq-btn green" to="/driver/active">
                <Navigation size={17} /> {t('drv.dash.btnOpenAct')}
              </Link>
            </>
          ) : (
            <div className="status-empty">
              <div className="status-empty-icon">
                <CheckCircle2 size={27} />
              </div>
              <div className="status-empty-title">{t('drv.dash.noActTitle')}</div>
              <div className="status-empty-text">
                {isOnline
                  ? t('drv.dash.noActOnline')
                  : t('drv.dash.noActOffline')}
              </div>
            </div>
          )}
        </div>

        <div className="driver-card quick-card">
          <div className="section-label">{t('drv.dash.quickLabel')}</div>
          <h2 className="section-title">{t('drv.dash.quickTitle')}</h2>

          <div className="quick-actions" style={{ marginTop: 14 }}>
            <Link className="quick-action" to="/driver/requests">
              <div className="quick-action-icon">
                <Ambulance size={20} />
              </div>
              <div className="quick-action-text">
                <div className="quick-action-title">{t('drv.dash.qReqTitle')}</div>
                <div className="quick-action-subtitle">
                  {openRequests.length} {t('drv.dash.qReqSub')}
                </div>
              </div>
              <ArrowRight size={16} />
            </Link>

            <Link className="quick-action" to="/driver/location">
              <div className="quick-action-icon">
                <MapPin size={20} />
              </div>
              <div className="quick-action-text">
                <div className="quick-action-title">{t('drv.dash.qGpsTitle')}</div>
                <div className="quick-action-subtitle">
                  {gpsActive ? t('drv.dash.qGpsOn') : t('drv.dash.qGpsOff')}
                </div>
              </div>
              <ArrowRight size={16} />
            </Link>

            <Link className="quick-action" to="/driver/history">
              <div className="quick-action-icon">
                <Clock size={20} />
              </div>
              <div className="quick-action-text">
                <div className="quick-action-title">{t('drv.dash.qHistTitle')}</div>
                <div className="quick-action-subtitle">{stats?.trips_total ?? 0} {t('drv.dash.qHistSub')}</div>
              </div>
              <ArrowRight size={16} />
            </Link>
          </div>

          <p className="rq-muted" style={{ fontSize: 12.5, marginTop: 16 }}>
            {t('drv.dash.ambStat')} {user?.ambulance_number ?? '--'} · {t('drv.dash.status')} {statusLabel(driverStatus) ?? driverStatus}
          </p>
        </div>
      </section>
    </>
  );
}
