import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from '../i18n/useTranslation';
import './Landing.css';

type DashboardTab = 'citizen' | 'driver' | 'hospital';

const dashboardData = {
  citizen: {
    title: 'Citizen Emergency Center',
    description:
      'Request emergency assistance, share your location instantly and track your ambulance in real time.',
    icon: 'fa-users',
    color: 'red',
    stats: [
      ['04:21', 'Ambulance ETA'],
      ['98%', 'Location accuracy'],
      ['24/7', 'Emergency support'],
    ],
  },
  driver: {
    title: 'Ambulance Command Center',
    description:
      'Receive intelligent emergency assignments, navigate optimized routes and update patient status.',
    icon: 'fa-truck-medical',
    color: 'green',
    stats: [
      ['P1', 'Emergency priority'],
      ['2.4 km', 'Distance'],
      ['04:21', 'Estimated arrival'],
    ],
  },
  hospital: {
    title: 'Hospital Emergency Center',
    description:
      'Prepare your emergency team before the ambulance arrives with live ETA and patient information.',
    icon: 'fa-hospital',
    color: 'blue',
    stats: [
      ['04:21', 'Arrival ETA'],
      ['02', 'Beds available'],
      ['READY', 'ER status'],
    ],
  },
};

const features = [
  {
    icon: 'fa-brain',
    title: 'AI Smart Dispatch',
    text: 'Intelligent ambulance assignment based on distance, availability and emergency priority.',
  },
  {
    icon: 'fa-location-crosshairs',
    title: 'Live GPS Tracking',
    text: 'Track ambulances in real time from request to hospital arrival.',
  },
  {
    icon: 'fa-route',
    title: 'Dynamic Routing',
    text: 'Find efficient routes while adapting to changing traffic conditions.',
  },
  {
    icon: 'fa-hospital',
    title: 'Hospital Coordination',
    text: 'Notify hospitals early so emergency teams can prepare before arrival.',
  },
  {
    icon: 'fa-bell',
    title: 'Instant Alerts',
    text: 'Keep citizens, drivers, dispatchers and hospitals synchronized.',
  },
  {
    icon: 'fa-chart-line',
    title: 'Response Analytics',
    text: 'Monitor response time, ambulance utilization and emergency activity.',
  },
];

const workflow = [
  {
    number: '01',
    icon: 'fa-mobile-screen-button',
    title: 'SOS Request',
    text: 'Citizen sends an emergency request.',
  },
  {
    number: '02',
    icon: 'fa-brain',
    title: 'AI Analysis',
    text: 'System analyzes location and priority.',
  },
  {
    number: '03',
    icon: 'fa-truck-medical',
    title: 'Smart Dispatch',
    text: 'Nearest suitable ambulance is assigned.',
  },
  {
    number: '04',
    icon: 'fa-route',
    title: 'Live Navigation',
    text: 'Driver receives optimized routing.',
  },
  {
    number: '05',
    icon: 'fa-hospital',
    title: 'Hospital Ready',
    text: 'Emergency team receives arrival alert.',
  },
];

const faqs = [
  {
    question: 'How does ResQLink AI work?',
    answer:
      'ResQLink AI connects citizens, ambulances, emergency dispatch and hospitals through a unified emergency response platform. The system uses location data and intelligent dispatch logic to coordinate the response.',
  },
  {
    question: 'How is an ambulance selected?',
    answer:
      'The platform can consider ambulance availability, location, emergency priority and routing information when determining an appropriate emergency vehicle.',
  },
  {
    question: 'Can I track my ambulance?',
    answer:
      'Yes. Once an ambulance is assigned, the citizen dashboard can display its live location and estimated arrival information.',
  },
  {
    question: 'How are hospitals notified?',
    answer:
      'Hospital users can receive incoming emergency information and ambulance ETA so that the emergency department can prepare in advance.',
  },
];

