import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { ListChecks, Pencil, Plus, Search, Trash2, X } from 'lucide-react-native';
import { PRIORITIES, useLanguage, useTheme, useZeitplan } from '../lib/store';
import { priorityLabel } from '../lib/i18n';
import { deadlineLabel } from '../lib/reminders';
import { formatDateShort, todayKey } from '../lib/dates';
import { categoryColor } from '../types';
import type { Priority, Subtask, TaskItem } from '../types';
import {
  FONT,
  Card,
  CategoryChip,
  CheckBox,
  EmptyState,
  CenteredModal,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
  StrikeText,
  TAB_BAR_CLEARANCE,
} from '../components/ui';
import CategoryPicker from '../components/CategoryPicker';
import { DateField, TimeField } from '../components/pickers';

type Filter = 'semua' | 'belum' | 'selesai';

const PRIORITY_WEIGHT: Record<Priority, number> = { tinggi: 0, sedang: 1, rendah: 2 };

/** Nada pastel chip prioritas terpilih — selaras PriorityBadge di ui.tsx. */
const PRIORITY_PASTEL: Record<Priority, 'pink' | 'yellow' | 'green'> = {
  tinggi: 'pink',
  sedang: 'yellow',
  rendah: 'green',
};

export default function TasksScreen({
  filterRequest,
  onFilterRequestConsumed,
  onScroll,
}: {
  /** Sinyal scroll ke Shell untuk navbar interaktif (menyusut saat scroll). */
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /**
   * Permintaan filter dari luar (mis. kartu "tugas selesai" di Profil
   * membuka layar ini dengan filter 'selesai'). `nonce` berubah tiap
   * permintaan supaya permintaan yang sama berulang tetap diterapkan.
   * Filter yang diubah manual oleh user di layar ini TIDAK ditimpa
   * selama tidak ada permintaan baru.
   *
   * PENTING (bug 2026-12-08): permintaan HARUS dikonsumsi SEKALI lalu
   * dibersihkan lewat `onFilterRequestConsumed`. Layar ini di-unmount
   * tiap kali tab ditinggal dan di-mount ulang tiap kali tab dibuka;
   * bila permintaan tidak dibersihkan, useEffect di bawah menerapkan
   * filter 'selesai' yang sudah basi di SETIAP pembukaan layar Tugas.
   */
  filterRequest?: { filter: Filter; nonce: number } | null;
  /** Dipanggil setelah permintaan filter diterapkan, supaya Shell
      membersihkannya dan kunjungan berikutnya kembali ke 'semua'. */
  onFilterRequestConsumed?: () => void;
}) {
  const { state, toggleTask, addTask, updateTask, deleteTask, toggleSubtask, addSubtask, deleteSubtask } =
    useZeitplan();
  const { theme, isDark } = useTheme();
  const { t, language } = useLanguage();
  const [filter, setFilter] = useState<Filter>('semua');

  useEffect(() => {
    if (filterRequest) {
      setFilter(filterRequest.filter);
      // Konsumsi sekali lalu bersihkan — jangan biarkan permintaan basi
      // diterapkan lagi saat layar di-mount ulang.
      onFilterRequestConsumed?.();
    }
  }, [filterRequest, onFilterRequestConsumed]);
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editTime, setEditTime] = useState('19:00');
  // v3.0.0: Prioritas + Kategori juga bisa diubah saat edit tugas,
  // sama seperti form tambah (termasuk kategori kustom).
  const [editPriority, setEditPriority] = useState<Priority>('sedang');
  const [editCategory, setEditCategory] = useState<string>('Kerja');
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});

  // Pop-up tambah tugas
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [project, setProject] = useState('');
  const [priority, setPriority] = useState<Priority>('sedang');
  const [category, setCategory] = useState<string>('Kerja');
  const [deadline, setDeadline] = useState(todayKey());
  const [time, setTime] = useState('19:00');
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [subtaskInput, setSubtaskInput] = useState('');

  const tasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const today = todayKey();
    const list = [...state.tasks].filter(
      (t) =>
        q === '' ||
        // Revisi v2.1.6 (perbaikan crash): field bisa undefined pada data
        // lama / file cadangan yang tidak lengkap — toLowerCase() pada
        // undefined langsung mematikan aplikasi. Pakai '' sebagai gantinya.
        (t.title ?? '').toLowerCase().includes(q) ||
        (t.project ?? '').toLowerCase().includes(q),
    );
    // Paling atas: tugas hari ini, diurutkan prioritas lalu jam deadline.
    // Lalu tugas hari lain, diurutkan tanggal lalu jam.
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
    if (filter === 'belum') return list.filter((t) => !t.done);
    if (filter === 'selesai') return list.filter((t) => t.done);
    return list;
  }, [state.tasks, filter, query]);

  const resetAddForm = () => {
    setTitle('');
    setProject('');
    setPriority('sedang');
    setCategory('Kerja');
    setDeadline(todayKey());
    setTime('19:00');
    setSubtasks([]);
    setSubtaskInput('');
  };

  const submitTask = () => {
    if (!title.trim()) {
      Alert.alert(t('tasks.titleRequiredTitle'), t('tasks.titleRequiredMessage'));
      return;
    }
    const pendingSubtask = subtaskInput.trim();
    const checklist: Subtask[] = [
      ...subtasks,
      ...(pendingSubtask ? [pendingSubtask] : []),
    ].map((label, i) => ({
      id: `new-${Date.now()}-${i}`,
      label,
      done: false,
    }));
    addTask({
      title: title.trim(),
      project: project.trim() || t('tasks.generalProject'),
      category,
      deadline,
      time,
      priority,
      checklist,
    });
    resetAddForm();
    setAddOpen(false);
  };

  const startEdit = (t: TaskItem) => {
    setEditingId(t.id);
    setEditTitle(t.title);
    setEditDeadline(t.deadline);
    // Jam deadline lama: tugas lama selalu punya time, tapi amankan
    // dengan bawaan 19:00 bila kosong.
    setEditTime(t.time || '19:00');
    setEditPriority(t.priority);
    setEditCategory(t.category);
  };

  const saveEdit = (id: string) => {
    // Hanya sertakan field yang benar-benar terisi: menyebar
    // `{ title: undefined }` akan MENIMPA judul lama menjadi undefined
    // dan membuat pencarian (`t.title.toLowerCase()`) crash.
    const patch: Partial<TaskItem> = {};
    const cleanTitle = editTitle.trim();
    if (cleanTitle) patch.title = cleanTitle;
    if (editDeadline) patch.deadline = editDeadline;
    if (editTime) patch.time = editTime;
    patch.priority = editPriority;
    if (editCategory) patch.category = editCategory;
    updateTask(id, patch);
    setEditingId(null);
  };

  /** Pemilih prioritas dipakai form tambah DAN form edit (v3.0.0). */
  const priorityPicker = (value: Priority, onChange: (p: Priority) => void) => (
    <>
      <Text style={[styles.formLabel, { color: theme.text }]}>{t('tasks.priority')}</Text>
      <View style={styles.chipRow}>
        {PRIORITIES.map((p) => {
          const pastel = theme.pastel[PRIORITY_PASTEL[p]];
          const selected = value === p;
          return (
            <TouchableOpacity
              key={p}
              style={[
                styles.miniButton,
                {
                  backgroundColor: selected ? pastel.bg : theme.chipBg,
                  borderColor: selected ? pastel.text : 'transparent',
                },
              ]}
              onPress={() => onChange(p)}
              accessibilityRole="button"
              accessibilityState={{ selected }}>
              <Text
                style={[
                  styles.miniText,
                  { color: selected ? pastel.text : theme.muted },
                ]}>
                {p === 'tinggi' ? t('tasks.priorityHigh') : priorityLabel(language, p)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </>
  );

  /** Pemilih kategori dipakai form tambah DAN form edit (v3.0.0). */
  const categoryPicker = (value: string, onChange: (c: string) => void) => (
    <>
      <Text style={[styles.formLabel, { color: theme.text }]}>{t('tasks.category')}</Text>
      {/* Chip kategori bawaan + kustom + tombol buat kategori (v2.1.8). */}
      <View style={{ marginBottom: 16 }}>
        <CategoryPicker value={value} onChange={onChange} />
      </View>
    </>
  );

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  return (
    <ScrollView
      style={styles.root}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}>
      <SectionTitle title={t('tasks.title')} subtitle={t('tasks.subtitle')} />

      <View style={[styles.searchRow, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
        <Search size={20} color={theme.accent} strokeWidth={2.2} />
        <TextInput
          style={[styles.searchInput, { color: theme.text }]}
          placeholder={t('tasks.searchPlaceholder')}
          placeholderTextColor={theme.muted}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <View style={styles.filterRow}>
        {(['semua', 'belum', 'selesai'] as Filter[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[
              styles.filterButton,
              {
                backgroundColor: filter === f ? theme.accentSolid : theme.chipBg,
                borderColor: filter === f ? theme.accentSolid : theme.border,
              },
            ]}
            onPress={() => setFilter(f)}>
            <Text
              style={[
                styles.filterText,
                { color: filter === f ? theme.onAccent : theme.text },
              ]}>
              {f === 'semua'
                ? t('tasks.filterAll')
                : f === 'belum'
                  ? t('tasks.filterPending')
                  : t('common.done')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ marginTop: 16 }}>
        <PrimaryButton
          label={t('tasks.add')}
          icon={<Plus size={18} color={theme.onAccent} />}
          onPress={() => {
            resetAddForm();
            setAddOpen(true);
          }}
        />
      </View>

      {tasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={36} color={theme.accent} />}
          title={t('tasks.emptyTitle')}
          subtitle={t('tasks.emptySubtitle')}
        />
      ) : (
        tasks.map((task) => {
          const doneCount = task.checklist.filter((c) => c.done).length;
          const editing = editingId === task.id;
          const isToday = task.deadline === todayKey();
          return (
            <Card
              key={task.id}
              style={[
                styles.taskCard,
                // Tugas hari ini ditandai border aksen tema (bukan biru
                // tetap) supaya mengikuti warna tema terpilih.
                isToday ? { borderColor: theme.accentSolid, borderWidth: 2 } : undefined,
              ]}>
              {/* Strip aksen warna kategori di tepi kiri kartu bento;
                  judul & deadline tetap di atas kartu solid agar terbaca. */}
              <View
                pointerEvents="none"
                style={[
                  styles.categoryStrip,
                  { backgroundColor: categoryColor(task.category, isDark, state.customCategories) },
                ]}
              />
              <View style={styles.taskRow}>
                <CheckBox checked={task.done} onPress={() => toggleTask(task.id)} />
                <View style={{ flex: 1 }}>
                  {editing ? (
                    <>
                      <TextInput
                        style={[styles.input, inputStyle]}
                        value={editTitle}
                        onChangeText={setEditTitle}
                      />
                      {/* Jam deadline di atas tanggal (revisi v2.1.5,
                          permintaan arya): di layar ubah tugas tadinya
                          hanya ada pemilih tanggal, jam tidak bisa diubah. */}
                      <TimeField label={t('tasks.deadlineTimeLabel')} value={editTime} onChange={setEditTime} />
                      {/* Deadline diedit lewat pemilih tanggal (bukan
                          ketik manual YYYY-MM-DD yang rawan salah format
                          dan merusak urutan deadline). */}
                      <DateField label={t('tasks.deadlineLabel')} value={editDeadline} onChange={setEditDeadline} />
                      {priorityPicker(editPriority, setEditPriority)}
                      {categoryPicker(editCategory, setEditCategory)}
                      <PrimaryButton label={t('tasks.saveChanges')} onPress={() => saveEdit(task.id)} />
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
                        {t('tasks.meta', {
                          project: task.project,
                          date: formatDateShort(task.deadline, language),
                          time: task.time,
                          deadline: deadlineLabel(task, language),
                        })}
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
                    onPress={() => startEdit(task)}
                    style={[styles.editButton, { backgroundColor: theme.chipBg }]}
                    accessibilityLabel={t('tasks.editLabel')}>
                    <Pencil size={16} color={theme.accent} />
                    <Text style={[styles.edit, { color: theme.accent }]}>{t('common.edit')}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {task.checklist.length > 0 ? (
                <View
                  style={[
                    styles.checklist,
                    {
                      backgroundColor: theme.chipBg,
                      borderLeftColor: categoryColor(task.category, isDark, state.customCategories),
                    },
                  ]}>
                  {task.checklist.map((c) => (
                    <View key={c.id} style={styles.subtask}>
                      <CheckBox
                        checked={c.done}
                        size={20}
                        onPress={() => toggleSubtask(task.id, c.id)}
                      />
                      {/* Pembungkus flex:1 supaya garis coret (StrikeText)
                          hanya sepanjang teks, sementara tombol hapus (X)
                          terdorong ke ujung kanan baris. */}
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
                      {/* Hapus sub-tugas (revisi v2.1.2, permintaan arya):
                          sebelumnya sub-tugas yang sudah dibuat di kartu
                          tugas tidak bisa dihapus — hanya di pop-up tambah
                          tugas yang ada tombol hapusnya. */}
                      <TouchableOpacity
                        onPress={() => deleteSubtask(task.id, c.id)}
                        hitSlop={8}
                        accessibilityLabel={t('tasks.deleteSubtaskLabel', { label: c.label })}>
                        <X size={16} color={theme.danger} />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <View style={[styles.subtaskTrack, { backgroundColor: theme.track }]}>
                    <View
                      style={[
                        styles.subtaskFill,
                        {
                          width: `${Math.round((doneCount / task.checklist.length) * 100)}%`,
                          backgroundColor: theme.success,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.subtaskCount, { color: theme.muted }]}>
                    {t('tasks.subtaskProgress', { done: doneCount, total: task.checklist.length })}
                  </Text>
                </View>
              ) : null}

              <View style={[styles.subtaskAdd, styles.subtaskAddCard]}>
                <TextInput
                  style={[styles.input, styles.subtaskInput, inputStyle]}
                  placeholder={t('tasks.addSubtaskPlaceholder')}
                  placeholderTextColor={theme.muted}
                  value={subtaskDrafts[task.id] ?? ''}
                  onChangeText={(v) => setSubtaskDrafts((s) => ({ ...s, [task.id]: v }))}
                />
                <TouchableOpacity
                  style={[styles.subtaskButton, { backgroundColor: theme.accentSolid }]}
                  onPress={() => {
                    const label = (subtaskDrafts[task.id] ?? '').trim();
                    if (!label) return;
                    addSubtask(task.id, label);
                    setSubtaskDrafts((s) => ({ ...s, [task.id]: '' }));
                  }}>
                  <Text style={[styles.subtaskButtonText, { color: theme.onAccent }]}>
                    {t('common.add')}
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.deleteButton, { backgroundColor: theme.chipBg }]}
                onPress={() =>
                  Alert.alert(
                    t('tasks.deleteTitle'),
                    t('tasks.deleteMessage', { title: task.title }),
                    [
                      { text: t('common.cancel'), style: 'cancel' },
                      {
                        text: t('tasks.deleteConfirm'),
                        style: 'destructive',
                        onPress: () => deleteTask(task.id),
                      },
                    ],
                  )
                }>
                <Trash2 size={14} color={theme.danger} />
                <Text style={[styles.deleteText, { color: theme.danger }]}>{t('tasks.delete')}</Text>
              </TouchableOpacity>
            </Card>
          );
        })
      )}
      {/* Jarak bawah supaya tugas paling bawah bisa di-scroll sampai
          kelihatan penuh di atas navbar yang mengambang. */}
      <View style={{ height: TAB_BAR_CLEARANCE }} />

      {/* Pop-up tambah tugas */}
      <CenteredModal visible={addOpen} onClose={() => setAddOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>{t('tasks.add')}</Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder={t('tasks.titlePlaceholder')}
          placeholderTextColor={theme.muted}
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder={t('tasks.projectPlaceholder')}
          placeholderTextColor={theme.muted}
          value={project}
          onChangeText={setProject}
        />
        <Text style={[styles.formLabel, { color: theme.text }]}>{t('tasks.subtasks')}</Text>
        {subtasks.map((s, i) => (
          <View
            key={`${i}-${s}`}
            style={[styles.subtaskChip, { backgroundColor: theme.chipBg }]}>
            <Text style={[styles.subtaskChipText, { color: theme.text }]}>{s}</Text>
            <TouchableOpacity onPress={() => setSubtasks(subtasks.filter((_, j) => j !== i))}>
              <X size={16} color={theme.danger} />
            </TouchableOpacity>
          </View>
        ))}
        <View style={styles.subtaskAdd}>
          <TextInput
            style={[styles.input, styles.subtaskInput, inputStyle]}
            placeholder={t('tasks.addSubtaskPlaceholder')}
            placeholderTextColor={theme.muted}
            value={subtaskInput}
            onChangeText={setSubtaskInput}
            onSubmitEditing={() => {
              const label = subtaskInput.trim();
              if (!label) return;
              setSubtasks([...subtasks, label]);
              setSubtaskInput('');
            }}
          />
          <TouchableOpacity
            style={[styles.subtaskButton, { backgroundColor: theme.accentSolid }]}
            onPress={() => {
              const label = subtaskInput.trim();
              if (!label) return;
              setSubtasks([...subtasks, label]);
              setSubtaskInput('');
            }}>
            <Text style={[styles.subtaskButtonText, { color: theme.onAccent }]}>{t('common.add')}</Text>
          </TouchableOpacity>
        </View>

        {/* Jam deadline di atas tanggal deadline — sama seperti form
            ubah tugas di kartu. */}
        <TimeField label={t('tasks.deadlineTimeLabel')} value={time} onChange={setTime} />
        <DateField label={t('tasks.deadlineDateLabel')} value={deadline} onChange={setDeadline} />

        {priorityPicker(priority, setPriority)}
        {categoryPicker(category, setCategory)}
        <PrimaryButton label={t('tasks.save')} onPress={submitTask} />
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  searchRow: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, paddingVertical: 10 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterButton: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  filterText: { fontFamily: FONT.extraBold, fontSize: 13 },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    fontFamily: FONT.regular,
    fontSize: 15,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  miniButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  miniDot: { borderRadius: 4, height: 8, width: 8 },
  miniText: { fontSize: 13, fontFamily: FONT.bold },
  formLabel: { fontFamily: FONT.extraBold, fontSize: 13, marginBottom: 8, marginTop: 4 },
  modalTitle: {
    fontSize: 20,
    fontFamily: FONT.extraBold,
    letterSpacing: -0.3,
    marginBottom: 16,
  },
  subtaskChip: {
    alignItems: 'center',
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  subtaskChipText: { fontFamily: FONT.regular, fontSize: 13 },
  taskCard: { marginTop: 12, padding: 16, paddingLeft: 22 },
  categoryStrip: {
    borderRadius: 999,
    bottom: 20,
    left: 0,
    position: 'absolute',
    top: 20,
    width: 5,
  },
  taskRow: { alignItems: 'flex-start', flexDirection: 'row' },
  taskTitle: { fontSize: 16, fontFamily: FONT.extraBold, letterSpacing: -0.2 },
  taskMeta: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, marginTop: 4 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  editButton: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 4,
    marginLeft: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  edit: { fontSize: 13, fontFamily: FONT.bold },
  // Panel sub-tugas terindentasi sejajar judul tugas (checkbox 26 +
  // margin 12), dengan garis penanda pastel kategori di tepi kiri.
  checklist: {
    borderLeftWidth: 4,
    borderRadius: 18,
    marginLeft: 38,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  subtask: { alignItems: 'center', flexDirection: 'row', paddingVertical: 6 },
  subtaskLabel: { fontFamily: FONT.regular, fontSize: 13 },
  subtaskTrack: {
    borderRadius: 999,
    height: 8,
    marginTop: 8,
    overflow: 'hidden',
  },
  subtaskFill: { borderRadius: 999, height: 8 },
  subtaskCount: { fontFamily: FONT.regular, fontSize: 11, marginTop: 8 },
  subtaskAdd: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 12 },
  subtaskAddCard: { marginLeft: 38 },
  subtaskInput: { flex: 1, marginBottom: 0 },
  subtaskButton: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  subtaskButtonText: { fontFamily: FONT.extraBold, fontSize: 13 },
  deleteButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 4,
    marginLeft: 38,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  deleteText: { fontSize: 12, fontFamily: FONT.bold },
});
