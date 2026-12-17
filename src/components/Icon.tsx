import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { useTheme, type Colors } from '@/theme';

// Material Community Icons (Apache 2.0, bundled with Expo). Outline style everywhere except
// `flame`, the streak, which is solid. Names stay semantic so screens never use glyph names.
const GLYPHS = {
  flame: 'fire',
  zap: 'lightning-bolt',
  trophy: 'trophy-outline',
  swimming: 'swim',
  badminton: 'badminton',
  cycling: 'bike',
  running: 'run',
  drawing: 'palette-outline',
  gym: 'dumbbell',
  'map-pin': 'map-marker-outline',
  calendar: 'calendar-blank-outline',
  users: 'account-group-outline',
  'message-circle': 'message-outline',
  target: 'target',
  compass: 'compass-outline',
  user: 'account-outline',
  check: 'check',
  clock: 'clock-outline',
  camera: 'camera-outline',
  heart: 'heart-outline',
  'shield-check': 'shield-check-outline',
  plus: 'plus',
  house: 'home-outline',
  send: 'send',
  flag: 'flag-outline',
  ban: 'cancel',
  x: 'close',
  'chevron-left': 'chevron-left',
  settings: 'cog-outline',
  'log-out': 'logout',
  image: 'image-outline',
  bell: 'bell-outline',
  'circle-alert': 'alert-circle-outline',
  yoga: 'yoga',
  football: 'soccer',
  cricket: 'cricket',
  basketball: 'basketball',
  hiking: 'hiking',
  dance: 'dance-ballroom',
  meditation: 'meditation',
  reading: 'book-open-page-variant-outline',
  cooking: 'chef-hat',
  music: 'guitar-acoustic',
  writing: 'pencil-outline',
  tennis: 'tennis',
  skating: 'skateboarding',
  'martial-arts': 'karate',
  walking: 'walk',
  paddling: 'kayaking',
  trash: 'delete-outline',
  play: 'play',
  video: 'video-outline',
  edit: 'pencil-outline',
  undo: 'undo-variant',
  at: 'at',
  download: 'download-outline',
  search: 'magnify',
  comment: 'comment-outline',
  share: 'send-outline',
  save: 'bookmark-outline',
  'save-filled': 'bookmark',
  'heart-filled': 'heart',
  more: 'dots-horizontal',
  menu: 'menu',
  'plus-box': 'plus-box-outline',
  'plus-box-filled': 'plus-box',
  'house-filled': 'home',
  'map-pin-filled': 'map-marker',
  'user-filled': 'account',
  grid: 'view-grid-outline',
  'check-circle': 'check-circle',
  sparkles: 'star-four-points-outline',
  tune: 'tune-variant',
  chess: 'chess-pawn',
  code: 'code-tags',
  language: 'translate',
  plant: 'flower-outline',
  volunteer: 'hand-heart-outline',
  speaking: 'microphone-outline',
  bird: 'bird',
  boxing: 'boxing-glove',
  piano: 'piano',
  'table-tennis': 'table-tennis',
  volleyball: 'volleyball',
  brush: 'brush',
  journal: 'notebook-outline',
  food: 'food-variant',
  cake: 'cake-variant-outline',
  craft: 'needle',
  sunrise: 'weather-sunset-up',
  passport: 'passport',
  'compass-filled': 'compass',
  'users-filled': 'account-group',
  stamp: 'postage-stamp',
} as const satisfies Record<string, ComponentProps<typeof MaterialCommunityIcons>['name']>;

export type IconName = keyof typeof GLYPHS;

export function Icon({
  name,
  size = 20,
  color,
  label,
}: {
  name: IconName;
  size?: number;
  color?: keyof Colors;
  label?: string;
}) {
  const { c } = useTheme();
  const glyph = <MaterialCommunityIcons name={GLYPHS[name]} size={size} color={c[color ?? 'ink']} />;
  if (label) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={label}>
        {glyph}
      </View>
    );
  }
  // Decorative: hidden from screen readers on every platform (the glyph is a private-use character).
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {glyph}
    </View>
  );
}
