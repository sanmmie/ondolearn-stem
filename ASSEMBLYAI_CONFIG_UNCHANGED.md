# AssemblyAI Reference Freeze

The files in `assemblyai/` are read-only reference snapshots copied from
`sanmmie/voice-tutor-app` before Firebase migration.

The Firebase port must preserve the AssemblyAI wire contract:

- Direct browser WebSocket to `wss://agents.assemblyai.com/v1/ws?token=<token>`
- Server-side 300-second token mint with
  `expires_in_seconds=300`
- `session.update`, `session.ready`, `transcript.user.delta`,
  `transcript.user`, `transcript.agent`, `reply.audio`, `reply.done`,
  `tool.call`, and `tool.result`
- PCM16 `audio/pcm` input/output where configured
- Universal-3 Pro STT configuration
- Existing JSON-Schema tool definitions and tool execution behavior
- Same-origin validation and existing rate limits

Do not edit the reference snapshots to make migration changes.
