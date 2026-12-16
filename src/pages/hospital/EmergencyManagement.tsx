/**
 * Emergency management.
 *
 * Bed capacity and per-case status control. Anything changed here is written to
 * the centralized database and broadcast to the citizen and driver dashboards.
 */

import { useEffect, useState } from 'react';
import { BedDouble, Loader2, Save, Siren } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import StatusPill from '../../components/StatusPill';
import apiService, { ApiError } from '../../services/apiService';
import { selectLiveBookings, useStore } from '../../store/useStore';
import type { Hospital } from '../../types/emergency';
import { HOSPITAL_STATE_LABELS } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';

const STATES = ['PENDING', 'READY', 'RECEIVING_PATIENT', 'PATIENT_ARRIVED', 'COMPLETED'];

export default function EmergencyManagement() {
  const user = useStore((s) => s.user);
  const bookings = useStore(selectLiveBookings);
  const upsertBooking = useStore((s) => s.upsertBooking);
  const pushToast = useStore((s) => s.pushToast);
  const { t } = useTranslation();

  const [hospital, setHospital] = useState<Hospital | null>(null);
  const [beds, setBeds] = useState('');
  const [icu, setIcu] = useState('');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    apiService
      .getHospitalForUser(user.id)
      .then((record) => {
        setHospital(record);
        setBeds(String(record.available_beds));
        setIcu(String(record.available_icu_beds));
      })
      .catch(() => undefined);
  }, [user]);

  const saveCapacity = async () => {
    if (!hospital) return;
    setSaving(true);
    try {
      const updated = await apiService.updateHospital(hospital.id, {
        available_beds: Number(beds) || 0,
        available_icu_beds: Number(icu) || 0,
      });
      setHospital(updated);
      pushToast({ tone: 'success', title: 'Capacity updated', message: `${updated.available_beds} beds free` });
    } catch (error) {
      pushToast({
        tone: 'error',
        title: 'Could not save',
        message: error instanceof ApiError ? error.message : 'Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const setState = async (bookingId: string, state: string) => {
    setBusy(bookingId);
    try {
      const updated = await apiService.updateHospitalState(bookingId, state, hospital?.id);
      upsertBooking(updated);
    } catch (error) {
      pushToast({
        tone: 'error',
        title: 'Update failed',
        message: error instanceof ApiError ? error.message : 'Please try again.',
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('hosp.emg.title')}</h1>
      <p className="rq-page-sub">{t('hosp.emg.sub')}</p>

      <div className="rq-card">
        <div className="rq-card-head">
          <div>
            <h2 className="rq-card-title">{t('hosp.emg.bedCap')}</h2>
            <p className="rq-card-sub">
              {hospital
                ? `${hospital.name} · ${hospital.total_beds} ${t('hosp.emg.totalBeds')}, ${hospital.icu_beds} ${t('hosp.emg.icuBeds')}`
                : t('hosp.emg.loading')}
            </p>
          </div>
          <BedDouble size={22} className="rq-muted" />
        </div>

        <div className="rq-grid-2">
          <div className="rq-field">
            <label className="rq-label">{t('hosp.emg.availGen')}</label>
            <input
              className="rq-input"
              type="number"
              min={0}
              max={hospital?.total_beds ?? 999}
              value={beds}
              onChange={(e) => setBeds(e.target.value)}
            />
          </div>
          <div className="rq-field">
            <label className="rq-label">{t('hosp.emg.availIcu')}</label>
            <input
              className="rq-input"
              type="number"
              min={0}
              max={hospital?.icu_beds ?? 999}
              value={icu}
              onChange={(e) => setIcu(e.target.value)}
            />
          </div>
        </div>

        <button className="rq-btn blue" onClick={saveCapacity} disabled={saving || !hospital}>
          {saving ? <Loader2 size={17} className="rq-spin" /> : <Save size={17} />}
          {t('hosp.emg.btnSave')}
        </button>
      </div>

      <div className="rq-card">
        <h2 className="rq-card-title">{t('hosp.emg.actCases')}</h2>
        <p className="rq-card-sub">
          {t('hosp.emg.actSub')}
        </p>

        {bookings.length === 0 ? (
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <Siren size={26} />
            </div>
            <div className="rq-empty-title">{t('hosp.emg.emptyTitle')}</div>
            <div className="rq-empty-text">{t('hosp.emg.emptyText')}</div>
          </div>
        ) : (
          <div className="rq-stack" style={{ marginTop: 16 }}>
            {bookings.map((booking) => (
              <div
                key={booking.booking_id}
                style={{ border: '1px solid #e8eef7', borderRadius: 14, padding: 18 }}
              >
                <div className="rq-row" style={{ marginBottom: 14 }}>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div className="rq-kv-value">
                      {booking.patient_name} · {booking.emergency_type ?? t('hosp.emg.emgFallback')}
                    </div>
                    <div className="rq-muted rq-mono" style={{ fontSize: 12, marginTop: 3 }}>
                      {booking.booking_id} · {booking.ambulance_number ?? t('hosp.emg.unassig')}
                    </div>
                  </div>
                  <StatusPill status={booking.status} />
                </div>

                <div className="rq-kv-label">{t('hosp.emg.hospPrep')}</div>
                <div className="rq-chips" style={{ marginTop: 8 }}>
                  {STATES.map((state) => (
                    <button
                      key={state}
                      className={`rq-chip ${booking.hospital_state === state ? 'selected' : ''}`}
                      onClick={() => setState(booking.booking_id, state)}
                      disabled={busy === booking.booking_id}
                    >
                      {HOSPITAL_STATE_LABELS[state] ?? state}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
