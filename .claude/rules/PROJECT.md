# Project & Tooling Rules

## Project facts

- Graphood uses Next.js `16.2.6`, the App Router, TypeScript, React 19, Supabase, TanStack Query, next-intl, Puck, and Tailwind/shadcn conventions.
- Locales are implemented under `src/app/[locale]`; API route handlers live under `src/app/api`.
- The generated Supabase type is `src/shared/types/database.types.ts`. The production schema and RLS are managed in the linked Supabase project; the checked-in baseline migration is not a complete schema recreation.
- The package has Jest tests under `tests/`, plus `scripts/test-kashier-webhook.js` and `scripts/req_test/api-test.http` for targeted checks.

## Next.js guidance

Before changing Next-specific code, read the relevant installed documentation under `node_modules/next/dist/docs/`. The installed package currently exposes `index.md` there rather than the older documentation layout. Follow current App Router conventions and heed deprecation notices.

## Repository conventions

- Use the `@/*` alias mapped to `src/*`.
- Keep domain code in its existing domain directory and use kebab-case for new files unless the surrounding directory has a clear established convention.
- Prefer server components for route data and authentication. Add `"use client"` only for interactive UI or client hooks.
- Preserve nearby barrel exports, Tailwind/shadcn patterns, route-local `_components`, and existing action/service error handling.
- Inspect the current implementation before changing a documented path; rules describe intended boundaries, while source code is authoritative for exact names and behavior.

## Supabase changes

Do not run migrations, alter production RLS, or deploy Supabase changes during ordinary feature work. Make those changes only when the task explicitly requests database work and the relevant migration/deployment workflow is part of the request.
