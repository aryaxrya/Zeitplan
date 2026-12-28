import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { categoryColor, isBuiltinCategory } from '../types';
import type { Category, CustomCategory, Priority } from '../types';
import { BLUE, BLUE_LIGHT, FONT, LIGHT_THEME, YELLOW, pastelToneForHex } from '../lib/theme';
import type { PastelSet } from '../lib/theme';
import { useLanguage, useTheme, useZeitplan } from '../lib/store';
import { categoryLabel, priorityLabel } from '../lib/i18n';

export { BLUE, BLUE_LIGHT, FONT, YELLOW };
/**
 * Jarak bawah yang harus disediakan tiap layar tab (Beranda, Jadwal,
 * Tugas, Catatan, Profil) di akhir ScrollView-nya, supaya item paling
 * bawah bisa di-scroll sampai kelihatan penuh DI ATAS navbar yang
 * mengambang (navbar: tinggi 72 + jarak bawah ~10 + safe-area + margin).
 * 116px cukup untuk safe-area bawah sampai ~24px (navigasi gestur).
 */
export const TAB_BAR_CLEARANCE = 116;

/**
 * Nada pastel bento (v2.1.8): lima warna pastel tetap dari tema
 * (ungu/kuning/hijau/biru/pink) + 'accent' yang mengikuti warna tema
 * terpilih. Dipakai IconChip, Card pastel, dan kartu bento layar.
 */
export type PastelTone = keyof PastelSet | 'accent';

/** Warna ikon jenuh di atas chip pastel (mode terang). */
const TONE_ICON_COLORS: Record<keyof PastelSet, string> = {
  purple: '#7C5CFF',
  yellow: '#D97706',
  green: '#059669',
  blue: '#2B6BFF',
  pink: '#DB2777',
};

/** Nada pastel untuk tiap kategori bawaan (kartu agenda/tugas bento). */
const CATEGORY_TONES: Record<Category, keyof PastelSet> = {
  Kerja: 'blue',
  Freelance: 'purple',
  Belajar: 'green',
  Pribadi: 'yellow',
  Keluarga: 'pink',
  Komunitas: 'blue',
  Olahraga: 'green',
  Liburan: 'pink',
};

/**
 * Nada pastel kartu untuk satu kategori. Kategori kustom (v2.1.8)
 * memakai nada yang hue-nya paling dekat dengan warna pilihannya;
 * nama tak dikenal (kustom yang sudah dihapus) jatuh ke biru netral.
 */
export function categoryTone(
  category: string,
  customCategories?: CustomCategory[],
): keyof PastelSet {
  if (isBuiltinCategory(category)) return CATEGORY_TONES[category];
  const custom = customCategories?.find((c) => c.name === category);
  return custom ? pastelToneForHex(custom.color) : 'blue';
}

/**
 * Chip ikon pastel (v2.1.8): kotak membulat berisi ikon Lucide
 * berwarna jenuh di atas latar pastel — penyajian ikon khas Soft
 * Pastel Bento, dipakai di menu, pengingat, dan kartu bento.
 * `tone='accent'` mengikuti warna tema terpilih.
 */
export function IconChip({
  icon: Icon,
  tone = 'accent',
  size = 44,
  iconSize,
}: {
  icon: LucideIcon;
  tone?: PastelTone;
  /** Ukuran kotak chip (px). */
  size?: number;
  /** Ukuran ikon; default ~48% ukuran chip. */
  iconSize?: number;
}) {
  const { theme, isDark } = useTheme();
  const bg = tone === 'accent' ? theme.accentSoft : theme.pastel[tone].bg;
  const color =
    tone === 'accent'
      ? theme.accent
      : isDark
        ? theme.pastel[tone].text
        : TONE_ICON_COLORS[tone];
  return (
    <View
      style={[
        styles.iconChip,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.36),
          backgroundColor: bg,
        },
      ]}>
      <Icon size={iconSize ?? Math.round(size * 0.48)} color={color} strokeWidth={2.2} />
    </View>
  );
}

/**
 * Gambar logo burung hantu baru v2.1.8 (assets/owl-logo.png, PNG
 * transparan hasil proses dari logo kiriman arya; ikon aplikasi,
 * adaptive icon, favicon, splash, dan ikon notifikasi memakai
 * turunan gambar yang sama).
 * Logo hanya tampil sebagai mark kecil (login, Tentang, avatar profil
 * placeholder, splash), bukan karakter maskot di dalam aplikasi.
 * Latar #CBE9FD dipertahankan sebagai jaring pengaman supaya logo
 * selalu terbaca di kedua tema. Komponen ini SENGAJA tidak memakai
 * useTheme: ia juga dirender di layar muat sebelum provider siap.
 */
