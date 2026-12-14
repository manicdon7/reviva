import * as Location from 'expo-location';
import type { Coords } from '@shared/api';
import { setMyLocation } from './api';

export type { Coords };

// Chennai city centre, used when location is off.
export const CHENNAI: Coords = { lat: 13.0827, lng: 80.2707 };

/** Current position rounded to about 1 km, or null if the person said no. Saves it for Nearby. */
export async function getCoords(save = true): Promise<Coords | null> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) return null;
  const last = await Location.getLastKnownPositionAsync();
  const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  const coords = {
    lat: Math.round(pos.coords.latitude * 100) / 100,
    lng: Math.round(pos.coords.longitude * 100) / 100,
  };
  if (save) await setMyLocation(coords).catch(() => {});
  return coords;
}
