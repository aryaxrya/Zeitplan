import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import { Check, ImagePlus, Lock, Trash2, Unlock, X } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { hashPattern } from '../lib/pattern';
import {
  Card,
  CenteredModal,
  FONT,
  IconChip,
  PrimaryButton,
  SubPageHeader,
} from '../components/ui';
import PatternLock from '../components/PatternLock';
import type { NoteBlock, NoteItem } from '../types';
import { blocksToBody, blocksToPhotos, noteBlockId, noteBlocks } from '../types';

/**
 * Halaman editor catatan SENDIRI (layar penuh, bukan pop-up) — supaya
 * area mengetik lebih luas (permintaan arya 2026-12-08).
 *
 * Revisi 2026-12-08 — editor BERBASIS BLOK: isi catatan adalah urutan
 * blok teks dan blok gambar yang menyatu dalam satu ScrollView. Gambar
 * bisa DITAHAN (long-press ~260ms) lalu DIGESER vertikal; saat
 * dilepaskan, blok gambar pindah ke posisi blok/baris tempat ia
 * dilepaskan (ada garis penanda posisi lepas). Urutan blok disimpan ke
 * store saat tombol Simpan ditekan — beserta `body` (gabungan teks)
 * dan `photos` (daftar URI gambar) yang diturunkan dari blok, supaya
 * pencarian & cuplikan di layar Catatan tetap jalan.
 *
 * Revisi 2026-12-08 (rombakan layar Catatan, ala Catatan Android):
 * Kunci memakai pola TUNGGAL untuk semua catatan terkunci
 * (`state.lockPatternHash`).
 *
 * Redesign v2.1.8 (Soft Pastel Bento, visual saja): judul+topik dalam
 * kartu bento membulat (topik berupa chip pastel), toolbar/aksi blok
 * memakai IconChip pastel, blok teks & gambar membulat radius 24,
 * tombol Simpan = PrimaryButton gradasi aksen. Perilaku blok (drag
 * gambar, sisip, hapus), kunci, dan hapus TIDAK diubah.
 *
 * Catatan lama (tanpa `blocks`) dimigrasikan otomatis saat dibuka:
 * `body` jadi satu blok teks, foto-foto lama jadi blok gambar di akhir.
 */
