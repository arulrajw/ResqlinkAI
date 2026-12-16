import { useEffect, useState } from 'react';
import { Building2, MapPin, Loader2, Navigation } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import apiService from '../../services/apiService';
import { useStore } from '../../store/useStore';
import { haversineKm, formatDistance } from '../../utils/geo';
import type { Hospital } from '../../types/emergency';

export default function NearbyHospitals() {
  const { t } = useTranslation();
  const myLocation = useStore((s) => s.myLocation);
  const [hospitals, setHospitals] = useState<(Hospital & { distance?: number })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    apiService.getHospitals().then((data) => {
      if (!mounted) return;
      let withDist = data.map((h) => ({
        ...h,
        distance: myLocation ? (haversineKm(myLocation.latitude, myLocation.longitude, h.latitude, h.longitude) ?? undefined) : undefined,
      }));
      // Sort by distance if available
      if (myLocation) {
        withDist.sort((a, b) => (a.distance || 0) - (b.distance || 0));
      }
      setHospitals(withDist);
      setLoading(false);
    }).catch(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, [myLocation]);

  return (
    <>
      <h1 className="rq-page-title">Nearby Hospitals</h1>
      <p className="rq-page-sub">View hospitals in your vicinity and their current capacity.</p>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
          <Loader2 className="rq-spin" size={24} style={{ marginBottom: 12 }} />
          <div>Loading hospitals...</div>
        </div>
      ) : hospitals.length === 0 ? (
        <div className="rq-card">
          <div className="rq-empty">
            <div className="rq-empty-icon"><Building2 size={26} /></div>
            <div className="rq-empty-title">No hospitals found</div>
            <div className="rq-empty-text">There are no hospitals registered on the network yet.</div>
          </div>
        </div>
      ) : (
        <div className="rq-stack">
          {hospitals.map((hospital) => (
            <div key={hospital.id} className="rq-card" style={{ padding: 20 }}>
              <div className="rq-row" style={{ alignItems: 'flex-start' }}>
                <div style={{
                  width: 48, height: 48, borderRadius: 12, background: '#eff6ff', color: '#2563eb',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 16
                }}>
                  <Building2 size={24} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: 17, fontWeight: 700, margin: '0 0 4px' }}>{hospital.name}</h3>
                  <div className="rq-muted rq-row" style={{ fontSize: 13, marginBottom: 12 }}>
                    <MapPin size={14} />
                    <span>{hospital.address}</span>
                  </div>
                  
                  <div className="rq-kv" style={{ background: '#f8fafc', padding: 12, borderRadius: 8 }}>
                    <div>
                      <div className="rq-kv-label">Total Beds</div>
                      <div className="rq-kv-value">{hospital.total_beds}</div>
                    </div>
                    <div>
                      <div className="rq-kv-label">Available</div>
                      <div className="rq-kv-value" style={{ color: hospital.available_beds > 0 ? '#10b981' : '#ef4444' }}>
                        {hospital.available_beds}
                      </div>
                    </div>
                    <div>
                      <div className="rq-kv-label">ICU Available</div>
                      <div className="rq-kv-value" style={{ color: hospital.available_icu_beds > 0 ? '#10b981' : '#ef4444' }}>
                        {hospital.available_icu_beds}
                      </div>
                    </div>
                  </div>
                </div>
                
                {hospital.distance !== undefined && (
                  <div style={{ textAlign: 'right', marginLeft: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#10b981', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Navigation size={18} />
                      {formatDistance(hospital.distance)}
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