export const OWL_IMAGE = require('../../assets/owl-logo.png');

/** Logo kecil burung hantu (mark bundar) — dipakai di login & Tentang. */
export function OwlAvatar({ size = 44 }: { size?: number }) {
  return (
    <View
      style={[
        styles.owl,
        { width: size, height: size, borderRadius: size / 2 },
      ]}>
      <Image
        source={OWL_IMAGE}
        style={{ width: size * 0.86, height: size * 0.86 }}
        resizeMode="contain"
      />
    </View>
  );
}

/** Gambar logo burung hantu tanpa bingkai lingkaran (di Tentang).
 *  Ditampilkan di atas latar TERANG (#CBE9FD) supaya logo selalu
 *  terbaca di kedua tema. */
export function OwlImage({ size = 96 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#CBE9FD',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}>
      <Image
        source={OWL_IMAGE}
        style={{ width: size * 0.92, height: size * 0.92 }}
        resizeMode="contain"
      />
    </View>
  );
}

/**
 * Latar gradasi pastel untuk seluruh layar (v2.1.8): gradasi lembut
 * turunan warna tema + dua lingkaran pastel sangat samar sebagai
 * dekorasi bento. Semua permukaan di atasnya memakai warna solid.
 */
export function AppBackground({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  const { theme } = useTheme();
  return (
    <LinearGradient
      colors={theme.gradient as [string, string, ...string[]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ flex: 1, overflow: 'hidden' }, style]}>
      <View
        pointerEvents="none"
        style={[
          styles.bgDecor,
          {
            backgroundColor: theme.pastel.purple.bg,
            opacity: 0.55,
            width: 280,
            height: 280,
            borderRadius: 140,
            top: -110,
            right: -90,
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.bgDecor,
          {
            backgroundColor: theme.pastel.pink.bg,
            opacity: 0.45,
            width: 240,
            height: 240,
            borderRadius: 120,
            bottom: -90,
            left: -80,
          },
        ]}
      />
      {children}
    </LinearGradient>
  );
}

/**
 * Foto profil: tampilkan foto user (URI lokal dari galeri / foto Google)
 * bila ada, kalau tidak tampilkan logo burung hantu kecil.
 */
export function ProfilePhoto({
  photoUri,
  size = 72,
}: {
  photoUri: string | null | undefined;
  size?: number;
}) {
  if (photoUri) {
    return (
      <Image
        source={{ uri: photoUri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: YELLOW,
          borderWidth: 2,
        }}
      />
    );
  }
  return <OwlAvatar size={size} />;
}

/** Header halaman sendiri: tombol kembali + judul, dengan safe area atas. */
export function SubPageHeader({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.subHeader, { paddingTop: insets.top + 8 }]}>
      <TouchableOpacity
        style={[
          styles.backButton,
          {
            backgroundColor: theme.card,
            borderColor: theme.glassBorder,
            shadowColor: theme.shadow,
          },
        ]}
        onPress={onBack}
        accessibilityLabel={t('common.back')}
        accessibilityRole="button">
        <ChevronLeft size={22} color={theme.text} strokeWidth={2.4} />
      </TouchableOpacity>
      <Text style={[styles.subHeaderTitle, { color: theme.text }]}>{title}</Text>
      <View style={{ width: 44 }} />
    </View>
  );
}

/**
 * Pop-up TERPUSAT (CenteredModal): semua pop-up di Zeitplan muncul di
 * tengah layar dengan animasi fade + scale, BUKAN slide dari bawah.
 * Isinya dibungkus KeyboardAvoidingView + ScrollView supaya kolom input
 * ikut naik saat keyboard HP muncul dan tombol tetap terlihat.
 */
