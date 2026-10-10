# Testing & Verification

## Type checking

```bash
npx tsc --noEmit
```

Run after adding files, changing types or schemas, and before a commit.

## Linting

```bash
npm run lint
```

Run after code changes and before a pull request.

## Build verification

```bash
npm run build
```

Run after major changes, dependency/configuration changes, and before deployment.

## Jest tests

Jest is configured with tests under `tests/`:

```bash
npm test -- --runInBand
npm run test:coverage
```

Use focused Jest patterns when iterating, then run the full suite for changes that affect shared actions, services, routes, billing, or security boundaries.

## Manual checks

- Kashier webhook: `node scripts/test-kashier-webhook.js`
- API requests: `scripts/req_test/api-test.http`
- Verify both locales (`ar`, `en`) and changed loading, empty, unauthorized, error, and success states.

## Pre-commit checklist

1. Run `npx tsc --noEmit`.
2. Run `npm run lint`.
3. Run the relevant Jest tests.
4. Test changed functionality manually.
5. Verify both locales work (`ar`, `en`).
6. Check `git diff` for unintended changes.
7. Check `git status` for uncommitted files.
