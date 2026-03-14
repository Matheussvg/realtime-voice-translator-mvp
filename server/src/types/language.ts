export type SupportedLanguage = "pt-BR" | "en-US";

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = ["pt-BR", "en-US"];

export const LANGUAGE_NAMES: Record<SupportedLanguage, string> = {
  "pt-BR": "Portugues (Brasil)",
  "en-US": "English (United States)"
};

export const isSupportedLanguage = (value: string): value is SupportedLanguage =>
  SUPPORTED_LANGUAGES.includes(value as SupportedLanguage);
