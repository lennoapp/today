import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { TimePicker } from '../components/TimePicker';
import { formatDateTime, formatTime } from '../lib/format';
import { hasExactAlarms, hasNotificationPermission, requestExactAlarms, requestNotificationPermission, sendTestNotification } from '../lib/notifications';
import { useStore } from '../lib/store';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useTheme } from '../lib/theme';

export default function SettingsScreen() {
  const { t, settings, setSettings, userEmail, syncNow, syncing, syncError, lastSync, replanNotifications } = useStore();
  const c = useTheme();
  const [notifOk, setNotifOk] = useState<boolean | null>(null);
  const [timeOpen, setTimeOpen] = useState(false);
  const [exactOk, setExactOk] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const isWeb = Platform.OS === 'web';

  useEffect(() => {
    hasNotificationPermission().then(setNotifOk);
    hasExactAlarms().then(setExactOk);
  }, []);

  const signIn = async () => {
    if (!supabase) return;
    setAuthBusy(true);
    setAuthMsg(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setAuthBusy(false);
    if (error) setAuthMsg(error.message);
    else setPassword('');
  };

  const signUp = async () => {
    if (!supabase) return;
    setAuthBusy(true);
    setAuthMsg(null);
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    setAuthBusy(false);
    if (error) setAuthMsg(error.message);
    else if (!data.session) setAuthMsg(t.registerCheckMail);
  };

  const section = (title: string, children: React.ReactNode) => (
    <View style={[styles.section, { backgroundColor: c.card, borderColor: c.border }]}>
      <Text style={[styles.sectionTitle, { color: c.text }]}>{title}</Text>
      {children}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {section(
        t.language,
        <View style={styles.chips}>
          <Chip label="Deutsch" selected={settings.language === 'de'} onPress={() => setSettings({ language: 'de' })} />
          <Chip label="English" selected={settings.language === 'en'} onPress={() => setSettings({ language: 'en' })} />
        </View>,
      )}

      {section(
        t.notifications,
        isWeb ? (
          <Text style={{ color: c.muted }}>{t.notifWeb}</Text>
        ) : (
          <View style={styles.gap}>
            <Text style={{ color: notifOk ? c.text : c.danger }}>{notifOk ? t.notifStatusOn : t.notifStatusOff}</Text>
            <Pressable onPress={() => setTimeOpen(!timeOpen)} style={[styles.timeRow, { borderColor: timeOpen ? c.primary : c.border }]}>
              <Text style={{ color: c.text, flex: 1 }}>{t.summaryTime}</Text>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>{formatTime(settings.summaryTime, settings.language)}</Text>
              <Text style={{ color: c.muted }}>{timeOpen ? '▲' : '▼'}</Text>
            </Pressable>
            {timeOpen ? <TimePicker value={settings.summaryTime} onChange={(summaryTime) => setSettings({ summaryTime })} /> : null}
            <Text style={{ color: c.muted, fontSize: 12 }}>{t.summaryTimeHint}</Text>
            {!notifOk ? <Button label={t.notifAllow} onPress={async () => {
                  const ok = await requestNotificationPermission();
                  setNotifOk(ok);
                  if (ok) replanNotifications();
                }} /> : null}
            {Platform.OS === 'android' ? (
              exactOk ? (
                <Text style={{ color: c.text }}>✓ {t.notifExactOn}</Text>
              ) : (
                <Button
                  label={t.notifExact}
                  variant="secondary"
                  onPress={async () => {
                    const ok = await requestExactAlarms();
                    setExactOk(ok);
                    if (ok) replanNotifications();
                  }}
                />
              )
            ) : null}
            <Button label={t.notifTest} variant="secondary" onPress={() => sendTestNotification(settings.language)} />
          </View>
        ),
      )}

      {section(
        t.sync,
        !isSupabaseConfigured ? (
          <Text style={{ color: c.muted }}>{t.syncNotConfigured}</Text>
        ) : userEmail ? (
          <View style={styles.gap}>
            <Text style={{ color: c.text }}>{t.loggedInAs(userEmail)}</Text>
            <Text style={{ color: c.muted }}>{lastSync ? t.syncLast(formatDateTime(lastSync, settings.language)) : t.syncNever}</Text>
            {syncError ? <Text style={{ color: c.danger }}>{t.syncError}: {syncError}</Text> : null}
            <Button label={t.syncNow} onPress={syncNow} loading={syncing} />
            <Button label={t.logout} variant="secondary" onPress={() => supabase?.auth.signOut()} />
          </View>
        ) : (
          <View style={styles.gap}>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder={t.email}
              placeholderTextColor={c.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              style={[styles.input, { color: c.text, borderColor: c.border }]}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={t.password}
              placeholderTextColor={c.muted}
              secureTextEntry
              autoComplete="password"
              style={[styles.input, { color: c.text, borderColor: c.border }]}
            />
            {authMsg ? <Text style={{ color: c.muted }}>{authMsg}</Text> : null}
            <View style={styles.row}>
              <Button label={t.login} onPress={signIn} loading={authBusy} style={styles.flex} />
              <Button label={t.register} variant="secondary" onPress={signUp} disabled={authBusy} style={styles.flex} />
            </View>
          </View>
        ),
      )}

      {section(
        t.aiProvider,
        <View style={styles.gap}>
          <View style={styles.chips}>
            <Chip label={t.aiGemini} selected={settings.aiProvider === 'gemini'} onPress={() => setSettings({ aiProvider: 'gemini' })} />
            <Chip label={t.aiClaude} selected={settings.aiProvider === 'claude'} onPress={() => setSettings({ aiProvider: 'claude' })} />
          </View>
          <Text style={{ color: c.muted, fontSize: 13 }}>{t.aiProviderHint}</Text>
        </View>,
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, padding: 12 },
  container: { padding: 16, gap: 16, maxWidth: 640, width: '100%', alignSelf: 'center' },
  section: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 16, gap: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gap: { gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16 },
});
