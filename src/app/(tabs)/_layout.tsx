import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { TabBar, type TabItem } from '@/components/TabBar';

const ITEMS: TabItem[] = [
  { id: 'index', label: 'Today', icon: 'target' },
  { id: 'feed', label: 'Feed', icon: 'compass' },
  { id: 'meetups', label: 'Meetups', icon: 'map-pin' },
  { id: 'you', label: 'You', icon: 'user' },
];

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function RevivaTabBar({ state, navigateToTab }: TabBarProps) {
  const active = state.routes[state.index]?.name ?? 'index';
  return (
    <TabBar
      items={ITEMS}
      active={active}
      onChange={(id) => {
        const route = state.routes.find((r) => r.name === id);
        if (route && id !== active) navigateToTab(route.key);
      }}
    />
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <RevivaTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="feed" options={{ title: 'Feed' }} />
      <Tabs.Screen name="meetups" options={{ title: 'Meetups' }} />
      <Tabs.Screen name="you" options={{ title: 'You' }} />
    </Tabs>
  );
}
