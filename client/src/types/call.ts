import type { SupportedLanguage } from "./language";

export interface Participant {
  socketId: string;
  language: SupportedLanguage;
  joinedAt: number;
}

export interface CallLogEntry {
  id: string;
  timestamp: string;
  message: string;
}
