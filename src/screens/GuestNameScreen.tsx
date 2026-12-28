import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage, useTheme } from '../lib/store';
import { Card, FONT, OwlAvatar, PrimaryButton } from '../components/ui';

/**
 * Onboarding tamu: isi nama/username supaya aplikasi bisa menyapa.
 * Dibungkus KeyboardAvoidingView + ScrollView supaya kolom teks ikut
 * naik saat keyboard HP muncul dan tombol Lanjut tetap terlihat.
 */
export default function GuestNameScreen({ onSubmit }: { onSubmit: (name: string) => void }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[
          styles.root,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <OwlAvatar size={72} />
          <Text style={[styles.title, { color: theme.text }]}>{t('auth.guestTitle')}</Text>
          <Text style={[styles.sub, { color: theme.muted }]}>{t('auth.guestSubtitle')}</Text>
        </View>

        <View style={styles.body}>
          <Card style={styles.formCard}>
          <Text style={[styles.label, { color: theme.muted }]}>{t('auth.nameUsernameLabel')}</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text },
            ]}
            placeholder={t('auth.namePlaceholder')}
            placeholderTextColor={theme.muted}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={() => {
              if (name.trim()) onSubmit(name.trim());
            }}
          />
          <PrimaryButton label={t('auth.continueToHome')} onPress={() => onSubmit(name.trim())} disabled={!name.trim()} />
          <Text style={[styles.note, { color: theme.muted }]}>{t('auth.guestNote')}</Text>
          </Card>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flexGrow: 1, paddingHorizontal: 24 },
  hero: { alignItems: 'center', marginTop: 12 },
  title: { fontSize: 26, fontFamily: FONT.extraBold, letterSpacing: -0.4, marginTop: 16, textAlign: 'center' },
  sub: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 21, marginTop: 10, textAlign: 'center' },
  body: { flex: 1, justifyContent: 'flex-end', marginTop: 40 },
  formCard: { padding: 20 },
  label: { fontFamily: FONT.bold, fontSize: 13, marginBottom: 6 },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    fontFamily: FONT.regular,
    fontSize: 16,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  note: { fontFamily: FONT.regular, fontSize: 12, marginTop: 12, textAlign: 'center' },
});
