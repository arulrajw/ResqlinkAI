/**
 * Hospital dashboard - live.
 *
 * This is not a static duplicate of the other dashboards: every figure comes
 * from /api/hospitals/{id}/summary plus the realtime WebSocket feed, so
 * incoming ambulances appear without a refresh.
 */

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ambulance,
  ArrowRight,
  BedDouble,
  Clock3,
  Hospital as HospitalIcon,
  Loader2,
  Siren,
  ShieldCheck,
  Users,
} from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import LiveMap from '../../components/LiveMap';
import StatusPill from '../../components/StatusPill';
import apiService from '../../services/apiService';
import { selectLiveBookings, useStore } from '../../store/useStore';
import type { Hospital } from '../../types/emergency';
import { formatDistance, formatEta, relativeTime, statusLabel } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

function greeting(t: any): string {
  const hour = new Date().getHours();
  if (hour < 12) return t('hosp.dash.greet.morn');
  if (hour < 17) return t('hosp.dash.greet.aft');
  return t('hosp.dash.greet.eve');
}

export default function HospitalDashboard() {
  const user = useStore((s) => s.user);
  const liveBookings = useStore(selectLiveBookings);
  const ambulanceLocations = useStore((s) => s.ambulanceLocations);
  const hospitals = useStore((s) => s.hospitals);
  const setHospitals = useStore((s) => s.setHospitals);

  const [hospital, setHospital] = useState<Hospital | null>(null);
  const [counts, setCounts] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();

  const loadSummary = useCallback(async () => {
    if (!user) return;
    try {
      const record = hospitals[0] ?? (await apiService.getHospitalForUser(user.id));
      setHospital(record);
      if (hospitals.length === 0) setHospitals([record]);
      const summary = await apiService.getHospitalSummary(record.id);
      setHospital(summary.hospital);
      setCounts(summary.counts);
    } catch {
      /* the banner reports backend problems */
    } finally {
      setLoading(false);
    }
  }, [user, hospitals, setHospitals]);

  useEffect(() => {
    void loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Recompute counters whenever the realtime feed changes something.
  useEffect(() => {
    if (!hospital) return;
    apiService
      .getHospitalSummary(hospital.id)
      .then((summary) => {
        setHospital(summary.hospital);
        setCounts(summary.counts);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveBookings.length, liveBookings.map((b) => b.status).join(',')]);

  const incoming = liveBookings.filter((b) =>
    ['ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'PATIENT_PICKED_UP'].includes(b.status),
  );
  const waiting = liveBookings.filter((b) => b.status === 'REQUESTED');
  const arrived = liveBookings.filter((b) => b.status === 'AT_HOSPITAL');

  // Hoisted so the map props below index by a plain string rather than a
  // possibly-null driver_id.
  const lead = incoming[0] ?? null;
  const leadDriverId = lead?.driver_id ?? null;
  const leadFix = leadDriverId ? ambulanceLocations[leadDriverId] : undefined;

  const fleet = Object.entries(ambulanceLocations).map(([driverId, fix]) => ({
    id: driverId,
    latitude: fix.latitude,
    longitude: fix.longitude,
    label: driverId,
  }));

  return (
    <>
      <BackendBanner />

      <section className="greeting-row">
        <div>
          <div className="eyebrow">{(hospital?.name ?? t('hosp.dash.portal')).toUpperCase()}</div>
          <h1 className="greeting-title">{greeting(t)} 👋</h1>
          <p className="greeting-subtitle">
            {t('hosp.dash.sub')}
          </p>
        </div>
        <div className="trusted-badge">
          <ShieldCheck size={18} className="trusted-icon" />
          {t('hosp.dash.trusted')}
        </div>
      </section>

      {/* ---------------- Incoming alert ---------------- */}
      {incoming.length > 0 && (
        <div className="rq-request" style={{ borderColor: '#93c5fd', background: 'linear-gradient(180deg,#eff6ff 0%,#fff 65%)' }}>
          <span className="rq-request-tag" style={{ background: '#1d4ed8' }}>
            {t('hosp.dash.incTag')}
          </span>

          <div className="rq-stack">
            {incoming.map((booking) => (
              <div key={booking.booking_id} className="rq-kv" style={{ paddingBottom: 12, borderBottom: '1px solid #e2e8f0' }}>
                <div>
                  <div className="rq-kv-label">{t('hosp.dash.incPat')}</div>
                  <div className="rq-kv-value">
                    {booking.patient_name}
                    {booking.age ? `, ${booking.age}` : ''}
                  </div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('hosp.dash.incAmb')}</div>
                  <div className="rq-kv-value">{booking.ambulance_number ?? '--'}</div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('hosp.dash.incEmg')}</div>
                  <div className="rq-kv-value">{booking.emergency_type ?? '--'}</div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('hosp.dash.incStat')}</div>
                  <div className="rq-kv-value">
                    <StatusPill status={booking.status} />
                  </div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('hosp.dash.incDist')}</div>
                  <div className="rq-kv-value">{formatDistance(booking.hospital_distance_km)}</div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('hosp.dash.incEta')}</div>
                  <div className="rq-kv-value">{formatEta(booking.eta_minutes)}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="rq-actions" style={{ marginTop: 16 }}>
            <Link className="rq-btn blue" to="/hospital/incoming">
              <Ambulance size={17} /> {t('hosp.dash.btnMan')}
            </Link>
            <Link className="rq-btn ghost" to="/hospital/tracking">
              {t('hosp.dash.btnTrack')} <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      )}

      {/* ---------------- Assistance banner ---------------- */}
      <section className="assistance-banner">
        <div className="assistance-left">
          <div className="assistance-icon">
            <HospitalIcon size={37} />
          </div>
          <div>
            <h2 className="assistance-title">{t('hosp.dash.astTitle')}</h2>
            <p className="assistance-description">
              {t('hosp.dash.astDesc')}
            </p>
          </div>
        </div>
        <Link className="assistance-button" to="/hospital/emergency">
          <Siren size={18} />
          {t('hosp.dash.btnEmgMan')}
          <ArrowRight size={17} />
        </Link>
      </section>

      {/* ---------------- Stats ---------------- */}
      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <Ambulance size={25} />
          </div>
          <div>
            <div className="stat-label">{t('hosp.dash.statInc')}</div>
            <div className="stat-number">{loading ? '—' : incoming.length}</div>
            <div className="stat-subtitle">{t('hosp.dash.statIncSub')}</div>
          </div>
        </div>

        <div className="stat-card wait">
          <div className="stat-icon">
            <Clock3 size={25} />
          </div>
          <div>
            <div className="stat-label">{t('hosp.dash.statWait')}</div>
            <div className="stat-number">{loading ? '—' : waiting.length}</div>
            <div className="stat-subtitle">{t('hosp.dash.statWaitSub')}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <Users size={25} />
          </div>
          <div>
            <div className="stat-label">{t('hosp.dash.statAt')}</div>
            <div className="stat-number">{loading ? '—' : arrived.length}</div>
            <div className="stat-subtitle">{t('hosp.dash.statAtSub')}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <BedDouble size={25} />
          </div>
          <div>
            <div className="stat-label">{t('hosp.dash.statBeds')}</div>
            <div className="stat-number">{hospital ? hospital.available_beds : '—'}</div>
            <div className="stat-subtitle">
              {hospital ? `${hospital.available_icu_beds} ${t('hosp.dash.statIcu')}` : t('hosp.dash.loading')}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- Map + active cases ---------------- */}
      <div className="rq-card">
        <div className="rq-card-head">
          <div>
            <h2 className="rq-card-title">{t('hosp.dash.mapTitle')}</h2>
            <p className="rq-card-sub">
              {t('hosp.dash.mapSub')}
            </p>
          </div>
          <Link className="view-all" to="/hospital/tracking">
            {t('hosp.dash.viewAll')} <ArrowRight size={15} />
          </Link>
        </div>

        <LiveMap
          height={340}
          routeColor="#1d4ed8"
          pickup={
            lead
              ? {
                  latitude: lead.pickup_latitude,
                  longitude: lead.pickup_longitude,
                  label: `${t('hosp.dash.mapPickup')} · ${lead.patient_name}`,
                }
              : null
          }
          ambulance={
            leadFix
              ? {
                  latitude: leadFix.latitude,
                  longitude: leadFix.longitude,
                  heading: leadFix.heading,
                  label: lead?.ambulance_number ?? t('hosp.dash.incAmb'),
                }
              : null
          }
          hospital={
            hospital?.latitude != null
              ? { latitude: hospital.latitude, longitude: hospital.longitude!, label: hospital.name }
              : null
          }
          fleet={fleet.filter((f) => f.id !== leadDriverId)}
          showHospitalRoute
        />
      </div>

      <div className="rq-card">
        <div className="rq-card-head">
          <h2 className="rq-card-title">{t('hosp.dash.actTitle')}</h2>
          <Link className="view-all" to="/hospital/patients">
            {t('hosp.dash.actSub')} <ArrowRight size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="rq-empty">
            <Loader2 size={26} className="rq-spin" />
          </div>
        ) : liveBookings.length === 0 ? (
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <Ambulance size={26} />
            </div>
            <div className="rq-empty-title">{t('hosp.dash.emptyActTitle')}</div>
            <div className="rq-empty-text">
              {t('hosp.dash.emptyActText')}
            </div>
          </div>
        ) : (
          <div className="rq-table-wrap">
            <table className="rq-table">
              <thead>
                <tr>
                  <th>{t('hosp.dash.thBook')}</th>
                  <th>{t('hosp.dash.thPat')}</th>
                  <th>{t('hosp.dash.thEmg')}</th>
                  <th>{t('hosp.dash.thAmb')}</th>
                  <th>{t('hosp.dash.thStat')}</th>
                  <th>{t('hosp.dash.thEta')}</th>
                  <th>{t('hosp.dash.thUpd')}</th>
                </tr>
              </thead>
              <tbody>
                {liveBookings.map((booking) => (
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
                        {booking.driver?.driver_name ?? t('hosp.dash.unassig')}
                      </div>
                    </td>
                    <td>
                      <StatusPill status={booking.status} />
                    </td>
                    <td>{formatEta(booking.eta_minutes)}</td>
                    <td className="rq-muted">{relativeTime(booking.updated_at)}</td>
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
