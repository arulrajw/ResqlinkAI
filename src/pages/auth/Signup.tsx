import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ambulance, Building2, HeartPulse, UserRound, Home, Languages } from 'lucide-react';
import { useStore } from '../../store/useStore';
import apiService, { ApiError } from '../../services/apiService';
import { useTranslation } from '../../i18n/useTranslation';
import './Signup.css';

type Role = 'citizen' | 'driver' | 'hospital';

const roleConfig: Record<Role, { label: string; color: string; icon: typeof UserRound; description: string }> = {
  citizen: { label: 'Citizen', color: '#dc2626', icon: UserRound, description: 'Request emergency help and track care in real time.' },
  driver: { label: 'Driver', color: '#059669', icon: Ambulance, description: 'Join the dispatch network and receive emergency trips.' },
  hospital: { label: 'Hospital', color: '#2563eb', icon: Building2, description: 'Prepare your emergency team for incoming patients.' },
};

export default function Signup() {
  const navigate = useNavigate();
  const setUser = useStore((state) => state.setUser);
  const [role, setRole] = useState<Role>('citizen');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ambulanceNumber, setAmbulanceNumber] = useState('');
  const [ambulanceType, setAmbulanceType] = useState('Advanced Life Support');
  const [hospitalName, setHospitalName] = useState('');
  const [address, setAddress] = useState('');
  const [totalBeds, setTotalBeds] = useState('');
  const [icuBeds, setIcuBeds] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { t, language, setLanguage } = useTranslation();

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'ta' : 'en');
  };

  const config = roleConfig[role];
  useEffect(() => {
    document.documentElement.style.setProperty('--signup-primary', config.color);
  }, [config.color]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    if (role === 'driver' && (!ambulanceNumber.trim() || !ambulanceType)) {
      return setError('Add the ambulance number and ambulance type.');
    }
    if (role === 'hospital' && (!hospitalName.trim() || !address.trim() || !totalBeds || !icuBeds)) {
      return setError('Add the hospital name, address, total beds and ICU beds.');
    }

    setLoading(true);
    try {
      const user = await apiService.signup({
        name, email, phone, password, role,
        ambulance_number: role === 'driver' ? ambulanceNumber : undefined,
        ambulance_type: role === 'driver' ? ambulanceType : undefined,
        hospital_name: role === 'hospital' ? hospitalName : undefined,
        address: role === 'hospital' ? address : undefined,
        total_beds: role === 'hospital' ? Number(totalBeds) : undefined,
        icu_beds: role === 'hospital' ? Number(icuBeds) : undefined,
      });
      setUser(user);
      navigate(`/${user.role}/dashboard`, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Signup failed. Check that the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const Icon = config.icon;
  return (
    <div className="signup-page" style={{ '--signup-primary': config.color } as CSSProperties}>
      <Link to="/" className="home-btn" title="Back to Home">
        <Home size={20} />
      </Link>
      <button onClick={toggleLanguage} className="lang-toggle" style={{ position: 'absolute', top: '2rem', left: '50%', transform: 'translateX(-50%)', background: 'white', border: '1px solid #e2e8f0', padding: '6px 12px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569' }}>
        <Languages size={14} /> {language === 'en' ? 'தமிழ்' : 'English'}
      </button>
      <section className="signup-intro">
        <Link to="/" className="signup-brand"><HeartPulse size={24} /> ResQLink AI</Link>
        <div className="intro-copy">
          <span className="eyebrow">JOIN THE RESPONSE NETWORK</span>
          <h1>One account.<br /><strong>Three ways to help.</strong></h1>
          <p>{config.description}</p>
        </div>
        <div className="intro-note"><span className="intro-dot" /> Your information is protected and only used for emergency coordination.</div>
      </section>

      <main className="signup-panel">
        <div className="signup-card">
          <div className="signup-heading">
            <span className="signup-icon"><Icon size={23} /></span>
            <div><p className="eyebrow">CREATE YOUR PROFILE</p><h2>{t('auth.signup.title')}</h2></div>
          </div>
          <p className="signup-subtitle">{t('auth.signup.subtitle')}</p>

          <div className="signup-roles" role="tablist" aria-label="Account type">
            {(Object.keys(roleConfig) as Role[]).map((item) => {
              const ItemIcon = roleConfig[item].icon;
              return <button key={item} type="button" role="tab" aria-selected={role === item} className={role === item ? 'selected' : ''} onClick={() => setRole(item)}><ItemIcon size={17} />{roleConfig[item].label}</button>;
            })}
          </div>

          {error && <div className="signup-error" role="alert">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <label>{t('auth.name')}<input required value={name} onChange={(event) => setName(event.target.value)} placeholder={role === 'hospital' ? 'Admin contact name' : 'Your full name'} /></label>
              <label>Phone number<input required type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98765 43210" /></label>
              <label className="wide">{t('auth.email')}<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>

              {role === 'driver' && <>
                <label>Ambulance number<input required value={ambulanceNumber} onChange={(event) => setAmbulanceNumber(event.target.value)} placeholder="TN 38 AB 1234" /></label>
                <label>Ambulance type<select value={ambulanceType} onChange={(event) => setAmbulanceType(event.target.value)}><option>Advanced Life Support</option><option>Basic Life Support</option><option>Patient Transport</option></select></label>
              </>}

              {role === 'hospital' && <>
                <label className="wide">Hospital name<input required value={hospitalName} onChange={(event) => setHospitalName(event.target.value)} placeholder="LifeLink Hospital" /></label>
                <label className="wide">Facility address<input required value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Street, city, state" /></label>
                <label>Total beds<input required type="number" min="0" value={totalBeds} onChange={(event) => setTotalBeds(event.target.value)} placeholder="180" /></label>
                <label>ICU beds<input required type="number" min="0" value={icuBeds} onChange={(event) => setIcuBeds(event.target.value)} placeholder="24" /></label>
              </>}

              <label>{t('auth.password')}<input required type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
              <label>Confirm password<input required type="password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter password" /></label>
            </div>
            <button className="signup-submit" type="submit" disabled={loading}>{loading ? 'Creating account...' : t('auth.signupBtn')}<span>→</span></button>
          </form>
          <p className="signup-footer">{t('auth.hasAccount')} <Link to="/login">{t('auth.loginLink')}</Link></p>
        </div>
      </main>
    </div>
  );
}
