import { sessionKey, setSessionKey } from './session';
import type { KycApplication, KycDocumentKind, KycReview, KycStatus, NotificationItem, Profile, UserRole } from './types';

/** Empty when the backend is part of this site, as on Vercel. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '');

/** What the home page shows without a login. */
export interface HomeInfo {
  loads: (Pick<FreightLoad, 'id' | 'material' | 'pickup' | 'dropoff' | 'total_tonnes' | 'booked_tonnes' | 'min_tonnes' | 'rate_per_tonne' | 'ready_date' | 'road_km'> & { uses_passes: boolean })[];
  open_loads: number;
  fee_per_tonne: number;
}

/** An error from the backend. The message is written for the user. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
  }
}

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';

/** Loads posted before the map was added have no exact spots. In open loads the address is null and positions are approximate. */
export interface FreightRoute {
  pickup: string;
  pickup_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff: string;
  dropoff_address: string | null;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
}
export interface FreightLoad extends FreightRoute {
  id: string;
  shipper_name: string;
  material: string;
  total_tonnes: number;
  booked_tonnes: number;
  rate_per_tonne: number;
  ready_date: string;
  /** By road for trucks. Null until worked out, or if it cannot be. */
  road_km: number | null;
  /** The smallest part that can be booked, or null. The last tonnes can always be booked. */
  min_tonnes: number | null;
  /** Goes up on every edit. Sent back when booking, so nobody books terms they did not see. */
  version: number;
  /** The BB Wheels fee fixed when the load was posted, before GST. Null on loads from before there was a fee. */
  fee_per_tonne: number | null;
  /** What each truck trip must meet, and what is taken off its payment. Null means trips are recorded by hand. */
  trip_rules: TripRules | null;
}
export interface TripRules { expiry_hours: number; material_value: number; shortage_percent: number; late_penalty: number; tds_percent: number; check_sample: boolean }
/** `text` is an English text with {values}, translated on screen. */
export interface TripProblem { code: string; text: string; params: Record<string, string | number> }
export interface TripPayment {
  id: string;
  payee_kind: 'TRANSPORTER' | 'LOADER' | 'WORKER';
  payee_id: string;
  payee_name: string;
  tonnes: number;
  rate: number;
  gross: number;
  shortage: number;
  penalty: number;
  tds: number;
  advance: number;
  net: number;
  due_on: string;
  status: 'WAITING' | 'SENT' | 'PAID' | 'FAILED';
  reference: string | null;
  paid_at: string | null;
}
/** A manual change, waiting for two approvals. */
export interface TripCorrection {
  id: string;
  action: 'RELEASE' | 'REJECT';
  delivered_tonnes: number | null;
  reason: string;
  asked_name: string;
  created_at: string;
  approvals: number;
  can_answer: boolean;
}
export interface AdminCorrection extends TripCorrection {
  code: string;
  truck_number: string;
  loaded_tonnes: number | null;
  weighed_tonnes: number | null;
  problems: TripProblem[];
  shipper_name: string;
  carrier_name: string;
  pickup: string;
  dropoff: string;
}
type Sample = { moisture: number; ash: number };
/** One trip of one truck. */
export interface FreightPass {
  id: string;
  code: string;
  booking_id: string;
  truck_number: string;
  driver_name: string;
  planned_tonnes: number;
  expires_at: string;
  status: 'ISSUED' | 'ENTERED' | 'WEIGHED_EMPTY' | 'ON_THE_WAY' | 'DELIVERED' | 'CANCELLED';
  empty_tonnes: number | null;
  loaded_tonnes: number | null;
  delivered_tonnes: number | null;
  samples: { PICKUP?: Sample; DROPOFF?: Sample };
  photos: { loaded?: boolean; delivered?: boolean };
  reweigh_needed: boolean;
  reweighed_tonnes: number | null;
  /** Null until every record is in. */
  result: 'CLEAN' | 'HOLD' | 'RELEASED' | 'REJECTED' | null;
  problems: TripProblem[];
  /** Only the load owner sees who loaded the truck. */
  crew: string | null;
  gps: { at: string; lat: number; lng: number; long_stops: number; diversions: number; lock_opened: boolean } | null;
  payments: TripPayment[];
  correction: TripCorrection | null;
}
export interface FreightLogLine { at: string; actor: string; action: string; details: Record<string, unknown> }
export interface FreightTruck { id: string; number: string; rfid: string; driver_name: string; driver_licence: string; max_load_tonnes: number; empty_tonnes: number }
export interface FreightDevice { id: string; name: string; kind: 'GATE' | 'WEIGHBRIDGE' | 'LAB'; side: 'PICKUP' | 'DROPOFF' }
export interface FreightCrew { id: string; name: string; code: string; kind: 'MACHINE' | 'GANG'; rate_per_tonne: number; workers: { id: string; name: string; card: string }[] }
export interface FreightControl {
  /** False if load owners pay by bank transfer themselves. */
  automatic_payouts: boolean;
  trucks: FreightTruck[];
  devices: FreightDevice[];
  crews: FreightCrew[];
  /** Ids of those who have a verified bank account chosen for payments. */
  paid_to_bank: string[];
  /** Totals of all trips in each booking. `passes` has only the latest trips and those on hold. */
  totals: { booking_id: string; trips: number; open_trips: number; on_hold: number; used_tonnes: number; delivered_tonnes: number }[];
  passes: FreightPass[];
}
export interface BankAccount {
  id: string;
  last4: string;
  ifsc: string;
  bank_name: string | null;
  status: 'VERIFIED' | 'REVIEW' | 'REJECTED';
  note: string | null;
  proof_name: string | null;
  /** Payments go to this one. */
  is_primary: boolean;
}
/** A driver's phone. It has a position only after the driver agreed and while the trip is on the way. */
export interface FreightDriver { id: string; pass_id: string | null; name: string; truck_number: string | null; lat: number | null; lng: number | null; accuracy_m: number | null; seen_at: string | null }
/** One trip as the driver's phone sees it. */
export interface DriverTrip { status: 'WAITING' | 'ON_THE_WAY' | 'ENDED'; name: string; truck_number: string | null; material: string; pickup: string; dropoff: string; transporter: string; load_owner: string; seen_at: string | null }
/** Someone paid for trips. `name` is the registered name the account must be in. `group` is a worker's gang. */
export interface Payee { id: string; name: string; kind: 'TRANSPORTER' | 'LOADER' | 'WORKER'; group: string | null; accounts: BankAccount[] }
export interface AccountToCheck {
  id: string;
  holder: string;
  account_number: string;
  ifsc: string;
  bank_name: string | null;
  name_at_bank: string | null;
  proof_name: string | null;
  created_at: string;
  owner_name: string;
}
export interface FreightRoad { km: number | null; minutes: number | null; path: string | null }
export type FreightStatus = 'BOOKED' | 'READY' | 'PICKED_UP' | 'ON_THE_WAY' | 'DELIVERED' | 'CANCELLED' | 'RELEASED';
export interface FreightRating { average: number; count: number }
export type FreightDocumentKind = 'receipt' | 'lorry_receipt' | 'eway_bill' | 'invoice';
export interface FreightPayment {
  id: string;
  kind: 'ADVANCE' | 'BALANCE';
  amount: number;
  paid_on: string;
  reference: string | null;
  received_at: string | null;
}
/** The BB Wheels fee on a delivered booking. LATER until the load owner confirms the delivery. */
export interface FreightFee {
  rate: number;
  tonnes: number;
  amount: number;
  gst: number;
  gst_percent: number;
  total: number;
  status: 'LATER' | 'DUE' | 'PAID';
  paid_at: string | null;
  order_id: string | null;
}
export type FeePayment = { paid: true } | { paid: false; order_id: string; session_id: string; mode: 'sandbox' | 'production' | 'demo' };
export interface FreightBooking extends FreightRoute {
  /** Every truck trip has a pass, and machines record it. */
  uses_passes: boolean;
  id: string;
  load_id: string;
  shipper_name: string;
  shipper_phone: string | null;
  carrier_name: string;
  carrier_phone: string | null;
  material: string;
  ready_date: string;
  rate_per_tonne: number;
  tonnes: number;
  status: FreightStatus;
  created_at: string;
  /** When each step after booking happened. */
  status_times: Partial<Record<FreightStatus, string>>;
  /** Entered by the transporter with the signed receipt. The load owner confirms it or reports a problem. */
  delivered_tonnes: number | null;
  confirmed_at: string | null;
  problem: string | null;
  documents: { kind: FreightDocumentKind; file_name: string; uploaded_at: string; mine: boolean }[];
  payments: FreightPayment[];
  /** On the delivered weight once it is known. A negative balance means money to give back. */
  amount_due: number;
  paid: number;
  balance: number;
  /** The rating of the other company, and the stars this user gave for this booking. */
  rating: FreightRating | null;
  my_stars: number | null;
  /** Phones of the drivers, until each trip ends. */
  drivers: FreightDriver[];
}
/** Switched on or off by an administrator. */
export interface FreightSettings { allow_edit: boolean; allow_offers: boolean; release_days: number; fee_per_tonne: number; pay_days: number; reweigh_percent: number }
export interface PlaceSuggestion { title: string; detail: string; town: string; address: string; lat: number; lng: number }
export interface FreightSavedRoute { id: string; pickup: string; dropoff: string }
export interface FreightOffer {
  id: string;
  load_id: string;
  shipper_name: string;
  carrier_name: string;
  material: string;
  pickup: string;
  dropoff: string;
  tonnes: number;
  rate_per_tonne: number;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN' | 'CLOSED';
  rating?: FreightRating | null;
}
export interface FreightBoard {
  settings: FreightSettings;
  undo_minutes: number;
  /** Whether the BB Wheels fee can be paid online. */
  pay_online: boolean;
  /** Load owners get offers waiting for an answer. Transporters get all of their own. */
  offers: FreightOffer[];
  /** Tonnes. Max is null until a transporter enters it. */
  capacity: { max: number | null; in_use: number };
  /** cancel_until is the last day a booking can be cancelled. */
  open: (FreightLoad & { cancel_until: string; rating: FreightRating | null })[];
  /** An expired load has tonnes left but its ready date has passed. release_from is when a booking can be taken back. */
  my_loads: (FreightLoad & { expired: boolean; bookings: (FreightBooking & { release_from: string; fee: FreightFee | null })[] })[];
  routes: FreightSavedRoute[];
  /** undo_seconds is how long a booking made by mistake can still be cancelled, whatever the ready date. */
  my_trips: (FreightBooking & { cancel_until: string; undo_seconds: number })[];
}

