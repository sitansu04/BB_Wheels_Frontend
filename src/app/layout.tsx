import type { Metadata } from 'next';
import { Figtree } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/lib/auth/AuthContext';
import { SiteFooter, DemoNote } from '@/components/SiteNotes';

const figtree = Figtree({ subsets: ['latin'], variable: '--font-figtree', display: 'swap' });
const DEMO = process.env.NEXT_PUBLIC_DEMO === '1';

export const metadata: Metadata = {
  title: 'BB Wheels | One big load, many transporters',
  description: 'Load owners post a big load. Each transporter books the tonnes they can carry.',
  // The demo stays out of search engines.
  ...(DEMO && { robots: { index: false, follow: false } }),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // Browser extensions add attributes to <html> before React starts, so differences there are ignored.
    <html lang="en" className={figtree.variable} suppressHydrationWarning>
      <head>
        {/* Asks the Dark Reader extension to leave the page alone. Its changes break the first render and the brand colours. */}
        <meta name="darkreader-lock" />
      </head>
      <body className={`${figtree.className} flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased selection:bg-sky-500 selection:text-white`}>
        <AuthProvider>
          {DEMO && <DemoNote />}
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </AuthProvider>
      </body>
    </html>
  );
}
