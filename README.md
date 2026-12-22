** README.md — Syntax Voice Tutor**


```markdown
# Syntax — Learn to Code, Out Loud

**A voice-first coding and mathematics tutor built on the AssemblyAI Voice Agent API.**

> Submitted to the **lablab.ai × AssemblyAI Voice Agent Hackathon**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-voice--tutor--app.vercel.app-00D9A3?style=for-the-badge)](https://voice-tutor-app.vercel.app)
[![GitHub](https://img.shields.io/badge/GitHub-sanmmie%2Fvoice--tutor--app-181717?style=for-the-badge&logo=github)](https://github.com/sanmmie/voice-tutor-app)
[![AssemblyAI](https://img.shields.io/badge/Powered%20by-AssemblyAI%20Voice%20Agent%20API-1A73E8?style=for-the-badge)](https://www.assemblyai.com)

![Syntax Cover](./public/cover.png)

---

## Table of Contents

1. [What Is Syntax?](#what-is-syntax)
2. [The Problem](#the-problem)
3. [The Solution](#the-solution)
4. [Why This Is Original](#why-this-is-original)
5. [How It Works](#how-it-works)
6. [AssemblyAI Integration](#assemblyai-integration)
7. [Business Value](#business-value)
8. [Tech Stack](#tech-stack)
9. [Project Structure](#project-structure)
10. [Getting Started](#getting-started)
11. [Environment Variables](#environment-variables)
12. [Tools Reference](#tools-reference)
13. [Security & Resilience](#security--resilience)
14. [Roadmap](#roadmap)
15. [License](#license)
16. [Credits](#credits)

---

## What Is Syntax?

Syntax is a **real-time voice tutor** for coding, web design, software development, and mathematics. You speak. It listens, reasons out loud, and answers — using live tools to calculate, search documentation, show code examples, and analyze uploaded documents.

It is not a chatbot with a microphone bolted on. It is a **voice-native agent** built on the AssemblyAI Voice Agent API, with tool calling, live transcripts, and a production-grade security layer.

**Try it now (no account required):**
👉 **https://voice-tutor-app.vercel.app**

---

## The Problem

Text-based AI tutors create friction where learning matters most.

| Pain Point | Consequence |
|---|---|
| Learners must **type** complex problems while thinking through logic | Cognitive load splits between thinking and typing |
| Static code snippets lack **spoken explanation** | Learners see *what* but not *why* |
| Feedback loops are **asynchronous** | Mistakes compound before correction |
| Existing AI tutors are **chat windows** | No natural dialogue, no real-time reasoning |

**The gap:** There is no accessible, voice-first tutor that reasons *out loud* through coding and math problems in real time, with the ability to **act** on the learner's behalf using tools.

---

## The Solution

Syntax closes that gap with five core behaviors:

1. **Speak naturally.** Ask coding questions, solve math problems, or request code examples.
2. **Hear the reasoning.** The agent explains each step aloud — not just the final answer.
3. **See live transcripts.** Every spoken explanation is captured alongside the conversation for review.
4. **Use tools mid-conversation.** The agent calculates math, searches documentation, and retrieves code examples in real time.
5. **Upload documents.** Images and PDFs are analyzed and folded into the conversation.

**Built on AssemblyAI's Voice Agent API:**
- Single WebSocket connection handles speech-to-text, LLM routing, voice output, turn-taking, and tool calling.
- Universal-3 Pro for speech-to-text with sub-second transcription.
- JSON-Schema tool calling for `calculate`, `search_docs`, `get_code_example`, `read_document`, `receive_text_message`, `upload_document`, and `close_tool_activity`.

---

## Why This Is Original

**The core differentiator: the agent thinks out loud and acts on your behalf.**

| Dimension | Text-Based Tutor (ChatGPT, etc.) | **Syntax (This Project)** |
|---|---|---|
| **Interaction** | Type question → read answer | Speak question → hear reasoning |
| **Cognitive load** | Split between thinking and typing | Natural, hands-free |
| **Engagement** | Passive reading | Active listening and responding |
| **Tool use** | User must copy/paste to a calculator or docs | Agent **invokes tools automatically** mid-conversation |
| **Reasoning visibility** | Static text block | **Spoken, step-by-step reasoning** |
| **Feedback loop** | Asynchronous | **Real-time, conversational** |

**Academic evidence:** A 2025 study in the *Journal of Service Management* found that voice-based educational agents are particularly effective at enhancing **emotional and cognitive engagement**, improving concentration, motivation, and emotional connection through multisensory and personalized interactions. Text-based agents excel at content review; voice agents excel at **active learning**.

**What makes this original:** The combination of **real-time speech** with **JSON-Schema tool calling** creates a behavior no text-based tutor can replicate — the agent says *"Let me calculate that for you"* and then actually does it, speaking the result aloud, while every word is captured in a live transcript.

---

## How It Works

```

