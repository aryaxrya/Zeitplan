import { translate } from './lib/i18n';
import type { Language, TranslationKey } from './lib/i18n';
import { lightenHex, normalizeHex, textOnColor } from './lib/theme';

export type Priority = 'tinggi' | 'sedang' | 'rendah';

/**
 * Kategori BAWAAN (8). Sejak v2.1.8 pengguna juga bisa membuat
 * kategori sendiri (lihat CustomCategory), jadi field `category`
 * pada agenda/tugas bertipe string bebas: nama kategori bawaan ATAU
 * nama kategori kustom. Nilai tersimpan tidak berubah untuk data lama.
 */
export type Category =
  | 'Kerja'
  | 'Freelance'
  | 'Belajar'
  | 'Pribadi'
  | 'Keluarga'
  | 'Komunitas'
  | 'Olahraga'
  | 'Liburan';

export const BUILTIN_CATEGORIES: Category[] = [
  'Kerja',
  'Freelance',
  'Belajar',
  'Pribadi',
  'Keluarga',
  'Komunitas',
  'Olahraga',
  'Liburan',
];

/** Batas panjang nama kategori kustom (juga batas di tautan berbagi). */
export const CUSTOM_CATEGORY_NAME_MAX = 30;

/**
 * Kategori buatan pengguna (v2.1.8): nama bebas + warna pilihan dari
 * palet pastel jenuh. Tersimpan per-akun di state
 * (`customCategories`), ikut file cadangan sebagai field opsional.
 * Agenda/tugas merujuk kategori lewat NAMANYA, jadi menghapus
 * kategori kustom tidak menghapus agenda/tugasnya — namanya tetap
 * tampil dengan warna netral.
 */
export interface CustomCategory {
  id: string;
  name: string;
  /** Hex warna kategori, mis. "#7C5CFF". */
  color: string;
}

/** Pilihan warna pastel jenuh untuk kategori kustom. */
export const CUSTOM_CATEGORY_COLORS: string[] = [
  '#2B6BFF',
  '#7C3AED',
  '#F0508C',
  '#12A594',
  '#F59E0B',
  '#EF4444',
  '#0EA5E9',
  '#DB2777',
  '#059669',
  '#EA580C',
];

/** Warna netral untuk kategori yang tidak dikenal (mis. kustom yang sudah dihapus). */
export const NEUTRAL_CATEGORY_COLOR = '#64748B';
export const NEUTRAL_CATEGORY_COLOR_DARK = '#94A3B8';

export function isBuiltinCategory(name: string): name is Category {
  return (BUILTIN_CATEGORIES as string[]).includes(name);
}

export const CATEGORY_COLORS: Record<Category, string> = {
  Kerja: '#2668E8',
  Freelance: '#7C3AED',
  Belajar: '#059669',
  Pribadi: '#FFC531',
  Keluarga: '#EF4444',
  Komunitas: '#0EA5E9',
  Olahraga: '#EA580C',
  Liburan: '#DB2777',
};

/**
 * Varian warna kategori yang LEBIH TERANG, dipakai sebagai warna TEKS
 * di mode gelap. Warna aslinya (mis. Kerja #2668E8) terlalu gelap di
 * atas permukaan navy (#1B46C4) sehingga teks kategori tidak terbaca.
 */
export const CATEGORY_COLORS_DARK: Record<Category, string> = {
  Kerja: '#7AA5F8',
  Freelance: '#B79CFF',
  Belajar: '#34D399',
  Pribadi: '#FFD666',
  Keluarga: '#F87171',
  Komunitas: '#38BDF8',
  Olahraga: '#FB923C',
  Liburan: '#F472B6',
};

/**
 * Warna kategori untuk elemen berwarna (dot chip, garis kiri kartu
 * agenda, latar tombol kategori terpilih). Di mode gelap memakai
 * varian terang (CATEGORY_COLORS_DARK) — warna dasar (mis. Kerja
 * #2668E8, Belajar #059669) terlalu gelap di atas permukaan navy
 * sehingga nyaris tidak kelihatan (laporan arya 2026-12-08).
 *
 * Kategori kustom (v2.1.8): warnanya dari data `customCategories`
 * (di mode gelap diterangkan secukupnya). Nama yang tidak dikenal —
 * mis. kategori kustom yang sudah dihapus, atau kategori dari tautan
 * berbagi orang lain — jatuh ke warna netral, namanya tetap tampil.
 */
