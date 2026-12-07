import { useState, useEffect, useCallback } from 'react';
import type { LanguageCode } from '../types/domain';

export function useSpeechSynthesis() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const [speaking, setSpeaking] = useState(false);
  const [audioError, setAudioError] = useState('');

  const stop = useCallback(() => {
    if (supported) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    setSpeaking(false);
  }, [supported]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
    };
  }, []);

  const speak = useCallback(
    (text: string, lang: LanguageCode = 'en') => {
      setAudioError('');
      if (!supported) {
        setAudioError('Read-aloud audio is unavailable in this browser.');
        return;
      }
      const clean = String(text || '').trim();
      if (!clean) return;

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        const targetLang = lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
        utterance.lang = targetLang;
        utterance.rate = 0.96;

        const voices = window.speechSynthesis.getVoices?.() || [];
        if (voices.length > 0) {
          const exact = voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
          const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(lang));
          if (exact) utterance.voice = exact;
          else if (prefix) utterance.voice = prefix;
          else if (lang !== 'en') {
            setAudioError('This device does not have a voice installed for this language; using default voice.');
          }
        }

        utterance.onstart = () => setSpeaking(true);
        utterance.onend = () => setSpeaking(false);
        utterance.onerror = () => {
          setSpeaking(false);
          setAudioError('Could not play audio on this device.');
        };

        setSpeaking(true);
        window.speechSynthesis.speak(utterance);
      } catch {
        setSpeaking(false);
        setAudioError('Could not play audio on this browser.');
      }
    },
    [supported]
  );

  return { supported, speaking, audioError, speak, stop };
}

