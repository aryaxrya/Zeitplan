/**
 * Berbagi jadwal — lewat tautan (revisi v2.1.3, permintaan arya item 6).
 *
 * Halaman hub dengan navigasi internal:
 * - 'menu': dua pilihan — Buat jadwal bersama / Lihat jadwal yang dibagikan.
 * - 'mine': daftar jadwal bersama yang dibuat pengguna ini (frame:
 *   nama + "dibuat oleh [nama user]"). Ketuk frame -> editor.
 * - 'editor': editor satu jadwal bersama (layar terpisah).
 * - 'imported': daftar jadwal yang dibagikan ke pengguna ini (frame:
 *   nama + "dibagikan oleh [nama pembagi]"). Ketuk frame -> tabel.
 * - 'importedTable': tabel lengkap satu jadwal yang dibagikan.
 *
 * Cara berbagi (jujur, tanpa server): isi jadwal dikemas ke dalam
 * tautan itu sendiri. Penerima yang membuka tautan mendapat SALINAN
 * jadwal saat tautan dibuat — bukan sinkronisasi hidup.
 */
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ChevronRight, Link2, Plus, Trash2, Users } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { formatDateShort } from '../lib/dates';
import { Card, EmptyState, FONT, IconChip, PrimaryButton, CenteredModal, SubPageHeader } from '../components/ui';
import SharedScheduleEditorScreen from './SharedScheduleEditorScreen';
import ImportedScheduleScreen from './ImportedScheduleScreen';

/** Tampilan awal saat halaman dibuka (diatur pemanggil: Profil / pop-up Jadwal / deep link). */
export type SharingEntryView = 'menu' | 'mine' | 'imported' | 'importedTable';

type SharingView = 'menu' | 'mine' | 'editor' | 'imported' | 'importedTable';