export default function NoteEditorScreen({
  note,
  onBack,
}: {
  note: NoteItem | null;
  onBack: () => void;
}) {
  const {
    state,
    account,
    addNote,
    updateNote,
    deleteNote,
    toggleNoteLock,
    setPatternHash,
    setLockPatternHash,
    t,
  } = useZeitplan();
  const { theme } = useTheme();
  const [title, setTitle] = useState(note?.title ?? '');
  const [topic, setTopic] = useState(note?.topic ?? '');
  const [blocks, setBlocks] = useState<NoteBlock[]>(() =>
    ensureTrailingTextBlock(note ? noteBlocks(note) : [{ id: noteBlockId(), type: 'text', text: '' }]),
  );
  const [brokenPhotos, setBrokenPhotos] = useState<Set<string>>(new Set());
  const [patternOpen, setPatternOpen] = useState(false);
  const pickingPhotosRef = useRef(false);
  const initialSnapshotRef = useRef(
    JSON.stringify({ title: note?.title ?? '', topic: note?.topic ?? '', blocks }),
  );
  const currentNote = note
    ? (state.notes.find((item) => item.id === note.id) ?? note)
    : null;
  const isDirty =
    JSON.stringify({ title, topic, blocks }) !== initialSnapshotRef.current;

  // Pola kunci TUNGGAL: hash di state, dengan `account.patternHash`
  // sebagai cadangan selama masa migrasi (lihat store.tsx).
  const lockHash = state.lockPatternHash ?? account?.patternHash ?? null;

  // --- Drag & drop gambar ---
  // Blok gambar diaktifkan dengan long-press; PanResponder di tiap
  // bungkus gambar hanya mengambil alih sentuhan SETELAH drag aktif
  // (onMoveShouldSetPanResponder membaca ref) — jadi sapuan biasa di
  // atas gambar tetap men-scroll seperti biasa.
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const dragMovedRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragDy = useRef(new Animated.Value(0)).current;
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const dropIndexRef = useRef<number | null>(null);
  // Posisi tiap blok (y + tinggi, relatif terhadap wadah blok) —
  // dipakai menghitung posisi lepas saat drag.
  const layoutsRef = useRef(new Map<string, { y: number; height: number }>());

  const setActiveBlock = (id: string) => {
    activeBlockRef.current = id;
  };
  const activeBlockRef = useRef<string | null>(null);

  const updateTextBlock = (id: string, text: string) => {
    setBlocks((prev) => prev.map((b) => (b.id === id && b.type === 'text' ? { ...b, text } : b)));
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => ensureTrailingTextBlock(prev.filter((b) => b.id !== id)));
  };

  const pickPhotos = async () => {
    if (pickingPhotosRef.current) return;
    pickingPhotosRef.current = true;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert(
          t('noteEditor.galleryPermissionTitle'),
          t('noteEditor.galleryPermissionMessage'),
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsMultipleSelection: true,
      });
      if (result.canceled) return;
      const existing = new Set(blocksToPhotos(blocksRef.current));
      const seen = new Set<string>();
      const newBlocks: NoteBlock[] = [];
      for (const [index, asset] of result.assets.entries()) {
        if (existing.has(asset.uri) || seen.has(asset.uri)) continue;
        seen.add(asset.uri);
        let uri = asset.uri;
        try {
          // Salin dari cache picker ke dokumen aplikasi supaya foto tidak
          // hilang saat cache sistem dibersihkan.
          const rawName = asset.fileName ?? `note-photo-${Date.now()}-${index}.jpg`;
          const safeName = rawName.replace(/[^A-Za-z0-9._-]/g, '_');
          const destination = new File(
            Paths.document,
            `note-${Date.now()}-${index}-${safeName}`,
          );
          await new File(asset.uri).copy(destination);
          uri = destination.uri;
        } catch {
          // Bila salin gagal, URI picker tetap dipakai sebagai cadangan.
        }
        if (!existing.has(uri)) {
          newBlocks.push({ id: noteBlockId(), type: 'image' as const, uri });
        }
      }
      if (newBlocks.length === 0) return;
      setBlocks((prev) => {
        const anchor = prev.findIndex((b) => b.id === activeBlockRef.current);
        const at = anchor >= 0 ? anchor + 1 : prev.length;
        const next = [...prev];
        next.splice(at, 0, ...newBlocks);
        return ensureTrailingTextBlock(next);
      });
    } catch {
      Alert.alert(
        t('noteEditor.galleryPermissionTitle'),
        t('noteEditor.galleryPermissionMessage'),
      );
    } finally {
      pickingPhotosRef.current = false;
    }
  };

  /** Akhiri drag tanpa memindah (dipakai bila dilepas tanpa geser). */
  const cancelDrag = () => {
    if (draggingIdRef.current === null) return;
    draggingIdRef.current = null;
    dropIndexRef.current = null;
    setDraggingId(null);
    setDropIndex(null);
    setScrollEnabled(true);
    dragDy.setValue(0);
  };

  const startDrag = (block: Extract<NoteBlock, { type: 'image' }>) => {
    const layout = layoutsRef.current.get(block.id);
    if (!layout) return;
    Keyboard.dismiss();
    draggingIdRef.current = block.id;
    dragMovedRef.current = false;
    dragStartYRef.current = layout.y;
    dropIndexRef.current = null;
    dragDy.setValue(0);
    setDraggingId(block.id);
    setDropIndex(null);
    setScrollEnabled(false);
  };

  /**
   * Hitung indeks sisip dari posisi Y lepas (tengah blok yang digeser):
   * jumlah blok lain yang titik tengahnya berada di atas posisi lepas.
   */
  const computeDrop = (dropY: number): { target: number; lineY: number } => {
    const draggedId = draggingIdRef.current;
    const others = blocksRef.current.filter((b) => b.id !== draggedId);
    let target = 0;
    let lineY = 0;
    for (let i = 0; i < others.length; i++) {
      const lay = layoutsRef.current.get(others[i].id);
      if (!lay) continue;
      const mid = lay.y + lay.height / 2;
      if (dropY > mid) {
        target = i + 1;
        lineY = lay.y + lay.height;
      } else if (i === 0) {
        lineY = lay.y;
      }
    }
    if (others.length === 0) lineY = 0;
    return { target, lineY };
  };

  const dragPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      // Hanya ambil alih sentuhan bila drag sudah diaktifkan lewat
      // long-press — sapuan biasa tetap menjadi scroll.
      onMoveShouldSetPanResponder: () => draggingIdRef.current !== null,
      onPanResponderTerminationRequest: () => draggingIdRef.current === null,
      onPanResponderMove: (_e, g) => {
        if (draggingIdRef.current === null) return;
        if (Math.abs(g.dy) > 4) dragMovedRef.current = true;
        dragDy.setValue(g.dy);
        const dragged = blocksRef.current.find((b) => b.id === draggingIdRef.current);
        const draggedLay = dragged ? layoutsRef.current.get(dragged.id) : undefined;
        const centerY = dragStartYRef.current + (draggedLay?.height ?? 180) / 2 + g.dy;
        const { target } = computeDrop(centerY);
        if (dropIndexRef.current !== target) {
          dropIndexRef.current = target;
          setDropIndex(target);
        }
      },
      onPanResponderRelease: (_e, g) => {
        const draggedId = draggingIdRef.current;
        if (draggedId === null) return;
        const dragged = blocksRef.current.find((b) => b.id === draggedId);
        const draggedLay = dragged ? layoutsRef.current.get(dragged.id) : undefined;
        const centerY = dragStartYRef.current + (draggedLay?.height ?? 180) / 2 + g.dy;
        const { target } = computeDrop(centerY);
        if (dragged) {
          const others = blocksRef.current.filter((b) => b.id !== draggedId);
          const clamped = Math.max(0, Math.min(target, others.length));
          others.splice(clamped, 0, dragged);
          setBlocks(ensureTrailingTextBlock(others));
        }
        cancelDrag();
      },
      onPanResponderTerminate: () => cancelDrag(),
    }),
  ).current;

  const persistNote = () => {
    const cleanTitle = title.trim() || t('noteEditor.newTitle');
    const cleaned = cleanBlocks(blocks);
    const body = blocksToBody(cleaned);
    const photos = blocksToPhotos(cleaned);
    if (note) {
      updateNote(note.id, {
        title: cleanTitle,
        body,
        topic,
        photos: photos.length > 0 ? photos : undefined,
        blocks: cleaned,
      });
    } else {
      addNote(cleanTitle, body, topic, photos, cleaned);
    }
    initialSnapshotRef.current = JSON.stringify({ title, topic, blocks });
  };

  const save = () => {
    persistNote();
    onBack();
  };

  const handleBack = () => {
    if (!isDirty) {
      onBack();
      return;
    }
    Alert.alert(t('noteEditor.discardTitle'), t('noteEditor.discardMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.discard'), style: 'destructive', onPress: onBack },
    ]);
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  });

  const onLockPress = () => {
    if (!note || !currentNote) return;
    if (isDirty) persistNote();
    if (currentNote.locked) {
      toggleNoteLock(note.id, false);
      return;
    }
    if (!lockHash) {
      setPatternOpen(true);
      return;
    }
    toggleNoteLock(note.id, true);
  };

  const onPatternComplete = (dots: number[]) => {
    if (!note) return;
    if (isDirty) persistNote();
    const hash = hashPattern(dots);
    setLockPatternHash(hash);
    setPatternHash(hash);
    toggleNoteLock(note.id, true);
    setPatternOpen(false);
    Alert.alert(t('noteEditor.lockedTitle'), t('noteEditor.lockedMessage'));
  };

  const confirmDelete = () => {
    if (!note) return;
    Alert.alert(
      t('noteEditor.deleteTitle'),
      t('noteEditor.deleteMessage', { title: note.title || t('noteEditor.thisNote') }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            deleteNote(note.id);
            onBack();
          },
        },
      ],
    );
  };

  const draggedBlock = draggingId
    ? blocks.find((b) => b.id === draggingId && b.type === 'image')
    : undefined;
  const dropLineY = (() => {
    if (dropIndex === null || draggingId === null) return null;
    const others = blocks.filter((b) => b.id !== draggingId);
    if (others.length === 0) return 0;
    if (dropIndex <= 0) {
      return layoutsRef.current.get(others[0].id)?.y ?? 0;
    }
    const prev = others[Math.min(dropIndex - 1, others.length - 1)];
    const lay = layoutsRef.current.get(prev.id);
    return lay ? lay.y + lay.height : 0;
  })();

  return (
    <View style={styles.root}>
      <SubPageHeader title={note ? t('noteEditor.editTitle') : t('noteEditor.newTitle')} onBack={handleBack} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}>
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={scrollEnabled}>
          {/* Judul & topik dalam kartu bento; topik tampil sebagai
              chip pastel membulat penuh. */}
          <Card style={styles.headerCard}>
            <TextInput
              style={[styles.titleInput, { color: theme.text }]}
              placeholder={t('noteEditor.titlePlaceholder')}
              placeholderTextColor={theme.muted}
              value={title}
              onChangeText={setTitle}
            />
            <TextInput
              style={[
                styles.topicInput,
                {
                  backgroundColor: theme.pastel.purple.bg,
                  color: theme.pastel.purple.text,
                },
              ]}
              placeholder={t('noteEditor.topicPlaceholder')}
              placeholderTextColor={theme.pastel.purple.text}
              value={topic}
              onChangeText={setTopic}
            />
          </Card>

          {/* Toolbar: IconChip pastel tambah gambar + petunjuk geser.
              Gambar disisipkan setelah blok teks yang terakhir
              disentuh (atau di akhir). */}
          <View style={styles.toolbar}>
            <TouchableOpacity
              style={styles.toolButton}
              onPress={pickPhotos}
              activeOpacity={0.85}
              accessibilityLabel={t('noteEditor.addImageLabel')}>
              <IconChip icon={ImagePlus} tone="green" size={48} />
            </TouchableOpacity>
            <Text style={[styles.dragHint, { color: theme.muted }]}>
              {t('noteEditor.dragHint')}
            </Text>
          </View>

          {/* Isi catatan: urutan blok teks & gambar bento membulat
              (radius 24) dengan margin samping 16. */}
          <View style={styles.blocksContainer}>
            {blocks.map((block) => {
              if (block.type === 'text') {
                return (
                  <TextInput
                    key={block.id}
                    style={[
                      styles.bodyInput,
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.glassBorder,
                        color: theme.text,
                        shadowColor: theme.shadow,
                      },
                    ]}
                    placeholder={t('noteEditor.bodyPlaceholder')}
                    placeholderTextColor={theme.muted}
                    value={block.text}
                    onChangeText={(t) => updateTextBlock(block.id, t)}
                    onFocus={() => setActiveBlock(block.id)}
                    onLayout={(e) => {
                      const { y, height } = e.nativeEvent.layout;
                      layoutsRef.current.set(block.id, { y, height });
                    }}
                    multiline
                  />
                );
              }
              const isDragging = draggingId === block.id;
              const broken = brokenPhotos.has(block.uri);
              return (
                <View
                  key={block.id}
                  style={styles.imageBlock}
                  onLayout={(e) => {
                    const { y, height } = e.nativeEvent.layout;
                    layoutsRef.current.set(block.id, { y, height });
                  }}
                  {...dragPan.panHandlers}>
                  {isDragging ? (
                    // Placeholder saat digeser: blok asli "menghilang"
                    // dan hanya menyisakan garis putus-putus.
                    <View
                      style={[
                        styles.imagePlaceholder,
                        { backgroundColor: theme.accentSoft, borderColor: theme.accent },
                      ]}
                    />
                  ) : broken ? (
                    <View
                      style={[styles.imageBroken, { backgroundColor: theme.pastel.pink.bg }]}>
                      <Text
                        style={[styles.imageBrokenText, { color: theme.pastel.pink.text }]}>
                        {t('noteEditor.photoMissing')}
                      </Text>
                      <TouchableOpacity onPress={() => removeBlock(block.id)}>
                        <Text style={[styles.imageBrokenRemove, { color: theme.danger }]}>{t('common.delete')}</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View>
                      <TouchableOpacity
                        onLongPress={() => startDrag(block)}
                        onPressOut={() => {
                          if (!dragMovedRef.current) cancelDrag();
                        }}
                        delayLongPress={260}
                        activeOpacity={0.9}
                        accessibilityLabel={t('noteEditor.moveImageLabel')}>
                        <Image
                          source={{ uri: block.uri }}
                          style={styles.blockImage}
                          onError={() =>
                            setBrokenPhotos((s) => new Set(s).add(block.uri))
                          }
                        />
                      </TouchableOpacity>
                      {/* Tombol hapus gambar: ikon X kecil di sudut
                          kanan atas gambar. */}
                      <TouchableOpacity
                        style={[
                          styles.imageDelete,
                          { backgroundColor: theme.card, shadowColor: theme.shadow },
                        ]}
                        onPress={() => removeBlock(block.id)}
                        accessibilityLabel={t('noteEditor.deleteImageLabel')}>
                        <X size={16} color={theme.danger} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}

            {/* Gambar yang sedang digeser (mengikuti jari). */}
            {draggedBlock && draggedBlock.type === 'image' ? (
              <Animated.View
                style={[
                  styles.dragFloat,
                  {
                    shadowColor: theme.shadow,
                    top: dragStartYRef.current,
                    transform: [{ translateY: dragDy }],
                  },
                ]}
                pointerEvents="none">
                <Image source={{ uri: draggedBlock.uri }} style={styles.blockImage} />
              </Animated.View>
            ) : null}

            {/* Garis penanda posisi lepas. */}
            {dropLineY !== null && draggingId !== null ? (
              <View
                style={[styles.dropLine, { top: dropLineY, backgroundColor: theme.accent }]}
                pointerEvents="none"
              />
            ) : null}
          </View>

          {/* Aksi editor: IconChip pastel Kunci/Hapus + PrimaryButton
              Simpan gradasi aksen. */}
          <View style={styles.editorActions}>
            {note ? (
              <>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={onLockPress}
                  activeOpacity={0.85}
                  accessibilityLabel={currentNote?.locked ? t('noteEditor.unlockLabel') : t('noteEditor.lockLabel')}>
                  <IconChip
                    icon={currentNote?.locked ? Unlock : Lock}
                    tone={currentNote?.locked ? 'green' : 'purple'}
                    size={52}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={confirmDelete}
                  activeOpacity={0.85}
                  accessibilityLabel={t('noteEditor.deleteLabel')}>
                  <IconChip icon={Trash2} tone="pink" size={52} />
                </TouchableOpacity>
              </>
            ) : null}
            <View style={styles.saveWrap}>
              <PrimaryButton
                label={t('common.save')}
                icon={<Check size={20} color={theme.onAccent} />}
                onPress={save}
              />
            </View>
          </View>
          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Buat pola kunci (bila belum ada pola tunggal) */}
      <CenteredModal visible={patternOpen} onClose={() => setPatternOpen(false)}>
        <PatternLock
          mode="create"
          title={t('notes.createPattern')}
          onComplete={onPatternComplete}
          onCancel={() => setPatternOpen(false)}
        />
      </CenteredModal>
    </View>
  );
}

/**
 * Pastikan selalu ada blok teks kosong di akhir urutan, supaya pengguna
 * selalu punya tempat mengetik di bawah gambar terakhir.
 */
function ensureTrailingTextBlock(blocks: NoteBlock[]): NoteBlock[] {
  if (blocks.length === 0) {
    return [{ id: noteBlockId(), type: 'text', text: '' }];
  }
  const last = blocks[blocks.length - 1];
  if (last.type === 'text') return blocks;
  return [...blocks, { id: noteBlockId(), type: 'text', text: '' }];
}

/** Buang blok teks kosong saat menyimpan (kecuali bila itu satu-satunya blok). */
function cleanBlocks(blocks: NoteBlock[]): NoteBlock[] {
  const kept = blocks.filter(
    (b) => b.type === 'image' || (b.type === 'text' && b.text.trim() !== ''),
  );
  if (kept.length === 0) return [{ id: noteBlockId(), type: 'text', text: '' }];
  return kept;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  /** Kartu bento judul + chip topik pastel. */
  headerCard: { marginHorizontal: 16, marginTop: 8, padding: 18 },
  titleInput: {
    fontFamily: FONT.extraBold,
    fontSize: 22,
    letterSpacing: -0.4,
    paddingVertical: 2,
  },
  topicInput: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    fontFamily: FONT.bold,
    fontSize: 13,
    marginTop: 12,
    maxWidth: '100%',
    minWidth: 248,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  toolbar: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    paddingHorizontal: 16,
  },
  toolButton: { borderRadius: 18 },
  dragHint: {
    flex: 1,
    fontFamily: FONT.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  blocksContainer: { marginTop: 16, position: 'relative' },
  /** Blok teks bento: kartu membulat radius 24, bayangan sangat lembut. */
  bodyInput: {
    borderRadius: 24,
    borderWidth: 1,
    elevation: 2,
    fontFamily: FONT.regular,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
    marginHorizontal: 16,
    minHeight: 72,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    textAlignVertical: 'top',
  },
  /** Blok gambar bento membulat, sejajar margin blok teks. */
  imageBlock: { marginBottom: 12, marginHorizontal: 16 },
  blockImage: { borderRadius: 24, height: 260, width: '100%' },
  imageDelete: {
    alignItems: 'center',
    borderRadius: 999,
    elevation: 3,
    height: 32,
    justifyContent: 'center',
    position: 'absolute',
    right: 10,
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    top: 10,
    width: 32,
  },
  imagePlaceholder: {
    borderRadius: 24,
    borderStyle: 'dashed',
    borderWidth: 2,
    height: 260,
  },
  imageBroken: {
    alignItems: 'center',
    borderRadius: 24,
    gap: 8,
    justifyContent: 'center',
    minHeight: 120,
    padding: 16,
  },
  imageBrokenText: { fontFamily: FONT.regular, fontSize: 13, textAlign: 'center' },
  imageBrokenRemove: { fontFamily: FONT.extraBold, fontSize: 13 },
  dragFloat: {
    borderRadius: 24,
    elevation: 8,
    left: 16,
    opacity: 0.95,
    overflow: 'hidden',
    position: 'absolute',
    right: 16,
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
  },
  dropLine: { borderRadius: 2, height: 4, left: 16, position: 'absolute', right: 16 },
  /** Bar aksi bawah: IconChip pastel + PrimaryButton Simpan. */
  editorActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    paddingHorizontal: 16,
  },
  iconButton: { borderRadius: 19 },
  saveWrap: { flex: 1 },
});
