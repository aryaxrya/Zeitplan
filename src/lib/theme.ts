/**
 * Sistem tema Zeitplan v2.1.8: Playful Minimalism / Soft Pastel Bento.
 *
 * Mode Terang / Gelap / Sistem (mengikuti HP) tetap ada, kini ditambah
 * pilihan WARNA tema: preset Biru (default), Ungu, Pink, Hijau,
 * Kuning/Oranye, dan Kustom (hex bebas dari pemilih warna). Seluruh
 * palet DIHASILKAN dari satu warna aksen: gradasi latar pastel, aksen
 * solid/soft, permukaan, teks, dan border semuanya turunan hue aksen,
 * sehingga mengganti warna tema mengubah rasa seluruh aplikasi secara
 * konsisten.
 *
 * Warna kustom "disesuaikan agar terbaca": saturasi/lightness aksen
 * di-clamp, lalu lightness aksen teks digeser sampai kontrasnya cukup
 * terhadap permukaan (≥ 4.5:1). Teks di atas aksen solid dipilih
 * putih/gelap berdasarkan kontras tertinggi.
 *
 * Semua permukaan memakai warna SOLID (efek glossy/liquid glass sudah
 * dihapus sejak 2026-12-07 atas permintaan arya). Gradasi hanya untuk
 * latar layar (`gradient`) dan aksen tombol/hero (`accentGradient`).
 * Field lama `glass`/`glassStrong`/`onBlue`/`blueSoft` dipertahankan
 * namanya (warisan) agar layar lama tetap compile; isinya kini turunan
 * aksen terpilih.
 */

export type ThemeMode = 'light' | 'dark' | 'system';

/** Pilihan warna tema: preset atau kustom (hex bebas). */
export type ThemeColorId =
  | 'blue'
  | 'purple'
  | 'pink'
  | 'green'
  | 'orange'
  | 'custom';

export interface ThemeColorChoice {
  id: ThemeColorId;
  /** Hex warna kustom (hanya dipakai bila id === 'custom'). */
  customHex?: string;
}

export interface ThemePreset {
  id: Exclude<ThemeColorId, 'custom'>;
  labelId: string;
  labelEn: string;
  /** Warna aksen dasar preset. */
  hex: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'blue', labelId: 'Biru', labelEn: 'Blue', hex: '#2B6BFF' },
  { id: 'purple', labelId: 'Ungu', labelEn: 'Purple', hex: '#7C5CFF' },
  { id: 'pink', labelId: 'Pink', labelEn: 'Pink', hex: '#F0508C' },
  { id: 'green', labelId: 'Hijau', labelEn: 'Green', hex: '#12A594' },
  { id: 'orange', labelId: 'Kuning/Oranye', labelEn: 'Yellow/Orange', hex: '#F59E0B' },
];

export const DEFAULT_THEME_COLOR: ThemeColorChoice = { id: 'blue' };

/** Gradasi biru lama Zeitplan (dipertahankan untuk referensi/kompatibilitas). */
export const GRADIENT_BLUE = ['#03195b', '#0b2cb1', '#1951fc', '#3781fc'] as const;
/** Aksen terang gradasi lama. */
export const GRADIENT_LIGHT = '#cbe9fd';

/** Biru utama Zeitplan lama (masih dirujuk beberapa layar; fase redesign membersihkannya). */
export const BLUE = '#1951fc';
export const BLUE_DARK = '#0b2cb1';
export const BLUE_DEEP = '#03195b';
export const BLUE_LIGHT = '#3781fc';
export const BLUE_PALE = '#cbe9fd';
export const YELLOW = '#FFC531';

/**
 * Keluarga font Inter (OFL-1.1, dimuat lewat expo-font) — menggantikan
 * Plus Jakarta Sans sejak v2.1.8 (keputusan arya 2026-12-28; SF Pro
 * tidak dipakai karena lisensi Apple tidak terbuka). Nama family harus
 * sama persis dengan nama ekspor dari @expo-google-fonts/inter.
 */
export const FONT = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extraBold: 'Inter_800ExtraBold',
} as const;

/** Satu warna pastel bento beserta warna teks yang terbaca di atasnya. */
export interface PastelColor {
  bg: string;
  text: string;
}

/** Set pastel bento tetap (ungu/kuning/hijau/biru/pink). */
export interface PastelSet {
  purple: PastelColor;
  yellow: PastelColor;
  green: PastelColor;
  blue: PastelColor;
  pink: PastelColor;
}

