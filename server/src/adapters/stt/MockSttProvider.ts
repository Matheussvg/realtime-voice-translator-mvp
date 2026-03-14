import type { SupportedLanguage } from "../../types/language.js";
import type { SttProvider } from "../../services/translation/interfaces/SttProvider.js";

export class MockSttProvider implements SttProvider {
  async transcribe(input: { audioBase64: string; language: SupportedLanguage }): Promise<string> {
    if (!input.audioBase64) {
      return "";
    }

    return `[mock-stt:${input.language}] transcript placeholder`;
  }
}
