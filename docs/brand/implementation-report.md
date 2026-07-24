# A Pique implementation report

Completed 17 July 2026.

## 1. Audit findings

- Visible `Tidefire` copy existed in browser metadata, the manifest, lobby, mobile gate, README, tuning notes, provenance and translation strings. Internal storage/logging identifiers were separate and compatibility-sensitive.
- The interface mixed blue/cyan glass panels, broad rounding, duplicated raw colors and generic pirate cues. Typography depended on system fonts.
- The existing procedural sea, boats, metal, wood, pooled effects, audio, fallbacks and dynamic-quality system were sound foundations. The tropical palm is the clearest future replacement candidate.
- Permanent filters, large HDRIs, full-screen fog and high-resolution texture packs would add cost without improving gameplay readability.

## 2. Implementation plan completed

1. Centralize brand tokens and add an original SVG identity system.
2. Apply the name, slogan, type, palette, copy and restrained motion to metadata and UI.
3. Retune the procedural menu and world atmosphere without changing gameplay architecture.
4. Research licensed fonts and assets, create mockups, and publish the brandbook in Markdown, HTML and PDF.
5. Verify desktop/mobile flows, accessibility fallbacks, assets, configuration, tests and production output.

## 3. Brand direction

`A PIQUE` is treated as a condensed industrial port stencil: Chilean, urban, rough, cursed and dryly funny. Matte black panels, oxidized borders, warm-white copy and sparse Signal Red accents sit over a near-black maritime world. The final live treatment uses neutral charcoal harbor haze rather than a full-screen red wash; red remains localized to actions, warnings, flags, combat and reflections.

## 4. Files created

- Runtime: `brand-tokens.css`, `brandTokens.ts`, `a-pique-icon.svg`, three logo SVGs and three local WOFF2 font files.
- Licenses: local OFL texts for Oswald, Inter and IBM Plex Mono.
- Documentation: `brandbook.md`, `brandbook.html`, `brand-tokens.json`, `visual-direction.md`, `copywriting.md`, `asset-research.md`, `asset-shortlist.md`, this report and `A-Pique-Brandbook.pdf`.
- Mockups: Steam main/small capsules, library hero/logo, splash, loading, desktop icon, social post, Discord banner and trailer title card.

## 5. Files modified

- Presentation and metadata: `README.md`, `THIRD_PARTY_ASSETS.md`, `apps/client/index.html`, `manifest.webmanifest`, `docs/tuning.md`.
- UI and copy: `LobbyView.ts`, `LoadingOverlay.ts`, `MatchOverlay.ts`, `MobileExperienceController.ts`, `i18n.ts`, `main.css` and `MenuScene.ts`.
- World/performance and command-deck work retained from the same iteration: `App.ts`, `GameSession.ts`, `MobileControlsView.ts`, `WorldRenderer.ts`, `DebugPanel.ts`, `GameHud.ts`, `MobileGameHud.ts`.
- Configuration/tests: `config/default.yaml`, `config.test.ts`, `playwright.config.ts`, desktop and mobile browser smoke tests.
- Removed: the obsolete public `tidefire-icon.svg`.

## 6. User-facing Tidefire references changed

Browser title, description and social metadata; install manifest; favicon/app icon; desktop and mobile lobby copy; loading and match states; README presentation; tuning/provenance copy; and localized visible strings now use `A Pique`/`A PIQUE`. Compatibility keys such as `tidefire:language`, saved-profile keys and internal `BoatOps:` diagnostic prefixes intentionally remain unchanged.

## 7. Exact design-token implementation

The official palette is defined once in CSS, mirrored in typed TypeScript, and exported for documentation as JSON:

| Token         | Value     | Responsibility                                 |
| ------------- | --------- | ---------------------------------------------- |
| Abyss Black   | `#070709` | backgrounds, water and silhouettes             |
| Smoked Brown  | `#4B2D2E` | secondary surfaces, wood and muted states      |
| Rusted Copper | `#824334` | borders, rust and terrain                      |
| Signal Red    | `#F42C1D` | primary action, selection and urgent focus     |
| Blood Red     | `#AF1918` | damage and combat alerts                       |
| Deep Crimson  | `#701C1A` | damaged states and localized atmospheric depth |
| Warm White    | `#EEE6DF` | primary text and flash centers                 |
| Muted Text    | `#B7AAA5` | secondary copy                                 |

Semantic tokens cover background, elevated/muted surface, primary/hover/active, danger, warning, health, border, focus, disabled, text, muted text, overlay, fog, rust and ocean. Atmospheric world configuration uses neutral `#2A2525` water horizon and `#4D494A` harbor horizon so the palette does not become a red screen.

## 8. Logo concepts created

- Main horizontal wordmark with a sinking baseline, waterline cut and Signal Red depth.
- Compact stacked mark for narrow placements.
- One-color stencil for embossing, vinyl, monochrome printing and tiny UI.
- Matching application icon/favicon. Safe area, minimum sizes, light/dark use and misuse rules are in the brandbook.

These are original SVG concepts. A production vendor handoff should outline the font glyphs before external distribution.

## 9. Fonts researched

Oswald, Inter and IBM Plex Mono were checked in the official Google Fonts repository, including author, weights, OFL terms, runtime format and size. Decorative body faces and remote font delivery were rejected for legibility and reliability.

## 10. Fonts selected

- Oswald — display/signage, local Latin WOFF2, 21 KB, SIL OFL 1.1.
- Inter — readable UI/body, local Latin variable WOFF2, 48 KB, SIL OFL 1.1.
- IBM Plex Mono — codes/timers/instruments, local Latin WOFF2, 16 KB, SIL OFL 1.1.