export interface ThemeColors {
  /** Latar utama layar (warna fallback solid; gradasi ada di `gradient`) */
  bg: string;
  /** Warna gradasi latar layar, dari atas ke bawah (pastel turunan aksen) */
  gradient: string[];
  /** Latar kartu (SOLID) */
  card: string;
  /** Latar permukaan — sama dengan card (nama warisan) */
  glass: string;
  /** Border untuk kartu & permukaan */
  glassBorder: string;
  /** Latar yang lebih pekat (untuk pop-up) */
  glassStrong: string;
  /** Warna teks utama */
  text: string;
  /** Warna teks sekunder/redup */
  muted: string;
  /** Warna garis/border kartu & input */
  border: string;
  /** Latar input teks */
  inputBg: string;
  /** Latar chip / tombol kecil tidak aktif */
  chipBg: string;
  /** Latar track progress bar */
  track: string;
  /** Latar bottom tab bar (solid) */
  tabBar: string;
  /** Warna ikon tab tidak aktif */
  inactive: string;
  /** Warna bayangan kartu/tab bar */
  shadow: string;
  /** Teks di atas aksen (nama warisan; sama dengan `onAccent`) */
  onBlue: string;
  /** Latar aksen muda (nama warisan; mis. sel "hari ini" di kalender) */
  blueSoft: string;
  /** Warna bahaya (hapus) */
  danger: string;
  /** Warna sukses (progress) */
  success: string;
  /**
   * Aksen untuk TEKS & IKON di atas permukaan. Lightness-nya digeser
   * otomatis sampai kontras ≥ 4.5:1 terhadap kartu, jadi aksen
   * kuning/oranye pun tetap terbaca di mode terang.
   */
  accent: string;
  /** Aksen solid untuk latar tombol/pill aktif (sudah di-clamp agar terbaca). */
  accentSolid: string;
  /** Latar aksen sangat muda (chip terpilih, sorotan lembut). */
  accentSoft: string;
  /** Teks/ikon di atas `accentSolid` — putih atau gelap, dipilih via kontras. */
  onAccent: string;
  /** Gradasi aksen untuk tombol utama/hero, dari terang ke pekat. */
  accentGradient: string[];
  /** Set pastel bento tetap beserta teks di atasnya (mengikuti terang/gelap). */
  pastel: PastelSet;
  /** Border kotak centang saat BELUM dicentang — harus jelas terlihat. */
  checkboxBorder: string;
  /** Latar kotak centang saat BELUM dicentang. */
  checkboxBg: string;
  /** Garis coret tugas selesai: merah di terang, kuning cerah di gelap. */
  strike: string;
}

/* ------------------------------------------------------------------ */
/* Matematika warna (hex <-> HSL, luminansi, kontras WCAG)            */
/* ------------------------------------------------------------------ */

interface Hsl {
  h: number; // 0-360
  s: number; // 0-100
  l: number; // 0-100
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Normalisasi hex bebas ("#F2446F", "f2446f", "#F46") → "#RRGGBB" huruf besar, atau null bila tidak valid. */
export function normalizeHex(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let hex = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    hex = hex.split('').map((c) => c + c).join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
  return `#${hex.toUpperCase()}`;
}

function hexToHsl(hex: string): Hsl {
  const normalized = normalizeHex(hex) ?? '#2B6BFF';
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 222, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s: s * 100, l: l * 100 };
}

function hslToHex({ h, s, l }: Hsl): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const lig = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const to255 = (v: number) =>
    Math.round((v + m) * 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${to255(r)}${to255(g)}${to255(b)}`;
}

function hsl(h: number, s: number, l: number): string {
  return hslToHex({ h, s, l });
}

/** Luminansi relatif WCAG dari warna hex. */
function luminance(hex: string): number {
  const normalized = normalizeHex(hex) ?? '#000000';
  const channel = (i: number) => {
    const v = parseInt(normalized.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Rasio kontras WCAG antara dua warna hex (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

const ON_ACCENT_DARK = '#1B1633';

/** Teks yang paling terbaca di atas warna latar: putih atau gelap. */
export function textOnColor(bgHex: string): string {
  return contrastRatio('#FFFFFF', bgHex) >= contrastRatio(ON_ACCENT_DARK, bgHex)
    ? '#FFFFFF'
    : ON_ACCENT_DARK;
}

/** HSV untuk pemilih warna kustom (spektrum hue×saturasi + slider kecerahan). */
export interface Hsv {
  h: number; // 0-360
  s: number; // 0-100
  v: number; // 0-100
}

export function hexToHsv(hex: string): Hsv {
  const normalized = normalizeHex(hex) ?? '#2B6BFF';
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 222;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h, s: max === 0 ? 0 : (d / max) * 100, v: max * 100 };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const val = clamp(v, 0, 100) / 100;
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const to255 = (n: number) =>
    Math.round((n + m) * 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${to255(r)}${to255(g)}${to255(b)}`;
}

/**
 * Terangkan warna sampai lightness minimal tertentu (hue & saturasi
 * dipertahankan). Dipakai warna kategori kustom di mode gelap supaya
 * titik/teks chip tetap kelihatan di atas permukaan pekat.
 */
