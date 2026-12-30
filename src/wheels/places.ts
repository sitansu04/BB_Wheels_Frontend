import type { PlaceSuggestion } from '@/lib/api';

export interface Point { lat: number; lng: number }

/** Common freight towns and ports, suggested at once while the search is still running. */
const PLACES: Record<string, Point> = Object.fromEntries(([
  ['Paradip, Odisha', 20.27, 86.67], ['Dhamra, Odisha', 20.8, 86.96], ['Kalinganagar, Odisha', 20.95, 86.03], ['Cuttack, Odisha', 20.46, 85.88],
  ['Bhubaneswar, Odisha', 20.3, 85.82], ['Angul, Odisha', 20.84, 85.1], ['Talcher, Odisha', 20.95, 85.23], ['Rourkela, Odisha', 22.26, 84.85], ['Jharsuguda, Odisha', 21.86, 84.01],
  ['Kolkata, West Bengal', 22.57, 88.36], ['Haldia, West Bengal', 22.06, 88.07], ['Durgapur, West Bengal', 23.52, 87.31], ['Asansol, West Bengal', 23.68, 86.98], ['Siliguri, West Bengal', 26.73, 88.4],
  ['Ranchi, Jharkhand', 23.34, 85.31], ['Jamshedpur, Jharkhand', 22.8, 86.2], ['Dhanbad, Jharkhand', 23.8, 86.43], ['Bokaro, Jharkhand', 23.67, 86.15],
  ['Patna, Bihar', 25.59, 85.14], ['Guwahati, Assam', 26.14, 91.74], ['Raipur, Chhattisgarh', 21.25, 81.63], ['Bilaspur, Chhattisgarh', 22.08, 82.14], ['Bhilai, Chhattisgarh', 21.19, 81.35], ['Korba, Chhattisgarh', 22.36, 82.73],
  ['Visakhapatnam, Andhra Pradesh', 17.69, 83.22], ['Vijayawada, Andhra Pradesh', 16.51, 80.65], ['Krishnapatnam, Andhra Pradesh', 14.25, 80.12],
  ['Hyderabad, Telangana', 17.39, 78.49], ['Ramagundam, Telangana', 18.76, 79.47], ['Warangal, Telangana', 17.97, 79.59],
  ['Chennai, Tamil Nadu', 13.08, 80.27], ['Ennore, Tamil Nadu', 13.21, 80.32], ['Coimbatore, Tamil Nadu', 11.02, 76.96], ['Thoothukudi, Tamil Nadu', 8.76, 78.13], ['Salem, Tamil Nadu', 11.66, 78.15],
  ['Bengaluru, Karnataka', 12.97, 77.59], ['Mangaluru, Karnataka', 12.91, 74.86], ['Ballari, Karnataka', 15.14, 76.92], ['Hubballi, Karnataka', 15.36, 75.12],
  ['Kochi, Kerala', 9.93, 76.27], ['Mormugao, Goa', 15.4, 73.8],
  ['Mumbai, Maharashtra', 19.08, 72.88], ['Navi Mumbai, Maharashtra', 19.03, 73.03], ['Pune, Maharashtra', 18.52, 73.86], ['Nagpur, Maharashtra', 21.15, 79.09], ['Nashik, Maharashtra', 20.0, 73.79], ['Chandrapur, Maharashtra', 19.96, 79.3],
  ['Ahmedabad, Gujarat', 23.02, 72.57], ['Surat, Gujarat', 21.17, 72.83], ['Vadodara, Gujarat', 22.31, 73.18], ['Mundra, Gujarat', 22.84, 69.72], ['Kandla, Gujarat', 23.03, 70.22], ['Rajkot, Gujarat', 22.3, 70.8], ['Hazira, Gujarat', 21.11, 72.65],
  ['Indore, Madhya Pradesh', 22.72, 75.86], ['Bhopal, Madhya Pradesh', 23.26, 77.41], ['Jabalpur, Madhya Pradesh', 23.18, 79.99], ['Singrauli, Madhya Pradesh', 24.2, 82.67],
  ['Jaipur, Rajasthan', 26.91, 75.79], ['Udaipur, Rajasthan', 24.59, 73.71], ['Jodhpur, Rajasthan', 26.24, 73.02], ['Kota, Rajasthan', 25.21, 75.86],
  ['Delhi', 28.61, 77.21], ['Gurugram, Haryana', 28.46, 77.03], ['Panipat, Haryana', 29.39, 76.96], ['Ludhiana, Punjab', 30.9, 75.86], ['Chandigarh', 30.73, 76.78],
  ['Kanpur, Uttar Pradesh', 26.45, 80.33], ['Lucknow, Uttar Pradesh', 26.85, 80.95], ['Varanasi, Uttar Pradesh', 25.32, 82.97], ['Noida, Uttar Pradesh', 28.54, 77.39], ['Agra, Uttar Pradesh', 27.18, 78.01],
  ['Haridwar, Uttarakhand', 29.95, 78.16], ['Baddi, Himachal Pradesh', 30.96, 76.79], ['Jammu, Jammu and Kashmir', 32.73, 74.86],
] as [string, number, number][]).map(([name, lat, lng]) => [name, { lat, lng }]));

