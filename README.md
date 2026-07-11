# Tidefire

A server-authoritative naval PvP vertical slice. Captains create configurable private arenas, navigate deterministic Gerstner seas, aim and charge a cannon, damage enemy skiffs, sink, score, and respawn.

## Architecture

```text
Keyboard / Pointer
        │
        ▼
   InputManager
        │
        ├──────────────► Local Prediction
        │                       │
        ▼                       ▼
 NetworkClient             Three.js Renderer
        │                       ▲
        ▼                       │
 Colyseus Room ─────► Authoritative State
        │
        ▼
 Server Simulation
```

`packages/protocol` is DOM-, Node-, and Three.js-free. It owns schemas, naval definitions, deterministic ocean sampling, message contracts, validation, and pure boat/projectile simulation. The server alone advances boats, buoyancy, cannon charge, projectiles, collision, health, kills, sinking and respawn at 30 Hz. The client predicts only its boat controls and renders synchronized combat state.

Room IDs are visible codes generated with cryptographic randomness from an unambiguous alphabet and reserved through Colyseus Presence. Rooms hold only temporary in-memory state. Colyseus 0.17 keeps a dropped player's session for 25 seconds; the browser stores only its reconnection token, code, name, and expiry in `sessionStorage`. Intentional leave clears it.

## Requirements and setup

- Node.js 22+
- pnpm 10+

```bash
corepack enable
cp .env.example .env
pnpm install
pnpm dev
```

Open `http://localhost:5173`, enter a name, and create a room. Copy the invite link into a second tab, enter another name, and join. The development Playground is at `http://localhost:2567/playground`.

Commands: `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm format`.

## Environment

The client reads `VITE_GAME_SERVER_URL` and `VITE_ENABLE_DEBUG_PANEL`. The server reads `PORT`, `NODE_ENV`, and comma-separated `ALLOWED_ORIGINS`. For HTTPS deployment, set the public server URL to `https://...`; the SDK selects secure WebSockets behind the reverse proxy.

## LAN testing

Run `pnpm dev`, find the computer's LAN address (`hostname -I` on Linux), and open `http://YOUR_LAN_IP:5173` on the phone. Set `VITE_GAME_SERVER_URL=http://YOUR_LAN_IP:2567` and include `http://YOUR_LAN_IP:5173` in `ALLOWED_ORIGINS`, then restart development servers. Allow TCP ports 5173 and 2567 through the host firewall.

## Verification and production

Use two tabs to check create/join, simultaneous visibility, navigation, firing, damage, leave/rejoin, and refresh reconnection. Production assets and server output are produced by `pnpm build`. `docker compose up --build` serves the client at port 8080 and the server at 2567.

Controls: W/S throttle and reverse; A/D or arrows steer; the visible mouse cursor aims independently; hold/release primary click charges/fires; hold secondary click for precision zoom; 1 selects standard ammunition; 2 selects explosive ammunition; wheel adjusts camera distance.

This first deployment deliberately supports one Colyseus process, in-memory ephemeral rooms, and no persistence. Multiple processes or hosts require shared Presence/matchmaking such as Redis. Clients are untrusted: the server validates names, protocol version, payload shape, finite coordinates, sequences, queue bounds, world bounds, message rate, room capacity, and ping cooldown. Every session-owned listener, frame, timer, network callback, mesh, material, and canvas has an explicit teardown path.

## Current limitations and roadmap

There are no mobile controls, persistent progression, advanced ammunition, audio assets, public matchmaking, or horizontal scaling. The first deployment supports one process and ephemeral rooms. Recommended next milestone: pooled foam/smoke/audio polish and an explicit match timer/score limit.

Roadmap: (1) static obstacles and collision, (2) map loading, (3) interactable objects, (4) character animation, (5) real gameplay loop, (6) match lifecycle, (7) authentication, (8) persistent player data, (9) Redis-backed scaling, and (10) full 3D assets and environment.
