# Project conventions

## Git and formatting

- Work directly on `master`. Make small, logically independent commits.
  Separate refactoring, bug fixes and formatting-only changes.
- Before every commit, run `npm run format` to apply Prettier, then make sure
  `npm run format:check` passes. Review the diff and stage only relevant changes.
- Push only when explicitly requested. Every push to `master` automatically
  deploys the website through GitHub Pages.

## Code structure

- Keep `src/main.js` focused on coordinating the game. Put gameplay rules in
  independently testable modules under `src/game/`. Keep those rules independent
  of rendering, the DOM and networking.
- Preserve existing behaviour during refactoring. Avoid unrelated cleanup and
  unnecessary abstractions.

## Verification

- Run `npm run check` and `npm run build` before finishing.
- For gameplay changes, run the relevant browser tests listed in `README.md`.
  Use the local multiplayer test server by default with
  `env -u MP_SERVER node tests/integration/mp-check.js`.
- Add regression tests for bugs you find.

## Compatibility and documentation

- Keep existing saves loadable and preserve client/server compatibility whenever
  possible. Explicitly flag changes that require a separate server deployment.
- Update documentation when architecture or module responsibilities change.
  Keep this file concise and focused on lasting conventions.
