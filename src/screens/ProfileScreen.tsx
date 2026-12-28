import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  Camera,
  Check,
  ChevronRight,
  Database,
  Languages,
  ListChecks,
  NotebookPen,
  Palette,
  Pencil,
  Settings2,
  Share2,
  Info,
  User,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { FlameIcon } from '../components/FlameIcon';
import { useLanguage, useTheme, useZeitplan } from '../lib/store';
import type { TranslationKey } from '../lib/i18n';
import { addDaysKey, dayNameShort, parseKey, todayKey } from '../lib/dates';
import { Card, FONT, CenteredModal, IconChip, PrimaryButton, ProfilePhoto, SectionTitle, TAB_BAR_CLEARANCE } from '../components/ui';
import type { PastelTone } from '../components/ui';

export type ProfilePage = 'theme' | 'account' | 'sharing' | 'storage' | 'settings' | 'about';

/**
 * Ikon menu disimpan sebagai KOMPONEN Lucide (bukan elemen jadi)
 * supaya bisa dirender di dalam IconChip pastel dengan warna yang
 * mengikuti nada chip dan tema (v2.1.8).
 */
type MenuIcon = LucideIcon;

interface MenuItem {
  /** Halaman tujuan; kosong untuk item aksi (mis. bahasa). */
  page?: ProfilePage;
  /** Aksi khusus di layar ini (v2.1.8: pilihan bahasa). */
  action?: 'language';
  /** Kunci kamus label/desc; kosong untuk item aksi bahasa. */
  labelKey?: TranslationKey;
  descKey?: TranslationKey;
  icon: MenuIcon;
  /** Nada pastel chip ikon (v2.1.8 Soft Pastel Bento). */
  tone: PastelTone;
}

/**
 * Menu tergrup dalam kartu bento terpisah (model baru v2.1.8, seperti
 * referensi My Account): tampilan & akun, jadwal & data, lalu lainnya.
 */
const MENU_GROUPS: MenuItem[][] = [
  [
    { page: 'theme', labelKey: 'theme.appTitle', descKey: 'profile.menuThemeDesc', icon: Palette, tone: 'purple' },
    // Label/desc item bahasa diisi dari t() saat render (dua bahasa).
    { action: 'language', icon: Languages, tone: 'green' },
    { page: 'account', labelKey: 'auth.accountTitle', descKey: 'profile.menuAccountDesc', icon: User, tone: 'blue' },
  ],
  [
    { page: 'sharing', labelKey: 'profile.menuSharing', descKey: 'profile.menuSharingDesc', icon: Share2, tone: 'green' },
    { page: 'storage', labelKey: 'storage.title', descKey: 'profile.menuStorageDesc', icon: Database, tone: 'yellow' },
  ],
  [
    { page: 'settings', labelKey: 'settings.title', descKey: 'profile.menuSettingsDesc', icon: Settings2, tone: 'pink' },
    { page: 'about', labelKey: 'profile.menuAbout', descKey: 'profile.menuAboutDesc', icon: Info, tone: 'accent' },
  ],
];

/** Nada pastel batang grafik mingguan (hari ini memakai aksen tema). */
const WEEK_BAR_TONES: PastelTone[] = ['purple', 'blue', 'green', 'yellow', 'pink', 'purple'];

/**
 * Warna batang mode gelap (v2.1.9): pastel bento mode gelap adalah
 * latar kartu redup (kontras ±1,1:1 terhadap kartu) sehingga batang
 * nyaris tidak terlihat. Di mode gelap batang memakai warna jenuh
 * terang per nada (kontras ≥5,3:1 terhadap kartu gelap); mode terang
 * tetap pastel seperti sebelumnya.
 */
const WEEK_BAR_DARK_COLORS: Record<Exclude<PastelTone, 'accent'>, string> = {
  purple: '#A78BFA',
  blue: '#60A5FA',
  green: '#34D399',
  yellow: '#FBBF24',
  pink: '#F472B6',
};

