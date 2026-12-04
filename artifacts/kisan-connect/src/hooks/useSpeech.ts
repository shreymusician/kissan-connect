import { ttsUrl } from "@workspace/api-client-react";
import type { Language } from "@workspace/api-zod";
import { useCallback, useEffect, useRef, useState } from "react";

// The Web Speech recognition API is not part of TypeScript's DOM types.
interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionClass = new () => Recognition;
const speechWindow = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
const Recogniser = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;

export function useVoiceInput(lang: Language, onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const active = useRef<Recognition | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  const toggle = useCallback(() => {
    if (!Recogniser) return;
    if (active.current) return active.current.stop();
    const r = new Recogniser();
    r.lang = `${lang}-IN`;
    r.interimResults = true;
    r.onresult = (e) => onText(Array.from(e.results, (res) => res[0]!.transcript).join(""));
    r.onend = () => {
      active.current = null;
      setListening(false);
    };
    active.current = r;
    setListening(true);
    r.start();
  }, [lang, onText]);

  return { supported: Boolean(Recogniser), listening, toggle };
}

/** English and Hindi use the browser's voices; Kannada uses the server. */
export const canSpeak = (lang: Language) => lang === "kn" || ((lang === "en" || lang === "hi") && "speechSynthesis" in window);

export function useSpeaker(lang: Language) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    window.speechSynthesis?.cancel();
  }, []);
  useEffect(() => stop, [stop]);

  return useCallback(
    async (text: string) => {
      stop();
      const plain = text.replace(/[*#_`>]/g, "").slice(0, 1500);
      if (lang === "kn") {
        audio.current = new Audio(ttsUrl(plain, lang));
        await audio.current.play();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(plain);
      utterance.lang = `${lang}-IN`;
      window.speechSynthesis.speak(utterance);
    },
    [lang, stop],
  );
}
