# Script-Locked Sales Coach

## Live demo

https://upwork-demo-126-senior-prompt-engin.vercel.app


A focused proof of the **prompt + state architecture** for a real-time cold-call
coach. It solves the two hardest problems from the spec:

1. **Script-section state tracking between turns** — the call walks an explicit
   state machine (Intro → Hook → Qualify → Objection → Close). The current
   section is tracked across every turn, so the coach never drifts off script.
2. **Looping / pitch reinvention** — surfaced cues are deduped. If the same
   locked line would fire twice, the loop guard suppresses it and the UI flags
   it, so the rep never repeats themselves.

## What it demonstrates

- A simulated cold-call console where you step a transcript turn-by-turn.
- A deterministic **script state machine**: each section has a *verbatim locked
  line* the coach is allowed to surface — never an improvised pitch.
- **Two-tier coaching design**: a classifier routes each turn to a section /
  objection, then the coach returns the locked line for the active section plus
  a one-line nudge. Live AI (BYOK) refines the classification and writes the
  nudge; the transition and the locked line stay deterministic so the model can
  never rewrite the script.
- **Objection handling**: an objection turn flips `objectionActive`, routes to
  the Objection section, then returns to the prior section once handled.
- A **visible state panel**: current section, detected intent, objection flag,
  and a turn-by-turn history of which script line fired.
- An editable **/script** page — change a locked line and the coach uses it on
  the very next turn.

## Bring Your Own Key (BYOK)

Everything works with **zero configuration** in deterministic mock mode. To
enable live AI, open **Settings** and paste your own Anthropic, OpenAI, or
Google key. Calls go **browser → provider directly** via the Vercel AI SDK; the
key is stored only in your browser's localStorage and never touches this server.

## Tech stack

- Next.js (App Router) + TypeScript + Server route
- Tailwind CSS
- Vercel AI SDK (`ai`, `@ai-sdk/anthropic`, `@ai-sdk/openai`, `@ai-sdk/google`)
- Playwright behavioral tests (one per acceptance criterion)

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

### Tests

```bash
pnpm exec playwright install --with-deps chromium   # once
pnpm test
```

### Build

```bash
pnpm build
```

## Routes

- `/` — call console: transcript input, coach cue, state + history sidebar.
- `/script` — editable locked-line script definitions.
- `/settings` — BYOK provider / key / model.
- `POST /api/coach` — server action: takes a turn + current state, returns the
  next cue + new state (deterministic engine).
