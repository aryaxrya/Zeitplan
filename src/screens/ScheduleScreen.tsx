import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  useWindowDimensions,
  FlatList,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  MapPin,
  Plus,
  StickyNote,
  Table2,
  Trash2,
  Users,
} from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { categoryLabel, priorityLabel } from '../lib/i18n';
import { errorMessage, isNativeModuleMissingError, saveImageToGallery, shareImage } from '../lib/saveImage';
import { exportScheduleToExcel, type ExcelScheduleRow } from '../lib/excelExport';
import { agendasOnDate, agendasOnWeekdayThisWeek } from '../lib/agenda';
import {
  addDaysKey,
  dayNameLong,
  dayNameShort,
  formatDateLong,
  formatDateShort,
  pad,
  parseKey,
  timeToMinutes,
  todayKey,
  todayWeekday,
} from '../lib/dates';
import { AGENDA_REMINDER_OPTIONS, categoryColor } from '../types';
import type { AgendaItem, AgendaReminder } from '../types';
import {
  FONT,
  // BLUE/BLUE_LIGHT HANYA untuk header tabel mingguan yang ditangkap
  // sebagai PNG (palet terang tetap) — seluruh layar lain memakai tema.
  BLUE,
  BLUE_LIGHT,
  Card,
  CategoryChip,
  CenteredModal,
  EmptyState,
  IconChip,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
  TAB_BAR_CLEARANCE,
  categoryTone,
} from '../components/ui';
import { TimeField } from '../components/pickers';
import CategoryPicker from '../components/CategoryPicker';


interface MonthItem {
  year: number;
  month: number; // 0-11
}

function buildMonths(): MonthItem[] {
  const now = new Date();
  const out: MonthItem[] = [];
  for (let offset = -6; offset <= 6; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    out.push({ year: d.getFullYear(), month: d.getMonth() });
  }
  return out;
}

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * Palet TERANG eksplisit untuk tabel mingguan: tabel SELALU tampil
 * putih (latar putih, teks gelap) walau aplikasi sedang mode gelap —
 * supaya chip status (mis. "Terjadwal") tetap terbaca. Laporan arya
 * 2026-12-08: di mode gelap, chip "Terjadwal" biru di atas biru hampir
 * tidak terbaca. Semua warna di dalam pop-up tabel memakai LIGHT_TABLE,
 * bukan `theme`.
 */
const LIGHT_TABLE = {
  card: '#FFFFFF',
  text: '#03195b',
  muted: '#4B5E80',
  border: '#D7E3F7',
  rowAlt: '#F1F5FE',
  headerText: '#FFFFFF',
};

/** Pilihan lebar (resolusi) unduhan PNG tabel, diatur manual. */
const PNG_WIDTHS = [720, 1080, 1440] as const;

/**
 * Lebar penuh tabel mingguan (piksel) — dipakai View penangkap PNG dan
 * hitung tinggi tangkapan. Revisi v2.1.7: melebar dari 640 ke 800 karena
 * tambah 2 kolom (Lokasi + Pesan).
 */
const TABLE_WIDTH = 800;

