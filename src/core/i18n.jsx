import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import de from '../locales/de.json';
import en from '../locales/en.json';
import es from '../locales/es.json';

const translations = { de, en, es };
const I18nContext = createContext();

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('fc_lang');
    if (saved && translations[saved]) return saved;
    const browser = navigator.language?.slice(0, 2);
    if (translations[browser]) return browser;
    return 'de';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLang = useCallback((newLang) => {
    if (translations[newLang]) {
      setLang(newLang);
      localStorage.setItem('fc_lang', newLang);
      document.documentElement.lang = newLang;
    }
  }, []);

  return (
    <I18nContext.Provider value={{ lang, setLang: changeLang, translations: translations[lang] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useT() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useT must be used within I18nProvider');

  const t = useCallback((key, params) => {
    const keys = key.split('.');
    let val = ctx.translations;
    for (const k of keys) {
      val = val?.[k];
      if (val === undefined) return key; // fallback to key
    }
    if (params && typeof val === 'string') {
      return val.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`);
    }
    return val;
  }, [ctx.translations]);

  return { t, lang: ctx.lang, setLang: ctx.setLang };
}

export const LANGUAGES = [
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
];
