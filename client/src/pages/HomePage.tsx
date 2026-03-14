import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { resolveServerUrl } from "../services/config/runtime";

export const HomePage = () => {
  const navigate = useNavigate();
  const [joinRoomId, setJoinRoomId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createRoom = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${resolveServerUrl()}/api/rooms`, { method: "POST" });
      if (!response.ok) {
        throw new Error("Nao foi possivel criar a sala.");
      }

      const payload = (await response.json()) as { roomId: string };
      navigate(`/room/${payload.roomId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar sala.");
    } finally {
      setLoading(false);
    }
  };

  const joinRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanRoomId = joinRoomId.trim();
    if (!cleanRoomId) {
      return;
    }

    navigate(`/room/${cleanRoomId}`);
  };

  return (
    <main className="app-shell">
      <section className="hero">
        <div className="hero__copy">
          <span className="eyebrow">Realtime voice bridge</span>
          <h1>Fale no seu idioma. A outra pessoa ouve no dela.</h1>
          <p className="hero__lead">
            Um MVP de chamada por voz com traducao bidirecional no navegador, pronto para desktop e celular.
          </p>

          <div className="hero__chips">
            <span className="info-chip">WebRTC em tempo real</span>
            <span className="info-chip">pt-BR + en-US</span>
            <span className="info-chip">Selecao de idioma antes da chamada</span>
          </div>
        </div>

        <section className="panel home-panel">
          <div className="panel__intro">
            <span className="section-kicker">Comecar</span>
            <h2>Crie uma sala ou entre com um codigo</h2>
            <p>Ao entrar na sala, voce escolhe seu idioma antes de conectar o microfone.</p>
          </div>

          <div className="home-actions">
            <button onClick={createRoom} disabled={loading} className="primary-button primary-button--large">
              {loading ? "Criando sala..." : "Criar sala"}
            </button>

            <form onSubmit={joinRoom} className="stack join-form">
              <label className="field">
                <span className="field-label">Entrar em uma sala</span>
                <input
                  placeholder="Cole o ID da sala"
                  value={joinRoomId}
                  onChange={(event) => setJoinRoomId(event.target.value)}
                />
              </label>
              <button className="secondary-button" type="submit">
                Entrar com ID
              </button>
            </form>
          </div>

          {error && <p className="error-text">{error}</p>}
        </section>

        <section className="feature-grid" aria-label="Recursos">
          <article className="feature-card">
            <span className="section-kicker">Fluxo</span>
            <h3>Sem friccao</h3>
            <p>Crie uma sala, compartilhe o link e conecte duas pessoas sem instalar nada.</p>
          </article>
          <article className="feature-card">
            <span className="section-kicker">Idioma</span>
            <h3>Escolha visual</h3>
            <p>A selecao de idioma acontece de forma clara antes da chamada, com foco em toque e leitura rapida.</p>
          </article>
          <article className="feature-card">
            <span className="section-kicker">Dispositivos</span>
            <h3>Desktop e celular</h3>
            <p>Layout adaptado para telas pequenas e grandes, com controles largos e paineis reorganizaveis.</p>
          </article>
        </section>
      </section>
    </main>
  );
};
