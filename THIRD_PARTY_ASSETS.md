# Third-party asset provenance

All third-party assets used by the client are from Kenney packs published on the official Kenney asset pages and marked Creative Commons CC0 there. The relevant pack license files are copied to `assets/sources/licenses/` by `pnpm assets:fetch`.

Selected runtime assets are copied into `assets/processed/` by `pnpm assets:prepare`; raw archives and full extracted packs stay outside the client build. No runtime request points at an external host.

## Verified sources

| Pack             | Official source                                                                      | License     | Runtime use                                                          |
| ---------------- | ------------------------------------------------------------------------------------ | ----------- | -------------------------------------------------------------------- |
| Watercraft Kit   | [kenney.nl/assets/watercraft-kit](https://kenney.nl/assets/watercraft-kit)           | CC0         | retained source asset; procedural wooden boat is the runtime default |
| Pirate Kit       | [kenney.nl/assets/pirate-kit](https://kenney.nl/assets/pirate-kit)                   | CC0         | island decoration props                                              |
| UI Audio         | [kenney.nl/assets/ui-audio](https://kenney.nl/assets/ui-audio)                       | CC0         | UI feedback                                                          |
| Interface Sounds | [kenney.nl/assets/interface-sounds](https://kenney.nl/assets/interface-sounds)       | CC0         | connection feedback                                                  |
| Impact Sounds    | [kenney.nl/assets/impact-sounds](https://kenney.nl/assets/impact-sounds)             | CC0         | impact feedback                                                      |
| Metal Plate 02   | [polyhaven.com/a/metal_plate_02](https://polyhaven.com/a/metal_plate_02)             | CC0         | local cannon and metal fitting PBR maps                              |
| Oswald           | [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl/oswald)      | SIL OFL 1.1 | local display font, Latin WOFF2                                      |
| Inter            | [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl/inter)       | SIL OFL 1.1 | local UI font, Latin WOFF2                                           |
| IBM Plex Mono    | [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl/ibmplexmono) | SIL OFL 1.1 | local instrument font, Latin WOFF2                                   |

UI panels and input glyphs remain CSS-native in this pass so the responsive interface does not depend on a large sprite sheet. The UI Pack and Input Prompts archives are inventoried for future selection but are not copied into the production bundle.

The menu sea, ship silhouette, moon, industrial port silhouettes, neutral harbor haze, maritime-chart minimap, compass ornamentation, damage mist, figurehead, lanterns, and HUD instruments are original procedural canvas, Three.js primitive, or CSS work created in this repository. They introduce no additional third-party asset or attribution requirement.

The official Kenney Watercraft Kit and Pirate Kit pages were reviewed for the
boat and maritime props; both publish their assets under CC0. Poly Haven's
Metal Plate 02 maps are also bundled locally under CC0; the client does not
hotlink texture data at runtime. Boat wood grain, deck wear, and sail cloth use
the verified local PBR maps with procedural fallbacks when optional assets are
unavailable.

## A Pique audio layering

The upgraded audio mixer does not introduce new sound binaries. It layers and
pitch/volume-varies the already inventoried CC0 files from Kenney's UI Audio,
Interface Sounds, and Impact Sounds packs. Cannon, rock, wood, water, sand,
explosive, sail, rope, wind, wave, rowing, confirmation, and upload-feedback
sound IDs are runtime combinations or variations of those local files. The
processed files and SHA-256 records remain unchanged in `assets-manifest.json`.

Player-uploaded sail images are user-provided ephemeral content, not bundled
third-party project assets. The client accepts only PNG, JPEG, and WebP, decodes
and re-encodes pixels to strip metadata, then sends the sanitized result to the
same-origin temporary sail-asset endpoint. A Pique does not claim a license for
player-uploaded content.

## A Pique identity assets

The A Pique wordmark concepts, compact mark, monochrome stencil, app icon, CSS compositions, and marketing mockups are original work created for this repository. The bundled Google Fonts files are served locally; the corresponding OFL texts are stored as `oswald-ofl.txt`, `inter-ofl.txt`, and `ibm-plex-mono-ofl.txt` under `assets/sources/licenses/`. No runtime font or brand asset is hotlinked.
