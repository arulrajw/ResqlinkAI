import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Radio,
  RefreshCw,
  Search,
  Shield,
  Siren,
  Truck,
  User,
  Users,
  XCircle,
} from 'lucide-react';

import LiveMap from '../../components/LiveMap';
import apiService, { ApiError } from '../../services/apiService';
import { wsBase } from '../../services/config';
import type { AnonymousTrackingResponse, LocationUpdatePayload, SocketEvent } from '../../types/emergency';
import {
  formatCoords,
  formatDistance,
  formatEta,
  formatSpeed,
  relativeTime,
  statusLabel,
} from '../../utils/geo';
import { useTranslation } from '../../i18n/useTranslation';
import './AnonymousTracking.css';

// 6 stages defined in requirements:
// 1. Request Submitted
// 2. Searching for Ambulance
// 3. Ambulance Assigned
// 4. Ambulance On The Way
// 5. Ambulance Arrived
// 6. Request Completed
const TRACKING_STEPS = [
  { key: 'SUBMITTED', label: 'Request Submitted' },
  { key: 'SEARCHING', label: 'Searching for Ambulance' },
  { key: 'ASSIGNED', label: 'Ambulance Assigned' },
  { key: 'ON_THE_WAY', label: 'Ambulance On The Way' },
  { key: 'ARRIVED', label: 'Ambulance Arrived' },
  { key: 'COMPLETED', label: 'Request Completed' },
];

function computeStepIndex(status: string): number {
  switch (status) {
    case 'REQUESTED':
      return 1; // Searching for ambulance
    case 'ACCEPTED':
      return 2; // Ambulance Assigned
    case 'EN_ROUTE':
      return 3; // Ambulance On The Way
    case 'ARRIVED':
    case 'PATIENT_PICKED_UP':
    case 'AT_HOSPITAL':
      return 4; // Ambulance Arrived / Picked up
    case 'COMPLETED':
      return 5; // Request Completed
    default:
      return 1;
  }
}