Total local font payload is about 85 KB before transfer compression. `font-display: swap` prevents fonts from blocking first play.

## 11. Assets researched

Official-source research covers Chilean fishing-boat references; Kenney Watercraft, Pirate and Factory kits; Poly Haven rust, metal, wood, barrel, tool and coastal assets; Wikimedia Valparaíso references; Freesound harbor recordings; existing procedural ocean/combat effects; fonts; and marketing textures. Every row records source, author, license, attribution, format/size, modification, performance risk and status in `asset-research.md`.

## 12. Assets shortlisted

For a later approved integration: a small Kenney Factory Kit subset, Poly Haven Barrel 03, Poly Haven Rusty Metal 04, CC0 Harbor Ambience 1 and a public-domain Rugendas port work for marketing only.

## 13. Assets integrated

This pass integrates only the three locally served OFL fonts and original project-owned SVG identity. Existing verified CC0 Kenney models/audio and Poly Haven metal maps remain in use through the current catalog and fallbacks. No researched model, photograph, texture or recording was added speculatively.

## 14. Assets rejected and reasons

- Large HDRIs and source PBR packages: excessive runtime/source cost.
- Detailed crowbar/spade models: weak silhouette value per byte.
- Fine-grained wood: duplicates existing local wood.
- CC BY harbor speech recording: attribution and looping complications.
- Unverified smoke sprite searches: inconsistent ownership and redundant effects.
- Tropical palm: visually rejected for the target direction, but not removed until a tested fallback-safe replacement exists.

## 15. License and attribution status

All new runtime third-party files are SIL OFL 1.1 with local license copies. Existing selected art/audio remains CC0 and provenance-tracked. Brand SVGs and mockups are original repository work. There are no runtime hotlinks. Pending shortlist items are not downloaded and are not approved for shipping yet.

## 16. Interface screens updated

Main menu, Quick Sail, Join Room, Custom Match, room staging, workshop, loading, pause/game menu, desktop HUD, power-up tray, minimap frame, connection states, match countdown, respawn/result states and mobile landscape command deck share the same matte industrial hierarchy and localized copy.

## 17. Motion effects implemented

Short downward/sinking entrances, restrained selection transitions and existing tide/boat motion carry the identity. There are no permanent full-screen filters, blur layers or decorative asset blockers. The red fog overlay and fallback fog pass were removed after visual review. Existing reduced-motion rules collapse the new animation duration.

## 18. Accessibility impact

Warm-white text remains high contrast on Abyss Black; paragraphs do not use bright red; focus remains a clear Signal Red outline; controls retain semantic labels and native progress roles; mobile controls remain usable in supported landscape sizes; high-contrast and reduced-motion overrides remain intact.

## 19. Performance impact

- New identity assets are small SVG/WOFF2 files; no new 3D model, texture, shader pass or dependency was added.
- The first playable frame does not wait for decorative brand assets.
- Menu treatment uses simple gradients/procedural rendering and no filters.
- Original world-object shadows and quality presets are preserved; optimization skips idle aim/trajectory work and smooths quality decisions instead of lowering presentation.
- A direct live Chrome check during the iteration measured 60–63 FPS on the local gameplay view. Headless software-WebGL results are recorded separately because they are not representative of hardware rendering.
- Browser performance tests now run GPU-heavy scenarios serially to avoid shared software-WebGL contention; their existing FPS and p95 budgets were not weakened.

## 20. Commands executed

`pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm assets:verify`, `pnpm config:validate`, `pnpm test`, `pnpm test:browser`, `pnpm build`, targeted Playwright CLI desktop/gameplay checks, Chromium HTML-to-PDF printing, Poppler PDF rendering and `git diff --check`.

## 21. Test results

- Typecheck, lint, formatting, asset verification and config validation: passed.
- Vitest: 31 files, 118 tests passed.
- Playwright: 3 browser tests passed across desktop gameplay and mobile landscape/portrait gates. After the separate one-second startup/JIT warm-up, final desktop headless p95 was 116.7 ms against a 300 ms software-rendering budget; mobile gameplay measured about 27 FPS.
- Production build: passed; no new large runtime bundle warning beyond the pre-existing Three.js chunk notice.
- Brandbook PDF: 12 pages, generated locally and visually inspected after rendering.

Two stale config assertions (`cloudCoverage` and `sunDiskDegrees`) were aligned to the already-valid current YAML values. GPU-heavy browser cases were serialized after a parallel headless run demonstrated device contention, and steady-state sampling now begins one second after the separately measured first frame; quality thresholds were unchanged.

## 22. Remaining limitations

- Logo SVGs are polished concepts, not custom-drawn final letterforms.
- The existing palm remains an optional, known off-direction asset until a replacement passes catalog, fallback and disposal checks.
- Shortlisted harbor models, materials and ambience require explicit approval and optimization before integration.
- Headless Chrome in this environment uses software WebGL, so hardware FPS should remain the release performance reference.

## 23. Recommended next steps

1. Commission or draw final outlined `A PIQUE` letterforms from the approved SVG direction.
2. Validate a maximum-six-prop Kenney Factory Kit dock set on low/mobile quality.
3. Replace the palm with desaturated coastal scrub or industrial harbor silhouettes while retaining procedural fallback.
4. Optimize and A/B test one rust material and the CC0 harbor loop independently.
5. Capture final Steam screenshots on target desktop and mobile hardware after art approval.
