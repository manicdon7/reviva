import { extractTags, normaliseTag, type PersonResult } from '@shared/api';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { search } from '@/lib/api';
import { getCoords } from '@/lib/location';
import { space } from '@/theme';
import { Chip } from './Chip';
import { Field } from './Field';
import { Section } from './Screen';
import { T } from './Text';

export type Tagged = { id: string; name: string; username: string | null };

/** A place name for the photo: "Marina Beach". Only the name is shown on the post, never the position. */
export function PlaceField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [finding, setFinding] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // Name the area the person is in (a suburb or city), from the position the phone already has.
  const useMyArea = async () => {
    setFinding(true);
    setNote(null);
    try {
      const at = await getCoords(false);
      if (!at) return setNote('Allow location to find your area, or type a place.');
      const [place] = await Location.reverseGeocodeAsync({ latitude: at.lat, longitude: at.lng });
      const name = [place?.district ?? place?.subregion, place?.city].filter(Boolean).join(', ');
      if (name) onChange(name.slice(0, 60));
      else setNote('We could not name this area. Type a place instead.');
    } catch {
      setNote('We could not find your area. Type a place instead.');
    } finally {
      setFinding(false);
    }
  };

  return (
    <Section title="Add a place (optional)">
      <Field
        placeholder="Marina Beach, Anna Nagar Tower Park…"
        value={value}
        onChangeText={onChange}
        maxLength={60}
        accessibilityLabel="Place"
        hint={note ?? 'Only the name shows on your post.'}
      />
      <View style={styles.row}>
        <Chip icon="map-pin" onPress={useMyArea}>
          {finding ? 'Finding…' : 'Use my area'}
        </Chip>
        {value ? (
          <Chip icon="x" onPress={() => onChange('')}>
            Clear
          </Chip>
        ) : null}
      </View>
    </Section>
  );
}

/** Hashtags: the ones typed in the caption count automatically, and more can be added here. */
export function TagsField({
  caption,
  tags,
  onChange,
}: {
  caption: string;
  tags: string[];
  onChange: (t: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const fromCaption = extractTags(caption);

  const add = () => {
    const parts = draft
      .split(/[\s,]+/)
      .map(normaliseTag)
      .filter((t): t is string => !!t);
    if (parts.length) onChange([...new Set([...tags, ...parts])].slice(0, 10));
    setDraft('');
  };

  return (
    <Section title="Tags (optional)">
      <Field
        placeholder="sunrise, beginner, morning"
        value={draft}
        onChangeText={(t) => (t.endsWith(',') || t.endsWith(' ') ? (setDraft(t), add()) : setDraft(t))}
        onSubmitEditing={add}
        returnKeyType="done"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={30}
        accessibilityLabel="Add a tag"
        hint="Press space or comma to add. Anything you write as #tag in the caption counts too."
      />
      <View style={styles.row}>
        {[
          ...fromCaption.filter((t) => !tags.includes(t)).map((t) => ({ t, fixed: true })),
          ...tags.map((t) => ({ t, fixed: false })),
        ].map(({ t, fixed }) => (
          <Chip
            key={`${fixed}-${t}`}
            tone={fixed ? 'tag' : 'plain'}
            icon={fixed ? undefined : 'x'}
            onPress={fixed ? undefined : () => onChange(tags.filter((x) => x !== t))}
          >
            {`#${t}`}
          </Chip>
        ))}
      </View>
    </Section>
  );
}

/** Tag people in the photo: search by @username or name. They are told when the post is public. */
export function TagPeopleField({ tagged, onChange }: { tagged: Tagged[]; onChange: (t: Tagged[]) => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PersonResult[]>([]);

  const active = query.trim().length >= 2;
  useEffect(() => {
    if (!active) return;
    const q = query.trim();
    const timer = setTimeout(() => {
      search(q)
        .then((r) => setResults(r.people.filter((p) => !tagged.some((t) => t.id === p.id)).slice(0, 5)))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, tagged, active]);

  return (
    <Section title="Tag people (optional)">
      <Field
        placeholder="Search by @username or name"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="Tag people"
      />
      {(active ? results : []).map((p) => (
        <Chip
          key={p.id}
          icon="user-plus"
          onPress={() => {
            onChange([...tagged, { id: p.id, name: p.name, username: p.username }].slice(0, 10));
            setQuery('');
          }}
        >
          {p.username ? `@${p.username} · ${p.name}` : p.name}
        </Chip>
      ))}
      {tagged.length ? (
        <View style={styles.row}>
          {tagged.map((t) => (
            <Chip key={t.id} icon="x" onPress={() => onChange(tagged.filter((x) => x.id !== t.id))}>
              {t.username ? `@${t.username}` : t.name}
            </Chip>
          ))}
        </View>
      ) : (
        <T v="caption" color="inkMuted">
          Friends you tag get a notification.
        </T>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] } });
