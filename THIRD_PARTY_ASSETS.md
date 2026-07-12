# Third-party asset provenance

All third-party assets used by the client are from Kenney packs published on the official Kenney asset pages and marked Creative Commons CC0 there. The relevant pack license files are copied to `assets/sources/licenses/` by `pnpm assets:fetch`.

Selected runtime assets are copied into `assets/processed/` by `pnpm assets:prepare`; raw archives and full extracted packs stay outside the client build. No runtime request points at an external host.

## Verified sources

| Pack             | Official source                                                                | License | Runtime use                                                          |
| ---------------- | ------------------------------------------------------------------------------ | ------- | -------------------------------------------------------------------- |
| Watercraft Kit   | [kenney.nl/assets/watercraft-kit](https://kenney.nl/assets/watercraft-kit)     | CC0     | retained source asset; procedural wooden boat is the runtime default |
| Pirate Kit       | [kenney.nl/assets/pirate-kit](https://kenney.nl/assets/pirate-kit)             | CC0     | island decoration props                                              |
| UI Audio         | [kenney.nl/assets/ui-audio](https://kenney.nl/assets/ui-audio)                 | CC0     | UI feedback                                                          |
| Interface Sounds | [kenney.nl/assets/interface-sounds](https://kenney.nl/assets/interface-sounds) | CC0     | connection feedback                                                  |
| Impact Sounds    | [kenney.nl/assets/impact-sounds](https://kenney.nl/assets/impact-sounds)       | CC0     | impact feedback                                                      |

UI panels and input glyphs remain CSS-native in this pass so the responsive interface does not depend on a large sprite sheet. The UI Pack and Input Prompts archives are inventoried for future selection but are not copied into the production bundle.

The menu sea, ship silhouette, moon, fortress, fog, maritime-chart minimap, compass ornamentation, damage mist, figurehead, lanterns, and HUD instruments are original procedural canvas, Three.js primitive, or CSS work created in this repository. They introduce no additional third-party asset or attribution requirement.

The official Kenney Watercraft Kit and Pirate Kit pages were reviewed for the
boat and maritime props; both publish their assets under CC0. No unverified
texture mirror or runtime hotlink was added. Boat wood grain, deck wear, and
sail cloth use local procedural textures so the game has a safe visual fallback
when optional assets are unavailable.

## Tidefire 2.0 audio layering

The upgraded audio mixer does not introduce new sound binaries. It layers and
pitch/volume-varies the already inventoried CC0 files from Kenney's UI Audio,
Interface Sounds, and Impact Sounds packs. Cannon, rock, wood, water, sand,
explosive, sail, rope, wind, wave, rowing, confirmation, and upload-feedback
sound IDs are runtime combinations or variations of those local files. The
processed files and SHA-256 records remain unchanged in `assets-manifest.json`.

Player-uploaded sail images are user-provided ephemeral content, not bundled
third-party project assets. The client accepts only PNG, JPEG, and WebP, decodes
and re-encodes pixels to strip metadata, then sends the sanitized result to the
same-origin temporary sail-asset endpoint. Tidefire does not claim a license for
player-uploaded content.
