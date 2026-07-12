# BoatOps debugging

## Black screen checklist

1. Run `pnpm dev` and open the browser console.
2. Enter a private arena and check that `.game-canvas` exists with non-zero `width`, `height`, and bounding-box dimensions.
3. Confirm the loading overlay disappears and the HUD/minimap remain mounted.
4. Check the first uncaught exception. Important failures use these prefixes:
   - `[BoatOps:Scene]` gameplay startup or renderer failure
   - `[BoatOps:Loop]` exception from a gameplay frame
   - `[BoatOps:Network]` room lifecycle failure
5. Check the Network panel for `/api/config/public`, room WebSocket traffic, and `/assets/**` failures.
6. If the map is entered repeatedly, return to the menu first; the old session must remove its canvas, listeners, and animation frame.

A correctly sized canvas with a loop error usually means a scene/update exception, not a CSS visibility problem.

## Validation commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Manual smoke flow

1. Start `pnpm dev`.
2. Create a room with a captain name.
3. Enter the arena and confirm the boat, water, islands, camera, HUD, and minimap appear.
4. Hold `W`, steer with `A`/`D`, change sail state with `Q`/`E`, and aim/fire with the primary mouse button.
5. Leave to the menu, create or re-enter another room, and confirm there is one active canvas and no new console errors.
6. Resize the browser and switch tabs; restore focus and confirm controls still respond.
