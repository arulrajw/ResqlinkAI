/**
 * Citizen dashboard chrome: the original topbar, red sidebar and SOS card,
 * lifted out of the old Dashboard page so every citizen route shares it.
 *
 * The stylesheet is the exact CSS the original page carried inline; it is
 * injected per-page so the class names stay scoped the way they were.
 */

import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Ambulance,
  Bell,
  ChevronDown,
  Heart,
  HeartPulse,
  History,
  Home,
  Map,
  Menu,
  Phone,
  Send,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';

import citizenCss from '../../styles/citizen-dashboard.css?raw';
import ConnectionBadge from '../ConnectionBadge';
import { useStore } from '../../store/useStore';
import { useTranslation, type TranslationKey } from '../../i18n/useTranslation';

const NAV: { key: TranslationKey, icon: any, path: string }[] = [
  { key: 'nav.dashboard', icon: Home, path: '/citizen/dashboard' },
  { key: 'nav.request', icon: Ambulance, path: '/citizen/request' },
  { key: 'nav.track', icon: Send, path: '/citizen/track' },
  { key: 'nav.history', icon: History, path: '/citizen/history' },
  { key: 'nav.patients', icon: Users, path: '/citizen/patients' },
  { key: 'nav.ambulances' as TranslationKey, icon: Map, path: '/citizen/ambulances' },
  { key: 'nav.profile', icon: User, path: '/citizen/profile' },
  { key: 'nav.settings', icon: Settings, path: '/citizen/settings' },
];

export default function CitizenShell({ children }: { children: ReactNode }) {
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

  const initials = (user?.name ?? 'Citizen User')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <>
      <style>{citizenCss}</style>

      <div className="resqlink-app">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-btn" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Menu">
              {sidebarOpen ? <X size={25} /> : <Menu size={25} />}
            </button>
            <div className="top-brand">
              <div className="top-brand-icon">
                <HeartPulse size={23} strokeWidth={2.5} />
              </div>
              <div className="top-brand-name">ResQLink AI</div>
            </div>
          </div>

          <div className="topbar-right">
            <button onClick={toggleLanguage} style={{ background: 'white', border: '1px solid #e2e8f0', padding: '6px 12px', borderRadius: '12px', cursor: 'pointer', fontWeight: 600, color: '#475569', fontSize: 12 }}>
              {language === 'en' ? 'தமிழ்' : 'English'}
            </button>
            <ConnectionBadge />
            <button className="notification-btn" onClick={() => navigate('/citizen/track')} aria-label="Notifications">
              <Bell size={20} />
              <span className="notification-dot" />
            </button>

            <div className="profile-wrapper">
              <button className="profile-btn" onClick={() => setProfileOpen(!profileOpen)}>
                <div className="avatar">{initials}</div>
                <div className="profile-details">
                  <div className="profile-name">{user?.name ?? 'Citizen User'}</div>
                  <div className="profile-role">Citizen</div>
                </div>
                <ChevronDown size={16} />
              </button>

              {profileOpen && (
                <div className="profile-dropdown">
                  <div className="dropdown-item" onClick={() => { setProfileOpen(false); navigate('/citizen/profile'); }}>
                    {t('nav.profile')}
                  </div>
                  <div className="dropdown-item" onClick={() => { setProfileOpen(false); navigate('/citizen/settings'); }}>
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

        <aside className={`sidebar ${sidebarOpen ? 'mobile-open' : ''}`}>
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon">
              <HeartPulse size={27} />
            </div>
            <div className="sidebar-logo-text">ResQLink AI</div>
          </div>

          <nav className="nav">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  className={`nav-button ${location.pathname === item.path ? 'active' : ''}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon size={20} />
                  <span>{t(item.key)}</span>
                </Link>
              );
            })}
          </nav>

          <div className="sos-card">
            <div className="sos-title">
              Emergency
              <br />
              SOS
            </div>
            <a className="sos-button" href="tel:108">
              <Phone size={16} />
              Dial 108
            </a>
          </div>
        </aside>

        {sidebarOpen && <div className="mobile-overlay" onClick={() => setSidebarOpen(false)} />}

        <main className="main">
          <div className="content">{children}</div>
        </main>
      </div>
    </>
  );
}
