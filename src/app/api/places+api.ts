import { lookup } from '../../lib/lookup';
import type { Place } from '../../lib/types';

// Map data comes from OpenStreetMap. Free, no key, and busy at times, so: several mirrors, then a cache.
const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const HEADERS = { 'User-Agent': 'expo-app-dev/1.0' };
const HOUR = 3_600_000;
type Cache = Map<string, { at: number; places: Omit<Place, 'meters'>[] }>;
// On globalThis because the dev server reloads this module for every request.
const shared = globalThis as typeof globalThis & { __spots?: Cache };
const cache: Cache = (shared.__spots ??= new Map());

const fail = (status: number, message: string) => Response.json({ message }, { status });

/** When a place lists no cuisine, its name often gives it away. */
const NAME_HINTS: [RegExp, string][] = [
  [/dosa|idli|idly|darshini|udupi|tiffin|sagar|andhra|chettinad|kerala|malabar|thatte/i, 'south_indian'],
  [/pani ?puri|paani ?puri|chaat|bhel|pav ?bhaji|vada ?pav/i, 'chaat'],
  [/punjab|dhaba|tandoor|tadka|paratha|kebab|kabab|biryani|mughal/i, 'north_indian'],
  [/pizza/i, 'pizza'],
  [/burger/i, 'burger'],
  [/sushi|ramen|izakaya/i, 'japanese'],
  [/taco|burrito|taqueria/i, 'mexican'],
  [/noodle|wok|chinese|momo|dim ?sum/i, 'chinese'],
  [/\bthai\b/i, 'thai'],
  [/\bpho\b|banh/i, 'vietnamese'],
  [/shawarma|falafel|hummus|arabian/i, 'arab'],
  [/salad|greens|healthy|poke/i, 'salad'],
  [/juice|smoothie/i, 'juice'],
  [/coffee|espresso|roaster|caf[eé]/i, 'coffee_shop'],
  [/trattoria|osteria|pasta/i, 'italian'],
];

/** Labels too broad to guess a menu from. A clear name beats them. */
const BROAD = new Set(['indian', 'regional', 'asian', 'international', 'local']);

/** Google place types worth looking at, and the menu each maps to. */
const GOOGLE_TYPES = ['restaurant', 'cafe', 'coffee_shop', 'fast_food_restaurant', 'meal_takeaway', 'juice_shop', 'food_court', 'vegetarian_restaurant', 'vegan_restaurant', 'salad_shop', 'sandwich_shop'];
const FROM_GOOGLE: Record<string, string> = {
  indian_restaurant: 'indian', south_indian_restaurant: 'south_indian', north_indian_restaurant: 'north_indian', chinese_restaurant: 'chinese', thai_restaurant: 'thai', vietnamese_restaurant: 'vietnamese', japanese_restaurant: 'japanese',
  sushi_restaurant: 'japanese', ramen_restaurant: 'japanese', korean_restaurant: 'korean', pizza_restaurant: 'pizza', italian_restaurant: 'italian',
  mexican_restaurant: 'mexican', middle_eastern_restaurant: 'arab', lebanese_restaurant: 'arab', turkish_restaurant: 'arab', mediterranean_restaurant: 'mediterranean',
  greek_restaurant: 'mediterranean', hamburger_restaurant: 'burger', american_restaurant: 'burger', fast_food_restaurant: 'burger', salad_shop: 'salad',
  juice_shop: 'juice', cafe: 'coffee_shop', coffee_shop: 'coffee_shop', breakfast_restaurant: 'coffee_shop', sandwich_shop: 'coffee_shop', bakery: 'coffee_shop',
  african_restaurant: 'ethiopian', vegan_restaurant: 'salad', asian_restaurant: 'asian', chicken_restaurant: 'chicken', hot_dog_restaurant: 'burger', snack_bar: 'coffee_shop',
};
/** Google tags that say little about the food: a clear name or a sharper tag beats them. */
const LOOSE = new Set(['restaurant', 'fast_food_restaurant', 'meal_takeaway', 'cafe', 'coffee_shop', 'breakfast_restaurant', 'snack_bar', 'american_restaurant', 'asian_restaurant', 'indian_restaurant', 'bakery', 'sandwich_shop']);
const PRICE: Record<string, 1 | 2 | 3 | 4> = { PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 };
const FIELDS = ['id', 'displayName', 'location', 'types', 'primaryType', 'rating', 'userRatingCount', 'currentOpeningHours.openNow', 'priceLevel', 'photos', 'shortFormattedAddress', 'googleMapsUri', 'websiteUri', 'servesVegetarianFood', 'generativeSummary', 'editorialSummary'].map((f) => `places.${f}`).join(',');
/** Photos for the closest few only: each one is a request, and the free Demo Key allows 100 a day. */
const PHOTOS = 6;

