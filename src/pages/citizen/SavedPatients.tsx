/**
 * Saved patients.
 *
 * These are profiles the citizen keeps on this device to pre-fill the booking
 * form faster in an emergency. They are a local convenience only - the booking
 * itself always goes to the centralized backend.
 */

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, User } from 'lucide-react';
import { useTranslation, type TranslationKey } from '../../i18n/useTranslation';

const STORAGE_KEY = 'resqlink_saved_patients';

interface SavedPatient {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
  notes: string;
}

function load(): SavedPatient[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export default function SavedPatients() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [patients, setPatients] = useState<SavedPatient[]>([]);
  const [draft, setDraft] = useState({ name: '', age: '', gender: 'Male', condition: 'Critical', notes: '' });

  useEffect(() => setPatients(load()), []);

  const persist = (next: SavedPatient[]) => {
    setPatients(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage disabled */
    }
  };

  const add = () => {
    if (!draft.name.trim()) return;
    persist([...patients, { ...draft, id: `p_${Date.now()}` }]);
    setDraft({ name: '', age: '', gender: 'Male', condition: 'Critical', notes: '' });
  };

  return (
    <>
      <h1 className="rq-page-title">{t('cit.pat.title')}</h1>
      <p className="rq-page-sub">
        {t('cit.pat.sub')}
      </p>

      <div className="rq-card">
        <h2 className="rq-card-title">{t('cit.pat.addTitle')}</h2>
        <div className="rq-grid-2" style={{ marginTop: 16 }}>
          <div className="rq-field">
            <label className="rq-label">{t('cit.pat.nameLabel')}</label>
            <input
              className="rq-input"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder={t('cit.pat.namePlaceholder')}
            />
          </div>
          <div className="rq-field">
            <label className="rq-label">{t('cit.pat.ageLabel')}</label>
            <input
              className="rq-input"
              type="number"
              value={draft.age}
              onChange={(e) => setDraft({ ...draft, age: e.target.value })}
            />
          </div>
        </div>
        <div className="rq-grid-2">
          <div className="rq-field">
            <label className="rq-label">{t('cit.pat.genderLabel')}</label>
            <select
              className="rq-select"
              value={draft.gender}
              onChange={(e) => setDraft({ ...draft, gender: e.target.value })}
            >
              <option value="Male">{t('cit.req.genderMale')}</option>
              <option value="Female">{t('cit.req.genderFemale')}</option>
              <option value="Other">{t('cit.req.genderOther')}</option>
            </select>
          </div>
          <div className="rq-field">
            <label className="rq-label">{t('cit.pat.condLabel')}</label>
            <select
              className="rq-select"
              value={draft.condition}
              onChange={(e) => setDraft({ ...draft, condition: e.target.value })}
            >
              <option value="Critical">{t('cit.req.cond.critical')}</option>
              <option value="Serious">{t('cit.req.cond.serious')}</option>
              <option value="Moderate">{t('cit.req.cond.moderate')}</option>
              <option value="Stable">{t('cit.req.cond.stable')}</option>
            </select>
          </div>
        </div>
        <div className="rq-field">
          <label className="rq-label">{t('cit.pat.notesLabel')}</label>
          <textarea
            className="rq-textarea"
            value={draft.notes}
            placeholder={t('cit.pat.notesPlaceholder')}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          />
        </div>
        <button className="rq-btn primary" onClick={add} disabled={!draft.name.trim()}>
          <Plus size={17} /> {t('cit.pat.btnSave')}
        </button>
      </div>

      <div className="rq-card">
        <h2 className="rq-card-title">{t('cit.pat.listTitle')}</h2>
        {patients.length === 0 ? (
          <div className="rq-empty">
            <div className="rq-empty-icon">
              <User size={26} />
            </div>
            <div className="rq-empty-title">{t('cit.pat.emptyTitle')}</div>
            <div className="rq-empty-text">{t('cit.pat.emptyText')}</div>
          </div>
        ) : (
          <div className="rq-stack" style={{ marginTop: 14 }}>
            {patients.map((patient) => (
              <div
                key={patient.id}
                className="rq-row"
                style={{ border: '1px solid #e8eef7', borderRadius: 14, padding: 16 }}
              >
                <div style={{ flex: 1, minWidth: 180 }}>
                  <div className="rq-kv-value">
                    {patient.name}
                    {patient.age ? `, ${patient.age}` : ''} · {patient.gender}
                  </div>
                  <div className="rq-muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                    {['Critical', 'Serious', 'Moderate', 'Stable'].includes(patient.condition) ? t(`cit.req.cond.${patient.condition.toLowerCase()}` as TranslationKey) : patient.condition}
                    {patient.notes ? ` — ${patient.notes}` : ''}
                  </div>
                </div>
                <button className="rq-btn primary" onClick={() => navigate('/citizen/request', { state: { patient } })}>
                  {t('cit.pat.btnBook')}
                </button>
                <button
                  type="button"
                  className="rq-btn ghost"
                  style={{ color: '#ef4444', padding: '8px' }}
                  title="Delete patient"
                  onClick={(e) => {
                    e.stopPropagation();
                    persist(patients.filter((p) => p.id !== patient.id));
                  }}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
