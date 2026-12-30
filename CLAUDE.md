# BB Wheels website
Next.js 16 website. The API is a separate repo, `BB_Wheels`. Read `AGENTS.md` before changing code, and `README.md` to run and deploy.

- All data goes through `src/lib/api.ts` to `NEXT_PUBLIC_API_URL`. The browser keeps only a session key (`src/lib/session.ts`).
- Every `NEXT_PUBLIC_` value is visible to visitors. Never put a secret in this repo.
- Texts in the app go through `t()`, with the Hindi in `src/wheels/hi.ts`. Registration, verification and the terms are in English only.
- Do not say that something is verified unless the backend checks it.
- Distances shown to people are truck road distances from the API, never straight lines.
- The driver page (`/drive`) reads its private key from the part of the link after `#`, so it never reaches a server log.
