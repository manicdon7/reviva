import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { block, report } from '@/lib/api';
import { errorText } from '@/lib/format';
import type { ReportTarget } from '@shared/api';
import { radius, space, useTheme } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Field } from './Field';
import { T } from './Text';

const REASONS = ['Fake or misleading', 'Harassment', 'Unsafe meetup', 'Spam', 'Something else'];

export type SafetyTarget = { type: ReportTarget; id: string; userId: string; userName: string };

/** Report and block, available on every profile, post, chat and meetup. */
export function SafetySheet({
  target,
  onClose,
  onBlocked,
}: {
  target: SafetyTarget | null;
  onClose: () => void;
  onBlocked?: () => void;
}) {
  const { c, shadow } = useTheme();
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setReason(null);
    setDetails('');
    setError(null);
    onClose();
  };

  const send = async () => {
    if (!target || !reason) return;
    setBusy(true);
    try {
      await report(target.type, target.id, details.trim() ? `${reason}: ${details.trim()}` : reason);
      close();
      Alert.alert('Report sent', 'We review every report. You can also block this person.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const doBlock = () => {
    if (!target) return;
    Alert.alert(
      `Block ${target.userName}?`,
      'They will not see your posts or message you, and you will not see theirs.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            try {
              await block(target.userId);
              close();
              onBlocked?.();
            } catch (e) {
              setError(errorText(e));
            }
          },
        },
      ],
    );
  };

  return (
    <Modal visible={!!target} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.scrim} onPress={close} accessibilityLabel="Close" />
      <View style={[styles.sheet, shadow.sheet, { backgroundColor: c.surfaceRaised }]}>
        <T v="display-md">Report</T>
        <T v="body-sm" color="inkMuted">
          What is wrong? Your report is private.
        </T>
        <View style={styles.chips}>
          {REASONS.map((r) => (
            <Chip key={r} selected={reason === r} onPress={() => setReason(r)}>
              {r}
            </Chip>
          ))}
        </View>
        <Field
          placeholder="Add details (optional)"
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={400}
          error={error}
        />
        <Button block onPress={send} disabled={!reason} loading={busy}>
          Send report
        </Button>
        <Button block variant="danger" icon="ban" onPress={doBlock}>{`Block ${target?.userName ?? ''}`}</Button>
        <Button block variant="ghost" onPress={close}>
          Cancel
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space[4],
    paddingBottom: space[6],
    gap: space[3],
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
