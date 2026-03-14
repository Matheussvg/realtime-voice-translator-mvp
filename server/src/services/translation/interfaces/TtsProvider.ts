import type { SupportedLanguage } from "../../../types/language.js";

export interface TtsResult {
  audioBase64: string | null;
  mimeType: string | null;
  provider: string;
}

export interface TtsProvider {
  synthesize(input: { text: string; language: SupportedLanguage }): Promise<TtsResult>;
}
