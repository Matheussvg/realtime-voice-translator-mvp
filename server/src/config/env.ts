import dotenv from "dotenv";

dotenv.config();

export interface EnvConfig {
  port: number;
  clientUrls: string[];
  nodeEnv: string;
  translationProvider: string;
  sttProvider: string;
  ttsProvider: string;
}

const parseClientUrls = (rawValue: string | undefined): string[] =>
  (rawValue ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

export const env: EnvConfig = {
  port: Number(process.env.PORT ?? 4000),
  clientUrls: parseClientUrls(process.env.CLIENT_URL),
  nodeEnv: process.env.NODE_ENV ?? "development",
  translationProvider: process.env.TRANSLATION_PROVIDER ?? "mock",
  sttProvider: process.env.STT_PROVIDER ?? "mock",
  ttsProvider: process.env.TTS_PROVIDER ?? "mock"
};