export function lightenHex(hex: string, minLightness: number): string {
  const base = hexToHsl(hex);
  if (base.l >= minLightness) return normalizeHex(hex) ?? hex;
  return hslToHex({ ...base, l: minLightness });
}

/** Nada pastel bento yang hue-nya paling dekat dengan warna bebas. */
export function pastelToneForHex(hex: string): keyof PastelSet {
  const { h } = hexToHsl(hex);
  let best: keyof PastelSet = 'blue';
  let bestDist = 361;
  (Object.keys(PASTEL_HUES) as (keyof PastelSet)[]).forEach((tone) => {
    const diff = Math.abs(h - PASTEL_HUES[tone]) % 360;
    const dist = Math.min(diff, 360 - diff);
    if (dist < bestDist) {
      bestDist = dist;
      best = tone;
    }
  });
  return best;
}

/**
 * Sesuaikan warna pilihan pengguna agar terbaca sebagai aksen:
 * saturasi di-clamp 35–90% (tidak pucat/abu, tidak neon), lightness
 * di-clamp 38–62% (tidak terlalu gelap/terang untuk latar tombol).
 * Hue dipertahankan persis — warna terasa tetap warna pilihan pengguna.
 */
export function adjustAccentColor(rawHex: string): string {
  const { h, s, l } = hexToHsl(rawHex);
  const sat = clamp(s, 35, 90);
  let lig = clamp(l, 38, 62);
  // Pastikan teks tombol (putih atau gelap, mana yang terbaik) selalu
  // mencapai kontras ≥ 4.5:1 di atas aksen solid; bila belum, aksen
  // digelapkan bertahap (hue & saturasi tetap).
  for (let i = 0; i < 16; i += 1) {
    const candidate = hslToHex({ h, s: sat, l: lig });
    const best = Math.max(
      contrastRatio('#FFFFFF', candidate),
      contrastRatio(ON_ACCENT_DARK, candidate),
    );
    if (best >= 4.5 || lig <= 30) return candidate;
    lig -= 2;
  }
  return hslToHex({ h, s: sat, l: lig });
}

/**
 * Aksen untuk teks/ikon: mulai dari aksen solid, geser lightness
 * menjauhi permukaan sampai kontras ≥ 4.5:1 (digelapkan di mode
 * terang, diterangkan di mode gelap).
 */
function accentForText(solidHex: string, surfaceHex: string, isDark: boolean): string {
  const base = hexToHsl(solidHex);
  let { l } = base;
  const step = isDark ? 2 : -2;
  for (let i = 0; i < 40; i += 1) {
    const candidate = hslToHex({ ...base, l });
    if (contrastRatio(candidate, surfaceHex) >= 4.5) return candidate;
    l = clamp(l + step, 8, 92);
  }
  return hslToHex({ ...base, l });
}

/** Hue tetap set pastel bento. */
const PASTEL_HUES = {
  purple: 262,
  yellow: 45,
  green: 152,
  blue: 217,
  pink: 333,
} as const;

function pastelSet(isDark: boolean): PastelSet {
  const make = (hue: number): PastelColor =>
    isDark
      ? { bg: hsl(hue, 38, 24), text: hsl(hue, 85, 86) }
      : { bg: hsl(hue, 85, 90), text: hsl(hue, 55, 26) };
  return {
    purple: make(PASTEL_HUES.purple),
    yellow: make(PASTEL_HUES.yellow),
    green: make(PASTEL_HUES.green),
    blue: make(PASTEL_HUES.blue),
    pink: make(PASTEL_HUES.pink),
  };
}

/** Hex aksen efektif dari pilihan tema (preset atau kustom ter-normalisasi). */
export function accentHexOf(choice: ThemeColorChoice): string {
  if (choice.id === 'custom') {
    return normalizeHex(choice.customHex) ?? THEME_PRESETS[0].hex;
  }
  return THEME_PRESETS.find((p) => p.id === choice.id)?.hex ?? THEME_PRESETS[0].hex;
}

/**
 * Preset tema yang hue-nya paling dekat dengan pilihan pengguna.
 * Dipakai widget layar beranda (v2.1.8): latar widget hanya punya
 * drawable gradasi per preset, jadi warna kustom dipetakan ke preset
 * terdekat. Pilihan preset dikembalikan apa adanya.
 */
export function nearestThemePreset(
  choice: ThemeColorChoice,
): Exclude<ThemeColorId, 'custom'> {
  if (choice.id !== 'custom') return choice.id;
  const { h } = hexToHsl(accentHexOf(choice));
  let best = THEME_PRESETS[0].id;
  let bestDist = 361;
  for (const preset of THEME_PRESETS) {
    const diff = Math.abs(h - hexToHsl(preset.hex).h) % 360;
    const dist = Math.min(diff, 360 - diff);
    if (dist < bestDist) {
      bestDist = dist;
      best = preset.id;
    }
  }
  return best;
}

