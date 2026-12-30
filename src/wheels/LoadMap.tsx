'use client';

import { useState } from 'react';
import GoogleMap from './GoogleMap';
import type { Point } from './places';
import StreetMap from './StreetMap';

/** A `moving` pin changes its place without moving the map, so people can look around. */
export interface MapPin { at: Point; label: string; color: string; moving?: boolean }
/** The map is centred again only when this changes. */
export const viewOf = (d: { pins: MapPin[]; path: string | null }) => JSON.stringify([d.path?.length, d.pins.map((p) => (p.moving ? 'moving' : p.at))]);
/** Shows pins and, if given, the encoded road between them. With onPick, tapping the map reports that spot. */
export interface MapProps { pins: MapPin[]; label: string; path?: string | null; maxZoom?: number; onPick?: (p: Point) => void }

/** A browser key, which visitors can see. In Google Cloud it must be limited to this website and to the Maps JavaScript API. */
const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY?.trim();

/** Google Maps if there is a key that works, otherwise OpenStreetMap. */
export default function LoadMap(props: MapProps) {
  const [failed, setFailed] = useState(false);
  return KEY && !failed ? <GoogleMap apiKey={KEY} onFail={() => setFailed(true)} {...props} /> : <StreetMap {...props} />;
}
