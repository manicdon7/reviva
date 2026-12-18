/* eslint-disable @typescript-eslint/no-require-imports -- the calling modules are optional native code, loaded on demand */
import type { CallInfo, CallMode, IceServer, Person } from '@shared/api';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import { acceptCall, declineCall, endCall, getPendingCall, sendCallSignal } from './api';
import { subscribe } from './realtime';

// One-to-one voice and video calls. The API only introduces the two phones (see server/src/services/calls.ts);
// the audio and video go straight between them with WebRTC. The native module is loaded lazily so the rest of
// the app, and the web build, work without it.

type WebRtc = typeof import('react-native-webrtc');
type Stream = InstanceType<WebRtc['MediaStream']>;

let webrtc: WebRtc | null | undefined;
function rtc(): WebRtc | null {
  if (webrtc === undefined) {
    try {
      webrtc = Platform.OS === 'web' ? null : (require('react-native-webrtc') as WebRtc);
    } catch {
      webrtc = null;
    }
  }
  return webrtc;
}

type InCall = {
  start: (o: object) => void;
  stop: (o?: object) => void;
  setForceSpeakerphoneOn: (on: boolean) => void;
  startRingtone: (t: string) => void;
  stopRingtone: () => void;
};
let incall: InCall | null | undefined;
function audio(): InCall | null {
  if (incall === undefined) {
    try {
      incall =
        Platform.OS === 'web'
          ? null
          : ((require('react-native-incall-manager') as { default: InCall }).default ?? null);
    } catch {
      incall = null;
    }
  }
  return incall;
}

export type Phase = 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended';
export type CallState = {
  id: string;
  conversationId: string;
  mode: CallMode;
  peer: Person;
  role: 'caller' | 'callee';
  phase: Phase;
  muted: boolean;
  cameraOff: boolean;
  speaker: boolean;
  startedAt: number | null;
  /** Why the call ended, in words, for the last screen. */
  endNote: string | null;
};

type Api = {
  /** False where calls cannot work (the web build, or an app built without the calling module). */
  available: boolean;
  call: CallState | null;
  localStream: Stream | null;
  remoteStream: Stream | null;
  startOutgoing: (o: {
    callId: string;
    conversationId: string;
    mode: CallMode;
    ice: IceServer[];
    peer: Person;
  }) => void;
  accept: () => void;
  decline: () => void;
  hangUp: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  flipCamera: () => void;
  toggleSpeaker: () => void;
  checkPending: () => void;
};

const noop = () => {};
const Ctx = createContext<Api>({
  available: false,
  call: null,
  localStream: null,
  remoteStream: null,
  startOutgoing: noop,
  accept: noop,
  decline: noop,
  hangUp: noop,
  toggleMute: noop,
  toggleCamera: noop,
  flipCamera: noop,
  toggleSpeaker: noop,
  checkPending: noop,
});
export const useCalls = () => useContext(Ctx);

const END_NOTES: Record<string, string> = {
  ended: 'Call ended',
  declined: 'Call declined',
  missed: 'No answer',
  busy: 'They are on another call',
  failed: 'The call could not connect',
};

async function askPermissions(mode: CallMode): Promise<boolean> {
  if (Platform.OS !== 'android') return true; // iOS asks when the camera or microphone is first used
  const wanted = [
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    ...(mode === 'video' ? [PermissionsAndroid.PERMISSIONS.CAMERA] : []),
  ];
  const result = await PermissionsAndroid.requestMultiple(wanted);
  return wanted.every((p) => result[p] === PermissionsAndroid.RESULTS.GRANTED);
}

