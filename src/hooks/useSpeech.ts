import {useCallback, useEffect, useState} from 'react';

export function useSpeech() {
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [deVoice, setDeVoice] = useState<SpeechSynthesisVoice | null>(null);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!supported) return;
    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      const chosen =
        voices.find((v) => v.lang === 'de-DE') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('de')) ||
        null;
      setDeVoice(chosen);
    };
    pickVoice();
    window.speechSynthesis.addEventListener('voiceschanged', pickVoice);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', pickVoice);
    };
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeakingText(null);
  }, [supported]);

  const speak = useCallback(
    (text: string) => {
      if (!supported || !text.trim()) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.trim());
      utterance.lang = 'de-DE';
      if (deVoice) utterance.voice = deVoice;
      utterance.rate = 0.92;
      utterance.onend = () => setSpeakingText(null);
      utterance.onerror = () => setSpeakingText(null);
      setSpeakingText(text.trim());
      window.speechSynthesis.speak(utterance);
    },
    [supported, deVoice]
  );

  return {speak, stop, speakingText, supported};
}
