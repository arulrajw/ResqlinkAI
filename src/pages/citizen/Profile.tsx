/** Citizen profile - the account record held on the backend. */

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

import BackendBanner from '../../components/BackendBanner';
import apiService from '../../services/apiService';
import { useStore } from '../../store/useStore';
import { lanUrls } from '../../services/config';
import { useTranslation } from '../../i18n/useTranslation';

export default function CitizenProfile() {
  const user = useStore((s) => s.user);
  const [health, setHealth] = useState<any>(null);
  const urls = lanUrls();
  const { t } = useTranslation();

  useEffect(() => {
    apiService.health().then(setHealth).catch(() => undefined);
  }, []);

  if (!user) return null;

  return (
    <>
      <BackendBanner />
      <h1 className="rq-page-title">{t('cit.prof.title')}</h1>
      <p className="rq-page-sub">{t('cit.prof.sub')}</p>

      <div className="rq-card">
        <h2 className="rq-card-title">{t('cit.prof.accTitle')}</h2>
        <div className="rq-kv" style={{ marginTop: 16 }}>
          <div>
            <div className="rq-kv-label">{t('cit.prof.name')}</div>
            <div className="rq-kv-value">{user.name}</div>
          </div>
          <div>
            <div className="rq-kv-label">{t('cit.prof.email')}</div>
            <div className="rq-kv-value">{user.email}</div>
          </div>
          <div>
            <div className="rq-kv-label">{t('cit.prof.phone')}</div>
            <div className="rq-kv-value">{user.phone ?? '--'}</div>
          </div>
          <div>
            <div className="rq-kv-label">{t('cit.prof.role')}</div>
            <div className="rq-kv-value" style={{ textTransform: 'capitalize' }}>{user.role}</div>
          </div>
          <div>
            <div className="rq-kv-label">{t('cit.prof.uid')}</div>
            <div className="rq-kv-value rq-mono">{user.id}</div>
          </div>
        </div>
      </div>

    </>
  );
}
