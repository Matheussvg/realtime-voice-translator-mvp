import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { Socket } from "socket.io-client";
import { LanguageSelect } from "../components/LanguageSelect";
import { StatusBadge } from "../components/StatusBadge";
import { useCallLogger } from "../hooks/useCallLogger";
import { useSpeechActivity } from "../hooks/useSpeechActivity";
import { PeerConnectionManager } from "../services/rtc/PeerConnectionManager";
import { createSocketClient } from "../services/socket/createSocketClient";
import { BrowserSpeechService } from "../services/translation/BrowserSpeechService";
import type { Participant } from "../types/call";
import { languageLabel, type SupportedLanguage } from "../types/language";

interface RoomStatePayload {
  roomId: string;
  selfSocketId: string;
  participants: Participant[];
}

interface ParticipantJoinedPayload {
  participant: Participant;
}

interface ParticipantLeftPayload {
  socketId: string;
  participants: Participant[];
}

interface TranslationPayload {
  translatedText: string;
  originalText: string;
  targetLanguage: SupportedLanguage;
  sourceLanguage: SupportedLanguage;
  audioBase64: string | null;
  mimeType: string | null;
}

const translationTimeoutMs = 900;

export const RoomPage = () => {
  const { roomId = "" } = useParams();
  const navigate = useNavigate();
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>("pt-BR");
  const [joined, setJoined] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selfSocketId, setSelfSocketId] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState("Nao conectado");
  const [error, setError] = useState<string | null>(null);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isMicListening, setIsMicListening] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const peerManagerRef = useRef<PeerConnectionManager | null>(null);
  const speechServiceRef = useRef(new BrowserSpeechService());
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const { logs, addLog, lastLog } = useCallLogger();

  const selfParticipant = useMemo(
    () => participants.find((participant) => participant.socketId === selfSocketId),
    [participants, selfSocketId]
  );

  const peerParticipant = useMemo(
    () => participants.find((participant) => participant.socketId !== selfSocketId),
    [participants, selfSocketId]
  );

  const translationEnabled = Boolean(
    joined &&
      selfParticipant &&
      peerParticipant &&
      selfParticipant.language !== peerParticipant.language &&
      !isMicMuted
  );

  const localSpeaking = useSpeechActivity(localStreamRef.current, joined && !isMicMuted);
  const remoteSpeaking = useSpeechActivity(remoteStreamRef.current, joined && !translationEnabled);

  useEffect(() => {
    const remoteAudioElement = remoteAudioRef.current;
    if (!remoteAudioElement) {
      return;
    }

    remoteAudioElement.muted = translationEnabled;
  }, [translationEnabled]);

  useEffect(() => {
    if (!joined || !selfParticipant || !peerParticipant) {
      speechServiceRef.current.stopRecognition();
      setIsMicListening(false);
      return;
    }

    if (!translationEnabled) {
      speechServiceRef.current.stopRecognition();
      setIsMicListening(false);
      return;
    }

    speechServiceRef.current.startRecognition({
      language: selfParticipant.language,
      onTranscript: (text) => {
        if (!socketRef.current || !peerParticipant) {
          return;
        }

        setIsTranslating(true);
        socketRef.current.emit("translation:request", {
          roomId,
          text,
          sourceLanguage: selfParticipant.language,
          targetLanguage: peerParticipant.language
        });
        addLog(`Voce falou: ${text}`);
        window.setTimeout(() => setIsTranslating(false), translationTimeoutMs);
      },
      onError: (message) => {
        setError(message);
      },
      onListeningStateChange: (listening) => {
        setIsMicListening(listening);
      }
    });

    return () => {
      speechServiceRef.current.stopRecognition();
      setIsMicListening(false);
    };
  }, [translationEnabled, joined, selfParticipant, peerParticipant, addLog, roomId]);

  const stopEverything = () => {
    speechServiceRef.current.stopRecognition();
    peerManagerRef.current?.close();
    peerManagerRef.current = null;

    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }

    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }

    remoteStreamRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopEverything();
    };
  }, []);

  const connectToRoom = async () => {
    setError(null);
    setConnectionStatus("Solicitando microfone...");

    try {
      const localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = localStream;

      const socket = createSocketClient();
      socketRef.current = socket;

      const peerManager = new PeerConnectionManager({
        socket,
        roomId,
        localStream,
        onRemoteStream: (stream) => {
          remoteStreamRef.current = stream;
          if (remoteAudioRef.current) {
            remoteAudioRef.current.srcObject = stream;
            remoteAudioRef.current.play().catch(() => null);
          }
        },
        onConnectionStateChange: (state) => {
          addLog(`RTC: ${state}`);
          if (state === "connected") {
            setConnectionStatus("Conectado");
          }
        }
      });
      peerManagerRef.current = peerManager;

      socket.on("connect", () => {
        setJoined(true);
        setConnectionStatus("Entrando na sala...");
        socket.emit("room:join", { roomId, language: selectedLanguage });
      });

      socket.on("room:state", (payload: RoomStatePayload) => {
        setSelfSocketId(payload.selfSocketId);
        setParticipants(payload.participants);
        const participantCount = payload.participants.length;
        setConnectionStatus(participantCount < 2 ? "Aguardando participante" : "Conectado");

        if (participantCount >= 2) {
          const sorted = [...payload.participants].sort((a, b) => a.joinedAt - b.joinedAt);
          const leader = sorted[0];
          const peer = sorted.find((participant) => participant.socketId !== payload.selfSocketId);
          if (leader?.socketId === payload.selfSocketId && peer) {
            peerManager.createOffer(peer.socketId).catch((offerError) => {
              setError(offerError instanceof Error ? offerError.message : "Falha ao iniciar chamada.");
            });
          }
        }
      });

      socket.on("room:waiting", () => {
        setConnectionStatus("Aguardando participante");
      });

      socket.on("room:ready", (payload: { participants: Participant[] }) => {
        setParticipants(payload.participants);
        setConnectionStatus("Conectado");
      });

      socket.on("participant:joined", (payload: ParticipantJoinedPayload) => {
        setParticipants((previous) => {
          const withoutDuplicates = previous.filter((item) => item.socketId !== payload.participant.socketId);
          const updated = [...withoutDuplicates, payload.participant].sort((a, b) => a.joinedAt - b.joinedAt);

          const selfId = socket.id;
          const leader = updated[0];
          if (leader?.socketId === selfId) {
            peerManager.createOffer(payload.participant.socketId).catch((offerError) => {
              setError(offerError instanceof Error ? offerError.message : "Falha ao reconectar chamada.");
            });
          }

          return updated;
        });

        addLog(`Participante entrou (${languageLabel(payload.participant.language)})`);
      });

      socket.on("participant:left", (payload: ParticipantLeftPayload) => {
        setParticipants(payload.participants);
        setConnectionStatus("Aguardando participante");
        addLog("Participante desconectou");
      });

      socket.on("rtc:offer", (payload: { fromSocketId: string; sdp: RTCSessionDescriptionInit }) => {
        peerManager
          .handleOffer(payload.fromSocketId, payload.sdp)
          .catch((offerError) => setError(offerError instanceof Error ? offerError.message : "Falha no offer"));
      });

      socket.on("rtc:answer", (payload: { sdp: RTCSessionDescriptionInit }) => {
        peerManager
          .handleAnswer(payload.sdp)
          .catch((answerError) => setError(answerError instanceof Error ? answerError.message : "Falha no answer"));
      });

      socket.on("rtc:ice-candidate", (payload: { candidate: RTCIceCandidateInit }) => {
        peerManager
          .handleIceCandidate(payload.candidate)
          .catch((iceError) => setError(iceError instanceof Error ? iceError.message : "Falha no ICE candidate"));
      });

      socket.on("translation:result", async (payload: TranslationPayload) => {
        addLog(`Traducao recebida: ${payload.translatedText}`);

        if (payload.audioBase64 && payload.mimeType) {
          const audio = new Audio(`data:${payload.mimeType};base64,${payload.audioBase64}`);
          await audio.play().catch(() => null);
          return;
        }

        await speechServiceRef.current.speak(payload.translatedText, payload.targetLanguage);
      });

      socket.on("translation:error", (payload: { message: string }) => {
        setError(payload.message);
      });

      socket.on("room:full", (payload: { message: string }) => {
        setError(payload.message);
      });

      socket.on("room:error", (payload: { message: string }) => {
        setError(payload.message);
      });

      socket.on("connection:error", (payload: { message: string }) => {
        setError(payload.message);
      });

      socket.on("disconnect", () => {
        setConnectionStatus("Desconectado");
      });
    } catch (connectError) {
      setError(connectError instanceof Error ? connectError.message : "Falha ao acessar microfone.");
      setConnectionStatus("Falha ao conectar");
    }
  };

  const leaveRoom = () => {
    stopEverything();
    navigate("/");
  };

  const toggleMute = () => {
    if (!localStreamRef.current) {
      return;
    }

    const nextMuted = !isMicMuted;
    for (const track of localStreamRef.current.getAudioTracks()) {
      track.enabled = !nextMuted;
    }

    setIsMicMuted(nextMuted);
    addLog(nextMuted ? "Microfone desativado" : "Microfone ativado");
  };

  const shareLink = typeof window !== "undefined" ? window.location.href : "";

  return (
    <main className="app-shell">
      <section className="room-layout">
        <section className="room-stage panel panel-dark">
          <header className="room-stage__header">
            <div>
              <span className="eyebrow">Sala ativa</span>
              <h1>Sala {roomId}</h1>
              <p className="room-link">
                Compartilhe este link:
                <span>{shareLink}</span>
              </p>
            </div>
            <Link to="/" className="link-button link-button--light">
              Inicio
            </Link>
          </header>

          <div className="status-grid">
            <StatusBadge label={connectionStatus} variant={connectionStatus === "Conectado" ? "success" : "warning"} />
            <StatusBadge label={isMicMuted ? "Microfone mutado" : "Microfone ativo"} variant={isMicMuted ? "danger" : "success"} />
            <StatusBadge
              label={translationEnabled ? "Traducao ativa" : "Traducao desativada"}
              variant={translationEnabled ? "success" : "neutral"}
            />
            <StatusBadge label={isMicListening ? "Escutando voz" : "STT inativo"} variant={isMicListening ? "success" : "neutral"} />
            <StatusBadge label={isTranslating ? "Traduzindo" : "Pronto"} variant={isTranslating ? "warning" : "neutral"} />
          </div>

          {!joined ? (
            <section className="connect-panel">
              <div className="panel__intro">
                <span className="section-kicker">Entrada</span>
                <h2>Escolha seu idioma antes de entrar na chamada</h2>
                <p>Se os dois participantes escolherem o mesmo idioma, o audio segue sem traducao.</p>
              </div>

              <LanguageSelect
                value={selectedLanguage}
                onChange={setSelectedLanguage}
                label="Seu idioma"
                description="Essa escolha define como sua fala sera transcrita e para onde a traducao vai."
              />

              <button className="primary-button primary-button--large" onClick={connectToRoom}>
                Entrar na chamada
              </button>
            </section>
          ) : (
            <>
              <section className="participants-grid participants-grid--room">
                <article className="participant-card">
                  <div className="participant-card__top">
                    <span className="participant-avatar">VO</span>
                    <div>
                      <h3>Voce</h3>
                      <p>{selfParticipant ? languageLabel(selfParticipant.language) : languageLabel(selectedLanguage)}</p>
                    </div>
                  </div>
                  <div className="participant-card__signals">
                    <StatusBadge label={localSpeaking ? "Falando" : "Silencioso"} variant={localSpeaking ? "success" : "neutral"} />
                    <StatusBadge label={isMicMuted ? "Mute" : "Ao vivo"} variant={isMicMuted ? "danger" : "success"} />
                  </div>
                </article>

                <article className="participant-card">
                  <div className="participant-card__top">
                    <span className="participant-avatar participant-avatar--alt">PE</span>
                    <div>
                      <h3>Outro participante</h3>
                      <p>{peerParticipant ? languageLabel(peerParticipant.language) : "Aguardando participante..."}</p>
                    </div>
                  </div>
                  <div className="participant-card__signals">
                    <StatusBadge label={remoteSpeaking ? "Falando" : "Silencioso"} variant={remoteSpeaking ? "success" : "neutral"} />
                    <StatusBadge
                      label={peerParticipant ? "Conectado" : "Offline"}
                      variant={peerParticipant ? "success" : "warning"}
                    />
                  </div>
                </article>
              </section>

              <div className="actions-row actions-row--room">
                <button className="secondary-button" onClick={toggleMute}>
                  {isMicMuted ? "Ativar microfone" : "Silenciar microfone"}
                </button>
                <button className="danger-button" onClick={leaveRoom}>
                  Sair da chamada
                </button>
              </div>
            </>
          )}

          <audio ref={remoteAudioRef} autoPlay playsInline />

          {error && <p className="error-text">{error}</p>}
        </section>

        <aside className="room-sidebar panel">
          <div className="panel__intro">
            <span className="section-kicker">Visao da chamada</span>
            <h2>Estado da conversa</h2>
            <p>Monitore a conexao, o idioma de cada pessoa e os eventos da traducao em tempo real.</p>
          </div>

          <div className="detail-stack">
            <article className="detail-card">
              <span className="detail-card__label">Seu idioma</span>
              <strong>{selfParticipant ? languageLabel(selfParticipant.language) : languageLabel(selectedLanguage)}</strong>
            </article>
            <article className="detail-card">
              <span className="detail-card__label">Idioma do peer</span>
              <strong>{peerParticipant ? languageLabel(peerParticipant.language) : "Nao conectado"}</strong>
            </article>
            <article className="detail-card">
              <span className="detail-card__label">Modo</span>
              <strong>{translationEnabled ? "Traducao bidirecional" : "Audio direto"}</strong>
            </article>
          </div>

          <section className="logs logs--rich">
            <h2>Eventos da chamada</h2>
            {lastLog ? (
              <p className="log-highlight">
                Ultimo: {lastLog.timestamp} - {lastLog.message}
              </p>
            ) : (
              <p>Nenhum evento ainda.</p>
            )}
            <ul>
              {logs.map((log) => (
                <li key={log.id}>
                  <strong>{log.timestamp}</strong>
                  <span>{log.message}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </section>
    </main>
  );
};
