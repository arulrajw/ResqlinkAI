/**
 * Driver dashboard chrome: the original topbar, green sidebar and support card,
 * plus the online/offline control which now writes to the backend.
 */

import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  ChevronDown,
  ClipboardList,
  HeartPulse,
  History,
  Home,
  Map,
  Menu,
  Phone,
  Settings,
  User,
  X,
} from 'lucide-react';

import driverCss from '../../styles/driver-dashboard.css?raw';
import ConnectionBadge from '../ConnectionBadge';
import { useStore } from '../../store/useStore';
import { useTranslation, type TranslationKey } from '../../i18n/useTranslation';

const NAV: { key: TranslationKey, icon: any, path: string }[] = [
  { key: 'nav.dashboard', icon: Home, path: '/driver/dashboard' },
  { key: 'nav.requests', icon: ClipboardList, path: '/driver/requests' },
  { key: 'nav.active', icon: Activity, path: '/driver/active' },
  { key: 'nav.location', icon: Map, path: '/driver/location' },
  { key: 'nav.history', icon: History, path: '/driver/history' },
  { key: 'nav.hospitals' as TranslationKey, icon: HeartPulse, path: '/driver/hospitals' },
  { key: 'nav.profile', icon: User, path: '/driver/profile' },
  { key: 'nav.settings', icon: Settings, path: '/driver/settings' },
];

export default function DriverShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const logout = useStore((s) => s.logout);
  const { t, language, setLanguage } = useTranslation();

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'ta' : 'en');
  };

  const initials = (user?.name ?? 'Driver')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <>
      <style>{driverCss}</style>

      <div>
        <header className="driver-topbar">
          <div className="driver-top-left">
            <button className="driver-menu" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Menu">
              {sidebarOpen ? <X size={25} /> : <Menu size={25} />}
            </button>
            <div className="driver-brand">
              <div className="driver-brand-icon">
                <HeartPulse size={23} />
              </div>
              <div className="driver-brand-name">ResQLink AI</div>
            </div>
          </div>

          <div className="driver-top-right">
            <button onClick={toggleLanguage} style={{ background: 'white', border: '1px solid #e2e8f0', padding: '6px 12px', borderRadius: '12px', cursor: 'pointer', fontWeight: 600, color: '#475569', fontSize: 12 }}>
              {language === 'en' ? 'தமிழ்' : 'English'}
            </button>
            <ConnectionBadge />
            <button className="driver-notification" onClick={() => navigate('/driver/requests')} aria-label="Requests">
              <Bell size={20} />
              <span className="notification-dot" />
            </button>

            <div className="driver-profile-wrapper">
              <button className="driver-profile" onClick={() => setProfileOpen(!profileOpen)}>
                <div className="driver-avatar">{initials}</div>
                <div className="driver-profile-info">
                  <div className="driver-name">{user?.name ?? 'Driver'}</div>
                  <div className="driver-role">{user?.ambulance_number ?? 'Driver'}</div>
                </div>
                <ChevronDown size={16} />
              </button>

              {profileOpen && (
                <div className="driver-dropdown">
                  <div className="dropdown-item" onClick={() => { setProfileOpen(false); navigate('/driver/profile'); }}>
                    {t('nav.profile')}
                  </div>
                  <div className="dropdown-item" onClick={() => { setProfileOpen(false); navigate('/driver/settings'); }}>
                    {t('nav.settings')}
                  </div>
                  <div className="dropdown-item" onClick={() => { logout(); navigate('/login'); }}>
                    {t('nav.logout')}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <aside className={`driver-sidebar ${sidebarOpen ? 'mobile-open' : ''}`}>
          <div className="driver-sidebar-logo">
            <div className="driver-sidebar-logo-icon">
              <HeartPulse size={27} />
            </div>
            <div className="driver-sidebar-logo-text">ResQLink AI</div>
          </div>

          <nav className="driver-nav">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  className={`driver-nav-button ${location.pathname === item.path ? 'active' : ''}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon size={20} />
                  <span>{t(item.key)}</span>
                </Link>
              );
            })}
          </nav>

          <div className="support-card">
            <div className="support-title">Emergency Support</div>
            <a className="support-button" href="tel:108">
              <Phone size={15} />
              Call Control Room
            </a>
          </div>
        </aside>

        {sidebarOpen && <div className="mobile-overlay" onClick={() => setSidebarOpen(false)} />}

        <main className="driver-main">
          <div className="driver-content">{children}</div>
        </main>
      </div>
    </>
  );
}
