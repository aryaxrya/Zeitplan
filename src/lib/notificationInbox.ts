/**
 * Kotak masuk Pusat Notifikasi (v2.1.9): riwayat notifikasi yang
 * SUDAH terjadi (waktu notifikasi <= sekarang), terbaru paling atas.
 *
 * Pendekatan turunan-deterministik: daftar dibangun ulang dari data
 * saat ini (agenda, tugas, daftar hari penting) dengan ID stabil per
 * jenis+item+waktu. Keuntungannya: riwayat tetap benar walau
 * aplikasi tertutup saat notifikasi sistem berbunyi — tidak perlu
 * log yang hanya terisi bila aplikasi sempat berjalan. Konsekuensi
 * yang diterima: agenda/tugas yang baru dibuat bisa memunculkan
 * pengingat yang waktunya sudah lewat (tidak ada tanggal buat agenda;
 * untuk tugas disaring memakai createdAt/completedAt sebatas tanggal),
 * dan mengedit/menghapus agenda/tugas mengubah/menghilangkan
 * riwayat turunannya.
 *
 * Yang TIDAK ditampilkan: notifikasi yang akan datang — termasuk
 * ucapan hari penting sebelum hari H pukul 07.00 (permintaan arya:
 * ucapan baru muncul pada harinya).
 *
 * Penghapusan disimpan terpisah (ID terhapus + timestamp
 * hapus-semua) di AsyncStorage oleh layar; fungsi parse/prune murni
 * di sini agar bisa diuji Node. Penjadwalan notifikasi sistem tetap
 * di notifications.ts dan tidak berubah.
 */
import type { AgendaItem, TaskItem } from '../types';
import { agendaReminderMinutes } from '../types';
import { addDaysKey, parseKey, toKey } from './dates';
import { holidayText, holidaysInRange } from './holidays';
import type { HolidayIconKind } from './holidays';
import { translate } from './i18n';
import type { Language } from './i18n';

/** Batas riwayat yang ditampilkan (hari terakhir). */
export const INBOX_HISTORY_DAYS = 30;

/** Kunci timestamp terakhir Pusat Notifikasi dibuka (untuk badge). */
export const NOTIF_CENTER_OPENED_KEY = '@zeitplan/notif-center-opened-at';
/** Kunci JSON penghapusan kotak masuk { ids, clearedBefore }. */
export const NOTIF_INBOX_DISMISSED_KEY = '@zeitplan/notif-inbox-dismissed';

export type InboxKind = 'holiday' | 'agenda' | 'task';

export interface InboxItem {
  /** ID stabil: "<jenis>:<id item>:<penanda>:<timestamp notifikasi>". */
  id: string;
  kind: InboxKind;
  /** Waktu notifikasi (epoch ms), selalu <= sekarang. */
  time: number;
  title: string;
  body: string;
  /** Ikon khusus ucapan hari penting; agenda/tugas memakai ikon jenis. */
  holidayIcon?: HolidayIconKind;
}

export interface InboxDismissal {
  dismissedIds: string[];
  /** Semua item dengan time <= nilai ini dianggap sudah dihapus. */
  clearedBefore: number;
}

export const EMPTY_DISMISSAL: InboxDismissal = { dismissedIds: [], clearedBefore: 0 };

/** Frasa waktu isi notifikasi agenda (sama seperti notifications.ts). */
function reminderPhrase(minutes: number, language: Language): string {
  switch (minutes) {
    case 0:
      return translate(language, 'notif.startsNow');
    case 5:
      return translate(language, 'notif.startsIn5Minutes');
    case 10:
      return translate(language, 'notif.startsIn10Minutes');
    case 30:
      return translate(language, 'notif.startsIn30Minutes');
    case 60:
      return translate(language, 'notif.startsIn1Hour');
    case 24 * 60:
      return translate(language, 'notif.startsIn1Day');
    case 7 * 24 * 60:
      return translate(language, 'notif.startsIn1Week');
    default:
      return translate(language, 'notif.startsInMinutes', { minutes });
  }
}

