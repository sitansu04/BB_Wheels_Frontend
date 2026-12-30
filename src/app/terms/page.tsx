import type { Metadata } from 'next';
import { PageHeader } from '@/components/PageHeader';

export const metadata: Metadata = { title: 'Terms | BB Wheels' };

const PARTS: [string, string][] = [
  ['What BB Wheels does', 'BB Wheels connects load owners with transporters. The freight contract is between those two sides. BB Wheels is not the carrier.'],
  ['Business verification', 'A company must pass the GST and PAN check before it can post or book a load. This check does not prove that a person works for the company.'],
  ['Booking and cancelling', 'A booking holds the tonnes for the transporter. The app shows when a booking can still be cancelled. The load owner can release a booking that is not picked up in time.'],
  ['Weights and payment', 'For loads with truck passes, the trip records decide the payment. A trip with a mismatch stays on hold until it is settled. Freight is paid directly by the load owner, never through BB Wheels.'],
  ['The BB Wheels fee', 'The load owner pays a fee for each delivered tonne, plus GST. The rate is shown before a load is posted and stays the same for that load.'],
  ['Driver location', 'A driver chooses to share their location for one trip. Only the last position is kept. It is shown to the two companies on that trip, and it is erased at delivery.'],
];

export default function TermsPage() {
  return (
    <>
      <PageHeader />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">BB Wheels terms</h1>
        <p className="mt-3 rounded-xl bg-amber-100 p-4 text-amber-950">This is a draft summary for the demo. It is not a legal agreement yet.</p>
        {PARTS.map(([title, body]) => (
          <section key={title} className="mt-7"><h2 className="text-lg font-bold text-slate-900">{title}</h2><p className="mt-1.5 text-slate-700">{body}</p></section>
        ))}
      </div>
    </>
  );
}
