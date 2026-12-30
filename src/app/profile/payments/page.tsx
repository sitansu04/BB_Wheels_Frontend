'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { PaymentDetails } from '@/wheels/PaymentDetails';

export default function PaymentDetailsPage() {
  const { user } = useAuth();
  if (!user || user.role === 'admin') return null;
  return <PaymentDetails key={user.id} role={user.role} approved={user.kycStatus === 'approved'} />;
}
