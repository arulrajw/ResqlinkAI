import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../../store/useStore';
import apiService, { ApiError } from '../../services/apiService';
import { lanUrls } from '../../services/config';
import { useTranslation } from '../../i18n/useTranslation';
import './Login.css';

type Role = 'citizen' | 'driver' | 'hospital';

const portalConfig = {
    citizen: {
        role: "Citizen",
        color: "#E53935", // Red
        colorDark: "#C62828",
        placeholder: "citizen@resqlink.com",
        icon: "fa-solid fa-user",
        title: "Faster Response. Better Care. Saving Lives.",
        redirect: "/citizen/dashboard",
        brandTagline: "Smart Emergency Response",
        heroTitlePrefix: "AI-Powered ",
        heroTitleHighlight: "Emergency Response",
        heroTitleSuffix: " System",
        heroSubtitle: "Connect citizens, ambulance drivers, hospitals, and emergency administrators through one intelligent AI-powered platform that reduces response time and saves lives.",
        glassCards: [
            { header: "🟢 AI Dispatch Active", body: "Finding nearest ambulance..." },
            { header: "🚑 Ambulance", body: "ETA 4 mins" },
            { header: "🏥 Hospital Ready", body: "Emergency Team Available" }
        ],
        stats: [
            { icon: "🚑", val: "56", label: "Active Ambulances" },
            { icon: "❤️", val: "128", label: "Emergencies Today" },
            { icon: "🏥", val: "120+", label: "Partner Hospitals" },
            { icon: "⚡", val: "98.7%", label: "Success Rate" }
        ]
    },
    driver: {
        role: "Driver",
        color: "#10B981", // Green
        colorDark: "#047857",
        placeholder: "driver@resqlink.com",
        icon: "fa-solid fa-truck-medical",
        title: "Emergency Medical Transport & Dispatch.",
        redirect: "/driver/dashboard",
        brandTagline: "Driver Dispatch Portal",
        heroTitlePrefix: "Intelligent ",
        heroTitleHighlight: "Ambulance Routing",
        heroTitleSuffix: " & Dispatch",
        heroSubtitle: "Receive real-time AI-optimized routes, coordinate directly with ERs, and bypass traffic to ensure patients arrive safely and rapidly.",
        glassCards: [
            { header: "📍 Live Routing", body: "AI Traffic Bypass Active" },
            { header: "🚨 Priority Signal", body: "Green Lights Ahead" },
            { header: "⏱️ Patient Handoff", body: "ER Team Notified" }
        ],
        stats: [
            { icon: "🗺️", val: "12", label: "Active Trips" },
            { icon: "⏱️", val: "4.2m", label: "Avg Response" },
            { icon: "🛣️", val: "1,204", label: "Miles Driven" },
            { icon: "⭐", val: "4.9", label: "Driver Rating" }
        ]
    },
    hospital: {
        role: "Hospital",
        color: "#2563EB", // Blue
        colorDark: "#1D4ED8",
        placeholder: "hospital@resqlink.com",
        icon: "fa-solid fa-suitcase-medical",
        title: "Patient Handoff & ER Capacity Management.",
        redirect: "/hospital/dashboard",
        brandTagline: "ER Capacity Management",
        heroTitlePrefix: "Real-time ",
        heroTitleHighlight: "Patient Handoff",
        heroTitleSuffix: " Dashboard",
        heroSubtitle: "Monitor incoming ambulances live, prepare trauma bays before arrival, and optimize ER bed capacity with predictive AI.",
        glassCards: [
            { header: "🚑 Incoming Trauma", body: "ETA 3 mins" },
            { header: "🛏️ Bay 4 Ready", body: "Trauma Team Standby" },
            { header: "📊 Capacity Normal", body: "45 Beds Available" }
        ],
        stats: [
            { icon: "🚑", val: "8", label: "Incoming Patients" },
            { icon: "🛏️", val: "45", label: "Available Beds" },
            { icon: "⚕️", val: "12", label: "On-Call Staff" },
            { icon: "⏱️", val: "2.1m", label: "Handoff Time" }
        ]
    }
};

