/**
 * Settings, shared by all three roles.
 *
 * These are genuine UI/session preferences, which is the only thing this app
 * keeps in localStorage. All emergency data lives on the backend.
 */

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, LogOut, RefreshCw, Server } from 'lucide-react';

import apiService from '../../services/apiService';
import { lanUrls } from '../../services/config';
import { useStore } from '../../store/useStore';

const PREFS_KEY = 'resqlink_preferences';

interface Preferences {
  soundAlerts: boolean;
  desktopNotifications: boolean;
  autoOpenActiveTrip: boolean;
  keepScreenAwake: boolean;
}

const DEFAULTS: Preferences = {
  soundAlerts: true,
  desktopNotifications: false,
  autoOpenActiveTrip: true,
  keepScreenAwake: false,
};

export function loadPreferences(): Preferences {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') };
  } catch {
    return DEFAULTS;
  }
}

function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label
      className="rq-row"
      style={{ padding: '14px 0', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', alignItems: 'flex-start' }}
    >
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        style={{ width: 18, height: 18, marginTop: 2, accentColor: '#ef3035' }}
      />
      <div style={{ flex: 1, minWidth: 200 }}>
        <div className="rq-kv-value" style={{ fontSize: 14 }}>{label}</div>
        <div className="rq-muted" style={{ fontSize: 12.5, marginTop: 2 }}>{hint}</div>
      </div>
    </label>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const logout = useStore((s) => s.logout);
  const connection = useStore((s) => s.connection);

  const [prefs, setPrefs] = useState<Preferences>(loadPreferences);
  const [health, setHealth] = useState<any>(null);
  const [checking, setChecking] = useState(false);
  const [saved, setSaved] = useState(false);

  const urls = lanUrls();

  const check = async () => {
    setChecking(true);
    try {
      setHealth(await apiService.health());
    } catch {
      setHealth(null);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void check();
  }, []);

  const update = (patch: Partial<Preferences>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      /* storage disabled */
    }
  };

  return (
    <>
      <h1 className="rq-page-title">Settings</h1>
      <p className="rq-page-sub">Notification preferences and the state of your connection to the network.</p>

      <div className="rq-card">
        <div className="rq-card-head">
          <h2 className="rq-card-title">Preferences</h2>
          {saved && (
            <span className="rq-row" style={{ color: '#047857', fontSize: 12.5, fontWeight: 700 }}>
              <CheckCircle2 size={15} /> Saved
            </span>
          )}
        </div>

        <Toggle
          label="Sound alerts"
          hint="Play a tone when a new emergency event arrives."
          value={prefs.soundAlerts}
          onChange={(v) => update({ soundAlerts: v })}
        />
        <Toggle
          label="Desktop notifications"
          hint="Ask the browser to show notifications when this tab is in the background."
          value={prefs.desktopNotifications}
          onChange={(v) => {
            update({ desktopNotifications: v });
            if (v && 'Notification' in window) void Notification.requestPermission();
          }}
        />
        <Toggle
          label="Jump to the active trip automatically"
          hint="Open the tracking screen as soon as a booking becomes active."
          value={prefs.autoOpenActiveTrip}
          onChange={(v) => update({ autoOpenActiveTrip: v })}
        />
        <Toggle
          label="Keep the screen awake during a trip"
          hint="Useful on a driver's device so GPS keeps reporting."
          value={prefs.keepScreenAwake}
          onChange={(v) => update({ keepScreenAwake: v })}
        />
      </div>


      <div className="rq-card">
        <h2 className="rq-card-title">Session</h2>
        <p className="rq-card-sub">Sign out of this device. Your bookings stay on the server.</p>
        <button
          className="rq-btn danger"
          style={{ marginTop: 14 }}
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          <LogOut size={17} /> Log out
        </button>
      </div>
    </>
  );
}
