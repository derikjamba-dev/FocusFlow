# Contributing

## Setup

```bash
npm install
cd apps/api && npx prisma migrate dev
npm run dev
```

## Checks before opening a PR

```bash
npm run lint
npm run type-check
npm test
npm run build
```

`npm run type-check` and `npm test` run per workspace (`--if-present`).

Unit tests mock Prisma/Redis, so `npm test` does not require any external
service. CI (`.github/workflows/ci-cd.yml`) runs the same checks on `Dev`,
`develop`, `staging` and `main`, generating the Prisma client first.

## Code conventions

- TypeScript strict mode; avoid adding new `any` where a real type is easy.
- API: keep controllers thin; business rules live in `*.service.ts` and
  persistence in `*.repository.ts`.
- Validate every query/body with Zod (`*.validators.ts`).
- Use `shared/utils/date.ts` for any "day" logic — never
  `toISOString().split('T')[0]`.
- Invalidate caches through the existing prefix helpers.
- Web/mobile: keep API envelope normalization inside `lib/hooks` so pages
  consume a stable shape.

## Adding a migration

```bash
cd apps/api
npx prisma migrate dev --name <change>
npx prisma generate
```

Commit both the migration SQL and the updated `schema.prisma`.
