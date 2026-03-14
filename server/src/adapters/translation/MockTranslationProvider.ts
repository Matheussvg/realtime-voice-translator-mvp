import type { SupportedLanguage } from "../../types/language.js";
import type { TranslationProvider } from "../../services/translation/interfaces/TranslationProvider.js";

const dictionaryPtToEn: Record<string, string> = {
  oi: "hi",
  ola: "hello",
  bom: "good",
  dia: "morning",
  tarde: "afternoon",
  noite: "night",
  obrigado: "thank you",
  obrigada: "thank you",
  sim: "yes",
  nao: "no",
  tudo: "everything",
  bem: "well"
};

const dictionaryEnToPt: Record<string, string> = {
  hi: "oi",
  hello: "ola",
  good: "bom",
  morning: "dia",
  afternoon: "tarde",
  night: "noite",
  thanks: "obrigado",
  thank: "obrigado",
  yes: "sim",
  no: "nao",
  everything: "tudo",
  well: "bem"
};

const replaceWords = (text: string, dictionary: Record<string, string>) =>
  text
    .split(/\s+/)
    .map((word) => {
      const clean = word.toLowerCase().replace(/[^a-z0-9]/g, "");
      const translated = dictionary[clean];
      return translated ?? word;
    })
    .join(" ");

export class MockTranslationProvider implements TranslationProvider {
  async translate(input: {
    text: string;
    sourceLanguage: SupportedLanguage;
    targetLanguage: SupportedLanguage;
  }): Promise<string> {
    if (!input.text.trim()) {
      return "";
    }

    if (input.sourceLanguage === input.targetLanguage) {
      return input.text;
    }

    if (input.sourceLanguage === "pt-BR" && input.targetLanguage === "en-US") {
      return replaceWords(input.text, dictionaryPtToEn);
    }

    if (input.sourceLanguage === "en-US" && input.targetLanguage === "pt-BR") {
      return replaceWords(input.text, dictionaryEnToPt);
    }

    return `[mock-translation ${input.sourceLanguage}->${input.targetLanguage}] ${input.text}`;
  }
}
