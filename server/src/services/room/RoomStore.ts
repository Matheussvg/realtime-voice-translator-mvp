import type { Participant, RoomSnapshot, RoomState } from "../../domain/models.js";

export class RoomStore {
  private readonly rooms = new Map<string, RoomState>();

  createRoom(roomId: string): RoomSnapshot {
    const existing = this.rooms.get(roomId);
    if (existing) {
      return this.toSnapshot(existing);
    }

    const room: RoomState = {
      id: roomId,
      createdAt: Date.now(),
      participants: new Map()
    };
    this.rooms.set(roomId, room);
    return this.toSnapshot(room);
  }

  hasRoom(roomId: string): boolean {
    return this.rooms.has(roomId);
  }

  listParticipants(roomId: string): Participant[] {
    const room = this.rooms.get(roomId);
    if (!room) {
      return [];
    }

    return Array.from(room.participants.values()).sort((a, b) => a.joinedAt - b.joinedAt);
  }

  addParticipant(roomId: string, participant: Participant): Participant[] {
    const room = this.rooms.get(roomId);
    if (!room) {
      return [];
    }

    room.participants.set(participant.socketId, participant);
    return this.listParticipants(roomId);
  }

  removeParticipant(roomId: string, socketId: string): Participant[] {
    const room = this.rooms.get(roomId);
    if (!room) {
      return [];
    }

    room.participants.delete(socketId);
    if (room.participants.size === 0) {
      this.rooms.delete(roomId);
      return [];
    }

    return this.listParticipants(roomId);
  }

  getParticipant(roomId: string, socketId: string): Participant | undefined {
    const room = this.rooms.get(roomId);
    return room?.participants.get(socketId);
  }

  getPeer(roomId: string, socketId: string): Participant | undefined {
    return this.listParticipants(roomId).find((participant) => participant.socketId !== socketId);
  }

  getRoomsForSocket(socketId: string): string[] {
    const result: string[] = [];
    for (const [roomId, room] of this.rooms) {
      if (room.participants.has(socketId)) {
        result.push(roomId);
      }
    }
    return result;
  }

  private toSnapshot(room: RoomState): RoomSnapshot {
    return {
      id: room.id,
      createdAt: room.createdAt,
      participants: Array.from(room.participants.values())
    };
  }
}
