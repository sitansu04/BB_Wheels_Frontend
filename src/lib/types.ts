export type UserRole = 'industry' | 'vendor' | 'admin';
export type KycStatus = 'not_submitted' | 'under_review' | 'changes_needed' | 'approved';
export type KycDocumentKind = 'gst_certificate' | 'pan_card' | 'authorization_letter';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  company_name: string;
  gstin?: string;
  pan?: string;
  phone?: string;
  email: string;
  website?: string;
  state: string;
  city: string;
  pin_code?: string;
  business_category?: string;
  max_capacity_tonnes?: number | string | null;
  verified: boolean;
  kyc_status?: KycStatus;
  kyc_submitted_at?: string | null;
  kyc_rejection_reason?: string | null;
  kyc_note?: string | null;
  gst_legal_name?: string | null;
  notification_push: boolean;
  notification_email: boolean;
  created_at?: string;
  updated_at?: string;
}

/** What a company sees about its own verification. */
export interface KycApplication {
  status: KycStatus;
  details: Pick<Profile, 'company_name' | 'gstin' | 'pan' | 'state' | 'city' | 'kyc_rejection_reason' | 'kyc_submitted_at'>;
  documents: { kind: KycDocumentKind; file_name: string; uploaded_at: string }[];
}

/** What an administrator sees when reviewing one. */
export interface KycReview {
  profile: Profile;
  documents: { kind: KycDocumentKind; file_name: string; url: string }[];
}

export interface NotificationItem {
  id: string;
  user_id?: string;
  title: string;
  message: string;
  type: 'system' | 'freight';
  link?: string;
  /** The message before its values are filled in, so it can be shown in another language. */
  template?: string | null;
  params?: Record<string, string | number> | null;
  is_read: boolean;
  created_at?: string;
}