export function categoryColor(
  category: string,
  isDark: boolean,
  customCategories?: CustomCategory[],
): string {
  if (isBuiltinCategory(category)) {
    return isDark ? CATEGORY_COLORS_DARK[category] : CATEGORY_COLORS[category];
  }
  const custom = customCategories?.find((c) => c.name === category);
  if (custom) {
    const hex = normalizeHex(custom.color) ?? NEUTRAL_CATEGORY_COLOR;
    return isDark ? lightenHex(hex, 72) : hex;
  }
  return isDark ? NEUTRAL_CATEGORY_COLOR_DARK : NEUTRAL_CATEGORY_COLOR;
}

/**
 * Warna teks di atas tombol kategori yang TERPILIH (latar = warna
 * kategori). Kuning Pribadi (#FFC531) terlalu terang untuk teks putih,
 * jadi memakai teks navy; kategori bawaan lain tetap teks putih.
 * Di mode gelap, latar tombol memakai varian terang, jadi teksnya
 * selalu navy supaya terbaca. Kategori kustom/netral: dipilih via
 * kontras terhadap warna latarnya.
 */
export function categoryOnColor(
  category: string,
  isDark = false,
  customCategories?: CustomCategory[],
): string {
  if (isBuiltinCategory(category)) {
    if (isDark) return '#03195b';
    return category === 'Pribadi' ? '#03195b' : '#FFFFFF';
  }
  return textOnColor(categoryColor(category, isDark, customCategories));
}

/** Satu pilihan kategori untuk form (bawaan + kustom, warna sudah ter-resolve). */
export interface CategoryOption {
  name: string;
  /** Warna kategori untuk mode saat ini. */
  color: string;
  /** true bila kategori buatan pengguna. */
  custom: boolean;
  /** ID kategori kustom (untuk hapus); undefined untuk bawaan. */
  customId?: string;
}

/** Daftar kategori gabungan untuk form: 8 bawaan lalu kustom pengguna. */
export function categoryOptions(
  customCategories: CustomCategory[] | undefined,
  isDark: boolean,
): CategoryOption[] {
  const builtin = BUILTIN_CATEGORIES.map((name) => ({
    name,
    color: categoryColor(name, isDark),
    custom: false,
  }));
  const custom = (customCategories ?? []).map((c) => ({
    name: c.name,
    color: categoryColor(c.name, isDark, customCategories),
    custom: true,
    customId: c.id,
  }));
  return [...builtin, ...custom];
}

/**
 * Bersihkan daftar kategori kustom dari sumber tak tepercaya (file
 * cadangan / data lama): item cacat dibuang, nama dipotong 30
 * karakter, warna tidak valid diganti netral, nama ganda (termasuk
 * menabrak kategori bawaan) dibuang. Maks. 50 kategori.
 */
export function sanitizeCustomCategories(raw: unknown): CustomCategory[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>(BUILTIN_CATEGORIES.map((c) => c.toLowerCase()));
  const out: CustomCategory[] = [];
  for (const item of raw) {
    if (out.length >= 50) break;
    if (!item || typeof item !== 'object') continue;
    const x = item as Partial<CustomCategory>;
    if (typeof x.id !== 'string' || x.id === '') continue;
    if (typeof x.name !== 'string') continue;
    const name = x.name.trim().slice(0, CUSTOM_CATEGORY_NAME_MAX);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({
      id: x.id,
      name,
      color: normalizeHex(typeof x.color === 'string' ? x.color : null) ?? NEUTRAL_CATEGORY_COLOR,
    });
  }
  return out;
}

/**
 * Pengaturan pengingat notifikasi per agenda (revisi v2.1.3, permintaan
 * arya 2026-12-09 item 5). Dipilih saat membuat/mengedit agenda.
 * Default agenda baru dan agenda lama tanpa field ini: '1h'.
 */
export type AgendaReminder =
  | 'off'
  | 'at-start'
  | '5m'
  | '10m'
  | '30m'
  | '1h'
  | '1d'
  | '1w';