type GooglePlace = {
  id: string; displayName?: { text: string }; location: { latitude: number; longitude: number }; types?: string[]; primaryType?: string;
  rating?: number; userRatingCount?: number; currentOpeningHours?: { openNow?: boolean }; priceLevel?: string; shortFormattedAddress?: string;
  googleMapsUri?: string; websiteUri?: string; servesVegetarianFood?: boolean;
  generativeSummary?: { overview?: { text?: string } }; editorialSummary?: { text?: string };
  photos?: { name: string; authorAttributions?: { displayName?: string }[] }[];
};

async function photoOf(key: string, p: GooglePlace) {
  const ph = p.photos?.[0];
  if (!ph) return undefined;
  try {
    // The server asks for the picture's address, so the key never reaches the phone.
    const res = await fetch(`https://places.googleapis.com/v1/${ph.name}/media?maxWidthPx=640&skipHttpRedirect=true`, { headers: { 'X-Goog-Api-Key': key }, signal: AbortSignal.timeout(6_000) });
    if (!res.ok) return undefined;
    const { photoUri } = (await res.json()) as { photoUri?: string };
    return photoUri ? { url: photoUri, by: ph.authorAttributions?.[0]?.displayName } : undefined;
  } catch {
    return undefined;
  }
}

async function loadGoogle(key: string, lat: number, lon: number, radius: number): Promise<Omit<Place, 'meters'>[]> {
  const ck = `g:${lat},${lon},${radius}`;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < HOUR) return hit.places; // photo addresses expire, so not for long
  const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS },
    body: JSON.stringify({ includedTypes: GOOGLE_TYPES, maxResultCount: 20, rankPreference: 'DISTANCE', locationRestriction: { circle: { center: { latitude: lat, longitude: lon }, radius } } }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`google ${res.status} ${(await res.text()).slice(0, 200)}`);
  const found = ((await res.json()) as { places?: GooglePlace[] }).places ?? [];
  const photos = await Promise.all(found.map((p, i) => (i < PHOTOS ? photoOf(key, p) : Promise.resolve(undefined))));
  const places = found.map((p, i) => {
    const name = p.displayName?.text ?? 'A place to eat';
    const tags = [p.primaryType, ...(p.types ?? [])].filter((t): t is string => !!t && !!FROM_GOOGLE[t]);
    const sharp = [...new Set(tags.filter((t) => !LOOSE.has(t)).map((t) => FROM_GOOGLE[t]))];
    const loose = [...new Set(tags.filter((t) => LOOSE.has(t)).map((t) => FROM_GOOGLE[t]))];
    const hint = NAME_HINTS.find(([re]) => re.test(name))?.[1];
    // A sharp tag ("south_indian_restaurant") first, then the name ("Paani Puri and Momos"), then loose tags.
    const listed = sharp.length ? sharp : hint ? [hint] : loose;
    const vague = listed.every((c) => BROAD.has(c));
    const veg = p.types?.includes('vegetarian_restaurant') || p.types?.includes('vegan_restaurant');
    return {
      id: `g/${p.id}`,
      name,
      lat: p.location.latitude,
      lon: p.location.longitude,
      kind: p.types?.includes('cafe') || p.types?.includes('coffee_shop') ? 'cafe' : p.types?.includes('fast_food_restaurant') ? 'fast_food' : 'restaurant',
      cuisines: vague && hint ? [hint] : listed,
      guessed: !sharp.length && !!hint,
      diets: (veg ? { vegetarian: 'only' } : p.servesVegetarianFood ? { vegetarian: 'yes' } : {}) as Record<string, string>,
      street: p.shortFormattedAddress,
      website: p.websiteUri,
      rating: p.rating,
      ratings: p.userRatingCount,
      openNow: p.currentOpeningHours?.openNow,
      price: p.priceLevel ? PRICE[p.priceLevel] : undefined,
      photo: photos[i],
      mapsUrl: p.googleMapsUri,
      summary: p.editorialSummary?.text ? { text: p.editorialSummary.text, ai: false } : p.generativeSummary?.overview?.text ? { text: p.generativeSummary.overview.text, ai: true } : undefined,
      source: 'google' as const,
    };
  });
  if (cache.size > 200) cache.clear();
  cache.set(ck, { at: Date.now(), places });
  return places;
}

type Element = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags: Record<string, string> };

