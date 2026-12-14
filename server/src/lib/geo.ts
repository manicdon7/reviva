import type { Coords } from '../../../shared/api.js';

export type GeoPoint = { type: 'Point'; coordinates: [lng: number, lat: number] };

/** Rounds to about 1 km so exact homes are never stored. */
export function toPoint(c: Coords, round = true): GeoPoint {
  const r = (n: number) => (round ? Math.round(n * 100) / 100 : n);
  return { type: 'Point', coordinates: [r(c.lng), r(c.lat)] };
}

export function fromPoint(p: GeoPoint): Coords {
  return { lng: p.coordinates[0], lat: p.coordinates[1] };
}

export const metresToKm = (m: number) => Math.round(m / 100) / 10;
