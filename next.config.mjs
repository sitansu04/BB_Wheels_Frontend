/** The backend on Vercel. NEXT_PUBLIC_API_URL replaces it. */
const LIVE_API = 'https://bbwheelsbackend.vercel.app';
const onVercel = Boolean(process.env.VERCEL);
const api = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, '') || (onVercel ? LIVE_API : 'http://localhost:4001');
if (!/^https?:\/\/[^/]+$/.test(api)) {
  throw new Error('NEXT_PUBLIC_API_URL must be only the address of the BB Wheels backend, such as https://bbwheelsbackend.vercel.app.');
}

/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  // These values are visible to every visitor. Never add a secret here.
  env: {
    NEXT_PUBLIC_API_URL: api,
    // Demo mode shows sample logins and pretend machines. It must match DEMO in the backend.
    NEXT_PUBLIC_DEMO: process.env.NEXT_PUBLIC_DEMO ?? '1',
    // Filled in for visitors who pick a sample account. Empty online, so the password is shared only by you.
    NEXT_PUBLIC_DEMO_PASSWORD: process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? (onVercel ? '' : 'demo1234'),
  },
};