export default function Landing() {
  const navigate = useNavigate();

  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const [activeTab, setActiveTab] = useState<DashboardTab>('citizen');
  const { t, language, setLanguage } = useTranslation();

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'ta' : 'en');
  };

  const toggleFaq = (index: number) => {
    setActiveFaq(activeFaq === index ? null : index);
  };

  const goLogin = (role?: DashboardTab | React.MouseEvent) => {
    if (typeof role === 'string') {
      navigate(`/login?role=${role}`);
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="resqlink-page">

      {/* =========================================================
          NAVBAR
      ========================================================= */}
      <header className="landing-header">
        <div className="landing-container nav-container">

          <Link to="/" className="brand">
            <div className="brand-symbol">
              <i className="fa-solid fa-heart-pulse" />
            </div>

            <div className="brand-copy">
              <strong>
                ResQLink <span>AI</span>
              </strong>
              <small>Emergency Response Network</small>
            </div>
          </Link>

          <nav className="nav-links">
            <a href="#features">Features</a>
            <a href="#workflow">How it works</a>
            <a href="#portals">Portals</a>
            <a href="#live-system">Live system</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div className="nav-actions">
            <button className="btn" style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: 'white' }} onClick={toggleLanguage}>
              {language === 'en' ? 'தமிழ்' : 'English'}
            </button>

            <Link to="/anonymous-request" className="btn btn-emergency" style={{ textDecoration: 'none' }}>
              <i className="fa-solid fa-truck-medical" />
              Request Ambulance Without Login
            </Link>

            <Link to="/login" className="btn btn-login">
              {t('common.signin')}
            </Link>
          </div>

        </div>
      </header>

      {/* =========================================================
          HERO
      ========================================================= */}
      <section className="hero-section">

        <div className="hero-grid-bg" />
        <div className="hero-glow hero-glow-red" />
        <div className="hero-glow hero-glow-blue" />

        <div className="landing-container hero-container">

          <div className="hero-content">

            <div className="hero-badge">
              <span className="status-dot" />
              {t('landing.badge')}
            </div>

            <h1>
              {t('landing.hero.title1')}
              <span> {t('landing.hero.title2')}</span>
              <br />
              {t('landing.hero.title3')}
              <strong> {t('landing.hero.title4')}</strong>
            </h1>

            <p className="hero-description">
              {t('landing.hero.desc')}
            </p>

            <div className="hero-actions">

              <Link
                to="/anonymous-request"
                className="btn btn-emergency btn-large"
                style={{
                  textDecoration: 'none',
                  background: 'linear-gradient(135deg, #ef3035 0%, #b91c1c 100%)',
                  boxShadow: '0 10px 30px rgba(239, 48, 53, 0.55)',
                  border: '2px solid rgba(255, 255, 255, 0.2)',
                }}
              >
                <i className="fa-solid fa-truck-medical" />
                Request Ambulance Without Login
              </Link>

              <button
                className="btn btn-secondary btn-large"
                onClick={goLogin}
              >
                <i className="fa-solid fa-lock" />
                Sign In to Portal
              </button>

            </div>

            <div className="hero-trust">

              <div className="trust-item">
                <i className="fa-solid fa-circle-check" />
                <span>AI Dispatch</span>
              </div>

              <div className="trust-item">
                <i className="fa-solid fa-location-crosshairs" />
                <span>Live GPS</span>
              </div>

              <div className="trust-item">
                <i className="fa-solid fa-shield-halved" />
                <span>Secure System</span>
              </div>

            </div>

          </div>

          {/* HERO COMMAND CENTER */}
          <div className="hero-visual">

            <div className="floating-card floating-top">
              <div className="floating-icon blue">
                <i className="fa-solid fa-brain" />
              </div>

              <div>
                <small>AI DISPATCH</small>
                <strong>Analyzing emergency</strong>
              </div>

              <span className="pulse-status" />
            </div>

            <div className="command-card">

              <div className="command-header">

                <div className="command-title">
                  <div className="command-icon">
                    <i className="fa-solid fa-heart-pulse" />
                  </div>

                  <div>
                    <strong>ResQLink Command</strong>
                    <small>Emergency Operations</small>
                  </div>
                </div>

                <div className="live-status">
                  <span />
                  LIVE
                </div>

              </div>

              <div className="command-map">

                <div className="map-lines" />

                <div className="map-road road-1" />
                <div className="map-road road-2" />
                <div className="map-road road-3" />

                <div className="map-marker marker-user">
                  <i className="fa-solid fa-person" />
                </div>

                <div className="map-marker marker-ambulance">
                  <i className="fa-solid fa-truck-medical" />
                </div>

                <div className="map-marker marker-hospital">
                  <i className="fa-solid fa-hospital" />
                </div>

                <div className="map-label user-label">
                  <strong>SOS</strong>
                  <small>Priority 01</small>
                </div>

                <div className="map-label ambulance-label">
                  <strong>AMB-042</strong>
                  <small>4 min away</small>
                </div>

                <div className="map-label hospital-label">
                  <strong>City ER</strong>
                  <small>Ready</small>
                </div>

                <div className="map-controls">
                  <button>+</button>
                  <button>−</button>
                </div>

              </div>

              <div className="command-bottom">

                <div className="emergency-summary">

                  <div className="summary-icon">
                    <i className="fa-solid fa-bolt" />
                  </div>

                  <div>
                    <small>ACTIVE EMERGENCY</small>
                    <strong>Medical Assistance Required</strong>
                  </div>

                  <span className="priority-tag">
                    P1
                  </span>

                </div>

                <div className="eta-panel">

                  <div>
                    <span>AMBULANCE ETA</span>
                    <strong>04:21</strong>
                  </div>

                  <div className="eta-progress">
                    <span />
                  </div>

                  <small>
                    <i className="fa-solid fa-wand-magic-sparkles" />
                    AI route optimized
                  </small>

                </div>

              </div>

            </div>

            <div className="floating-card floating-bottom">

              <div className="floating-icon green">
                <i className="fa-solid fa-hospital" />
              </div>

              <div>
                <small>HOSPITAL</small>
                <strong>ER team notified</strong>
              </div>

              <i className="fa-solid fa-circle-check check-icon" />

            </div>

          </div>

        </div>

      </section>

      {/* =========================================================
          LIVE METRICS
      ========================================================= */}
      <section className="metrics-section">

        <div className="landing-container metrics-grid">

          <div className="metric-card">
            <div className="metric-icon red">
              <i className="fa-solid fa-truck-medical" />
            </div>

            <div>
              <strong>250+</strong>
              <span>Connected Ambulances</span>
            </div>

            <small className="metric-live">
              <span /> LIVE
            </small>
          </div>

          <div className="metric-card">
            <div className="metric-icon blue">
              <i className="fa-solid fa-hospital" />
            </div>

            <div>
              <strong>120+</strong>
              <span>Partner Hospitals</span>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-icon green">
              <i className="fa-solid fa-heart-pulse" />
            </div>

            <div>
              <strong>12.5K+</strong>
              <span>Emergency Responses</span>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-icon purple">
              <i className="fa-solid fa-bolt" />
            </div>

            <div>
              <strong>04:21</strong>
              <span>Sample Response ETA</span>
            </div>
          </div>

        </div>

      </section>

      {/* =========================================================
          FEATURES
      ========================================================= */}
      <section className="section features-section" id="features">

        <div className="landing-container">

          <div className="section-heading">

            <div className="section-kicker">
              <span />
              ONE INTELLIGENT PLATFORM
            </div>

            <h2>
              Built for the moments
              <span> that matter.</span>
            </h2>

            <p>
              Every part of ResQLink AI is designed around one goal:
              reducing friction between an emergency and the right response.
            </p>

          </div>

          <div className="features-grid">

            {features.map((feature, index) => (
              <div className="feature-card" key={feature.title}>

                <div className="feature-number">
                  0{index + 1}
                </div>

                <div className="feature-icon">
                  <i className={`fa-solid ${feature.icon}`} />
                </div>

                <h3>{feature.title}</h3>

                <p>{feature.text}</p>

                <div className="feature-arrow">
                  <i className="fa-solid fa-arrow-up-right-from-square" />
                </div>

              </div>
            ))}

          </div>

        </div>

      </section>

      {/* =========================================================
          WORKFLOW
      ========================================================= */}
      <section className="section workflow-section" id="workflow">

        <div className="landing-container">

          <div className="section-heading centered">

            <div className="section-kicker">
              <span />
              EMERGENCY RESPONSE
            </div>

            <h2>
              From SOS to
              <span> hospital care.</span>
            </h2>

            <p>
              One connected workflow. Multiple response teams.
              Real-time coordination.
            </p>

          </div>

          <div className="workflow-track">

            {workflow.map((item, index) => (
              <React.Fragment key={item.number}>

                <div className="workflow-step">

                  <div className="workflow-number">
                    {item.number}
                  </div>

                  <div className="workflow-icon">
                    <i className={`fa-solid ${item.icon}`} />
                  </div>

                  <h3>{item.title}</h3>

                  <p>{item.text}</p>

                </div>

                {index < workflow.length - 1 && (
                  <div className="workflow-connector">
                    <i className="fa-solid fa-chevron-right" />
                  </div>
                )}

              </React.Fragment>
            ))}

          </div>

        </div>

      </section>

      {/* =========================================================
          PORTALS
      ========================================================= */}
      <section className="section portals-section" id="portals">

        <div className="landing-container">

          <div className="section-heading centered">

            <div className="section-kicker">
              <span />
              CONNECTED USERS
            </div>

            <h2>
              One network.
              <span> Every role.</span>
            </h2>

            <p>
              Dedicated experiences for everyone involved in emergency care.
            </p>

          </div>

          <div className="portal-grid">

            <div className="portal-card citizen-card">

              <div className="portal-top">
                <div className="portal-icon">
                  <i className="fa-solid fa-user" />
                </div>

                <span className="portal-label">01 / CITIZEN</span>
              </div>

              <h3>Citizen Portal</h3>

              <p>
                Request help quickly and stay connected throughout
                the emergency response.
              </p>

              <ul>
                <li><i className="fa-solid fa-check" /> One-tap emergency request</li>
                <li><i className="fa-solid fa-check" /> Live ambulance tracking</li>
                <li><i className="fa-solid fa-check" /> Emergency history</li>
                <li><i className="fa-solid fa-check" /> Saved patient profiles</li>
              </ul>

              <button onClick={() => goLogin('citizen')}>
                Open Citizen Portal
                <i className="fa-solid fa-arrow-right" />
              </button>

            </div>

            <div className="portal-card driver-card">

              <div className="portal-top">
                <div className="portal-icon">
                  <i className="fa-solid fa-truck-medical" />
                </div>

                <span className="portal-label">02 / DRIVER</span>
              </div>

              <h3>Driver Portal</h3>

              <p>
                Turn emergency assignments into fast, informed
                patient response.
              </p>

              <ul>
                <li><i className="fa-solid fa-check" /> Priority assignments</li>
                <li><i className="fa-solid fa-check" /> Smart navigation</li>
                <li><i className="fa-solid fa-check" /> Patient information</li>
                <li><i className="fa-solid fa-check" /> Trip management</li>
              </ul>

              <button onClick={() => goLogin('driver')}>
                Open Driver Portal
                <i className="fa-solid fa-arrow-right" />
              </button>

            </div>

            <div className="portal-card hospital-card">

              <div className="portal-top">
                <div className="portal-icon">
                  <i className="fa-solid fa-hospital" />
                </div>

                <span className="portal-label">03 / HOSPITAL</span>
              </div>

              <h3>Hospital Portal</h3>

              <p>
                Prepare your emergency department before the
                patient reaches your doors.
              </p>

              <ul>
                <li><i className="fa-solid fa-check" /> Incoming patient alerts</li>
                <li><i className="fa-solid fa-check" /> Ambulance ETA</li>
                <li><i className="fa-solid fa-check" /> ER readiness</li>
                <li><i className="fa-solid fa-check" /> Bed management</li>
              </ul>

              <button onClick={() => goLogin('hospital')}>
                Open Hospital Portal
                <i className="fa-solid fa-arrow-right" />
              </button>

            </div>

          </div>

        </div>

      </section>

      {/* =========================================================
          LIVE DASHBOARD
      ========================================================= */}
      <section className="section dashboard-section" id="live-system">

        <div className="landing-container">

          <div className="dashboard-shell">

            <div className="dashboard-intro">

              <div className="section-kicker">
                <span />
                LIVE SYSTEM PREVIEW
              </div>

              <h2>
                See the emergency
                <span> network in action.</span>
              </h2>

              <p>
                Switch between the citizen, ambulance and hospital
                experiences to see how ResQLink AI connects every role.
              </p>

              <div className="dashboard-tabs">

                {(Object.keys(dashboardData) as DashboardTab[]).map(tab => (
                  <button
                    key={tab}
                    className={activeTab === tab ? 'active' : ''}
                    onClick={() => setActiveTab(tab)}
                  >
                    <i className={`fa-solid ${dashboardData[tab].icon}`} />
                    {tab}
                  </button>
                ))}

              </div>

              <button className="btn btn-emergency dashboard-button" onClick={goLogin}>
                Explore dashboard
                <i className="fa-solid fa-arrow-right" />
              </button>

            </div>

            <div className="dashboard-preview">

              <div className="preview-top">

                <div>
                  <small>RESQLINK / {activeTab.toUpperCase()}</small>
                  <h3>{dashboardData[activeTab].title}</h3>
                </div>

                <span className={`dashboard-status ${dashboardData[activeTab].color}`}>
                  <i /> SYSTEM ONLINE
                </span>

              </div>

              <div className="preview-map">

                <div className="preview-grid" />

                <div className="preview-route route-one" />
                <div className="preview-route route-two" />

                <div className="preview-pin pin-one">
                  <i className="fa-solid fa-location-dot" />
                </div>

                <div className="preview-pin pin-two">
                  <i className="fa-solid fa-truck-medical" />
                </div>

                <div className="preview-pin pin-three">
                  <i className="fa-solid fa-hospital" />
                </div>

                <div className="map-info-card">
                  <small>ACTIVE RESPONSE</small>
                  <strong>AMB-042</strong>
                  <span>
                    <i className="fa-solid fa-location-arrow" />
                    2.4 km away
                  </span>
                </div>

              </div>

              <div className="dashboard-stats">

                {dashboardData[activeTab].stats.map(([value, label]) => (
                  <div key={label}>
                    <strong>{value}</strong>
                    <span>{label}</span>
                  </div>
                ))}

              </div>

            </div>

          </div>

        </div>

      </section>

      {/* =========================================================
          AI SECTION
      ========================================================= */}
      <section className="ai-section">

        <div className="landing-container ai-grid">

          <div className="ai-visual">

            <div className="ai-orbit orbit-one" />
            <div className="ai-orbit orbit-two" />

            <div className="ai-core">
              <i className="fa-solid fa-brain" />
              <span>AI</span>
            </div>

            <div className="ai-node node-one">
              <i className="fa-solid fa-location-dot" />
            </div>

            <div className="ai-node node-two">
              <i className="fa-solid fa-truck-medical" />
            </div>

            <div className="ai-node node-three">
              <i className="fa-solid fa-hospital" />
            </div>

          </div>

          <div className="ai-content">

            <div className="section-kicker">
              <span />
              INTELLIGENT RESPONSE
            </div>

            <h2>
              AI coordinates the
              <span> entire response.</span>
            </h2>

            <p>
              ResQLink AI brings emergency data into one connected
              system, helping response teams make faster and more
              informed decisions.
            </p>

            <div className="ai-list">

              <div>
                <i className="fa-solid fa-location-crosshairs" />
                <span>
                  <strong>Location intelligence</strong>
                  <small>Identify and validate emergency locations.</small>
                </span>
              </div>

              <div>
                <i className="fa-solid fa-bolt" />
                <span>
                  <strong>Priority-based dispatch</strong>
                  <small>Organize response around emergency severity.</small>
                </span>
              </div>

              <div>
                <i className="fa-solid fa-route" />
                <span>
                  <strong>Route optimization</strong>
                  <small>Help drivers reach the destination efficiently.</small>
                </span>
              </div>

            </div>

          </div>

        </div>

      </section>

      {/* =========================================================
          FAQ
      ========================================================= */}
      <section className="section faq-section" id="faq">

        <div className="landing-container faq-layout">

          <div className="faq-heading">

            <div className="section-kicker">
              <span />
              NEED TO KNOW
            </div>

            <h2>
              Frequently asked
              <span> questions.</span>
            </h2>

            <p>
              Learn how the ResQLink emergency response platform
              connects people, vehicles and hospitals.
            </p>

            <button className="btn btn-secondary" onClick={goLogin}>
              Get started
              <i className="fa-solid fa-arrow-right" />
            </button>

          </div>

          <div className="faq-list">

            {faqs.map((faq, index) => (

              <div
                className={`faq-item ${activeFaq === index ? 'active' : ''}`}
                key={faq.question}
              >

                <button
                  className="faq-question"
                  onClick={() => toggleFaq(index)}
                >
                  <span>{faq.question}</span>

                  <i className="fa-solid fa-plus" />
                </button>

                <div className="faq-answer">
                  <p>{faq.answer}</p>
                </div>

              </div>

            ))}

          </div>

        </div>

      </section>

      {/* =========================================================
          CTA
      ========================================================= */}
      <section className="cta-section">

        <div className="cta-grid" />

        <div className="landing-container cta-content">

          <div className="cta-icon">
            <i className="fa-solid fa-heart-pulse" />
          </div>

          <div>
            <div className="section-kicker light">
              <span />
              RESQ LINK AI
            </div>

            <h2>
              Ready to make emergency response
              <span> smarter?</span>
            </h2>

            <p>
              Connect your emergency response network with ResQLink AI.
            </p>
          </div>

          <button className="btn btn-white btn-large" onClick={goLogin}>
            Enter ResQLink
            <i className="fa-solid fa-arrow-right" />
          </button>

        </div>

      </section>

      {/* =========================================================
          FOOTER
      ========================================================= */}
      <footer className="landing-footer">

        <div className="landing-container">

          <div className="footer-grid">

            <div className="footer-brand">

              <Link to="/" className="brand footer-brand-logo">

                <div className="brand-symbol">
                  <i className="fa-solid fa-heart-pulse" />
                </div>

                <div className="brand-copy">
                  <strong>
                    ResQLink <span>AI</span>
                  </strong>
                  <small>Emergency Response Network</small>
                </div>

              </Link>

              <p>
                Intelligent emergency response connecting citizens,
                ambulances and hospitals through one unified network.
              </p>

              <div className="footer-socials">
                <a href="#"><i className="fa-brands fa-linkedin-in" /></a>
                <a href="#"><i className="fa-brands fa-instagram" /></a>
                <a href="#"><i className="fa-brands fa-x-twitter" /></a>
                <a href="#"><i className="fa-brands fa-github" /></a>
              </div>

            </div>

            <div className="footer-column">
              <h4>Platform</h4>
              <a href="#features">Features</a>
              <a href="#workflow">How it works</a>
              <a href="#live-system">Live system</a>
              <a href="#portals">Portals</a>
            </div>

            <div className="footer-column">
              <h4>Portals</h4>
              <Link to="/login">Citizen</Link>
              <Link to="/login">Ambulance Driver</Link>
              <Link to="/login">Hospital</Link>
              <Link to="/login">Admin</Link>
            </div>

            <div className="footer-column">
              <h4>Support</h4>
              <a href="#faq">FAQ</a>
              <a href="#">Help Center</a>
              <a href="#">Privacy</a>
              <a href="#">Terms</a>
            </div>

          </div>

          <div className="footer-bottom">

            <span>
              © 2026 ResQLink AI. All rights reserved.
            </span>

            <span>
              Built for faster emergency response
              <i className="fa-solid fa-heart" />
            </span>

          </div>

        </div>

      </footer>

    </div>
  );
}

