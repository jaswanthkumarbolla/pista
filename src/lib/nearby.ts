import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

import type { Dish } from './dishes';
import type { Menu, Place, Profile } from './types';

export type Found = { lat: number; lon: number; label: string; places: Place[] };
export class NearbyError extends Error {}

const KEY = 'pista.places.v2';
const DAY = 86_400_000;
const KEEP = 7 * DAY;
type Kept = Found & { at: number; area?: string };

const readKept = async (): Promise<Kept[]> => JSON.parse((await AsyncStorage.getItem(KEY).catch(() => null)) ?? '[]');

const gap = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.hypot((a.lat - b.lat) * 111_000, (a.lon - b.lon) * 111_000 * Math.cos((a.lat * Math.PI) / 180));

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch (e) {
    if (init?.signal?.aborted) throw e;
    throw new NearbyError('No connection to the server. Check your internet and try again.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new NearbyError(body?.message ?? 'The server did not answer properly. Try again.');
  return body as T;
}

/** Map data changes slowly and the free map server can be slow, so recent searches are kept on the phone. */
export type Where = { area: string } | { lat: number; lon: number; label?: string };

export async function findPlaces(where: Where, signal: AbortSignal): Promise<Found> {
  const kept = (await readKept()).filter((k) => Date.now() - k.at < KEEP);
  const area = 'area' in where ? where.area.trim().toLowerCase() : undefined;
  const near = (k: Kept, m: number) => ('area' in where ? k.area === area : gap(k, where) < m);
  const hit = kept.find((k) => Date.now() - k.at < DAY && near(k, 40));
  if (hit) return hit;
  const query = 'area' in where ? `area=${encodeURIComponent(where.area)}` : `lat=${where.lat.toFixed(5)}&lon=${where.lon.toFixed(5)}${where.label ? `&label=${encodeURIComponent(where.label)}` : ''}`;
  let found: Found;
  try {
    found = await call<Found>(`/api/places?${query}`, { signal });
  } catch (e) {
    // Map server down? Places from earlier this week, close to here, beat an error screen.
    const old = signal.aborted ? undefined : kept.find((k) => near(k, 600));
    if (old) return old;
    throw e;
  }
  if (found.places.length)
    AsyncStorage.setItem(KEY, JSON.stringify([{ ...found, at: Date.now(), area }, ...kept].slice(0, 6))).catch(() => {});
  return found;
}

/** Your phone's own GPS fix, the precise one, like Google's "near me". */
export async function whereAmI() {
  if (!locationWorks()) throw new NearbyError(INSECURE);
  const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 50 }).catch(() => null);
  const at = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
  return { lat: at.coords.latitude, lon: at.coords.longitude };
}

/** Browsers share location only on https pages. On a plain http link (a phone on the dev server) it can never work. */
export const locationWorks = () => Platform.OS !== 'web' || typeof window === 'undefined' || window.isSecureContext !== false;
export const INSECURE = 'Your browser shares location only on a secure https link, and this one is plain http. Type your area for now, then drag the pin on the map to where you are.';

export type Suggestion = { label: string; lat: number; lon: number; kind: string };

/** Towns, localities and districts matching what was typed so far. */
export async function suggest(q: string, near: { lat: number; lon: number } | undefined, signal: AbortSignal): Promise<Suggestion[]> {
  const bias = near ? `&lat=${near.lat.toFixed(2)}&lon=${near.lon.toFixed(2)}` : '';
  const { spots } = await call<{ spots: Suggestion[] }>(`/api/where?q=${encodeURIComponent(q)}${bias}`, { signal });
  return spots;
}

let mapKey: Promise<string | null> | undefined;
/** The key for the live Google map, if the server has one. Asked for once. */
export const googleMapKey = () =>
  (mapKey ??= fetch('/api/map-key')
    .then((r) => (r.ok ? r.json() : null))
    .then((b) => (b?.key as string) ?? null)
    .catch(() => null));

/** Their real menu: from their website, or from a photo of the menu (base64 JPEG) taken at the counter. */
export const readMenu = (p: Place, area: string, who: Profile, budget: number, proteinLeft: number, photo?: string) =>
  call<Menu>('/api/menu', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      place: { name: p.name, street: p.street, area: area || undefined, website: p.website },
      eater: { diet: who.diet, avoid: who.avoid, budget, proteinLeft },
      image: photo ? { data: photo, mediaType: 'image/jpeg' } : undefined,
    }),
  });

export type { Dish };
