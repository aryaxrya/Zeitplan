import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LogOut, RefreshCw } from 'lucide-react-native';
import { useLanguage, useTheme, useZeitplan } from '../lib/store';
import { signOutGoogle } from '../lib/auth';
import { Card, FONT, IconChip, ProfilePhoto, SubPageHeader } from '../components/ui';

/** Akun & Sinkronisasi: info akun + Logout. */
export default function AccountScreen({ onBack }: { onBack: () => void }) {
  const { account, logout } = useZeitplan();
  const { theme } = useTheme();
  const { t } = useLanguage();

  const confirmLogout = () => {
    Alert.alert(t('auth.logoutTitle'), t('auth.logoutMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('auth.logout'),
        style: 'destructive',
        onPress: async () => {
          // Akun Google: keluarkan juga sesi Google native-nya supaya
          // login berikutnya meminta pilih akun lagi (revisi v2.1.2).
          // Ditunggu supaya tidak balapan dengan login berikutnya.
          if (account?.mode === 'google') await signOutGoogle();
          await logout();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title={t('auth.accountTitle')} onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card pastel="accent" style={styles.accountCard}>
          <ProfilePhoto photoUri={account?.photoUri} size={64} />
          <Text style={[styles.name, { color: theme.text }]}>{account?.name ?? '—'}</Text>
          <Text style={[styles.email, { color: theme.muted }]}>
            {account?.mode === 'google'
              ? account.email
                ? t('auth.loggedInWithGoogleEmail', { email: account.email })
                : t('auth.loggedInWithGoogle')
              : t('auth.guestMode')}
          </Text>
        </Card>

        <Card style={styles.infoCard}>
          <View style={styles.head}>
            <IconChip icon={RefreshCw} tone="green" size={44} />
            <Text style={[styles.infoTitle, { color: theme.text }]}>{t('auth.sync')}</Text>
          </View>
          <Text style={[styles.infoText, { color: theme.muted }]}>{t('auth.syncDesc')}</Text>
        </Card>

        <View style={{ marginTop: 20 }}>
          <TouchableOpacity
            style={[styles.logoutButton, { backgroundColor: theme.pastel.pink.bg }]}
            onPress={confirmLogout}>
            <LogOut size={18} color={theme.danger} />
            <Text style={[styles.logoutText, { color: theme.danger }]}>{t('auth.logoutAccount')}</Text>
          </TouchableOpacity>
        </View>
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  accountCard: { alignItems: 'center', gap: 6, marginTop: 8, paddingVertical: 24 },
  name: { fontSize: 20, fontFamily: FONT.extraBold, letterSpacing: -0.3 },
  email: { fontFamily: FONT.regular, fontSize: 13, textAlign: 'center' },
  infoCard: { marginTop: 14 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 10 },
  infoTitle: { fontSize: 16, fontFamily: FONT.extraBold },
  infoText: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  logoutButton: {
    alignItems: 'center',
    borderRadius: 18,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 15,
  },
  logoutText: { fontSize: 15, fontFamily: FONT.bold },
});
