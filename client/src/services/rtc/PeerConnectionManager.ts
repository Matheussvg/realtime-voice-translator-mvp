import type { Socket } from "socket.io-client";

interface PeerConnectionManagerOptions {
  socket: Socket;
  roomId: string;
  localStream: MediaStream;
  onRemoteStream: (stream: MediaStream) => void;
  onConnectionStateChange?: (state: RTCPeerConnectionState) => void;
}

interface RtcSignalPayload {
  roomId: string;
  targetSocketId: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

const rtcConfig: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

export class PeerConnectionManager {
  private peerConnection: RTCPeerConnection | null = null;
  private readonly socket: Socket;
  private readonly roomId: string;
  private readonly localStream: MediaStream;
  private targetSocketId: string | null = null;
  private readonly onRemoteStream: (stream: MediaStream) => void;
  private readonly onConnectionStateChange?: (state: RTCPeerConnectionState) => void;

  constructor(options: PeerConnectionManagerOptions) {
    this.socket = options.socket;
    this.roomId = options.roomId;
    this.localStream = options.localStream;
    this.onRemoteStream = options.onRemoteStream;
    this.onConnectionStateChange = options.onConnectionStateChange;
  }

  async createOffer(targetSocketId: string): Promise<void> {
    const peer = this.ensurePeer(targetSocketId);
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);

    const payload: RtcSignalPayload = {
      roomId: this.roomId,
      targetSocketId,
      sdp: offer
    };

    this.socket.emit("rtc:offer", payload);
  }

  async handleOffer(fromSocketId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const peer = this.ensurePeer(fromSocketId);
    await peer.setRemoteDescription(new RTCSessionDescription(sdp));
    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);

    const payload: RtcSignalPayload = {
      roomId: this.roomId,
      targetSocketId: fromSocketId,
      sdp: answer
    };

    this.socket.emit("rtc:answer", payload);
  }

  async handleAnswer(sdp: RTCSessionDescriptionInit): Promise<void> {
    if (!this.peerConnection) {
      return;
    }

    await this.peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
  }

  async handleIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.peerConnection) {
      return;
    }

    await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  }

  close(): void {
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
    this.targetSocketId = null;
  }

  private ensurePeer(targetSocketId: string): RTCPeerConnection {
    if (this.peerConnection && this.targetSocketId === targetSocketId) {
      return this.peerConnection;
    }

    if (this.peerConnection) {
      this.peerConnection.close();
    }

    this.targetSocketId = targetSocketId;
    this.peerConnection = new RTCPeerConnection(rtcConfig);

    for (const track of this.localStream.getTracks()) {
      this.peerConnection.addTrack(track, this.localStream);
    }

    this.peerConnection.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        this.onRemoteStream(stream);
      }
    };

    this.peerConnection.onicecandidate = (event) => {
      if (!event.candidate || !this.targetSocketId) {
        return;
      }

      const payload: RtcSignalPayload = {
        roomId: this.roomId,
        targetSocketId: this.targetSocketId,
        candidate: event.candidate.toJSON()
      };

      this.socket.emit("rtc:ice-candidate", payload);
    };

    this.peerConnection.onconnectionstatechange = () => {
      if (!this.peerConnection || !this.onConnectionStateChange) {
        return;
      }
      this.onConnectionStateChange(this.peerConnection.connectionState);
    };

    return this.peerConnection;
  }
}