/**
 * Label pilihan pengingat agenda — persis sesuai permintaan arya.
 * `labelKey` untuk tampilan dua bahasa (t(labelKey)); `label` (ID)
 * dipertahankan untuk pemanggil lama yang belum beralih.
 */
export const AGENDA_REMINDER_OPTIONS: {
  value: AgendaReminder;
  label: string;
  labelKey: TranslationKey;
}[] = [
  { value: 'off', label: 'Matikan pengingat', labelKey: 'reminder.off' },
  { value: 'at-start', label: 'Saat agenda dimulai', labelKey: 'reminder.atStart' },
  { value: '5m', label: '5 menit sebelumnya', labelKey: 'reminder.5m' },
  { value: '10m', label: '10 menit sebelumnya', labelKey: 'reminder.10m' },
  { value: '30m', label: '30 menit sebelumnya', labelKey: 'reminder.30m' },
  { value: '1h', label: '1 jam sebelumnya', labelKey: 'reminder.1h' },
  { value: '1d', label: '1 hari sebelumnya', labelKey: 'reminder.1d' },
  { value: '1w', label: '1 minggu sebelumnya', labelKey: 'reminder.1w' },
];

/** Label untuk satu nilai pengingat (fallback: '1 jam sebelumnya'). */
export function agendaReminderLabel(
  reminder: AgendaReminder | undefined,
  language: Language = 'id',
): string {
  const found = AGENDA_REMINDER_OPTIONS.find((o) => o.value === reminder);
  return translate(language, found ? found.labelKey : 'reminder.1h');
}

/**
 * Offset pengingat dalam menit sebelum agenda dimulai.
 * null = pengingat dimatikan (tidak ada notifikasi untuk agenda ini).
 */
export function agendaReminderMinutes(reminder: AgendaReminder | undefined): number | null {
  switch (reminder ?? '1h') {
    case 'off':
      return null;
    case 'at-start':
      return 0;
    case '5m':
      return 5;
    case '10m':
      return 10;
    case '30m':
      return 30;
    case '1h':
      return 60;
    case '1d':
      return 24 * 60;
    case '1w':
      return 7 * 24 * 60;
    default:
      return 60;
  }
}

export interface AgendaItem {
  id: string;
  title: string;
  /** Nama kategori bawaan atau kustom (v2.1.8). */
  category: string;
  /** 0 = Senin, 1 = Selasa, ... 6 = Minggu */
  day: number;
  start: string; // "HH:MM"
  end: string; // "HH:MM"
  location?: string;
  /**
   * Pesan/catatan tambahan agenda (opsional, revisi v2.1.3). Diisi di
   * form buat agenda di bawah judul; ditampilkan di kartu agenda bila ada.
   */
  note?: string;
  /**
   * Pengaturan pengingat notifikasi agenda (revisi v2.1.3). Bila kosong
   * (agenda lama), dianggap '1h' — 1 jam sebelum agenda dimulai.
   */
  reminder?: AgendaReminder;
  /**
   * Tanggal spesifik "YYYY-MM-DD" bila agenda dibuat dari kalender
   * (menekan tanggal). Bila kosong, agenda berulang tiap minggu
   * di hari `day`.
   */
  date?: string;
  /**
   * Foto agenda (URI lokal dari galeri, dipilih saat menambah agenda).
   * TIDAK LAGI dipakai sejak revisi 2026-12-07: foto tidak ditampilkan
   * di mana pun di layar Jadwal. Field dipertahankan supaya data lama
   * yang sudah tersimpan tidak rusak; nilai baru tidak pernah ditulis.
   */
  photoUri?: string;
}

