# AGENTS.md

## Commands
- `pnpm install` — uses pnpm and the Node range in `package.json` (`^22.18.0 || >=24.12.0`).
- `pnpm dev` — Vite dev server.
- `pnpm test:unit --run` — full Vitest suite. Without `--run` it stays in watch mode.
- `pnpm test:unit --run src/game/__tests__/engine.spec.ts` — one file.
- `pnpm test:unit --run -t "test name"` — one test.
- `pnpm type-check` — `vue-tsc --build`; run this separately for a strict check.
- `pnpm lint` — runs `oxlint --fix` then `eslint --fix`; it modifies files, so review the diff.
- `pnpm format` — oxfmt on `src/` only. Style is no semicolons, single quotes.
- `pnpm build` — runs type-check and `vite build` in parallel, so it is not a reliable type gate.

## Architecture
- Vue 3 + Vite + Pinia + Tailwind v4. Single mobile dashboard, max width 480px; UI copy is Chinese.
- `src/game/` is framework-free game logic: `constants.ts` (shared balance/data), `buildings.ts` (building definitions, costs, order and initial levels), `techs.ts` (tech definitions and unlock rules), `formulas.ts` (derived math), `engine.ts` (state transitions and turn settlement), `favorEvents.ts` (random favor/disaster pool), `types.ts`, `initialState.ts`, `save.ts`.
- `src/stores/game.ts` is the only store. Components call store actions rather than engine functions; the store wraps the engine and saves after every action.
- `settleTurn(state, rng = Math.random)` accepts an injected RNG for tests and throws if an event or monument choice is pending, or the era has ended.
- `previewTurn()` must stay consistent with `settleTurn()`; when changing formulas, update both and the tests.
- A new game starts with a blocking `arrival` event. `endTurn()` is guarded until it and any monument choice are resolved.

## Saves
- localStorage only. `SAVE_VERSION = 8`, key `mesoamerica.olmec.save.v8` in `src/game/constants.ts`; v7 saves are rejected (no migration).
- Adding a `GameState` field requires updating `initialState.ts` (and `buildings.ts` for building levels) and `deserialize()` normalization. Bump the version and key for breaking changes; mismatched saves are rejected.
- Keep `GameState` JSON-serializable: no functions, classes, or non-serializable values.

## Tests
- Vitest with jsdom; tests live in `src/**/__tests__/*.spec.ts` (`.spec`, not `.test`).
- The `@` alias works in tests because Vitest merges the Vite config.
- Store/component/save tests clear localStorage and create a fresh Pinia in `beforeEach`.
- Pass deterministic RNGs to `settleTurn`/`drawFavorEvent`; do not rely on `Math.random`.

## Repo Notes
- No CI, e2e, or pre-commit config exists.
- There is no Prettier setup; formatting is oxfmt and ESLint is only for linting.
- TypeScript is overridden to `typescript-native-bridge` in `pnpm-workspace.yaml`; keep that override.
- `tsconfig.app.json` enables `noUncheckedIndexedAccess` and excludes tests; `tsconfig.vitest.json` includes them.
