# BB Wheels website

The website of BB Wheels: one big load, shared by many transporters. The API is in the `BB_Wheels` repo.

Built with Next.js, React and Tailwind CSS.

## Run it on your computer
Needs Node.js 22 or newer. Start the backend first (`npm run poc` in `BB_Wheels`), then:
```
npm install
npm run poc
```
Open http://localhost:3001. While changing the code, use `npm run dev` instead.

## Deploy on Vercel
Deploy the backend first.
1. In Vercel, choose **Add New > Project** and import this repo.
2. Leave the settings as they are. The site uses the backend at `https://bbwheelsbackend.vercel.app`. For another backend, add its address under **Environment Variables** as `NEXT_PUBLIC_API_URL`.
3. Deploy, then open the site and log in with a demo account. The accounts are listed in the backend's `README.md`.
4. Optional: in the backend project, set `SITE_URL` to this site's address and redeploy it. Only this site can then call the API.

If the backend's address changes, change `LIVE_API` in `next.config.mjs` or set `NEXT_PUBLIC_API_URL`, then deploy again. All settings are listed in `.env.example`.

## Folders
| Folder | What is in it |
|---|---|
| `src/app` | Pages: home, register, verification, profile, driver phone, terms |
| `src/wheels` | The home page (`Home.tsx`), the BB Wheels screens and the Hindi texts (`hi.ts`) |
| `src/components` | Shared parts |
| `src/lib` | Calls to the API and sign-in |

## Checks
`npm run typecheck` and `npm run build`.