/** "YYYY-MM-DD" + "HH:MM" -> Date lokal; null bila tidak valid. */
function occurrenceDate(dateKey: string, hhmm: string): Date | null {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
  const date = new Date(y, m - 1, d, hh, mm, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Bangun riwayat notifikasi 30 hari terakhir dari data saat ini,
 * terurut terbaru paling atas. Item yang waktunya belum tiba tidak
 * pernah masuk daftar.
 */
export function buildNotificationInbox(
  agenda: AgendaItem[],
  tasks: TaskItem[],
  language: Language,
  now: Date = new Date(),
): InboxItem[] {
  const nowMs = now.getTime();
  const windowStart = nowMs - INBOX_HISTORY_DAYS * 24 * 60 * 60 * 1000;
  const inWindow = (time: number) => time > windowStart && time <= nowMs;
  const items: InboxItem[] = [];

  // Ucapan hari penting: hanya pada/setelah hari H pukul 07.00.
  const today = toKey(now);
  for (const occ of holidaysInRange(addDaysKey(today, -INBOX_HISTORY_DAYS), today)) {
    const when = parseKey(occ.dateKey);
    when.setHours(7, 0, 0, 0);
    const time = when.getTime();
    if (!inWindow(time)) continue;
    const text = holidayText(occ, language);
    items.push({
      id: `holiday:${occ.def.id}:${occ.dateKey}:${time}`,
      kind: 'holiday',
      time,
      title: text.greeting,
      body: text.message,
      holidayIcon: occ.def.icon,
    });
  }

  // Pengingat agenda sesuai pilihan pengingat tiap agenda. Agenda
  // berulang mingguan: semua kemunculan yang waktu pengingatnya
  // masuk jendela (kemunculan bisa sampai 1 minggu setelah
  // pengingatnya untuk pilihan '1w').
  for (const a of agenda) {
    const offsetMinutes = agendaReminderMinutes(a.reminder);
    if (offsetMinutes === null) continue;
    const starts: Date[] = [];
    if (a.date) {
      const start = occurrenceDate(a.date, a.start);
      if (start) starts.push(start);
    } else {
      const firstKey = addDaysKey(today, -(INBOX_HISTORY_DAYS + 1));
      for (let i = 0; i <= INBOX_HISTORY_DAYS + 8; i++) {
        const dateKey = addDaysKey(firstKey, i);
        if ((parseKey(dateKey).getDay() + 6) % 7 !== a.day) continue;
        const start = occurrenceDate(dateKey, a.start);
        if (start) starts.push(start);
      }
    }
    const noteSuffix = a.note?.trim()
      ? translate(language, 'notif.agendaNote', { note: a.note.trim() })
      : '';
    for (const start of starts) {
      const time = start.getTime() - offsetMinutes * 60 * 1000;
      if (!inWindow(time)) continue;
      items.push({
        id: `agenda:${a.id}:${start.getTime()}:${time}`,
        kind: 'agenda',
        time,
        title: translate(language, 'notif.agendaTitle'),
        body:
          translate(language, 'notif.agendaBody', {
            title: a.title,
            phrase: reminderPhrase(offsetMinutes, language),
            time: a.start,
          }) + noteSuffix,
      });
    }
  }

  // Pengingat tugas: H-1 pukul 19.00 dan 1 jam sebelum deadline.
  // Tugas yang sudah selesai tetap ditampilkan bila pengingatnya
  // terjadi sebelum/sehari dengan penyelesaiannya (notifikasinya
  // memang sempat dijadwalkan); yang selesai sebelum hari
  // pengingat tidak ditampilkan. Pengingat sebelum hari tugas
  // dibuat juga tidak ditampilkan.
  for (const task of tasks) {
    const deadline = occurrenceDate(task.deadline, task.time);
    if (!deadline) continue;
    const hMinus1 = new Date(deadline);
    hMinus1.setDate(hMinus1.getDate() - 1);
    hMinus1.setHours(19, 0, 0, 0);
    const reminders: { mark: string; when: Date; body: string }[] = [
      {
        mark: 'h-1',
        when: hMinus1,
        body: translate(language, 'notif.taskTomorrow', {
          title: task.title,
          time: task.time,
        }),
      },
      {
        mark: '1h',
        when: new Date(deadline.getTime() - 60 * 60 * 1000),
        body: translate(language, 'notif.taskOneHour', {
          title: task.title,
          time: task.time,
        }),
      },
    ];
    for (const r of reminders) {
      const time = r.when.getTime();
      if (!inWindow(time)) continue;
      const reminderDay = toKey(r.when);
      if (task.createdAt && reminderDay < task.createdAt) continue;
      if (task.done && task.completedAt && task.completedAt < reminderDay) continue;
      items.push({
        id: `task:${task.id}:${r.mark}:${time}`,
        kind: 'task',
        time,
        title: translate(language, 'notif.taskTitle'),
        body: r.body,
      });
    }
  }

  items.sort((a, b) => b.time - a.time || (a.id < b.id ? -1 : 1));
  return items;
}

/** Saring item yang sudah dihapus satu-satu / lewat hapus-semua. */
export function applyInboxDismissal(
  items: InboxItem[],
  dismissal: InboxDismissal,
): InboxItem[] {
  const dismissed = new Set(dismissal.dismissedIds);
  return items.filter(
    (item) => item.time > dismissal.clearedBefore && !dismissed.has(item.id),
  );
}

/**
 * Jumlah badge lonceng: item riwayat (setelah saringan hapus) yang
 * waktunya setelah terakhir Pusat Notifikasi dibuka. Belum pernah
 * dibuka = semua item dalam jendela 30 hari.
 */
export function unreadInboxCount(
  items: InboxItem[],
  lastOpenedAt: number | null,
): number {
  const since = lastOpenedAt ?? 0;
  return items.filter((item) => item.time > since).length;
}

/** Parse JSON penghapusan dari AsyncStorage; rusak -> kosong. */
export function parseInboxDismissal(raw: string | null): InboxDismissal {
  if (!raw) return { ...EMPTY_DISMISSAL };
  try {
    const parsed = JSON.parse(raw) as Partial<InboxDismissal>;
    return {
      dismissedIds: Array.isArray(parsed.dismissedIds)
        ? parsed.dismissedIds.filter((id): id is string => typeof id === 'string')
        : [],
      clearedBefore:
        typeof parsed.clearedBefore === 'number' && Number.isFinite(parsed.clearedBefore)
          ? parsed.clearedBefore
          : 0,
    };
  } catch {
    return { ...EMPTY_DISMISSAL };
  }
}

/**
 * Bersihkan penghapusan yang sudah di luar jendela riwayat supaya
 * penyimpanan tidak membengkak: ID membawa timestamp notifikasi di
 * segmen terakhir; yang lebih tua dari jendela (+1 hari longgar)
 * tidak akan pernah cocok lagi dengan item mana pun.
 */
export function pruneInboxDismissal(
  dismissal: InboxDismissal,
  now: Date = new Date(),
): InboxDismissal {
  const cutoff = now.getTime() - (INBOX_HISTORY_DAYS + 1) * 24 * 60 * 60 * 1000;
  return {
    dismissedIds: dismissal.dismissedIds.filter((id) => {
      const time = Number(id.slice(id.lastIndexOf(':') + 1));
      return Number.isFinite(time) && time > cutoff;
    }),
    clearedBefore: dismissal.clearedBefore > cutoff ? dismissal.clearedBefore : 0,
  };
}
