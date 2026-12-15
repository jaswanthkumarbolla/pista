/** Server side: turns what someone typed ("Gajuwaka", "Anna Nagar, Chennai") into places on the map. */
export type Spot = { label: string; lat: number; lon: number; kind: string };

const HEADERS = { 'User-Agent': 'expo-app-dev/1.0' };
const memo = new Map<string, { at: number; spots: Spot[] }>();

type PhotonHit = { geometry: { coordinates: [number, number] }; properties: Record<string, string | undefined> };

/** Photon (OpenStreetMap data, free) handles half-typed words, towns inside districts, and localities. */
async function photon(q: string, near?: { lat: number; lon: number }): Promise<Spot[]> {
  const bias = near ? `&lat=${near.lat.toFixed(2)}&lon=${near.lon.toFixed(2)}` : '';
  const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lang=en${bias}`, { headers: HEADERS, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`photon ${res.status}`);
  const { features } = (await res.json()) as { features: PhotonHit[] };
  return features.map(({ geometry, properties: p }) => {
    const parts = [p.name, p.district !== p.name ? p.district : undefined, p.city ?? p.county, p.state, p.country === 'India' ? undefined : p.country];
    return {
      label: [...new Set(parts.filter((x): x is string => !!x))].join(', '),
      lat: geometry.coordinates[1],
      lon: geometry.coordinates[0],
      kind: p.type ?? p.osm_value ?? '',
    };
  });
}

async function nominatim(q: string): Promise<Spot[]> {
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(q)}`, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
  const hits = (await res.json()) as { lat: string; lon: string; display_name: string; type: string }[];
  return hits.map((h) => ({ label: h.display_name.split(', ').slice(0, 3).join(', '), lat: Number(h.lat), lon: Number(h.lon), kind: h.type }));
}

/** Places matching the words, nearest to `near` first when we know where someone is. Streets, areas, towns, districts. */
export async function lookup(q: string, near?: { lat: number; lon: number }): Promise<Spot[]> {
  const key = `${q.toLowerCase()}|${near ? `${near.lat.toFixed(1)},${near.lon.toFixed(1)}` : ''}`;
  const kept = memo.get(key);
  if (kept && Date.now() - kept.at < 86_400_000) return kept.spots;
  let spots: Spot[] = [];
  try {
    spots = await photon(q, near);
  } catch {
    spots = await nominatim(q).catch(() => []);
  }
  const seen = new Set<string>();
  spots = spots.filter((s) => s.label && !seen.has(s.label) && seen.add(s.label)).slice(0, 6);
  if (spots.length) memo.set(key, { at: Date.now(), spots });
  if (memo.size > 400) memo.delete(memo.keys().next().value!);
  return spots;
}
