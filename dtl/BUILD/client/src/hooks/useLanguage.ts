import { useState, useEffect } from 'react';
import { translations } from '../i18n/translations';
import type { LanguageCode } from '../types/domain';

export function useLanguage() {
  const [lang, setLang] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem('swasthya_lang') as LanguageCode;
      return saved && translations[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('swasthya_lang', lang);
    } catch {}
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (translations[lang] || translations.en) as Record<string, string>;
  return { lang, setLang, t };
}

