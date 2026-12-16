/**
 * Hospital dashboard chrome: the original blue topbar, sidebar and emergency
 * card. Navigation now points at routes that actually exist and are functional.
 */

import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Ambulance,
  Bell,
  Building2,
  ChevronDown,
  ClipboardList,
  HeartPulse,
  Hospital as HospitalIcon,
  LayoutDashboard,
  Menu,
  Phone,
  Plus,
  Settings,
  Siren,
  UserRound,
  X,
} from 'lucide-react';

import hospitalCss from '../../styles/hospital-dashboard.css?raw';
import ConnectionBadge from '../ConnectionBadge';
import { useStore } from '../../store/useStore';
import { useTranslation, type TranslationKey } from '../../i18n/useTranslation';

const NAV: { key: TranslationKey, icon: any, path: string }[] = [
  { key: 'nav.dashboard', icon: LayoutDashboard, path: '/hospital/dashboard' },
  { key: 'nav.incoming', icon: Ambulance, path: '/hospital/incoming' },
  { key: 'nav.tracking', icon: Siren, path: '/hospital/tracking' },
  { key: 'nav.patients', icon: UserRound, path: '/hospital/patients' },
  { key: 'nav.emergency', icon: ClipboardList, path: '/hospital/emergency' },
  { key: 'nav.history', icon: Building2, path: '/hospital/history' },
  { key: 'nav.settings', icon: Settings, path: '/hospital/settings' },
];

export default function HospitalShell({ children }: { children: ReactNode }) {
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

  const hospitalName = user?.name ?? 'LifeLink Hospital';
  const initials = hospitalName
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <>
      <style>{hospitalCss}</style>

      <div className="hospital-app">
        <header className="hospital-topbar">
          <div className="topbar-left">
            <button className="menu-button" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Open menu">
              {sidebarOpen ? <X size={25} /> : <Menu size={25} />}
            </button>
            <div className="brand">
              <div className="brand-icon">
                <Plus size={30} strokeWidth={3} />
              </div>
              <div>
                <div className="brand-title">{hospitalName}</div>
                <div className="brand-subtitle">Emergency Receiving Control</div>
              </div>
            </div>
          </div>

          <div className="topbar-right">
            <button onClick={toggleLanguage} style={{ background: 'white', border: '1px solid #e2e8f0', padding: '6px 12px', borderRadius: '12px', cursor: 'pointer', fontWeight: 600, color: '#475569', fontSize: 12 }}>
              {language === 'en' ? 'தமிழ்' : 'English'}
            </button>
            <ConnectionBadge />
            <button className="notification-button" onClick={() => navigate('/hospital/incoming')} aria-label="Incoming">
              <Bell size={21} />
              <span className="notification-dot" />
            </button>

            <div className="profile-wrapper">
              <button className="profile-button" onClick={() => setProfileOpen(!profileOpen)}>
                <div className="avatar">{initials}</div>
                <div className="profile-info">
                  <div className="profile-name">{hospitalName}</div>
                  <div className="profile-role">Hospital</div>
                </div>
                <ChevronDown size={17} />
              </button>

              {profileOpen && (
                <div className="profile-menu">
                  <div className="profile-menu-item" onClick={() => { setProfileOpen(false); navigate('/hospital/settings'); }}>
                    {t('nav.settings')}
                  </div>
                  <div className="profile-menu-item" onClick={() => { setProfileOpen(false); navigate('/hospital/emergency'); }}>
                    {t('nav.emergency')}
                  </div>
                  <div className="profile-menu-item" onClick={() => { logout(); navigate('/login'); }}>
                    {t('nav.logout')}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <aside className={`hospital-sidebar ${sidebarOpen ? 'mobile-open' : ''}`}>
          <div className="sidebar-brand">
            <div className="sidebar-brand-icon">
              <HospitalIcon size={22} />
            </div>
            <div className="sidebar-brand-text">{hospitalName}</div>
          </div>

          <nav className="nav-list">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon size={20} />
                  <span>{t(item.key)}</span>
                </Link>
              );
            })}
          </nav>

          <div className="emergency-card">
            <div className="emergency-card-title">
              <HeartPulse size={25} />
              Emergency Help
            </div>
            <a className="emergency-call" href="tel:108">
              <Phone size={17} />
              Call 108
            </a>
          </div>
        </aside>

        {sidebarOpen && <div className="mobile-overlay" onClick={() => setSidebarOpen(false)} />}

        <main className="hospital-main">
          <div className="dashboard-container">{children}</div>
        </main>
      </div>
    </>
  );
}
