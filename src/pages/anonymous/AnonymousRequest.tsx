import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Crosshair,
  FileText,
  HeartPulse,
  Loader2,
  Lock,
  MapPin,
  Phone,
  Shield,
  Siren,
  User,
  Users,
} from 'lucide-react';

import apiService, { ApiError } from '../../services/apiService';
import type { Hospital } from '../../types/emergency';
import { formatCoords } from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';
import './AnonymousRequest.css';

// Emergency Types
const EMERGENCY_TYPES = [
  { id: 'Accident', label: 'Accident / Trauma', icon: '🚗' },
  { id: 'Cardiac Emergency', label: 'Cardiac Emergency', icon: '❤️' },
  { id: 'Pregnancy', label: 'Pregnancy / Labour', icon: '🤰' },
  { id: 'Breathing Difficulty', label: 'Breathing Difficulty', icon: '🫁' },
  { id: 'Fire/Burn Injury', label: 'Fire / Burn Injury', icon: '🔥' },
  { id: 'Other', label: 'Other Emergency', icon: '⚠️' },
];

// Conditions
const CONDITIONS = [
  { id: 'Critical', label: 'Critical', desc: 'Life-threatening', key: 'critical' },
  { id: 'Serious', label: 'Serious', desc: 'Severe condition', key: 'serious' },
  { id: 'Normal', label: 'Normal', desc: 'Stable / Non-critical', key: 'normal' },
];

const emergencyMarkerIcon = L.divIcon({
  className: '',
  html: `
    <div style="
      width:38px;height:38px;background:#ef3035;border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;
      border:3px solid #fff;box-shadow:0 0 18px rgba(239,48,53,0.7);">
      <span style="transform:rotate(45deg);font-size:18px;line-height:1;">🚨</span>
    </div>`,
  iconSize: [38, 38],
  iconAnchor: [19, 38],
  popupAnchor: [0, -38],
});

function MapClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function MapCenterController({ lat, lng }: { lat: number; lng: number }) {
  const map = useMapEvents({});
  useEffect(() => {
    map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: true });
  }, [lat, lng, map]);
  return null;
}

