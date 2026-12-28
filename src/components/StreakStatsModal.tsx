import React, { useRef, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { Info, Share2 } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { errorMessage, isNativeModuleMissingError, saveImageToGallery, shareImage } from '../lib/saveImage';
import { CenteredModal, FONT, PrimaryButton } from './ui';
import { FlameIcon, getFlameStages, getStreakStage, weekProgress } from './FlameIcon';

/**
 * Pop-up statistik streak (permintaan arya 2026-12-08, mengikuti gambar
 * referensi, lalu dirombak 2026-12-08 menjadi sistem target 7 hari):
 * api bertahap, angka streak, level + jarak ke minggu berikutnya,
 * progress bar 7 hari, dan tiga statistik — SEMUANYA dihitung dari
 * data asli di store (tidak ada angka karangan; aplikasi TIDAK punya
 * sistem "pemulihan"/beku streak, jadi statistik ketiga memakai jumlah
 * tugas selesai yang nyata).
 *
 * Sistem api 4 tahap (1 minggu = 1 tahap): Minggu 1 Api Emas
 * (kuning keemasan), Minggu 2 Api Oranye, Minggu 3 Api Merah Membara,
 * Minggu 4 Api Inferno. Di atas 28 hari tetap Inferno.
 *
 * Kartu statistik mengikuti TEMA APLIKASI (revisi 2026-12-08):
 * mode gelap → kartu navy solid seperti kartu lain di aplikasi, mode
 * terang → kartu putih. Hasil tangkapan gambar untuk dibagikan ikut
 * mengikuti tema, bukan lagi selalu hitam.
 */
export default function StreakStatsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const {
    streak,
    longestStreak,
    totalActiveDays,
    state,
    showStreakOnHome,
    setShowStreakOnHome,
    t,
    language,
  } = useZeitplan();
  const { theme } = useTheme();
  const shotRef = useRef<any>(null);
  // State proses DIPISAH per tombol (revisi v2.1.2 — laporan arya):
  // sebelumnya SATU `busy` dipakai bersama, sehingga saat menyimpan,
  // yang menampilkan "Memproses…" malah tombol "Bagikan gambar".
  // Masing-masing tombol kini menampilkan prosesnya sendiri.
  const [sharingBusy, setSharingBusy] = useState(false);
  const [savingBusy, setSavingBusy] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const doneCount = state.tasks.filter((t) => t.done).length;
  const stage = getStreakStage(streak, language);
  const wp = weekProgress(streak);

  /** Tangkap kartu statistik sebagai PNG. null bila gagal. */
  const captureCard = async (): Promise<string | null> => {
    if (!shotRef.current) return null;
    try {
      return await captureRef(shotRef, { format: 'png', quality: 1 });
    } catch (err) {
      // Pesan generik bila modul native memang tidak ada; error lain
      // menampilkan pesan aslinya supaya terlacak.
      if (isNativeModuleMissingError(err)) {
        Alert.alert(
          t('streak.shareUnavailableTitle'),
          t('streak.shareUnavailableBody'),
        );
      } else {
        Alert.alert(
          t('streak.captureFailedTitle'),
          t('streak.errorRetry', { error: errorMessage(err, language) }),
        );
      }
      return null;
    }
  };

  const shareImageAction = async () => {
    if (sharingBusy || savingBusy) return;
    setSharingBusy(true);
    try {
      const uri = await captureCard();
      if (!uri) return;
      const res = await shareImage(uri, t('streak.shareTitle'), language);
      if (!res.ok) {
        Alert.alert(
          t('streak.shareFailedTitle'),
          t('streak.errorRetry', { error: res.error ?? t('streak.shareFailedFallback') }),
        );
      }
    } finally {
      setSharingBusy(false);
    }
  };

  const saveImageAction = async () => {
    if (sharingBusy || savingBusy) return;
    setSavingBusy(true);
    try {
      const uri = await captureCard();
      if (!uri) return;
      const res = await saveImageToGallery(uri, language);
      if (res.ok) {
        Alert.alert(t('streak.savedTitle'), t('streak.savedBody'));
        return;
      }
      if (res.reason === 'permission') {
        Alert.alert(
          t('streak.galleryPermissionTitle'),
          t('streak.galleryPermissionBody'),
        );
        return;
      }
      // Gagal simpan: tampilkan pesan error aslinya + tawarkan Bagikan
      // sebagai jalan keluar (lewat lembar berbagi, gambar tetap bisa
      // disimpan pengguna secara manual).
      Alert.alert(
        t('streak.saveFailedTitle'),
        t('streak.saveFailedBody', { detail: res.error ? ` (${res.error})` : '' }),
        [
          { text: t('common.close'), style: 'cancel' },
          {
            text: t('streak.share'),
            onPress: () => {
              void (async () => {
                const r = await shareImage(uri, t('streak.shareTitle'), language);
                if (!r.ok) {
                  Alert.alert(
                    t('streak.shareFailedTitle'),
                    t('streak.errorRetry', {
                      error: r.error ?? t('streak.shareFailedFallbackShort'),
                    }),
                  );
                }
              })();
            },
          },
        ],
      );
    } finally {
      setSavingBusy(false);
    }
  };

  return (
    <CenteredModal visible={visible} onClose={onClose}>
      {/* Kartu yang ditangkap sebagai gambar: mengikuti tema aplikasi. */}
      <View
        ref={shotRef}
        collapsable={false}
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.glassBorder },
        ]}>
        <View style={styles.topRow}>
          {/* Api tanpa lingkaran di belakangnya (dihapus 2026-12-08):
              cahaya glow + percikan sudah ada di dalam FlameIcon. */}
          <View style={styles.flameWrap}>
            <FlameIcon streak={streak} size={96} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.level, { color: theme.muted }]}>
              {stage.stage === 0
                ? stage.name
                : t('streak.stageWeek', { name: stage.name, week: stage.week })}
            </Text>
            <Text style={[styles.bigNumber, { color: theme.text }]}>{streak}</Text>
            <Text style={[styles.daysLabel, { color: theme.muted }]}>
              {t('streak.daysInARow')}
            </Text>
          </View>
        </View>

        <Text style={[styles.milestoneLine, { color: theme.text }]}>
          {wp.atPeak
            ? t('streak.atPeak', { name: stage.name })
            : stage.stage === 4
              ? t('streak.daysToPeak', { name: stage.name, days: wp.daysLeft })
              : stage.stage === 0
                ? t('streak.daysToLight', { days: wp.daysLeft })
                : wp.daysLeft === 1
                  ? t('streak.nextWeekInOneDay', { week: wp.week + 1 })
                  : t('streak.nextWeekInDays', { week: wp.week + 1, days: wp.daysLeft })}
        </Text>
        <View style={[styles.progressBar, { backgroundColor: theme.track }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(wp.progress * 100)}%`,
                backgroundColor: stage.colors[1],
              },
            ]}
          />
        </View>
        <Text style={[styles.progressNote, { color: theme.muted }]}>
          {wp.atPeak
            ? t('streak.allTargetsMet')
            : streak === 0
              ? t('streak.stage0Desc')
              : t('streak.dayOfWeek', { day: wp.dayInWeek })}
        </Text>

        <View style={styles.statsRow}>
          <View style={[styles.stat, { backgroundColor: theme.pastel.purple.bg }]}>
            <Text style={[styles.statNumber, { color: theme.pastel.purple.text }]}>
              {longestStreak}
            </Text>
            <Text style={[styles.statLabel, { color: theme.pastel.purple.text }]}>
              {t('streak.longest')}
            </Text>
          </View>
          <View style={[styles.stat, { backgroundColor: theme.pastel.blue.bg }]}>
            <Text style={[styles.statNumber, { color: theme.pastel.blue.text }]}>
              {totalActiveDays}
            </Text>
            <Text style={[styles.statLabel, { color: theme.pastel.blue.text }]}>
              {t('streak.totalDays')}
            </Text>
          </View>
          <View style={[styles.stat, { backgroundColor: theme.pastel.green.bg }]}>
            <Text style={[styles.statNumber, { color: theme.pastel.green.text }]}>
              {doneCount}
            </Text>
            <Text style={[styles.statLabel, { color: theme.pastel.green.text }]}>
              {t('streak.tasksDone')}
            </Text>
          </View>
        </View>

        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, { color: theme.text }]}>
            {t('streak.showOnHome')}
          </Text>
          <Switch
            accessibilityLabel={t('streak.showOnHome')}
            value={showStreakOnHome}
            onValueChange={setShowStreakOnHome}
            trackColor={{ false: theme.track, true: theme.accentSolid }}
            thumbColor={theme.card}
          />
        </View>
      </View>

      {/* Tombol info target api — di LUAR kartu yang ditangkap, supaya
          gambar yang dibagikan tetap bersih. */}
      <TouchableOpacity
        style={styles.infoButton}
        onPress={() => setShowInfo((v) => !v)}
        accessibilityLabel={t('streak.infoLabel')}>
        <Info size={18} color={theme.accent} />
        <Text style={[styles.infoButtonText, { color: theme.accent }]}>
          {showInfo ? t('streak.hideInfo') : t('streak.info')}
        </Text>
      </TouchableOpacity>

      {showInfo ? (
        <View
          style={[
            styles.infoPanel,
            { backgroundColor: theme.chipBg, borderColor: theme.glassBorder },
          ]}>
          <Text style={[styles.infoTitle, { color: theme.text }]}>
            {t('streak.infoTitle')}
          </Text>
          <Text style={[styles.infoDesc, { color: theme.muted }]}>
            {t('streak.infoDesc')}
          </Text>
          {getFlameStages(language)
            .slice(1)
            .map((s) => (
              <View key={s.stage} style={styles.infoRow}>
                <FlameIcon streak={(s.week - 1) * 7 + 1} size={30} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.infoStageName, { color: theme.text }]}>
                    {t('streak.stageWeek', { name: s.name, week: s.week })}
                  </Text>
                  <Text style={[styles.infoStageDesc, { color: theme.muted }]}>
                    {t('streak.stageRangeDesc', { range: s.dayRange, desc: s.desc })}
                  </Text>
                </View>
              </View>
            ))}
        </View>
      ) : null}

      <View style={{ marginTop: 14 }}>
        <PrimaryButton
          label={sharingBusy ? t('streak.processing') : t('streak.shareImage')}
          icon={<Share2 size={18} color={theme.onAccent} />}
          onPress={shareImageAction}
          disabled={sharingBusy || savingBusy}
        />
      </View>
      <TouchableOpacity
        style={styles.saveLink}
        onPress={saveImageAction}
        disabled={sharingBusy || savingBusy}
        accessibilityLabel={t('streak.saveToGalleryLabel')}>
        <Text style={[styles.saveLinkText, { color: theme.accent }]}>
          {savingBusy ? t('streak.saving') : t('streak.saveToGallery')}
        </Text>
      </TouchableOpacity>
    </CenteredModal>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 20,
  },
  topRow: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  flameWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  level: { fontFamily: FONT.bold, fontSize: 16 },
  bigNumber: { fontFamily: FONT.extraBold, fontSize: 56, lineHeight: 62, letterSpacing: -1 },
  daysLabel: { fontFamily: FONT.regular, fontSize: 14 },
  milestoneLine: { fontFamily: FONT.bold, fontSize: 16, marginTop: 18 },
  progressBar: {
    borderRadius: 999,
    height: 12,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressFill: { borderRadius: 999, height: 12 },
  progressNote: { fontFamily: FONT.regular, fontSize: 12, marginTop: 6 },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  stat: {
    alignItems: 'center',
    borderRadius: 20,
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 14,
  },
  statNumber: { fontFamily: FONT.extraBold, fontSize: 22 },
  statLabel: { fontFamily: FONT.medium, fontSize: 12, marginTop: 2, textAlign: 'center' },
  toggleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  toggleLabel: { fontFamily: FONT.bold, fontSize: 16 },
  infoButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 12,
  },
  infoButtonText: { fontFamily: FONT.bold, fontSize: 14 },
  infoPanel: {
    borderRadius: 22,
    borderWidth: 1,
    marginTop: 4,
    padding: 14,
  },
  infoTitle: { fontFamily: FONT.bold, fontSize: 15 },
  infoDesc: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 4 },
  infoRow: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 12 },
  infoStageName: { fontFamily: FONT.bold, fontSize: 14 },
  infoStageDesc: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, marginTop: 2 },
  saveLink: { alignItems: 'center', paddingVertical: 12 },
  saveLinkText: { fontFamily: FONT.bold, fontSize: 14 },
});
