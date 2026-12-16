import { create } from 'zustand';
import { translations, type Language, type TranslationKey } from './translations';
export type { Language, TranslationKey };

interface I18nState {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey) => string;
}

const STORAGE_KEY = 'resqlink_language';

const getInitialLanguage = (): Language => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'ta' || saved === 'en') return saved;
  return 'en';
};

export const useTranslation = create<I18nState>((set, get) => ({
  language: getInitialLanguage(),
  setLanguage: (lang: Language) => {
    localStorage.setItem(STORAGE_KEY, lang);
    set({ language: lang });
  },
  t: (key: TranslationKey) => {
    const lang = get().language;
    // Fallback to English if translation is missing
    return translations[lang][key] || translations['en'][key] || key;
  }
}));
