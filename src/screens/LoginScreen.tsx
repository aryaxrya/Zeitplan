import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ShieldCheck, User } from 'lucide-react-native';
import { getGoogleConfig, signInWithGoogleNative } from '../lib/auth';
import type { GoogleProfile } from '../lib/auth';
import { useLanguage, useTheme } from '../lib/store';
import { Card, FONT, IconChip, OwlAvatar, PrimaryButton } from '../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Layar masuk Zeitplan.
 *
 * =====================================================================
 * PRIVASI: Tombol Google memakai pemilih akun Google SISTEM (Google
 * Sign-In native). Kata sandi tidak pernah dimasukkan di aplikasi ini
 * dan tidak bisa dilihat developer — kamu memilih akun lewat pemilih
 * akun Google di HP. Aplikasi hanya menerima nama, email, dan foto
 * profil dari Google setelah login berhasil.
 * =====================================================================
 */
export default function LoginScreen({
  onGoogleLogin,
  onGuest,
}: {
  onGoogleLogin: (profile: GoogleProfile) => void;
  onGuest: () => void;
}) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const config = getGoogleConfig();
  const [busy, setBusy] = useState(false);

  const onGoogleNotReadyPress = () => {
    Alert.alert(t('auth.googleNotReadyTitle'), t('auth.googleNotReadyMessage'));
  };

  /**
   * Login Google NATIVE (revisi v2.1.2): pemilih akun sistem, tanpa
   * browser redirect (alur lama ditolak Google dengan Error 400
   * invalid_request). Di lingkungan tanpa modul native, modul native tidak ada — pesan jujur
   * ditampilkan, aplikasi tidak crash.
   */
  const onGooglePress = async () => {
    if (busy) return;
    setBusy(true);
    const result = await signInWithGoogleNative(language);
    setBusy(false);
    if (result.ok) {
      onGoogleLogin(result.profile);
      return;
    }
    if (result.cancelled) return; // Pengguna membatalkan — diam saja.
    Alert.alert(t('auth.googleLogin'), result.error);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
      ]}
      showsVerticalScrollIndicator={false}>
      <View style={styles.hero}>
        <OwlAvatar size={84} />
        <Text style={[styles.title, { color: theme.text }]}>Zeitplan</Text>
        <Text style={[styles.tagline, { color: theme.muted }]}>{t('auth.tagline')}</Text>
        <Text style={[styles.owlSays, { color: theme.muted }]}>{t('auth.loginPrompt')}</Text>
      </View>

      <View style={styles.body}>
        {config.configured ? (
          <TouchableOpacity
            style={[styles.googleButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={onGooglePress}
            disabled={busy}>
            <View style={[styles.googleG, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.googleGText, { color: theme.accent }]}>G</Text>
            </View>
            <Text style={[styles.googleText, { color: theme.text }]}>{t('auth.continueWithGoogle')}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.googleButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={onGoogleNotReadyPress}
            disabled={busy}>
            <View style={[styles.googleG, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.googleGText, { color: theme.accent }]}>G</Text>
            </View>
            <Text style={[styles.googleText, { color: theme.text }]}>{t('auth.continueWithGoogle')}</Text>
          </TouchableOpacity>
        )}
        {!config.configured ? (
          <Text style={[styles.setupNote, { color: theme.muted }]}>
            {t('auth.googleSetupNote')}
          </Text>
        ) : null}

        <View style={{ marginTop: 12 }}>
          <PrimaryButton
            label={t('auth.continueWithoutAccount')}
            icon={<User size={18} color={theme.onAccent} />}
            onPress={onGuest}
            disabled={busy}
          />
        </View>

        {busy ? <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 20 }} /> : null}

        <Card pastel="green" style={styles.privacyCard}>
          <IconChip icon={ShieldCheck} tone="green" size={40} />
          <Text style={[styles.privacyText, { color: theme.muted }]}>
            {t('auth.privacyNote')}
          </Text>
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24 },
  hero: { alignItems: 'center', marginTop: 12 },
  title: { fontSize: 34, fontFamily: FONT.extraBold, letterSpacing: -0.6, marginTop: 14 },
  tagline: { fontFamily: FONT.regular, fontSize: 15, marginTop: 4 },
  owlSays: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 16, textAlign: 'center' },
  body: { flex: 1, justifyContent: 'flex-end', marginTop: 32 },
  googleButton: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
    paddingVertical: 15,
  },
  googleG: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  googleGText: { fontSize: 17, fontFamily: FONT.extraBold },
  googleText: { fontSize: 15, fontFamily: FONT.bold },
  setupNote: { fontFamily: FONT.regular, fontSize: 12, marginTop: 8, textAlign: 'center' },
  privacyCard: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  privacyText: { flex: 1, fontFamily: FONT.regular, fontSize: 12, lineHeight: 18 },
});
