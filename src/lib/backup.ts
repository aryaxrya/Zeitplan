/**
 * Cadangan manual (backup file) — revisi v2.1.3, pilihan arya 2026-12-09.
 *
 * Zeitplan TIDAK punya server, jadi TIDAK ADA sinkronisasi otomatis
 * antar-perangkat. Cara pindah perangkat yang dipilih arya: file
 * cadangan manual. Alurnya:
 * 1) Di HP LAMA: Penyimpanan & Data -> "Buat file cadangan" -> file
 *    JSON berisi SELURUH data akun ini dibagikan lewat lembar berbagi
 *    (simpan ke Google Drive / kirim ke diri sendiri lewat WhatsApp /
 *    email / simpan ke Files).
 * 2) Di HP BARU: instal Zeitplan, login dengan AKUN YANG SAMA, lalu
 *    Penyimpanan & Data -> "Pulihkan dari file cadangan" -> pilih file
 *    cadangan tadi. Data akun itu muncul di HP baru.
 *
 * Isi file cadangan: { app, formatVersion, exportedAt, account, state }.
 * `state` adalah SELURUH ZeitplanState akun yang sedang aktif (jadwal,
 * tugas, catatan, streak, pengaturan) — termasuk jadwal bersama dan
 * jadwal yang dibagikan bila ada. Foto TIDAK ikut: foto profil dan foto
 * di dalam catatan adalah file di HP lama, jadi tidak bisa dipindah
 * lewat JSON ini. Saat pemulihan, URI foto di catatan DIBUANG (teksnya
 * tetap) supaya tidak ada gambar rusak di HP baru.
 *
 * File cadangan adalah snapshot: perubahan SETELAH file dibuat tidak
 * ikut. Buat file cadangan baru setiap kali mau pindah perangkat.
 * Siapa pun yang memegang file ini bisa membaca data di dalamnya,
 * jadi simpan di tempat yang aman dan jangan dibagikan ke orang lain.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { sanitizeCustomCategories } from '../types';
import type {
  AccountInfo,
  AgendaItem,
  AgendaReminder,
  ImportedSchedule,
  NoteBlock,
  NoteItem,
  Priority,
  SharedSchedule,
  Subtask,
  TaskItem,
  ZeitplanState,
} from '../types';
import { translate } from './i18n';
import type { Language } from './i18n';
import { errorMessage } from './saveImage';

export const BACKUP_FORMAT_VERSION = 1;

export interface BackupFile {
  app: 'Zeitplan';
  formatVersion: number;
  exportedAt: string;
  account: { mode: string; name: string; email: string | null };
  state: ZeitplanState;
}

/** Nama file cadangan: zeitplan-cadangan-2026-12-09_1712.json */
function backupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `zeitplan-cadangan-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}_${p(now.getHours())}${p(now.getMinutes())}.json`;
}

/**
 * Tulis file cadangan dari state akun yang sedang aktif, lalu kembalikan
 * URI file-nya (di cache — pengguna menyimpan/mengirimnya lewat lembar
 * berbagi). Mengembalikan null + pesan bila gagal.
 */
export async function buildBackupFile(
  state: ZeitplanState,
  account: AccountInfo | null,
  language: Language = 'id',
): Promise<{ ok: true; uri: string; fileName: string } | { ok: false; error: string }> {
  try {
    const fileName = backupFileName(new Date());
    const payload: BackupFile = {
      app: 'Zeitplan',
      formatVersion: BACKUP_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      account: {
        mode: account?.mode ?? 'guest',
        name: account?.name ?? state.userName,
        email: account?.email ?? null,
      },
      state: sanitizeStateForBackup(state),
    };
    const file = new File(Paths.cache, fileName);
    // expo-file-system v18 (SDK 58): API baru memakai File.write().
    // writeAsStringAsync dari "expo-file-system" adalah stub deprecated
    // yang MELEMPAR error saat runtime — jangan dipakai.
    await file.write(JSON.stringify(payload));
    return { ok: true, uri: file.uri, fileName };
  } catch (err) {
    return { ok: false, error: errorMessage(err, language) };
  }
}

/** Bagikan file cadangan lewat lembar berbagi sistem. */
export async function shareBackupFile(
  uri: string,
  language: Language = 'id',
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, error: translate(language, 'backup.sharingUnavailable') };
    }
    await Sharing.shareAsync(uri, {
      dialogTitle: translate(language, 'backup.shareDialog'),
      mimeType: 'application/json',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, language) };
  }
}

type BackupParseResult =
  | {
      ok: true;
      state: ZeitplanState;
      accountName: string;
      exportedAt: string | null;
      photosStripped: boolean;
    }
  | { ok: false; error: string };

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isValidTime(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return !!match && Number(match[1]) <= 23 && Number(match[2]) <= 59;
}

function cleanCategory(value: unknown): string {
  return typeof value === 'string' && value.trim() !== ''
    ? value.trim().slice(0, 30)
    : 'Pribadi';
}

const REMINDERS: AgendaReminder[] = ['off', 'at-start', '5m', '10m', '30m', '1h', '1d', '1w'];
const PRIORITIES: Priority[] = ['tinggi', 'sedang', 'rendah'];