/** Validasi pilihan warna tema dari penyimpanan; tidak valid → default biru. */
export function parseThemeColorChoice(raw: string | null): ThemeColorChoice {
  if (!raw) return DEFAULT_THEME_COLOR;
  try {
    const parsed = JSON.parse(raw) as Partial<ThemeColorChoice>;
    if (parsed.id === 'custom') {
      const customHex = normalizeHex(parsed.customHex);
      return customHex ? { id: 'custom', customHex } : DEFAULT_THEME_COLOR;
    }
    if (THEME_PRESETS.some((p) => p.id === parsed.id)) {
      return { id: parsed.id as ThemeColorId };
    }
  } catch {
    // data rusak — pakai default
  }
  return DEFAULT_THEME_COLOR;
}

/**
 * Hasilkan palet lengkap dari satu warna aksen.
 * Terang: latar gradasi pastel sangat muda, kartu putih, teks gelap
 * bertinta hue aksen. Gelap: latar pekat bertinta aksen, kartu lebih
 * terang dari latar, teks putih.
 */
export function generateTheme(accentRawHex: string, isDark: boolean): ThemeColors {
  const solid = adjustAccentColor(accentRawHex);
  const { h, s } = hexToHsl(solid);
  const onAccent = textOnColor(solid);
  const pastel = pastelSet(isDark);

  if (!isDark) {
    const card = '#FFFFFF';
    const accentSoft = hsl(h, Math.min(s, 85), 93);
    return {
      bg: hsl(h, 80, 91),
      gradient: [hsl(h, 85, 84), hsl(h, 90, 89), hsl(h, 95, 94), hsl(h, 70, 97)],
      card,
      glass: card,
      glassBorder: hsl(h, 60, 85),
      glassStrong: card,
      text: hsl(h, 55, 15),
      muted: hsl(h, 22, 42),
      border: hsl(h, 55, 82),
      inputBg: card,
      chipBg: hsl(h, 80, 95),
      track: hsl(h, 60, 88),
      tabBar: card,
      inactive: hsl(h, 18, 52),
      shadow: hsl(h, 60, 22),
      onBlue: onAccent,
      blueSoft: hsl(h, 85, 87),
      danger: '#DC2626',
      success: '#16A34A',
      accent: accentForText(solid, card, false),
      accentSolid: solid,
      accentSoft,
      onAccent,
      accentGradient: [hsl(h, clamp(s, 55, 92), 62), solid],
      pastel,
      checkboxBorder: hsl(h, 30, 62),
      checkboxBg: card,
      strike: '#DC2626',
    };
  }

  const card = hsl(h, 42, 18);
  const accentSoft = hsl(h, 45, 25);
  return {
    bg: hsl(h, 62, 10),
    gradient: [hsl(h, 62, 10), hsl(h, 58, 14), hsl(h, 52, 19), hsl(h, 48, 24)],
    card,
    glass: card,
    glassBorder: hsl(h, 38, 31),
    glassStrong: hsl(h, 52, 15),
    text: '#FFFFFF',
    muted: hsl(h, 35, 79),
    border: hsl(h, 38, 30),
    inputBg: hsl(h, 50, 13),
    chipBg: hsl(h, 42, 24),
    track: hsl(h, 38, 28),
    tabBar: hsl(h, 55, 13),
    inactive: hsl(h, 28, 72),
    shadow: '#000000',
    onBlue: onAccent,
    blueSoft: hsl(h, 55, 33),
    danger: '#F87171',
    success: '#4ADE80',
    accent: accentForText(solid, card, true),
    accentSolid: solid,
    accentSoft,
    onAccent,
    accentGradient: [hsl(h, clamp(s, 55, 92), 62), solid],
    pastel,
    checkboxBorder: hsl(h, 45, 82),
    checkboxBg: hsl(h, 50, 13),
    strike: '#FDE047',
  };
}

/** Palet preset biru (default) — dipertahankan sebagai ekspor kompatibilitas. */
export const LIGHT_THEME: ThemeColors = generateTheme(THEME_PRESETS[0].hex, false);
export const DARK_THEME: ThemeColors = generateTheme(THEME_PRESETS[0].hex, true);

export function resolveTheme(
  mode: ThemeMode,
  system: 'light' | 'dark' | null | undefined,
  colorChoice: ThemeColorChoice = DEFAULT_THEME_COLOR,
): { colors: ThemeColors; isDark: boolean } {
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  return { colors: generateTheme(accentHexOf(colorChoice), isDark), isDark };
}
