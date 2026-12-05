# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

QuizMaster is a real-time multiplayer quiz game (Kahoot/Buzz!-style). Four cooperating pieces:

- **`backend/`** — NestJS + Socket.IO + Prisma. REST for admin/catalog, WebSocket for the live game. Owns the authoritative game engine.
- **`apps/player/`** — React Native (Expo, TS). Phone app: join, pick a power, answer via 6 big buttons.
- **`apps/master/`** — React Native (Expo, TS). Host control panel: create game, include/exclude categories, launch, grant powers, drive the flow.
- **`apps/board/`** — Vanilla HTML/CSS/JS. The TV/projector screen; read-only mirror synced over WebSocket.
- **`packages/shared/events.ts`** — the canonical Socket.IO event contract. Not imported by any package (Dart was dropped, RN apps keep local mirrors) — treat it as the source-of-truth spec and keep the mirrors in sync.

## Commands

### Backend (run from `backend/`)
```bash
docker compose up -d db          # start Postgres (from repo root) — must be running first
npm install
npx prisma migrate dev --name x  # create/apply migration
npm run seed                     # load 6 categories / 24 questions / 4 powers (idempotent)
npm run start:dev                # watch mode, http://localhost:3000
npm run build && npm run start:prod
node scripts/smoke-ws.js         # end-to-end WS test (backend must be running)
```
There is **no unit test runner configured**. `scripts/smoke-ws.js` is the de-facto integration test — it drives a full create→join→power→question→answer→reveal cycle and asserts scoring/power effects. Run it after any change to the game engine.

### Apps (run from `apps/player/` or `apps/master/`)
```bash
npm run web          # browser preview (fastest dev loop)
npm run start        # QR code for Expo Go on a real phone
npx tsc --noEmit     # typecheck (no test runner)
npx expo export --platform web   # bundle check — catches import/runtime errors tsc misses
```

### Corporate-network gotcha (important)
This machine sits behind SSL interception (`unable to get local issuer certificate`). Prisma engine downloads and some Expo/npm operations fail with cert errors. Prefix those commands with `NODE_TLS_REJECT_UNAUTHORIZED=0`:
```bash
NODE_TLS_REJECT_UNAUTHORIZED=0 npx prisma generate
NODE_TLS_REJECT_UNAUTHORIZED=0 npx prisma migrate dev --name x
NODE_TLS_REJECT_UNAUTHORIZED=0 npx expo install <pkg>
```

## Architecture — the parts that span files

### Server-authoritative game engine
`backend/src/game/game-state.service.ts` is the heart. It holds all live game state **in-memory** in a `Map<pin, Runtime>` — the database (`Prisma`) is used only for the catalog and for persisting history (players, answers, final scores) at reveal time. The in-memory `Runtime` is the live truth; DB writes are side-effects, not reads during play. Timers (`setInterval`) and per-player deadlines live only in memory.

Scoring and power resolution are **always computed server-side** — clients never compute points. Pure scoring logic is isolated in `backend/src/game/scoring.ts` (the only trivially unit-testable unit): Kahoot-style decay (fast ≈ full, slow ≈ half) and exact-set matching for MULTIPLE questions.

### WebSocket contract and the ack/no-ack split
`game.gateway.ts` is a thin adapter: it maps socket events to `GameStateService` methods and emits results. The contract lives in `packages/shared/events.ts`.

A subtle but critical convention: **only `master:create` and `player:join` return an ack** (NestJS sends the handler's return value as the Socket.IO ack callback). All other `master:*` / `player:*` events return `void` → **no ack is sent**, so a client that does `socket.emit(ev, payload, cb)` on them will hang forever waiting. Emit those fire-and-forget. (This exact bug bit the smoke test.)

### Rooms and information hiding
Two rooms per game:
- `game:<pin>` — everyone (master, board, all players)
- `game:<pin>:master` — master + board only

The server **never sends `isCorrect` to players**. `game:question` is emitted twice: the full view to `:master`, and a **per-player personalized view** to each player socket individually (because powers like `HIDE_TWO` remove answers and `REDUCE_TIME` shortens the timer for one target only). When touching question emission, preserve this per-player fan-out.

### Powers lifecycle
Powers are chosen by a player **before** a question (`player:choosePower`, stored in `runtime.pendingPowers` for `currentIndex + 1`, consumed from an in-memory inventory). Each player starts with one of each power by default; the master can grant more via `master:grantPower`. Application is split by timing:
- **At question emit** (`nextQuestion`): `HIDE_TWO` (removes 2 wrong answers from the target's view) and `REDUCE_TIME` (sets the target's effective deadline to 5s; enforced on submit, not just UI).
- **At reveal** (`reveal`): `DOUBLE_POINTS` (×2 the owner's gain) then `STEAL_HALF` (owner takes half the target's *total* score).

### Client state machines
Both apps centralize all socket wiring + state in a single hook — `apps/player/src/useGame.ts` and `apps/master/src/useMaster.ts` — and `App.tsx` is a pure switch over `state.status`. Add new game phases/events in the hook, not in components. The master hook keeps the PIN in a `useRef` (not state) so action emitters always see the current PIN and avoid StrictMode double-emit.

### Game flow (status machine)
`LOBBY → INTRO → QUESTION → REVEAL → SCOREBOARD → (loop) → PODIUM`. The master drives every transition explicitly (`master:nextQuestion`, `master:reveal`, `master:showScoreboard`, `master:showPodium`). The server auto-advances to `PODIUM` when questions run out.

## Conventions

- UI language is **French** (labels, questions, comments). Keep it.
- Shared palette is duplicated per front: `apps/*/src/theme.ts` and `apps/board/style.css` (6 answer colors + symbols `▲◆●■★⬟`). Keep them aligned.
- The board loads the Socket.IO client from the backend itself (`<script src="http://localhost:3000/socket.io/socket.io.js">`) — no bundler for `apps/board`.
- `backend/tsconfig.json` `include` is `src/**/*` only. Do **not** add `prisma/**/*` back — it shifts the rootDir and emits `dist/src/main.js` instead of `dist/main.js`, breaking `start:prod`. The seed runs via `ts-node`, which doesn't need it in `include`.
