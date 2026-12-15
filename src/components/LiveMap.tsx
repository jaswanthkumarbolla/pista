import type { Spot } from '../lib/dishes';

export type LiveMapProps = {
  width: number;
  height: number;
  apiKey: string;
  here: { lat: number; lon: number };
  spots: Spot[];
  picked: string | null;
  onPick: (id: string) => void;
  onMove: (to: { lat: number; lon: number }) => void;
};

/** The live Google map runs in the browser only; the phone app keeps the paper map (see LiveMap.web.tsx). */
export const LIVE_MAP = false;
export function LiveMap(_: LiveMapProps) {
  return null;
}