export interface Me {
  id: string;
  role: UserRole;
  full_name: string;
  company_name: string;
  email: string;
  verified: boolean;
  kyc_status: KycStatus;
  needs_details: boolean;
}

/** Calls the backend with the given access token, or the signed-in user's token. */
export async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; file?: File; token?: string; driverKey?: string } = {},
): Promise<T> {
  const token = options.driverKey ? undefined : options.token ?? sessionKey();
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (options.driverKey) headers.authorization = `Driver ${options.driverKey}`;
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.file) headers['content-type'] = 'application/octet-stream';

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.file ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('Cannot reach the BB Wheels server. Check your connection and try again.', 0, 'offline');
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // The session has ended, for example after 30 days.
    if (response.status === 401 && token && data?.code === 'unauthenticated' && token === sessionKey()) setSessionKey(null);
    throw new ApiError(data?.error ?? 'Something went wrong. Please try again.', response.status, data?.code ?? 'error');
  }
  return data as T;
}

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body });
const id = encodeURIComponent;

/** For the driver's phone, which has the private key of its trip instead of an account. */
export const driverApi = {
  trip: (driverKey: string) => request<DriverTrip>('/api/driver/trip', { driverKey }),
  position: (driverKey: string, body: { lat: number; lng: number; accuracy_m: number | null }) => request<{ status: DriverTrip['status'] }>('/api/driver/position', { method: 'POST', body, driverKey }),
  stop: (driverKey: string) => request<void>('/api/driver/position', { method: 'DELETE', driverKey }),
  /** Exists only on the demo server. */
  pretend: (driverKey: string) => request<unknown>('/api/demo/driver/next', { method: 'POST', driverKey }),
};

