# OndoLearn STEM Voice Tutor

OndoLearn is a voice-first AI tutor for Ondo State secondary schools. It supports Mathematics, Science, Technology and Engineering learning, including WAEC/JAMB-focused practice.

## Development

```powershell
npm ci
Copy-Item .env.example.txt .env.local
npm run dev
```

Configure server-side environment variables in `.env.local`. Never expose `ASSEMBLYAI_API_KEY` through a `NEXT_PUBLIC_` variable.

## Verification

```powershell
npx tsc --noEmit
npm run build
npm run lint
```

## Attribution

Powered by First Vitoson Technologies Int'l Ltd. for the Ondo State Ministry of Education, Science and Technology.
