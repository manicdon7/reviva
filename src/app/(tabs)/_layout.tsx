import { Tabs, useRouter } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { ActionSheet } from '@/components/ActionSheet';
import { TabBar, type TabItem } from '@/components/TabBar';

// Four tabs around a plum "+": Today, Explore, (+), Meetups, Passport. "This week" (the full quest
// list) stays a route, opened from Today, but has no tab of its own.
const ITEMS: TabItem[] = [
  { id: 'index', label: 'Today', icon: 'sunrise', activeIcon: 'sunrise' },
  { id: 'explore', label: 'Explore', icon: 'compass', activeIcon: 'compass-filled' },
  { id: 'meetups', label: 'Meetups', icon: 'users', activeIcon: 'users-filled' },
  { id: 'you', label: 'Passport', icon: 'passport', activeIcon: 'passport' },
];

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function RevivaTabBar({ state, navigateToTab }: TabBarProps) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const active = state.routes[state.index]?.name ?? 'index';
  return (
    <>
      <TabBar
        items={ITEMS}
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
                { label: 'Post proof', icon: 'camera', onPress: () => router.push('/post/new') },
                { label: 'Start a new quest', icon: 'target', onPress: () => router.push('/quest/new') },
                { label: 'Host a meetup', icon: 'users', onPress: () => router.push('/meetup/new') },
              ]
            : null
        }
        onClose={() => setCreating(false)}
      />
    </>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, animation: 'shift' }} tabBar={(props) => <RevivaTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
      <Tabs.Screen name="today" options={{ title: 'This week' }} />
      <Tabs.Screen name="meetups" options={{ title: 'Meetups' }} />
      <Tabs.Screen name="you" options={{ title: 'Passport' }} />
    </Tabs>
  );
}
