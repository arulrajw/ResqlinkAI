/**
 * Citizen "Book Ambulance" form.
 *
 * Three steps: patient details -> emergency details -> confirm location.
 * Location comes from navigator.geolocation.getCurrentPosition() and can be
 * adjusted by tapping the 2D Leaflet map. Submitting POSTs to /api/bookings on
 * the centralized backend, which immediately notifies every driver dashboard.
 */

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CheckCircle2, ChevronLeft, Crosshair, Loader2, MapPin } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import apiService, { ApiError } from '../../services/apiService';
import { getCurrentLocation } from '../../hooks/useDriverGPS';
import { useStore } from '../../store/useStore';
import { formatCoords } from '../../utils/geo';
import { useTranslation, type TranslationKey } from '../../i18n/useTranslation';

// We keep the keys as the literal values to send to backend, but we map them to translation keys
const EMERGENCY_TYPES: { value: string; key: TranslationKey }[] = [
  { value: 'Cardiac Emergency', key: 'cit.req.type.cardiac' },
  { value: 'Accident / Trauma', key: 'cit.req.type.trauma' },
  { value: 'Breathing Difficulty', key: 'cit.req.type.breath' },
  { value: 'Unconscious', key: 'cit.req.type.unconscious' },
  { value: 'Stroke', key: 'cit.req.type.stroke' },
  { value: 'Pregnancy / Labour', key: 'cit.req.type.pregnancy' },
  { value: 'Severe Bleeding', key: 'cit.req.type.bleeding' },
  { value: 'Other Medical Emergency', key: 'cit.req.type.other' },
];

const CONDITIONS: { value: string; key: TranslationKey }[] = [
  { value: 'Critical', key: 'cit.req.cond.critical' },
  { value: 'Serious', key: 'cit.req.cond.serious' },
  { value: 'Moderate', key: 'cit.req.cond.moderate' },
  { value: 'Stable', key: 'cit.req.cond.stable' }
];

const REQUIREMENTS: { value: string; key: TranslationKey }[] = [
  { value: 'Oxygen Required', key: 'cit.req.req.oxygen' },
  { value: 'Stretcher Required', key: 'cit.req.req.stretcher' },
  { value: 'ICU Ambulance Required', key: 'cit.req.req.icu' },
  { value: 'Wheelchair Required', key: 'cit.req.req.wheelchair' },
  { value: 'Neonatal Support', key: 'cit.req.req.neonatal' },
];