/** Owns the call that is happening (if any) and listens for incoming calls while the app is open. */
export function CallsProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [call, setCall] = useState<CallState | null>(null);
  const [localStream, setLocalStream] = useState<Stream | null>(null);
  const [remoteStream, setRemoteStream] = useState<Stream | null>(null);

  const callRef = useRef<CallState | null>(null);
  const pc = useRef<InstanceType<WebRtc['RTCPeerConnection']> | null>(null);
  const local = useRef<Stream | null>(null);
  const ice = useRef<IceServer[]>([]);
  const queuedIce = useRef<string[]>([]);
  const queuedOffer = useRef<string | null>(null);
  const hasRemote = useRef(false);
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);

  const patch = useCallback((change: Partial<CallState>) => {
    setCall((cur) => {
      if (!cur) return cur;
      const next = { ...cur, ...change };
      callRef.current = next;
      return next;
    });
  }, []);
  const replace = useCallback((next: CallState | null) => {
    callRef.current = next;
    setCall(next);
  }, []);

  const cleanup = useCallback(() => {
    audio()?.stopRingtone();
    audio()?.stop();
    pc.current?.close();
    pc.current = null;
    local.current?.getTracks().forEach((t) => t.stop());
    local.current = null;
    queuedIce.current = [];
    queuedOffer.current = null;
    hasRemote.current = false;
    setLocalStream(null);
    setRemoteStream(null);
  }, []);

  const finish = useCallback(
    (reason: string) => {
      const cur = callRef.current;
      if (!cur || cur.phase === 'ended') return;
      cleanup();
      patch({ phase: 'ended', endNote: END_NOTES[reason] ?? 'Call ended' });
      closing.current = setTimeout(() => replace(null), 1800);
    },
    [cleanup, patch, replace],
  );

  async function getMedia(mode: CallMode) {
    const lib = rtc()!;
    if (!(await askPermissions(mode)))
      throw new Error('Allow the microphone (and camera for video) in Settings to make calls.');
    const stream = await lib.mediaDevices.getUserMedia({
      audio: true,
      video: mode === 'video' ? { facingMode: 'user', width: 640, height: 480, frameRate: 24 } : false,
    });
    local.current = stream;
    setLocalStream(stream);
    return stream;
  }

  function makePeer(callId: string, servers: IceServer[], stream: Stream) {
    const lib = rtc()!;
    const peer = new lib.RTCPeerConnection({ iceServers: servers as never });
    stream.getTracks().forEach((t) => peer.addTrack(t, stream));
    (peer as unknown as { addEventListener: (n: string, f: (e: never) => void) => void }).addEventListener(
      'icecandidate',
      (e: { candidate?: object }) => {
        if (e.candidate)
          void sendCallSignal(callId, { type: 'ice', candidate: JSON.stringify(e.candidate) }).catch(() => {});
      },
    );
    (peer as unknown as { addEventListener: (n: string, f: (e: never) => void) => void }).addEventListener(
      'track',
      (e: { streams?: Stream[] }) => {
        if (e.streams?.[0]) setRemoteStream(e.streams[0]);
      },
    );
    (peer as unknown as { addEventListener: (n: string, f: () => void) => void }).addEventListener(
      'connectionstatechange',
      () => {
        const state = peer.connectionState;
        if (state === 'connected') {
          audio()?.stopRingtone();
          patch({ phase: 'active', startedAt: callRef.current?.startedAt ?? Date.now() });
        } else if (state === 'failed') {
          const cur = callRef.current;
          if (cur) void endCall(cur.id).catch(() => {});
          finish('failed');
        }
      },
    );
    pc.current = peer;
    return peer;
  }

  async function flushIce() {
    const peer = pc.current;
    if (!peer || !hasRemote.current) return;
    const lib = rtc()!;
    for (const raw of queuedIce.current.splice(0)) {
      try {
        await peer.addIceCandidate(new lib.RTCIceCandidate(JSON.parse(raw)));
      } catch {
        // a stale candidate is harmless
      }
    }
  }

  async function answerOffer(sdp: string) {
    const peer = pc.current;
    const cur = callRef.current;
    if (!peer || !cur) return;
    const lib = rtc()!;
    await peer.setRemoteDescription(new lib.RTCSessionDescription({ type: 'offer', sdp }));
    hasRemote.current = true;
    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);
    await sendCallSignal(cur.id, { type: 'answer', sdp: answer.sdp ?? '' });
    await flushIce();
  }

  const startOutgoing: Api['startOutgoing'] = useCallback(
    (o) => {
      if (!rtc() || callRef.current) return;
      if (closing.current) clearTimeout(closing.current);
      ice.current = o.ice;
      replace({
        id: o.callId,
        conversationId: o.conversationId,
        mode: o.mode,
        peer: o.peer,
        role: 'caller',
        phase: 'outgoing',
        muted: false,
        cameraOff: false,
        speaker: o.mode === 'video',
        startedAt: null,
        endNote: null,
      });
      audio()?.start({ media: o.mode === 'video' ? 'video' : 'audio', auto: false, ringback: '_DEFAULT_' });
      audio()?.setForceSpeakerphoneOn(o.mode === 'video');
      getMedia(o.mode).catch((e: unknown) => {
        void endCall(o.callId).catch(() => {});
        finish('failed');
        patch({ endNote: e instanceof Error ? e.message : 'The call could not start' });
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const accept = useCallback(() => {
    const cur = callRef.current;
    if (!cur || cur.phase !== 'incoming') return;
    audio()?.stopRingtone();
    patch({ phase: 'connecting' });
    void (async () => {
      try {
        const { iceServers } = await acceptCall(cur.id);
        ice.current = iceServers;
        const stream = await getMedia(cur.mode);
        makePeer(cur.id, iceServers, stream);
        audio()?.start({ media: cur.mode === 'video' ? 'video' : 'audio', auto: false });
        audio()?.setForceSpeakerphoneOn(cur.mode === 'video');
        if (queuedOffer.current) {
          const sdp = queuedOffer.current;
          queuedOffer.current = null;
          await answerOffer(sdp);
        }
      } catch (e) {
        void declineCall(cur.id).catch(() => {});
        finish('failed');
        patch({ endNote: e instanceof Error ? e.message : 'The call could not connect' });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const decline = useCallback(() => {
    const cur = callRef.current;
    if (!cur) return;
    void declineCall(cur.id).catch(() => {});
    finish('declined');
  }, [finish]);

  const hangUp = useCallback(() => {
    const cur = callRef.current;
    if (!cur) return;
    void endCall(cur.id).catch(() => {});
    finish('ended');
  }, [finish]);

  const toggleMute = useCallback(() => {
    const cur = callRef.current;
    if (!cur) return;
    const muted = !cur.muted;
    local.current?.getAudioTracks().forEach((t) => (t.enabled = !muted));
    patch({ muted });
  }, [patch]);

  const toggleCamera = useCallback(() => {
    const cur = callRef.current;
    if (!cur || cur.mode !== 'video') return;
    const cameraOff = !cur.cameraOff;
    local.current?.getVideoTracks().forEach((t) => (t.enabled = !cameraOff));
    patch({ cameraOff });
  }, [patch]);

  const flipCamera = useCallback(() => {
    local.current?.getVideoTracks().forEach((t) => (t as unknown as { _switchCamera: () => void })._switchCamera());
  }, []);

  const toggleSpeaker = useCallback(() => {
    const cur = callRef.current;
    if (!cur) return;
    audio()?.setForceSpeakerphoneOn(!cur.speaker);
    patch({ speaker: !cur.speaker });
  }, [patch]);

  const checkPending = useCallback(() => {
    if (callRef.current) return;
    getPendingCall()
      .then((p) => p && showIncoming(p))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showIncoming(info: CallInfo) {
    if (callRef.current) {
      // Already on a call: tell the caller we are busy.
      if (callRef.current.id !== info.id) void declineCall(info.id).catch(() => {});
      return;
    }
    if (closing.current) clearTimeout(closing.current);
    replace({
      id: info.id,
      conversationId: info.conversationId,
      mode: info.mode,
      peer: info.from,
      role: 'callee',
      phase: 'incoming',
      muted: false,
      cameraOff: false,
      speaker: info.mode === 'video',
      startedAt: null,
      endNote: null,
    });
    audio()?.startRingtone('_DEFAULT_');
  }

  // Everything the server tells us about calls.
  useEffect(() => {
    if (!enabled || !rtc()) return;
    return subscribe((e) => {
      const cur = callRef.current;
      if (e.type === 'call_ringing') return showIncoming(e.call);
      if (!cur || ('callId' in e && e.callId !== cur.id)) return;
      if (e.type === 'call_started' && cur.role === 'caller') {
        void (async () => {
          try {
            const stream = local.current ?? (await getMedia(cur.mode));
            const peer = makePeer(cur.id, e.ice.length ? e.ice : ice.current, stream);
            patch({ phase: 'connecting' });
            const offer = await peer.createOffer({});
            await peer.setLocalDescription(offer);
            await sendCallSignal(cur.id, { type: 'offer', sdp: offer.sdp ?? '' });
          } catch {
            void endCall(cur.id).catch(() => {});
            finish('failed');
          }
        })();
      } else if (e.type === 'call_offer' && cur.role === 'callee') {
        if (pc.current) void answerOffer(e.sdp).catch(() => finish('failed'));
        else queuedOffer.current = e.sdp; // accepted before the offer arrived, or the offer came first
      } else if (e.type === 'call_answer' && cur.role === 'caller') {
        void (async () => {
          try {
            await pc.current?.setRemoteDescription(new (rtc()!.RTCSessionDescription)({ type: 'answer', sdp: e.sdp }));
            hasRemote.current = true;
            await flushIce();
          } catch {
            finish('failed');
          }
        })();
      } else if (e.type === 'call_ice') {
        queuedIce.current.push(e.candidate);
        void flushIce();
      } else if (e.type === 'call_ended') {
        finish(e.reason);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  // Opened the app from an incoming-call push: the socket replays the ring, and this asks once as well.
  useEffect(() => {
    if (enabled) checkPending();
  }, [enabled, checkPending]);

  useEffect(() => () => cleanup(), [cleanup]);

  const value = useMemo<Api>(
    () => ({
      available: !!rtc(),
      call,
      localStream,
      remoteStream,
      startOutgoing,
      accept,
      decline,
      hangUp,
      toggleMute,
      toggleCamera,
      flipCamera,
      toggleSpeaker,
      checkPending,
    }),
    [
      call,
      localStream,
      remoteStream,
      startOutgoing,
      accept,
      decline,
      hangUp,
      toggleMute,
      toggleCamera,
      flipCamera,
      toggleSpeaker,
      checkPending,
    ],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
