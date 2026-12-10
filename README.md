# MentorOS App

English | [简体中文](./README_CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.13-green.svg)](https://nodejs.org/)

Talk with up to 12 intellectual mentors: one mentor for single chat, two to four for a manual call-out debate where you confirm a topic and click a person to speak.

Related: the research monorepo prototype (pnpm + Next.js packages, mock-first council pipeline) lives in [`MentorOS`](https://github.com/Simon-byte-png/MentorOS). This repo is the current interactive demo app.

## Quickstart

Node.js `>=22.13.0`. Configure Anthropic-compatible credentials first:

```bash
npm install
cp .env.example .env
# edit ANTHROPIC_BASE_URL / ANTHROPIC_AUTH_TOKEN / ANTHROPIC_MODEL / SESSION_SECRET
set -a; source .env; set +a
npm start
```

Open `http://localhost:3000`.

## Core features

- Express 4 API with local username/password auth (token TTL default 7 days)
- Frontend: plain HTML/CSS/Vanilla JS under `public/` (no bundler required for `npm start`)
- LLM via Anthropic Messages API (default model `claude-haiku-4-5-20251001`); SSE streaming
- Single chat vs manual debate (hard cap 4 mentors); identity rewrite if a mentor misnames itself
- Demo storage: `data/users.json` and `data/diag.json` (runtime; not for long-term production)
- Smoke checks with a built-in fake LLM (`npm run smoke`) — does not spend real API quota

## Layout

```text
server.js          # Express API, auth, LLM, SSE
agents.js          # 12 mentor cards + prompt builders
public/            # pages, styles, avatars
scripts/smoke.mjs  # pre-deploy smoke check
package.json
.env.example
```

## Required environment

| Variable | Notes |
| --- | --- |
| `ANTHROPIC_BASE_URL` | Anthropic or compatible gateway (no trailing slash) |
| `ANTHROPIC_AUTH_TOKEN` | Bearer token |
| `ANTHROPIC_MODEL` | Default `claude-haiku-4-5-20251001` |
| `ANTHROPIC_THINKING` | Optional; set `disabled` if the gateway emits thinking blocks by default |
| `SESSION_SECRET` | Random string ≥ 32 chars for signing login tokens |
| `MENTOROS_REQUIRE_PROD_CONFIG` | Prefer `true` in production so missing config fails fast |

Optional local fallback: `llm.config.json` (gitignored) with `baseURL` / `authToken` / `model`.

## Checks

```bash
node --check server.js
npm audit --omit=dev
npm run smoke
curl http://localhost:3000/health
```

`/health` should report `ok`, `llmConfigured`, `authConfigured`, and `dataDirWritable` all true before shipping.

## Boundaries

- Stage-one demo, not a formal user system. Plan to move off `data/users.json` to PostgreSQL later.
- Rate limits and length caps are enforced server-side (see `.env.example`).
- Deploy example in the Chinese README uses `zaodeploy`; keep production secrets in the platform env, not in git.

## License

MIT. See [LICENSE](./LICENSE).
