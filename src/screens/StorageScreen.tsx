import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ChevronRight, Copy, Database, Download, Smartphone, Trash2, Upload } from 'lucide-react-native';
import { useLanguage, useTheme, useZeitplan } from '../lib/store';
import { Card, FONT, IconChip, SubPageHeader } from '../components/ui';
import type { PastelTone } from '../components/ui';
import {
  buildBackupFile,
  parseBackupFile,
  sanitizeStateForBackup,
  shareBackupFile,
} from '../lib/backup';
import { errorMessage } from '../lib/saveImage';

/** Penyimpanan & Data: ukuran data lokal, cadangan manual, hapus data. */
export default function StorageScreen({ onBack }: { onBack: () => void }) {
  const { state, account, clearAll, importState } = useZeitplan();
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const [busy, setBusy] = useState(false);

  const sizeKb = useMemo(() => {
    const bytes = new TextEncoder().encode(JSON.stringify(state)).length;
    return (bytes / 1024).toFixed(1);
  }, [state]);

  const exportData = () => {
    if (busy) return;
    Alert.alert(t('storage.copyWarningTitle'), t('storage.copyWarningMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('storage.copyData'),
        onPress: async () => {
          try {
            const safeState = sanitizeStateForBackup(state);
            // Clipboard tidak perlu membawa hash pola/jawaban keamanan.
            safeState.lockPatternHash = null;
            safeState.lockSecurityQuestionId = null;
            safeState.lockSecurityAnswerHash = null;
            await Clipboard.setStringAsync(JSON.stringify(safeState, null, 2));
            Alert.alert(t('storage.copiedTitle'), t('storage.copiedMessage'));
          } catch {
            Alert.alert(t('storage.copyFailedTitle'), t('storage.copyFailedMessage'));
          }
        },
      },
    ]);
  };

  /**
   * Buat file cadangan (JSON) lalu buka lembar berbagi supaya pengguna
   * bisa menyimpannya (Drive/Files) atau mengirimnya ke diri sendiri
   * (WhatsApp/email). File berisi SELURUH data akun yang sedang aktif.
   */
  const createBackup = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const built = await buildBackupFile(state, account, language);
      if (!built.ok) {
        Alert.alert(t('storage.backupFailedTitle'), built.error);
        return;
      }
      const shared = await shareBackupFile(built.uri, language);
      if (!shared.ok) {
        Alert.alert(t('storage.shareFailedTitle'), shared.error ?? t('storage.shareFailedMessage'));
        return;
      }
      Alert.alert(
        t('storage.backupCreatedTitle'),
        t('storage.backupCreatedMessage', { fileName: built.fileName }),
      );
    } finally {
      setBusy(false);
    }
  };

  /**
   * Pulihkan dari file cadangan: pilih file JSON -> validasi -> minta
   * konfirmasi (karena data akun ini akan DIGANTI seluruhnya) -> impor.
   */
  const restoreBackup = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        // File dari WhatsApp/file manager sering ber-MIME lain; isi file
        // tetap divalidasi ketat oleh parseBackupFile.
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets || picked.assets.length === 0) return;
      const asset = picked.assets[0];
      if (typeof asset.size === 'number' && asset.size > 10 * 1024 * 1024) {
        Alert.alert(t('storage.fileTooLargeTitle'), t('storage.fileTooLargeMessage'));
        return;
      }
      const uri = asset.uri;
      let text: string;
      try {
        text = await new File(uri).text();
      } catch (err) {
        Alert.alert(t('storage.readFailedTitle'), errorMessage(err, language));
        return;
      }
      const parsed = parseBackupFile(text, language);
      if (!parsed.ok) {
        Alert.alert(t('storage.invalidBackupTitle'), parsed.error);
        return;
      }
      const dateLabel = parsed.exportedAt
        ? new Date(parsed.exportedAt).toLocaleDateString(
            language === 'en' ? 'en-US' : 'id-ID',
            {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            },
          )
        : t('storage.unknownDate');
      const counts = t('storage.backupCounts', {
        agenda: parsed.state.agenda.length,
        tasks: parsed.state.tasks.length,
        notes: parsed.state.notes.length,
      });
      const accountNote =
        parsed.accountName && account && parsed.accountName !== account.name
          ? t('storage.restoreAccountWarning', {
              backupAccount: parsed.accountName,
              currentAccount: account.name,
            })
          : '';
      const photoNote = parsed.photosStripped ? t('storage.restorePhotoNote') : '';
      Alert.alert(
        t('storage.restoreTitle'),
        t('storage.restoreMessage', {
          name: parsed.accountName || t('storage.defaultUserName'),
          date: dateLabel,
          counts,
          accountNote,
          photoNote,
        }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('storage.restoreConfirm'),
            onPress: () => {
              importState(parsed.state);
              Alert.alert(t('storage.restoredTitle'), t('storage.restoredMessage'));
            },
          },
        ],
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmClear = () => {
    if (busy) return;
    Alert.alert(t('storage.clearTitle'), t('storage.clearMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: clearAll },
    ]);
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title={t('storage.title')} onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.head}>
            <IconChip icon={Database} tone="blue" size={44} />
            <Text style={[styles.title, { color: theme.text }]}>{t('storage.localData')}</Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            {t('storage.localDataDesc')}
          </Text>
          <View style={styles.statGrid}>
            {(
              [
                { value: `${state.agenda.length}`, label: t('storage.statAgenda'), tone: 'blue' },
                { value: `${state.tasks.length}`, label: t('storage.statTasks'), tone: 'green' },
                {
                  value: `${state.notes.filter((n) => !n.deletedAt).length}`,
                  label: t('storage.statNotes'),
                  tone: 'purple',
                },
                {
                  value: `${state.notes.filter((n) => n.deletedAt).length}`,
                  label: t('storage.statTrashNotes'),
                  tone: 'pink',
                },
                { value: `±${sizeKb} KB`, label: t('storage.statSize'), tone: 'yellow' },
              ] as { value: string; label: string; tone: PastelTone }[]
            ).map((stat) => {
              const pastel = stat.tone === 'accent' ? null : theme.pastel[stat.tone];
              return (
                <View
                  key={stat.label}
                  style={[
                    styles.statBox,
                    { backgroundColor: pastel ? pastel.bg : theme.accentSoft },
                  ]}>
                  <Text
                    style={[
                      styles.statValue,
                      { color: pastel ? pastel.text : theme.text },
                    ]}>
                    {stat.value}
                  </Text>
                  <Text
                    style={[
                      styles.statLabel,
                      { color: pastel ? pastel.text : theme.muted },
                    ]}>
                    {stat.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>

        {/* Panduan pindah perangkat — cadangan manual (pilihan arya
            2026-12-09). Zeitplan tidak punya server, jadi tidak ada
            sinkronisasi otomatis; pindah perangkat memakai file cadangan. */}
        <Card style={styles.card}>
          <View style={styles.head}>
            <IconChip icon={Smartphone} tone="green" size={44} />
            <Text style={[styles.title, { color: theme.text }]}>{t('storage.moveDevice')}</Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            {t('storage.moveDeviceIntro')}
          </Text>
          {[
            t('storage.moveStep1'),
            t('storage.moveStep2'),
            t('storage.moveStep3'),
            t('storage.moveStep4'),
            t('storage.moveStep5'),
          ].map((step) => (
            <Text key={step} style={[styles.body, styles.step, { color: theme.muted }]}>
              {step}
            </Text>
          ))}
          <Text style={[styles.body, styles.step, { color: theme.muted }]}>
            {t('storage.moveNotes')}
          </Text>
        </Card>

        <Card style={styles.actionCard}>
          <TouchableOpacity style={styles.actionButton} onPress={createBackup} disabled={busy}>
            <IconChip icon={Download} tone="green" size={44} />
            <Text style={[styles.actionText, { color: theme.text }]}>
              {busy ? t('storage.processing') : t('storage.createBackup')}
            </Text>
            <ChevronRight size={18} color={theme.muted} />
          </TouchableOpacity>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <TouchableOpacity style={styles.actionButton} onPress={restoreBackup} disabled={busy}>
            <IconChip icon={Upload} tone="blue" size={44} />
            <Text style={[styles.actionText, { color: theme.text }]}>
              {busy ? t('storage.processing') : t('storage.restoreBackup')}
            </Text>
            <ChevronRight size={18} color={theme.muted} />
          </TouchableOpacity>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <TouchableOpacity style={styles.actionButton} onPress={exportData} disabled={busy}>
            <IconChip icon={Copy} tone="purple" size={44} />
            <Text style={[styles.actionText, { color: theme.text }]}>{t('storage.copyData')}</Text>
            <ChevronRight size={18} color={theme.muted} />
          </TouchableOpacity>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <TouchableOpacity style={styles.actionButton} onPress={confirmClear} disabled={busy}>
            <IconChip icon={Trash2} tone="pink" size={44} />
            <Text style={[styles.actionText, { color: theme.danger }]}>{t('storage.deleteAllData')}</Text>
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
  actionCard: { marginTop: 12, paddingHorizontal: 14, paddingVertical: 6 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 10 },
  title: { fontSize: 16, fontFamily: FONT.extraBold },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  step: { marginTop: 6 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  statBox: {
    borderRadius: 18,
    flexGrow: 1,
    minWidth: '30%',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  statValue: { fontSize: 16, fontFamily: FONT.extraBold },
  statLabel: { fontFamily: FONT.regular, fontSize: 11, marginTop: 2 },
  divider: { height: 1 },
  actionButton: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingVertical: 12 },
  actionText: { flex: 1, fontSize: 14, fontFamily: FONT.bold },
});
