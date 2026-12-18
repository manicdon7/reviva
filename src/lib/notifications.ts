import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { savePushToken } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Android groups notifications into channels people can mute one by one in system settings. */
const CHANNELS: { id: string; name: string; description: string; importance: AndroidImportance }[] = [
  { id: 'messages', name: 'Messages', description: 'Chats and groups', importance: AndroidImportance.HIGH },
  { id: 'calls', name: 'Calls', description: 'Incoming and missed calls', importance: AndroidImportance.MAX },
  {
    id: 'social',
    name: 'Activity',
    description: 'Follows, Respect, comments and mentions',
    importance: AndroidImportance.DEFAULT,
  },
  {
    id: 'quests',
    name: 'Quests',
    description: 'New weekly quests and streak reminders',
    importance: AndroidImportance.DEFAULT,
  },
  {
    id: 'friends',
    name: 'Friends',
    description: 'Challenges and what your friends finish',
    importance: AndroidImportance.DEFAULT,
  },
];

async function ensurePermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Reminders',
      importance: AndroidImportance.DEFAULT,
    });
    for (const ch of CHANNELS)
      await Notifications.setNotificationChannelAsync(ch.id, {
        name: ch.name,
        description: ch.description,
        importance: ch.importance,
        vibrationPattern: ch.id === 'calls' ? [0, 600, 400, 600] : undefined,
        enableVibrate: true,
      });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Registers this device for push (messages, calls, new quests, activity, meetup alerts) and sets up the channels.
 * Push tokens need a real device and an EAS project id; without them only local reminders work.
 */
export async function setUpNotifications() {
  if (Platform.OS === 'web') return;
  if (!(await ensurePermission())) return;

  // New-quest and streak reminders now come from the server (so they match each person's week and settings);
  // drop the fixed daily one older versions scheduled on the device.
  await Notifications.cancelScheduledNotificationAsync(DAILY_ID).catch(() => {});

  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!Device.isDevice || !projectId) return;
  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await savePushToken(token);
  } catch {
    // Offline or not configured yet; try again next launch.
  }
}

/** Opens the screen a notification points at (push payloads carry `data.url`, e.g. /chats/<id>). */
export function onNotificationTap(open: (url: string) => void) {
  if (Platform.OS === 'web') return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const url = response.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) open(url);
  });
  return () => sub.remove();
}

const DAILY_ID = 'daily-quest-reminder';

/** Local reminder 1 hour before a meetup the person joined. */
export async function scheduleMeetupReminder(meetupId: string, title: string, place: string, startsAt: Date) {
  if (Platform.OS === 'web') return;
  const at = new Date(startsAt.getTime() - 60 * 60 * 1000);
  if (at.getTime() <= Date.now()) return;
  if (!(await ensurePermission())) return;
  await cancelMeetupReminder(meetupId);
  await Notifications.scheduleNotificationAsync({
    identifier: `meetup-${meetupId}`,
    content: { title: `${title} starts in 1 hour`, body: place },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
  });
}

export async function cancelMeetupReminder(meetupId: string) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(`meetup-${meetupId}`).catch(() => {});
}
