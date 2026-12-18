import { Tabs, useRouter } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { ActionSheet } from '@/components/ActionSheet';
import { TabBar, type TabItem } from '@/components/TabBar';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme';

// Four tabs around the marigold "+": Today, Explore, (+), Meetups, Passport. "This week" (the full quest
// list) stays a route, opened from Today, but has no tab of its own.
const ITEMS: TabItem[] = [
  { id: 'index', label: 'Today', icon: 'house', activeIcon: 'house-filled' },
  { id: 'explore', label: 'Explore', icon: 'compass', activeIcon: 'compass-filled' },
  { id: 'meetups', label: 'Meetups', icon: 'users', activeIcon: 'users-filled' },
  { id: 'you', label: 'Passport', icon: 'user', activeIcon: 'user-filled' },
];

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function RevivaTabBar({ state, navigateToTab }: TabBarProps) {
  const router = useRouter();
  const { me } = useAuth();
  const items = ITEMS.map((it) =>
    it.id === 'you' && me ? { ...it, avatar: { name: me.name ?? '', uri: me.avatarUrl ?? null } } : it,
  );
  const [creating, setCreating] = useState(false);
  const active = state.routes[state.index]?.name ?? 'index';
  return (
    <>
      <TabBar
        items={items}
        active={active}
        onChange={(id) => {
          const route = state.routes.find((r) => r.name === id);
          if (route && id !== active) navigateToTab(route.key);
        }}
        onCreate={() => setCreating(true)}
      />
      <ActionSheet
        title="Create"
        actions={
          creating
            ? [
                {
                  label: 'Post proof',
                  icon: 'camera',
                  hint: 'Snap the thing you just did',
                  onPress: () => router.push('/post/new'),
                },
                {
                  label: 'Start a new quest',
                  icon: 'target',
                  hint: 'Set your own challenge for the week',
                  onPress: () => router.push('/quest/new'),
                },
                {
                  label: 'Host a meetup',
                  icon: 'users',
                  hint: 'Invite people nearby to join you',
                  onPress: () => router.push('/meetup/new'),
                },
              ]
            : null
        }
        onClose={() => setCreating(false)}
      />
    </>
  );
}

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      screenOptions={{ headerShown: false, animation: 'shift', sceneStyle: { backgroundColor: c.surface } }}
      tabBar={(props) => <RevivaTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
      <Tabs.Screen name="today" options={{ title: 'This week' }} />
      <Tabs.Screen name="meetups" options={{ title: 'Meetups' }} />
      <Tabs.Screen name="you" options={{ title: 'Passport' }} />
    </Tabs>
  );
}
