# Syntax Voice Tutor - Technical Documentation

## Overview

**Syntax** is a voice-first coding and mathematics tutor built with Next.js 16, React 18, and the AssemblyAI Voice Agent API. The application provides real-time, bidirectional voice conversations with an AI tutor that can explain programming concepts, solve math problems, search documentation, show code examples, and analyze uploaded documents (images/PDFs).

**Live Demo**: https://voice-tutor-app.vercel.app/

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser (Client)                          │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │  Voice UI    │  │  Chat UI     │  │  Tool Activity Panel │  │
│  │  (Visualizer)│  │  (Transcripts)│  │  (Text Input, Doc    │  │
│  └──────┬───────┘  └──────┬───────┘  │   Upload, Tool Calls)│  │
│         │                 │           └──────────┬───────────┘  │
│         └─────────────────┼─────────────────────┘              │
│                           ▼                                    │
│              ┌────────────────────────┐                        │
│              │   useVoiceAgent Hook   │                        │
│              │   (State Management)   │                        │
│              └───────────┬────────────┘                        │
│                         ▼                                      │
│              ┌────────────────────────┐                        │
│              │   WebSocket Client     │◄─────────────────────┐│
│              │   (AssemblyAI)         │                      ││
│              └───────────┬────────────┘                        ││
└──────────────────────────┼────────────────────────────────────┘│
                           │                                       │
                    ┌──────┴──────┐                               │
                    │   HTTPS     │                               │
                    │   /api/*    │                               │
                    └──────┬──────┘                               │
                           │                                       │
              ┌────────────┼────────────┐                          │
              ▼            ▼            ▼                          │
        ┌───────────┐ ┌──────────┐ ┌───────────┐                  │
        │ /api/token│ │/api/tool │ │/api/chat/ │                  │
        │ (Mint JWT)│ │(Execute) │ │ text (TTS)│                  │
        └───────────┘ └──────────┘ └───────────┘                  │
              │            │            │                          │
              ▼            ▼            ▼                          │
        ┌───────────┐ ┌──────────┐ ┌───────────┐                  │
        │AssemblyAI │ │  Tools   │ │  OpenAI   │                  │
        │ Voice API │ │ (Wiki,   │ │  (GPT-4o) │                  │
        │           │ │  Math,   │ │  for TTS/ │                  │
        │           │ │  Code)   │ │  Text LLM │                  │
        └───────────┘ └──────────┘ └───────────┘                  │
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Framework** | Next.js 16 (App Router, Turbopack) |
| **UI** | React 18, Tailwind CSS |
| **Voice API** | AssemblyAI Voice Agent API (WebSocket) |
| **Text LLM** | OpenAI GPT-4o (via `/api/chat/text`) |
| **Vision** | OpenAI GPT-4o Vision (via `/api/vision`) |
| **Tools** | Wikipedia API, mathjs, Custom Code Examples |
| **Auth** | Upstash Redis + bcryptjs (JWT sessions) |
| **Rate Limiting** | Upstash Redis sliding window |
| **PDF** | react-pdf + PDF.js worker (local) |
| **Styling** | Tailwind CSS + CSS Variables (Dark/Light) |
| **Deployment** | Vercel |

---

## Core Components

### 1. `useVoiceAgent` Hook (`hooks/useVoiceAgent.ts`)

**Purpose**: Central state management for voice session, WebSocket lifecycle, tool orchestration, and transcript management.

**Key Responsibilities**:
- WebSocket connection lifecycle (connect, reconnect, resume, disconnect)
- Audio capture (getUserMedia → ScriptProcessorNode → 24kHz PCM16 → Base64)
- Session configuration (system prompt, voice, tools, turn detection)
- Transcript management (user/agent, partial/final)
- Tool call orchestration (queue, execute, timeout, result delivery)
- Text input tool (`receive_text_message`) + Document upload tool (`upload_document`)
- Browser TTS fallback for text chat (`speakText`)

**State Shape**:
```typescript
interface VoiceAgentState {
  status: 'idle' | 'connecting' | 'connected' | 'recording' | 'disconnected' | 'error';
  sessionId: string | null;
  userTranscripts: TranscriptMessage[];
  agentTranscripts: TranscriptMessage[];
  toolCalls: ToolCallUI[];
  error: string | null;
}
```

**Audio Pipeline**:
```
Microphone (native rate) 
  → ScriptProcessorNode (4096 buffer)
  → Resample to 24kHz
  → Float32 → Int16 PCM
  → Base64 encode
  → WebSocket: { type: 'input.audio', audio: base64 }
```

**Tool Call Flow**:
```
Agent calls tool
    │
    ▼
WebSocket: { type: 'tool.call', call_id, name, arguments }
    │
    ▼
Client: POST /api/tool { name, args }
    │
    ▼
Server: executeTool(name, args) → result
    │
    ▼
Client: WebSocket: { type: 'tool.result', call_id, result: JSON.stringify(result) }
    │
    ▼
Agent receives result → continues conversation
```

---

### 2. VoiceTutor Component (`components/VoiceTutor.tsx`)

**Layout Structure**:
```
VoiceTutor
├── Sidebar (authenticated users only)
│   ├── New Session
│   ├── Chat History
│   ├── Document Upload (authenticated only)
│   └── Settings
├── Main Content
│   ├── Header (Logo, Theme Toggle, Auth Status)
│   ├── Chat Area
│   │   ├── Empty State / Welcome Message
│   │   └── TranscriptList (auto-scroll)
│   ├── Controls (Start/Stop Session)
│   ├── Text Input (conditional - when tool calls for it)
│   ├── Tool Activity Panel (auto-closes after 30s)
│   │   ├── Text Input (when receive_text_message called)
│   │   ├── Document Upload (when upload_document called)
│   │   └── Tool Calls List
│   └── Export Panel (conditional)
├── PDF Viewer Modal
└── Sign In Modal (unauthenticated)
```

**Key Features**:
- **Landing Page** (unauthenticated): Hero, features, example prompts, "Start Voice Session" → guest mode
- **Guest Mode**: Full voice session, no persistence, banner with "Sign in to save"
- **Authenticated**: Persistent chat history, sidebar with history/settings
- **Theme**: Dark/Light mode with CSS variables + localStorage persistence
- **Mobile**: Collapsible sidebar with overlay

---

### 3. TranscriptList (`components/TranscriptList.tsx`)

**Features**:
- ChatGPT-style message bubbles (user right/agent left)
- Timestamps on each message
- Avatars + "You"/"Tutor" labels
- Partial transcript indicator (●) for in-progress speech
- Auto-scroll to bottom on new messages
- Empty state with illustration

---

### 4. Sidebar (`components/Sidebar.tsx`)

**Guest Mode**:
- Sign-in prompt + Settings (learning level/path)
- No chat history, no document upload

**Authenticated**:
- New Session button
- Chat history with delete
- Document Upload (settings area)
- Settings (level/path + export)

---

### 5. DocumentUpload (`components/DocumentUpload.tsx`)

**Features**:
- Drag & drop / click to upload
- Supports: PNG, JPEG, WebP, GIF, PDF (max 10MB)
- Preview for images
- Vision API processing via `/api/vision`
- Auto-closes tool activity on completion (`onComplete` callback)

---

### 6. PDFViewer (`components/PDFViewer.tsx`)

**Features**:
- react-pdf based viewer
- Page navigation, zoom
- Canvas rendering for vision processing
- "Process for Tutor" button → renders pages to canvas → sends to vision API

---

### 6. TextInput (`components/TextInput.tsx`)

**Features**:
- Conditional rendering (only when `showTextInput` = true)
- Enter to send, Shift+Enter for newline
- Disabled when not connected
- Sends via `sendText` → `/api/chat/text` → OpenAI → TTS

---

### 7. ExportPanel (`components/ExportPanel.tsx`)

**Export Options**:
- **WhatsApp**: `wa.me` link with session summary
- **Email**: `mailto:` link with summary
- **GitHub Gist**: Creates private gist via `/api/gist` (requires PAT)

---

## API Routes

### `/api/token` (GET)
Mints short-lived AssemblyAI token.
- **Auth**: Session cookie (guest: `guest=true` query param)
- **Rate Limit**: 10/min (auth), 30/5min (guest)
- **Returns**: `{ token, guest: boolean }`

### `/api/token` (POST) - Not used, GET only

### `/api/tool` (POST)
Executes tool calls from voice agent.
- **Auth**: Session (guest: `x-guest-mode: true`)
- **Rate Limit**: 60/min
- **Tools**: calculate, search_docs, get_code_example, read_document, receive_text_message, upload_document, close_tool_activity

### `/api/chat/text` (POST)
Text-only chat with OpenAI GPT-4o + tools.
- **Auth**: Session (guest allowed)
- **Input**: `{ message, history[], learningLevel, learningPath }`
- **Returns**: `{ response: string }`
- **Tools**: Same as `/api/tool` + OpenAI function calling

### `/api/vision` (POST)
Vision analysis for images/PDFs.
- **Auth**: Session (guest allowed)
- **Input**: `{ base64, mimeType, fileName, pages? }`
- **Rate Limit**: 20/5min
- **Model**: GPT-4o Vision

### `/api/gist` (POST)
Creates private GitHub Gist.
- **Auth**: Session + GitHub PAT in body
- **Rate Limit**: 15/5min

### `/api/auth/*`
- `POST /api/auth/register` - Register
- `POST /api/auth/login` - Login (sets httpOnly cookie)
- `POST /api/auth/logout` - Clear cookie
- `GET /api/auth/me` - Current user

### `/api/chats/*`
CRUD for chat persistence (authenticated only)

### `/api/health`
Public health check (no auth)

---

## Authentication & Sessions

**Session Management**:
- HttpOnly cookie: `syntax_session`
- JWT payload: `{ userId, email, exp }`
- TTL: 7 days (auth), 1 hour (guest token)

**Guest Mode**:
- No session cookie
- `guest=true` query param on `/api/token`
- No chat persistence
- Shorter token TTL (1h vs 3h)

**Rate Limiting** (Upstash Redis, sliding window 5min):
| Endpoint | Auth | Guest |
|----------|------|-------|
| `/api/token` | 10/5min | 30/5min |
| `/api/tool` | 60/5min | 60/5min |
| `/api/chat/text` | 30/5min | 30/5min |
| `/api/vision` | 20/5min | 20/5min |
| `/api/gist` | 15/5min | N/A |
| `/api/chat/text` | 30/5min | 30/5min |

---

## Tools Reference

| Tool | Description | Parameters |
|------|-------------|------------|
| `calculate` | Evaluate math expression | `expression: string` |
| `search_docs` | Wikipedia search | `query: string` |
| `get_code_example` | Code examples | `concept: string, language?: enum` |
| `read_document` | Read uploaded doc | `{}` |
| `receive_text_message` | Receive typed text | `message: string` |
| `upload_document` | Trigger upload UI | `reason: string` |
| `close_tool_activity` | Close tool panel | `{}` |

**Tool Execution**:
- Server-side execution via `/api/tool`
- 5s timeout (server) + 8s (client)
- Automatic retry for transient failures
- Errors surfaced as agent transcript

---

## Voice Agent Configuration

**System Prompt** (dynamic):
```
Base: "You are a patient, encouraging coding and math mentor..."
Level: entry/basic/intermediate/advanced
Path: python/web/algorithms/math/general
```

**Session Config** (sent via `session.update`):
```json
{
  "system_prompt": "<dynamic>",
  "greeting": "Hi there! I'm your voice tutor...",
  "voice": "michael",
  "turn_detection": { "type": "server_vad" },
  "audio_format": { "input": "pcm16", "output": "pcm16", "sample_rate": 24000 },
  "tools": [/* 7 tool definitions */]
}
```

**Audio Format**:
- Input: 24kHz, 16-bit PCM, mono
- Output: 24kHz, 16-bit PCM, mono
- Chunk: 50ms (1200 samples)

---

## Text-to-Speech (TTS)

**Voice Path**: AssemblyAI handles TTS natively for voice sessions.

**Text Chat TTS** (browser fallback):
```typescript
speakText(text) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = 1.0;
  // Select best English voice
  const voices = speechSynthesis.getVoices();
  const preferred = voices.find(v => 
    v.lang.startsWith('en') && 
    (v.name.includes('Google') || v.name.includes('Microsoft') || v.name.includes('Natural'))
  ) || voices.find(v => v.lang.startsWith('en'));
  if (preferred) utterance.voice = preferred;
  speechSynthesis.speak(utterance);
}
```

---

## Error Handling & Resilience

**WebSocket**:
- Auto-reconnect with exponential backoff (1s)
- Session resume within 30s (AssemblyAI grace period)
- Fatal errors (1008, 1011) → no reconnect
- Stale socket guard prevents double-handling

**Audio**:
- ScriptProcessorNode (4096 buffer) for compatibility
- Silent gain node prevents feedback
- AudioContext suspended/resumed properly

**Tools**:
- 5s server timeout + 8s client timeout
- Error results sent as tool result (not connection error)
- User-facing errors in transcript: `⚠️ Error message`

---

## Deployment

**Environment Variables**:
```env
ASSEMBLYAI_API_KEY=...
SESSION_SECRET=...
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
VISION_API_KEY=...          # OpenAI/Gemini key
VISION_MODEL=gemini-1.5-flash
TEXT_API_KEY=...            # OpenAI/Gemini key
TEXT_MODEL=gemini-1.5-flash
NEXT_PUBLIC_TUTOR_SYSTEM_PROMPT=...
NEXT_PUBLIC_TUTOR_GREETING=...
NEXT_PUBLIC_TUTOR_VOICE=michael
DEV_ALLOWED_ORIGINS=http://localhost:3000,...
```

**Vercel Deployment**:
- Auto-deploy on `main` push
- Environment variables in Vercel dashboard
- Edge functions for API routes
- Static optimization for landing page

---

## Security Considerations

- HttpOnly, Secure, SameSite=Lax cookies
- bcrypt password hashing (12 rounds)
- Rate limiting on all API endpoints
- CSP headers via Next.js
- No API keys in client bundle
- Guest mode isolation
- Input validation on all tool args
- Math expression blocklist (defense-in-depth)

---

## Performance Optimizations

- Turbopack for fast dev builds
- ScriptProcessorNode buffer 4096 (lower CPU)
- Pre-allocated PCM buffers (avoid GC)
- Conditional rendering (tool activity only when needed)
- Static generation for landing/legal pages
- PDF.js worker local (no CDN)
- Code splitting via Next.js App Router

---

## Future Enhancements

- [ ] WebRTC for lower latency audio
- [ ] Streaming transcript deltas
- [ ] Multi-language support
- [ ] Custom voice selection
- [ ] Conversation branching/forking
- [ ] Offline mode with IndexedDB
- [ ] Collaborative sessions
- [ ] Plugin system for custom tools

---

## File Structure

```
voice-tutor-app/
├── app/
│   ├── api/
│   │   ├── auth/           # auth endpoints
│   │   ├── chat/text/      # text chat + TTS
│   │   ├── chats/          # chat CRUD
│   │   ├── gist/           # GitHub gist
│   │   ├── health/         # health check
│   │   ├── token/          # AssemblyAI token
│   │   ├── tool/           # tool execution
│   │   └── vision/         # image/PDF analysis
│   ├── globals.css         # global styles + theme vars
│   ├── layout.tsx          # root layout + ThemeProvider
│   └── page.tsx            # entry point
├── components/
│   ├── AuthPanel.tsx       # login/register UI
│   ├── Controls.tsx        # Start/Stop buttons
│   ├── DocumentUpload.tsx  # file upload + vision
│   ├── ExportPanel.tsx     # WhatsApp/Email/Gist export
│   ├── LandingPage.tsx     # landing page (unauth)
│   ├── Logo.tsx
│   ├── PDFViewer.tsx       # PDF viewer + process
│   ├── SettingsPanel.tsx   # level/path + export
│   ├── Sidebar.tsx         # chat history + settings
│   ├── StatusBar.tsx       # connection status
│   ├── TextInput.tsx       # conditional text input
│   ├── ToolCallCard.tsx    # tool call display
│   ├── TranscriptList.tsx  # chat transcript
│   └── VoiceVisualizer.tsx # audio visualization
├── hooks/
│   └── useVoiceAgent.ts    # core voice logic
├── lib/
│   ├── agent-config.ts     # system prompt builder
│   ├── security.ts         # rate limiting, auth
│   ├── tools.ts            # tool definitions + handlers
│   ├── types.ts            # TypeScript types
│   └── vision.ts           # vision API client
├── public/
│   ├── favicon.svg
│   ├── deltaos-core.svg
│   └── pdf.worker.min.js   # PDF.js worker (local)
├── utils/
│   └── audio.ts            # audio utilities
└── ...
```

---

## Development

```bash
# Install
npm install

# Dev server
npm run dev

# Build
npm run build

# Lint
npm run lint

# Type check
npx tsc --noEmit
```

---

## License

MIT License - see LICENSE file for details.

---

*Documentation generated for Syntax Voice Tutor v1.0*
*Last updated: 2026-09-28*