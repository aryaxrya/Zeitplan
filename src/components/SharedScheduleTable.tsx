/**
 * Tabel jadwal bersama (dipakai di dua tempat, revisi v2.1.3):
 * - pop-up tabel di editor jadwal bersama
 * - halaman tabel jadwal yang dibagikan (diimpor lewat tautan)
 *
 * Tampilannya SAMA dengan tabel mingguan di layar Jadwal: tabel SELALU
 * putih (palet terang eksplisit) walau aplikasi sedang mode gelap,
 * supaya chip status tetap terbaca. Tabel memuat SELURUH isi jadwal
 * (semua agenda + tugas), diurutkan tanggal lalu jam; agenda berulang
 * mingguan (tanpa tanggal) tampil di bawah dengan label harinya.
 * Di bawah tabel ada pilihan resolusi + tombol Unduh PNG ke galeri
 * (pola yang sama seperti tabel mingguan: view-shot + saveImage.ts).
 */
import React, { useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import { Download } from 'lucide-react-native';
import { formatDateShort, dayNameShort, timeToMinutes, todayKey } from '../lib/dates';
import { errorMessage, isNativeModuleMissingError, saveImageToGallery, shareImage } from '../lib/saveImage';
import { exportScheduleToExcel, type ExcelScheduleRow } from '../lib/excelExport';
import type { AgendaItem, Priority, TaskItem } from '../types';
import { BLUE, BLUE_LIGHT, FONT, PrimaryButton, PriorityBadge } from './ui';
import { useLanguage, useTheme } from '../lib/store';
import { priorityLabel, type Language } from '../lib/i18n';

/** Palet TERANG eksplisit — sama seperti tabel mingguan di ScheduleScreen. */
const LIGHT_TABLE = {
  card: '#FFFFFF',
  text: '#03195b',
  muted: '#4B5E80',
  border: '#D7E3F7',
  rowAlt: '#F1F5FE',
};

/** Pilihan lebar (resolusi) unduhan PNG tabel, diatur manual. */
const PNG_WIDTHS = [720, 1080, 1440] as const;

/**
 * Lebar penuh tabel (piksel) — dipakai View penangkap PNG dan hitung
 * tinggi tangkapan. Revisi v2.1.7: melebar dari 640 ke 800 karena
 * tambah 2 kolom (Lokasi + Pesan).
 */
const TABLE_WIDTH = 800;

interface TableRow {
  id: string;
  dateLabel: string;
  /** Agenda berulang mingguan: dateLabel = nama hari, akhiran ditambah saat render. */
  weekly?: boolean;
  /** Kunci urut tanggal: "YYYY-MM-DD", atau '9999-99-99' untuk agenda mingguan. */
  dateSort: string;
  time: string;
  timeSort: number;
  title: string;
  category: string;
  priority: Priority | null;
  /** Kode status internal; label tampil diterjemahkan saat dirender. */
  status: 'scheduled' | 'done' | 'overdue' | 'pending';
  done: boolean;
  /** Lokasi agenda; kosong untuk tugas. */
  location: string;
  /** Pesan agenda; kosong untuk tugas. */
  message: string;
}

function buildRows(agenda: AgendaItem[], tasks: TaskItem[], language: Language): TableRow[] {
  const rows: TableRow[] = [];
  for (const a of agenda) {
    rows.push({
      id: `a-${a.id}`,
      dateLabel: a.date ? formatDateShort(a.date, language) : dayNameShort(a.day, language),
      weekly: !a.date,
      // Agenda mingguan sesudah agenda bertanggal, terurut Senin–Minggu.
      dateSort: a.date ?? `9999-99-9${Math.max(0, Math.min(6, a.day))}`,
      time: `${a.start}–${a.end}`,
      timeSort: timeToMinutes(a.start),
      title: a.title,
      category: a.category,
      priority: null,
      status: 'scheduled',
      done: false,
      location: a.location ?? '',
      message: a.note ?? '',
    });
  }
  for (const t of tasks) {
    rows.push({
      id: `t-${t.id}`,
      dateLabel: formatDateShort(t.deadline, language),
      dateSort: t.deadline,
      time: t.time,
      timeSort: timeToMinutes(t.time),
      title: t.title,
      category: t.category,
      priority: t.priority,
      status: t.done ? 'done' : t.deadline < todayKey() ? 'overdue' : 'pending',
      done: t.done,
      // Tugas tidak punya lokasi/pesan — tampil "—" di tabel & Excel.
      location: '',
      message: '',
    });
  }
  rows.sort((x, y) =>
    x.dateSort !== y.dateSort
      ? x.dateSort < y.dateSort
        ? -1
        : 1
      : x.timeSort - y.timeSort,
  );
  return rows;
}

function statusColors(status: TableRow['status']): { bg: string; fg: string } {
  switch (status) {
    case 'done':
      return { bg: '#DCFCE7', fg: '#15803D' };
    case 'overdue':
      return { bg: '#FEE2E2', fg: '#B91C1C' };
    case 'scheduled':
      return { bg: '#DBEAFE', fg: '#1D4ED8' };
    default:
      return { bg: '#FEF3C7', fg: '#B45309' };
  }
}

export default function SharedScheduleTable({
  agenda,
  tasks,
  title,
  subtitle,
}: {
  agenda: AgendaItem[];
  tasks: TaskItem[];
  /** Judul di atas tabel (mis. nama jadwal). */
  title: string;
  subtitle?: string;
}) {
  // Ref bertipe `any`: @types/react-native 0.73 mendeklarasikan View
  // sebagai ForwardRefExoticComponent sehingga `useRef<View>` terurai
  // ke tipe komponen, bukan instance — captureRef menolaknya.
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const tableShotRef = useRef<any>(null);
  const tableHeightRef = useRef(0);
  const [pngWidth, setPngWidth] = useState<number>(1080);
  const [pngBusy, setPngBusy] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);

  const rows = useMemo(() => buildRows(agenda, tasks, language), [agenda, tasks, language]);

  /** Label status untuk ditampilkan (tabel, PNG, Excel) sesuai bahasa. */
  const statusLabel = (status: TableRow['status']): string =>
    status === 'done'
      ? t('common.done')
      : status === 'overdue'
        ? t('table.status.overdue')
        : status === 'scheduled'
          ? t('table.status.scheduled')
          : t('table.status.pending');

  /** Tanggal tampil: agenda mingguan diberi akhiran "(mingguan)"/"(weekly)". */
  const dateLabel = (row: TableRow): string =>
    row.weekly ? t('table.weeklyDay', { day: row.dateLabel }) : row.dateLabel;

  /**
   * Unduh tabel sebagai file Excel (.xlsx) lewat lembar berbagi sistem.
   * Isi Excel = baris tabel yang sama (tanggal, waktu, judul, lokasi,
   * pesan, prioritas, status), jadi pengguna bisa membukanya di Excel /
   * Google Sheets. Revisi v2.1.7.
   */
  const downloadTableExcel = async () => {
    setExcelBusy(true);
    try {
      const excelRows: ExcelScheduleRow[] = rows.map((r) => ({
        date: dateLabel(r),
        time: r.time,
        title: r.title,
        location: r.location,
        message: r.message,
        priority: r.priority ? priorityLabel(language, r.priority) : '—',
        status: statusLabel(r.status),
      }));
      const result = await exportScheduleToExcel(excelRows, title, language);
      if (!result.ok) {
        Alert.alert(t('table.excelFailedTitle'), t('table.errorTryAgain', { error: result.error ?? t('table.excelFailedFallback') }));
      }
    } finally {
      setExcelBusy(false);
    }
  };

  /**
   * Unduh SELURUH tabel sebagai PNG ke galeri. Yang ditangkap adalah
   * View isi tabel (lebar penuh 640, BUKAN ScrollView-nya) — jadi PNG
   * memuat semua kolom & baris, bukan hanya bagian yang terlihat.
   * `collapsable={false}` wajib di Android supaya view bisa ditangkap.
   */
  const downloadTablePng = async () => {
    if (!tableShotRef.current) return;
    if (tableHeightRef.current <= 0) {
      Alert.alert(t('table.notReadyTitle'), t('table.notReadyMessage'));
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
          t('table.savedTitle'),
          t('table.savedMessage', { title, width: pngWidth }),
          [
            { text: t('common.close'), style: 'cancel' },
            {
              text: t('common.share'),
              onPress: () => {
                void (async () => {
                  const r = await shareImage(uri, t('table.shareTitle', { title }), language);
                  if (!r.ok) {
                    Alert.alert(t('table.shareFailedTitle'), t('table.errorTryAgain', { error: r.error ?? t('table.shareFailedFallback') }));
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
          t('table.galleryPermissionTitle'),
          t('table.galleryPermissionMessage'),
        );
        return;
      }
      if (result.reason === 'unavailable') {
        Alert.alert(
          t('table.pngUnavailableTitle'),
          t('table.captureUnavailableMessage'),
        );
        return;
      }
      Alert.alert(
        t('table.saveFailedTitle'),
        t('table.saveFailedMessage', { detail: result.error ? ` (${result.error})` : '' }),
        [
          { text: t('common.close'), style: 'cancel' },
          {
            text: t('common.share'),
            onPress: () => {
              void (async () => {
                const r = await shareImage(uri, t('table.shareTitle', { title }), language);
                if (!r.ok) {
                  Alert.alert(t('table.shareFailedTitle'), t('table.errorTryAgain', { error: r.error ?? t('table.shareFailedFallback') }));
                }
              })();
            },
          },
        ],
      );
    } catch (err) {
      if (isNativeModuleMissingError(err)) {
        Alert.alert(
          t('table.pngUnavailableTitle'),
          t('table.captureUnavailableMessage'),
        );
      } else {
        Alert.alert(t('table.downloadFailedTitle'), t('table.captureFailedMessage', { error: errorMessage(err, language) }));
      }
    } finally {
      setPngBusy(false);
    }
  };

  return (
    <View>
      <Text style={[styles.title, { color: LIGHT_TABLE.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: LIGHT_TABLE.muted }]}>{subtitle}</Text>
      ) : null}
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
            <Text style={[styles.th, { width: 100 }]}>{t('table.col.date')}</Text>
            <Text style={[styles.th, { width: 80 }]}>{t('table.col.time')}</Text>
            <Text style={[styles.th, { width: 160, flex: 0 }]}>{t('table.col.eventTask')}</Text>
            <Text style={[styles.th, { width: 120 }]}>{t('table.col.location')}</Text>
            <Text style={[styles.th, { width: 140 }]}>{t('table.col.message')}</Text>
            <Text style={[styles.th, { width: 84 }]}>{t('table.col.priority')}</Text>
            <Text style={[styles.th, { width: 84 }]}>{t('table.col.status')}</Text>
          </LinearGradient>
          {rows.length === 0 ? (
            <View style={styles.emptyRow}>
              <Text style={[styles.td, { color: LIGHT_TABLE.muted }]}>
                {t('table.empty')}
              </Text>
            </View>
          ) : (
            rows.map((item, idx) => {
              const sc = statusColors(item.status);
              return (
                <View
                  key={item.id}
                  style={[
                    styles.tableRow,
                    {
                      backgroundColor: idx % 2 === 0 ? LIGHT_TABLE.rowAlt : 'transparent',
                      borderTopColor: LIGHT_TABLE.border,
                    },
                  ]}>
                  <Text style={[styles.td, { width: 100, color: LIGHT_TABLE.text }]}>
                    {dateLabel(item)}
                  </Text>
                  <Text style={[styles.td, { width: 80, color: LIGHT_TABLE.text }]}>
                    {item.time}
                  </Text>
                  <Text
                    style={[
                      styles.td,
                      styles.tdBold,
                      { width: 160, color: item.done ? LIGHT_TABLE.muted : LIGHT_TABLE.text },
                    ]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.td, { width: 120, color: LIGHT_TABLE.text }]}>
                    {item.location || '—'}
                  </Text>
                  <Text style={[styles.td, { width: 140, color: LIGHT_TABLE.text }]}>
                    {item.message || '—'}
                  </Text>
                  <View style={{ width: 84, justifyContent: 'center' }}>
                    {item.priority ? (
                      <PriorityBadge priority={item.priority} />
                    ) : (
                      <Text style={[styles.td, { color: LIGHT_TABLE.muted }]}>—</Text>
                    )}
                  </View>
                  <View style={{ width: 84, justifyContent: 'center' }}>
                    <View style={[styles.statusChip, { backgroundColor: sc.bg }]}>
                      <Text style={[styles.statusText, { color: sc.fg }]}>{statusLabel(item.status)}</Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Unduh tabel sebagai PNG — resolusi diatur manual */}
      <Text style={[styles.formLabel, { color: LIGHT_TABLE.muted, marginTop: 16 }]}>
        {t('table.resolutionLabel')}
      </Text>
      <View style={styles.chipRow}>
        {PNG_WIDTHS.map((w) => (
          <TouchableOpacity
            key={w}
            style={[
              styles.resButton,
              { backgroundColor: pngWidth === w ? theme.accentSolid : LIGHT_TABLE.rowAlt },
            ]}
            onPress={() => setPngWidth(w)}
            accessibilityLabel={t('table.resolutionA11y', { width: w })}>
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
          label={pngBusy ? t('table.downloading') : t('table.downloadPng')}
          icon={<Download size={18} color={theme.onAccent} />}
          onPress={downloadTablePng}
          disabled={pngBusy}
        />
      </View>
      <Text style={[styles.pngHint, { color: LIGHT_TABLE.muted }]}>
        {t('table.pngHint')}
      </Text>

      {/* Unduh tabel sebagai Excel — lewat lembar berbagi sistem */}
      <View style={{ marginTop: 12 }}>
        <PrimaryButton
          label={excelBusy ? t('table.creatingExcel') : t('table.downloadExcel')}
          icon={<Download size={18} color={theme.onAccent} />}
          onPress={downloadTableExcel}
          disabled={excelBusy}
        />
      </View>
      <Text style={[styles.pngHint, { color: LIGHT_TABLE.muted }]}>
        {t('table.excelHint')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontFamily: FONT.extraBold, letterSpacing: -0.3, marginBottom: 4 },
  subtitle: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  formLabel: { fontFamily: FONT.bold, fontSize: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  resButton: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  resButtonText: { fontSize: 12, fontFamily: FONT.bold },
  pngHint: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 16, marginTop: 10, textAlign: 'center' },
  tableHead: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  th: { color: '#fff', fontSize: 12, fontFamily: FONT.bold },
  tableRow: { borderTopWidth: 1, flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 10 },
  emptyRow: { paddingHorizontal: 10, paddingVertical: 18 },
  td: { fontFamily: FONT.regular, fontSize: 12, paddingRight: 6 },
  tdBold: { fontFamily: FONT.bold },
  statusChip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 11, fontFamily: FONT.bold },
});
