import React, { useRef, useState } from 'react';
import { Alert, Image, Linking, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { Camera, ChevronRight, Download, HandHeart, RefreshCw, Scale, Send, Share2, Music2, Sparkles } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { getAppVersion, compareVersions } from '../lib/appVersion';
import { errorMessage, isNativeModuleMissingError, saveImageToGallery, shareImage } from '../lib/saveImage';
import { notifyUpdateAvailable } from '../lib/notifications';
import { Card, CenteredModal, FONT, IconChip, OwlImage, PrimaryButton, SubPageHeader } from '../components/ui';

/** Gambar QRIS Traktir admin (assets/qris-traktir.jpg, sudah dikecilkan). */
const QRIS_IMAGE = require('../../assets/qris-traktir.jpg');

/**
 * Tentang Zeitplan: nama + versi, periksa pembaruan, notifikasi pembaruan,
 * pengembang, media sosial, Traktir admin, Lisensi sumber terbuka.
 */
export default function AboutScreen({
  onBack,
  onOpenLicenses,
}: {
  onBack: () => void;
  onOpenLicenses: () => void;
}) {
  const { account, setUpdateNotifications, t, language } = useZeitplan();
  const { theme } = useTheme();
  const [traktirOpen, setTraktirOpen] = useState(false);
  // State proses DIPISAH per tombol (revisi v2.1.2): sebelumnya SATU
  // `traktirBusy` dipakai Simpan dan Bagikan bersama, sehingga proses
  // yang satu tampil di tombol yang lain.
  const [saveBusy, setSaveBusy] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  /** Versi ASLI dari build (app.json) — bukan lagi hardcode "1.0.0". */
  const appVersion = getAppVersion();

  // Ref ke kartu QRIS yang ditangkap sebagai gambar (judul + kode QR
  // + nama merchant). Tombol Simpan/Bagikan di LUAR kartu supaya tidak
  // ikut tertangkap. `collapsable={false}` wajib di Android.
  const qrisShotRef = useRef<any>(null);

  /**
   * Tangkap kartu QRIS sebagai PNG. null bila gagal (pesan sudah
   * ditampilkan di sini supaya pemanggil tidak perlu mengulang).
   *
   * Revisi v2.1.3 — akar masalah QRIS di APK 2.1.2: alur lama memakai
   * expo-image-manipulator untuk mengubah JPG aset menjadi PNG, tapi
   * manipulator native tidak bisa memuat aset ter-bundle
   * ("Could not load the image: assets_qristraktir") dan URI asetnya
   * bukan file:// sehingga berbagi juga ditolak ("Only local file
   * URLs are supported"). Sekarang QRIS ditangkap dari tampilan yang
   * sudah dirender di layar (view-shot, pola yang sama dengan gambar
   * streak dan tabel mingguan) sehingga tidak ada lagi ketergantungan
   * pada URI aset.
   */
  const captureQris = async (): Promise<string | null> => {
    if (!qrisShotRef.current) return null;
    try {
      return await captureRef(qrisShotRef, { format: 'png', quality: 1 });
    } catch (err) {
      if (isNativeModuleMissingError(err)) {
        Alert.alert(
          t('about.qrisCaptureUnavailableTitle'),
          t('about.captureUnavailableMessage'),
        );
      } else {
        Alert.alert(t('about.qrisCaptureFailedTitle'), t('about.errorTryAgain', { error: errorMessage(err, language) }));
      }
      return null;
    }
  };

  /** Simpan QRIS ke galeri sebagai file gambar PNG. */
  const saveQris = async () => {
    if (saveBusy || shareBusy) return;
    setSaveBusy(true);
    try {
      const uri = await captureQris();
      if (!uri) return;
      const res = await saveImageToGallery(uri, language);
      if (res.ok) {
        Alert.alert(t('about.qrisSavedTitle'), t('about.qrisSavedMessage'));
        return;
      }
      if (res.reason === 'permission') {
        Alert.alert(
          t('about.galleryPermissionTitle'),
          t('about.qrisGalleryPermissionMessage'),
        );
        return;
      }
      Alert.alert(
        t('about.saveFailedTitle'),
        t('about.qrisSaveFailedMessage', { detail: res.error ? ` (${res.error})` : '' }),
        [
          { text: t('common.close'), style: 'cancel' },
          {
            text: t('common.share'),
            onPress: () => {
              void (async () => {
                const r = await shareImage(uri, t('about.shareQrisTitle'), language);
                if (!r.ok) {
                  Alert.alert(t('about.shareFailedTitle'), t('about.errorTryAgain', { error: r.error ?? t('about.qrisShareFailedFallback') }));
                }
              })();
            },
          },
        ],
      );
    } catch (err) {
      Alert.alert(t('about.saveFailedTitle'), t('about.qrisSaveFailedErrorMessage', { error: errorMessage(err, language) }));
    } finally {
      setSaveBusy(false);
    }
  };

  const shareQris = async () => {
    if (saveBusy || shareBusy) return;
    setShareBusy(true);
    try {
      const uri = await captureQris();
      if (!uri) return;
      const res = await shareImage(uri, t('about.shareQrisTitle'), language);
      if (!res.ok) {
        Alert.alert(t('about.shareFailedTitle'), t('about.errorTryAgain', { error: res.error ?? t('about.qrisShareFailedFallback') }));
      }
    } catch (err) {
      Alert.alert(t('about.shareFailedTitle'), t('about.qrisShareFailedErrorMessage', { error: errorMessage(err, language) }));
    } finally {
      setShareBusy(false);
    }
  };

  /**
   * Periksa pembaruan NYATA (revisi v2.1.2): bandingkan versi terpasang
   * dengan versi di app.json branch main repo publik. Sebelumnya alert
   * ini hardcode "v1.0.0 — versi terbaru". Bila ada versi lebih baru,
   * tampilkan alert yang benar DAN kirim notifikasi pembaruan bila
   * toggle menyala.
   */
  const checkUpdate = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      // Batas waktu 10 detik + satu kali percobaan ulang: di HP arya
      // pemeriksaan pernah gagal sekali ("Tidak bisa memeriksa
      // pembaruan") walau internet menyala — kemungkinan fetch
      // menggantung atau GitHub sempat tidak merespons.
      const fetchVersion = async (): Promise<string> => {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 10000);
        try {
          // Cache-buster: raw.githubusercontent menyimpan cache; tanpa
          // ini, setelah versi baru di-push, HP bisa menerima app.json
          // lama dan mengira sudah versi terbaru.
          const res = await fetch(
            `https://raw.githubusercontent.com/aryaxrya/Zeitplan/main/app.json?t=${Date.now()}`,
            { signal: ctrl.signal },
          );
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const remote = (await res.json()) as {
            version?: unknown;
            expo?: { version?: unknown };
          };
          const latest =
            typeof remote.expo?.version === 'string'
              ? remote.expo.version
              : typeof remote.version === 'string'
                ? remote.version
                : '';
          if (!latest) throw new Error('Versi tidak ditemukan.');
          return latest;
        } finally {
          clearTimeout(timer);
        }
      };
      let latest: string;
      try {
        latest = await fetchVersion();
      } catch {
        latest = await fetchVersion();
      }
      const current = appVersion;
      if (compareVersions(current, latest) < 0) {
        // Pembaruan tersedia: beri tombol Unduh yang langsung membuka
        // halaman unduh, bukan sekadar menyuruh pengguna membuka situs
        // sendiri (revisi v2.1.4 — "Periksa pembaruan disesuaikan lagi").
        Alert.alert(
          t('about.updateAvailableTitle'),
          t('about.updateAvailableMessage', { latest, current: current || '—' }),
          [
            { text: t('about.later'), style: 'cancel' },
            {
              text: t('common.download'),
              onPress: () => openLink('https://www.zeitplan.my.id', t('about.downloadPageLabel')),
            },
          ],
        );
        if (account?.updateNotifications) {
          void notifyUpdateAvailable(latest, language);
        }
      } else {
        Alert.alert(
          t('about.upToDateTitle'),
          t('about.upToDateMessage', { version: current || '—' }),
        );
      }
    } catch {
      Alert.alert(
        t('about.checkUpdateFailedTitle'),
        t('about.checkUpdateFailedMessage'),
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  const openLink = (url: string, label: string) => {
    Linking.openURL(url).catch(() =>
      Alert.alert(t('about.openLinkFailedTitle'), t('about.openLinkFailedMessage', { label })),
    );
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title={t('about.title')} onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <OwlImage size={72} />
          <Text style={[styles.appName, { color: theme.text }]}>Zeitplan</Text>
          <Text style={[styles.version, { color: theme.muted }]}>{t('about.versionLine', { version: appVersion || '—' })}</Text>
          <Text style={[styles.desc, { color: theme.muted }]}>
            {t('about.description')}
          </Text>
        </View>

        <Card style={styles.card}>
          <TouchableOpacity style={styles.row} onPress={checkUpdate} disabled={checkingUpdate}>
            <IconChip icon={RefreshCw} tone="green" size={44} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>{t('about.checkUpdate')}</Text>
              <Text style={[styles.rowDesc, { color: theme.muted }]}>
                {checkingUpdate ? t('about.checking') : t('about.installedVersion', { version: appVersion || '—' })}
              </Text>
            </View>
            <ChevronRight size={18} color={theme.muted} />
          </TouchableOpacity>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <View style={styles.row}>
            <IconChip icon={Sparkles} tone="yellow" size={44} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>{t('about.updateNotifications')}</Text>
              <Text style={[styles.rowDesc, { color: theme.muted }]}>
                {t('about.updateNotificationsDesc')}
              </Text>
            </View>
            <Switch
              accessibilityLabel={t('about.updateNotifications')}
              value={account?.updateNotifications ?? false}
              onValueChange={setUpdateNotifications}
              trackColor={{ false: theme.border, true: theme.accentSolid }}
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.sectionLabel, { color: theme.text }]}>{t('about.developer')}</Text>
          <Text style={[styles.body, { color: theme.muted }]}>ARYAXRYA</Text>
          <TouchableOpacity
            style={styles.socialRow}
            onPress={() => openLink('https://t.me/aryaxdevz', 'Telegram')}>
            <IconChip icon={Send} tone="blue" size={40} />
            <Text style={[styles.socialText, { color: theme.text }]}>Telegram: t.me/aryaxdevz</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.socialRow}
            onPress={() =>
              openLink('https://www.instagram.com/aryaxrya?dmpr=Y2huMzd6eHYwNmVi', 'Instagram')
            }>
            <IconChip icon={Camera} tone="pink" size={40} />
            <Text style={[styles.socialText, { color: theme.text }]}>Instagram: @aryaxrya</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.socialRow}
            onPress={() =>
              openLink('https://www.tiktok.com/@aryaxrya?_r=1&_t=ZS-9C1eVlnlpJq', 'TikTok')
            }>
            <IconChip icon={Music2} tone="purple" size={40} />
            <Text style={[styles.socialText, { color: theme.text }]}>TikTok: @aryaxrya</Text>
          </TouchableOpacity>
        </Card>

        <View style={{ marginTop: 16 }}>
          <PrimaryButton
            label={t('about.treatAdmin')}
            icon={<HandHeart size={18} color={theme.onAccent} />}
            onPress={() => setTraktirOpen(true)}
          />
        </View>
        <Text style={[styles.traktirNote, { color: theme.muted }]}>
          {t('about.treatNote')}
        </Text>

        {/* Pop-up Traktir: QRIS + merchant + simpan/bagikan */}
        <CenteredModal visible={traktirOpen} onClose={() => setTraktirOpen(false)}>
          {/* Kartu yang ditangkap sebagai gambar (latar putih supaya
              kode QR tetap terbaca): judul + gambar QRIS + merchant +
              petunjuk. Tombol di luar kartu supaya tidak ikut tertangkap. */}
          <View ref={qrisShotRef} collapsable={false} style={styles.qrisShot}>
            {/* Teks di dalam kartu QRIS memakai warna GELAP tetap (bukan
                theme.text/theme.muted): kartu ini latarnya selalu putih
                (#FFFFFF, supaya kode QR terbaca dan hasil simpan konsisten).
                Revisi v2.1.5: di mode gelap, theme.text putih di atas kartu
                putih membuat "Dukung Zeitplan" dan "ARYADANA" tidak
                kelihatan, dan petunjuknya hampir tidak terbaca. */}
            <Text style={[styles.qrisTitle, { color: '#03195B' }]}>{t('about.supportZeitplan')}</Text>
            <Image source={QRIS_IMAGE} style={styles.qrisImage} resizeMode="contain" />
            <Text style={[styles.qrisMerchant, { color: '#03195B' }]}>ARYADANA</Text>
            <Text style={[styles.qrisHint, { color: '#4B5E80' }]}>
              {t('about.qrisHint')}
            </Text>
          </View>
          <View style={styles.qrisActions}>
            <TouchableOpacity
              style={[styles.qrisButton, { backgroundColor: theme.accentSolid }]}
              onPress={saveQris}
              disabled={saveBusy || shareBusy}>
              <Download size={16} color={theme.onAccent} />
              <Text style={[styles.qrisButtonText, { color: theme.onAccent }]}>
                {saveBusy ? t('about.saving') : t('about.saveQris')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.qrisButton, { backgroundColor: theme.chipBg }]}
              onPress={shareQris}
              disabled={saveBusy || shareBusy}>
              <Share2 size={16} color={theme.text} />
              <Text style={[styles.qrisButtonText, { color: theme.text }]}>
                {shareBusy ? t('about.processing') : t('common.share')}
              </Text>
            </TouchableOpacity>
          </View>
        </CenteredModal>

        <Card style={styles.card}>
          <TouchableOpacity style={styles.row} onPress={onOpenLicenses}>
            <IconChip icon={Scale} tone="purple" size={44} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>{t('licenses.title')}</Text>
              <Text style={[styles.rowDesc, { color: theme.muted }]}>
                {t('about.licensesDesc')}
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
  hero: { alignItems: 'center', marginTop: 8 },
  appName: { fontSize: 24, fontFamily: FONT.extraBold, letterSpacing: -0.4, marginTop: 12 },
  version: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  desc: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 10, textAlign: 'center' },
  card: { marginTop: 14 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingVertical: 4 },
  rowLabel: { fontFamily: FONT.bold, fontSize: 14 },
  rowDesc: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  divider: { height: 1, marginVertical: 8 },
  sectionLabel: { fontSize: 16, fontFamily: FONT.extraBold, marginBottom: 6 },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  socialRow: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 12 },
  socialText: { fontFamily: FONT.bold, fontSize: 13 },
  traktirNote: { fontFamily: FONT.regular, fontSize: 12, marginTop: 8, textAlign: 'center' },
  qrisShot: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12 },
  qrisTitle: { fontSize: 18, fontFamily: FONT.bold, marginBottom: 12, textAlign: 'center' },
  qrisImage: { alignSelf: 'center', borderRadius: 16, height: 260, width: 260 },
  qrisMerchant: { fontSize: 16, fontFamily: FONT.bold, marginTop: 12, textAlign: 'center' },
  qrisHint: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 6, textAlign: 'center' },
  qrisActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  qrisButton: {
    alignItems: 'center',
    borderRadius: 16,
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 12,
  },
  qrisButtonText: { fontFamily: FONT.bold, fontSize: 14 },
});
