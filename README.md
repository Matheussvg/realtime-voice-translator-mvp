# Voice Translator MVP

MVP de chamada de voz em tempo real com traducao bidirecional entre dois usuarios no navegador.

## Arquitetura escolhida

- **Monorepo simples** com `client` (React + Vite + TypeScript) e `server` (Node.js + Express + Socket.IO + TypeScript)
- **WebRTC** para audio P2P
- **Socket.IO** para sinalizacao de WebRTC e eventos de sala/traducao
- **Pipeline de traducao desacoplado** com interfaces para STT, Translation e TTS
- **Implementacao MVP atual**:
  - STT: Web Speech API no browser
  - Translation: provider mock no servidor
  - TTS: SpeechSynthesis no browser (com fallback para audio base64 quando houver provider real)

## Estrutura de pastas

```txt
.
|- client/
|  |- src/
|  |  |- components/
|  |  |- hooks/
|  |  |- pages/
|  |  |- services/
|  |  |  |- rtc/
|  |  |  |- socket/
|  |  |  `- translation/
|  |  `- types/
|- server/
|  |- src/
|  |  |- adapters/
|  |  |  |- stt/
|  |  |  |- translation/
|  |  |  `- tts/
|  |  |- services/
|  |  |  |- room/
|  |  |  |- signaling/
|  |  |  `- translation/
|  |  |- config/
|  |  |- domain/
|  |  |- types/
|  |  `- utils/
|- .env.example
`- package.json
```

## Funcionalidades do MVP

- Criar sala e gerar link unico
- Entrar na sala pelo link
- Escolher idioma (`pt-BR` ou `en-US`) antes de entrar
- Chamada de voz em tempo real no navegador (WebRTC)
- Se idiomas iguais: audio direto
- Se idiomas diferentes:
  - fala -> STT -> traducao -> TTS
  - fluxo bidirecional
- Status de conexao/chamada
- Mute/unmute
- Indicador de fala (speech activity)
- Logs basicos de eventos
- Tratamento de erros principais (microfone, conexao, traducao, desconexao)

## Como rodar localmente

### 1) Requisitos

- Node.js 20+
- npm 10+
- Navegador com suporte a WebRTC e Web Speech API (Chrome/Edge recomendados)

### 2) Instalar dependencias

```bash
npm install
```

### 3) Configurar variaveis de ambiente

Copie os exemplos:

```bash
cp .env.example server/.env
cp client/.env.example client/.env
```

No Windows PowerShell:

```powershell
Copy-Item .env.example server/.env
Copy-Item client/.env.example client/.env
```

### 4) Rodar client e server

```bash
npm run dev
```

- Client: `http://localhost:5173`
- Server: `http://localhost:4000`

## Deploy publico

O projeto esta preparado para deploy como **um unico web service Node**, servindo:

- API + Socket.IO pelo backend
- frontend React estatico pelo proprio servidor em producao

### Plataforma sugerida

- Render Web Service

Motivos:

- HTTPS automatico, necessario para `getUserMedia`
- suporte a WebSocket publico, importante para Socket.IO
- URL publica unica, simplificando o compartilhamento do link

### Arquivos de deploy ja incluidos

- `render.yaml`
- servidor preparado para servir `client/dist` em producao
- client preparado para usar a mesma origem no deploy, sem depender de IP local

### Passos no Render

1. Suba o projeto para um repositorio GitHub.
2. No Render, crie um deploy a partir do repo ou use Blueprint com `render.yaml`.
3. Aguarde o build.
4. Abra a URL publica `https://SEU-APP.onrender.com`.
5. Compartilhe esse link com qualquer pessoa.

### Variaveis

Para o deploy basico atual, os defaults do `render.yaml` ja bastam.
Se no futuro voce separar frontend e backend em dominios diferentes, defina `CLIENT_URL`.

## Fluxo rapido de teste

1. Abra `http://localhost:5173` e clique em **Criar sala**.
2. Copie o link da sala.
3. Abra o link em outra aba/janela.
4. Escolha idiomas diferentes em cada ponta (ex.: `pt-BR` e `en-US`).
5. Permita microfone.
6. Fale em uma ponta e verifique a fala sintetizada na outra.

## Pipeline de traducao (como foi organizado)

### Camadas

- `server/src/services/translation/interfaces/*`
  - contratos de `SttProvider`, `TranslationProvider`, `TtsProvider`
- `server/src/adapters/*`
  - implementacoes concretas (atualmente mocks)
- `server/src/services/translation/TranslationPipelineService.ts`
  - orquestra STT -> Translation -> TTS
- `server/src/services/signaling/SignalingGateway.ts`
  - recebe `translation:request` e envia `translation:result`

### Caminho atual do MVP

1. Browser reconhece voz local (STT) e envia texto por Socket.IO.
2. Servidor traduz via `MockTranslationProvider`.
3. Servidor responde ao peer com texto traduzido.
4. Browser de destino sintetiza audio com `SpeechSynthesis`.

### Onde trocar por APIs reais

- STT server-side: `server/src/adapters/stt/MockSttProvider.ts`
- Translation: `server/src/adapters/translation/MockTranslationProvider.ts`
- TTS server-side: `server/src/adapters/tts/MockTtsProvider.ts`

Basta manter as interfaces e substituir apenas os adapters.

## Endpoints e eventos principais

### HTTP

- `POST /api/rooms` -> cria sala
- `GET /api/health` -> healthcheck

### Socket.IO

- `room:join`, `room:state`, `room:ready`, `room:waiting`, `participant:joined`, `participant:left`
- `rtc:offer`, `rtc:answer`, `rtc:ice-candidate`
- `translation:request`, `translation:result`, `translation:error`

## Observacoes

- Este MVP prioriza arquitetura limpa e extensivel.
- A traducao atual e **mockada no servidor** e usa recursos nativos do navegador para STT/TTS.
- Para producao, recomenda-se usar providers robustos (ex.: Azure, Google, AWS, OpenAI) com streaming e controle de latencia.
