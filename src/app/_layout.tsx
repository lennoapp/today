import '../lib/background';
import { Drawer, DrawerContentScrollView, type DrawerContentComponentProps } from 'expo-router/drawer';
import { router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { registerBackgroundTask } from '../lib/background';
import { initNotifications, requestNotificationPermission } from '../lib/notifications';
import { StoreProvider, useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

function MenuContent(props: DrawerContentComponentProps) {
  const { t } = useStore();
  const c = useTheme();
  const path = usePathname();
  const go = (href: '/add' | '/todo' | '/day' | '/week' | '/month' | '/settings') => {
    props.navigation.closeDrawer();
    router.navigate(href);
  };
  const item = (href: '/todo' | '/day' | '/week' | '/month' | '/settings', icon: string, label: string) => {
    const active = path.startsWith(href);
    return (
      <Pressable key={href} onPress={() => go(href)} style={[styles.item, active && { backgroundColor: c.eventBg }]}>
        <Text style={styles.icon}>{icon}</Text>
        <Text style={[styles.itemText, { color: active ? c.primary : c.text }]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <DrawerContentScrollView {...props} style={{ backgroundColor: c.card }}>
      <Text style={[styles.appName, { color: c.text }]}>{t.appName}</Text>
      <Pressable onPress={() => go('/add')} style={[styles.add, { backgroundColor: c.primary }]}>
        <Text style={[styles.addText, { color: c.primaryText }]}>＋ {t.add}</Text>
      </Pressable>
      <View style={[styles.sep, { backgroundColor: c.border }]} />
      {item('/todo', '✅', t.todoList)}
      {item('/day', '📅', t.day)}
      {item('/week', '🗓', t.week)}
      {item('/month', '📆', t.month)}
      <View style={[styles.sep, { backgroundColor: c.border }]} />
      {item('/settings', '⚙️', t.settings)}
    </DrawerContentScrollView>
  );
}

function AppDrawer() {
  const { ready, t, replanNotifications } = useStore();
  const c = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 1000;

  useEffect(() => {
    (async () => {
      await initNotifications();
      if (await requestNotificationPermission()) replanNotifications();
      await registerBackgroundTask();
    })().catch(() => {});
  }, [replanNotifications]);

  if (!ready) {
    return (
      <View style={[styles.loading, { backgroundColor: c.bg }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  return (
    <Drawer
      drawerContent={(props) => <MenuContent {...props} />}
      screenOptions={{
        drawerType: wide ? 'permanent' : 'front',
        swipeEnabled: true,
        swipeEdgeWidth: 80,
        headerStyle: { backgroundColor: c.card },
        headerTintColor: c.text,
        sceneStyle: { backgroundColor: c.bg },
        headerLeft: wide ? () => null : undefined,
      }}
    >
      <Drawer.Screen name="index" options={{ title: t.day, drawerItemStyle: { display: 'none' } }} />
      <Drawer.Screen name="add" options={{ title: t.add }} />
      <Drawer.Screen name="day" options={{ title: t.day, headerShown: false }} />
      <Drawer.Screen name="todo" options={{ title: t.todoList }} />
      <Drawer.Screen name="week" options={{ title: t.week, headerShown: false }} />
      <Drawer.Screen name="month" options={{ title: t.month, headerShown: false }} />
      <Drawer.Screen name="settings" options={{ title: t.settings }} />
      <Drawer.Screen name="edit/[id]" options={{ title: t.edit }} />
    </Drawer>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StoreProvider>
        <StatusBar style="auto" />
        <AppDrawer />
      </StoreProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  appName: { fontSize: 24, fontWeight: '800', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
  add: { marginHorizontal: 12, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  addText: { fontSize: 17, fontWeight: '700' },
  sep: { height: StyleSheet.hairlineWidth, marginVertical: 12, marginHorizontal: 12 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, marginHorizontal: 8 },
  icon: { fontSize: 18, width: 32 },
  itemText: { fontSize: 16, fontWeight: '600' },
});
