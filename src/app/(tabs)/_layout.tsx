import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { TabBar, type TabItem } from '@/components/TabBar';

// Five tabs: Home, Explore, Post proof (Today's quests, the raised coral button), Meetups, Profile.
const ITEMS: TabItem[] = [
  { id: 'index', label: 'Home', icon: 'house', activeIcon: 'house-filled' },
  { id: 'explore', label: 'Explore', icon: 'search', activeIcon: 'search' },
  { id: 'today', label: 'Post proof', icon: 'plus-box', activeIcon: 'plus-box-filled', primary: true },
  { id: 'meetups', label: 'Meetups', icon: 'map-pin', activeIcon: 'map-pin-filled' },
  { id: 'you', label: 'Profile', icon: 'user', activeIcon: 'user-filled' },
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
    <Tabs screenOptions={{ headerShown: false, animation: 'shift' }} tabBar={(props) => <RevivaTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
      <Tabs.Screen name="today" options={{ title: 'Post proof' }} />
      <Tabs.Screen name="meetups" options={{ title: 'Meetups' }} />
      <Tabs.Screen name="you" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
