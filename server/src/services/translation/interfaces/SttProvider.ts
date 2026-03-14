import type { SupportedLanguage } from "../../../types/language.js";

export interface SttProvider {
  transcribe(input: { audioBase64: string; language: SupportedLanguage }): Promise<string>;
}
