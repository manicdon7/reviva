import { useEffect, useState } from 'react';
import { getActivities } from './api';
import { SUGGESTED_ACTIVITIES } from './activities';

let cache: { names: string[]; at: number } | null = null;
const TTL_MS = 5 * 60 * 1000;

/** Activities people follow (most popular first), for filters and pickers. Falls back to the suggestions. */
export function useActivities(): string[] {
  const [names, setNames] = useState<string[]>(cache?.names ?? [...SUGGESTED_ACTIVITIES]);
  useEffect(() => {
    if (cache && Date.now() - cache.at < TTL_MS) return;
    let live = true;
    getActivities()
      .then((list) => {
        cache = { names: list.map((a) => a.name), at: Date.now() };
        if (live) setNames(cache.names);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return names;
}

/** Forget the list, so a newly added activity shows up straight away. */
export function refreshActivities() {
  cache = null;
}
