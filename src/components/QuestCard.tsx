import { Pressable, StyleSheet, View } from 'react-native';
import type { QuestType } from '@shared/api';
import { radius, space, useTheme } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Icon, type IconName } from './Icon';
import { T } from './Text';

const TYPE_LABEL: Record<QuestType, string> = { daily: 'Daily', weekly: 'Weekly', stretch: 'Stretch' };
const TYPE_TONE = { daily: 'cyan', weekly: 'lime', stretch: 'brand' } as const;

/** The main object on Today. The only card with shadow-card. Show at most 3. */
export function QuestCard({
  title,
  activity,
  type,
  icon = 'target',
  xp,
  progress,
  progressLabel,
  meta,
  accepted,
  completed,
  onAccept,
  onPress,
}: {
  title: string;
  activity: string;
  type: QuestType;
  icon?: IconName;
  xp?: number;
  progress?: number;
  progressLabel?: string;
  meta?: string;
  accepted?: boolean;
  completed?: boolean;
  onAccept?: () => void;
  onPress?: () => void;
}) {
  const { c, shadow } = useTheme();
  const tone = TYPE_TONE[type];
  const pct = Math.max(0, Math.min(1, progress ?? 0));
  const iconBg = tone === 'cyan' ? c.cyan : tone === 'lime' ? c.lime : c.brand;
  const iconFg = tone === 'brand' ? 'onBrand' : 'inkOnBright';

  return (
    // The details are one pressable area and the action button sits beside it: never a button in a button.
    <View style={[styles.card, shadow.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityHint={onPress ? 'Opens the quest' : undefined}
        style={styles.details}
      >
        <View style={styles.head}>
          <View style={[styles.icon, { backgroundColor: iconBg }]}>
            <Icon name={completed ? 'check' : icon} size={22} color={iconFg} />
          </View>
          <View style={styles.titles}>
            <T v="caption" color="inkMuted">
              {activity}
            </T>
            <T v="display-md">{title}</T>
          </View>
        </View>
        <View style={styles.tags}>
          <Chip tone={tone}>{TYPE_LABEL[type]}</Chip>
          {xp ? <Chip tone="soft" icon="zap">{`+${xp} XP`}</Chip> : null}
          {completed ? (
            <Chip tone="lime" icon="check">
              Done
            </Chip>
          ) : null}
        </View>
        {progress != null ? (
          <View
            style={[styles.track, { backgroundColor: c.surfaceSunk }]}
            accessibilityRole="progressbar"
            accessibilityLabel={progressLabel ?? 'Quest progress'}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
          >
            <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: c.brand }]} />
          </View>
        ) : null}
        {meta ? (
          <T v="body-sm" color="inkMuted">
            {meta}
          </T>
        ) : null}
      </Pressable>
      {onAccept && !completed ? (
        <Button block onPress={onAccept} disabled={accepted} icon={accepted ? 'check' : undefined}>
          {accepted ? 'Accepted' : 'Accept quest'}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space[4], gap: space[3] },
  details: { gap: space[3] },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  track: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
