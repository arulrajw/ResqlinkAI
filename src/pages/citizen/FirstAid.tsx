/** Offline-readable first-aid guidance for the minutes before the ambulance arrives. */

import { useState } from 'react';
import { ChevronDown, HeartPulse } from 'lucide-react';
import { useTranslation, type TranslationKey } from '../../i18n/useTranslation';

const GUIDES = [
  {
    titleKey: 'cit.fa.g1.title',
    stepKeys: ['cit.fa.g1.s1', 'cit.fa.g1.s2', 'cit.fa.g1.s3', 'cit.fa.g1.s4'],
  },
  {
    titleKey: 'cit.fa.g2.title',
    stepKeys: ['cit.fa.g2.s1', 'cit.fa.g2.s2', 'cit.fa.g2.s3', 'cit.fa.g2.s4'],
  },
  {
    titleKey: 'cit.fa.g3.title',
    stepKeys: ['cit.fa.g3.s1', 'cit.fa.g3.s2', 'cit.fa.g3.s3', 'cit.fa.g3.s4'],
  },
  {
    titleKey: 'cit.fa.g4.title',
    stepKeys: ['cit.fa.g4.s1', 'cit.fa.g4.s2', 'cit.fa.g4.s3', 'cit.fa.g4.s4'],
  },
  {
    titleKey: 'cit.fa.g5.title',
    stepKeys: ['cit.fa.g5.s1', 'cit.fa.g5.s2', 'cit.fa.g5.s3', 'cit.fa.g5.s4'],
  },
  {
    titleKey: 'cit.fa.g6.title',
    stepKeys: ['cit.fa.g6.s1', 'cit.fa.g6.s2', 'cit.fa.g6.s3', 'cit.fa.g6.s4'],
  },
];

export default function FirstAid() {
  const [open, setOpen] = useState<number | null>(0);
  const { t } = useTranslation();

  return (
    <>
      <h1 className="rq-page-title">{t('cit.fa.title')}</h1>
      <p className="rq-page-sub">
        {t('cit.fa.sub')}
      </p>

      <div className="rq-banner warning">
        <HeartPulse size={18} />
        <span>
          {t('cit.fa.warning')}
        </span>
      </div>

      <div className="rq-stack">
        {GUIDES.map((guide, index) => (
          <div className="rq-card" key={guide.titleKey} style={{ padding: 0, overflow: 'hidden' }}>
            <button
              className="rq-row"
              style={{
                width: '100%',
                padding: '18px 22px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                textAlign: 'left',
                fontFamily: 'inherit',
              }}
              onClick={() => setOpen(open === index ? null : index)}
            >
              <span className="rq-card-title" style={{ fontSize: 16, flex: 1 }}>
                {t(guide.titleKey as TranslationKey)}
              </span>
              <ChevronDown
                size={18}
                style={{ transform: open === index ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}
              />
            </button>
            {open === index && (
              <ol style={{ margin: 0, padding: '0 26px 22px 44px', color: '#39495f', lineHeight: 1.75, fontSize: 14 }}>
                {guide.stepKeys.map((stepKey) => (
                  <li key={stepKey} style={{ marginBottom: 7 }}>{t(stepKey as TranslationKey)}</li>
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
