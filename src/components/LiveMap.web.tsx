import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { bloom } from '../lib/shapes';
import { C } from '../theme';
import type { LiveMapProps } from './LiveMap';
import { Txt } from './ui';

export const LIVE_MAP = true;

/* eslint-disable @typescript-eslint/no-explicit-any */
type G = any;
declare global {
  interface Window {
    google?: G;
    pistaMapsReady?: () => void;
  }
}

let loading: Promise<G> | undefined;
const loadGoogle = (key: string) =>
  (loading ??= new Promise<G>((ok, no) => {
    if (window.google?.maps?.Map) return ok(window.google);
    window.pistaMapsReady = () => ok(window.google);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&callback=pistaMapsReady`;
    s.async = true;
    s.onerror = () => {
      loading = undefined;
      no(new Error('Google Maps did not load'));
    };
    document.head.appendChild(s);
  }));

/** Google's map, repainted in Pista's paper colours: pale greens, white streets, sky water, no shop clutter. */
const STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#FBF8EF' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: C.inkSoft }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: C.paper }, { weight: 3 }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: C.pistaPale }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', stylers: [{ visibility: 'on' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: C.pistaPale }] },
  { featureType: 'poi.park', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: C.paper }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#EDE4F7' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#FFE3A3' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#FFD47A' }] },
  { featureType: 'road.local', elementType: 'labels', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: C.sky }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: C.cobalt }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: C.lilacPale }] },
];

const svg = (s: string) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(s)}`;
const PETALS = bloom(8, 0.12);
/** The same cut-paper flower badges as the rest of the app, numbered. */
const badge = (n: number, on: boolean) =>
  svg(`<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="4 4 92 92"><path d="${PETALS}" fill="${on ? C.guava : C.cobalt}" stroke="${C.paper}" stroke-width="5"/><text x="50" y="62" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="800" font-size="34" fill="${on ? C.ink : C.paper}">${n}</text></svg>`);
/** You: Pista's green eye, looking up. Drag it if the phone got your spot wrong. */
const EYE = svg(`<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="${C.pista}" stroke="${C.paper}" stroke-width="3"/><circle cx="32" cy="32" r="19" fill="${C.paper}"/><circle cx="32" cy="28" r="10" fill="${C.ink}"/></svg>`);

/** A live, pannable Google map in the app's own colours, with your spot and the numbered places on it. */
export function LiveMap({ width, height, apiKey, here, spots, picked, onPick, onMove }: LiveMapProps) {
  const box = useRef<G>(null);
  const map = useRef<G>(null);
  const you = useRef<G>(null);
  const pins = useRef<G[]>([]);
  const [failed, setFailed] = useState(false);
  const move = useRef(onMove);
  const pick = useRef(onPick);
  move.current = onMove;
  pick.current = onPick;

  // Make the map once.
  useEffect(() => {
    let gone = false;
    loadGoogle(apiKey)
      .then((g) => {
        if (gone || !box.current) return;
        const m = new g.maps.Map(box.current as unknown as HTMLElement, {
          center: { lat: here.lat, lng: here.lon },
          zoom: 16,
          styles: STYLE,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: 'cooperative',
          backgroundColor: '#FBF8EF',
        });
        const me = new g.maps.Marker({ map: m, draggable: true, zIndex: 999, title: 'You are here. Drag to move.', icon: { url: EYE, anchor: new g.maps.Point(26, 26) } });
        me.addListener('dragend', (e: G) => move.current({ lat: e.latLng.lat(), lon: e.latLng.lng() }));
        m.addListener('click', (e: G) => {
          me.setPosition(e.latLng);
          move.current({ lat: e.latLng.lat(), lon: e.latLng.lng() });
        });
        map.current = m;
        you.current = me;
        setReady((n) => n + 1);
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);
  const [ready, setReady] = useState(0);

  // Your spot and the places: redraw when the search changes, and fit them all in view.
  useEffect(() => {
    const g = window.google;
    const m = map.current;
    if (!g || !m) return;
    you.current.setPosition({ lat: here.lat, lng: here.lon });
    pins.current.forEach((p) => p.setMap(null));
    const bounds = new g.maps.LatLngBounds({ lat: here.lat, lng: here.lon });
    pins.current = spots.map((s, i) => {
      bounds.extend({ lat: s.lat, lng: s.lon });
      const p = new g.maps.Marker({ map: m, position: { lat: s.lat, lng: s.lon }, title: `${i + 1}, ${s.name}`, zIndex: 10 + spots.length - i, icon: { url: badge(i + 1, false), anchor: new g.maps.Point(22, 22) } });
      p.addListener('click', () => pick.current(s.id));
      return p;
    });
    if (spots.length) m.fitBounds(bounds, 36);
    else m.setCenter({ lat: here.lat, lng: here.lon });
  }, [ready, here.lat, here.lon, spots]);

  // The picked place turns pink and comes to the front.
  useEffect(() => {
    const g = window.google;
    if (!g) return;
    spots.forEach((s, i) => {
      const p = pins.current[i];
      if (!p) return;
      const on = s.id === picked;
      p.setIcon({ url: badge(i + 1, on), anchor: new g.maps.Point(22, 22) });
      p.setZIndex(on ? 900 : 10 + spots.length - i);
      if (on) map.current?.panTo({ lat: s.lat, lng: s.lon });
    });
  }, [picked, spots, ready]);

  if (failed)
    return (
      <View style={{ width, height, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Txt v="small">The Google map did not load. The list below still works.</Txt>
      </View>
    );
  return <View ref={box} accessibilityLabel="Map of you and the places nearby" style={{ width, height, backgroundColor: '#FBF8EF' }} />;
}
