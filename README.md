# A Pique

### Que no te lleve la corriente maldita oe.

<p align="center">
  <img src="docs/visual-audit/gameplay-two-player-final.png" alt="Two captains meeting in the cursed A Pique arena" width="100%" />
</p>

A Pique is a server-authoritative Chilean multiplayer naval arena built with TypeScript, Three.js, Colyseus, and a deterministic simulation core. Captains create private rooms, patch their skiff, read the wind, fight across cursed procedural seas, sink, score, and respawn.

The repository is intentionally production-shaped: the server owns the truth, the client predicts only its local boat, and every browser, network, render, audio, and UI resource has an explicit lifecycle.

## The experience

| Private arenas                                                                  | Captain's workshop                                                                                 |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| <img src="docs/visual-audit/lobby-1440.png" alt="A Pique lobby" width="100%" /> | <img src="docs/visual-audit/customization/default.png" alt="A Pique boat workshop" width="100%" /> |
| Create a room with sea, wind, map, and island settings.                         | Tune the boat, weapon, ammunition, colors, sail, emblem, and finish.                               |

| Ready room                                                                                | Mobile command deck                                                                                              |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| <img src="docs/visual-audit/rooms/staging.png" alt="A Pique room staging" width="100%" /> | <img src="docs/visual-audit/mobile/gameplay-844x390.png" alt="A Pique mobile landscape gameplay" width="100%" /> |
| Inspect the loadout and crew before entering the arena.                                   | Landscape-first touch controls keep the center lane clear for combat.                                            |

<details>
<summary>Portrait devices are handled, too</summary>

<p align="center">
  <img src="docs/visual-audit/mobile/portrait-390x844.png" alt="A Pique portrait rotation prompt" width="360" />
</p>

</details>

## What makes it interesting

- **Authority without losing responsiveness.** The server advances movement, sailing, buoyancy, wind, projectiles, collision, damage, score, sinking, and respawn at 30 Hz. The client predicts only the local boat between authoritative updates.
- **A readable tactical layer.** The minimap renders synchronized captains, projectiles, islands, targets, wind, arena boundaries, aim direction, and the configured cannon arc. It supports heading-up, north-up, player-centered, full-arena, zoom, and expanded modes.
- **A complete presentation pass.** The lobby, staged room, workshop, combat HUD, audio feedback, reduced-motion mode, high-contrast settings, and mobile command deck are all part of the same application flow.
- **Deterministic foundations.** `packages/protocol` owns schemas, validation, naval definitions, ocean sampling, message contracts, and pure simulation code without DOM, Node, or Three.js dependencies.
- **Failure-aware startup.** Gameplay initialization is transactional, required assets have procedural fallbacks, optional decoration can fail without blocking entry, and connection loss is a visible state rather than a silent black screen.

## Architecture

```text
Browser input
  └─ BoatInputManager
       ├─ Local prediction ───────────────┐
       └─ Validated Colyseus messages      │
                                           ▼
                                    Authoritative room
                                           │
                                           ▼
                                    Server simulation
                                           │
                                           ▼
                                    Synchronized state
                                           │
                                           ▼
                              Three.js renderer + HUD + minimap
```

| Package             | Responsibility                                                                   |
| ------------------- | -------------------------------------------------------------------------------- |
| `apps/client`       | Lobby, staging, workshop, input, prediction, renderer, HUD, minimap, mobile UI   |
| `apps/server`       | Colyseus rooms, room lifecycle, input queues, naval simulation, reconnection     |
| `packages/protocol` | Shared schemas, validation, definitions, deterministic ocean and boat simulation |
| `packages/config`   | Typed YAML configuration and browser-safe public projection                      |

The full extension rules live in [`docs/architecture.md`](docs/architecture.md).

## Run it locally

Requirements: Node.js 22+ and pnpm 10+.

```bash
corepack enable
cp .env.example .env
pnpm install
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173), enter a captain name, and create an arena. Open the invite link in a second tab to join the same room. The Colyseus development playground is available at [http://localhost:2567/playground](http://localhost:2567/playground).

For phone testing on a LAN, point `VITE_GAME_SERVER_URL` at the host's LAN address and allow ports `5173` and `2567` through the firewall.

## Controls

| Desktop                          | Mobile landscape                                            |
| -------------------------------- | ----------------------------------------------------------- |
| `W` / `S` — throttle and reverse | Left stick — sail and steer                                 |
| `A` / `D` or arrows — steer      | Right control — aim, hold to charge, release to fire        |
| `Q` / `E` — lower or raise sails | `Sail −` / `Sail +` — change sail state                     |
| Primary click — charge and fire  | `Std` / `Blast` — choose ammunition                         |
| Secondary click — precision zoom | `Precision`, `Zoom`, and `Recover` actions                  |
| Wheel — camera distance          | In-game menu — scale, opacity, sensitivity, haptics, layout |

A Pique requests fullscreen landscape mode after arena entry when the browser allows it. Portrait play is blocked with a clear rotation prompt instead of presenting unusable controls.

## Verification

```bash
pnpm test                 # unit and simulation tests
pnpm test:browser         # desktop + mobile Playwright smoke flows
pnpm typecheck
pnpm lint
pnpm format:check
pnpm assets:verify
pnpm config:validate
pnpm build
```

The browser suite covers room creation, staging, first-frame readiness, resize, leave/re-entry, mobile viewport emulation, portrait blocking, touch-control selectors, menu settings, minimap expansion, and screenshot capture. Generated visual evidence is kept under `output/playwright/`; the curated gallery above is tracked under [`docs/visual-audit`](docs/visual-audit/).

## Production shape

```bash
pnpm prod:update
```

The update command validates the Compose file, rebuilds the server and client
images, recreates changed services, removes stale services, and waits for both
health checks. Add `pnpm prod:update -- --check` to run config validation,
lint, and tests before the rebuild. The client is served at
[http://localhost:8080](http://localhost:8080). Nginx proxies `/api` and
`/colyseus` to the private server network so the browser uses one origin.

The current deployment intentionally uses one Colyseus process and ephemeral in-memory rooms. Scaling to multiple processes or hosts requires shared Presence/matchmaking such as Redis. Authentication, persistent progression, and public matchmaking remain outside this vertical slice.

## Repository guide

- [`docs/architecture.md`](docs/architecture.md) — lifecycle, boundaries, and extension points
- [`docs/debugging.md`](docs/debugging.md) — gameplay startup and black-screen troubleshooting
- [`docs/configuration.md`](docs/configuration.md) — configuration reference
- [`docs/tuning.md`](docs/tuning.md) — brief value and asset tuning reference
- [`docs/config-migration.md`](docs/config-migration.md) — configuration migration notes
- [`docs/brand/brandbook.md`](docs/brand/brandbook.md) — A Pique identity, voice, logo, typography, color, motion, and usage
- [`THIRD_PARTY_ASSETS.md`](THIRD_PARTY_ASSETS.md) — CC0 asset provenance and runtime policy
- [`docs/visual-audit`](docs/visual-audit) — curated UI and rendering evidence

## License and assets

Project presentation code is local to this repository. Runtime third-party assets come from Kenney packs published under CC0; provenance and local license records are documented in [`THIRD_PARTY_ASSETS.md`](THIRD_PARTY_ASSETS.md). No runtime asset is hotlinked from an external host.
