/* eslint-disable @typescript-eslint/no-require-imports -- the calling modules are optional native code, loaded on demand */
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCalls } from '@/lib/calls';
import { radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Icon, type IconName } from './Icon';
import { Squish } from './motion';
import { T } from './Text';

/** The call itself: a full-screen layer over the whole app, shown while a call rings or is on. */
export function CallScreen() {
  const calls = useCalls();
  const { call } = calls;
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (call?.phase !== 'active') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [call?.phase]);

  if (!call) return null;
  const lib = (() => {
    try {
      return require('react-native-webrtc') as typeof import('react-native-webrtc');
    } catch {
      return null;
    }
  })();
  const video = call.mode === 'video' && call.phase !== 'ended';
  const showRemote = video && calls.remoteStream && call.phase === 'active';
  const seconds = call.startedAt ? Math.max(0, Math.round((now - call.startedAt) / 1000)) : 0;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const status =
    call.phase === 'incoming'
      ? `Incoming ${call.mode} call`
      : call.phase === 'outgoing'
        ? 'Calling…'
        : call.phase === 'connecting'
          ? 'Connecting…'
          : call.phase === 'active'
            ? clock
            : (call.endNote ?? 'Call ended');

  return (
    <Modal
      visible
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => (call.phase === 'incoming' ? calls.decline() : calls.hangUp())}
    >
      <View style={[styles.fill, { backgroundColor: c.deep }]} accessibilityViewIsModal>
        {showRemote && lib ? (
          <lib.RTCView
            streamURL={(calls.remoteStream as unknown as { toURL: () => string }).toURL()}
            style={StyleSheet.absoluteFill}
            objectFit="cover"
          />
        ) : null}

        <View style={[styles.top, { paddingTop: insets.top + space[8] }]}>
          {!showRemote ? <Avatar name={call.peer.name} uri={call.peer.avatarUrl} size={120} /> : null}
          <T v="display-md" color="onDeep" style={styles.center}>
            {call.peer.name || 'Reviva member'}
          </T>
          <T v="body" color="onDeep" style={styles.center} accessibilityLiveRegion="polite">
            {status}
          </T>
        </View>

        {video && calls.localStream && !call.cameraOff && lib ? (
          <lib.RTCView
            streamURL={(calls.localStream as unknown as { toURL: () => string }).toURL()}
            style={[styles.self, { top: insets.top + space[4], borderColor: c.surface }]}
            objectFit="cover"
            mirror
            zOrder={1}
          />
        ) : null}

        <View style={[styles.controls, { paddingBottom: insets.bottom + space[6] }]}>
          {call.phase === 'incoming' ? (
            <View style={styles.row}>
              <Round icon="phone-hangup" label="Decline" onPress={calls.decline} tone="danger" />
              <Round
                icon={call.mode === 'video' ? 'video' : 'phone-call'}
                label="Answer"
                onPress={calls.accept}
                tone="ok"
              />
            </View>
          ) : call.phase === 'ended' ? null : (
            <View style={styles.row}>
              <Round
                icon={call.muted ? 'mic-off' : 'mic'}
                label={call.muted ? 'Unmute' : 'Mute'}
                onPress={calls.toggleMute}
                active={call.muted}
              />
              {call.mode === 'video' ? (
                <>
                  <Round
                    icon={call.cameraOff ? 'video-off' : 'video'}
                    label={call.cameraOff ? 'Camera on' : 'Camera off'}
                    onPress={calls.toggleCamera}
                    active={call.cameraOff}
                  />
                  <Round icon="camera-flip" label="Flip camera" onPress={calls.flipCamera} />
                </>
              ) : null}
              <Round
                icon="speaker"
                label={call.speaker ? 'Speaker off' : 'Speaker on'}
                onPress={calls.toggleSpeaker}
                active={call.speaker}
              />
              <Round icon="phone-hangup" label="End call" onPress={calls.hangUp} tone="danger" />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

function Round({
  icon,
  label,
  onPress,
  tone,
  active,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: 'danger' | 'ok';
  active?: boolean;
}) {
  const { c } = useTheme();
  const bg = tone === 'danger' ? c.danger : tone === 'ok' ? c.success : active ? c.surface : 'rgba(255,255,255,0.18)';
  return (
    <Squish
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.round, { backgroundColor: bg }]}
      scaleTo={0.9}
    >
      <Icon name={icon} size={28} tint={tone || !active ? '#FFFFFF' : c.ink} />
    </Squish>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { alignItems: 'center', gap: space[2], paddingHorizontal: space[4] },
  center: { textAlign: 'center' },
  self: {
    position: 'absolute',
    right: space[4],
    width: 108,
    height: 152,
    borderRadius: radius.lg,
    borderWidth: 2,
    overflow: 'hidden',
  },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  row: { flexDirection: 'row', gap: space[4], justifyContent: 'center', flexWrap: 'wrap', paddingHorizontal: space[4] },
  round: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
