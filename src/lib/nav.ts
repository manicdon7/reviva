import type { Href } from 'expo-router';

/**
 * A route built from data (an id, a tag, a username). Expo Router's typed routes only know the routes it
 * generated types for, so a path made at runtime is cast here once instead of at every call.
 */
export const href = (path: string) => path as Href;