export function CenteredModal({
  visible,
  onClose,
  children,
  wide,
  forceLight,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** true untuk pop-up lebar (mis. tabel mingguan) */
  wide?: boolean;
  /**
   * true = pop-up SELALU memakai palet terang (kartu putih), walau
   * aplikasi sedang mode gelap. Dipakai pop-up tabel mingguan — isinya
   * memakai palet terang eksplisit supaya chip "Terjadwal" dkk. tetap
   * terbaca (laporan arya 2026-12-08).
   */
  forceLight?: boolean;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;
  const [show, setShow] = useState(visible);

  useEffect(() => {
    if (visible) {
      setShow(true);
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 9, tension: 140, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.timing(fade, { toValue: 0, duration: 140, useNativeDriver: true }).start(
        ({ finished }) => {
          // Bila modal dibuka lagi sebelum fade-out selesai, callback
          // lama tidak boleh menyembunyikan modal yang baru dibuka.
          if (!finished) return;
          setShow(false);
          scale.setValue(0.94);
        },
      );
    }
  }, [visible, fade, scale]);

  if (!show) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}>
        <Animated.View style={[styles.modalOverlay, { opacity: fade }]}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            activeOpacity={1}
          />
          <Animated.View
            style={[
              styles.modalCard,
              wide ? styles.modalCardWide : undefined,
              {
                transform: [{ scale }],
                backgroundColor: forceLight ? LIGHT_THEME.card : theme.glassStrong,
                borderColor: forceLight ? LIGHT_THEME.glassBorder : theme.glassBorder,
                shadowColor: theme.shadow,
                paddingBottom: insets.bottom + 18,
              },
            ]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Alias lama — semua pemakaian sudah beralih ke CenteredModal. */
export const ModalSheet = CenteredModal;

/**
 * Kartu bento (v2.1.8): radius besar 26, bayangan sangat lembut,
 * latar solid. `pastel` memberi latar pastel bento (border dihilangkan
 * karena pastel sudah membedakan kartu dari latar gradasi).
 */
export function Card({
  children,
  style,
  pastel,
}: {
  children: React.ReactNode;
  style?: object;
  pastel?: PastelTone;
}) {
  const { theme } = useTheme();
  const pastelBg =
    pastel === undefined
      ? undefined
      : pastel === 'accent'
        ? theme.accentSoft
        : theme.pastel[pastel].bg;
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: pastelBg ?? theme.card,
          borderColor: pastelBg ? 'transparent' : theme.glassBorder,
          shadowColor: theme.shadow,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.sectionTitle}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.sectionTitleText, { color: theme.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.sectionSubtitle, { color: theme.muted }]}>{subtitle}</Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

/**
 * Chip kategori pastel (v2.1.8): latar = warna kategori sangat muda
 * (alpha), titik + teks = warna kategori jenuh (varian terang di mode
 * gelap supaya terbaca).
 */
export function CategoryChip({ category }: { category: string }) {
  const { isDark } = useTheme();
  const { state, language } = useZeitplan();
  const color = categoryColor(category, isDark, state.customCategories);
  return (
    <View style={[styles.chip, { backgroundColor: `${color}${isDark ? '2E' : '1F'}` }]}>
      <View style={[styles.chipDot, { backgroundColor: color }]} />
      <Text style={[styles.chipText, { color }]}>{categoryLabel(language, category)}</Text>
    </View>
  );
}

/**
 * Teks dengan garis coret EKSPLISIT (View garis), BUKAN
 * `textDecorationLine: 'line-through'`.
 *
 * Penyebab bug coretan 2026-12-08: `textDecorationLine` pada font
 * kustom di Android tidak selalu me-render ulang dengan benar saat
 * state `done` di-toggle berulang — garis kadang muncul, kadang
 * tidak, dan tipis (1px) sehingga susah kelihatan. Garis eksplisit ini
 * dirender sebagai View yang visibilitasnya dikendalikan LANGSUNG oleh
 * prop `struck`, jadi muncul/hilangnya dijamin mengikuti state. Tebal
 * 2.5px, warna `theme.strike` (merah di mode terang, kuning cerah di
 * mode gelap), diposisikan tepat di tengah tinggi teks.
 */
export function StrikeText({
  children,
  struck,
  style,
  wrapStyle,
}: {
  children: React.ReactNode;
  struck: boolean;
  style?: TextStyle | TextStyle[];
  wrapStyle?: ViewStyle | ViewStyle[];
}) {
  const { theme } = useTheme();
  return (
    <View style={[styles.strikeWrap, wrapStyle]}>
      <Text style={style}>{children}</Text>
      {struck ? (
        <View
          style={[styles.strikeLine, { backgroundColor: theme.strike }]}
          pointerEvents="none"
        />
      ) : null}
    </View>
  );
}

/** Prioritas → nada pastel bento (tinggi pink, sedang kuning, rendah hijau). */
const PRIORITY_TONES: Record<Priority, { tone: keyof PastelSet }> = {
  tinggi: { tone: 'pink' },
  sedang: { tone: 'yellow' },
  rendah: { tone: 'green' },
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { theme } = useTheme();
  const { language } = useLanguage();
  const s = PRIORITY_TONES[priority];
  const pastel = theme.pastel[s.tone];
  return (
    <View style={[styles.priority, { backgroundColor: pastel.bg }]}>
      <Text style={[styles.priorityText, { color: pastel.text }]}>
        {priorityLabel(language, priority)}
      </Text>
    </View>
  );
}

/**
 * Tombol utama gradasi aksen tema (v2.1.8). Warna teks/ikon mengikuti
 * `theme.onAccent` (putih atau gelap, dipilih tema via kontras) —
 * ikon yang diteruskan pemanggil diwarnai ulang agar selalu terbaca
 * di atas gradasi aksen apa pun (mis. tema kuning).
 */
export function PrimaryButton({
  label,
  onPress,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
}) {
  const { theme } = useTheme();
  const coloredIcon = React.isValidElement(icon)
    ? React.cloneElement(icon as React.ReactElement<{ color?: string }>, {
        color: theme.onAccent,
      })
    : icon;
  return (
    <TouchableOpacity
      style={[styles.button, disabled ? styles.buttonDisabled : undefined]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      accessibilityRole="button">
      <LinearGradient
        colors={theme.accentGradient as [string, string, ...string[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.buttonGradient}>
        <View style={styles.buttonInner}>
          {coloredIcon}
          <Text style={[styles.buttonText, { color: theme.onAccent }]}>{label}</Text>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

/** Kotak centang vektor membulat (menggantikan emoji centang/kotak kosong). */
export function CheckBox({
  checked,
  onPress,
  size = 26,
}: {
  checked: boolean;
  onPress: () => void;
  size?: number;
}) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={[
        styles.checkbox,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.34),
          // Border & latar khusus checkbox (bukan theme.border): di mode
          // gelap, border lama hampir tidak kelihatan di atas kartu.
          borderColor: checked ? theme.accentSolid : theme.checkboxBorder,
          backgroundColor: checked ? theme.accentSolid : theme.checkboxBg,
        },
      ]}>
      {checked ? <Check size={size - 9} color={theme.onAccent} strokeWidth={3.2} /> : null}
    </TouchableOpacity>
  );
}

export function EmptyState({
  emoji,
  icon,
  title,
  subtitle,
}: {
  emoji?: string;
  icon?: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.empty}>
      {icon ? (
        <View style={[styles.emptyIcon, { backgroundColor: theme.accentSoft }]}>{icon}</View>
      ) : (
        <Text style={styles.emptyEmoji}>{emoji ?? ''}</Text>
      )}
      <Text style={[styles.emptyTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.emptySubtitle, { color: theme.muted }]}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bgDecor: { position: 'absolute' },
  iconChip: { alignItems: 'center', justifyContent: 'center' },
  owl: {
    alignItems: 'center',
    backgroundColor: '#CBE9FD',
    borderColor: YELLOW,
    borderWidth: 2,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  subHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 8,
    paddingHorizontal: 16,
  },
  backButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 2,
    height: 44,
    justifyContent: 'center',
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    width: 44,
  },
  subHeaderTitle: { fontFamily: FONT.extraBold, fontSize: 20, letterSpacing: -0.3 },
  modalOverlay: {
    alignItems: 'center',
    // Lapisan gelap peredup di belakang pop-up (bukan efek kaca).
    backgroundColor: 'rgba(12,10,40,0.52)',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    borderRadius: 28,
    borderWidth: 1,
    elevation: 16,
    maxHeight: '86%',
    paddingHorizontal: 20,
    paddingTop: 20,
    shadowOffset: { height: 10, width: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    width: '100%',
  },
  modalCardWide: { maxHeight: '88%' },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    elevation: 2,
    padding: 18,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
  },
  sectionTitle: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, marginTop: 24 },
  sectionTitleText: { fontSize: 19, fontFamily: FONT.extraBold, letterSpacing: -0.3 },
  sectionSubtitle: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  chip: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipDot: { borderRadius: 4, height: 8, marginRight: 6, width: 8 },
  chipText: { fontSize: 11, fontFamily: FONT.bold, lineHeight: 14 },
  /** Garis coret eksplisit untuk StrikeText (lihat komponen di atas). */
  strikeWrap: { alignSelf: 'flex-start', position: 'relative' },
  strikeLine: {
    borderRadius: 2,
    height: 2.5,
    left: 0,
    marginTop: -1.25,
    position: 'absolute',
    right: 0,
    top: '50%',
  },
  priority: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  priorityText: { fontSize: 11, fontFamily: FONT.bold },
  button: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonGradient: {
    alignItems: 'center',
    paddingVertical: 15,
  },
  buttonInner: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  buttonText: { fontSize: 15, fontFamily: FONT.extraBold },
  checkbox: {
    alignItems: 'center',
    borderWidth: 2,
    justifyContent: 'center',
    marginRight: 12,
  },
  empty: { alignItems: 'center', paddingHorizontal: 16, paddingVertical: 28 },
  emptyIcon: {
    alignItems: 'center',
    borderRadius: 26,
    height: 76,
    justifyContent: 'center',
    width: 76,
  },
  emptyEmoji: { fontFamily: FONT.regular, fontSize: 40 },
  emptyTitle: { fontSize: 16, fontFamily: FONT.extraBold, marginTop: 12 },
  emptySubtitle: {
    fontFamily: FONT.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
    textAlign: 'center',
  },
});