export interface Subtask {
  id: string;
  label: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  project: string;
  /** Nama kategori bawaan atau kustom (v2.1.8). */
  category: string;
  /** Tanggal deadline "YYYY-MM-DD" */
  deadline: string;
  /** Jam deadline "HH:MM" */
  time: string;
  priority: Priority;
  done: boolean;
  checklist: Subtask[];
  createdAt: string;
  /**
   * Tanggal lokal "YYYY-MM-DD" saat tugas ini dicentang selesai.
   * Dipakai untuk menghitung ulang riwayat streak (completedDates)
   * saat centang dibatalkan atau tugas selesai dihapus. Tugas yang
   * sudah selesai sebelum field ini ada (revisi 2026-12-08) tidak
   * punya completedAt — itu disengaja, lihat aturan aman di
   * toggleTask/deleteTask di store.tsx.
   */
  completedAt?: string;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  topic: string;
  updatedAt: string;
  /** URI foto-foto yang dilampirkan ke catatan (dari galeri). */
  photos?: string[];
  /** true bila catatan dikunci dengan pola */
  locked?: boolean;
  /**
   * true bila catatan di-pin dari bar multi-pilih: catatan terpin
   * tampil PALING ATAS di daftar utama (revisi 2026-12-08).
   */
  pinned?: boolean;
  /**
   * Bila terisi ("YYYY-MM-DD"), catatan ada di Sampah sejak tanggal itu.
   * Sampah dibersihkan otomatis setelah 30 hari.
   */
  deletedAt?: string | null;
  /**
   * Isi catatan sebagai urutan BLOK (revisi 2026-12-08): teks dan gambar
   * menyatu dalam satu urutan sehingga gambar bisa dipindah posisinya
   * dengan drag & drop di editor. Catatan lama tanpa `blocks` tetap
   * jalan — `noteBlocks()` menurunkannya dari `body` + `photos`.
   */
  blocks?: NoteBlock[];
}

/** Satu blok isi catatan: paragraf teks atau satu gambar. */
export type NoteBlock =
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'image'; uri: string };