export default function SharingScreen({
  onBack,
  initialView = 'menu',
  initialImportedId,
}: {
  onBack: () => void;
  initialView?: SharingEntryView;
  /** Bila terisi, langsung buka tabel jadwal impor ini. */
  initialImportedId?: string;
}) {
  const {
    state,
    createSharedSchedule,
    deleteSharedSchedule,
    deleteImportedSchedule,
    t,
    language,
  } = useZeitplan();
  const { theme } = useTheme();

  const [view, setView] = useState<SharingView>(initialView);
  const [editorId, setEditorId] = useState<string | null>(null);
  const [importedId, setImportedId] = useState<string | null>(initialImportedId ?? null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const sharedSchedules = state.sharedSchedules ?? [];
  const importedSchedules = state.importedSchedules ?? [];
  const editingSchedule = editorId
    ? sharedSchedules.find((s) => s.id === editorId) ?? null
    : null;
  const viewingImported = importedId
    ? importedSchedules.find((s) => s.id === importedId) ?? null
    : null;

  const headerTitle =
    view === 'mine'
      ? t('sharing.createTitle')
      : view === 'editor'
        ? editingSchedule?.name ?? t('sharing.editTitle')
        : view === 'imported'
          ? t('sharing.sharedTitle')
          : view === 'importedTable'
            ? viewingImported?.name ?? t('sharing.sharedTitle')
            : t('sharing.title');

  const headerBack = () => {
    if (view === 'editor') setView('mine');
    else if (view === 'importedTable') setView('imported');
    else if (view === 'mine' || view === 'imported') setView('menu');
    else onBack();
  };

  const submitCreate = () => {
    if (!newName.trim()) {
      Alert.alert(t('sharing.nameRequiredTitle'), t('sharing.nameRequiredMessage'));
      return;
    }
    const id = createSharedSchedule(newName.trim());
    if (!id) {
      Alert.alert(t('sharing.nameRequiredTitle'), t('sharing.nameRequiredMessage'));
      return;
    }
    setNewName('');
    setCreateOpen(false);
    setEditorId(id);
    setView('editor');
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title={headerTitle} onBack={headerBack} />

      {view === 'editor' && editorId ? (
        <SharedScheduleEditorScreen
          scheduleId={editorId}
          onBack={() => setView('mine')}
        />
      ) : view === 'importedTable' && viewingImported ? (
        <ImportedScheduleScreen schedule={viewingImported} />
      ) : (
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {view === 'menu' ? (
            <>
              <Card style={styles.card}>
                <View style={styles.head}>
                  <IconChip icon={Users} tone="accent" size={44} />
                  <Text style={[styles.title, { color: theme.text }]}>{t('sharing.linkTitle')}</Text>
                </View>
                <Text style={[styles.body, { color: theme.muted }]}>
                  {t('sharing.linkBody1')}
                </Text>
                <Text style={[styles.body, { color: theme.muted }]}>
                  {t('sharing.linkBody2')}
                </Text>
              </Card>

              <TouchableOpacity
                style={[styles.optionCard, { backgroundColor: theme.card, borderColor: theme.glassBorder, shadowColor: theme.shadow }]}
                onPress={() => setView('mine')}
                activeOpacity={0.85}>
                <IconChip icon={Link2} tone="purple" size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionTitle, { color: theme.text }]}>{t('sharing.createTitle')}</Text>
                  <Text style={[styles.optionSub, { color: theme.muted }]}>
                    {sharedSchedules.length === 0
                      ? t('sharing.createEmptySub')
                      : sharedSchedules.length === 1
                        ? t('sharing.createCountSubOne')
                        : t('sharing.createCountSub', { count: sharedSchedules.length })}
                  </Text>
                </View>
                <ChevronRight size={20} color={theme.muted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.optionCard, { backgroundColor: theme.card, borderColor: theme.glassBorder, shadowColor: theme.shadow }]}
                onPress={() => setView('imported')}
                activeOpacity={0.85}>
                <IconChip icon={Users} tone="green" size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionTitle, { color: theme.text }]}>{t('sharing.viewSharedTitle')}</Text>
                  <Text style={[styles.optionSub, { color: theme.muted }]}>
                    {importedSchedules.length === 0
                      ? t('sharing.viewSharedEmptySub')
                      : importedSchedules.length === 1
                        ? t('sharing.viewSharedCountSubOne')
                        : t('sharing.viewSharedCountSub', { count: importedSchedules.length })}
                  </Text>
                </View>
                <ChevronRight size={20} color={theme.muted} />
              </TouchableOpacity>
            </>
          ) : null}

          {view === 'mine' ? (
            <>
              <View style={{ marginTop: 8 }}>
                <PrimaryButton
                  label={t('sharing.createNewButton')}
                  icon={<Plus size={18} color={theme.onAccent} />}
                  onPress={() => {
                    setNewName('');
                    setCreateOpen(true);
                  }}
                />
              </View>
              {sharedSchedules.length === 0 ? (
                <EmptyState
                  icon={<Link2 size={40} color={theme.muted} />}
                  title={t('sharing.mineEmptyTitle')}
                  subtitle={t('sharing.mineEmptySubtitle')}
                />
              ) : (
                sharedSchedules.map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => {
                      setEditorId(s.id);
                      setView('editor');
                    }}
                    activeOpacity={0.85}>
                    <Card style={styles.frame}>
                      <IconChip icon={Link2} tone="purple" size={44} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.frameTitle, { color: theme.text }]}>{s.name}</Text>
                        <Text style={[styles.frameSub, { color: theme.muted }]}>
                          {t('sharing.createdBy', { name: s.ownerName })}
                        </Text>
                        <Text style={[styles.frameMeta, { color: theme.muted }]}>
                          {t('sharing.counts', { agenda: s.agenda.length, tasks: s.tasks.length })}
                          {s.updatedAt
                            ? t('sharing.updatedSuffix', { date: formatDateShort(s.updatedAt, language) })
                            : ''}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert(
                            t('sharing.deleteMineTitle'),
                            t('sharing.deleteMineMessage', { name: s.name }),
                            [
                              { text: t('common.cancel'), style: 'cancel' },
                              {
                                text: t('sharing.deleteConfirm'),
                                style: 'destructive',
                                onPress: () => deleteSharedSchedule(s.id),
                              },
                            ],
                          )
                        }
                        hitSlop={8}
                        accessibilityLabel={t('sharing.deleteLabel', { name: s.name })}>
                        <Trash2 size={18} color={theme.danger} />
                      </TouchableOpacity>
                    </Card>
                  </TouchableOpacity>
                ))
              )}
            </>
          ) : null}

          {view === 'imported' ? (
            <>
              {importedSchedules.length === 0 ? (
                <EmptyState
                  icon={<Users size={40} color={theme.muted} />}
                  title={t('sharing.importedEmptyTitle')}
                  subtitle={t('sharing.importedEmptySubtitle')}
                />
              ) : (
                importedSchedules.map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => {
                      setImportedId(s.id);
                      setView('importedTable');
                    }}
                    activeOpacity={0.85}>
                    <Card style={styles.frame}>
                      <IconChip icon={Users} tone="green" size={44} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.frameTitle, { color: theme.text }]}>{s.name}</Text>
                        <Text style={[styles.frameSub, { color: theme.muted }]}>
                          {t('sharing.sharedBy', { name: s.sharedBy })}
                        </Text>
                        <Text style={[styles.frameMeta, { color: theme.muted }]}>
                          {t('sharing.counts', { agenda: s.agenda.length, tasks: s.tasks.length })}
                          {s.importedAt
                            ? t('sharing.importedSuffix', { date: formatDateShort(s.importedAt, language) })
                            : ''}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert(
                            t('sharing.deleteImportedTitle'),
                            t('sharing.deleteImportedMessage', { name: s.name }),
                            [
                              { text: t('common.cancel'), style: 'cancel' },
                              {
                                text: t('sharing.deleteConfirm'),
                                style: 'destructive',
                                onPress: () => deleteImportedSchedule(s.id),
                              },
                            ],
                          )
                        }
                        hitSlop={8}
                        accessibilityLabel={t('sharing.deleteLabel', { name: s.name })}>
                        <Trash2 size={18} color={theme.danger} />
                      </TouchableOpacity>
                    </Card>
                  </TouchableOpacity>
                ))
              )}
            </>
          ) : null}
          {view === 'importedTable' && !viewingImported ? (
            <EmptyState
              icon={<Users size={40} color={theme.muted} />}
              title={t('sharing.notFoundTitle')}
              subtitle={t('sharing.notFoundSubtitle')}
            />
          ) : null}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      {/* Pop-up buat jadwal baru — nama wajib diisi */}
      <CenteredModal visible={createOpen} onClose={() => setCreateOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>{t('sharing.createTitle')}</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          {t('sharing.createModalSub')}
        </Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder={t('sharing.namePlaceholder')}
          placeholderTextColor={theme.muted}
          value={newName}
          onChangeText={setNewName}
          onSubmitEditing={submitCreate}
          returnKeyType="done"
        />
        <PrimaryButton label={t('sharing.createButton')} onPress={submitCreate} />
      </CenteredModal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  card: { marginTop: 8 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 10 },
  title: { fontSize: 16, fontFamily: FONT.extraBold },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 4 },
  optionCard: {
    alignItems: 'center',
    borderRadius: 26,
    borderWidth: 1,
    elevation: 2,
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    padding: 16,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
  },
  optionTitle: { fontSize: 15, fontFamily: FONT.extraBold },
  optionSub: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  frame: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  frameTitle: { fontSize: 15, fontFamily: FONT.extraBold },
  frameSub: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  frameMeta: { fontFamily: FONT.regular, fontSize: 11, marginTop: 4 },
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 8 },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