export default function Login() {
    const setUser = useStore(state => state.setUser);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const roleParam = searchParams.get('role');
    const initialRole = (roleParam && ['citizen', 'driver', 'hospital'].includes(roleParam))
        ? (roleParam as Role)
        : 'citizen';
    const [selectedRole, setSelectedRole] = useState<Role>(initialRole);
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const { t, language, setLanguage } = useTranslation();

    const toggleLanguage = () => {
      setLanguage(language === 'en' ? 'ta' : 'en');
    };

    const config = portalConfig[selectedRole];
    const urls = lanUrls();

    // Pre-fill the demo account for the selected portal and retheme the page.
    useEffect(() => {
        setEmail(config.placeholder);
        setPassword("password123");
        setError(null);
        document.documentElement.style.setProperty('--primary', config.color);
    }, [selectedRole]);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (email.trim() === "") {
            setError("Please enter your email address.");
            return;
        }
        if (password.trim() === "") {
            setError("Please enter your password.");
            return;
        }

        setLoading(true);

        try {
            // The backend is the single source of truth for who this user is.
            // The role in the response - not the portal tab - decides where we go.
            const user = await apiService.login(email.trim(), password);
            setUser(user);
            navigate(`/${user.role}/dashboard`, { replace: true });
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Login failed. Check that the backend is running and reachable on this network."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page" style={{ '--primary': config.color, '--primary-dark': config.colorDark } as React.CSSProperties}>
            <Link to="/" className="home-btn" title="Back to Home">
                <i className="fa-solid fa-house"></i>
            </Link>
            
            {/* Left Panel */}
            <div className="left-panel premium-hero">
                <div className="radial-glow"></div>
                <div className="particles-container">
                    <div className="particle p1"></div>
                    <div className="particle p2"></div>
                    <div className="particle p3"></div>
                    <div className="particle p4"></div>
                    <div className="particle p5"></div>
                </div>

                <div className="top-branding">
                    <div className="logo-premium">
                        <div className="logo-icon">
                            <i className="fa-solid fa-shield-heart"></i>
                        </div>
                        <div className="logo-text">
                            <span className="brand-name">ResQLink AI</span>
                        </div>
                    </div>
                </div>

                <div className="hero-content-premium">
                    <h2>{config.heroTitlePrefix}<span className="highlight-text">{config.heroTitleHighlight}</span>{config.heroTitleSuffix}</h2>
                    <p>{config.heroSubtitle}</p>
                </div>

                <div className="hero-illustration">
                    <div className="illustration-wrapper">
                        {/* Smartphone mockup */}
                        <div className="smartphone-mockup">
                            <div className="map-screen">
                                <svg className="route-dashed" viewBox="0 0 100 200">
                                    <path d="M 20 20 C 50 80, 80 120, 50 180" fill="none" stroke="var(--primary)" strokeWidth="4" strokeDasharray="8 8" />
                                </svg>
                                <div className="map-pin sos-loc"><i className="fa-solid fa-location-dot"></i></div>
                                <div className="map-pin hospital-loc"><i className="fa-solid fa-hospital"></i></div>
                                <div className="amb-moving-loc"><i className="fa-solid fa-truck-medical"></i></div>
                            </div>
                        </div>

                        {/* Floating Status Cards */}
                        <div className="glass-card status-card-1">
                            <div className="gc-header">{config.glassCards[0].header}</div>
                            <div className="gc-body">{config.glassCards[0].body}</div>
                        </div>
                        
                        <div className="glass-card status-card-2">
                            <div className="gc-header">{config.glassCards[1].header}</div>
                            <div className="gc-body">{config.glassCards[1].body}</div>
                        </div>

                        <div className="glass-card status-card-3">
                            <div className="gc-header">{config.glassCards[2].header}</div>
                            <div className="gc-body">{config.glassCards[2].body}</div>
                        </div>
                    </div>
                </div>

                <div className="stats-premium">
                    <div className="p-stat-card">
                        <div className="icon-circle">{config.stats[0].icon}</div>
                        <div className="stat-data">
                            <h3>{config.stats[0].val}</h3>
                            <p>{config.stats[0].label}</p>
                        </div>
                    </div>
                    <div className="p-stat-card">
                        <div className="icon-circle">{config.stats[1].icon}</div>
                        <div className="stat-data">
                            <h3>{config.stats[1].val}</h3>
                            <p>{config.stats[1].label}</p>
                        </div>
                    </div>
                    <div className="p-stat-card">
                        <div className="icon-circle">{config.stats[2].icon}</div>
                        <div className="stat-data">
                            <h3>{config.stats[2].val}</h3>
                            <p>{config.stats[2].label}</p>
                        </div>
                    </div>
                    <div className="p-stat-card">
                        <div className="icon-circle">{config.stats[3].icon}</div>
                        <div className="stat-data">
                            <h3>{config.stats[3].val}</h3>
                            <p>{config.stats[3].label}</p>
                        </div>
                    </div>
                </div>

                <div className="bottom-decoration">
                    <svg className="ecg-line" viewBox="0 0 1000 100" preserveAspectRatio="none">
                        <path d="M 0 50 L 300 50 L 320 20 L 340 80 L 360 50 L 600 50 L 620 10 L 650 90 L 670 50 L 1000 50" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
                        <path className="ecg-pulse" d="M 0 50 L 300 50 L 320 20 L 340 80 L 360 50 L 600 50 L 620 10 L 650 90 L 670 50 L 1000 50" fill="none" stroke="#fff" strokeWidth="3" />
                    </svg>
                </div>
            </div>

            {/* Right Panel */}
            <div className="right-panel">
                <button 
                  className="lang-toggle-btn" 
                  onClick={toggleLanguage}
                  style={{ position: 'absolute', top: '2rem', left: '55%', transform: 'translateX(-50%)', background: 'transparent', border: '1px solid rgba(0,0,0,0.1)', padding: '6px 12px', borderRadius: '12px', cursor: 'pointer', fontWeight: 600, color: '#475569', zIndex: 10 }}
                >
                  {language === 'en' ? 'தமிழ்' : 'English'}
                </button>
                <div className="login-card">
                    {/* Emergency Fast-track without login */}
                    <div style={{
                        background: 'linear-gradient(135deg, rgba(239, 48, 53, 0.12) 0%, rgba(185, 28, 28, 0.05) 100%)',
                        border: '1.5px solid #f87171',
                        borderRadius: 14,
                        padding: '12px 14px',
                        marginBottom: 16,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{
                                width: 34,
                                height: 34,
                                borderRadius: '50%',
                                background: '#ef3035',
                                color: 'white',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 16,
                                flexShrink: 0
                            }}>
                                <i className="fa-solid fa-truck-medical"></i>
                            </div>
                            <div>
                                <strong style={{ display: 'block', fontSize: 13, color: '#0f172a' }}>Emergency? Direct Dispatch</strong>
                                <small style={{ color: '#64748b', fontSize: 11.5 }}>No account or registration needed</small>
                            </div>
                        </div>
                        <Link
                            to="/anonymous-request"
                            style={{
                                background: '#ef3035',
                                color: 'white',
                                borderRadius: 10,
                                padding: '8px 14px',
                                fontSize: 12.5,
                                fontWeight: 800,
                                textDecoration: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                boxShadow: '0 4px 12px rgba(239, 48, 53, 0.35)'
                            }}
                        >
                            Request Ambulance Without Login &rarr;
                        </Link>
                    </div>

                    <h1>{t('auth.welcome')}!</h1>
                    <p className="subtitle">{t('auth.subtitle')}</p>

                    <div className="portal-selector">
                        {(Object.keys(portalConfig) as Role[]).map(role => (
                            <button 
                                key={role}
                                type="button"
                                className={`portal ${selectedRole === role ? 'active' : ''}`}
                                onClick={() => setSelectedRole(role)}
                                style={selectedRole === role ? { background: portalConfig[role].color, boxShadow: `0 10px 25px ${portalConfig[role].color}40` } : {}}
                            >
                                <i className={portalConfig[role].icon}></i>
                                {portalConfig[role].role}
                            </button>
                        ))}
                    </div>

                    {error && (
                        <div
                            role="alert"
                            style={{
                                background: '#fef2f2',
                                border: '1px solid #fecaca',
                                color: '#b91c1c',
                                borderRadius: 12,
                                padding: '12px 14px',
                                fontSize: 13,
                                fontWeight: 600,
                                lineHeight: 1.5,
                                marginBottom: 16,
                            }}
                        >
                            {error}
                        </div>
                    )}

                    <form id="loginForm" onSubmit={handleLogin}>
                        <div className="input-group">
                            <label>{t('auth.email')}</label>
                            <div className="input-box">
                                <i className="fa-regular fa-envelope"></i>
                                <input 
                                    type="email" 
                                    id="email" 
                                    placeholder={config.placeholder}
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="input-group">
                            <label>{t('auth.password')}</label>
                            <div className="input-box">
                                <i className="fa-solid fa-lock"></i>
                                <input 
                                    type={showPassword ? "text" : "password"} 
                                    id="password" 
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                                <button 
                                    type="button" 
                                    id="togglePassword"
                                    onClick={() => setShowPassword(!showPassword)}
                                >
                                    {showPassword ? <i className="fa-regular fa-eye-slash"></i> : <i className="fa-regular fa-eye"></i>}
                                </button>
                            </div>
                        </div>



                        <button 
                            type="submit" 
                            className="login-btn"
                            disabled={loading}
                            style={{ background: `linear-gradient(135deg, ${config.color}, #000)` }}
                        >
                            {loading ? (
                                <><i className="fa-solid fa-spinner fa-spin"></i> Authenticating...</>
                            ) : (
                                <>
                                    {t('auth.loginBtn')} <span id="roleText"></span>
                                    <i className="fa-solid fa-arrow-right"></i>
                                </>
                            )}
                        </button>
                    </form>

                    <div className="secure">
                        <span></span>
                        <p><i className="fa-solid fa-lock"></i> Secure System Login</p>
                        <span></span>
                    </div>

                    <div className="signup-prompt">
                        {t('auth.noAccount')} <Link to="/signup">{t('auth.createAccount')}</Link>
                    </div>
                </div>
            </div>

        </div>
    );
}