/** ID unik untuk blok catatan (lebih pendek dari uid() store). */
export function noteBlockId(): string {
  return `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Urutan blok sebuah catatan. Bila catatan sudah punya `blocks`, pakai
 * itu; bila belum (catatan lama), migrasikan otomatis: seluruh `body`
 * jadi satu blok teks, lalu tiap foto di `photos` jadi blok gambar di
 * akhir. Tidak pernah mengubah data tersimpan — hanya turunan tampilan.
 */
export function noteBlocks(note: NoteItem): NoteBlock[] {
  if (note.blocks && note.blocks.length > 0) return note.blocks;
  const blocks: NoteBlock[] = [];
  if (note.body.trim() !== '') {
    blocks.push({ id: noteBlockId(), type: 'text', text: note.body });
  }
  (note.photos ?? []).forEach((uri) => {
    blocks.push({ id: noteBlockId(), type: 'image', uri });
  });
  if (blocks.length === 0) {
    blocks.push({ id: noteBlockId(), type: 'text', text: '' });
  }
  return blocks;
}

/** Gabungan teks semua blok teks (dipakai pencarian & cuplikan). */
export function blocksToBody(blocks: NoteBlock[]): string {
  return blocks
    .filter((b): b is Extract<NoteBlock, { type: 'text' }> => b.type === 'text')
    .map((b) => b.text)
    .filter((t) => t.trim() !== '')
    .join('\n\n');
}

/** URI semua blok gambar (dipakai thumbnail & field `photos`). */
export function blocksToPhotos(blocks: NoteBlock[]): string[] {
  return blocks
    .filter((b): b is Extract<NoteBlock, { type: 'image' }> => b.type === 'image')
    .map((b) => b.uri);
}

export interface ZeitplanState {
  userName: string;
  agenda: AgendaItem[];
  tasks: TaskItem[];
  notes: NoteItem[];
  /**
   * Jadwal bersama yang DIBUAT pengguna ini untuk dibagikan (revisi
   * v2.1.3, permintaan arya item 6). Agenda/tugas di dalamnya TERPISAH
   * dari agenda/tugas utama — mengedit jadwal bersama tidak mengubah
   * jadwal pribadi, dan sebaliknya. undefined pada data lama (sebelum
   * v2.1.3) dianggap [] (lihat withSharingDefaults di store.tsx).
   */
  sharedSchedules?: SharedSchedule[];
  /**
   * Jadwal yang dibagikan orang lain dan diimpor lewat tautan (revisi
   * v2.1.3). Isinya salinan (snapshot) saat tautan dibuat.
   */
  importedSchedules?: ImportedSchedule[];
  /**
   * Hash pola kunci TUNGGAL untuk semua catatan terkunci (revisi
   * 2026-12-08, rombakan layar Catatan). Satu pola berlaku untuk
   * semua catatan yang dikunci — tidak lagi satu pola per catatan.
   * null bila pengguna belum pernah membuat pola kunci.
   * Field lama `AccountInfo.patternHash` dipertahankan sebagai sumber
   * migrasi: saat pertama kali dibuka setelah update ini, isinya
   * diadopsi ke sini (lihat store.tsx) supaya catatan yang sudah
   * terkunci tetap terkunci dengan pola yang sama.
   */
  lockPatternHash?: string | null;
  /**
   * Pertanyaan keamanan pemulihan pola (revisi 2026-12-08): ID
   * pertanyaan yang dipilih user saat membuat pola + hash jawabannya
   * (jawaban dinormalisasi lowercase + trim, lalu di-hash — tidak
   * pernah disimpan mentah). null bila belum diatur (mis. user lama
   * yang membuat pola sebelum fitur ini ada).
   */
  lockSecurityQuestionId?: string | null;
  lockSecurityAnswerHash?: string | null;
  /** Daftar tanggal "YYYY-MM-DD" di mana >= 1 tugas selesai */
  completedDates: string[];
  seededAt: string | null;
  /**
   * false = kartu streak disembunyikan dari layar Hari Ini (diatur lewat
   * toggle "Streak di Beranda" di pop-up statistik streak). undefined
   * dianggap true (perilaku lama).
   */
  showStreakOnHome?: boolean;
  /**
   * Kategori buatan pengguna (v2.1.8), per-akun. undefined pada data
   * lama dianggap [] (lihat withSharingDefaults di store.tsx).
   */
  customCategories?: CustomCategory[];
}

/**
 * Jadwal bersama yang DIBUAT pengguna ini untuk dibagikan (revisi
 * v2.1.3, permintaan arya item 6). Agenda/tugasnya TERPISAH dari
 * agenda/tugas utama — mengedit jadwal bersama tidak mengubah jadwal
 * pribadi, dan sebaliknya.
 */
export interface SharedSchedule {
  id: string;
  /** Nama jadwal — wajib diisi saat membuat. */
  name: string;
  /** Nama pemilik (nama akun yang membuat jadwal ini). */
  ownerName: string;
  agenda: AgendaItem[];
  tasks: TaskItem[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Jadwal yang DITERIMA dari orang lain lewat tautan berbagi (revisi
 * v2.1.3). Isinya salinan (snapshot) saat tautan dibuat — perubahan
 * pemilik setelah tautan dibuat TIDAK otomatis muncul di salinan ini.
 * Bukan sinkronisasi hidup: tidak ada server, datanya ada di dalam
 * tautan itu sendiri.
 */
export interface ImportedSchedule {
  id: string;
  name: string;
  /** Nama orang yang membagikan jadwal ini. */
  sharedBy: string;
  agenda: AgendaItem[];
  tasks: TaskItem[];
  /** Tanggal "YYYY-MM-DD" kapan jadwal ini diimpor ke HP ini. */
  importedAt: string;
  /** Tautan asal jadwal ini diimpor (untuk referensi). */
  sourceLink: string;
}

/**
 * Info akun yang tersimpan lokal (AsyncStorage, kunci `@zeitplan/account`).
 * Tidak ada server: data akun hanya ada di HP ini.
 */
export interface AccountInfo {
  /** 'google' = login Google, 'guest' = masuk tanpa akun */
  mode: 'guest' | 'google';
  /** Nama tampilan (dari Google, atau nama yang diisi tamu) */
  name: string;
  /** Email Google; null untuk tamu */
  email: string | null;
  /** Foto profil: URL foto Google, atau URI file lokal dari galeri */
  photoUri: string | null;
  /** ID pengguna Google (sub); null untuk tamu */
  googleId: string | null;
  /** ISO timestamp perubahan username terakhir; null bila belum pernah */
  usernameChangedAt: string | null;
  /** Hash pola kunci catatan (FNV-1a + salt); null bila belum dibuat */
  patternHash: string | null;
  /** true bila permintaan izin notifikasi sudah pernah ditampilkan */
  notifPrompted: boolean;
  /** true bila user mengizinkan notifikasi */
  notifGranted: boolean;
  /** true bila user mau diingatkan saat ada pembaruan aplikasi */
  updateNotifications: boolean;
  /** true bila tombol "Jadwal bersama" diuji/ditampilkan di layar Jadwal */
  sharedScheduleEnabled: boolean;
}