async function ask(url: string, query: string, wait: number, stop: AbortSignal): Promise<Element[]> {
  await new Promise((r) => setTimeout(r, wait));
  stop.throwIfAborted();
  // A struggling mirror can answer 200 with an HTML error page, so only real JSON with elements counts.
  const res = await fetch(url, { method: 'POST', headers: HEADERS, body: new URLSearchParams({ data: query }), signal: stop });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  const body = (await res.json()) as { elements: Element[]; remark?: string };
  if (!Array.isArray(body.elements) || body.remark?.includes('error')) throw new Error(body.remark);
  return body.elements;
}

async function persist(url: string, query: string, wait: number, stop: AbortSignal) {
  try {
    return await ask(url, query, wait, stop);
  } catch {
    return ask(url, query, 2000, stop);
  }
}

const meters = (aLat: number, aLon: number, bLat: number, bLon: number) => {
  const r = Math.PI / 180;
  const x = (bLon - aLon) * r * Math.cos(((aLat + bLat) / 2) * r);
  const y = (bLat - aLat) * r;
  return Math.round(Math.hypot(x, y) * 6_371_000);
};

async function load(lat: number, lon: number, radius: number) {
  const key = `${lat},${lon},${radius}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 6 * HOUR) return hit.places;

  const query = `[out:json][timeout:25];nw(around:${radius},${lat},${lon})[amenity~"^(restaurant|cafe|fast_food|juice_bar|food_court)$"][name];out center tags 600;`;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 45_000);
  try {
    const found = await Promise.any(MIRRORS.map((m, i) => persist(m, query, i * 600, stop.signal)));
    const places = found.flatMap((e) => {
      const at = e.center ?? (e.lat !== undefined && e.lon !== undefined ? { lat: e.lat, lon: e.lon } : null);
      const t = e.tags;
      if (!at) return [];
      const listed = (t.cuisine ?? '').split(';').map((c) => c.trim().toLowerCase().replace(/[ -]/g, '_')).filter(Boolean);
      const name = t['name:en'] ?? t.name;
      const hint = NAME_HINTS.find(([re]) => re.test(name))?.[1];
      const vague = listed.every((c) => BROAD.has(c));
      return [
        {
          id: `${e.type}/${e.id}`,
          name,
          lat: at.lat,
          lon: at.lon,
          kind: t.amenity,
          cuisines: vague && hint ? [hint] : listed,
          guessed: vague && !!hint,
          diets: Object.fromEntries(Object.entries(t).filter(([k]) => k.startsWith('diet:')).map(([k, v]) => [k.slice(5), v])),
          hours: t.opening_hours,
          street: t['addr:street'],
          website: [t['website:menu'], t.website, t['contact:website']].find((u) => /^https?:\/\//.test(u ?? '')),
          source: 'osm' as const,
        },
      ];
    });
    if (cache.size > 200) cache.clear();
    cache.set(key, { at: Date.now(), places });
    return places;
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
}

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const area = q.get('area')?.trim().slice(0, 120);
  let lat = q.has('lat') ? Number(q.get('lat')) : NaN;
  let lon = q.has('lon') ? Number(q.get('lon')) : NaN;
  let label = '';

  if (q.get('label')) label = q.get('label')!.slice(0, 120);
  if (area && !(Math.abs(lat) <= 90)) {
    const [hit] = await lookup(area).catch(() => []);
    if (!hit) return fail(404, `I could not find "${area}" on the map. Try a nearby town or add the district.`);
    lat = hit.lat;
    lon = hit.lon;
    label = hit.label;
  }
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return fail(400, 'I need a location first.');

  // About 10 m: what is truly closest to you. The exact spot never leaves this server.
  const rLat = Number(lat.toFixed(4));
  const rLon = Number(lon.toFixed(4));
  // With a Google key, Google Maps first (photos, ratings, open now). OpenStreetMap stays as the backup.
  const key = process.env.GOOGLE_MAPS_KEY;
  let found: Omit<Place, 'meters'>[] | null = null;
  if (key) {
    try {
      found = await loadGoogle(key, rLat, rLon, 1200);
      if (found.length < 6) found = await loadGoogle(key, rLat, rLon, 3000);
    } catch (e) {
      console.error('google places failed', String(e).slice(0, 200));
    }
  }
  try {
    if (!found?.length) {
      found = await load(rLat, rLon, 1000);
      if (found.length < 8) found = await load(rLat, rLon, 3000);
    }
    const places = found!.map((p) => ({ ...p, meters: meters(lat, lon, p.lat, p.lon) })).sort((a, b) => a.meters - b.meters);
    return Response.json({ lat, lon, label, places });
  } catch (e) {
    console.error('places failed', e);
    return fail(504, 'The map is busy right now. Try again in a minute.');
  }
}
