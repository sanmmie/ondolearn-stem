# AssemblyAI Source Audit

Source: `sanmmie/voice-tutor-app`

## Direct runtime touchpoints

- `hooks/useVoiceAgent.ts` — AssemblyAI WebSocket lifecycle, PCM microphone
  input, `session.update`, `session.ready`, transcript/reply events,
  `tool.call`, `tool.result`, and direct reply audio playback.
- `lib/tools.ts` — JSON-Schema tool definitions sent in `session.update`.
- `lib/agent-config.ts` — agent prompt, greeting, voice, and session behavior
  configuration consumed by the WebSocket client.
- `lib/types.ts` — AssemblyAI/tool-call and session UI types.
- `app/api/token/route.ts` — server-side token mint, 300-second TTL request,
  same-origin validation, guest/auth handling, and IP token rate limit.
- `app/api/tool/route.ts` — tool endpoint, same-origin/auth checks, tool-call
  rate limit, argument validation, and tool execution.

## Supporting runtime touchpoints

- `lib/security.ts` — same-origin and rate-limit/session security helpers.
- `lib/chats.ts` — Redis-backed server session/chat persistence used with the
  voice and tool flows.
- `utils/audio.ts` — PCM16 conversion/resampling for AssemblyAI `input.audio`.
- `components/VoiceTutor.tsx` — mounts the voice-agent hook and presents the
  transcript/tool/PDF experience.
- `hooks/useVoiceAgent.ts` (also) — imports tool definitions and uses
  `/api/token` and `/api/tool`, so the route and hook form one integration.

## Protocol/documentation touchpoints

- `README.md`
- `TECHNICAL_DOCUMENTATION.md`
- `DESIGN_SYSTEM.md`
- `app/privacy/page.tsx`

These files describe or disclose the AssemblyAI integration but do not contain
the Firebase runtime contract.
