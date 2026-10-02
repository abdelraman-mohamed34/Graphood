# Testing & Verification

## Type Checking

```bash
npx tsc --noEmit
```

Run after:
- Adding new files
- Changing types
- Modifying schemas
- Before commit

## Linting

```bash
npm run lint
```

Run after:
- Code changes
- Before commit
- Before PR

## Build Verification

```bash
npm run build
```

Run after:
- Major changes
- Dependency updates
- Configuration changes
- Before deployment

## Manual Testing

### Kashier Webhook

```bash
node scripts/test-kashier-webhook.js
```

Tests webhook signature validation and payment processing flow.

### API Testing

Use `req_test/api-test.http` for manual API endpoint testing.

## No Unit Test Runner

The project does not have a unit test runner configured. Verification relies on:
- TypeScript type checking
- Manual testing scripts
- Integration testing in staging

## Pre-Commit Checklist

1. Run `npx tsc --noEmit`
2. Run `npm run lint`
3. Test changed functionality manually
4. Verify both locales work (`ar`, `en`)
5. Check `git diff` for unintended changes
6. Check `git status` for uncommitted files
