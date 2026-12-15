import { lookup } from '../../lib/lookup';

/** Suggestions while someone types an area: towns, localities, districts. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const words = q.get('q')?.trim().slice(0, 80) ?? '';
  if (words.length < 2) return Response.json({ spots: [] });
  const lat = Number(q.get('lat'));
  const lon = Number(q.get('lon'));
  const near = q.has('lat') && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : undefined;
  return Response.json({ spots: await lookup(words, near) });
}