┌─────────────────────────────────────────────────────────────────┐
│                        Browser (Client)                          │
├─────────────────────────────────────────────────────────────────┤
│  Voice UI  │  Chat UI (Transcripts)  │  Tool Activity Panel      │
│            │                          │  (Text, Docs, Tools)     │
│            └────────────┬─────────────┘                          │
│                         ▼                                         │
│              useVoiceAgent Hook (State Management)                │
│                         ▼                                         │
│              WebSocket Client (AssemblyAI)  ◄───────────────┐    │
└──────────────────────────┼───────────────────────────────────┼───┘
│                                   │
┌──────┴──────┐                            │
│  /api/*     │                            │
└──────┬──────┘                            │
│                                   │
┌──────────────────┼──────────────────┐                │
▼                  ▼                  ▼                │
/api/token          /api/tool         /api/chat/text        │
(Mint JWT)          (Execute)         (Text LLM + TTS)      │
│                  │                  │                │
▼                  ▼                  ▼                │
AssemblyAI         Tools (Wiki,        OpenAI/Gemini        │
Voice API          Math, Code)         (Text + Vision)      │
│
└─────────────────► /api/vision ◄─────────────────────┘

```

**Audio pipeline:**
Microphone → ScriptProcessorNode (4096 buffer) → Resample to 24kHz → PCM16 → Base64 → `input.audio` over WebSocket.

**Tool call flow:**
Agent → `tool.call` → client → `POST /api/tool` → server executes → `tool.result` → agent continues speaking.

---

## AssemblyAI Integration

Syntax uses the **AssemblyAI Voice Agent API** end-to-end. No custom STT, no custom TTS, no custom turn detection — AssemblyAI handles the core voice interaction stack as designed.

**Configuration sent via `session.update`:**

```json
{
  "system_prompt": "<dynamic by level + path>",
  "greeting": "Hi, I'm Syntax — your voice tutor for coding, web design, and math...",
  "voice": "michael",
  "turn_detection": { "type": "server_vad" },
  "audio_format": { "input": "pcm16", "output": "pcm16", "sample_rate": 24000 },
  "tools": [/* 7 JSON-Schema tool definitions */]
}
```

Token minting is server-side only. The AssemblyAI API key never leaves the server. The client receives a short-lived token (300s TTL, max session 3h) from /api/token.

Session resilience:

· Auto-reconnect with exponential backoff.
· Session resume within AssemblyAI's 30-second grace period.
· Fatal errors (1008, 1011) do not trigger reconnect.
· Stale socket guard prevents double-handling.

---

Business Value

Target User

Primary Persona: "Alex, the Bootcamp Learner."
Adults enrolled in coding bootcamps or self-teaching programming who struggle with text-heavy documentation and abstract algorithm explanations. They learn best by hearing reasoning aloud and talking through problems, but existing AI tutors force them into a text chat window.

Secondary Personas: University CS students preparing for exams; self-taught developers preparing for technical interviews; non-native English speakers who need spoken explanation of code concepts.

Market Opportunity (TAM / SAM / SOM)

Layer Definition Figure
TAM Global AI tutors market, 2026 **$3.6B** (projected to reach $17.7B by 2033 at 30.5% CAGR)
SAM English-language coding/math tutoring for adult learners ~$540M (estimated 15% of TAM)
SOM 3-year obtainable market via consumer + bootcamp channels ~$2.7M ARR (0.5% of SAM)

Market driver: GenAI-focused reskilling in coding bootcamps is growing at 27.08% CAGR, faster than any other bootcamp curriculum stream. The shift toward voice-native learning is enabled by real-time speech AI infrastructure like AssemblyAI's Voice Agent API.

Revenue Model

Three streams, one core technology, near-zero marginal cost per session.

Stream Model Price Point Target Segment
Freemium Consumer Free tier (10 voice min/month) → Pro subscription $14.99/month Individual learners
Institutional Licensing Per-seat license for bootcamps and universities $5/seat/month Coding bootcamps, CS departments, L&D teams
API / White-Label Usage-based pricing for platforms embedding the tutor $0.05/minute EdTech platforms, LMS providers

Validated by comparable companies:

· BoldVoice (AI voice coaching) reached $10M ARR with a seven-person team using subscription pricing.
· SpeakX (voice-first English learning) charges ₹300/month and reports $7M ARR with $3M EBITDA.
· Classover (AI tutor) operates at near-zero marginal cost per session, creating a fundamentally different cost structure from human tutoring.

Why this is defensible: The core technology (AssemblyAI Voice Agent API + JSON-Schema tool calling) is not easily replicated by generic chatbot wrappers. The moat is in the tool-calling behaviors (calculation, documentation lookup, code examples) and the live transcript pedagogy that makes reasoning visible and reviewable.

---

Tech Stack

Layer Technology
Framework Next.js 16 (App Router, Turbopack)
UI React 18, Tailwind CSS
Voice API AssemblyAI Voice Agent API (WebSocket)
Text LLM OpenAI GPT-4o / Gemini 1.5 Flash
Vision GPT-4o Vision / Gemini 1.5 Flash Vision
Tools Wikipedia API, mathjs, custom code examples
Auth Upstash Redis + bcryptjs (JWT sessions)
Rate Limiting Upstash Redis sliding window
PDF react-pdf + PDF.js worker (local)
Deployment Vercel

---

Project Structure

```
voice-tutor-app/
├── app/
│   ├── api/
│   │   ├── auth/           # Register, login, logout, me
│   │   ├── chat/text/      # Text chat + TTS
│   │   ├── chats/          # Chat CRUD
│   │   ├── gist/           # GitHub Gist export
│   │   ├── health/         # Health check
│   │   ├── token/          # AssemblyAI token minting
│   │   ├── tool/           # Tool execution
│   │   └── vision/         # Image/PDF analysis
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/             # UI components
├── hooks/
│   └── useVoiceAgent.ts    # Core voice logic
├── lib/
│   ├── agent-config.ts     # System prompt builder
│   ├── security.ts         # Rate limiting, auth
│   ├── tools.ts            # Tool definitions + handlers
│   └── vision.ts           # Vision API client
├── public/
│   ├── deltaos-core.svg
│   └── pdf.worker.min.js
└── utils/
    └── audio.ts
