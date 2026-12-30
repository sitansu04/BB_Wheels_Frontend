import type { Metadata } from 'next';
import DriverPhone from '@/wheels/DriverPhone';

export const metadata: Metadata = { title: 'Share my location | BB Wheels', robots: { index: false } };

/** Opened by a driver from the private link of one trip. */
export default function DrivePage() { return <DriverPhone />; }
