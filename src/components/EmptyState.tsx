import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { space } from '@/theme';
import type { IconName } from './Icon';
import { Illustration, type Scene } from './Illustration';
import { FadeIn } from './motion';
import { T } from './Text';

const SCENE_FOR_ICON: Partial<Record<IconName, Scene>> = {
  camera: 'camera',
  users: 'friends',
  'map-pin': 'map',
  trophy: 'trophy',
  'message-circle': 'chat',
  save: 'bookmark',
  bell: 'bell',
  respect: 'bell',
  search: 'search',
  compass: 'search',
};

/** A small brand scene, the result in one line, then a nudge toward the next step. */
export function EmptyState({
  icon,
  scene,
  title,
  body,
  action,
}: {
  icon: IconName;
  /** The illustration; picked from the icon when left out. */
  scene?: Scene;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <FadeIn style={styles.wrap}>
      <Illustration scene={scene ?? SCENE_FOR_ICON[icon] ?? 'trail'} size={150} />
      <T v="title" style={[styles.center, styles.title]}>
        {title}
      </T>
      {body ? (
        <T v="body-sm" color="inkMuted" style={styles.center}>
          {body}
        </T>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space[2], paddingVertical: space[6], paddingHorizontal: space[5] },
  title: { marginTop: space[2] },
  action: { marginTop: space[3] },
  center: { textAlign: 'center', maxWidth: 320 },
});
