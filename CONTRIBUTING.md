# Contributing

Tidefire is a TypeScript monorepo. Keep gameplay authority in `apps/server`, shared contracts and deterministic simulation in `packages/protocol`, and presentation/input work in `apps/client`.

Before opening a pull request:

```bash
pnpm install
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:browser
```

For UI or rendering changes, include a screenshot or short reproduction note. Do not commit secrets, generated build output, or untracked runtime assets.
