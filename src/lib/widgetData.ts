import { File, Paths } from 'expo-file-system';
import { categoryColor } from '../types';
import type { ZeitplanState } from '../types';
import {
  dayNameLong,
  formatDateShort,
  timeToMinutes,
  todayKey,
  todayWeekday,
} from './dates';
import { translate } from './i18n';
import type { Language } from './i18n';
import { DEFAULT_THEME_COLOR, nearestThemePreset } from './theme';
import type { ThemeColorChoice } from './theme';

/**
 * Data widget layar beranda Android.
 *
 * Alur: aplikasi menulis JSON ini ke `widget.json` (lihat
 * `refreshWidgetData`), lalu provider widget native Android
 * (`ZeitplanWidgetProvider`, dipasang lewat config plugin
 * `plugins/with-zeitplan-widget`) membaca file yang sama dan mengisi
 * RemoteViews widget.
 *
 * CATATAN: memakai `expo-file-system` (~58.0.16, dependensi langsung di
 * package.json, SDK 58) untuk menulis file JSON-nya.
 */

/** Nama file JSON yang dibaca provider widget Android. */
export const WIDGET_FILE_NAME = 'widget.json';

export interface WidgetItem {
  /** Judul agenda / tugas */
  title: string;
  /** Jam tampil, mis. "09:00" atau "31 Okt 09:00" untuk tugas besok */
  time: string;
  /** Warna kategori (hex), dipakai pratinjau di dalam aplikasi */
  color: string;
  /**
   * Indeks drawable titik warna kategori di widget asli
   * (res/drawable/widget_dot_<indeks>.xml dari config plugin).
   * RemoteViews tidak bisa mewarnai View bebas (setBackgroundColor
   * bukan method remotable), jadi warna kategori dipetakan ke
   * drawable titik terdekat dari palet tetap ini.
   */
  dot: number;
}

/**
 * Palet titik warna kategori widget. URUTAN HARUS SAMA PERSIS dengan
 * WIDGET_DOT_COLORS di plugins/with-zeitplan-widget/withZeitplanWidget.js
 * (plugin menghasilkan drawable widget_dot_0..widget_dot_12).
 * Isinya gabungan warna kategori bawaan + pilihan kategori kustom +
 * warna netral (lihat src/types.ts).
 */
export const WIDGET_DOT_COLORS = [
  '#2668E8',
  '#7C3AED',
  '#059669',
  '#FFC531',
  '#EF4444',
  '#0EA5E9',
  '#EA580C',
  '#DB2777',
  '#2B6BFF',
  '#F0508C',
  '#12A594',
  '#F59E0B',
  '#64748B',
] as const;

