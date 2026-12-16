import { useEffect, useState } from 'react';
import { Ambulance, MapPin, Loader2, Navigation } from 'lucide-react';
import { useTranslation, type TranslationKey } from '../../i18n/useTranslation';
import apiService from '../../services/apiService';
import { useStore } from '../../store/useStore';
import { haversineKm, formatDistance, relativeTime } from '../../utils/geo';
import type { Driver } from '../../types/emergency';

export default function NearbyAmbulances() {
  const { t } = useTranslation();
  const myLocation = useStore((s) => s.myLocation);
  const [ambulances, setAmbulances] = useState<(Driver & { distance?: number })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    apiService.getDrivers().then((data) => {
      if (!mounted) return;
      const onlineData = data.filter(d => d.status !== 'OFFLINE');
      let withDist = onlineData.map((d) => ({
        ...d,
        distance: myLocation ? (haversineKm(myLocation.latitude, myLocation.longitude, d.latitude, d.longitude) ?? undefined) : undefined,
      }));
      if (myLocation) {
        withDist.sort((a, b) => (a.distance || 0) - (b.distance || 0));
      }
      setAmbulances(withDist);
      setLoading(false);
    }).catch(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, [myLocation]);

  return (
    <>
      <h1 className="rq-page-title">{t('nav.ambulances' as TranslationKey) || 'Nearby Ambulances'}</h1>
      <p className="rq-page-sub">View active ambulances on the network near your current location.</p>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
          <Loader2 className="rq-spin" size={24} style={{ marginBottom: 12 }} />
          <div>Loading ambulances...</div>
        </div>
      ) : ambulances.length === 0 ? (
        <div className="rq-card">
          <div className="rq-empty">
            <div className="rq-empty-icon"><Ambulance size={26} /></div>
            <div className="rq-empty-title">No ambulances found</div>
            <div className="rq-empty-text">There are no online ambulances nearby right now.</div>
          </div>
        </div>
      ) : (
        <div className="rq-stack">
          {ambulances.map((amb) => (
            <div key={amb.driver_id} className="rq-card" style={{ padding: 20 }}>
              <div className="rq-row" style={{ alignItems: 'flex-start' }}>
                <div style={{
                  width: 48, height: 48, borderRadius: 12, background: '#f0fdf4', color: '#10b981',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 16
                }}>
                  <Ambulance size={24} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: 17, fontWeight: 700, margin: '0 0 4px' }}>{amb.ambulance_number}</h3>
                  <div className="rq-muted rq-row" style={{ fontSize: 13, marginBottom: 12 }}>
                    <MapPin size={14} />
                    <span>{amb.driver_name}</span>
                  </div>
                  
                  <div className="rq-kv" style={{ background: '#f8fafc', padding: 12, borderRadius: 8 }}>
                    <div>
                      <div className="rq-kv-label">Type</div>
                      <div className="rq-kv-value">{amb.ambulance_type || '--'}</div>
                    </div>
                    <div>
                      <div className="rq-kv-label">Rating</div>
                      <div className="rq-kv-value" style={{ color: '#f59e0b' }}>
                        {amb.rating ? `${amb.rating} ★` : '--'}
                      </div>
                    </div>
                    <div>
                      <div className="rq-kv-label">Status</div>
                      <div className="rq-kv-value" style={{ color: '#10b981' }}>{amb.status}</div>
                    </div>
                  </div>
                </div>
                
                {amb.distance !== undefined && (
                  <div style={{ textAlign: 'right', marginLeft: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#10b981', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Navigation size={18} />
                      {formatDistance(amb.distance)}
                    </div>
                    <div className="rq-muted" style={{ fontSize: 12 }}>Away</div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
