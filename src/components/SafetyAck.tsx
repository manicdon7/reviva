import { RISK_LABEL, UNIVERSAL_SAFETY, type Quest } from '@shared/api';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { space, useTheme } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { SwitchRow } from './Field';
import { Sheet } from './Sheet';
import { T } from './Text';

/**
 * "Accept the challenge, safely." Challenges that carry some risk (swimming, climbing, hiking...) show
 * their safety notes first and need an explicit yes. Returns `ask(quest)`, which resolves true only if
 * the person agreed, and the `sheet` element to render.
 */
export function useSafetyAck() {
  const [quest, setQuest] = useState<Quest | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const ask = useCallback((q: Quest) => {
    if (q.risk === 'low') return Promise.resolve(true);
    setQuest(q);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const finish = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setQuest(null);
  };

  const sheet = (
    <Sheet visible={!!quest} onClose={() => finish(false)}>
      {quest ? <Body quest={quest} onDone={finish} /> : null}
    </Sheet>
  );
  return { ask, sheet };
}

function Body({ quest, onDone }: { quest: Quest; onDone: (ok: boolean) => void }) {
  const { c } = useTheme();
  const [agreed, setAgreed] = useState(false);
  const tips = [...quest.safetyTips, ...UNIVERSAL_SAFETY];
  return (
    <View style={styles.body}>
      <Chip tone="tag">{RISK_LABEL[quest.risk]}</Chip>
      <T v="display-md">Take this challenge safely</T>
      <T v="body-sm" color="inkMuted">
        {quest.title}
      </T>
      <View style={[styles.tips, { backgroundColor: c.surfaceSunk }]}>
        {tips.map((tip) => (
          <T key={tip} v="body-sm">{`· ${tip}`}</T>
        ))}
      </View>
      <SwitchRow
        label="I have read this and will go at my own pace"
        hint="You can stop or swap the challenge at any time."
        value={agreed}
        onValueChange={setAgreed}
      />
      <Button block onPress={() => onDone(true)} disabled={!agreed}>
        Accept challenge
      </Button>
      <Button block variant="ghost" onPress={() => onDone(false)}>
        Not now
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: space[4], paddingTop: space[2], gap: space[3] },
  tips: { borderRadius: 12, padding: space[3], gap: space[2] },
});
