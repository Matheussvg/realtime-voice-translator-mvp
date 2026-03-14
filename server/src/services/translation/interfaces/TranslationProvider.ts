import type { SupportedLanguage } from "../../../types/language.js";

export interface TranslationProvider {
  translate(input: {
    text: string;
    sourceLanguage: SupportedLanguage;
    targetLanguage: SupportedLanguage;
  }): Promise<string>;
}
