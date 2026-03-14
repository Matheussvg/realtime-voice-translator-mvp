import type { SupportedLanguage } from "../../types/language.js";
import type { TtsProvider, TtsResult } from "../../services/translation/interfaces/TtsProvider.js";

export class MockTtsProvider implements TtsProvider {
  async synthesize(input: { text: string; language: SupportedLanguage }): Promise<TtsResult> {
    if (!input.text.trim()) {
      return {
        audioBase64: null,
        mimeType: null,
        provider: "mock-tts"
      };
    }

    return {
      audioBase64: null,
      mimeType: null,
      provider: "mock-tts"
    };
  }
}
