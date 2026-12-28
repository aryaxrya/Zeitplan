import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import {
  getNotificationPermission,
  requestNotificationPermission,
} from '../lib/notifications';
import { AlarmClock, Bell, BellRing, ChevronRight, LayoutGrid, Sparkles } from 'lucide-react-native';
import { useLanguage, useTheme, useZeitplan } from '../lib/store';
import { Card, FONT, IconChip, PrimaryButton, SubPageHeader } from '../components/ui';

/** Pengaturan: notifikasi, pengingat, pembaruan, widget. */
export default function SettingsScreen({
  onBack,
  onOpenWidget,
}: {
  onBack: () => void;
  onOpenWidget: () => void;
}) {
  const { account, setNotifPrompted, setUpdateNotifications } = useZeitplan();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [checking, setChecking] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);

  // Status izin dibaca dari sistem, bukan cache akun, supaya perubahan
  // lewat pengaturan HP langsung tercermin saat layar ini dibuka.
  useEffect(() => {
    let cancelled = false;
    getNotificationPermission().then((status) => {
      if (!cancelled && status !== 'unavailable') {
        setPermissionGranted(status === 'granted');
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const requestNotif = async () => {
    setChecking(true);
    try {
      const status = await requestNotificationPermission();
      if (status === 'unavailable') {
        Alert.alert(t('home.notifications'), t('settings.notifUnavailable'));
        return;
      }
      setPermissionGranted(status === 'granted');
      setNotifPrompted(status === 'granted');
      Alert.alert(
        t('home.notifications'),
        status === 'granted' ? t('settings.notifEnabled') : t('settings.notifDenied'),
      );
    } catch {
      Alert.alert(t('home.notifications'), t('settings.notifRequestFailed'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title={t('settings.title')} onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.head}>
            <IconChip icon={Bell} tone="pink" size={44} />
            <Text style={[styles.title, { color: theme.text }]}>{t('home.notifications')}</Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            {t('settings.notifStatus', {
              status: (permissionGranted ?? account?.notifGranted)
                ? t('settings.notifGranted')
                : t('settings.notifNotGranted'),
              prompted: account?.notifPrompted ? '' : t('settings.notifNeverAsked'),
            })}
          </Text>
          <View style={{ marginTop: 14 }}>
            <PrimaryButton
              label={checking ? t('settings.requestingPermission') : t('settings.requestPermission')}
              icon={<BellRing size={18} color={theme.onAccent} />}
              onPress={requestNotif}
              disabled={checking}
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <View style={styles.head}>
            <IconChip icon={AlarmClock} tone="yellow" size={44} />
            <Text style={[styles.title, { color: theme.text }]}>{t('settings.reminders')}</Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            {t('settings.remindersDesc')}
          </Text>
        </Card>

        <Card style={[styles.card, styles.toggleCard]}>
          <IconChip icon={Sparkles} tone="green" size={44} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>{t('settings.updateNotifications')}</Text>
            <Text style={[styles.body, { color: theme.muted }]}>
              {t('settings.updateNotificationsDesc')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t('settings.updateNotifications')}
            value={account?.updateNotifications ?? false}
            onValueChange={setUpdateNotifications}
            trackColor={{ false: theme.border, true: theme.accentSolid }}
          />
        </Card>

        <Card style={styles.card}>
          <TouchableOpacity style={styles.widgetRow} onPress={onOpenWidget}>
            <IconChip icon={LayoutGrid} tone="purple" size={44} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>{t('widgetScreen.title')}</Text>
              <Text style={[styles.body, { color: theme.muted }]}>
                {t('settings.widgetDesc')}
              </Text>
            </View>
            <ChevronRight size={18} color={theme.muted} />
          </TouchableOpacity>
        </Card>
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  card: { marginTop: 12 },
  toggleCard: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 10 },
  title: { fontSize: 16, fontFamily: FONT.extraBold },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  widgetRow: { alignItems: 'center', flexDirection: 'row', gap: 12 },
});