```

---

Getting Started

```bash
# Install
npm install

# Copy environment template
cp .env.example .env.local

# Add your keys (see Environment Variables below)

# Run dev server
npm run dev

# Build for production
npm run build

# Type check
npx tsc --noEmit
```

Open http://localhost:3000.

---

Environment Variables

```bash
# AssemblyAI
ASSEMBLYAI_API_KEY=your_assemblyai_key

# Session
SESSION_SECRET=your_random_secret

# Redis (Upstash)
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...

# Vision (image/PDF)
VISION_API_KEY=...
VISION_MODEL=gpt-4o

# Text LLM
TEXT_API_KEY=...
TEXT_MODEL=gpt-4o

# Tutor identity (public — sent to client)
NEXT_PUBLIC_TUTOR_SYSTEM_PROMPT="You are Syntax, a patient, encouraging coding and math mentor..."
NEXT_PUBLIC_TUTOR_GREETING="Hi, I'm Syntax — your voice tutor for coding, web design, and math..."
NEXT_PUBLIC_TUTOR_VOICE=michael

# Dev
DEV_ALLOWED_ORIGINS=http://localhost:3000
```

---

Tools Reference

Syntax uses JSON-Schema tool calling through the AssemblyAI Voice Agent API. The agent decides when to invoke a tool based on the conversation.

Tool Description Parameters
calculate Evaluate math expressions safely expression: string
search_docs Wikipedia search for concepts query: string
get_code_example Retrieve curated code examples concept: string, language?: enum
read_document Read the currently uploaded document {}
receive_text_message Receive typed input from the user message: string
upload_document Trigger the document upload UI reason: string
close_tool_activity Close the tool activity panel {}

Execution: Server-side via /api/tool, 5s server timeout + 8s client timeout, automatic retry for transient failures, errors surfaced as agent transcript (not connection drops).

---

Security & Resilience

· HttpOnly, Secure, SameSite=Lax cookies for sessions.
· bcrypt password hashing (12 rounds).
· Rate limiting on every API endpoint via Upstash Redis sliding window.
· No API keys in the client bundle.
· Same-origin validation on all state-changing routes.
· Math expression blocklist (defense-in-depth against injection).
· Input validation on all tool arguments.
· Guest mode isolation — guest sessions use shorter token TTL and no persistence.
· WebSocket resilience — auto-reconnect with backoff, 30s session resume, stale socket guard.

Rate Limits

Endpoint Auth Guest
/api/token 10 / 5 min 30 / 5 min
/api/tool 60 / 5 min 60 / 5 min
/api/chat/text 30 / 5 min 30 / 5 min
/api/vision 20 / 5 min 20 / 5 min
/api/gist 15 / 5 min —

---

Roadmap

Phase 1 — Hackathon Submission (Now)

· ✅ Voice Agent API integration with tool calling
· ✅ Live transcript panel
· ✅ Server-secured token minting and rate limiting
· ✅ Guest mode (no login required)
· ✅ Document upload + vision analysis

Phase 2 — Post-Hackathon MVP (0–3 months)

· Adaptive difficulty based on user responses
· Session history and progress tracking
· Expanded tools: run_code (sandboxed), lookup_docs (MDN/Stack Overflow)
· Mobile-optimized interface

Phase 3 — Commercial Launch (3–12 months)

· Freemium consumer app with Stripe billing
· Bootcamp partnership pilot (1–2 institutions)
· Multi-language support (Spanish, Hindi, Portuguese)

Phase 4 — Scale (12–24 months)

· API / white-label offering for LMS platforms
· Voice-based assessment and certification
· Enterprise dashboard for institutional customers

---

License

MIT License — see LICENSE for details.

---

Credits

Built by Oluwasanmi Titus Adebowale
Powered by DeltaOS Core

Submitted to the lablab.ai × AssemblyAI Voice Agent Hackathon (September 2026)

Technologies used: AssemblyAI Voice Agent API · Next.js 16 · React 18 · Tailwind CSS · Upstash Redis · mathjs · Wikipedia API · OpenAI GPT-4o

Contact: adebowalesanmi@gmail.com · LinkedIn

---

"Speak code. Build dreams."

```