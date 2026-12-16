/** The driver's live queue of open emergency requests on the network. */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ambulance, CheckCircle2, Loader2, XCircle } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import LiveMap from '../../components/LiveMap';
import apiService, { ApiError } from '../../services/apiService';
import { selectOpenRequests, useStore } from '../../store/useStore';
import { formatCoords, formatDistance, haversineKm, relativeTime } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

export default function DriverRequests() {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const requests = useStore(selectOpenRequests);
  const myLocation = useStore((s) => s.myLocation);
  const driverStatus = useStore((s) => s.driverStatus);
  const upsertBooking = useStore((s) => s.upsertBooking);
  const removeBooking = useStore((s) => s.removeBooking);
  const setActiveBookingId = useStore((s) => s.setActiveBookingId);
  const setDriverStatus = useStore((s) => s.setDriverStatus);
  const pushToast = useStore((s) => s.pushToast);
  const { t } = useTranslation();

  const [busyOn, setBusyOn] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const accept = async (bookingId: string) => {
    if (!user) return;
    setBusyOn(bookingId);
    try {
      const booking = await apiService.acceptBooking(bookingId, user.id);
      upsertBooking(booking);
      setActiveBookingId(booking.booking_id);
      setDriverStatus('BUSY');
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

  const focused = requests.find((r) => r.booking_id === selected) ?? requests[0];

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('drv.req.title')}</h1>
      <p className="rq-page-sub">
        {t('drv.req.sub')}
      </p>

      {driverStatus === 'OFFLINE' && (
        <div className="rq-banner warning">
          <Ambulance size={18} />
          <span>{t('drv.req.warnOff')}</span>
        </div>
      )}

      {requests.length === 0 ? (
        <div className="rq-card">
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <CheckCircle2 size={26} />
            </div>
            <div className="rq-empty-title">{t('drv.req.emptyTitle')}</div>
            <div className="rq-empty-text">
              {t('drv.req.emptyText')}
            </div>
          </div>
        </div>
      ) : (
        <>
          {focused && (
            <div className="rq-card" style={{ marginBottom: 18 }}>
              <h2 className="rq-card-title" style={{ marginBottom: 14 }}>{t('drv.req.mapTitle')}</h2>
              <LiveMap
                height={280}
                routeColor="#10b981"
                pickup={{
                  latitude: focused.pickup_latitude,
                  longitude: focused.pickup_longitude,
                  label: focused.pickup_address ?? t('drv.act.patPickup'),
                }}
                ambulance={
                  myLocation
                    ? {
                        latitude: myLocation.latitude,
                        longitude: myLocation.longitude,
                        heading: myLocation.heading,
                        label: t('drv.act.yourAmb'),
                      }
                    : null
                }
              />
            </div>
          )}

          {requests.map((booking) => {
            const distance = myLocation
              ? haversineKm(
                  myLocation.latitude,
                  myLocation.longitude,
                  booking.pickup_latitude,
                  booking.pickup_longitude,
                )
              : null;

            return (
              <div
                className="rq-request"
                key={booking.booking_id}
                onMouseEnter={() => setSelected(booking.booking_id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="rq-request-tag" style={{ margin: 0, background: booking.request_type === 'anonymous' ? '#fee2e2' : undefined, color: booking.request_type === 'anonymous' ? '#b91c1c' : undefined }}>
                      {booking.request_type === 'anonymous' ? '🚨 ANONYMOUS SOS' : t('drv.dash.reqTag')}
                    </span>
                    {booking.request_type === 'anonymous' && (
                      <span className="rq-pill" style={{ background: '#ef4444', fontSize: 10 }}>
                        DIRECT REQUEST
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, color: '#64748b' }}>TRACKING ID:</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: 900, color: '#0f172a', background: '#f1f5f9', padding: '3px 8px', borderRadius: 6, fontSize: 12 }}>
                      {booking.booking_id}
                    </span>
                  </div>
                </div>

                <div className="rq-kv" style={{ marginBottom: 16 }}>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqPat')}</div>
                    <div className="rq-kv-value">
                      {booking.patient_name || 'Emergency Patient'}
                      {booking.age ? `, ${booking.age}` : ''}
                    </div>
                  </div>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqEmg')}</div>
                    <div className="rq-kv-value">{booking.emergency_type ?? '--'}</div>
                  </div>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqCond')}</div>
                    <div className="rq-kv-value">{booking.condition ?? '--'}</div>
                  </div>
                  <div>
                    <div className="rq-kv-label">Contact Number</div>
                    <div className="rq-kv-value">
                      {booking.citizen_phone || booking.contact_phone ? (
                        <a
                          href={`tel:${booking.citizen_phone || booking.contact_phone}`}
                          style={{ color: '#0284c7', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          📞 {booking.citizen_phone || booking.contact_phone}
                        </a>
                      ) : (
                        '--'
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="rq-kv-label">{t('drv.dash.reqDist')}</div>
                    <div className="rq-kv-value">
                      {distance != null ? formatDistance(distance) : t('drv.req.enableGps')}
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
                  {(booking.number_of_patients ?? 1) > 1 && (
                    <div>
                      <div className="rq-kv-label">Patients</div>
                      <div className="rq-kv-value">{booking.number_of_patients} patients</div>
                    </div>
                  )}
                </div>

                <div className="rq-actions">
                  <button
                    className="rq-btn green"
                    style={{ flex: 1, minWidth: 180 }}
                    onClick={() => accept(booking.booking_id)}
                    disabled={busyOn === booking.booking_id || driverStatus === 'OFFLINE'}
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
                    onClick={async () => {
                      if (!user) return;
                      setBusyOn(booking.booking_id);
                      try {
                        await apiService.rejectBooking(booking.booking_id, user.id);
                        removeBooking(booking.booking_id);
                      } catch (error) {
                        removeBooking(booking.booking_id); // Remove locally even if backend fails
                      } finally {
                        setBusyOn(null);
                      }
                    }}
                    disabled={busyOn === booking.booking_id}
                  >
                    <XCircle size={17} /> {t('drv.dash.btnReject')}
                  </button>
                </div>
              </div>
            );
          })}
        </>
      )}
    </>
  );
}
