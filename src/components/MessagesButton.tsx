import { useRouter } from 'expo-router';
import { useUnread } from '@/lib/unread';
import { IconButton } from './Screen';

/** Opens the chat list; shows a dot when something is unread. */
export function MessagesButton() {
  const router = useRouter();
  const { unread } = useUnread();
  return (
    <IconButton
      icon="message-circle"
      label={unread ? 'Messages, unread' : 'Messages'}
      badge={unread}
      onPress={() => router.push('/chats')}
    />
  );
}