export default function AnonymousTracking() {
  const { trackingToken } = useParams<{ trackingToken: string }>();
  const navigate = useNavigate();
  const { t, language, setLanguage } = useTranslation();

  // If on /track with no param, check sessionStorage
  const effectiveToken = trackingToken || sessionStorage.getItem('resqlink_active_tracking_token');

  const [inputToken, setInputToken] = useState('');
  const [booking, setBooking] = useState<AnonymousTrackingResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(effectiveToken));
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Live driver location from WebSocket
  const [liveLocation, setLiveLocation] = useState<{
    latitude: number;
    longitude: number;
    heading?: number | null;
    speed?: number | null;
  } | null>(null);

  const socketRef = useRef<WebSocket | null>(null);

  // Polling / initial fetch
  const fetchBooking = useCallback(async (token: string, silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const data = await apiService.trackBooking(token);
      setBooking(data);
      if (data.driver && data.driver.latitude && data.driver.longitude) {
        setLiveLocation({
          latitude: data.driver.latitude,
          longitude: data.driver.longitude,
          heading: data.driver.heading,
          speed: data.driver.speed,
        });
      }
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to locate emergency tracking information for this token.'
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!effectiveToken) return;

    fetchBooking(effectiveToken);

    // Periodic safety poll every 8s
    const pollInterval = setInterval(() => {
      fetchBooking(effectiveToken, true);
    }, 8000);

    return () => clearInterval(pollInterval);
  }, [effectiveToken, fetchBooking]);

  // WebSocket Live Connection
  useEffect(() => {
    if (!effectiveToken) return;

    // Use tracking WebSocket endpoint
    const wsUrl = `${wsBase()}/tracking/${effectiveToken}`;
    let socket: WebSocket;

    try {
      socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as SocketEvent;
          const { type, payload } = parsed;

          switch (type) {
            case 'booking_accepted':
            case 'ambulance_assigned':
            case 'booking_status_updated':
            case 'ambulance_arrived':
            case 'patient_picked_up':
            case 'patient_arrived_hospital':
            case 'hospital_state_updated':
            case 'booking_completed':
            case 'booking_cancelled': {
              const updated = payload as AnonymousTrackingResponse;
              setBooking((prev) => ({
                ...(prev || updated),
                ...updated,
              }));
              if (updated.driver?.latitude && updated.driver?.longitude) {
                setLiveLocation({
                  latitude: updated.driver.latitude,
                  longitude: updated.driver.longitude,
                  heading: updated.driver.heading,
                  speed: updated.driver.speed,
                });
              }
              break;
            }

            case 'ambulance_location_updated': {
              const fix = payload as LocationUpdatePayload;
              setLiveLocation({
                latitude: fix.latitude,
                longitude: fix.longitude,
                heading: fix.heading,
                speed: fix.speed,
              });
              setBooking((prev) => {
                if (!prev) return null;
                return {
                  ...prev,
                  distance_km: fix.distance_km ?? prev.distance_km,
                  hospital_distance_km: fix.hospital_distance_km ?? prev.hospital_distance_km,
                  eta_minutes: fix.eta_minutes ?? prev.eta_minutes,
                };
              });
              break;
            }

            default:
              break;
          }
        } catch {
          // Ignore JSON parse errors
        }
      };

      socket.onerror = () => {
        // Fallback polling already handles it
      };
    } catch {
      // WS failed, rely on polling
    }

    return () => {
      if (socket) {
        socket.close();
      }
    };
  }, [effectiveToken]);

  const copyTrackingLink = () => {
    const trackingUrl = window.location.href;
    navigator.clipboard
      .writeText(trackingUrl)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      })
      .catch(() => undefined);
  };

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const token = inputToken.trim();
    if (!token) return;
    navigate(`/track/${token}`);
  };

  const handleCancelBooking = async () => {
    if (!booking) return;
    if (!window.confirm('Are you sure you want to cancel this emergency ambulance request?')) return;

    setCancelling(true);
    try {
      const updated = await apiService.cancelBooking(booking.booking_id, {
        role: 'citizen',
        reason: 'Cancelled by user via anonymous tracker.',
      });
      setBooking(updated);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'Failed to cancel ambulance request.');
    } finally {
      setCancelling(false);
    }
  };

  // If no token in URL and no stored token, show lookup screen
  if (!effectiveToken) {
    return (
      <div className="track-page">
        <header className="track-header">
          <div className="track-header-inner">
            <Link to="/" className="track-brand">
              <div className="track-brand-icon">
                <Siren size={20} />
              </div>
              <div className="track-brand-title">
                ResQLink <span>AI</span>
              </div>
            </Link>
          </div>
        </header>

        <div className="track-container">
          <div className="track-lookup-card">
            <h2>Track Your Ambulance</h2>
            <p>Enter your Tracking ID (e.g. AMB-2026-0001) or paste your secure tracking code.</p>

            <form className="track-lookup-form" onSubmit={handleLookupSubmit}>
              <input
                type="text"
                className="track-lookup-input"
                placeholder="Tracking ID or Token..."
                value={inputToken}
                onChange={(e) => setInputToken(e.target.value)}
                autoFocus
              />
              <button type="submit" className="track-lookup-btn">
                Track
              </button>
            </form>

            <div style={{ marginTop: 24 }}>
              <Link to="/anonymous-request" style={{ color: '#ef4444', fontWeight: 700, textDecoration: 'none' }}>
                Need to request an ambulance now? Click here &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeStep = booking ? computeStepIndex(booking.status) : 1;
  const isCancelled = booking?.status === 'CANCELLED';
  const isCompleted = booking?.status === 'COMPLETED';
  const hasDriver = Boolean(booking?.driver);

  return (
    <div className="track-page">
      {/* Header */}
      <header className="track-header">
        <div className="track-header-inner">
          <Link to="/" className="track-brand">
            <div className="track-brand-icon">
              <Siren size={20} />
            </div>
            <div className="track-brand-title">
              ResQLink <span>AI</span>
            </div>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="rq-conn connected">
              <span className="rq-conn-dot" /> Live Tracker
            </span>
            <button
              className="anon-btn-ghost"
              onClick={() => fetchBooking(effectiveToken)}
              title="Refresh"
              type="button"
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>
      </header>

      <div className="track-container">
        {loading && !booking ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <Loader2 size={36} className="rq-spin" style={{ color: '#ef3035', margin: '0 auto 16px' }} />
            <h3 style={{ fontSize: 18, color: '#f8fafc' }}>Connecting to Live Dispatch...</h3>
            <p style={{ color: '#94a3b8', fontSize: 14 }}>Retrieving real-time ambulance status</p>
          </div>
        ) : error && !booking ? (
          <div className="track-lookup-card">
            <AlertCircle size={40} style={{ color: '#ef4444', margin: '0 auto 14px' }} />
            <h2>Emergency Request Not Found</h2>
            <p>{error}</p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
              <button
                className="rq-btn primary"
                onClick={() => navigate('/anonymous-request')}
              >
                New Ambulance Request
              </button>
              <button
                className="rq-btn ghost"
                onClick={() => navigate('/')}
              >
                Back to Home
              </button>
            </div>
          </div>
        ) : booking ? (
          <>
            {/* Tracking ID & Sharing Bar */}
            <div className="track-id-banner">
              <div className="track-id-row">
                <div className="track-id-group">
                  <span className="track-id-tag">Tracking ID</span>
                  <span className="track-id-val">{booking.booking_id}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button className="track-copy-btn" onClick={copyTrackingLink} type="button">
                    {copied ? <CheckCircle2 size={15} style={{ color: '#10b981' }} /> : <Copy size={15} />}
                    {copied ? 'Link Copied!' : 'Copy Tracking Link'}
                  </button>
                </div>
              </div>

              <div className="track-link-box">
                <ExternalLink size={14} style={{ color: '#94a3b8', flexShrink: 0 }} />
                <span className="track-link-url">{window.location.href}</span>
              </div>
            </div>

            {/* Stepper Status Progression */}
            <div className="track-stepper-card">
              <div className="track-stepper-title">
                <span>Emergency Lifecycle</span>
                <span style={{ fontSize: 13, color: isCancelled ? '#ef4444' : isCompleted ? '#10b981' : '#38bdf8' }}>
                  {isCancelled ? 'CANCELLED' : statusLabel(booking.status)}
                </span>
              </div>

              <div className="track-steps-bar">
                {TRACKING_STEPS.map((step, idx) => {
                  const isCompletedStep = !isCancelled && activeStep > idx;
                  const isActiveStep = !isCancelled && activeStep === idx;
                  return (
                    <div
                      key={step.key}
                      className={`track-step-item ${isCompletedStep ? 'completed' : ''} ${
                        isActiveStep ? 'active' : ''
                      }`}
                    >
                      <div className="track-step-circle">
                        {isCompletedStep ? <CheckCircle2 size={18} /> : idx + 1}
                      </div>
                      <span className="track-step-label">{step.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Radar Animation while SEARCHING */}
            {booking.status === 'REQUESTED' && !hasDriver && (
              <div className="track-radar-banner">
                <div className="track-radar-anim">
                  <div className="track-radar-ring" />
                  <Radio size={22} />
                </div>
                <div className="track-radar-text">
                  <strong>Searching for Nearest Available Ambulance...</strong>
                  <small>
                    AI Dispatch has notified nearby emergency ambulances. This screen will update the moment a driver accepts.
                  </small>
                </div>
              </div>
            )}

            {/* Metrics */}
            <div className="track-metrics">
              <div className="track-metric-box">
                <div className="track-metric-label">Estimated Arrival</div>
                <div className="track-metric-val" style={{ color: '#38bdf8' }}>
                  {hasDriver && booking.eta_minutes != null
                    ? formatEta(booking.eta_minutes)
                    : booking.status === 'REQUESTED'
                    ? 'Dispatching'
                    : '--'}
                </div>
              </div>

              <div className="track-metric-box">
                <div className="track-metric-label">Distance</div>
                <div className="track-metric-val">
                  {hasDriver && booking.distance_km != null
                    ? formatDistance(booking.distance_km)
                    : '--'}
                </div>
              </div>

              <div className="track-metric-box">
                <div className="track-metric-label">Emergency Category</div>
                <div className="track-metric-val" style={{ fontSize: 18, color: '#fca5a5' }}>
                  {booking.emergency_type || 'General'}
                </div>
              </div>

              <div className="track-metric-box">
                <div className="track-metric-label">Patient Condition</div>
                <div
                  className="track-metric-val"
                  style={{
                    fontSize: 18,
                    color:
                      booking.condition === 'Critical'
                        ? '#ef4444'
                        : booking.condition === 'Serious'
                        ? '#f59e0b'
                        : '#10b981',
                  }}
                >
                  {booking.condition || 'Critical'}
                </div>
              </div>
            </div>

            {/* Assigned Driver Card */}
            {booking.driver && (
              <div className="track-driver-card">
                <div className="track-driver-info">
                  <div className="track-driver-avatar">
                    <Truck size={26} />
                  </div>
                  <div className="track-driver-meta">
                    <strong>{booking.driver.driver_name}</strong>
                    <p>
                      {booking.driver.ambulance_number} • {booking.driver.ambulance_type || 'Ambulance'}
                      {booking.driver.rating ? ` • ★ ${booking.driver.rating}` : ''}
                    </p>
                  </div>
                </div>

                {booking.driver.phone && (
                  <a href={`tel:${booking.driver.phone}`} className="track-call-btn">
                    <Phone size={18} /> Call Driver Now
                  </a>
                )}
              </div>
            )}

            {/* Live Map */}
            <div className="track-map-card">
              <div className="track-map-head">
                <h3 className="track-map-title">
                  <MapPin size={16} style={{ color: '#ef3035' }} />
                  Live Ambulance & Pickup Route
                </h3>
                <span style={{ fontSize: 12, color: '#94a3b8' }}>
                  {hasDriver ? 'Real-time GPS Tracking' : 'Pickup Location Confirmed'}
                </span>
              </div>

              <LiveMap
                height={380}
                pickup={{
                  latitude: booking.pickup_latitude,
                  longitude: booking.pickup_longitude,
                  label: booking.pickup_address || 'Patient Pickup Point',
                }}
                ambulance={
                  liveLocation
                    ? {
                        latitude: liveLocation.latitude,
                        longitude: liveLocation.longitude,
                        heading: liveLocation.heading,
                        label: booking.driver?.ambulance_number || 'Assigned Ambulance',
                      }
                    : null
                }
                hospital={
                  booking.hospital
                    ? {
                        latitude: booking.hospital.latitude!,
                        longitude: booking.hospital.longitude!,
                        label: booking.hospital.name,
                      }
                    : null
                }
                showPickupRoute={Boolean(hasDriver)}
                autoFit={true}
              />
            </div>

            {/* Emergency Request Summary */}
            <div className="track-details-card">
              <div className="track-kv-grid">
                <div className="track-kv-item">
                  <label>Patient</label>
                  <p>{booking.patient_name || 'Emergency Patient'}</p>
                </div>
                <div className="track-kv-item">
                  <label>Contact Phone</label>
                  <p>{booking.citizen_phone || booking.contact_phone || '--'}</p>
                </div>
                <div className="track-kv-item">
                  <label>Pickup Location</label>
                  <p>{booking.pickup_address || formatCoords(booking.pickup_latitude, booking.pickup_longitude)}</p>
                </div>
                <div className="track-kv-item">
                  <label>Destination Hospital</label>
                  <p>{booking.hospital?.name || 'Nearest Available Hospital'}</p>
                </div>
                {booking.notes && (
                  <div className="track-kv-item" style={{ gridColumn: '1 / -1' }}>
                    <label>Description</label>
                    <p style={{ fontStyle: 'italic' }}>&ldquo;{booking.notes}&rdquo;</p>
                  </div>
                )}
              </div>

              {!isCancelled && !isCompleted && (
                <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    className="rq-btn danger"
                    onClick={handleCancelBooking}
                    disabled={cancelling}
                  >
                    <XCircle size={16} /> {cancelling ? 'Cancelling...' : 'Cancel Request'}
                  </button>
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
