import type { Server, Socket } from "socket.io";
import type { Participant } from "../../domain/models.js";
import { isSupportedLanguage } from "../../types/language.js";
import { logger } from "../../utils/logger.js";
import { RoomStore } from "../room/RoomStore.js";
import { TranslationPipelineService } from "../translation/TranslationPipelineService.js";

interface JoinPayload {
  roomId: string;
  language: string;
}

interface SignalPayload {
  roomId: string;
  targetSocketId?: string;
  sdp?: Record<string, unknown>;
  candidate?: Record<string, unknown>;
}

interface TranslationRequestPayload {
  roomId: string;
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
}

export class SignalingGateway {
  constructor(
    private readonly io: Server,
    private readonly roomStore: RoomStore,
    private readonly translationPipeline: TranslationPipelineService
  ) {}

  attach(socket: Socket): void {
    logger.info("Socket connected", { socketId: socket.id });

    socket.on("room:join", (payload: JoinPayload) => this.handleRoomJoin(socket, payload));
    socket.on("rtc:offer", (payload: SignalPayload) => this.forwardRtcSignal(socket, "rtc:offer", payload));
    socket.on("rtc:answer", (payload: SignalPayload) => this.forwardRtcSignal(socket, "rtc:answer", payload));
    socket.on("rtc:ice-candidate", (payload: SignalPayload) =>
      this.forwardRtcSignal(socket, "rtc:ice-candidate", payload)
    );
    socket.on("translation:request", (payload: TranslationRequestPayload) =>
      this.handleTranslationRequest(socket, payload)
    );
    socket.on("disconnect", () => this.handleDisconnect(socket));
  }

  private handleRoomJoin(socket: Socket, payload: JoinPayload): void {
    const roomId = payload.roomId?.trim();
    const language = payload.language?.trim();

    if (!roomId || !language) {
      socket.emit("room:error", { message: "Dados de entrada invalidos." });
      return;
    }

    if (!isSupportedLanguage(language)) {
      socket.emit("room:error", { message: "Idioma nao suportado." });
      return;
    }

    if (!this.roomStore.hasRoom(roomId)) {
      socket.emit("room:error", { message: "Sala nao encontrada." });
      return;
    }

    const participants = this.roomStore.listParticipants(roomId);
    if (participants.length >= 2) {
      socket.emit("room:full", { message: "Sala lotada (maximo 2 participantes)." });
      return;
    }

    const participant: Participant = {
      socketId: socket.id,
      language,
      joinedAt: Date.now()
    };

    socket.join(roomId);
    const updatedParticipants = this.roomStore.addParticipant(roomId, participant);

    socket.emit("room:state", {
      roomId,
      selfSocketId: socket.id,
      participants: updatedParticipants
    });

    socket.to(roomId).emit("participant:joined", { participant });
    logger.info("Participant joined room", {
      roomId,
      socketId: socket.id,
      language,
      participants: updatedParticipants.length
    });

    if (updatedParticipants.length < 2) {
      socket.emit("room:waiting", { message: "Aguardando outro participante..." });
      return;
    }

    this.io.to(roomId).emit("room:ready", {
      roomId,
      participants: updatedParticipants
    });
  }

  private forwardRtcSignal(
    socket: Socket,
    eventName: "rtc:offer" | "rtc:answer" | "rtc:ice-candidate",
    payload: SignalPayload
  ) {
    const roomId = payload.roomId?.trim();
    if (!roomId) {
      socket.emit("room:error", { message: "Room ID ausente para sinalizacao." });
      return;
    }

    const peer = payload.targetSocketId
      ? this.roomStore.getParticipant(roomId, payload.targetSocketId)
      : this.roomStore.getPeer(roomId, socket.id);

    if (!peer) {
      socket.emit("connection:error", { message: "Outro participante nao encontrado para sinalizacao." });
      return;
    }

    this.io.to(peer.socketId).emit(eventName, {
      roomId,
      fromSocketId: socket.id,
      sdp: payload.sdp,
      candidate: payload.candidate
    });
  }

  private async handleTranslationRequest(socket: Socket, payload: TranslationRequestPayload): Promise<void> {
    const roomId = payload.roomId?.trim();
    if (!roomId) {
      socket.emit("translation:error", { message: "Room ID ausente." });
      return;
    }

    if (!isSupportedLanguage(payload.sourceLanguage) || !isSupportedLanguage(payload.targetLanguage)) {
      socket.emit("translation:error", { message: "Idioma de traducao invalido." });
      return;
    }

    const peer = this.roomStore.getPeer(roomId, socket.id);
    if (!peer) {
      socket.emit("translation:error", { message: "Nao ha outro participante na sala." });
      return;
    }

    try {
      const output = await this.translationPipeline.processTranscript({
        text: payload.text,
        sourceLanguage: payload.sourceLanguage,
        targetLanguage: payload.targetLanguage
      });

      this.io.to(peer.socketId).emit("translation:result", {
        roomId,
        fromSocketId: socket.id,
        originalText: output.originalText,
        translatedText: output.translatedText,
        sourceLanguage: payload.sourceLanguage,
        targetLanguage: payload.targetLanguage,
        audioBase64: output.audioBase64,
        mimeType: output.mimeType,
        usedProviders: output.usedProviders
      });

      socket.emit("translation:ack", {
        roomId,
        translatedText: output.translatedText
      });
    } catch (error) {
      logger.error("Translation request failed", {
        roomId,
        socketId: socket.id,
        error: error instanceof Error ? error.message : "unknown"
      });
      socket.emit("translation:error", { message: "Falha ao processar traducao." });
    }
  }

  private handleDisconnect(socket: Socket): void {
    const roomIds = this.roomStore.getRoomsForSocket(socket.id);
    for (const roomId of roomIds) {
      const remainingParticipants = this.roomStore.removeParticipant(roomId, socket.id);
      this.io.to(roomId).emit("participant:left", {
        socketId: socket.id,
        participants: remainingParticipants
      });
      logger.info("Participant disconnected", {
        roomId,
        socketId: socket.id,
        remaining: remainingParticipants.length
      });
    }
  }
}
