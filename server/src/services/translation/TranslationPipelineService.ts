import type { SupportedLanguage } from "../../types/language.js";
import type { SttProvider } from "./interfaces/SttProvider.js";
import type { TranslationProvider } from "./interfaces/TranslationProvider.js";
import type { TtsProvider } from "./interfaces/TtsProvider.js";

export interface TranscriptPipelineInput {
  text: string;
  sourceLanguage: SupportedLanguage;
  targetLanguage: SupportedLanguage;
}

export interface AudioPipelineInput {
  audioBase64: string;
  sourceLanguage: SupportedLanguage;
  targetLanguage: SupportedLanguage;
}

export interface PipelineOutput {
  originalText: string;
  translatedText: string;
  audioBase64: string | null;
  mimeType: string | null;
  usedProviders: {
    stt: string;
    translation: string;
    tts: string;
  };
}

export class TranslationPipelineService {
  constructor(
    private readonly sttProvider: SttProvider,
    private readonly translationProvider: TranslationProvider,
    private readonly ttsProvider: TtsProvider
  ) {}

  async processTranscript(input: TranscriptPipelineInput): Promise<PipelineOutput> {
    const translatedText = await this.translationProvider.translate({
      text: input.text,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage
    });

    const ttsResult = await this.ttsProvider.synthesize({
      text: translatedText,
      language: input.targetLanguage
    });

    return {
      originalText: input.text,
      translatedText,
      audioBase64: ttsResult.audioBase64,
      mimeType: ttsResult.mimeType,
      usedProviders: {
        stt: "client-browser-webspeech",
        translation: "server-translation-provider",
        tts: ttsResult.provider
      }
    };
  }

  async processAudio(input: AudioPipelineInput): Promise<PipelineOutput> {
    const transcript = await this.sttProvider.transcribe({
      audioBase64: input.audioBase64,
      language: input.sourceLanguage
    });

    const result = await this.processTranscript({
      text: transcript,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage
    });

    return {
      ...result,
      usedProviders: {
        ...result.usedProviders,
        stt: "server-stt-provider"
      }
    };
  }
}