export const api = {
  me: () => request<Me>('/api/me'),
  register: (form: Record<string, unknown>) => post<{ token: string }>('/api/register', form),
  login: (email: string, password: string) => post<{ token: string }>('/api/login', { email, password }),
  sendLoginCode: (phone: string) => post<void>('/api/login/code', { phone }),
  loginWithCode: (phone: string, code: string) => post<{ token: string }>('/api/login/phone', { phone, code }),
  getHome: () => request<HomeInfo>('/api/home'),
  logout: () => post<void>('/api/logout'),
  checkGstin: (gstin: string) =>
    post<{ problem: string } | { problem: null; pan: string; state: string }>('/api/tax-id/check', { gstin }),

  // Business verification
  getKyc: () => request<KycApplication>('/api/kyc'),
  saveKycDetails: (details: Record<string, string>) => request<void>('/api/kyc/details', { method: 'PUT', body: details }),
  saveFirstDetails: (details: Record<string, string>) => request<void>('/api/kyc/first-details', { method: 'PUT', body: details }),
  uploadKycDocument: (kind: KycDocumentKind, file: File) =>
    request<void>(`/api/kyc/documents/${kind}?name=${id(file.name)}`, { method: 'PUT', file }),
  submitKyc: () => post<void>('/api/kyc/submit'),

  getNotifications: () => request<NotificationItem[]>('/api/notifications'),

  // BB Wheels freight
  getFreight: () => request<FreightBoard>('/api/freight'),
  getLoadRoad: (loadId: string) => request<FreightRoad>(`/api/freight/${id(loadId)}/route`),
  getRoadDistances: (from: { lat: number; lng: number }, load_ids: string[]) =>
    post<Record<string, number | null>>('/api/freight/road-distances', { ...from, load_ids }),
  /** `near` is "lat,lng". */
  searchPlaces: (q: string, kind: 'town' | 'address', near: string | null) => {
    const [lat, lng] = near?.split(',') ?? [];
    return request<PlaceSuggestion[]>(`/api/freight/places?${new URLSearchParams({ q, kind, ...(lat && lng && { lat, lng }) })}`);
  },
  postLoad: (form: Record<string, unknown>) => post<FreightLoad>('/api/freight', form),
  editLoad: (loadId: string, form: Record<string, unknown>) => request<FreightLoad>(`/api/freight/${id(loadId)}`, { method: 'PUT', body: form }),
  removeLoad: (loadId: string) => request<void>(`/api/freight/${id(loadId)}`, { method: 'DELETE' }),
  bookLoad: (load: FreightLoad, tonnes: number) => post<FreightBooking>(`/api/freight/${id(load.id)}/book`, { tonnes, version: load.version }),
  offerPrice: (load: FreightLoad, tonnes: number, rate_per_tonne: number) =>
    post<FreightOffer>(`/api/freight/${id(load.id)}/offers`, { tonnes, rate_per_tonne, version: load.version }),
  answerOffer: (offerId: string, answer: 'accept' | 'decline' | 'withdraw') => post<unknown>(`/api/freight/offers/${id(offerId)}/${answer}`),
  cancelTrip: (bookingId: string) => post<FreightBooking>(`/api/freight/bookings/${id(bookingId)}/cancel`),
  setCapacity: (tonnes: number) => request<void>('/api/freight/capacity', { method: 'PUT', body: { tonnes } }),
  setTripStatus: (bookingId: string, status: FreightStatus) =>
    post<FreightBooking>(`/api/freight/bookings/${id(bookingId)}/status`, { status }),

  setReadyDate: (loadId: string, ready_date: string) => request<FreightLoad>(`/api/freight/${id(loadId)}/ready-date`, { method: 'PUT', body: { ready_date } }),
  uploadTripDocument: (bookingId: string, kind: FreightDocumentKind, file: File) =>
    request<void>(`/api/freight/bookings/${id(bookingId)}/documents/${kind}?name=${id(file.name)}`, { method: 'PUT', file }),
  getTripDocument: (bookingId: string, kind: FreightDocumentKind) => request<{ url: string }>(`/api/freight/bookings/${id(bookingId)}/documents/${kind}`),
  deliverTrip: (bookingId: string, delivered_tonnes: number) => post<unknown>(`/api/freight/bookings/${id(bookingId)}/deliver`, { delivered_tonnes }),
  confirmDelivery: (bookingId: string, delivered_tonnes: number) => post<unknown>(`/api/freight/bookings/${id(bookingId)}/confirm`, { delivered_tonnes }),
  reportProblem: (bookingId: string, problem: string) => post<unknown>(`/api/freight/bookings/${id(bookingId)}/problem`, { problem }),
  releaseBooking: (bookingId: string) => post<unknown>(`/api/freight/bookings/${id(bookingId)}/release`),
  recordPayment: (bookingId: string, body: { amount: string; paid_on: string; reference: string }) => post<unknown>(`/api/freight/bookings/${id(bookingId)}/payments`, body),
  removePayment: (paymentId: string) => request<void>(`/api/freight/payments/${id(paymentId)}`, { method: 'DELETE' }),
  receivedPayment: (paymentId: string) => post<unknown>(`/api/freight/payments/${id(paymentId)}/received`),
  rateBooking: (bookingId: string, stars: number) => post<void>(`/api/freight/bookings/${id(bookingId)}/rating`, { stars }),
  saveRoute: (route: { pickup: string; dropoff: string }) => post<FreightSavedRoute>('/api/freight/routes', route),
  removeRoute: (routeId: string) => request<void>(`/api/freight/routes/${id(routeId)}`, { method: 'DELETE' }),
  getControl: () => request<FreightControl>('/api/freight/control'),
  addTruck: (form: Record<string, string>) => post<FreightTruck & { key: string }>('/api/freight/trucks', form),
  removeTruck: (truckId: string) => request<void>(`/api/freight/trucks/${id(truckId)}`, { method: 'DELETE' }),
  addDevice: (form: Record<string, string>) => post<FreightDevice & { key: string }>('/api/freight/devices', form),
  removeDevice: (deviceId: string) => request<void>(`/api/freight/devices/${id(deviceId)}`, { method: 'DELETE' }),
  addCrew: (form: Record<string, string>) => post<FreightCrew>('/api/freight/crews', form),
  removeCrew: (crewId: string) => request<void>(`/api/freight/crews/${id(crewId)}`, { method: 'DELETE' }),
  addWorker: (crewId: string, form: Record<string, string>) => post<unknown>(`/api/freight/crews/${id(crewId)}/workers`, form),
  removeWorker: (workerId: string) => request<void>(`/api/freight/workers/${id(workerId)}`, { method: 'DELETE' }),
  addDriver: (bookingId: string, form: { name?: string; pass_id?: string }) => post<FreightDriver & { key: string }>(`/api/freight/bookings/${id(bookingId)}/drivers`, form),
  removeDriver: (driverId: string) => request<void>(`/api/freight/drivers/${id(driverId)}`, { method: 'DELETE' }),
  getPayees: () => request<Payee[]>('/api/freight/accounts'),
  addAccount: (form: { payee_id: string; account_number: string; ifsc: string }) => post<void>('/api/freight/accounts', form),
  uploadAccountProof: (accountId: string, file: File) => request<void>(`/api/freight/accounts/${id(accountId)}/proof?name=${id(file.name)}`, { method: 'PUT', file }),
  useAccount: (accountId: string) => post<void>(`/api/freight/accounts/${id(accountId)}/use`),
  removeAccount: (accountId: string) => request<void>(`/api/freight/accounts/${id(accountId)}`, { method: 'DELETE' }),
  issuePass: (bookingId: string, truck_id: string, tonnes: number) => post<FreightPass>(`/api/freight/bookings/${id(bookingId)}/passes`, { truck_id, tonnes }),
  cancelPass: (passId: string) => post<void>(`/api/freight/passes/${id(passId)}/cancel`),
  finishBooking: (bookingId: string) => post<unknown>(`/api/freight/bookings/${id(bookingId)}/finish`),
  getPassLog: (passId: string) => request<FreightLogLine[]>(`/api/freight/passes/${id(passId)}/log`),
  getPassPhoto: (passId: string, kind: 'loaded' | 'delivered') => request<{ url: string }>(`/api/freight/passes/${id(passId)}/photos/${kind}`),
  askCorrection: (passId: string, form: Record<string, string>) => post<unknown>(`/api/freight/passes/${id(passId)}/corrections`, form),
  answerCorrection: (correctionId: string, answer: 'approve' | 'decline') => post<unknown>(`/api/freight/corrections/${id(correctionId)}/${answer}`),
  markTripPaid: (paymentId: string, reference: string) => post<void>(`/api/freight/trip-payments/${id(paymentId)}/paid`, { reference }),
  getCorrections: () => request<AdminCorrection[]>('/api/admin/freight-corrections'),
  answerCorrectionAsAdmin: (correctionId: string, answer: 'approve' | 'decline') => post<unknown>(`/api/admin/freight-corrections/${id(correctionId)}/${answer}`),
  /** Demo mode only. */
  demoMachine: (passId: string, action: string, crew: string) => post<unknown>(`/api/demo/passes/${id(passId)}/${action}?crew=${id(crew)}`),
  payFee: (bookingId: string, phone?: string) => post<FeePayment>(`/api/freight/bookings/${id(bookingId)}/fee/pay`, { phone }),
  checkFee: (bookingId: string) => post<{ paid: boolean }>(`/api/freight/bookings/${id(bookingId)}/fee/check`),
  /** Exists only on the demo server. */
  demoPay: (orderId: string) => post<void>(`/api/demo/pay/${id(orderId)}`),
  readNotifications: () => post<void>('/api/notifications/read'),

  // Administrators
  getAccountsToCheck: () => request<AccountToCheck[]>('/api/admin/freight-accounts'),
  getAccountProof: (accountId: string) => request<{ url: string }>(`/api/admin/freight-accounts/${id(accountId)}/proof`),
  approveAccount: (accountId: string) => post<void>(`/api/admin/freight-accounts/${id(accountId)}/approve`),
  rejectAccount: (accountId: string, reason: string) => post<void>(`/api/admin/freight-accounts/${id(accountId)}/reject`, { reason }),
  getFreightSettings: () => request<FreightSettings>('/api/admin/freight-settings'),
  setFreightSettings: (body: FreightSettings) => request<FreightSettings>('/api/admin/freight-settings', { method: 'PUT', body }),
  getFreightFees: () => request<{ collected: number; unpaid: number }>('/api/admin/freight-fees'),
  getProfiles: () => request<Profile[]>('/api/admin/profiles'),
  getKycReview: (profileId: string) => request<KycReview>(`/api/admin/kyc/${id(profileId)}`),
  approveKyc: (profileId: string, body: { gst_legal_name: string; gst_active: boolean; submitted_at: string }) =>
    post<Profile>(`/api/admin/kyc/${id(profileId)}/approve`, body),
  rejectKyc: (profileId: string, reason: string) => post<Profile>(`/api/admin/kyc/${id(profileId)}/reject`, { reason }),
};