const pickIcon = L.divIcon({
  className: '',
  html: `<div style="width:34px;height:34px;background:#ef3035;border-radius:50% 50% 50% 0;
    transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;
    border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.35);">
    <span style="transform:rotate(45deg);font-size:15px;">📍</span></div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 34],
});

function ClickToSet({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

/** Keeps the map centred on the chosen point without remounting it. */
function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMapEvents({});
  useEffect(() => {
    map.setView([lat, lng], map.getZoom(), { animate: true });
  }, [lat, lng, map]);
  return null;
}

export default function PatientForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const savedPatient = location.state?.patient;

  const user = useStore((s) => s.user);
  const setActiveBookingId = useStore((s) => s.setActiveBookingId);
  const upsertBooking = useStore((s) => s.upsertBooking);
  const pushToast = useStore((s) => s.pushToast);

  const [step, setStep] = useState(savedPatient ? 2 : 1);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const { t } = useTranslation();

  const [form, setForm] = useState({
    patient_name: savedPatient?.name || '',
    age: savedPatient?.age || '',
    gender: savedPatient?.gender || 'Male',
    cpr_required: 'Not Sure',
    condition: savedPatient?.condition || 'Critical',
    emergency_type: EMERGENCY_TYPES[0]!.value,
    special_requirements: [] as string[],
    notes: savedPatient?.notes || '',
    pickup_address: '',
  });

  // Pollachi as the map's starting view until the real fix arrives.
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);

  const locate = async () => {
    setLocating(true);
    setLocationError(null);
    try {
      const fix = await getCurrentLocation();
      setPosition({ lat: fix.latitude, lng: fix.longitude });
    } catch (err) {
      setLocationError(err instanceof Error ? err.message : 'Unable to determine your location.');
      setPosition((current) => current ?? { lat: 10.6589, lng: 77.0085 });
    } finally {
      setLocating(false);
    }
  };

  // Ask for the location as soon as the page opens so it is ready by step 3.
  useEffect(() => {
    void locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (patch: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...patch }));

  const toggleRequirement = (requirement: string) =>
    setForm((prev) => ({
      ...prev,
      special_requirements: prev.special_requirements.includes(requirement)
        ? prev.special_requirements.filter((r) => r !== requirement)
        : [...prev.special_requirements, requirement],
    }));

  const validateStep1 = (): boolean => {
    if (!form.patient_name.trim()) {
      setError('Please enter the patient name.');
      return false;
    }
    const age = Number(form.age);
    if (!form.age || Number.isNaN(age) || age < 0 || age > 130) {
      setError('Please enter a valid age.');
      return false;
    }
    setError(null);
    return true;
  };

  const next = () => {
    if (step === 1 && !validateStep1()) return;
    setError(null);
    setStep((s) => Math.min(3, s + 1));
  };

  const submit = async () => {
    if (!user) {
      setError('Your session has expired. Please log in again.');
      return;
    }
    if (!position) {
      setError('A pickup location is required. Allow location access or tap the map.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const booking = await apiService.createBooking({
        citizen_id: user.id,
        patient_name: form.patient_name.trim(),
        age: Number(form.age) || null,
        gender: form.gender,
        emergency_type: form.emergency_type,
        condition: form.condition,
        cpr_required: form.cpr_required,
        special_requirements: form.special_requirements,
        notes: form.notes.trim() || null,
        pickup_latitude: position.lat,
        pickup_longitude: position.lng,
        pickup_address: form.pickup_address.trim() || formatCoords(position.lat, position.lng),
      });

      upsertBooking(booking);
      setActiveBookingId(booking.booking_id);
      pushToast({
        tone: 'success',
        title: 'Ambulance requested',
        message: `Booking ${booking.booking_id} sent to nearby ambulances.`,
      });
      navigate('/citizen/track');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not create the booking. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <BackendBanner />

      <div className="rq-card">
        <div className="rq-card-head">
          <div className="rq-row">
            <button
              className="rq-btn ghost"
              style={{ padding: '9px 12px' }}
              onClick={() => (step === 1 ? navigate('/citizen/dashboard') : setStep(step - 1))}
            >
              <ChevronLeft size={18} />
            </button>
            <div>
              <h2 className="rq-card-title">{step === 1 ? t('cit.req.step1.title') : step === 2 ? t('cit.req.step2.title') : t('cit.req.step3.title')}</h2>
              <p className="rq-card-sub">{t('cit.req.stepOf')} {step} / 3</p>
            </div>
          </div>
        </div>

        {error && <div className="rq-banner error">{error}</div>}

        {/* ---------------- Step 1 ---------------- */}
        {step === 1 && (
          <div>
            <div className="rq-grid-2">
              <div className="rq-field">
                <label className="rq-label">{t('cit.req.nameLabel')}</label>
                <input
                  className="rq-input"
                  value={form.patient_name}
                  placeholder={t('cit.req.namePlaceholder')}
                  onChange={(e) => update({ patient_name: e.target.value })}
                />
              </div>

              <div className="rq-field">
                <label className="rq-label">{t('cit.req.ageLabel')}</label>
                <input
                  className="rq-input"
                  type="number"
                  min={0}
                  max={130}
                  value={form.age}
                  placeholder="e.g. 52"
                  onChange={(e) => update({ age: e.target.value })}
                />
              </div>
            </div>

            <div className="rq-grid-2">
              <div className="rq-field">
                <label className="rq-label">{t('cit.req.genderLabel')}</label>
                <select className="rq-select" value={form.gender} onChange={(e) => update({ gender: e.target.value })}>
                  <option value="Male">{t('cit.req.genderMale')}</option>
                  <option value="Female">{t('cit.req.genderFemale')}</option>
                  <option value="Other">{t('cit.req.genderOther')}</option>
                </select>
              </div>

              <div className="rq-field">
                <label className="rq-label">{t('cit.req.condLabel')}</label>
                <select
                  className="rq-select"
                  value={form.condition}
                  onChange={(e) => update({ condition: e.target.value })}
                >
                  {CONDITIONS.map((condition) => (
                    <option key={condition.value} value={condition.value}>{t(condition.key)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rq-field">
              <label className="rq-label">{t('cit.req.cprLabel')}</label>
              <div className="rq-chips">
                {[
                  { val: 'Yes', label: t('cit.req.yes') },
                  { val: 'No', label: t('cit.req.no') },
                  { val: 'Not Sure', label: t('cit.req.notSure') }
                ].map((option) => (
                  <button
                    key={option.val}
                    type="button"
                    className={`rq-chip ${form.cpr_required === option.val ? 'selected' : ''}`}
                    onClick={() => update({ cpr_required: option.val })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ---------------- Step 2 ---------------- */}
        {step === 2 && (
          <div>
            <div className="rq-field">
              <label className="rq-label">{t('cit.req.typeLabel')}</label>
              <select
                className="rq-select"
                value={form.emergency_type}
                onChange={(e) => update({ emergency_type: e.target.value })}
              >
                {EMERGENCY_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>{t(type.key)}</option>
                ))}
              </select>
            </div>

            <div className="rq-field">
              <label className="rq-label">{t('cit.req.reqLabel')}</label>
              <div className="rq-chips">
                {REQUIREMENTS.map((requirement) => (
                  <button
                    key={requirement.value}
                    type="button"
                    className={`rq-chip ${form.special_requirements.includes(requirement.value) ? 'selected' : ''}`}
                    onClick={() => toggleRequirement(requirement.value)}
                  >
                    {t(requirement.key)}
                  </button>
                ))}
              </div>
            </div>

            <div className="rq-field">
              <label className="rq-label">{t('cit.req.notesLabel')}</label>
              <textarea
                className="rq-textarea"
                value={form.notes}
                placeholder={t('cit.req.notesPlaceholder')}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* ---------------- Step 3 ---------------- */}
        {step === 3 && (
          <div>
            {locationError && (
              <div className="rq-banner warning">
                <MapPin size={18} />
                <span>{locationError} {t('cit.req.locError')}</span>
              </div>
            )}

            <div className="rq-row" style={{ marginBottom: 12 }}>
              <button className="rq-btn ghost" onClick={locate} disabled={locating}>
                {locating ? <Loader2 size={16} className="rq-spin" /> : <Crosshair size={16} />}
                {t('cit.req.locBtn')}
              </button>
              <span className="rq-muted rq-mono">
                {position ? formatCoords(position.lat, position.lng) : t('cit.req.locating')}
              </span>
            </div>

            <div style={{ height: 320, borderRadius: 16, overflow: 'hidden', position: 'relative', zIndex: 0 }}>
              {position ? (
                <MapContainer
                  center={[position.lat, position.lng]}
                  zoom={16}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution="&copy; OpenStreetMap contributors"
                  />
                  <Marker position={[position.lat, position.lng]} icon={pickIcon} />
                  <ClickToSet onPick={(lat, lng) => setPosition({ lat, lng })} />
                  <Recenter lat={position.lat} lng={position.lng} />
                </MapContainer>
              ) : (
                <div
                  style={{
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#f1f5f9',
                    color: '#64748b',
                    fontSize: 14,
                  }}
                >
                  <Loader2 size={18} className="rq-spin" style={{ marginRight: 8 }} />
                  {t('cit.req.obtaining')}
                </div>
              )}
            </div>

            <div className="rq-field" style={{ marginTop: 16 }}>
              <label className="rq-label">{t('cit.req.addrLabel')}</label>
              <input
                className="rq-input"
                value={form.pickup_address}
                placeholder={t('cit.req.addrPlaceholder')}
                onChange={(e) => update({ pickup_address: e.target.value })}
              />
            </div>

            <div className="rq-card" style={{ background: '#f8fafc', marginTop: 4 }}>
              <div className="rq-kv">
                <div>
                  <div className="rq-kv-label">{t('cit.dash.active.patient')}</div>
                  <div className="rq-kv-value">
                    {form.patient_name || '--'}
                    {form.age ? `, ${form.age}` : ''}
                  </div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('cit.req.typeLabel')}</div>
                  <div className="rq-kv-value">{t(EMERGENCY_TYPES.find(e => e.value === form.emergency_type)?.key as TranslationKey) || form.emergency_type}</div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('cit.req.condLabel')}</div>
                  <div className="rq-kv-value">{t(CONDITIONS.find(c => c.value === form.condition)?.key as TranslationKey) || form.condition}</div>
                </div>
                <div>
                  <div className="rq-kv-label">{t('cit.req.cprLabel')}</div>
                  <div className="rq-kv-value">{form.cpr_required === 'Yes' ? t('cit.req.yes') : form.cpr_required === 'No' ? t('cit.req.no') : t('cit.req.notSure')}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- Navigation ---------------- */}
        <div className="rq-actions" style={{ marginTop: 22 }}>
          <button
            className="rq-btn ghost"
            onClick={() => (step === 1 ? navigate('/citizen/dashboard') : setStep(step - 1))}
          >
            {t('cit.req.btnBack')}
          </button>

          {step < 3 ? (
            <button className="rq-btn primary" style={{ flex: 1 }} onClick={next}>
              {t('cit.req.btnNext')}
            </button>
          ) : (
            <button
              className="rq-btn primary"
              style={{ flex: 1 }}
              onClick={submit}
              disabled={submitting || !position}
            >
              {submitting ? (
                <>
                  <Loader2 size={17} className="rq-spin" /> {t('cit.req.btnBooking')}
                </>
              ) : (
                <>
                  <CheckCircle2 size={17} /> {t('cit.req.btnConfirm')}
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