const OLD_NAMES: Record<string, string> = {
  Bangalore: 'Bengaluru', Bombay: 'Mumbai', Calcutta: 'Kolkata', Madras: 'Chennai', Vizag: 'Visakhapatnam', Baroda: 'Vadodara', Mangalore: 'Mangaluru',
  Bellary: 'Ballari', Hubli: 'Hubballi', Cochin: 'Kochi', Gurgaon: 'Gurugram', Tuticorin: 'Thoothukudi', Benares: 'Varanasi',
};
/** Common places whose name, or old name, starts with the text. */
export function commonPlaces(text: string): PlaceSuggestion[] {
  const start = text.toLowerCase();
  if (start.length < 2) return [];
  const renamed = Object.entries(OLD_NAMES).filter(([old]) => old.toLowerCase().startsWith(start)).map(([, now]) => now);
  return Object.entries(PLACES).filter(([name]) => name.toLowerCase().startsWith(start) || renamed.includes(name.split(',')[0]!)).slice(0, 4)
    .map(([name, at]) => ({ title: name.split(',')[0]!, detail: name.split(', ')[1] ?? 'India', town: name, address: name, ...at }));
}

/** The centre of a common town, by its full name or an old name. */
export function commonTown(text: string): Point | null {
  const name = text.trim().toLowerCase();
  const now = Object.entries(OLD_NAMES).find(([old]) => old.toLowerCase() === name.split(',')[0]!.trim())?.[1].toLowerCase();
  return Object.entries(PLACES).find(([place]) => {
    const full = place.toLowerCase(), short = full.split(',')[0]!;
    return full === name || short === name || short === now;
  })?.[1] ?? null;
}

/** Straight-line distance. Never shown to people. */
export function distanceKm(a: Point, b: Point) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}

/** Turns the routing service's encoded road line (6 decimal places) into points. */
export function decodePath(path: string): [number, number][] {
  const points: [number, number][] = [];
  let i = 0, lat = 0, lng = 0;
  const next = () => {
    let shift = 0, value = 0, byte: number;
    do { byte = path.charCodeAt(i++) - 63; value |= (byte & 31) << shift; shift += 5; } while (byte >= 32);
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (i < path.length) { lat += next(); lng += next(); points.push([lat / 1e6, lng / 1e6]); }
  return points;
}

/** Asks the browser for the device's position. `exact` uses GPS and a fresh reading. */
export function currentPosition(exact = false): Promise<Point & { accuracy_m: number }> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext || !navigator.geolocation) {
      reject(new Error('Location only works on a secure (https) address.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy_m: coords.accuracy }),
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED
        ? 'Location is blocked. Allow it in your browser settings, then try again.'
        : 'Could not find your location. Please try again.')),
      { enableHighAccuracy: exact, timeout: 15_000, maximumAge: exact ? 5000 : 60_000 },
    );
  });
}

const at = (p: Point) => `${p.lat},${p.lng}`;
/** Google Maps directions. Without a start, Maps uses the person's own location. */
export const directionsUrl = (to: Point, from?: Point) =>
  `https://www.google.com/maps/dir/?api=1&destination=${at(to)}${from ? `&origin=${at(from)}` : ''}`;
