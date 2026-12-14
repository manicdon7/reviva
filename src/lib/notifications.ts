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

async function ensurePermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Reminders',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Registers this device for push (meetup alerts, replies) and schedules the daily quest reminder.
 * Push tokens need a real device and an EAS project id; without them only local reminders work.
 */
export async function setUpNotifications() {
  if (Platform.OS === 'web') return;
  if (!(await ensurePermission())) return;

  await scheduleDailyReminder();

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

async function scheduleDailyReminder() {
  await Notifications.cancelScheduledNotificationAsync(DAILY_ID).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_ID,
    content: { title: 'Your quests for today', body: 'One quest is enough to keep your streak going.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 7, minute: 0 },
  });
}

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
