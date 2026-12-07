# Contributing

```bash
nvm use      # Node 20+, see .nvmrc
npm install  # dev tools only (ESLint), the tool itself has no runtime dependencies
npm run lint
npm test
```

The tests talk to the fake server in `tests-support/mock-server.js`, never to a real API. If you
want to try real keys, copy `.env.example` to `.env` (it's gitignored).

## Branches and commits

Keep `main` green and work in short-lived branches (`feat/...`, `fix/...`, `refactor/...`,
`docs/...`). Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/):
`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`. Each commit should make sense on its own
and pass the tests.

## Before opening a PR

- `npm run lint` and `npm test` pass
- new behaviour has a test (a new provider needs an e2e flow in `test/e2e/flows.test.js`)
- `CHANGELOG.md` has a line under Unreleased
- if the cache key format changed, say so, because it invalidates existing caches
- if you changed prices or default models, link where the numbers came from

## Notes

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

No runtime dependencies, please. The project only uses what Node ships with. How the pieces fit
together and how to add a provider is in [docs/architecture.md](docs/architecture.md). If you
couldn't verify an assumption (a price, an API response shape), put that in a comment and in the
README's limitations list rather than writing it as fact.