/** Indeks titik widget yang warnanya paling dekat dengan hex kategori. */
function nearestDotIndex(hex: string): number {
  const rgb = (h: string) => [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
  ];
  const target = /^#[0-9a-fA-F]{6}$/.test(hex) ? rgb(hex) : rgb('#64748B');
  let best = WIDGET_DOT_COLORS.length - 1;
  let bestDist = Infinity;
  WIDGET_DOT_COLORS.forEach((candidate, i) => {
    const c = rgb(candidate);
    const dist =
      (c[0] - target[0]) ** 2 + (c[1] - target[1]) ** 2 + (c[2] - target[2]) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  return best;
}

export interface WidgetData {
  /** Tanggal hari ini, mis. "30 Okt" */
  dateLabel: string;
  /** Nama hari ini, mis. "Kamis" */
  dayLabel: string;
  /** Jumlah acara hari ini (agenda + tugas yang deadline-nya hari ini) */
  totalCount: number;
  /** Label jumlah acara, mis. "3 acara hari ini" (bahasa aktif) */
  countLabel: string;
  /** Teks saat tidak ada acara berikutnya (bahasa aktif) */
  emptyLabel: string;
  /** Teks saat data widget belum ada (bahasa aktif) */
  openLabel: string;
  /**
   * Preset tema terdekat dari warna tema terpilih (v2.1.8):
   * 'blue' | 'purple' | 'pink' | 'green' | 'orange'. Provider widget
   * memilih drawable gradasi latar berdasarkan nilai ini; warna
   * kustom sudah dipetakan ke preset terdekat di sisi aplikasi.
   */
  themePreset: string;
  /** Mode gelap efektif aplikasi saat data ditulis (v2.1.8) */
  themeDark: boolean;
  /** Maks. 3 agenda/tugas terdekat */
  items: WidgetItem[];
}

interface Candidate {
  /** "YYYY-MM-DD" untuk sorting */
  dateKey: string;
  minutes: number;
  item: WidgetItem;
}

/**
 * Hitung data widget dari state — dipakai juga untuk pratinjau di dalam
 * aplikasi (WidgetScreen) supaya tampilannya sama dengan widget asli.
 *
 * Aturan "terdekat":
 * - Agenda hari ini yang belum selesai (jam selesai >= jam sekarang),
 *   termasuk agenda berulang mingguan maupun agenda bertanggal hari ini.
 * - Tugas yang belum selesai dengan deadline hari ini atau sesudahnya.
 * - Diurutkan berdasarkan tanggal lalu jam; diambil 3 pertama.
 */
export function getWidgetPreview(
  state: ZeitplanState,
  language: Language = 'id',
  themeColor: ThemeColorChoice = DEFAULT_THEME_COLOR,
  isDark: boolean = false,
): WidgetData {
  const today = todayKey();
  const weekday = todayWeekday();
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const candidates: Candidate[] = [];

  // Agenda hari ini: bertanggal hari ini, atau berulang di hari ini.
  const agendaToday = state.agenda.filter(
    (a) => a.date === today || (!a.date && a.day === weekday),
  );
  for (const a of agendaToday) {
    // "Belum lewat" = jam selesainya belum lewat, jadi agenda yang sedang
    // berjalan tetap tampil.
    if (timeToMinutes(a.end) < nowMinutes) continue;
    const color = categoryColor(a.category, isDark, state.customCategories);
    candidates.push({
      dateKey: today,
      minutes: timeToMinutes(a.start),
      item: {
        title: a.title,
        time: a.start,
        // Warna kategori bawaan/kustom (v2.1.8); tak dikenal = netral.
        color,
        dot: nearestDotIndex(color),
      },
    });
  }

  // Tugas belum selesai, deadline hari ini atau sesudahnya.
  for (const t of state.tasks) {
    if (t.done || t.deadline < today) continue;
    const timeLabel =
      t.deadline === today ? t.time : `${formatDateShort(t.deadline, language)} ${t.time}`;
    const color = categoryColor(t.category, isDark, state.customCategories);
    candidates.push({
      dateKey: t.deadline,
      minutes: timeToMinutes(t.time),
      item: {
        title: t.title,
        time: timeLabel,
        color,
        dot: nearestDotIndex(color),
      },
    });
  }

  candidates.sort((a, b) =>
    a.dateKey === b.dateKey ? a.minutes - b.minutes : a.dateKey < b.dateKey ? -1 : 1,
  );

  const tasksDueToday = state.tasks.filter((t) => !t.done && t.deadline === today).length;

  const totalCount = agendaToday.length + tasksDueToday;
  return {
    dateLabel: formatDateShort(today, language),
    dayLabel: dayNameLong(weekday, language),
    totalCount,
    countLabel:
      totalCount === 1
        ? translate(language, 'widget.countTodayOne')
        : translate(language, 'widget.countToday', { count: totalCount }),
    emptyLabel: translate(language, 'widget.empty'),
    openLabel: translate(language, 'widget.openApp'),
    themePreset: nearestThemePreset(themeColor),
    themeDark: isDark,
    items: candidates.slice(0, 3).map((c) => c.item),
  };
}

/**
 * Tulis data widget terbaru ke `widget.json` di document directory
 * (expo-file-system v18: `Paths.document`) supaya provider widget
 * Android bisa membacanya.
 *
 * Dipanggil OTOMATIS dari Shell (App.tsx) setiap kali agenda/tugas,
 * bahasa, warna tema, atau mode terang/gelap berubah (debounce
 * 800ms) — tidak ada lagi tombol manual. Widget sendiri me-refresh
 * tampilannya paling cepat tiap 30 menit (updatePeriodMillis), jadi
 * perubahan tema/bahasa tampil di widget pada refresh berikutnya.
 */
export async function refreshWidgetData(
  state: ZeitplanState,
  language: Language = 'id',
  themeColor: ThemeColorChoice = DEFAULT_THEME_COLOR,
  isDark: boolean = false,
): Promise<void> {
  const data = getWidgetPreview(state, language, themeColor, isDark);
  const file = new File(Paths.document, WIDGET_FILE_NAME);
  // expo-file-system v18 (SDK 58): API baru memakai File.write().
  // writeAsStringAsync dari "expo-file-system" adalah stub deprecated
  // yang MELEMPAR error saat runtime — itu sebabnya widget.json tidak
  // pernah tertulis dan widget asli tidak pernah mendapat data.
  await file.write(JSON.stringify(data));
}
