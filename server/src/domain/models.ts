import type { SupportedLanguage } from "../types/language.js";

export interface Participant {
  socketId: string;
  language: SupportedLanguage;
  joinedAt: number;
}

export interface RoomState {
  id: string;
  createdAt: number;
  participants: Map<string, Participant>;
}

export interface RoomSnapshot {
  id: string;
  createdAt: number;
  participants: Participant[];
}