/**
 * Grafik statistik mingguan (v2.1.8): batang tugas selesai per hari
 * untuk 7 hari terakhir (hari ini paling kanan, berwarna aksen;
 * hari lain pastel). Datanya NYATA dari `tasks[].completedAt`, dengan
 * `completedDates` sebagai lantai 1 untuk riwayat lama yang tugasnya
 * sudah dihapus / belum punya completedAt — hari tanpa tugas selesai
 * tampil 0, tidak ada angka karangan.
 */
function WeeklyStatsCard() {
  const { state } = useZeitplan();
  const { theme, isDark } = useTheme();
  const { language, t } = useLanguage();
  const today = todayKey();
  const days = Array.from({ length: 7 }, (_, i) => {
    const key = addDaysKey(today, i - 6);
    const completedAtCount = state.tasks.filter((task) => task.completedAt === key).length;
    const count = Math.max(completedAtCount, state.completedDates.includes(key) ? 1 : 0);
    const weekday = (parseKey(key).getDay() + 6) % 7; // 0 = Senin
    return { key, count, label: dayNameShort(weekday, language), isToday: key === today };
  });
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const max = Math.max(1, ...days.map((d) => d.count));
  const BAR_MAX_HEIGHT = 96;

  return (
    <Card style={styles.weeklyCard}>
      <View style={styles.weeklyHeader}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.weeklyTitle, { color: theme.text }]}>
            {t('stats.weeklyTitle')}
          </Text>
          <Text style={[styles.weeklySubtitle, { color: theme.muted }]}>
            {t('stats.weeklySubtitle')}
          </Text>
        </View>
        <View style={[styles.weeklyTotalPill, { backgroundColor: theme.accentSoft }]}>
          <Text style={[styles.weeklyTotalText, { color: theme.accent }]}>
            {total === 1 ? t('stats.weeklyTotalOne') : t('stats.weeklyTotal', { count: total })}
          </Text>
        </View>
      </View>

      <View style={styles.weeklyBars}>
        {days.map((day, idx) => {
          const tone = WEEK_BAR_TONES[idx % WEEK_BAR_TONES.length];
          const pastel = tone === 'accent' ? null : theme.pastel[tone];
          const darkBar = tone === 'accent' ? theme.accentSolid : WEEK_BAR_DARK_COLORS[tone];
          const barColor = day.isToday
            ? theme.accentSolid
            : isDark
              ? darkBar
              : pastel?.bg;
          const valueColor = day.isToday
            ? theme.accent
            : isDark
              ? darkBar
              : pastel?.text;
          const height =
            day.count === 0 ? 6 : Math.max(14, Math.round((day.count / max) * BAR_MAX_HEIGHT));
          return (
            <View
              key={day.key}
              style={styles.weeklyBarCol}
              accessibilityLabel={t('stats.barLabel', { day: day.label, count: day.count })}>
              <Text style={[styles.weeklyValue, { color: valueColor }]}>{day.count}</Text>
              <View
                style={[
                  styles.weeklyBar,
                  {
                    height,
                    backgroundColor:
                      day.count === 0 ? (isDark ? theme.border : theme.track) : barColor,
                    borderWidth: isDark ? 1 : 0,
                    borderColor: theme.glassBorder,
                  },
                ]}
              />
              <Text
                style={[
                  styles.weeklyDay,
                  { color: day.isToday ? theme.accent : theme.muted },
                  day.isToday ? styles.weeklyDayToday : undefined,
                ]}>
                {day.label}
              </Text>
            </View>
          );
        })}
      </View>

      {total === 0 ? (
        <Text style={[styles.weeklyEmpty, { color: theme.muted }]}>
          {t('stats.weeklyEmpty')}
        </Text>
      ) : null}
    </Card>
  );
}

/**
 * Profil: foto bisa diganti dari galeri (dengan crop manual),
 * username bisa diganti maks. 1x seminggu, lalu menu halaman sendiri.
 * Kartu statistik bisa DITEKAN: streak → pop-up statistik streak,
 * tugas selesai → layar Tugas (filter Selesai), catatan → layar Catatan.
 */
