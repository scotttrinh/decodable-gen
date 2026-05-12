This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Project Notes

Decodable Gen is an OG-inspired book generator and editor, not a certified Orton-Gillingham curriculum or clinical reading intervention.

- Deterministic validation helps surface likely decodability issues, but it does not replace educator review.
- AI generation can fall back to local draft output when a model request is unavailable, so generated content should still be reviewed before use.
- Reader and PDF exports reflect the current canonical book state, including selected illustrations and other saved edits.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Data Migrations

This project uses a versioned data migration system for the local JSONL store.

- `pnpm run migrate:status`: Check the status of migrations.
- `pnpm run migrate:up`: Apply pending migrations.
- `pnpm run migrate:down`: Roll back the last migration.
- `pnpm run migrate:create <slug>`: Create a new migration file.

Migrations are located in `src/data/migrations/`. Before any migration runs, a backup of the store is created in `.data/backups/`.

## Environment

Copy `.env.example` to `.env.local` and set the AI Gateway key plus any model overrides you want to use.

- `AI_GATEWAY_API_KEY`: Vercel AI Gateway API key
- `AI_MODEL`: shared default model for generation
- `AI_MODEL_SPEC`, `AI_MODEL_OUTLINE`, `AI_MODEL_CHARACTERS`, `AI_MODEL_SETTINGS`, `AI_MODEL_PAGES`, `AI_MODEL_ILLUSTRATIONS`, `AI_MODEL_FINALIZE`, `AI_MODEL_EXPORT_SUMMARY`: optional step-specific model overrides

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