export default function AnonymousRequest() {
  const navigate = useNavigate();
  const { t, language, setLanguage } = useTranslation();

  // Form states
  const [patientName, setPatientName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [emergencyType, setEmergencyType] = useState(EMERGENCY_TYPES[0].id);
  const [numberOfPatients, setNumberOfPatients] = useState(1);
  const [condition, setCondition] = useState('Critical');
  const [pickupAddress, setPickupAddress] = useState('');
  const [selectedHospitalId, setSelectedHospitalId] = useState('');
  const [notes, setNotes] = useState('');

  // Location & Map states
  // Pollachi / Coimbatore fallback
  const [position, setPosition] = useState<{ lat: number; lng: number }>({
    lat: 10.6589,
    lng: 77.0085,
  });
  const [gpsDetected, setGpsDetected] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Status & lists
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Toggle Language
  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'ta' : 'en');
  };

  // Automatic GPS Geolocation detection on mount
  const detectLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser. Please enter address manually.');
      return;
    }

    setDetectingGps(true);
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setPosition({ lat, lng });
        setGpsDetected(true);
        setDetectingGps(false);
        if (!pickupAddress) {
          setPickupAddress(`GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        }
      },
      (err) => {
        setDetectingGps(false);
        setGpsError(
          err.code === 1
            ? 'GPS location permission was denied. Tap on the map or type your address manually below.'
            : 'Could not acquire precise GPS signal. Please tap the map to position yourself.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    detectLocation();

    // Fetch hospital list for optional destination selection
    apiService
      .getHospitals()
      .then((data) => setHospitals(data))
      .catch(() => setHospitals([]));
  }, []);

  const handleMapPick = (lat: number, lng: number) => {
    setPosition({ lat, lng });
    setGpsDetected(true);
    setGpsError(null);
    if (!pickupAddress || pickupAddress.startsWith('GPS:')) {
      setPickupAddress(`Selected Map Point (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    }
  };

  // Validation
  const validateForm = (): boolean => {
    setError(null);

    // Mobile Number validation (at least 10 digits)
    const cleanedDigits = mobileNumber.replace(/\D/g, '');
    if (!cleanedDigits) {
      setError('Mobile Number is required for ambulance driver contact.');
      return false;
    }
    if (cleanedDigits.length < 10 || cleanedDigits.length > 15) {
      setError('Please provide a valid 10-digit mobile number.');
      return false;
    }

    if (!position || (position.lat === 0 && position.lng === 0)) {
      setError('A valid pickup location is required. Allow GPS access or tap the map.');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setSubmitting(true);
    setError(null);

    try {
      const response = await apiService.createAnonymousBooking({
        patient_name: patientName.trim() || undefined,
        mobile_number: mobileNumber.trim(),
        emergency_type: emergencyType,
        number_of_patients: numberOfPatients,
        condition,
        pickup_latitude: position.lat,
        pickup_longitude: position.lng,
        pickup_address: pickupAddress.trim() || formatCoords(position.lat, position.lng),
        hospital_id: selectedHospitalId || undefined,
        notes: notes.trim() || undefined,
      });

      // Save tracking token for quick reload/refresh retention
      if (response.tracking_token) {
        try {
          sessionStorage.setItem('resqlink_active_tracking_token', response.tracking_token);
        } catch {
          // ignore storage errors
        }
        navigate(`/track/${response.tracking_token}`);
      } else {
        navigate(`/track/${response.booking_id}`);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to dispatch ambulance request. Please check your network connection.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="anon-page">
      <div className="anon-bg-glow" />
      <div className="anon-bg-glow-blue" />

      {/* Header */}
      <header className="anon-header">
        <div className="anon-header-inner">
          <Link to="/" className="anon-brand">
            <div className="anon-brand-symbol">
              <Siren size={22} />
            </div>
            <div className="anon-brand-text">
              <strong>
                ResQLink <span>AI</span>
              </strong>
              <small>Instant Emergency Response</small>
            </div>
          </Link>

          <div className="anon-header-actions">
            <button className="anon-btn-ghost" onClick={toggleLanguage} type="button">
              {language === 'en' ? 'தமிழ்' : 'English'}
            </button>
            <Link to="/login" className="anon-btn-ghost">
              <User size={15} /> Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Main Form Body */}
      <main className="anon-main">
        <div className="anon-hero-badge">
          <span className="anon-pulse-dot" />
          No Login Required • Direct 24/7 Dispatch
        </div>

        <h1 className="anon-title">
          Emergency <span>Ambulance Request</span>
        </h1>
        <p className="anon-sub">
          Fast-track emergency ambulance request. Fill this form immediately — nearby available
          ambulances will be notified in real-time.
        </p>

        {error && (
          <div className="anon-error-banner" role="alert">
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {/* 1. Patient & Contact Details */}
          <div className="anon-card">
            <div className="anon-section-head">
              <div className="anon-section-number">1</div>
              <div>
                <h2 className="anon-section-title">Contact & Patient Information</h2>
                <p className="anon-section-sub">So the ambulance driver can reach you directly</p>
              </div>
            </div>

            <div className="anon-grid">
              {/* Mobile Number (REQUIRED) */}
              <div className="anon-field">
                <label className="anon-label" htmlFor="mobileNumber">
                  <span>
                    Mobile Contact Number <span className="anon-required">*</span>
                  </span>
                </label>
                <div className="anon-input-wrap">
                  <Phone size={18} className="anon-input-icon" />
                  <input
                    id="mobileNumber"
                    type="tel"
                    className="anon-input"
                    placeholder="e.g. 9876543210 (10 digits)"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>

              {/* Patient Name (OPTIONAL) */}
              <div className="anon-field">
                <label className="anon-label" htmlFor="patientName">
                  <span>Patient Name</span>
                  <span className="anon-optional">Optional</span>
                </label>
                <div className="anon-input-wrap">
                  <User size={18} className="anon-input-icon" />
                  <input
                    id="patientName"
                    type="text"
                    className="anon-input"
                    placeholder="Patient name or 'Self'"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Number of Patients */}
            <div className="anon-field" style={{ marginTop: 12 }}>
              <label className="anon-label">
                <span>Number of Patients</span>
              </label>
              <div className="anon-stepper">
                <button
                  type="button"
                  className="anon-step-btn"
                  onClick={() => setNumberOfPatients((n) => Math.max(1, n - 1))}
                  disabled={numberOfPatients <= 1}
                >
                  -
                </button>
                <div className="anon-step-val">{numberOfPatients}</div>
                <button
                  type="button"
                  className="anon-step-btn"
                  onClick={() => setNumberOfPatients((n) => Math.min(10, n + 1))}
                  disabled={numberOfPatients >= 10}
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* 2. Emergency Type & Condition */}
          <div className="anon-card">
            <div className="anon-section-head">
              <div className="anon-section-number">2</div>
              <div>
                <h2 className="anon-section-title">Emergency Type & Condition</h2>
                <p className="anon-section-sub">Select emergency category to dispatch suitable equipment</p>
              </div>
            </div>

            {/* Emergency Type Selection Cards */}
            <div className="anon-field">
              <label className="anon-label">
                <span>
                  Emergency Category <span className="anon-required">*</span>
                </span>
              </label>
              <div className="anon-type-grid">
                {EMERGENCY_TYPES.map((type) => (
                  <div
                    key={type.id}
                    className={`anon-type-card ${emergencyType === type.id ? 'active' : ''}`}
                    onClick={() => setEmergencyType(type.id)}
                    role="button"
                    tabIndex={0}
                  >
                    <span className="anon-type-icon">{type.icon}</span>
                    <span className="anon-type-title">{type.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Condition Selection */}
            <div className="anon-field" style={{ marginTop: 18 }}>
              <label className="anon-label">
                <span>
                  Patient Condition <span className="anon-required">*</span>
                </span>
              </label>
              <div className="anon-condition-group">
                {CONDITIONS.map((cond) => (
                  <div
                    key={cond.id}
                    className={`anon-condition-btn ${cond.key} ${condition === cond.id ? 'active' : ''}`}
                    onClick={() => setCondition(cond.id)}
                    role="button"
                    tabIndex={0}
                  >
                    <strong>{cond.label}</strong>
                    <small>{cond.desc}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3. GPS Location & Manual Address */}
          <div className="anon-card">
            <div className="anon-section-head">
              <div className="anon-section-number">3</div>
              <div>
                <h2 className="anon-section-title">Pickup Location</h2>
                <p className="anon-section-sub">Automatic GPS detection with manual map adjustment</p>
              </div>
            </div>

            {/* GPS Status Bar */}
            <div className="anon-gps-bar">
              <div className={`anon-gps-status ${gpsDetected ? 'ok' : gpsError ? 'warn' : ''}`}>
                {detectingGps ? (
                  <>
                    <Loader2 size={16} className="rq-spin" />
                    <span>Detecting your current GPS coordinates...</span>
                  </>
                ) : gpsDetected ? (
                  <>
                    <CheckCircle2 size={16} />
                    <span>
                      GPS Detected ({position.lat.toFixed(4)}, {position.lng.toFixed(4)})
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle size={16} />
                    <span>GPS unavailable. Tap on map to set location.</span>
                  </>
                )}
              </div>

              <button
                type="button"
                className="anon-recenter-btn"
                onClick={detectLocation}
                disabled={detectingGps}
              >
                <Crosshair size={14} /> Detect My GPS
              </button>
            </div>

            {/* Map */}
            <div className="anon-map-container">
              <MapContainer
                center={[position.lat, position.lng]}
                zoom={15}
                style={{ height: '100%', width: '100%' }}
                scrollWheelZoom={true}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <Marker position={[position.lat, position.lng]} icon={emergencyMarkerIcon} />
                <MapClickHandler onPick={handleMapPick} />
                <MapCenterController lat={position.lat} lng={position.lng} />
              </MapContainer>
            </div>

            <div className="anon-map-tip">
              <MapPin size={14} />
              <span>Tap anywhere on the map or drag the view to adjust your exact pickup spot.</span>
            </div>

            {/* Manual Location Entry */}
            <div className="anon-field">
              <label className="anon-label" htmlFor="pickupAddress">
                <span>Pickup Landmark / Street Address</span>
                <span className="anon-optional">Works with or without GPS</span>
              </label>
              <div className="anon-input-wrap">
                <MapPin size={18} className="anon-input-icon" />
                <input
                  id="pickupAddress"
                  type="text"
                  className="anon-input"
                  placeholder="e.g. Near Bus Stand, Market Road, Pollachi"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* 4. Optional Hospital & Additional Notes */}
          <div className="anon-card">
            <div className="anon-section-head">
              <div className="anon-section-number">4</div>
              <div>
                <h2 className="anon-section-title">Hospital & Extra Details</h2>
                <p className="anon-section-sub">Optional preferences for receiving facility</p>
              </div>
            </div>

            <div className="anon-grid">
              {/* Destination Hospital */}
              <div className="anon-field">
                <label className="anon-label" htmlFor="hospitalSelect">
                  <span>Destination Hospital</span>
                  <span className="anon-optional">Optional</span>
                </label>
                <div className="anon-input-wrap">
                  <Building2 size={18} className="anon-input-icon" />
                  <select
                    id="hospitalSelect"
                    className="anon-select"
                    value={selectedHospitalId}
                    onChange={(e) => setSelectedHospitalId(e.target.value)}
                  >
                    <option value="">Nearest Available Hospital (Auto-assign)</option>
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.available_beds} beds free)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Emergency Notes */}
              <div className="anon-field">
                <label className="anon-label" htmlFor="emergencyNotes">
                  <span>Emergency Description</span>
                  <span className="anon-optional">Optional</span>
                </label>
                <div className="anon-input-wrap">
                  <textarea
                    id="emergencyNotes"
                    className="anon-textarea"
                    placeholder="Describe symptoms, trapped status, or specific instructions for the crew..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 5. Submit Emergency Request */}
          <div className="anon-submit-wrap">
            <button
              type="submit"
              className="anon-submit-btn anon-emergency-pulse"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 size={24} className="rq-spin" />
                  <span>Dispatching Emergency Ambulance...</span>
                </>
              ) : (
                <>
                  <Siren size={24} />
                  <span>SEND EMERGENCY REQUEST</span>
                </>
              )}
            </button>

            <div className="anon-privacy-notice">
              <Lock size={13} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
              <span>
                Secure anonymous dispatch. You will receive an instant Tracking Code to monitor
                the ambulance in real time without registering.
              </span>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}

