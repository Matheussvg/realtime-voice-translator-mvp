import type { SupportedLanguage } from "../../types/language";

type SpeechRecognitionCtor = new () => {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

interface SpeechRecognitionOptions {
  language: SupportedLanguage;
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
  onListeningStateChange: (listening: boolean) => void;
}

const localeByLanguage: Record<SupportedLanguage, string> = {
  "pt-BR": "pt-BR",
  "en-US": "en-US"
};

export class BrowserSpeechService {
  private recognition: InstanceType<SpeechRecognitionCtor> | null = null;
  private restartOnEnd = false;

  isRecognitionSupported(): boolean {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  isSynthesisSupported(): boolean {
    return "speechSynthesis" in window;
  }

  startRecognition(options: SpeechRecognitionOptions): void {
    const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      options.onError("Reconhecimento de voz nao suportado neste navegador.");
      return;
    }

    if (this.recognition) {
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = localeByLanguage[options.language];
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    this.restartOnEnd = true;

    recognition.onstart = () => {
      options.onListeningStateChange(true);
    };

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result.isFinal) {
          continue;
        }

        const transcript = result[0]?.transcript?.trim();
        if (transcript) {
          options.onTranscript(transcript);
        }
      }
    };

    recognition.onerror = (event) => {
      options.onError(`Falha no reconhecimento: ${event.error}`);
    };

    recognition.onend = () => {
      options.onListeningStateChange(false);
      if (this.restartOnEnd && this.recognition) {
        this.recognition.start();
      }
    };

    recognition.start();
    this.recognition = recognition;
  }

  stopRecognition(): void {
    this.restartOnEnd = false;
    if (!this.recognition) {
      return;
    }

    this.recognition.stop();
    this.recognition.onend = null;
    this.recognition = null;
  }

  speak(text: string, language: SupportedLanguage): Promise<void> {
    if (!this.isSynthesisSupported() || !text.trim()) {
      return Promise.resolve();
    }

    window.speechSynthesis.cancel();

    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = localeByLanguage[language];
      const voice = window.speechSynthesis
        .getVoices()
        .find((item) => item.lang.toLowerCase().startsWith(language.toLowerCase().slice(0, 2)));
      if (voice) {
        utterance.voice = voice;
      }
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    });
  }
}