function sanitizeAgendaList(raw: unknown, limit = 500): AgendaItem[] {
  if (!Array.isArray(raw)) return [];
  const out: AgendaItem[] = [];
  for (const item of raw) {
    if (out.length >= limit) break;
    if (!isRecord(item)) continue;
    if (
      typeof item.id !== 'string' ||
      item.id === '' ||
      typeof item.title !== 'string' ||
      item.title.trim() === '' ||
      typeof item.day !== 'number' ||
      !Number.isInteger(item.day) ||
      item.day < 0 ||
      item.day > 6 ||
      !isValidTime(item.start) ||
      !isValidTime(item.end)
    ) {
      continue;
    }
    const agenda: AgendaItem = {
      id: item.id,
      title: item.title,
      category: cleanCategory(item.category),
      day: item.day,
      start: item.start,
      end: item.end,
    };
    if (typeof item.location === 'string') agenda.location = item.location;
    if (typeof item.note === 'string') agenda.note = item.note;
    if (REMINDERS.includes(item.reminder as AgendaReminder)) {
      agenda.reminder = item.reminder as AgendaReminder;
    }
    if (isValidDateKey(item.date)) agenda.date = item.date;
    // photoUri lama sengaja tidak disalin: foto tidak ikut backup.
    out.push(agenda);
  }
  return out;
}

function sanitizeChecklist(raw: unknown): Subtask[] {
  if (!Array.isArray(raw)) return [];
  const out: Subtask[] = [];
  raw.forEach((item, index) => {
    if (out.length >= 200 || !isRecord(item) || typeof item.label !== 'string') return;
    out.push({
      id: typeof item.id === 'string' && item.id !== '' ? item.id : `sub-${index}`,
      label: item.label,
      done: item.done === true,
    });
  });
  return out;
}

function sanitizeTaskList(raw: unknown, limit = 500): TaskItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TaskItem[] = [];
  for (const item of raw) {
    if (out.length >= limit) break;
    if (!isRecord(item)) continue;
    if (
      typeof item.id !== 'string' ||
      item.id === '' ||
      typeof item.title !== 'string' ||
      item.title.trim() === '' ||
      !isValidDateKey(item.deadline) ||
      !isValidTime(item.time)
    ) {
      continue;
    }
    const task: TaskItem = {
      id: item.id,
      title: item.title,
      project: typeof item.project === 'string' ? item.project : 'Umum',
      category: cleanCategory(item.category),
      deadline: item.deadline,
      time: item.time,
      priority: PRIORITIES.includes(item.priority as Priority)
        ? (item.priority as Priority)
        : 'sedang',
      done: item.done === true,
      checklist: sanitizeChecklist(item.checklist),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : item.deadline,
    };
    if (isValidDateKey(item.completedAt)) task.completedAt = item.completedAt;
    out.push(task);
  }
  return out;
}

