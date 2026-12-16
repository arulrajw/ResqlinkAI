/**
 * Citizen dashboard - live.
 *
 * Everything on this page comes from the centralized backend: the active
 * booking, its status, the assigned ambulance and the recent history. The
 * original layout (greeting, request banner, stats, history, first-aid card)
 * is preserved.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ambulance,
  ArrowRight,
  HeartPulse,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import LiveMap from '../../components/LiveMap';
import StatusPill from '../../components/StatusPill';
import apiService from '../../services/apiService';
import { selectActiveBooking, useStore } from '../../store/useStore';
import { useTranslation } from '../../i18n/useTranslation';
import type { Booking } from '../../types/emergency';
import {
  formatDate,
  formatDistance,
  formatEta,
  statusLabel,
} from '../../utils/geo';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export default function CitizenDashboard() {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const activeBooking = useStore(selectActiveBooking);
  const ambulanceLocations = useStore((s) => s.ambulanceLocations);
  const { t } = useTranslation();

  const [history, setHistory] = useState<Booking[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    apiService
      .getBookingHistory('citizen', user.id, 20)
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        /* the banner already reports backend problems */
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, activeBooking?.status]);

  const assignedDriverId = activeBooking?.driver_id ?? null;
  const ambulanceFix = assignedDriverId ? ambulanceLocations[assignedDriverId] : undefined;

  const thisMonth = useMemo(() => {
    const now = new Date();
    return history.filter((b) => {
      if (!b.created_at) return false;
      const created = new Date(`${b.created_at}Z`);
      return created.getMonth() === now.getMonth() && created.getFullYear() === now.getFullYear();
    }).length;
  }, [history]);

  const avgResponse = useMemo(() => {
    const samples = history
      .filter((b) => b.created_at && b.accepted_at)
      .map((b) => (new Date(`${b.accepted_at}Z`).getTime() - new Date(`${b.created_at}Z`).getTime()) / 1000);
    if (samples.length === 0) return null;
    const seconds = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }, [history]);

  return (
    <>
      <BackendBanner />

      <section className="greeting">
        <div>
          <div className="eyebrow">CITIZEN PORTAL</div>
          <h1>
            {greeting()}, {user?.name?.split(' ')[0] ?? 'Citizen'} 👋
          </h1>
          <p>{t('cit.dash.subtitle')}</p>
        </div>

        <div className="secure-badge">
          <ShieldCheck size={18} />
          {t('cit.dash.secure')}
        </div>
      </section>

      {/* ---------------- Active booking ---------------- */}
      {activeBooking ? (
        <div className="rq-card" style={{ marginBottom: 22 }}>
          <div className="rq-card-head">
            <div>
              <h2 className="rq-card-title">
                {activeBooking.status === 'REQUESTED' ? t('cit.dash.active.searching') : t('cit.dash.active.assigned')}
              </h2>
              <p className="rq-card-sub">
                {t('cit.dash.active.booking')} <span className="rq-mono">{activeBooking.booking_id}</span> · {t('cit.dash.active.requested')}{' '}
                {formatDate(activeBooking.created_at)}
              </p>
            </div>
            <StatusPill status={activeBooking.status} />
          </div>

          {activeBooking.status === 'REQUESTED' ? (
            <p className="rq-muted" style={{ fontSize: 14, lineHeight: 1.6, margin: '0 0 18px' }}>
              {t('cit.dash.active.desc')}
            </p>
          ) : (
            <div className="rq-kv" style={{ marginBottom: 18 }}>
              <div>
                <div className="rq-kv-label">{t('cit.dash.active.ambNum')}</div>
                <div className="rq-kv-value">{activeBooking.ambulance_number ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('cit.dash.active.drvName')}</div>
                <div className="rq-kv-value">{activeBooking.driver?.driver_name ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('cit.dash.active.ambType')}</div>
                <div className="rq-kv-value">{activeBooking.driver?.ambulance_type ?? '--'}</div>
              </div>
              <div>
                <div className="rq-kv-label">{t('cit.dash.active.status')}</div>
                <div className="rq-kv-value">{statusLabel(activeBooking.status)}</div>
              </div>
            </div>
          )}

          <div className="rq-metrics">
            <div className="rq-metric">
              <div className="rq-metric-label">{t('cit.dash.active.dist')}</div>
              <div className="rq-metric-value">{formatDistance(activeBooking.distance_km)}</div>
            </div>
            <div className="rq-metric">
              <div className="rq-metric-label">{t('cit.dash.active.eta')}</div>
              <div className="rq-metric-value" style={{ fontSize: activeBooking.eta_minutes == null ? 15 : 22 }}>
                {formatEta(activeBooking.eta_minutes)}
              </div>
            </div>
            <div className="rq-metric">
              <div className="rq-metric-label">{t('cit.dash.active.patient')}</div>
              <div className="rq-metric-value" style={{ fontSize: 17 }}>{activeBooking.patient_name}</div>
            </div>
          </div>

          <LiveMap
            height={300}
            pickup={{
              latitude: activeBooking.pickup_latitude,
              longitude: activeBooking.pickup_longitude,
              label: 'Your pickup location',
            }}
            ambulance={
              ambulanceFix
                ? {
                    latitude: ambulanceFix.latitude,
                    longitude: ambulanceFix.longitude,
                    heading: ambulanceFix.heading,
                    label: `${activeBooking.ambulance_number ?? 'Ambulance'} · ${activeBooking.driver?.driver_name ?? ''}`,
                  }
                : null
            }
            hospital={
              activeBooking.hospital?.latitude != null
                ? {
                    latitude: activeBooking.hospital.latitude,
                    longitude: activeBooking.hospital.longitude!,
                    label: activeBooking.hospital.name,
                  }
                : null
            }
            showHospitalRoute={['PATIENT_PICKED_UP', 'AT_HOSPITAL'].includes(activeBooking.status)}
          />

          {!ambulanceFix && activeBooking.driver_id && (
            <p className="rq-muted" style={{ fontSize: 12.5, marginTop: 10 }}>
              {t('cit.dash.active.waitGps')}
            </p>
          )}

          <div className="rq-actions" style={{ marginTop: 18 }}>
            <button className="rq-btn primary" onClick={() => navigate('/citizen/track')}>
              <MapPin size={17} /> {t('cit.dash.active.btnTrack')}
            </button>
            {activeBooking.driver?.phone && (
              <a className="rq-btn ghost" href={`tel:${activeBooking.driver.phone}`}>
                <Phone size={17} /> {t('cit.dash.active.btnCall')}
              </a>
            )}
          </div>
        </div>
      ) : (
        <section className="request-banner">
          <div className="request-left">
            <div className="ambulance-icon-box">
              <Ambulance size={39} strokeWidth={2} />
            </div>
            <div>
              <h2 className="request-title">{t('cit.dash.req.title')}</h2>
              <p className="request-description">
                {t('cit.dash.req.desc')}
              </p>
            </div>
          </div>

          <Link className="request-button" to="/citizen/request">
            {t('cit.dash.req.btn')}
            <ArrowRight size={17} />
          </Link>
        </section>
      )}

      {/* ---------------- Stats ---------------- */}
      <section className="stats">
        <div className="stat">
          <div className="stat-label">{t('cit.dash.stat.total')}</div>
          <div className="stat-value">{loadingHistory ? '—' : history.length}</div>
          <div className="stat-subtitle">{t('cit.dash.stat.allTime')}</div>
        </div>

        <div className="stat">
          <div className="stat-label">{t('cit.dash.stat.month')}</div>
          <div className="stat-value">{loadingHistory ? '—' : thisMonth}</div>
          <div className="stat-subtitle">{t('cit.dash.stat.reqs')}</div>
        </div>

        <div className="stat">
          <div className="stat-label">{t('cit.dash.stat.avg')}</div>
          <div className="stat-value">{avgResponse ?? '--'}</div>
          <div className="stat-subtitle">{t('cit.dash.stat.reqToAcc')}</div>
        </div>
      </section>

      {/* ---------------- History + first aid ---------------- */}
      <section className="bottom-grid">
        <div className="card history-card">
          <div className="card-header">
            <div>
              <div className="recent-label">{t('cit.dash.hist.label')}</div>
              <h2 className="card-title">{t('cit.dash.hist.title')}</h2>
            </div>
            <Link className="view-all" to="/citizen/history">
              {t('cit.dash.hist.viewAll')}
              <ArrowRight size={15} />
            </Link>
          </div>

          {loadingHistory ? (
            <p className="rq-muted" style={{ fontSize: 13 }}>{t('cit.dash.hist.loading')}</p>
          ) : history.length === 0 ? (
            <div className="rq-empty" style={{ padding: '30px 10px' }}>
              <div className="rq-empty-icon">
                <Ambulance size={26} />
              </div>
              <div className="rq-empty-title">{t('cit.dash.hist.emptyTitle')}</div>
              <div className="rq-empty-text">
                {t('cit.dash.hist.emptyText')}
              </div>
            </div>
          ) : (
            history.slice(0, 3).map((booking) => (
              <div className="history-row" key={booking.booking_id}>
                <div className={`history-icon ${booking.status === 'CANCELLED' ? 'cancelled' : ''}`}>
                  <Ambulance size={21} />
                </div>
                <div className="history-name">{booking.patient_name}</div>
                <div className="history-date">{formatDate(booking.created_at)}</div>
                <div>
                  <span className={`status ${booking.status === 'CANCELLED' ? 'cancelled' : 'completed'}`}>
                    {booking.status === 'CANCELLED' ? 'Cancelled' : 'Completed'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="card firstaid-card">
          <div className="firstaid-icon">
            <HeartPulse size={24} />
          </div>
          <div className="firstaid-label">{t('cit.dash.edu.label')}</div>
          <h2 className="firstaid-title">{t('cit.dash.edu.title')}</h2>
          <p className="firstaid-description">
            {t('cit.dash.edu.desc')}
          </p>
          <Link className="guide-button" to="/citizen/firstaid">
            {t('cit.dash.edu.btn')}
            <ArrowRight size={15} />
          </Link>
          <div className="firstaid-decoration">
            <HeartPulse size={170} strokeWidth={1} />
          </div>
        </div>
      </section>
    </>
  );
}
