# A Pique brandbook

Version 1.0 - implementation brandbook

## 1. Brand foundation

`A Pique` is a fast multiplayer naval arena born from Chilean working ports rather than postcard piracy. Its world is black water, wet steel, improvised repairs, red emergency light and the feeling that every captain made the wrong decision five minutes ago.

**One-sentence pitch:** Rusty boats fight across a cursed Chilean sea where the wind, the cannon and one bad turn decide who goes A Pique.

## 2. Name and slogan

- Official name: **A Pique**
- Display name: **A PIQUE**
- Official slogan: **Que no te lleve la corriente maldita oe.**

Never add commas to the slogan. Never translate it in official brand lockups.

## 3. Store descriptions

**Short:** A chaotic Chilean naval arena of cursed currents, rusty boats and badly timed cannon fire. Read the wind, sink your friends and try not to go A Pique first.

**Long:** A Pique is a server-authoritative multiplayer naval arena set in a Chilean port swallowed by a red storm. Raise sail, fight the current, charge the cannon and cut through black water while every captain tries to send the others to the bottom. Build a private room, tune your battered boat and survive procedural seas where wind, waves and momentum matter. It is quick, rough and readable: an arcade fight with enough sailing physics to make every bad decision feel personal.

## 4. Target audience

- Players who want short competitive sessions with physical, readable movement.
- Chilean and Latin American players who recognize the humor without needing every line explained.
- Fans of local multiplayer energy, arcade naval combat and expressive customization.
- Ages 13+; the tone may be rough, never hateful or sexually explicit.

## 5. Personality

Chilean, urban, port-oriented, cursed, rough, irreverent, chaotic but readable. Humor is dry and fatalistic, not childish. The brand is local through texture, rhythm and language, not tourism imagery.

## 6. Tone of voice

Write short sentences. State the danger first. Use Chilean slang as impact, not filler. Prefer “Te fuiste a pique” over a paragraph explaining defeat. Do not put `oe`, `weón` or similar terms in every message. Approved examples live in [copywriting.md](copywriting.md).

## 7. Logo direction

The concept combines a mast-shaped `A`, a hard waterline and a descending hook/trail in the `Q`. It must work as a one-color port stencil before texture or lighting is added.

- Horizontal: `a-pique-logo.svg`
- Compact: `a-pique-logo-compact.svg`
- Monochrome: `a-pique-logo-mono.svg`
- App icon: `a-pique-icon.svg`
- Safe area: one `A` crossbar height on every side.
- Minimum horizontal size: 160 px digital, 35 mm print.
- Minimum compact size: 32 px digital.
- Dark version: Warm White mark, Signal Red waterline, Abyss background.
- Light version: Abyss mark on Warm White; omit red when one-color production requires it.

The SVGs are original concept drafts. Convert display text to outlines before sending final production files to external vendors.

## 8. Typography

| Role      | Family        | Source and license                   | Weights          | Local runtime      |
| --------- | ------------- | ------------------------------------ | ---------------- | ------------------ |
| Display   | Oswald        | Google Fonts repository, SIL OFL 1.1 | variable 400-700 | Latin WOFF2, 21 KB |
| UI        | Inter         | Google Fonts repository, SIL OFL 1.1 | variable 400-800 | Latin WOFF2, 48 KB |
| Technical | IBM Plex Mono | Google Fonts repository, SIL OFL 1.1 | 600              | Latin WOFF2, 16 KB |

Use Oswald for names, results and large warnings. Use Inter for controls and paragraphs. Use IBM Plex Mono for room codes, instruments, timers and port-stencil microcopy. Never use the display face for body copy.

## 9. Color system

| Token         | Value     | Responsibility                                      |
| ------------- | --------- | --------------------------------------------------- |
| Abyss Black   | `#070709` | backgrounds, ocean, silhouettes                     |
| Smoked Brown  | `#4B2D2E` | muted surfaces, wet wood, disabled states           |
| Rusted Copper | `#824334` | oxidation, borders, terrain accents                 |
| Signal Red    | `#F42C1D` | primary action, focus, cannon flash, urgent warning |
| Blood Red     | `#AF1918` | damage, combat alert, selected secondary state      |
| Deep Crimson  | `#701C1A` | localized backlight, damaged gradients              |
| Warm White    | `#EEE6DF` | primary text and flash center                       |
| Muted Text    | `#B7AAA5` | secondary copy                                      |

Signal Red is scarce. Long text is never red. Gameplay targets and player silhouettes retain enough separation to override brand atmosphere when needed.

## 10. UI visual language

Use strong rectangles, tiny cuts, thin rust borders, matte black surfaces and generous empty space. Panels exist only to group an action. Primary controls are Signal Red; secondary controls are nearly black; destructive controls use Blood Red/Deep Crimson. Avoid rounded mobile-game capsules, nested cards, glow and glass blur.

## 11. Motion language

Transitions settle downward as if pulled by water. Selected controls may pulse once. Loading is a descending waterline. Cannon fire may illuminate a nearby edge for one frame. Damage may smear horizontally for under 180 ms. Reduced-motion mode removes translation, looping smoke and camera shake while preserving state changes.

## 12. 3D-world application

- Ocean: Abyss Black with restrained Smoked Brown shallows and localized red horizon reflection.
- Sky: black zenith, neutral charcoal harbor haze, sparse Deep Crimson light and a Warm White source.
- Boats: dark wet wood, oxidized fittings, dirty cream/black/rust sails.
- Islands: dark rock, dirty sand, desaturated vegetation and strong silhouettes.
- Combat: Warm White flash core, Signal Red urgency, Rusted Copper debris.

Do not tint every object red. The red belongs to atmosphere, fire, selection and damage.

## 13. Marketing applications

Capsules use one large silhouette, one hard horizon and one readable wordmark. Steam small capsule prioritizes `A PIQUE`; the slogan is reserved for hero, splash, social and trailer cards. Never compose marketing from unlicensed web reference images.

## 14. Accessibility

- Warm White on Abyss Black is the default text pairing.
- Body copy targets WCAG AA contrast.
- Signal Red never carries meaning alone; pair it with copy, shape or icon.
- Focus remains visible at 2 px minimum.
- Minimum interactive target remains 44 CSS px on touch layouts.
- High-contrast mode removes atmospheric translucency.
- Reduced motion disables nonessential movement.

## 15. Asset rules

Runtime assets must be local, catalogued, optimized and license-tracked. Prefer CC0, public domain or SIL OFL. CC BY may be used only with durable attribution. Share-alike material is reference-only unless the distribution consequence is accepted deliberately. Optional decoration must retain procedural fallback and may not block first play.

## 16. Incorrect usage

Do not add commas to the slogan; recolor every surface red; use skull-and-crossbones as the main mark; imitate Japanese architecture from mood references; stretch or rotate the wordmark; place the detailed logo below minimum size; use decorative type for paragraphs; add permanent bloom, blur or full-screen animation; turn Chilean language into a wall of slang.

## 17. Ownership and licensing

The A Pique SVG concepts, CSS mockups and procedural compositions are original repository work. Bundled fonts retain their OFL files. Existing Kenney and Poly Haven assets remain CC0 and are documented in `THIRD_PARTY_ASSETS.md`.

## 18. Release checklist

Confirm name casing, exact slogan punctuation, local font loading, mobile safe areas, focus visibility, reduced motion, no external runtime requests, asset licenses, first-frame readiness and screenshot legibility at Steam capsule sizes.