function localTodayKey(): string {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function sanitizeNotes(raw: unknown): { notes: NoteItem[]; photosStripped: boolean } {
  if (!Array.isArray(raw)) return { notes: [], photosStripped: false };
  const notes: NoteItem[] = [];
  let photosStripped = false;
  for (const item of raw) {
    if (notes.length >= 500) break;
    if (!isRecord(item) || typeof item.id !== 'string' || item.id === '' || typeof item.title !== 'string') {
      continue;
    }
    if (Array.isArray(item.photos) && item.photos.length > 0) photosStripped = true;
    const blocks: NoteBlock[] = [];
    if (Array.isArray(item.blocks)) {
      item.blocks.forEach((block, index) => {
        if (!isRecord(block)) return;
        if (block.type === 'image') {
          photosStripped = true;
          return;
        }
        if (block.type === 'text' && typeof block.text === 'string' && blocks.length < 500) {
          blocks.push({
            id: typeof block.id === 'string' && block.id !== '' ? block.id : `block-${index}`,
            type: 'text',
            text: block.text,
          });
        }
      });
    }
    const updatedAt =
      typeof item.updatedAt === 'string' && isValidDateKey(item.updatedAt.slice(0, 10))
        ? item.updatedAt.slice(0, 10)
        : localTodayKey();
    const note: NoteItem = {
      id: item.id,
      title: item.title,
      body: typeof item.body === 'string' ? item.body : '',
      topic: typeof item.topic === 'string' ? item.topic : 'Umum',
      updatedAt,
      photos: undefined,
      blocks,
    };
    if (typeof item.locked === 'boolean') note.locked = item.locked;
    if (typeof item.pinned === 'boolean') note.pinned = item.pinned;
    if (isValidDateKey(item.deletedAt) || item.deletedAt === null) {
      note.deletedAt = item.deletedAt;
    }
    notes.push(note);
  }
  return { notes, photosStripped };
}

function sanitizeSharedSchedules(raw: unknown): SharedSchedule[] {
  if (!Array.isArray(raw)) return [];
  const out: SharedSchedule[] = [];
  for (const item of raw) {
    if (out.length >= 100) break;
    if (!isRecord(item) || typeof item.id !== 'string' || item.id === '' || typeof item.name !== 'string') {
      continue;
    }
    out.push({
      id: item.id,
      name: item.name,
      ownerName: typeof item.ownerName === 'string' ? item.ownerName : '',
      agenda: sanitizeAgendaList(item.agenda),
      tasks: sanitizeTaskList(item.tasks),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : localTodayKey(),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : localTodayKey(),
    });
  }
  return out;
}

function sanitizeImportedSchedules(raw: unknown): ImportedSchedule[] {
  if (!Array.isArray(raw)) return [];
  const out: ImportedSchedule[] = [];
  for (const item of raw) {
    if (out.length >= 100) break;
    if (!isRecord(item) || typeof item.id !== 'string' || item.id === '' || typeof item.name !== 'string') {
      continue;
    }
    out.push({
      id: item.id,
      name: item.name,
      sharedBy: typeof item.sharedBy === 'string' ? item.sharedBy : '',
      agenda: sanitizeAgendaList(item.agenda),
      tasks: sanitizeTaskList(item.tasks),
      importedAt: typeof item.importedAt === 'string' ? item.importedAt : localTodayKey(),
      sourceLink: typeof item.sourceLink === 'string' ? item.sourceLink : '',
    });
  }
  return out;
}

function hasPhotoReference(raw: unknown): boolean {
  if (!Array.isArray(raw)) return false;
  return raw.some(
    (item) =>
      isRecord(item) &&
      ((typeof item.photoUri === 'string' && item.photoUri !== '') ||
        (Array.isArray(item.agenda) && hasPhotoReference(item.agenda))),
  );
}

/**
 * Salinan state yang aman untuk file cadangan / hasil pemulihan:
 * field dikenal saja, item cacat dibuang, dan semua URI foto lokal
 * (catatan maupun agenda lama) tidak ikut. File lama tanpa field
 * baru tetap diterima dengan default kosong.
 */
export function sanitizeStateForBackup(raw: unknown): ZeitplanState {
  const s = isRecord(raw) ? raw : {};
  const { notes } = sanitizeNotes(s.notes);
  const completedDates = Array.isArray(s.completedDates)
    ? [...new Set(s.completedDates.filter(isValidDateKey))].sort().slice(-5000)
    : [];
  return {
    userName:
      typeof s.userName === 'string' && s.userName.trim() !== '' ? s.userName : 'Pengguna',
    agenda: sanitizeAgendaList(s.agenda),
    tasks: sanitizeTaskList(s.tasks),
    notes,
    sharedSchedules: sanitizeSharedSchedules(s.sharedSchedules),
    importedSchedules: sanitizeImportedSchedules(s.importedSchedules),
    lockPatternHash: typeof s.lockPatternHash === 'string' ? s.lockPatternHash : null,
    lockSecurityQuestionId:
      typeof s.lockSecurityQuestionId === 'string' ? s.lockSecurityQuestionId : null,
    lockSecurityAnswerHash:
      typeof s.lockSecurityAnswerHash === 'string' ? s.lockSecurityAnswerHash : null,
    completedDates,
    seededAt: isValidDateKey(s.seededAt) ? s.seededAt : null,
    showStreakOnHome: typeof s.showStreakOnHome === 'boolean' ? s.showStreakOnHome : undefined,
    customCategories: sanitizeCustomCategories(s.customCategories),
  };
}

/**
 * Baca + validasi isi file cadangan (teks JSON). Mengembalikan state yang
 * sudah dibersihkan (item cacat dibuang, URI foto di catatan dibuang
 * karena file fotonya tidak ikut pindah perangkat) atau pesan error
 * yang bisa ditampilkan ke pengguna. Dipakai tombol "Pulihkan dari
 * file cadangan" (tahap berikutnya — butuh pemilih file + fungsi
 * pengganti state di store).
 */
export function parseBackupFile(
  jsonText: string,
  language: Language = 'id',
): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: translate(language, 'backup.invalidJson') };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: translate(language, 'backup.invalidFile') };
  }
  const p = parsed as Partial<BackupFile>;
  if (p.app !== 'Zeitplan' || p.formatVersion !== BACKUP_FORMAT_VERSION) {
    return { ok: false, error: translate(language, 'backup.wrongVersion') };
  }
  const s = p.state as Partial<ZeitplanState> | undefined;
  if (!s || !Array.isArray(s.agenda) || !Array.isArray(s.tasks) || !Array.isArray(s.notes)) {
    return { ok: false, error: translate(language, 'backup.incomplete') };
  }
  const { photosStripped: notePhotosStripped } = sanitizeNotes(s.notes);
  const photosStripped =
    notePhotosStripped ||
    hasPhotoReference(s.agenda) ||
    hasPhotoReference(s.sharedSchedules) ||
    hasPhotoReference(s.importedSchedules);
  const state = sanitizeStateForBackup(s);
  return {
    ok: true,
    state,
    accountName: typeof p.account?.name === 'string' ? p.account.name : '',
    exportedAt:
      typeof p.exportedAt === 'string' && Number.isFinite(Date.parse(p.exportedAt))
        ? p.exportedAt
        : null,
    photosStripped,
  };
}
