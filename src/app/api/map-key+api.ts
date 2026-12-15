/**
 * The Google Maps key for the map on the Eat out page (web only). A Maps JavaScript key is meant to sit in the
 * page, so it is handed out here rather than baked into the app. Lock it to your sites in Google Cloud before launch.
 */
export function GET() {
  const key = process.env.GOOGLE_MAPS_KEY;
  return key ? Response.json({ key }) : Response.json({ message: 'No map key' }, { status: 404 });
}