export default function ScheduleScreen({
  onOpenSharing,
  onScroll,
}: {
  /** Sinyal scroll ke Shell untuk navbar interaktif (menyusut saat scroll). */
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /**
   * Dipanggil saat pengguna memilih salah satu pilihan di pop-up
   * "Jadwal bersama" — Shell (App.tsx) membuka halaman berbagi
   * dengan tampilan awal yang sesuai ('mine' / 'imported').
   */
  onOpenSharing?: (view: 'mine' | 'imported') => void;
}) {
  const { state, addAgenda, updateAgenda, deleteAgenda, t, language } = useZeitplan();
  const { theme, isDark } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const MONTH_WIDTH = Math.max(240, screenWidth - 64);
  const [today, setToday] = useState(todayKey());
  useEffect(() => {
    const timer = setInterval(() => setToday(todayKey()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const [selectedDay, setSelectedDay] = useState<number>(todayWeekday());
  const [agendaModal, setAgendaModal] = useState<{
    dateKey: string | null;
    day: number;
    /** Bila terisi, pop-up dalam mode EDIT agenda ini. */
    editId?: string;
  } | null>(null);
  const [dayDetail, setDayDetail] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AgendaItem | null>(null);
  const [weekTableOpen, setWeekTableOpen] = useState(false);
  /** Pop-up "Jadwal bersama" — dua pilihan: buat / lihat yang dibagikan. */
  const [sharingChoiceOpen, setSharingChoiceOpen] = useState(false);
  // Unduh tabel mingguan sebagai PNG (react-native-view-shot).
  // Ref bertipe `any`: @types/react-native 0.73 mendeklarasikan View
  // sebagai ForwardRefExoticComponent sehingga `useRef<View>` terurai
  // ke tipe komponen, bukan instance — captureRef menolaknya.
  const tableShotRef = useRef<any>(null);
  const tableHeightRef = useRef(0);
  const [pngWidth, setPngWidth] = useState<number>(1080);
  const [pngBusy, setPngBusy] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [category, setCategory] = useState<string>('Kerja');
  /**
   * Pesan agenda (opsional) + pengingat notifikasi per-agenda
   * (revisi v2.1.3, permintaan arya item 5). Default pengingat:
   * '1h' (1 jam sebelumnya) — sama dengan perilaku lama.
   */
  const [note, setNote] = useState('');
  // Lokasi agenda (opsional) — revisi v2.1.7.
  const [location, setLocation] = useState('');
  const [reminder, setReminder] = useState<AgendaReminder>('1h');
  /**
   * "Terapkan ke semua [nama hari] yang sama" (revisi v2.1.2, permintaan
   * arya): default MATI — agenda hanya berlaku di SATU tanggal (tanggal
   * yang dipilih di kalender, atau kemunculan hari itu berikutnya bila
   * dibuat dari baris hari). Bila MENYALA, agenda berulang tiap minggu
   * di hari itu (perilaku lama). Sebelum revisi ini, agenda dari baris
   * hari SELALU berulang tiap minggu tanpa pilihan.
   */
  const [applyToAll, setApplyToAll] = useState(false);

  /**
   * Kemunculan hari `day` (Senin=0) berikutnya: minggu ini bila tanggalnya
   * belum lewat, kalau tidak minggu depan. Dipakai sebagai tanggal tunggal
   * saat toggle "semua hari yang sama" MATI dan agenda dibuat dari baris hari.
   */
  const nextOccurrenceKey = (day: number): string => {
    const monday = addDaysKey(todayKey(), -todayWeekday());
    const thisWeek = addDaysKey(monday, day);
    return thisWeek >= todayKey() ? thisWeek : addDaysKey(thisWeek, 7);
  };

  /** Geser jam "HH:MM" sebanyak `minutes` menit (dijepit 00:00–23:59). */
  const shiftTime = (hhmm: string, minutes: number): string => {
    const total = Math.max(0, Math.min(24 * 60 - 1, timeToMinutes(hhmm) + minutes));
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  };

  /**
   * Saat jam mulai diubah: bila jam selesai jadi lebih awal / sama dengan
   * jam mulai, geser otomatis ke 1 jam setelah jam mulai. Inilah penyebab
   * pesan "Jam tidak valid" yang dikeluhkan arya: jam selesai default
   * 10:00 langsung menjadi tidak valid begitu jam mulai diubah ke
   * (mis.) 19:00, padahal pengguna belum menyentuh jam selesai.
   * Dengan penyesuaian ini, pesan itu hanya muncul bila pengguna
   * SENGAJA mengatur jam selesai sebelum jam mulai.
   */
  const onStartChange = (v: string) => {
    setStart(v);
    if (timeToMinutes(end) <= timeToMinutes(v)) {
      setEnd(shiftTime(v, 60));
    }
  };

  // Kalender HANYA tampil BULAN (segmen Tahun/Minggu/Hari dihapus
  // atas permintaan arya, 2026-12-07). Tanggal yang dipilih ditandai
  // lingkaran biru penuh; default = hari ini.
  const [selectedDate, setSelectedDate] = useState<string>(todayKey());
  const [monthIndex, setMonthIndex] = useState(6);

  const months = useMemo(buildMonths, [today]);
  const monthListRef = useRef<FlatList<MonthItem> | null>(null);

  // Daftar agenda hari yang dipilih (minggu ini): agenda bertanggal
  // hari itu ATAU agenda berulang mingguan di hari itu. Sebelumnya
  // filter memakai `!a.date`, sehingga agenda yang dibuat lewat
  // kalender (bertanggal) TIDAK PERNAH tampil di daftar ini (bug
  // 2026-12-08) — hanya lewat titik kalender & pop-up detail tanggal.
  const dayAgenda = useMemo(
    () =>
      agendasOnWeekdayThisWeek(state.agenda, selectedDay).sort(
        (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start),
      ),
    [state.agenda, selectedDay],
  );

  const taskDates = useMemo(
    () => new Set(state.tasks.map((t) => t.deadline)),
    [state.tasks],
  );

  /** Semua agenda pada tanggal tertentu (ber-tanggal + berulang mingguan). */
  const agendasOnDateFor = (dateKey: string): AgendaItem[] =>
    agendasOnDate(state.agenda, dateKey).sort(
      (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start),
    );

  const openAgendaForDay = (day: number) => {
    setTitle('');
    setLocation('');
    setNote('');
    setReminder('1h');
    setStart('09:00');
    setEnd('10:00');
    setCategory('Kerja');
    setApplyToAll(false);
    setAgendaModal({ dateKey: null, day });
  };

  const openAgendaForDate = (dateKey: string) => {
    const d = parseKey(dateKey);
    const day = (d.getDay() + 6) % 7; // Senin=0
    setTitle('');
    setLocation('');
    setNote('');
    setReminder('1h');
    setStart('09:00');
    setEnd('10:00');
    setCategory('Kerja');
    setApplyToAll(false);
    setAgendaModal({ dateKey, day });
  };

  /** Buka pop-up dalam mode EDIT dengan field terisi data lama. */
  const openEditAgenda = (a: AgendaItem, contextDate?: string | null) => {
    setTitle(a.title);
    setLocation(a.location ?? '');
    setNote(a.note ?? '');
    setReminder(a.reminder ?? '1h');
    setStart(a.start);
    setEnd(a.end);
    setCategory(a.category);
    // Agenda berulang (tanpa tanggal) -> toggle menyala; bertanggal -> mati.
    setApplyToAll(!a.date);
    setAgendaModal({ dateKey: a.date ?? contextDate ?? null, day: a.day, editId: a.id });
  };

  /** Ketuk tanggal: tandai sebagai tanggal terpilih, lalu tampilkan
      daftar agendanya + tombol tambah (juga bisa edit dari sana). */
  const onDatePress = (dateKey: string) => {
    setSelectedDate(dateKey);
    setDayDetail(dateKey);
  };

  const submitAgenda = () => {
    if (!agendaModal) return;
    if (!title.trim()) {
      Alert.alert(t('schedule.titleRequiredTitle'), t('schedule.titleRequiredMessage'));
      return;
    }
    if (timeToMinutes(end) <= timeToMinutes(start)) {
      Alert.alert(t('schedule.invalidTimeTitle'), t('schedule.invalidTimeMessage'));
      return;
    }
    // Tanggal agenda mengikuti toggle "semua hari yang sama":
    // - MATI: satu tanggal saja — tanggal yang dipilih di kalender, atau
    //   kemunculan hari itu berikutnya bila dibuat dari baris hari.
    // - MENYALA: tanpa tanggal (berulang tiap minggu di hari itu).
    // Saat edit, agenda bertanggal yang toggle-nya dimatikan tetap memakai
    // tanggal asalnya.
    const date = applyToAll
      ? undefined
      : (agendaModal.dateKey ?? nextOccurrenceKey(agendaModal.day));
    if (agendaModal.editId) {
      updateAgenda(agendaModal.editId, {
        title: title.trim(),
        category,
        day: agendaModal.day,
        start,
        end,
        date,
        location: location.trim() ? location.trim() : undefined,
        note: note.trim() ? note.trim() : undefined,
        reminder,
      });
    } else {
      addAgenda({
        title: title.trim(),
        category,
        day: agendaModal.day,
        start,
        end,
        date,
        location: location.trim() ? location.trim() : undefined,
        note: note.trim() ? note.trim() : undefined,
        reminder,
      });
    }
    setAgendaModal(null);
    setDayDetail(null);
    setTitle('');
    setLocation('');
    setNote('');
  };

  const scrollToMonth = (idx: number) => {
    const clamped = Math.max(0, Math.min(months.length - 1, idx));
    try {
      monthListRef.current?.scrollToIndex({ index: clamped, animated: true });
    } catch {
      monthListRef.current?.scrollToOffset({ offset: clamped * MONTH_WIDTH, animated: true });
    }
    setMonthIndex(clamped);
  };

  /**
   * Unduh SELURUH tabel mingguan sebagai PNG ke galeri. Yang ditangkap
   * adalah View isi tabel (lebar penuh 640, BUKAN ScrollView-nya) —
   * jadi PNG memuat semua kolom & baris, bukan hanya bagian yang
   * terlihat di layar. `collapsable={false}` wajib di Android supaya
   * view bisa ditangkap. Resolusi (lebar px) dipilih manual; tinggi
   * dihitung proporsional dari tinggi tabel yang terukur.
   * Penyimpanan memakai helper bersama (saveImage.ts): bila simpan
   * gagal, pesan error aslinya ditampilkan + ditawarkan "Bagikan".
   * Pesan "belum bisa" HANYA muncul bila modul native
   * memang tidak ada (revisi v2.1.2 — sebelumnya SEMUA error
   * penangkapan menampilkan pesan itu, termasuk di aplikasi).
   */
  const downloadTablePng = async () => {
    if (!tableShotRef.current) return;
    if (tableHeightRef.current <= 0) {
      Alert.alert(t('schedule.tableNotReadyTitle'), t('schedule.tableNotReadyMessage'));
      return;
    }
    setPngBusy(true);
    try {
      const uri = await captureRef(tableShotRef, {
        format: 'png',
        quality: 1,
        width: pngWidth,
        height: Math.round((pngWidth * tableHeightRef.current) / TABLE_WIDTH),
      });
      const result = await saveImageToGallery(uri, language);
      if (result.ok) {
        Alert.alert(
          t('schedule.tableSavedTitle'),
          t('schedule.tableSavedMessage', { width: pngWidth }),
          [
            { text: t('common.close'), style: 'cancel' },
            {
              text: t('schedule.share'),
              onPress: () => {
                void (async () => {
                  const r = await shareImage(uri, t('schedule.shareWeeklyTable'), language);
                  if (!r.ok) {
                    Alert.alert(t('schedule.shareFailedTitle'), t('schedule.errorTryAgain', { error: r.error ?? t('schedule.tableShareFailed') }));
                  }
                })();
              },
            },
          ],
        );
        return;
      }
      if (result.reason === 'permission') {
        Alert.alert(
          t('schedule.galleryPermissionTitle'),
          t('schedule.galleryPermissionMessage'),
        );
        return;
      }
      if (result.reason === 'unavailable') {
        Alert.alert(
          t('schedule.pngUnavailableTitle'),
          t('schedule.pngUnavailableMessage'),
        );
        return;
      }
      Alert.alert(
        t('schedule.saveFailedTitle'),
        result.error
          ? t('schedule.saveFailedMessageWithError', { error: result.error })
          : t('schedule.saveFailedMessage'),
        [
          { text: t('common.close'), style: 'cancel' },
          {
            text: t('schedule.share'),
            onPress: () => {
              void (async () => {
                const r = await shareImage(uri, t('schedule.shareWeeklyTable'), language);
                if (!r.ok) {
                  Alert.alert(t('schedule.shareFailedTitle'), t('schedule.errorTryAgain', { error: r.error ?? t('schedule.tableShareFailed') }));
                }
              })();
            },
          },
        ],
      );
    } catch (err) {
      if (isNativeModuleMissingError(err)) {
        Alert.alert(
          t('schedule.pngUnavailableTitle'),
          t('schedule.pngUnavailableMessage'),
        );
      } else {
        Alert.alert(t('schedule.downloadFailedTitle'), t('schedule.downloadFailedMessage', { error: errorMessage(err, language) }));
      }
    } finally {
      setPngBusy(false);
    }
  };

  /**
   * Unduh tabel mingguan sebagai file Excel (.xlsx) lewat lembar berbagi
   * sistem. Isi Excel = seluruh baris tabel minggu ini (semua hari).
   * Revisi v2.1.7.
   */
  const downloadTableExcel = async () => {
    setExcelBusy(true);
    try {
      const excelRows: ExcelScheduleRow[] = [];
      for (const row of weekRows) {
        for (const item of row.items) {
          excelRows.push({
            date: `${dayNameShort(row.day, language)} ${formatDateShort(row.dateKey, language)}`,
            time: item.time,
            title: item.title,
            location: item.location,
            message: item.message,
            priority: item.priority ? priorityLabel(language, item.priority as 'tinggi' | 'sedang' | 'rendah') : '—',
            status: item.status,
          });
        }
      }
      const result = await exportScheduleToExcel(excelRows, t('schedule.weeklyTableExcelTitle'), language);
      if (!result.ok) {
        Alert.alert(t('schedule.excelFailedTitle'), t('schedule.errorTryAgain', { error: result.error ?? t('schedule.excelCreateFailed') }));
      }
    } finally {
      setExcelBusy(false);
    }
  };

  // Minggu ini (Senin-Minggu) untuk tabel mingguan.
  const weekDays = useMemo(() => {
    const monday = addDaysKey(today, -todayWeekday());
    return Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i));
  }, [today]);

  const weekRows = useMemo(() => {
    return weekDays.map((dateKey) => {
      const d = parseKey(dateKey);
      const day = (d.getDay() + 6) % 7;
      const agendaRows = state.agenda
        .filter((a) => a.date === dateKey || (!a.date && a.day === day))
        .map((a) => ({
          id: `a-${a.id}`,
          time: `${a.start}–${a.end}`,
          timeSort: timeToMinutes(a.start),
          title: a.title,
          category: a.category,
          priority: null as string | null,
          status: t('schedule.statusScheduled'),
          done: false,
          location: a.location ?? '',
          message: a.note ?? '',
        }));
      const taskRows = state.tasks
        .filter((task) => task.deadline === dateKey)
        .map((task) => ({
          id: `t-${task.id}`,
          time: task.time,
          timeSort: timeToMinutes(task.time),
          title: task.title,
          category: task.category,
          priority: task.priority,
          status: task.done ? t('common.done') : dateKey < todayKey() ? t('schedule.statusOverdue') : t('schedule.statusPending'),
          done: task.done,
          // Tugas tidak punya lokasi/pesan — tampil "—" di tabel & Excel.
          location: '',
          message: '',
        }));
      const items = [...agendaRows, ...taskRows].sort((a, b) => a.timeSort - b.timeSort);
      return { dateKey, day, items };
    });
  }, [weekDays, state.agenda, state.tasks, t]);

  const renderMonth = ({ item }: { item: MonthItem }) => {
    const { year, month } = item;
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Senin=0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    // Sel kalender: tanggal bulan sebelumnya (redup) di awal, tanggal
    // bulan ini, lalu tanggal bulan berikutnya (redup) sampai genap
    // jumlah minggu — seperti kalender referensi (Feb 2026).
    const cells: { day: number; key: string; inMonth: boolean }[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      const day = daysInPrevMonth - firstWeekday + 1 + i;
      const d = new Date(year, month - 1, day);
      cells.push({ day, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(day)}`, inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ day, key: `${year}-${pad(month + 1)}-${pad(day)}`, inMonth: true });
    }
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const d = new Date(year, month + 1, nextDay);
      cells.push({ day: nextDay, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(nextDay)}`, inMonth: false });
      nextDay += 1;
    }
    return (
      <View style={{ width: MONTH_WIDTH }}>
        <View style={styles.monthGrid}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <Text key={i} style={[styles.calHead, { color: theme.muted }]}>{dayNameShort(i, language).slice(0, 1)}</Text>
          ))}
          {cells.map((cell) => {
            const { day, key, inMonth } = cell;
            const hasTask = taskDates.has(key);
            const isTodayCell = key === todayKey();
            const isSelected = key === selectedDate;
            // Titik agenda memakai warna kategori (maks. 3 kategori
            // berbeda) supaya jenis agenda terbaca dari kalender.
            const agendaDotColors = [
              ...new Set(
                agendasOnDateFor(key).map((a) => categoryColor(a.category, isDark, state.customCategories)),
              ),
            ].slice(0, 3);
            return (
              <TouchableOpacity
                key={key}
                style={styles.calCell}
                onPress={() => onDatePress(key)}
                accessibilityLabel={formatDateLong(key, language)}
                accessibilityState={{ selected: isSelected }}>
                {/* Soft Pastel Bento: tanggal terpilih = kotak membulat
                    aksen solid (teks onAccent); hari ini (bila tidak
                    dipilih) = latar aksen lembut + teks aksen. Bila
                    keduanya, cincin aksen lembut mengelilingi aksen
                    solid supaya "hari ini" tetap terbaca. */}
                <View
                  style={[
                    styles.calCircle,
                    isSelected
                      ? { backgroundColor: theme.accentSolid }
                      : isTodayCell
                        ? { backgroundColor: theme.accentSoft }
                        : undefined,
                    isSelected && isTodayCell
                      ? { borderColor: theme.accentSoft, borderWidth: 2 }
                      : undefined,
                  ]}>
                  <Text
                    style={[
                      styles.calDay,
                      {
                        color: isSelected
                          ? theme.onAccent
                          : isTodayCell
                            ? theme.accent
                            : inMonth
                              ? theme.text
                              : theme.muted,
                      },
                      isSelected || isTodayCell ? styles.calDayBold : undefined,
                    ]}>
                    {day}
                  </Text>
                </View>
                <View style={styles.calDots}>
                  {hasTask ? (
                    <View style={[styles.calDot, { backgroundColor: theme.accentSolid }]} />
                  ) : null}
                  {agendaDotColors.map((color) => (
                    <View key={color} style={[styles.calDot, { backgroundColor: color }]} />
                  ))}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  const currentMonth = months[monthIndex] ?? months[6];
  const dayDetailAgendas = dayDetail ? agendasOnDateFor(dayDetail) : [];

  return (
    <ScrollView
      style={styles.root}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}>
      {/* Tombol Jadwal bersama — selalu tampil (revisi v2.1.3):
          membuka pop-up dengan dua pilihan: buat jadwal bersama atau
          lihat jadwal yang dibagikan. */}
      <TouchableOpacity
        onPress={() => setSharingChoiceOpen(true)}
        accessibilityLabel={t('schedule.sharedTitle')}
        accessibilityRole="button"
        activeOpacity={0.85}>
        <Card style={styles.sharedCard}>
          <IconChip icon={Users} tone="purple" size={48} />
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={[styles.sharedTitle, { color: theme.text }]}>{t('schedule.sharedTitle')}</Text>
            <Text style={[styles.sharedSub, { color: theme.muted }]}>
              {t('schedule.sharedSubtitle')}
            </Text>
          </View>
          <ChevronRight size={20} color={theme.muted} />
        </Card>
      </TouchableOpacity>

      <SectionTitle
        title={t('schedule.weeklyTitle')}
        subtitle={t('schedule.weeklySubtitle')}
        action={
          <TouchableOpacity
            style={[styles.tableButton, { backgroundColor: theme.accentSoft }]}
            onPress={() => setWeekTableOpen(true)}
            accessibilityLabel={t('schedule.viewWeeklyTable')}
            accessibilityRole="button"
            activeOpacity={0.85}>
            <Table2 size={18} color={theme.accent} />
            <Text style={[styles.tableButtonText, { color: theme.accent }]}>{t('schedule.table')}</Text>
          </TouchableOpacity>
        }
      />
      <View style={styles.dayRow}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => {
          const isSelectedDay = selectedDay === d;
          const isTodayDay = todayWeekday() === d;
          return (
            <TouchableOpacity
              key={d}
              style={[
                styles.dayButton,
                {
                  backgroundColor: isSelectedDay ? theme.accentSolid : theme.card,
                  borderColor: isSelectedDay ? theme.accentSolid : theme.glassBorder,
                },
              ]}
              onPress={() => setSelectedDay(d)}
              accessibilityLabel={dayNameLong(d, language)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelectedDay }}
              activeOpacity={0.85}>
              <Text
                style={[
                  styles.dayButtonText,
                  { color: isSelectedDay ? theme.onAccent : theme.text },
                ]}>
                {dayNameShort(d, language)}
              </Text>
              {/* Titik kecil penanda hari ini (tetap ada saat hari lain
                  dipilih, supaya posisi hari ini tidak hilang). */}
              <View
                style={[
                  styles.dayTodayDot,
                  {
                    backgroundColor: isTodayDay
                      ? isSelectedDay
                        ? theme.onAccent
                        : theme.accentSolid
                      : 'transparent',
                  },
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.dayTitle, { color: theme.text }]}>{dayNameLong(selectedDay, language)}</Text>
      {dayAgenda.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={36} color={theme.accent} />}
          title={t('schedule.emptyEventsTitle')}
          subtitle={t('schedule.emptyEventsSubtitle')}
        />
      ) : (
        dayAgenda.map((a) => {
          const tone = categoryTone(a.category, state.customCategories);
          const pastel = theme.pastel[tone];
          return (
            <TouchableOpacity
              key={a.id}
              onPress={() => openEditAgenda(a)}
              accessibilityLabel={t('schedule.editEventLabel', { title: a.title })}
              activeOpacity={0.85}>
              <Card pastel={tone} style={styles.agendaCard}>
                <View style={styles.agendaTopRow}>
                  <View style={[styles.timeChip, { backgroundColor: theme.card }]}>
                    <Clock size={13} color={pastel.text} strokeWidth={2.4} />
                    <Text style={[styles.timeChipText, { color: pastel.text }]}>
                      {a.start}–{a.end}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.deleteIconButton, { backgroundColor: theme.card }]}
                    onPress={() => setDeleteTarget(a)}
                    accessibilityLabel={t('schedule.deleteEvent')}
                    accessibilityRole="button"
                    hitSlop={6}>
                    <Trash2 size={18} color={theme.danger} />
                  </TouchableOpacity>
                </View>
                <Text
                  style={[styles.agendaTitle, styles.agendaCardTitle, { color: pastel.text }]}>
                  {a.title}
                </Text>
                {a.location ? (
                  <View style={styles.agendaMetaRow}>
                    <View style={styles.agendaMetaIcon}>
                      <MapPin size={14} color={pastel.text} />
                    </View>
                    <Text style={[styles.agendaMeta, { color: pastel.text }]}>{a.location}</Text>
                  </View>
                ) : null}
                {a.note ? (
                  <View style={styles.agendaMetaRow}>
                    <View style={styles.agendaMetaIcon}>
                      <StickyNote size={14} color={pastel.text} />
                    </View>
                    <Text
                      style={[styles.agendaNote, { color: pastel.text }]}
                      numberOfLines={2}>
                      {a.note}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.agendaChipRow}>
                  <CategoryChip category={a.category} />
                </View>
              </Card>
            </TouchableOpacity>
          );
        })
      )}

      <View style={{ marginTop: 8 }}>
        <PrimaryButton
          label={t('schedule.addEvent')}
          icon={<Plus size={18} color={theme.onAccent} />}
          onPress={() => openAgendaForDay(selectedDay)}
        />
      </View>

      <SectionTitle title={t('schedule.calendarTitle')} subtitle={t('schedule.calendarSubtitle')} />

      {/* Kartu kalender — hanya tampilan bulan */}
      <Card style={styles.calCard}>
        <View style={styles.calNav}>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.accentSoft }]}
            onPress={() => scrollToMonth(monthIndex - 1)}
            accessibilityLabel={t('schedule.prevMonth')}
            accessibilityRole="button"
            activeOpacity={0.85}>
            <ChevronLeft size={20} color={theme.accent} strokeWidth={2.4} />
          </TouchableOpacity>
          <Text style={[styles.calTitle, { color: theme.text }]}>
            {`${(language === 'en' ? MONTHS_EN : MONTHS_ID)[currentMonth.month]} ${currentMonth.year}`}
          </Text>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.accentSoft }]}
            onPress={() => scrollToMonth(monthIndex + 1)}
            accessibilityLabel={t('schedule.nextMonth')}
            accessibilityRole="button"
            activeOpacity={0.85}>
            <ChevronRight size={20} color={theme.accent} strokeWidth={2.4} />
          </TouchableOpacity>
        </View>

        <FlatList
          ref={monthListRef}
          data={months}
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={MONTH_WIDTH}
          snapToAlignment="center"
          disableIntervalMomentum
          initialScrollIndex={6}
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          windowSize={5}
          getItemLayout={(_data, index) => ({
            length: MONTH_WIDTH,
            offset: MONTH_WIDTH * index,
            index,
          })}
          keyExtractor={(m) => `${m.year}-${m.month}`}
          renderItem={renderMonth}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / MONTH_WIDTH);
            setMonthIndex(Math.max(0, Math.min(months.length - 1, idx)));
          }}
          onScrollToIndexFailed={(info) => {
            monthListRef.current?.scrollToOffset({
              offset: info.index * MONTH_WIDTH,
              animated: false,
            });
          }}
          style={styles.monthList}
        />

        <Text style={[styles.calLegend, { color: theme.muted }]}>
          {t('schedule.calendarLegend')}
        </Text>
      </Card>
      <View style={{ height: TAB_BAR_CLEARANCE }} />

      {/* Detail tanggal: daftar agenda + tombol tambah */}
      <CenteredModal visible={dayDetail !== null} onClose={() => setDayDetail(null)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          {dayDetail ? formatDateLong(dayDetail, language) : ''}
        </Text>
        {dayDetailAgendas.length === 0 ? (
          <Text style={[styles.modalSub, { color: theme.muted }]}>
            {t('schedule.noEventsOnDate')}
          </Text>
        ) : (
          dayDetailAgendas.map((a) => {
            const pastel = theme.pastel[categoryTone(a.category, state.customCategories)];
            return (
              <TouchableOpacity
                key={a.id}
                onPress={() => {
                  setDayDetail(null);
                  openEditAgenda(a, dayDetail);
                }}
                accessibilityLabel={t('schedule.editEventLabel', { title: a.title })}
                activeOpacity={0.85}>
                <View style={[styles.dayAgendaRow, { backgroundColor: pastel.bg }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.agendaTitle, { color: pastel.text }]}>{a.title}</Text>
                    <View style={styles.agendaMetaRow}>
                      <View style={styles.agendaMetaIcon}>
                        <Clock size={14} color={pastel.text} />
                      </View>
                      <Text style={[styles.agendaMeta, { color: pastel.text }]}>
                        {a.start}–{a.end} · {categoryLabel(language, a.category)}
                      </Text>
                    </View>
                    {a.note ? (
                      <View style={styles.agendaMetaRow}>
                        <View style={styles.agendaMetaIcon}>
                          <StickyNote size={14} color={pastel.text} />
                        </View>
                        <Text
                          style={[styles.agendaNote, { color: pastel.text }]}
                          numberOfLines={2}>
                          {a.note}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    style={[styles.deleteIconButton, { backgroundColor: theme.card }]}
                    onPress={() => {
                      setDayDetail(null);
                      setDeleteTarget(a);
                    }}
                    accessibilityLabel={t('schedule.deleteEvent')}
                    accessibilityRole="button"
                    hitSlop={6}>
                    <Trash2 size={18} color={theme.danger} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })
        )}
        <View style={{ marginTop: 16 }}>
          <PrimaryButton
            label={t('schedule.addEvent')}
            icon={<Plus size={18} color={theme.onAccent} />}
            onPress={() => {
              if (dayDetail) {
                const keep = dayDetail;
                setDayDetail(null);
                openAgendaForDate(keep);
              }
            }}
          />
        </View>
      </CenteredModal>

      {/* Konfirmasi hapus agenda */}
      <CenteredModal visible={deleteTarget !== null} onClose={() => setDeleteTarget(null)}>
        <Text style={[styles.modalTitle, { color: theme.text, textAlign: 'center' }]}>
          {t('schedule.deleteEventConfirmTitle')}
        </Text>
        <Text style={[styles.modalSub, { color: theme.muted, textAlign: 'center' }]}>
          {deleteTarget ? `"${deleteTarget.title}"` : ''}
          {deleteTarget && !deleteTarget.date ? `\n\n${t('schedule.deleteRecurringNote')}` : ''}
        </Text>
        <View style={styles.confirmRow}>
          <TouchableOpacity
            style={[styles.confirmButton, { backgroundColor: theme.chipBg }]}
            onPress={() => setDeleteTarget(null)}
            accessibilityRole="button"
            activeOpacity={0.85}>
            <Text style={[styles.confirmText, { color: theme.text }]}>{t('common.no')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.confirmButton,
              styles.confirmDangerButton,
              {
                backgroundColor: theme.pastel.pink.bg,
                borderColor: theme.danger,
              },
            ]}
            onPress={() => {
              if (deleteTarget) deleteAgenda(deleteTarget.id);
              setDeleteTarget(null);
            }}
            accessibilityRole="button"
            activeOpacity={0.85}>
            <Text style={[styles.confirmText, { color: theme.pastel.pink.text }]}>
              {t('schedule.yesDelete')}
            </Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>

      {/* Pop-up tambah / ubah agenda: yang diketik hanya judul; jam dipilih dari picker. */}
      <CenteredModal visible={agendaModal !== null} onClose={() => setAgendaModal(null)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          {agendaModal?.editId
            ? t('schedule.editEvent')
            : t('schedule.addEventOn', {
                when: agendaModal?.dateKey
                  ? formatDateLong(agendaModal.dateKey, language)
                  : dayNameLong(agendaModal?.day ?? selectedDay, language),
              })}
        </Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder={t('schedule.eventTitlePlaceholder')}
          placeholderTextColor={theme.muted}
          value={title}
          onChangeText={setTitle}
        />
        {/* Lokasi agenda (opsional) — revisi v2.1.7, di antara judul dan pesan. */}
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder={t('schedule.locationPlaceholder')}
          placeholderTextColor={theme.muted}
          value={location}
          onChangeText={setLocation}
        />
        {/* Pesan agenda (opsional) — revisi v2.1.3, permintaan arya item 5. */}
        <TextInput
          style={[styles.input, inputStyle, styles.noteInput]}
          placeholder={t('schedule.messagePlaceholder')}
          placeholderTextColor={theme.muted}
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={2}
        />
        <View style={styles.timeRow}>
          <View style={{ flex: 1 }}>
            <TimeField label={t('schedule.startTime')} value={start} onChange={onStartChange} />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField label={t('schedule.endTime')} value={end} onChange={setEnd} />
          </View>
        </View>
        {/* Terapkan ke semua hari yang sama — default MATI (hanya tanggal ini). */}
        <View
          style={[
            styles.applyRow,
            {
              backgroundColor: applyToAll ? theme.accentSoft : theme.chipBg,
              borderColor: applyToAll ? theme.accentSolid : theme.border,
            },
          ]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.applyLabel, { color: theme.text }]}>
              {t('schedule.applyToAllSameDay', { day: dayNameLong(agendaModal?.day ?? selectedDay, language) })}
            </Text>
            <Text style={[styles.applySub, { color: theme.muted }]}>
              {applyToAll ? t('schedule.applyWeekly') : t('schedule.applyOnce')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t('schedule.applyToAllSameDay', {
              day: dayNameLong(agendaModal?.day ?? selectedDay, language),
            })}
            value={applyToAll}
            onValueChange={setApplyToAll}
            trackColor={{ false: theme.track, true: theme.accentSolid }}
            thumbColor={theme.card}
          />
        </View>
        <Text style={[styles.formLabel, { color: theme.muted }]}>{t('schedule.category')}</Text>
        {/* Chip kategori bawaan + kustom + tombol buat kategori (v2.1.8). */}
        <View style={{ marginBottom: 16 }}>
          <CategoryPicker value={category} onChange={setCategory} />
        </View>
        {/* Pengingat notifikasi agenda — revisi v2.1.3, permintaan arya item 5.
            Default '1h' (1 jam sebelumnya); 'off' = tidak ada notifikasi. */}
        <Text style={[styles.formLabel, { color: theme.muted }]}>{t('schedule.reminderNotification')}</Text>
        <View style={styles.chipRow}>
          {AGENDA_REMINDER_OPTIONS.map((o) => {
            const isSelectedReminder = reminder === o.value;
            return (
              <TouchableOpacity
                key={o.value}
                style={[
                  styles.catButton,
                  {
                    backgroundColor: isSelectedReminder
                      ? theme.accentSolid
                      : theme.chipBg,
                    borderColor: isSelectedReminder
                      ? theme.accentSolid
                      : 'transparent',
                  },
                ]}
                onPress={() => setReminder(o.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelectedReminder }}
                activeOpacity={0.85}>
                <Text
                  style={[
                    styles.catButtonText,
                    { color: isSelectedReminder ? theme.onAccent : theme.text },
                  ]}>
                  {t(o.labelKey)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={{ marginTop: 4 }}>
          <PrimaryButton
            label={agendaModal?.editId ? t('schedule.updateEvent') : t('schedule.saveEvent')}
            onPress={submitAgenda}
          />
        </View>
        {agendaModal?.editId ? (
          <TouchableOpacity
            style={[
              styles.deleteAgendaButton,
              { backgroundColor: theme.pastel.pink.bg },
            ]}
            onPress={() => {
              const target = state.agenda.find((a) => a.id === agendaModal.editId);
              setAgendaModal(null);
              if (target) setDeleteTarget(target);
            }}
            accessibilityLabel={t('schedule.deleteEvent')}
            accessibilityRole="button"
            activeOpacity={0.85}>
            <Trash2 size={16} color={theme.pastel.pink.text} />
            <Text style={[styles.deleteAgendaText, { color: theme.pastel.pink.text }]}>
              {t('schedule.deleteEvent')}
            </Text>
          </TouchableOpacity>
        ) : null}
      </CenteredModal>

      {/* Tabel seluruh jadwal satu minggu — SELALU tampil putih
          (forceLight + palet LIGHT_TABLE), walau aplikasi mode gelap.
          Di bawah tabel ada pilihan resolusi + tombol Unduh PNG. */}
      <CenteredModal wide forceLight visible={weekTableOpen} onClose={() => setWeekTableOpen(false)}>
        <Text style={[styles.modalTitle, { color: LIGHT_TABLE.text }]}>{t('schedule.weeklyTableTitle')}</Text>
        <Text style={[styles.modalSub, { color: LIGHT_TABLE.muted }]}>
          {t('schedule.weeklyTableSubtitle', { start: formatDateShort(weekDays[0], language), end: formatDateLong(weekDays[6], language) })}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {/* View yang ditangkap untuk PNG: lebar penuh TABLE_WIDTH (semua
              kolom), collapsable={false} wajib di Android. */}
          <View
            ref={tableShotRef}
            collapsable={false}
            onLayout={(e) => {
              tableHeightRef.current = e.nativeEvent.layout.height;
            }}
            style={{ width: TABLE_WIDTH, backgroundColor: LIGHT_TABLE.card }}>
            <LinearGradient
              colors={[BLUE, BLUE_LIGHT]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.tableHead}>
              <Text style={[styles.th, { width: 64 }]}>{t('schedule.colDay')}</Text>
              <Text style={[styles.th, { width: 64 }]}>{t('schedule.colDate')}</Text>
              <Text style={[styles.th, { width: 80 }]}>{t('schedule.colTime')}</Text>
              <Text style={[styles.th, { width: 150, flex: 0 }]}>{t('schedule.colEventTask')}</Text>
              <Text style={[styles.th, { width: 110 }]}>{t('schedule.colLocation')}</Text>
              <Text style={[styles.th, { width: 130 }]}>{t('schedule.colMessage')}</Text>
              <Text style={[styles.th, { width: 84 }]}>{t('schedule.colPriority')}</Text>
              <Text style={[styles.th, { width: 84 }]}>{t('schedule.colStatus')}</Text>
            </LinearGradient>
            {weekRows.map((row, idx) => (
              <View key={row.dateKey}>
                <View
                  style={[
                    styles.tableDayRow,
                    { backgroundColor: idx % 2 === 0 ? LIGHT_TABLE.rowAlt : 'transparent' },
                  ]}>
                  <Text style={[styles.td, styles.tdBold, { width: 64, color: LIGHT_TABLE.text }]}>
                    {dayNameShort(row.day, language)}
                  </Text>
                  <Text style={[styles.td, { width: 64, color: LIGHT_TABLE.text }]}>
                    {formatDateShort(row.dateKey, language)}
                  </Text>
                  <Text style={[styles.td, { width: 80, color: LIGHT_TABLE.muted }]}>—</Text>
                  <Text style={[styles.td, { width: 150, color: LIGHT_TABLE.muted }]}>
                    {row.items.length === 0 ? t('schedule.noItems') : row.items.length === 1 ? t('schedule.itemCountOne') : t('schedule.itemCount', { count: row.items.length })}
                  </Text>
                  <Text style={[styles.td, { width: 110 }]}> </Text>
                  <Text style={[styles.td, { width: 130 }]}> </Text>
                  <Text style={[styles.td, { width: 84 }]}> </Text>
                  <Text style={[styles.td, { width: 84 }]}> </Text>
                </View>
                {row.items.map((item) => (
                  <View
                    key={item.id}
                    style={[
                      styles.tableRow,
                      { backgroundColor: idx % 2 === 0 ? LIGHT_TABLE.rowAlt : 'transparent', borderTopColor: LIGHT_TABLE.border },
                    ]}>
                    <Text style={[styles.td, { width: 64, color: LIGHT_TABLE.muted }]}>{dayNameShort(row.day, language)}</Text>
                    <Text style={[styles.td, { width: 64, color: LIGHT_TABLE.muted }]}>{formatDateShort(row.dateKey, language)}</Text>
                    <Text style={[styles.td, { width: 80, color: LIGHT_TABLE.text }]}>{item.time}</Text>
                    <Text style={[styles.td, styles.tdBold, { width: 150, color: item.done ? LIGHT_TABLE.muted : LIGHT_TABLE.text }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.td, { width: 110, color: LIGHT_TABLE.text }]}>
                      {item.location || '—'}
                    </Text>
                    <Text style={[styles.td, { width: 130, color: LIGHT_TABLE.text }]}>
                      {item.message || '—'}
                    </Text>
                    <View style={{ width: 84, justifyContent: 'center' }}>
                      {item.priority ? (
                        <PriorityBadge priority={item.priority as 'tinggi' | 'sedang' | 'rendah'} />
                      ) : (
                        <Text style={[styles.td, { color: LIGHT_TABLE.muted }]}>—</Text>
                      )}
                    </View>
                    <View style={{ width: 84, justifyContent: 'center' }}>
                      <View
                        style={[
                          styles.statusChip,
                          {
                            backgroundColor:
                              item.status === t('common.done')
                                ? '#DCFCE7'
                                : item.status === t('schedule.statusOverdue')
                                  ? '#FEE2E2'
                                  : item.status === t('schedule.statusScheduled')
                                    ? '#DBEAFE'
                                    : '#FEF3C7',
                          },
                        ]}>
                        <Text
                          style={[
                            styles.statusText,
                            {
                              color:
                                item.status === t('common.done')
                                  ? '#15803D'
                                  : item.status === t('schedule.statusOverdue')
                                    ? '#B91C1C'
                                    : item.status === t('schedule.statusScheduled')
                                      ? '#1D4ED8'
                                      : '#B45309',
                            },
                          ]}>
                          {item.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Unduh tabel sebagai PNG — resolusi diatur manual */}
        <Text style={[styles.formLabel, { color: LIGHT_TABLE.muted, marginTop: 16 }]}>
          {t('schedule.downloadResolution')}
        </Text>
        <View style={styles.chipRow}>
          {PNG_WIDTHS.map((w) => (
            <TouchableOpacity
              key={w}
              style={[
                styles.resButton,
                {
                  backgroundColor:
                    pngWidth === w ? theme.accentSolid : LIGHT_TABLE.rowAlt,
                  borderColor:
                    pngWidth === w ? theme.accentSolid : LIGHT_TABLE.border,
                },
              ]}
              onPress={() => setPngWidth(w)}
              accessibilityLabel={t('schedule.resolutionLabel', { width: w })}
              accessibilityRole="button"
              accessibilityState={{ selected: pngWidth === w }}
              activeOpacity={0.85}>
              <Text
                style={[
                  styles.resButtonText,
                  { color: pngWidth === w ? theme.onAccent : LIGHT_TABLE.text },
                ]}>
                {w} px
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ marginTop: 4 }}>
          <PrimaryButton
            label={pngBusy ? t('schedule.downloading') : t('schedule.downloadPng')}
            icon={<Download size={18} color={theme.onAccent} />}
            onPress={downloadTablePng}
            disabled={pngBusy}
          />
        </View>
        <Text style={[styles.pngHint, { color: LIGHT_TABLE.muted }]}>
          {t('schedule.pngHint')}
        </Text>

        {/* Unduh tabel sebagai Excel — lewat lembar berbagi sistem */}
        <View style={{ marginTop: 12 }}>
          <PrimaryButton
            label={excelBusy ? t('schedule.creatingExcel') : t('schedule.downloadExcel')}
            icon={<Download size={18} color={theme.onAccent} />}
            onPress={downloadTableExcel}
            disabled={excelBusy}
          />
        </View>
        <Text style={[styles.pngHint, { color: LIGHT_TABLE.muted }]}>
          {t('schedule.excelHint')}
        </Text>
      </CenteredModal>

      {/* Pop-up "Jadwal bersama" — dua pilihan (revisi v2.1.3). */}
      <CenteredModal visible={sharingChoiceOpen} onClose={() => setSharingChoiceOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>{t('schedule.sharedTitle')}</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          {t('schedule.sharedModalSubtitle')}
        </Text>
        <View style={{ marginTop: 4 }}>
          <PrimaryButton
            label={t('schedule.createShared')}
            onPress={() => {
              setSharingChoiceOpen(false);
              onOpenSharing?.('mine');
            }}
          />
        </View>
        <View style={{ marginTop: 12 }}>
          <TouchableOpacity
            style={[styles.secondaryButton, { backgroundColor: theme.chipBg }]}
            onPress={() => {
              setSharingChoiceOpen(false);
              onOpenSharing?.('imported');
            }}
            accessibilityRole="button"
            activeOpacity={0.85}>
            <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
              {t('schedule.viewShared')}
            </Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  /** Kartu "Jadwal bersama" bento: IconChip ungu + teks + chevron. */
  sharedCard: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 16,
    padding: 16,
  },
  sharedTitle: { fontSize: 16, fontFamily: FONT.extraBold, letterSpacing: -0.2 },
  sharedSub: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, marginTop: 2 },
  /** Tombol sekunder di pop-up "Jadwal bersama" (latar chip, teks tema). */
  secondaryButton: {
    alignItems: 'center',
    borderRadius: 18,
    paddingVertical: 15,
  },
  secondaryButtonText: { fontSize: 15, fontFamily: FONT.bold },
  tableButton: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tableButtonText: { fontSize: 13, fontFamily: FONT.bold },
  dayRow: { flexDirection: 'row', gap: 8 },
  dayButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 10,
  },
  dayButtonText: { fontFamily: FONT.extraBold, fontSize: 13 },
  dayTodayDot: { borderRadius: 3, height: 6, marginTop: 4, width: 6 },
  dayTitle: {
    fontSize: 19,
    fontFamily: FONT.extraBold,
    letterSpacing: -0.3,
    marginBottom: 12,
    marginTop: 20,
  },
  agendaCard: { marginBottom: 10 },
  agendaTopRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeChip: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  timeChipText: { fontFamily: FONT.bold, fontSize: 12 },
  deleteIconButton: {
    alignItems: 'center',
    borderRadius: 14,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  agendaTitle: { fontSize: 16, fontFamily: FONT.extraBold, letterSpacing: -0.2 },
  agendaCardTitle: { marginTop: 12 },
  agendaMetaRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  agendaMetaIcon: { marginTop: 2 },
  agendaMeta: { flex: 1, fontFamily: FONT.regular, fontSize: 13, lineHeight: 18 },
  /** Pesan agenda di kartu (revisi v2.1.3). */
  agendaNote: { flex: 1, fontFamily: FONT.regular, fontSize: 13, lineHeight: 18 },
  agendaChipRow: { flexDirection: 'row', marginTop: 12 },
  /** Input pesan agenda di form (multiline, 2 baris). */
  noteInput: { minHeight: 64, textAlignVertical: 'top' },
  monthList: {},
  // Padding 16 WAJIB dipertahankan: MONTH_WIDTH dihitung dari
  // padding root (16×2) + padding kartu ini (16×2). Radius & bayangan
  // mengikuti Card bento (26, sangat lembut).
  calCard: { padding: 16 },
  calNav: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navButton: {
    alignItems: 'center',
    borderRadius: 16,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  calTitle: {
    fontSize: 17,
    fontFamily: FONT.extraBold,
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calHead: {
    fontSize: 12,
    fontFamily: FONT.bold,
    paddingVertical: 8,
    textAlign: 'center',
    width: '14.28%',
  },
  calCell: {
    alignItems: 'center',
    height: 52,
    justifyContent: 'center',
    width: '14.28%',
  },
  // Kotak membulat di belakang angka tanggal: terpilih = aksen solid,
  // hari ini = aksen lembut (lihat renderMonth).
  calCircle: {
    alignItems: 'center',
    borderRadius: 16,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  calDay: { fontFamily: FONT.medium, fontSize: 14 },
  calDayBold: { fontFamily: FONT.extraBold },
  calDots: { flexDirection: 'row', gap: 3, height: 8, marginTop: 3 },
  calDot: { borderRadius: 3, height: 6, width: 6 },
  calLegend: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 16, marginTop: 12 },
  modalTitle: {
    fontSize: 18,
    fontFamily: FONT.extraBold,
    letterSpacing: -0.3,
    marginBottom: 16,
  },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginBottom: 16 },
  /** Baris agenda di detail tanggal: kartu pastel per kategori. */
  dayAgendaRow: {
    alignItems: 'flex-start',
    borderRadius: 20,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
    padding: 14,
  },
  confirmRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  confirmButton: {
    alignItems: 'center',
    borderRadius: 16,
    flex: 1,
    paddingVertical: 14,
  },
  confirmDangerButton: { borderWidth: 1.5 },
  confirmText: { fontFamily: FONT.extraBold, fontSize: 15 },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    fontFamily: FONT.regular,
    fontSize: 15,
    marginBottom: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  timeRow: { flexDirection: 'row', gap: 12 },
  applyRow: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  applyLabel: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 18 },
  applySub: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  formLabel: {
    fontFamily: FONT.semiBold,
    fontSize: 13,
    marginBottom: 8,
    marginLeft: 4,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  catButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  catButtonDot: { borderRadius: 4, height: 8, width: 8 },
  catButtonText: { fontSize: 12, fontFamily: FONT.bold },
  deleteAgendaButton: {
    alignItems: 'center',
    borderRadius: 16,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 13,
  },
  deleteAgendaText: { fontSize: 14, fontFamily: FONT.bold },
  tableHead: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  th: { color: '#fff', fontSize: 12, fontFamily: FONT.bold },
  tableDayRow: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 8 },
  tableRow: { borderTopWidth: 1, flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 10 },
  td: { fontFamily: FONT.regular, fontSize: 12, paddingRight: 6 },
  tdBold: { fontFamily: FONT.bold },
  statusChip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 11, fontFamily: FONT.bold },
  resButton: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  resButtonText: { fontSize: 12, fontFamily: FONT.bold },
  pngHint: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 16, marginTop: 12, textAlign: 'center' },
});