export default function ProfileScreen({
  onOpenPage,
  onOpenStreakStats,
  onOpenTasksDone,
  onOpenNotes,
  onScroll,
}: {
  /** Sinyal scroll ke Shell untuk navbar interaktif (menyusut saat scroll). */
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onOpenPage: (page: ProfilePage) => void;
  onOpenStreakStats: () => void;
  onOpenTasksDone: () => void;
  onOpenNotes: () => void;
}) {
  const { state, account, streak, setUserName, setProfilePhoto } = useZeitplan();
  const { theme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const [languageModal, setLanguageModal] = useState(false);
  const doneCount = state.tasks.filter((t) => t.done).length;
  const [nameModal, setNameModal] = useState(false);
  const [newName, setNewName] = useState('');
  // Foto profil BESAR (revisi v2.1.2, permintaan arya): ketuk foto
  // menampilkan foto besar; foto HANYA bisa diganti lewat tombol kamera
  // kecil di kanan bawah (sebelumnya ketuk foto langsung membuka pemilih).
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      Alert.alert(t('profile.galleryPermissionTitle'), t('profile.galleryPermissionMessage'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      // allowsEditing: user bisa memotong/menyesuaikan ukuran foto sendiri.
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setProfilePhoto(result.assets[0].uri);
    }
  };

  const saveName = () => {
    const clean = newName.trim();
    if (!clean) {
      Alert.alert(t('profile.usernameEmptyTitle'), t('profile.usernameEmptyMessage'));
      return;
    }
    const res = setUserName(clean);
    if (!res.ok) {
      Alert.alert(
        t('profile.usernameCooldownTitle'),
        t('profile.usernameCooldownMessage', {
          date: res.nextAllowed ?? t('profile.nextWeek'),
        }),
      );
      return;
    }
    setNameModal(false);
    setNewName('');
  };

  return (
    <ScrollView
      style={styles.root}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}>
      <Card pastel="accent" style={styles.profileHead}>
        <View style={styles.photoWrap}>
          <TouchableOpacity
            onPress={() => {
              if (account?.photoUri) setPhotoViewerOpen(true);
            }}
            accessibilityLabel={t('profile.viewPhoto')}
            activeOpacity={account?.photoUri ? 0.8 : 1}>
            <ProfilePhoto photoUri={account?.photoUri} size={88} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.cameraBadge, { backgroundColor: theme.accentSolid }]}
            onPress={pickPhoto}
            accessibilityLabel={t('profile.changePhoto')}>
            <Camera size={14} color={theme.onAccent} />
          </TouchableOpacity>
        </View>
        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: theme.text }]}>{account?.name ?? state.userName}</Text>
          <TouchableOpacity
            onPress={() => {
              setNewName(account?.name ?? state.userName);
              setNameModal(true);
            }}
            accessibilityLabel={t('profile.editUsername')}>
            <Pencil size={16} color={theme.accent} />
          </TouchableOpacity>
        </View>
        <Text style={[styles.tagline, { color: theme.muted }]}>
          {account?.mode === 'google'
            ? account.email
              ? t('auth.loggedInWithGoogleEmail', { email: account.email })
              : t('auth.loggedInWithGoogle')
            : t('auth.guestMode')}
        </Text>
        <Text style={[styles.tagline, { color: theme.muted }]}>{t('profile.photoHint')}</Text>
      </Card>

      <View style={styles.statsRow}>
        <TouchableOpacity
          style={{ flex: 1 }}
          onPress={onOpenStreakStats}
          activeOpacity={0.8}
          accessibilityLabel={t('profile.viewStreakStats')}>
          <Card pastel="yellow" style={styles.stat}>
            <FlameIcon streak={streak} size={20} />
            <Text style={[styles.statNumber, { color: theme.pastel.yellow.text }]}>{streak}</Text>
            <Text style={[styles.statLabel, { color: theme.pastel.yellow.text }]}>{t('profile.streakDays')}</Text>
          </Card>
        </TouchableOpacity>
        <TouchableOpacity
          style={{ flex: 1 }}
          onPress={onOpenTasksDone}
          activeOpacity={0.8}
          accessibilityLabel={t('profile.viewCompletedTasks')}>
          <Card pastel="green" style={styles.stat}>
            <ListChecks size={20} color={theme.pastel.green.text} />
            <Text style={[styles.statNumber, { color: theme.pastel.green.text }]}>{doneCount}</Text>
            <Text style={[styles.statLabel, { color: theme.pastel.green.text }]}>{t('profile.completedTasks')}</Text>
          </Card>
        </TouchableOpacity>
        <TouchableOpacity
          style={{ flex: 1 }}
          onPress={onOpenNotes}
          activeOpacity={0.8}
          accessibilityLabel={t('profile.openNotes')}>
          <Card pastel="purple" style={styles.stat}>
            <NotebookPen size={20} color={theme.pastel.purple.text} />
            <Text style={[styles.statNumber, { color: theme.pastel.purple.text }]}>
              {state.notes.filter((n) => !n.deletedAt).length}
            </Text>
            <Text style={[styles.statLabel, { color: theme.pastel.purple.text }]}>{t('profile.notes')}</Text>
          </Card>
        </TouchableOpacity>
      </View>

      {/* Grafik statistik mingguan (v2.1.8): data nyata completedAt. */}
      <WeeklyStatsCard />

      <SectionTitle title={t('profile.menu')} />
      {MENU_GROUPS.map((group, groupIdx) => (
        <Card key={groupIdx} style={[styles.menuCard, groupIdx > 0 ? styles.menuCardGap : undefined]}>
          {group.map((item, idx) => {
            const isLanguage = item.action === 'language';
            const label = isLanguage
              ? t('language.menuLabel')
              : item.labelKey
                ? t(item.labelKey)
                : '';
            const desc = isLanguage
              ? t(language === 'en' ? 'language.en' : 'language.id')
              : item.descKey
                ? t(item.descKey)
                : '';
            return (
              <View key={item.page ?? item.action}>
                {idx > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
                <TouchableOpacity
                  style={styles.menuRow}
                  onPress={() =>
                    isLanguage ? setLanguageModal(true) : item.page && onOpenPage(item.page)
                  }>
                  <IconChip icon={item.icon} tone={item.tone} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.menuLabel, { color: theme.text }]}>{label}</Text>
                    <Text style={[styles.menuDesc, { color: theme.muted }]}>{desc}</Text>
                  </View>
                  <ChevronRight size={18} color={theme.muted} />
                </TouchableOpacity>
              </View>
            );
          })}
        </Card>
      ))}
      {/* Jarak bawah supaya menu paling bawah bisa di-scroll sampai
          kelihatan penuh di atas navbar yang mengambang. */}
      <View style={{ height: TAB_BAR_CLEARANCE }} />

      {/* Pop-up ganti username (maks. 1x seminggu) */}
      <CenteredModal visible={nameModal} onClose={() => setNameModal(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>{t('profile.editUsername')}</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          {t('profile.usernameWeeklyNote')}
        </Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text },
          ]}
          placeholder={t('profile.newUsernamePlaceholder')}
          placeholderTextColor={theme.muted}
          value={newName}
          onChangeText={setNewName}
          autoCapitalize="none"
        />
        <PrimaryButton label={t('profile.saveUsername')} onPress={saveName} />
      </CenteredModal>

      {/* Pilihan bahasa (v2.1.8): kartu pilihan seperti mode tema.
          Default Bahasa Indonesia; tersimpan lewat setLanguage. */}
      <CenteredModal visible={languageModal} onClose={() => setLanguageModal(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>{t('language.title')}</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>{t('language.subtitle')}</Text>
        <View style={styles.languageRow}>
          {(
            [
              { value: 'id' as const, label: t('language.id'), tone: 'pink' as PastelTone },
              { value: 'en' as const, label: t('language.en'), tone: 'blue' as PastelTone },
            ]
          ).map((opt) => {
            const active = language === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={{ flex: 1 }}
                onPress={() => {
                  setLanguage(opt.value);
                  setLanguageModal(false);
                }}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}>
                <Card
                  pastel={active ? opt.tone : undefined}
                  style={[
                    styles.languageCard,
                    {
                      borderColor: active ? theme.accent : theme.glassBorder,
                      borderWidth: active ? 2 : 1,
                    },
                  ]}>
                  <Languages
                    size={26}
                    color={
                      active && opt.tone !== 'accent'
                        ? theme.pastel[opt.tone].text
                        : theme.accent
                    }
                  />
                  <Text style={[styles.languageLabel, { color: theme.text }]}>{opt.label}</Text>
                  {active ? (
                    <View style={[styles.languageCheck, { backgroundColor: theme.accentSolid }]}>
                      <Check size={14} color={theme.onAccent} strokeWidth={3.2} />
                    </View>
                  ) : null}
                </Card>
              </TouchableOpacity>
            );
          })}
        </View>
      </CenteredModal>

      {/* Foto profil BESAR: ketuk foto -> tampil besar, ketuk di luar
          untuk menutup. Tombol kembali Android juga menutupnya
          (CenteredModal -> onRequestClose). */}
      <CenteredModal visible={photoViewerOpen} onClose={() => setPhotoViewerOpen(false)}>
        {account?.photoUri ? (
          <Image
            source={{ uri: account.photoUri }}
            style={styles.photoLarge}
            resizeMode="contain"
          />
        ) : null}
        <Text style={[styles.photoViewerHint, { color: theme.muted }]}>
          {t('profile.photoViewerHint')}
        </Text>
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  profileHead: { alignItems: 'center', marginTop: 16, paddingVertical: 22 },
  photoWrap: { position: 'relative' },
  photoLarge: { borderRadius: 20, height: 320, width: '100%' },
  photoViewerHint: { fontFamily: FONT.regular, fontSize: 12, marginTop: 10, textAlign: 'center' },
  cameraBadge: {
    alignItems: 'center',
    borderRadius: 999,
    bottom: 0,
    height: 26,
    justifyContent: 'center',
    position: 'absolute',
    right: 0,
    width: 26,
  },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 10 },
  name: { fontSize: 23, fontFamily: FONT.extraBold, letterSpacing: -0.3 },
  tagline: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2, textAlign: 'center' },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  stat: { alignItems: 'center', flex: 1, gap: 4, paddingHorizontal: 8, paddingVertical: 16 },
  statNumber: { fontSize: 20, fontFamily: FONT.extraBold },
  statLabel: { fontFamily: FONT.regular, fontSize: 11, marginTop: 2 },
  menuCard: { paddingHorizontal: 14, paddingVertical: 6 },
  menuCardGap: { marginTop: 12 },
  divider: { height: 1 },
  menuRow: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingVertical: 12 },
  menuLabel: { fontFamily: FONT.bold, fontSize: 14 },
  menuDesc: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 6 },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  weeklyCard: { marginTop: 16, paddingHorizontal: 16, paddingVertical: 16 },
  weeklyHeader: { alignItems: 'flex-start', flexDirection: 'row', gap: 10 },
  weeklyTitle: { fontFamily: FONT.extraBold, fontSize: 16 },
  weeklySubtitle: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  weeklyTotalPill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  weeklyTotalText: { fontFamily: FONT.extraBold, fontSize: 12 },
  weeklyBars: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 8,
    marginTop: 18,
  },
  weeklyBarCol: { alignItems: 'center', flex: 1, gap: 6, justifyContent: 'flex-end' },
  weeklyValue: { fontFamily: FONT.extraBold, fontSize: 12 },
  weeklyBar: { borderRadius: 8, width: '100%', maxWidth: 34 },
  weeklyDay: { fontFamily: FONT.semiBold, fontSize: 11 },
  weeklyDayToday: { fontFamily: FONT.extraBold },
  weeklyEmpty: {
    fontFamily: FONT.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 14,
    textAlign: 'center',
  },
  languageRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  languageCard: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 18,
    position: 'relative',
  },
  languageLabel: { fontFamily: FONT.extraBold, fontSize: 14, textAlign: 'center' },
  languageCheck: {
    alignItems: 'center',
    borderRadius: 999,
    height: 24,
    justifyContent: 'center',
    position: 'absolute',
    right: 8,
    top: 8,
    width: 24,
  },
});
