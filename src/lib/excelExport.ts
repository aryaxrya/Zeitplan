/**
 * Ekspor tabel jadwal ke file Excel (.xlsx) — revisi v2.1.7.
 *
 * Memakai SheetJS (`xlsx` 0.18.5, Apache-2.0) untuk membangun workbook
 * dari baris tabel. SheetJS menulis workbook sebagai string base64
 * (tidak memakai `fs` Node — aman di React Native), lalu file ditulis
 * lewat `File.write()` (API baru expo-file-system SDK 58, dengan
 * encoding base64) dan dibagikan lewat lembar berbagi sistem
 * (expo-sharing). Pengguna bisa menyimpan ke Files / Drive / WhatsApp
 * dari lembar berbagi itu.
 *
 * Dipakai oleh SEMUA tabel jadwal: tabel mingguan (ScheduleScreen),
 * tabel jadwal bersama (SharedScheduleTable), dan halaman web /bagikan
 * memakai SheetJS lewat CDN (bukan file ini).
 */
import * as XLSX from 'xlsx';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { translate } from './i18n';
import type { Language } from './i18n';
import { errorMessage } from './saveImage';

/** Satu baris tabel jadwal — kolomnya sama dengan yang tampil di tabel. */
export interface ExcelScheduleRow {
  /** Label tanggal, mis. "9 Des" atau "Sen (mingguan)". */
  date: string;
  /** Jam, mis. "07:30–10:00" atau "10:00". */
  time: string;
  /** Judul agenda / tugas. */
  title: string;
  /** Lokasi agenda; kosong untuk tugas. */
  location: string;
  /** Pesan agenda; kosong untuk tugas. */
  message: string;
  /** Prioritas tugas ("Tinggi"/"Sedang"/"Rendah"); "-" untuk agenda. */
  priority: string;
  /** Status: "Terjadwal" / "Selesai" / "Belum" / "Terlewat". */
  status: string;
}

/** Header kolom Excel — urutannya sama dengan kolom di tabel. */
function excelHeaders(language: Language): string[] {
  return [
    translate(language, 'table.col.date'),
    translate(language, 'table.col.time'),
    translate(language, 'table.col.eventTask'),
    translate(language, 'table.col.location'),
    translate(language, 'table.col.message'),
    translate(language, 'table.col.priority'),
    translate(language, 'table.col.status'),
  ];
}

/** Lebar kolom (karakter) supaya isi tidak terpotong saat dibuka. */
const COL_WIDTHS = [
  { wch: 16 }, // Tanggal
  { wch: 14 }, // Waktu
  { wch: 34 }, // Agenda / Tugas
  { wch: 20 }, // Lokasi
  { wch: 36 }, // Pesan
  { wch: 12 }, // Prioritas
  { wch: 12 }, // Status
];

/** Bersihkan judul supaya aman dipakai sebagai nama file. */
export function sanitizeExcelFileName(
  name: string,
  language: Language = 'id',
): string {
  const clean = name
    .replace(/[\u0000-\u001f\u007f\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .trim();
  return clean.length > 0 ? clean : translate(language, 'excel.sheetName');
}

/**
 * Bangun workbook .xlsx dari baris tabel dan bagikan lewat lembar
 * berbagi sistem. Mengembalikan `{ ok: true }` bila lembar berbagi
 * berhasil dibuka; kegagalan (mis. berbagi tidak tersedia di perangkat)
 * dikembalikan sebagai `{ ok: false, error }` — tidak melempar.
 */
export async function exportScheduleToExcel(
  rows: ExcelScheduleRow[],
  fileBaseName: string,
  language: Language = 'id',
): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers = excelHeaders(language);
    const sheetRows = rows.map((r) => ({
      [headers[0]]: r.date,
      [headers[1]]: r.time,
      [headers[2]]: r.title,
      [headers[3]]: r.location,
      [headers[4]]: r.message,
      [headers[5]]: r.priority,
      [headers[6]]: r.status,
    }));
    const ws = XLSX.utils.json_to_sheet(sheetRows, { header: headers });
    ws['!cols'] = COL_WIDTHS;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, translate(language, 'excel.sheetName'));
    const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });

    const fileName = `${sanitizeExcelFileName(fileBaseName, language)}.xlsx`;
    const file = new File(Paths.cache, fileName);
    // File.write() menerima base64 lewat options.encoding (SDK 58).
    await file.write(base64, { encoding: 'base64' });

    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, error: translate(language, 'excel.sharingUnavailable') };
    }
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: translate(language, 'excel.shareDialog', { fileName }),
      UTI: 'org.openxmlformats.spreadsheetml.sheet',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, language) };
  }
}
