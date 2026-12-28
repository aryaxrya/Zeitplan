/**
 * Editor jadwal bersama (revisi v2.1.3, permintaan arya item 6).
 *
 * Halaman sendiri untuk SATU jadwal bersama: gabungan layar Jadwal +
 * layar Tugas, dengan aturan & tampilan yang sama seperti keduanya:
 * - kalender bulanan (ketuk tanggal -> detail hari itu),
 * - baris hari + daftar agenda hari itu + tambah agenda,
 * - daftar tugas + tambah tugas (sub-tugas, deadline, prioritas),
 * - tombol tabel (lihat & unduh jadwal, ukuran bisa diatur),
 * - tombol bagikan (ikon) -> pop-up tautan + Bagikan/Salin link.
 *
 * Agenda/tugas di sini milik jadwal bersama ini SAJA — tidak mengubah
 * agenda/tugas utama, dan tidak masuk notifikasi maupun streak.
 * Layar ini dirender dari dalam SharingScreen (bukan tab), jadi tidak
 * memakai TAB_BAR_CLEARANCE.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Pencil,
  Plus,
  Share2,
  Table2,
  Trash2,
  X,
} from 'lucide-react-native';
import { PRIORITIES, useTheme, useZeitplan } from '../lib/store';
import { categoryLabel, priorityLabel } from '../lib/i18n';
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
import { deadlineLabel } from '../lib/reminders';
import { encodeSharedSchedule } from '../lib/shareCodec';
import type { AgendaItem, AgendaReminder, Priority, Subtask, TaskItem } from '../types';
import {
  FONT,
  Card,
  CategoryChip,
  categoryTone,
  CenteredModal,
  CheckBox,
  EmptyState,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
  StrikeText,
} from '../components/ui';
import { DateField, TimeField } from '../components/pickers';
import { textOnColor } from '../lib/theme';
import SharedScheduleTable from '../components/SharedScheduleTable';
import CategoryPicker from '../components/CategoryPicker';

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const PRIORITY_WEIGHT: Record<Priority, number> = { tinggi: 0, sedang: 1, rendah: 2 };

export default function SharedScheduleEditorScreen({
  scheduleId,
  onBack,
}: {
  scheduleId: string;
  onBack: () => void;
}) {
  const {
    state,
    updateSharedSchedule,
    deleteSharedSchedule,
    addSharedAgenda,
    updateSharedAgenda,
    deleteSharedAgenda,
    addSharedTask,
    updateSharedTask,
    deleteSharedTask,
    toggleSharedTask,
    toggleSharedSubtask,
    addSharedSubtask,
    deleteSharedSubtask,
    t,
    language,
  } = useZeitplan();
  const { theme, isDark } = useTheme();

  const schedule = state.sharedSchedules?.find((s) => s.id === scheduleId) ?? null;

  // --- Nama jadwal (edit di tempat, disimpan saat selesai diketik) ---
  const [nameDraft, setNameDraft] = useState(schedule?.name ?? '');
  useEffect(() => {
    setNameDraft(schedule?.name ?? '');
  }, [scheduleId, schedule?.name]);

  /** Simpan nama draft bila valid; mengembalikan nama efektif (null bila kosong). */
  const commitName = (): string | null => {
    if (!schedule) return null;
    const clean = nameDraft.trim();
    if (!clean) {
      setNameDraft(schedule.name);
      return null;
    }
    if (clean !== schedule.name) {
      updateSharedSchedule(schedule.id, { name: clean });
    }
    return clean;
  };

  // --- Agenda: hari terpilih + kalender + form ---
  const [selectedDay, setSelectedDay] = useState<number>(todayWeekday());
  const [agendaModal, setAgendaModal] = useState<{
    dateKey: string | null;
    day: number;
    editId?: string;
  } | null>(null);
  const [dayDetail, setDayDetail] = useState<string | null>(null);
  const [deleteAgendaTarget, setDeleteAgendaTarget] = useState<AgendaItem | null>(null);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  // Revisi v2.1.7: lokasi agenda (opsional) di jadwal bersama.
  const [location, setLocation] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [category, setCategory] = useState<string>('Kerja');
  const [reminder, setReminder] = useState<AgendaReminder>('1h');
  const [applyToAll, setApplyToAll] = useState(false);

  // Kalender: satu bulan (tombol < > untuk pindah bulan).
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayKey());

  // --- Tugas: form tambah + edit inline + draft sub-tugas ---
  const [taskAddOpen, setTaskAddOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskProject, setTaskProject] = useState('');
  const [taskPriority, setTaskPriority] = useState<Priority>('sedang');
  const [taskCategory, setTaskCategory] = useState<string>('Kerja');
  const [taskDeadline, setTaskDeadline] = useState(todayKey());
  const [taskTime, setTaskTime] = useState('19:00');
  const [taskSubtasks, setTaskSubtasks] = useState<string[]>([]);
  const [taskSubtaskInput, setTaskSubtaskInput] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskDeadline, setEditTaskDeadline] = useState('');
  // Revisi v2.1.7: form ubah tugas di jadwal bersama juga bisa ubah jam
  // deadline (seperti layar Tugas) — sebelumnya hanya tanggal.
  const [editTaskTime, setEditTaskTime] = useState('19:00');
  // v3.0.0: Prioritas + Kategori juga bisa diubah saat edit tugas
  // bersama, sama seperti form tambah (termasuk kategori kustom).
  const [editTaskPriority, setEditTaskPriority] = useState<Priority>('sedang');
  const [editTaskCategory, setEditTaskCategory] = useState<string>('Kerja');
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});

  // --- Tabel & bagikan ---
  const [tableOpen, setTableOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareLink, setShareLink] = useState('');

  const agenda = schedule?.agenda ?? [];
  const tasks = schedule?.tasks ?? [];

  const dayAgenda = useMemo(
    () =>
      agendasOnWeekdayThisWeek(agenda, selectedDay).sort(
        (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start),
      ),
    [agenda, selectedDay],
  );

  const taskDates = useMemo(() => new Set(tasks.map((t) => t.deadline)), [tasks]);

  const sortedTasks = useMemo(() => {
    const today = todayKey();
    const list = [...tasks];
    list.sort((a, b) => {
      const aToday = a.deadline === today;
      const bToday = b.deadline === today;
      if (aToday !== bToday) return aToday ? -1 : 1;
      if (aToday && bToday) {
        if (a.done !== b.done) return a.done ? 1 : -1;
        const p = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (p !== 0) return p;
        return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
      }
      const ka = a.deadline + a.time;
      const kb = b.deadline + b.time;
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    return list;
  }, [tasks]);

  const agendasOnDateFor = (dateKey: string): AgendaItem[] =>
    agendasOnDate(agenda, dateKey).sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  const hasAgendaOn = (dateKey: string): boolean => agendasOnDateFor(dateKey).length > 0;
  const dayDetailAgendas = dayDetail ? agendasOnDateFor(dayDetail) : [];

  // Sel kalender bulan yang tampil (tanggal bulan sebelum/sesudah
  // mengisi minggu yang tidak lengkap — pola yang sama seperti kalender
  // di layar Jadwal).
  const calCells = useMemo(() => {
    const firstWeekday = (new Date(calYear, calMonth, 1).getDay() + 6) % 7; // Senin=0
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(calYear, calMonth, 0).getDate();
    const cells: { day: number; key: string; inMonth: boolean }[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      const day = daysInPrevMonth - firstWeekday + 1 + i;
      const d = new Date(calYear, calMonth - 1, day);
      cells.push({ day, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(day)}`, inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ day, key: `${calYear}-${pad(calMonth + 1)}-${pad(day)}`, inMonth: true });
    }
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const d = new Date(calYear, calMonth + 1, nextDay);
      cells.push({ day: nextDay, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(nextDay)}`, inMonth: false });
      nextDay += 1;
    }
    return cells;
  }, [calYear, calMonth]);

  const shiftMonth = (delta: number) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const nextOccurrenceKey = (day: number): string => {
    const monday = addDaysKey(todayKey(), -todayWeekday());
    const thisWeek = addDaysKey(monday, day);
    return thisWeek >= todayKey() ? thisWeek : addDaysKey(thisWeek, 7);
  };

  const shiftTime = (hhmm: string, minutes: number): string => {
    const total = Math.max(0, Math.min(24 * 60 - 1, timeToMinutes(hhmm) + minutes));
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  };

  const onStartChange = (v: string) => {
    setStart(v);
    if (timeToMinutes(end) <= timeToMinutes(v)) {
      setEnd(shiftTime(v, 60));
    }
  };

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

  const openEditAgenda = (a: AgendaItem, contextDate?: string | null) => {
    setTitle(a.title);
    setLocation(a.location ?? '');
    setNote(a.note ?? '');
    setReminder(a.reminder ?? '1h');
    setStart(a.start);
    setEnd(a.end);
    setCategory(a.category);
    setApplyToAll(!a.date);
    setAgendaModal({ dateKey: a.date ?? contextDate ?? null, day: a.day, editId: a.id });
  };

  const submitAgenda = () => {
    if (!schedule || !agendaModal) return;
    if (!title.trim()) {
      Alert.alert(t('schedule.titleRequiredTitle'), t('schedule.titleRequiredMessage'));
      return;
    }
    if (timeToMinutes(end) <= timeToMinutes(start)) {
      Alert.alert(t('schedule.invalidTimeTitle'), t('schedule.invalidTimeMessage'));
      return;
    }
    const date = applyToAll
      ? undefined
      : (agendaModal.dateKey ?? nextOccurrenceKey(agendaModal.day));
    const data = {
      title: title.trim(),
      category,
      day: agendaModal.day,
      start,
      end,
      date,
      location: location.trim() ? location.trim() : undefined,
      note: note.trim() ? note.trim() : undefined,
      reminder,
    };
    if (agendaModal.editId) {
      updateSharedAgenda(schedule.id, agendaModal.editId, data);
    } else {
      addSharedAgenda(schedule.id, data);
    }
    setAgendaModal(null);
    setDayDetail(null);
    setTitle('');
    setLocation('');
    setNote('');
  };

  const resetTaskForm = () => {
    setTaskTitle('');
    setTaskProject('');
    setTaskPriority('sedang');
    setTaskCategory('Kerja');
    setTaskDeadline(todayKey());
    setTaskTime('19:00');
    setTaskSubtasks([]);
    setTaskSubtaskInput('');
  };

  const submitTask = () => {
    if (!schedule) return;
    if (!taskTitle.trim()) {
      Alert.alert(t('sharedEditor.titleRequiredTitle'), t('sharedEditor.titleRequiredMessage'));
      return;
    }
    const pendingSubtask = taskSubtaskInput.trim();
    const checklist: Subtask[] = [
      ...taskSubtasks,
      ...(pendingSubtask ? [pendingSubtask] : []),
    ].map((label, i) => ({
      id: `new-${Date.now()}-${i}`,
      label,
      done: false,
    }));
    addSharedTask(schedule.id, {
      title: taskTitle.trim(),
      project: taskProject.trim() || t('tasks.generalProject'),
      category: taskCategory,
      deadline: taskDeadline,
      time: taskTime,
      priority: taskPriority,
      checklist,
    });
    resetTaskForm();
    setTaskAddOpen(false);
  };

  /** Pemilih prioritas tugas dipakai form tambah DAN edit (v3.0.0). */
  const taskPriorityPicker = (value: Priority, onChange: (p: Priority) => void) => (
    <>
      <Text style={[styles.formLabel, { color: theme.muted }]}>{t('schedule.colPriority')}</Text>
      <View style={styles.chipRow}>
        {PRIORITIES.map((p) => (
          <TouchableOpacity
            key={p}
            style={[styles.miniButton, { backgroundColor: value === p ? theme.accentSolid : theme.chipBg }]}
            onPress={() => onChange(p)}
            accessibilityRole="button"
            accessibilityState={{ selected: value === p }}>
            <Text style={[styles.miniText, { color: value === p ? theme.onAccent : theme.text }]}>
              {p === 'tinggi' ? t('sharedEditor.priorityHigh') : priorityLabel(language, p)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </>
  );

  /** Pemilih kategori tugas dipakai form tambah DAN edit (v3.0.0). */
  const taskCategoryPicker = (value: string, onChange: (c: string) => void) => (
    <>
      <Text style={[styles.formLabel, { color: theme.muted }]}>{t('schedule.category')}</Text>
      {/* Chip kategori bawaan + kustom + tombol buat kategori (v2.1.8). */}
      <View style={{ marginBottom: 16 }}>
        <CategoryPicker value={value} onChange={onChange} />
      </View>
    </>
  );

  const saveTaskEdit = (id: string) => {
    if (!schedule) return;
    const patch: Partial<TaskItem> = {};
    const cleanTitle = editTaskTitle.trim();
    if (cleanTitle) patch.title = cleanTitle;
    if (editTaskDeadline) patch.deadline = editTaskDeadline;
    if (editTaskTime) patch.time = editTaskTime;
    patch.priority = editTaskPriority;
    if (editTaskCategory) patch.category = editTaskCategory;
    updateSharedTask(schedule.id, id, patch);
    setEditingTaskId(null);
  };

  const openShare = () => {
    if (!schedule) return;
    const effectiveName = commitName();
    if (!effectiveName) {
      Alert.alert(t('sharedEditor.nameRequiredTitle'), t('sharedEditor.nameRequiredShare'));
      return;
    }
    const link = encodeSharedSchedule({ ...schedule, name: effectiveName });
    if (!link) {
      Alert.alert(
        t('sharedEditor.scheduleTooLargeTitle'),
        t('sharedEditor.scheduleTooLargeMessage'),
      );
      return;
    }
    setShareLink(link);
    setShareOpen(true);
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  if (!schedule) {
    return (
      <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
        <EmptyState
          icon={<CalendarDays size={40} color={theme.muted} />}
          title={t('sharedEditor.notFoundTitle')}
          subtitle={t('sharedEditor.notFoundSubtitle')}
        />
        <PrimaryButton label={t('common.back')} onPress={onBack} />
        <View style={{ height: 24 }} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      {/* Nama jadwal (bisa diubah di sini) + tombol bagikan */}
      <View style={styles.nameRow}>
        <TextInput
          style={[styles.nameInput, inputStyle]}
          placeholder={t('sharedEditor.namePlaceholder')}
          placeholderTextColor={theme.muted}
          value={nameDraft}
          onChangeText={setNameDraft}
          onEndEditing={() => {
            if (!commitName()) {
              Alert.alert(t('sharedEditor.nameRequiredTitle'), t('sharedEditor.nameEmpty'));
            }
          }}
          returnKeyType="done"
        />
        <TouchableOpacity
          style={[styles.shareButton, { backgroundColor: theme.accentSolid }]}
          onPress={openShare}
          accessibilityLabel={t('sharedEditor.shareSchedule')}>
          <Share2 size={20} color={theme.onAccent} />
        </TouchableOpacity>
      </View>
      <Text style={[styles.ownerLine, { color: theme.muted }]}>
        {t('sharedEditor.createdBy', { name: schedule.ownerName })}
      </Text>

      <SectionTitle
        title={t('sharedEditor.agendaTitle')}
        subtitle={t('schedule.weeklySubtitle')}
        action={
          <TouchableOpacity
            style={[styles.tableButton, { backgroundColor: theme.card, borderColor: theme.glassBorder }]}
            onPress={() => setTableOpen(true)}
            accessibilityLabel={t('sharedEditor.viewScheduleTable')}>
            <Table2 size={18} color={theme.accent} />
            <Text style={[styles.tableButtonText, { color: theme.accent }]}>{t('schedule.table')}</Text>
          </TouchableOpacity>
        }
      />
      <View style={styles.dayRow}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <TouchableOpacity
            key={d}
            style={[
              styles.dayButton,
              {
                backgroundColor: selectedDay === d ? theme.accentSolid : theme.card,
                borderColor: selectedDay === d ? theme.accentSolid : theme.glassBorder,
              },
            ]}
            onPress={() => setSelectedDay(d)}>
            <Text
              style={[
                styles.dayButtonText,
                { color: selectedDay === d ? theme.onAccent : theme.text },
              ]}>
              {dayNameShort(d, language)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={[styles.dayTitle, { color: theme.text }]}>{dayNameLong(selectedDay, language)}</Text>
      {dayAgenda.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={40} color={theme.muted} />}
          title={t('schedule.emptyEventsTitle')}
          subtitle={t('schedule.emptyEventsSubtitle')}
        />
      ) : (
        dayAgenda.map((a) => {
          const pastel = theme.pastel[categoryTone(a.category, state.customCategories)];
          return (
          <TouchableOpacity
            key={a.id}
            onPress={() => openEditAgenda(a)}
            accessibilityLabel={t('schedule.editEventLabel', { title: a.title })}
            activeOpacity={0.85}>
            <Card pastel={categoryTone(a.category, state.customCategories)} style={styles.agendaCard}>
              <View style={styles.agendaRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.agendaTitle, { color: pastel.text }]}>{a.title}</Text>
                  <Text style={[styles.agendaMeta, { color: pastel.text }]}>
                    {a.start}–{a.end}
                    {a.location ? ` · ${a.location}` : ''}
                  </Text>
                  {a.note ? (
                    <Text style={[styles.agendaNote, { color: pastel.text }]} numberOfLines={2}>
                      {a.note}
                    </Text>
                  ) : null}
                  <CategoryChip category={a.category} />
                </View>
                <TouchableOpacity
                  onPress={() => setDeleteAgendaTarget(a)}
                  accessibilityLabel={t('schedule.deleteEvent')}>
                  <Trash2 size={20} color={theme.danger} />
                </TouchableOpacity>
              </View>
            </Card>
          </TouchableOpacity>
          );
        })
      )}

      <View style={{ marginTop: 12 }}>
        <PrimaryButton
          label={t('schedule.addEvent')}
          icon={<Plus size={18} color={theme.onAccent} />}
          onPress={() => openAgendaForDay(selectedDay)}
        />
      </View>

      <SectionTitle title={t('schedule.calendarTitle')} subtitle={t('sharedEditor.calendarSubtitle')} />

      <Card style={styles.calCard}>
        <View style={styles.calNav}>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.chipBg }]}
            onPress={() => shiftMonth(-1)}
            accessibilityLabel={t('schedule.prevMonth')}>
            <ChevronLeft size={20} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.calTitle, { color: theme.text }]}>
            {`${(language === 'en' ? MONTHS_EN : MONTHS_ID)[calMonth]} ${calYear}`}
          </Text>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.chipBg }]}
            onPress={() => shiftMonth(1)}
            accessibilityLabel={t('schedule.nextMonth')}>
            <ChevronRight size={20} color={theme.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.monthGrid}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <Text key={i} style={[styles.calHead, { color: theme.muted }]}>{dayNameShort(i, language).slice(0, 1)}</Text>
          ))}
          {calCells.map((cell) => {
            const { day, key, inMonth } = cell;
            const hasTask = taskDates.has(key);
            const hasAgenda = hasAgendaOn(key);
            const isTodayCell = key === todayKey();
            const isSelected = key === selectedDate;
            return (
              <TouchableOpacity
                key={key}
                style={styles.calCell}
                onPress={() => {
                  setSelectedDate(key);
                  setDayDetail(key);
                }}
                accessibilityLabel={formatDateLong(key, language)}
                accessibilityState={{ selected: isSelected }}>
                <View
                  style={[
                    styles.calCircle,
                    isSelected ? { backgroundColor: theme.accentSolid } : undefined,
                    !isSelected && isTodayCell ? { borderColor: theme.accent, borderWidth: 1.5 } : undefined,
                  ]}>
                  <Text
                    style={[
                      styles.calDay,
                      { color: isSelected ? theme.onAccent : inMonth ? theme.text : theme.muted },
                      isSelected || isTodayCell ? styles.calDayBold : undefined,
                    ]}>
                    {day}
                  </Text>
                </View>
                <View style={styles.calDots}>
                  {hasTask ? <View style={[styles.calDot, { backgroundColor: theme.accentSolid }]} /> : null}
                  {hasAgenda ? <View style={[styles.calDot, { backgroundColor: theme.success }]} /> : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={[styles.calLegend, { color: theme.muted }]}>
          {t('sharedEditor.calendarLegend')}
        </Text>
      </Card>

      <SectionTitle title={t('tab.tasks')} subtitle={t('sharedEditor.tasksSubtitle')} />
      <View style={{ marginTop: 4 }}>
        <PrimaryButton
          label={t('sharedEditor.addTask')}
          icon={<Plus size={18} color={theme.onAccent} />}
          onPress={() => {
            resetTaskForm();
            setTaskAddOpen(true);
          }}
        />
      </View>
      {sortedTasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={40} color={theme.muted} />}
          title={t('sharedEditor.emptyTasksTitle')}
          subtitle={t('sharedEditor.emptyTasksSubtitle')}
        />
      ) : (
        sortedTasks.map((task) => {
          const doneCount = task.checklist.filter((c) => c.done).length;
          const editing = editingTaskId === task.id;
          const isToday = task.deadline === todayKey();
          return (
            <Card
              key={task.id}
              style={[
                styles.taskCard,
                { borderWidth: 1.5, elevation: 3, shadowColor: theme.shadow, shadowOffset: { height: 2, width: 0 }, shadowOpacity: 0.1, shadowRadius: 6 },
                isToday ? { borderColor: theme.accent } : undefined,
              ]}>
              <View style={styles.taskRow}>
                <CheckBox checked={task.done} onPress={() => toggleSharedTask(schedule.id, task.id)} />
                <View style={{ flex: 1 }}>
                  {editing ? (
                    <>
                      <TextInput
                        style={[styles.input, inputStyle]}
                        value={editTaskTitle}
                        onChangeText={setEditTaskTitle}
                      />
                      <TimeField label={t('sharedEditor.deadlineTime')} value={editTaskTime} onChange={setEditTaskTime} />
                      <DateField label={t('sharedEditor.deadline')} value={editTaskDeadline} onChange={setEditTaskDeadline} />
                      {taskPriorityPicker(editTaskPriority, setEditTaskPriority)}
                      {taskCategoryPicker(editTaskCategory, setEditTaskCategory)}
                      <PrimaryButton label={t('sharedEditor.saveChanges')} onPress={() => saveTaskEdit(task.id)} />
                    </>
                  ) : (
                    <>
                      <StrikeText
                        struck={task.done}
                        style={[
                          styles.taskTitle,
                          { color: task.done ? theme.muted : theme.text },
                        ]}>
                        {task.title}
                      </StrikeText>
                      <Text style={[styles.taskMeta, { color: theme.muted }]}>
                        {task.project} · {formatDateShort(task.deadline, language)} {task.time} · {deadlineLabel(task, language)}
                        {isToday ? ` · ${t('home.today')}` : ''}
                      </Text>
                      <View style={styles.badgeRow}>
                        <CategoryChip category={task.category} />
                        <PriorityBadge priority={task.priority} />
                      </View>
                    </>
                  )}
                </View>
                {!editing ? (
                  <TouchableOpacity
                    onPress={() => {
                      setEditingTaskId(task.id);
                      setEditTaskTitle(task.title);
                      setEditTaskDeadline(task.deadline);
                      setEditTaskTime(task.time || '19:00');
                      setEditTaskPriority(task.priority);
                      setEditTaskCategory(task.category);
                    }}
                    style={styles.editButton}
                    accessibilityLabel={t('sharedEditor.editTask')}>
                    <Pencil size={16} color={theme.accent} />
                    <Text style={[styles.edit, { color: theme.accent }]}>{t('common.edit')}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {task.checklist.length > 0 ? (
                <View style={[styles.checklist, { borderTopColor: theme.border }]}>
                  {task.checklist.map((c) => (
                    <View key={c.id} style={styles.subtask}>
                      <CheckBox
                        checked={c.done}
                        size={20}
                        onPress={() => toggleSharedSubtask(schedule.id, task.id, c.id)}
                      />
                      <View style={{ flex: 1 }}>
                        <StrikeText
                          struck={c.done}
                          style={[
                            styles.subtaskLabel,
                            { color: c.done ? theme.muted : theme.text },
                          ]}>
                          {c.label}
                        </StrikeText>
                      </View>
                      <TouchableOpacity
                        onPress={() => deleteSharedSubtask(schedule.id, task.id, c.id)}
                        hitSlop={8}
                        accessibilityLabel={t('sharedEditor.deleteSubtaskLabel', { label: c.label })}>
                        <X size={16} color={theme.danger} />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <Text style={[styles.subtaskCount, { color: theme.muted }]}>
                    {t('sharedEditor.subtasksDone', { done: doneCount, total: task.checklist.length })}
                  </Text>
                </View>
              ) : null}

              <View style={styles.subtaskAdd}>
                <TextInput
                  style={[styles.input, styles.subtaskInput, inputStyle]}
                  placeholder={t('sharedEditor.addSubtaskPlaceholder')}
                  placeholderTextColor={theme.muted}
                  value={subtaskDrafts[task.id] ?? ''}
                  onChangeText={(v) => setSubtaskDrafts((s) => ({ ...s, [task.id]: v }))}
                />
                <TouchableOpacity
                  style={[styles.subtaskButton, { backgroundColor: theme.accentSolid }]}
                  onPress={() => {
                    const label = (subtaskDrafts[task.id] ?? '').trim();
                    if (!label) return;
                    addSharedSubtask(schedule.id, task.id, label);
                    setSubtaskDrafts((s) => ({ ...s, [task.id]: '' }));
                  }}>
                  <Text style={[styles.subtaskButtonText, { color: theme.onAccent }]}>{t('common.add')}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() =>
                  Alert.alert(
                    t('sharedEditor.deleteTaskConfirmTitle'),
                    t('sharedEditor.deleteTaskConfirmMessage', { title: task.title }),
                    [
                      { text: t('common.cancel'), style: 'cancel' },
                      {
                        text: t('schedule.yesDelete'),
                        style: 'destructive',
                        onPress: () => deleteSharedTask(schedule.id, task.id),
                      },
                    ],
                  )
                }>
                <Trash2 size={14} color={theme.danger} />
                <Text style={[styles.deleteText, { color: theme.danger }]}>{t('sharedEditor.deleteTask')}</Text>
              </TouchableOpacity>
            </Card>
          );
        })
      )}

      {/* Hapus jadwal bersama ini */}
      <TouchableOpacity
        style={styles.deleteScheduleButton}
        onPress={() =>
          Alert.alert(
            t('sharedEditor.deleteScheduleConfirmTitle'),
            t('sharedEditor.deleteScheduleConfirmMessage', { name: schedule.name }),
            [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('schedule.yesDelete'),
                style: 'destructive',
                onPress: () => {
                  deleteSharedSchedule(schedule.id);
                  onBack();
                },
              },
            ],
          )
        }>
        <Trash2 size={16} color={theme.danger} />
        <Text style={[styles.deleteScheduleText, { color: theme.danger }]}>{t('sharedEditor.deleteSchedule')}</Text>
      </TouchableOpacity>
      <View style={{ height: 24 }} />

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
                  <Text style={[styles.agendaMeta, { color: pastel.text }]}>
                    {a.start}–{a.end} · {categoryLabel(language, a.category)}
                  </Text>
                  {a.note ? (
                    <Text style={[styles.agendaNote, { color: pastel.text }]} numberOfLines={2}>
                      {a.note}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setDayDetail(null);
                    setDeleteAgendaTarget(a);
                  }}
                  accessibilityLabel={t('schedule.deleteEvent')}>
                  <Trash2 size={18} color={theme.danger} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
            );
          })
        )}
        <View style={{ marginTop: 14 }}>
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
      <CenteredModal visible={deleteAgendaTarget !== null} onClose={() => setDeleteAgendaTarget(null)}>
        <Text style={[styles.modalTitle, { color: theme.text, textAlign: 'center' }]}>
          {t('schedule.deleteEventConfirmTitle')}
        </Text>
        <Text style={[styles.modalSub, { color: theme.muted, textAlign: 'center' }]}>
          {deleteAgendaTarget ? `"${deleteAgendaTarget.title}"` : ''}
          {deleteAgendaTarget && !deleteAgendaTarget.date
            ? `\n\n${t('schedule.deleteRecurringNote')}`
            : ''}
        </Text>
        <View style={styles.confirmRow}>
          <TouchableOpacity
            style={[styles.confirmButton, { backgroundColor: theme.chipBg }]}
            onPress={() => setDeleteAgendaTarget(null)}>
            <Text style={[styles.confirmText, { color: theme.text }]}>{t('common.no')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.confirmButton, { backgroundColor: theme.danger }]}
            onPress={() => {
              if (deleteAgendaTarget) deleteSharedAgenda(schedule.id, deleteAgendaTarget.id);
              setDeleteAgendaTarget(null);
            }}>
            <Text style={[styles.confirmText, { color: textOnColor(theme.danger) }]}>{t('schedule.yesDelete')}</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>

      {/* Pop-up tambah / ubah agenda */}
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
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder={t('schedule.locationPlaceholder')}
          placeholderTextColor={theme.muted}
          value={location}
          onChangeText={setLocation}
        />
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
        <View style={[styles.applyRow, { borderColor: theme.border }]}>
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
            trackColor={{ false: theme.border, true: theme.accentSolid }}
          />
        </View>
        <Text style={[styles.formLabel, { color: theme.muted }]}>{t('schedule.category')}</Text>
        {/* Chip kategori bawaan + kustom + tombol buat kategori (v2.1.8). */}
        <View style={{ marginBottom: 16 }}>
          <CategoryPicker value={category} onChange={setCategory} />
        </View>
        <View style={{ marginTop: 12 }}>
          <PrimaryButton
            label={agendaModal?.editId ? t('schedule.updateEvent') : t('schedule.saveEvent')}
            onPress={submitAgenda}
          />
        </View>
        {agendaModal?.editId ? (
          <TouchableOpacity
            style={styles.deleteAgendaButton}
            onPress={() => {
              const target = agenda.find((a) => a.id === agendaModal.editId);
              setAgendaModal(null);
              if (target) setDeleteAgendaTarget(target);
            }}
            accessibilityLabel={t('schedule.deleteEvent')}>
            <Trash2 size={16} color={theme.danger} />
            <Text style={[styles.deleteAgendaText, { color: theme.danger }]}>{t('schedule.deleteEvent')}</Text>
          </TouchableOpacity>
        ) : null}
      </CenteredModal>

      {/* Pop-up tambah tugas */}
      <CenteredModal visible={taskAddOpen} onClose={() => setTaskAddOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>{t('sharedEditor.addTask')}</Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder={t('sharedEditor.taskTitlePlaceholder')}
          placeholderTextColor={theme.muted}
          value={taskTitle}
          onChangeText={setTaskTitle}
        />
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder={t('sharedEditor.projectPlaceholder')}
          placeholderTextColor={theme.muted}
          value={taskProject}
          onChangeText={setTaskProject}
        />
        <Text style={[styles.formLabel, { color: theme.muted }]}>{t('sharedEditor.subtasks')}</Text>
        {taskSubtasks.map((s, i) => (
          <View key={`${i}-${s}`} style={styles.subtaskChip}>
            <Text style={[styles.subtaskChipText, { color: theme.text }]}>{s}</Text>
            <TouchableOpacity onPress={() => setTaskSubtasks(taskSubtasks.filter((_, j) => j !== i))}>
              <X size={16} color={theme.danger} />
            </TouchableOpacity>
          </View>
        ))}
        <View style={styles.subtaskAdd}>
          <TextInput
            style={[styles.input, styles.subtaskInput, inputStyle]}
            placeholder={t('sharedEditor.addSubtaskPlaceholder')}
            placeholderTextColor={theme.muted}
            value={taskSubtaskInput}
            onChangeText={setTaskSubtaskInput}
            onSubmitEditing={() => {
              const label = taskSubtaskInput.trim();
              if (!label) return;
              setTaskSubtasks([...taskSubtasks, label]);
              setTaskSubtaskInput('');
            }}
          />
          <TouchableOpacity
            style={[styles.subtaskButton, { backgroundColor: theme.accentSolid }]}
            onPress={() => {
              const label = taskSubtaskInput.trim();
              if (!label) return;
              setTaskSubtasks([...taskSubtasks, label]);
              setTaskSubtaskInput('');
            }}>
            <Text style={[styles.subtaskButtonText, { color: theme.onAccent }]}>{t('common.add')}</Text>
          </TouchableOpacity>
        </View>

        <DateField label={t('sharedEditor.deadlineDate')} value={taskDeadline} onChange={setTaskDeadline} />
        <TimeField label={t('sharedEditor.deadlineTime')} value={taskTime} onChange={setTaskTime} />

        {taskPriorityPicker(taskPriority, setTaskPriority)}
        {taskCategoryPicker(taskCategory, setTaskCategory)}
        <PrimaryButton label={t('sharedEditor.saveTask')} onPress={submitTask} />
      </CenteredModal>

      {/* Pop-up tabel jadwal bersama */}
      <CenteredModal wide forceLight visible={tableOpen} onClose={() => setTableOpen(false)}>
        <SharedScheduleTable
          agenda={agenda}
          tasks={tasks}
          title={schedule.name}
          subtitle={t('sharedEditor.tableSubtitle', { name: schedule.name })}
        />
      </CenteredModal>

      {/* Pop-up bagikan jadwal */}
      <CenteredModal visible={shareOpen} onClose={() => setShareOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>{t('sharedEditor.shareSchedule')}</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          {t('sharedEditor.shareSubtitle', { name: schedule.name })}
        </Text>
        <TextInput
          style={[styles.linkInput, inputStyle]}
          value={shareLink}
          editable={false}
          multiline
          selectTextOnFocus
        />
        <View style={{ marginTop: 4 }}>
          <PrimaryButton
            label={t('sharedEditor.shareLink')}
            icon={<Share2 size={18} color={theme.onAccent} />}
            onPress={async () => {
              try {
                await Share.share({ message: shareLink });
              } catch {
                Alert.alert(t('schedule.shareFailedTitle'), t('sharedEditor.shareLinkFailedMessage'));
              }
            }}
          />
        </View>
        <View style={{ marginTop: 10 }}>
          <TouchableOpacity
            style={[styles.copyButton, { backgroundColor: theme.chipBg }]}
            onPress={async () => {
              try {
                await Clipboard.setStringAsync(shareLink);
                Alert.alert(t('sharedEditor.linkCopiedTitle'), t('sharedEditor.linkCopiedMessage'));
              } catch {
                Alert.alert(t('sharedEditor.copyFailedTitle'), t('sharedEditor.copyFailedMessage'));
              }
            }}>
            <Text style={[styles.copyButtonText, { color: theme.text }]}>{t('sharedEditor.copyLink')}</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: 10, marginTop: 4 },
  nameInput: {
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    fontFamily: FONT.bold,
    fontSize: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  shareButton: {
    alignItems: 'center',
    borderRadius: 16,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  ownerLine: { fontFamily: FONT.regular, fontSize: 12, marginTop: 6 },
  tableButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tableButtonText: { fontSize: 13, fontFamily: FONT.bold },
  dayRow: { flexDirection: 'row', gap: 6 },
  dayButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    paddingVertical: 10,
  },
  dayButtonText: { fontFamily: FONT.bold },
  dayTitle: { fontSize: 19, fontFamily: FONT.extraBold, letterSpacing: -0.3, marginTop: 16 },
  agendaCard: { marginTop: 10, padding: 16 },
  agendaRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 10 },
  agendaTitle: { fontSize: 15, fontFamily: FONT.extraBold },
  agendaMeta: { fontFamily: FONT.regular, fontSize: 12, marginVertical: 6 },
  agendaNote: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, marginBottom: 6 },
  noteInput: { minHeight: 56, textAlignVertical: 'top' },
  calCard: {
    borderRadius: 24,
    elevation: 6,
    padding: 16,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
  },
  calNav: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  navButton: { alignItems: 'center', borderRadius: 999, height: 36, justifyContent: 'center', width: 36 },
  calTitle: { fontSize: 17, fontFamily: FONT.extraBold, textAlign: 'center' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calHead: {
    fontSize: 12,
    fontFamily: FONT.bold,
    paddingVertical: 4,
    textAlign: 'center',
    width: '14.28%',
  },
  calCell: {
    alignItems: 'center',
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    width: '14.28%',
  },
  calCircle: {
    alignItems: 'center',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  calDay: { fontFamily: FONT.regular, fontSize: 14 },
  calDayBold: { fontFamily: FONT.bold },
  calDots: { flexDirection: 'row', gap: 3, height: 8, marginTop: 2 },
  calDot: { borderRadius: 3, height: 6, width: 6 },
  calLegend: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 16, marginTop: 12 },
  modalTitle: { fontSize: 18, fontFamily: FONT.extraBold, letterSpacing: -0.3, marginBottom: 12 },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  dayAgendaRow: {
    alignItems: 'center',
    borderRadius: 18,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  confirmRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  confirmButton: {
    alignItems: 'center',
    borderRadius: 16,
    flex: 1,
    paddingVertical: 13,
  },
  confirmText: { fontFamily: FONT.bold, fontSize: 15 },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  timeRow: { flexDirection: 'row', gap: 10 },
  applyRow: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  applyLabel: { fontFamily: FONT.bold, fontSize: 13 },
  applySub: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  formLabel: { fontFamily: FONT.bold, fontSize: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  catButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catButtonText: { fontSize: 12, fontFamily: FONT.bold },
  miniButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  miniText: { fontSize: 12, fontFamily: FONT.bold },
  deleteAgendaButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 8,
  },
  deleteAgendaText: { fontSize: 13, fontFamily: FONT.bold },
  taskCard: { marginTop: 12, padding: 16 },
  taskRow: { alignItems: 'flex-start', flexDirection: 'row' },
  taskTitle: { fontSize: 15, fontFamily: FONT.extraBold },
  taskMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  editButton: { alignItems: 'center', flexDirection: 'row', gap: 3, paddingHorizontal: 4 },
  edit: { fontSize: 13, fontFamily: FONT.bold },
  checklist: { borderTopWidth: 1, marginTop: 12, paddingTop: 8 },
  subtask: { alignItems: 'center', flexDirection: 'row', paddingVertical: 4 },
  subtaskLabel: { fontFamily: FONT.regular, fontSize: 13, marginLeft: 2 },
  subtaskCount: { fontFamily: FONT.regular, fontSize: 11, marginTop: 4 },
  subtaskAdd: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 10 },
  subtaskInput: { flex: 1, marginBottom: 0 },
  subtaskButton: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  subtaskButtonText: { fontFamily: FONT.bold },
  subtaskChip: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 5,
  },
  subtaskChipText: { fontFamily: FONT.regular, fontSize: 13 },
  deleteButton: { alignItems: 'center', flexDirection: 'row', gap: 4, marginTop: 12 },
  deleteText: { fontSize: 12, fontFamily: FONT.bold },
  deleteScheduleButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 24,
    paddingVertical: 8,
  },
  deleteScheduleText: { fontSize: 13, fontFamily: FONT.bold },
  linkInput: {
    borderRadius: 16,
    borderWidth: 1,
    fontFamily: FONT.regular,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
    minHeight: 72,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
  },
  copyButton: {
    alignItems: 'center',
    borderRadius: 18,
    paddingVertical: 13,
  },
  copyButtonText: { fontSize: 15, fontFamily: FONT.bold },
});
