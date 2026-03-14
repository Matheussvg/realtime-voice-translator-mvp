export type SupportedLanguage = "pt-BR" | "en-US";

export const LANGUAGE_OPTIONS: Array<{ label: string; value: SupportedLanguage }> = [
  { label: "Portugues (Brasil)", value: "pt-BR" },
  { label: "English (United States)", value: "en-US" }
];

export const languageLabel = (language: SupportedLanguage): string =>
  LANGUAGE_OPTIONS.find((option) => option.value === language)?.label ?? language;
