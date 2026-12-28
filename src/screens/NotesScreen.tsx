import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LayoutList,
  Lock,
  NotebookPen,
  PanelLeft,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import {
  getSecurityQuestion,
  hashPattern,
  hashSecurityAnswer,
  SECURITY_QUESTIONS,
  verifyPattern,
  verifySecurityAnswer,
} from '../lib/pattern';
import { formatDateShort } from '../lib/dates';
import type { NoteItem } from '../types';
import {
  Card,
  CheckBox,
  EmptyState,
  CenteredModal,
  FONT,
  IconChip,
  PrimaryButton,
  SectionTitle,
  TAB_BAR_CLEARANCE,
} from '../components/ui';
import type { PastelTone } from '../components/ui';
import PatternLock from '../components/PatternLock';

/** Thumbnail foto pertama catatan — foto yang sudah dihapus dari
 *  galeri disembunyikan saja (tidak crash). */
function NotePhotoThumb({ uri }: { uri: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <Image
      source={{ uri }}
      style={styles.notePhoto}
      onError={() => setBroken(true)}
    />
  );
}

type NotesView = 'list' | 'locked' | 'trash';

/** Aksi yang menunggu pola selesai dimasukkan (disimpan di ref
 *  supaya modal pola cukup tahu mode + judulnya). */
type PendingPatternAction =
  | { kind: 'open-note'; note: NoteItem }
  | { kind: 'enter-locked' }
  | { kind: 'lock-selected' };

const DRAWER_WIDTH = Math.round(Dimensions.get('window').width * 0.75);

/** Nada pastel bento yang diputar untuk kartu catatan (v2.1.8). */
const NOTE_TONES: Exclude<PastelTone, 'accent'>[] = [
  'purple',
  'yellow',
  'green',
  'blue',
  'pink',
];

/**
 * Nada pastel DETERMINISTIK dari id catatan (hash sederhana): kartu
 * yang sama selalu berwarna sama di setiap render/urutan, tidak
 * berubah-ubah saat daftar difilter atau diurutkan ulang.
 */
function toneForId(id: string): Exclude<PastelTone, 'accent'> {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return NOTE_TONES[hash % NOTE_TONES.length];
}

/**
 * Catatan ala aplikasi Catatan bawaan Android: grid kartu (judul, cuplikan,
 * tanggal, topik), warna mengikuti tema Zeitplan. Catatan bisa dikunci
 * dengan SATU pola tunggal untuk semua catatan terkunci; catatan yang
 * dihapus masuk ke Sampah (30 hari).
 *
 * Rombakan 2026-12-08:
 * - Sidebar/drawer 3/4 layar (tombol PanelLeft di kanan atas) berisi
 *   "Semua catatan", "Catatan terkunci", dan "Baru dihapus" — Sampah
 *   tidak lagi tampil di halaman utama.
 * - Halaman "Catatan terkunci" sendiri: masuknya meminta pola tunggal
 *   (atau buat pola baru bila belum ada).
 * - Multi-pilih: TEKAN LAMA kartu untuk mulai memilih, lalu ketuk
 *   kartu lain untuk mencentang. Bar mengambang di atas navbar berisi
 *   ikon Kunci / Pin / Hapus untuk semua yang tercentang.
 * - Pencarian + filter topik + thumbnail foto tetap jalan; catatan
 *   terpin tampil paling atas.
 *
 * Mengetik catatan TIDAK di pop-up — tombol "Catatan baru" dan kartu
 * catatan membuka HALAMAN EDITOR SENDIRI (NoteEditorScreen).
 */
export default function NotesScreen({
  onOpenEditor,
  onScroll,
}: {
  onOpenEditor: (note: NoteItem | null) => void;
  /** Sinyal scroll ke Shell untuk navbar interaktif (menyusut saat scroll). */
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}) {
  const {
    state,
    account,
    restoreNote,
    deleteNote,
    deleteNoteForever,
    updateNote,
    setPatternHash,
    setLockPatternHash,
    setLockSecurity,
    t,
    language,
  } = useZeitplan();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [topicFilter, setTopicFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [view, setView] = useState<NotesView>('list');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [patternRequest, setPatternRequest] = useState<{
    mode: 'create' | 'verify';
    title: string;
  } | null>(null);
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());
  const [lockedPageUnlocked, setLockedPageUnlocked] = useState(false);
  const pendingActionRef = useRef<PendingPatternAction | null>(null);
  /**
   * Alur pemulihan pola (revisi 2026-12-08): pop-up "Ambil kata
   * sandi" (jawab pertanyaan keamanan) + halaman "Pilih pertanyaan
   * keamanan" (saat pertama kali membuat pola, atau setelah reset).
   */
  const [securityModal, setSecurityModal] = useState<
    null | { kind: 'recover' } | { kind: 'setup' }
  >(null);
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [securityError, setSecurityError] = useState('');
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(
    SECURITY_QUESTIONS[0].id,
  );
  /** Tawaran satu kali per sesi untuk mengatur pertanyaan keamanan
   *  (bila user lama sudah punya pola tapi belum punya pertanyaan). */
  const recoveryOfferedRef = useRef(false);
  /** 'setup' = setelah pola baru dibuat, lanjut ke halaman pilih
   *  pertanyaan keamanan (dipakai alur reset lewat "Lupa sandi?"). */
  const afterCreateRef = useRef<'setup' | null>(null);

  const selectMode = selectedIds.size > 0;

  // Topik catatan adalah teks bebas pengguna dan tampil apa adanya.
  // Satu-satunya pengecualian: topik bawaan 'Umum' yang tersimpan
  // otomatis oleh store bila topik dikosongkan — hanya tampilannya
  // yang diterjemahkan, nilai tersimpan/perbandingan tidak berubah.
  const topicLabel = (topic: string) =>
    topic === 'Umum' ? t('notes.topic.Umum') : topic;

  // Pertanyaan keamanan bawaan (pattern.ts): yang tersimpan hanya
  // id-nya (q1–q5), jadi tampilannya dipetakan dari id ke kamus.
  const securityQuestionLabel = (id: string, fallback: string) => {
    switch (id) {
      case 'q1':
        return t('notes.securityQuestion.q1');
      case 'q2':
        return t('notes.securityQuestion.q2');
      case 'q3':
        return t('notes.securityQuestion.q3');
      case 'q4':
        return t('notes.securityQuestion.q4');
      case 'q5':
        return t('notes.securityQuestion.q5');
      default:
        return fallback;
    }
  };

  // Tombol kembali Android (revisi v2.1.2): drawer (View biasa, bukan
  // Modal) tidak menutup sendiri saat back ditekan — tutup drawer dulu,
  // lalu batalkan mode multi-pilih bila aktif. Pop-up pola/keamanan
  // memakai CenteredModal dan sudah menangani back sendiri.
  useEffect(() => {
    if (!drawerOpen && !selectMode) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (selectMode) {
        setSelectedIds(new Set());
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [drawerOpen, selectMode]);

  // Pola kunci TUNGGAL: hash di state, dengan `account.patternHash`
  // sebagai cadangan selama masa migrasi (lihat store.tsx).
  const lockHash = state.lockPatternHash ?? account?.patternHash ?? null;

  const activeNotes = useMemo(
    () => state.notes.filter((n) => !n.deletedAt),
    [state.notes],
  );
  const trashNotes = useMemo(
    () => state.notes.filter((n) => n.deletedAt),
    [state.notes],
  );
  const lockedNotes = useMemo(
    () => activeNotes.filter((n) => n.locked),
    [activeNotes],
  );
  // Revisi v2.1.7: catatan terkunci TIDAK tampil di halaman "Semua" —
  // hanya di halaman "Catatan terkunci". Sebelumnya catatan terkunci
  // tetap muncul di "Semua" sebagai kartu "Catatan terkunci".
  const unlockedNotes = useMemo(
    () => activeNotes.filter((n) => !n.locked),
    [activeNotes],
  );

  const topics = useMemo(() => {
    const set = new Set(unlockedNotes.map((n) => n.topic));
    return ['Semua', ...Array.from(set)];
  }, [unlockedNotes]);

  // Bila topik yang sedang difilter sudah tidak ada lagi (semua catatan
  // topik itu dihapus/diubah topiknya), kembalikan ke 'Semua' — kalau
  // tidak, daftar tampil kosong padahal catatan lain masih ada, dan
  // chip topik itu sudah tidak tampil untuk dipilih (bug 2026-12-08).
  useEffect(() => {
    if (topicFilter !== 'Semua' && !topics.includes(topicFilter)) {
      setTopicFilter('Semua');
    }
  }, [topics, topicFilter]);

  /** Pencarian (judul/isi/topik) + filter topik, terpin paling atas. */
  const filterAndSort = (list: NoteItem[], applyTopic: boolean) => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = list.filter((n) => {
      if (applyTopic && topicFilter !== 'Semua' && n.topic !== topicFilter) return false;
      if (q === '') return true;
      // Revisi v2.1.6 (perbaikan crash): field bisa undefined pada data
      // lama / file cadangan yang tidak lengkap — toLowerCase() pada
      // undefined langsung mematikan aplikasi. Pakai '' sebagai gantinya.
      return (
        (n.title ?? '').toLowerCase().includes(q) ||
        (n.body ?? '').toLowerCase().includes(q) ||
        (n.topic ?? '').toLowerCase().includes(q)
      );
    });
    // Stabil: yang terpin ke atas, urutan sisanya tetap seperti semula.
    return [...filtered].sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false));
  };

  const notes = useMemo(
    () => filterAndSort(unlockedNotes, true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unlockedNotes, topicFilter, searchQuery],
  );
  const lockedList = useMemo(
    () => filterAndSort(lockedNotes, false),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lockedNotes, searchQuery],
  );

  // --- Pola tunggal ---
  const requestPattern = (
    mode: 'create' | 'verify',
    title: string,
    action: PendingPatternAction,
  ) => {
    pendingActionRef.current = action;
    setPatternRequest({ mode, title });
  };

  const runPendingAction = () => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (!action) return;
    if (action.kind === 'open-note') {
      setUnlockedIds((s) => new Set(s).add(action.note.id));
      onOpenEditor(action.note);
    } else if (action.kind === 'enter-locked') {
      setLockedPageUnlocked(true);
      setView('locked');
    } else if (action.kind === 'lock-selected') {
      selectedIds.forEach((id) => updateNote(id, { locked: true }));
      setSelectedIds(new Set());
    }
  };

  const onPatternComplete = (dots: number[]) => {
    if (!patternRequest) return;
    if (patternRequest.mode === 'create') {
      // Buat pola TUNGGAL baru: simpan di state (dan di akun sebagai
      // cadangan migrasi). Setelah pola dibuat, user LANGSUNG masuk ke
      // halaman "Pilih pertanyaan keamanan" (bila belum ada pertanyaan
      // yang tersimpan, atau bila pola dibuat ulang lewat "Lupa
      // sandi?") — aksi yang menunggu baru jalan setelah itu.
      const hash = hashPattern(dots);
      setLockPatternHash(hash);
      setPatternHash(hash);
      setPatternRequest(null);
      const needsSetup =
        afterCreateRef.current === 'setup' ||
        !state.lockSecurityQuestionId ||
        !state.lockSecurityAnswerHash;
      afterCreateRef.current = null;
      if (needsSetup) {
        setSelectedQuestionId(state.lockSecurityQuestionId ?? SECURITY_QUESTIONS[0].id);
        setSecurityAnswer('');
        setSecurityError('');
        setSecurityModal({ kind: 'setup' });
        return;
      }
      runPendingAction();
      return;
    }
    if (verifyPattern(dots, lockHash)) {
      setPatternRequest(null);
      runPendingAction();
      // User lama yang sudah punya pola tapi BELUM punya pertanyaan
      // keamanan: tawarkan SATU KALI per sesi untuk mengaturnya.
      if (
        !state.lockSecurityQuestionId ||
        !state.lockSecurityAnswerHash
      ) {
        if (!recoveryOfferedRef.current) {
          recoveryOfferedRef.current = true;
          Alert.alert(
            t('notes.securityOfferTitle'),
            t('notes.securityOfferMessage'),
            [
              { text: t('notes.later'), style: 'cancel' },
              {
                text: t('notes.setupNow'),
                onPress: () => {
                  setSelectedQuestionId(SECURITY_QUESTIONS[0].id);
                  setSecurityAnswer('');
                  setSecurityError('');
                  setSecurityModal({ kind: 'setup' });
                },
              },
            ],
          );
        }
      }
    } else {
      Alert.alert(t('notes.patternWrongTitle'), t('notes.patternWrongMessage'));
    }
  };

  /** "Lupa sandi?" di pop-up pola: masuk ke halaman Ambil kata sandi. */
  const onForgotPassword = () => {
    const q = getSecurityQuestion(state.lockSecurityQuestionId);
    if (!q || !state.lockSecurityAnswerHash) {
      // Jujur: belum ada pertanyaan pemulihan yang diatur, jadi tidak
      // ada yang bisa dijawab — pop-up pola dibiarkan terbuka supaya
      // user bisa mencoba polanya lagi.
      Alert.alert(
        t('notes.noRecoveryTitle'),
        t('notes.noRecoveryMessage'),
      );
      return;
    }
    // Tutup pop-up pola TANPA menghapus aksi yang menunggu (aksi itu
    // tetap jalan setelah pola baru dibuat).
    setPatternRequest(null);
    setSecurityAnswer('');
    setSecurityError('');
    setSecurityModal({ kind: 'recover' });
  };

  /** Jawaban pertanyaan keamanan di halaman "Ambil kata sandi". */
  const submitRecoveryAnswer = () => {
    if (!verifySecurityAnswer(securityAnswer, state.lockSecurityAnswerHash ?? null)) {
      setSecurityError(t('notes.answerMismatch'));
      return;
    }
    setSecurityModal(null);
    setSecurityAnswer('');
    setSecurityError('');
    // Jawaban benar → izinkan membuat pola baru; setelah pola baru
    // dibuat, pilih pertanyaan keamanan lagi, lalu jalankan aksi yang
    // menunggu (pendingActionRef masih terisi dari requestPattern).
    afterCreateRef.current = 'setup';
    requestPattern(
      'create',
      t('notes.createNewPattern'),
      pendingActionRef.current ?? { kind: 'enter-locked' },
    );
  };

  /** Simpan pertanyaan keamanan yang dipilih + jawabannya. */
  const submitSecuritySetup = () => {
    const answer = securityAnswer.trim();
    if (answer.length < 2) {
      setSecurityError(t('notes.answerTooShort'));
      return;
    }
    setLockSecurity(selectedQuestionId, hashSecurityAnswer(answer));
    setSecurityModal(null);
    setSecurityAnswer('');
    setSecurityError('');
    // Aksi yang menunggu (mis. masuk ke Catatan terkunci) jalan
    // setelah pertanyaan tersimpan; bila tidak ada aksi yang menunggu
    // (tawaran satu kali setelah verifikasi), tidak terjadi apa-apa.
    runPendingAction();
  };

  /** Batal di halaman pilih pertanyaan keamanan: pola sudah tersimpan,
   *  jadi aksi yang menunggu tetap dijalankan tanpa pertanyaan. */
  const cancelSecuritySetup = () => {
    setSecurityModal(null);
    setSecurityAnswer('');
    setSecurityError('');
    runPendingAction();
  };

  // --- Navigasi drawer / halaman ---
  const clearSelection = () => setSelectedIds(new Set());

  const goToList = () => {
    setLockedPageUnlocked(false);
    setView('list');
    setDrawerOpen(false);
    clearSelection();
  };

  const goToLockedPage = () => {
    setDrawerOpen(false);
    clearSelection();
    // Bila SUDAH berada di halaman Catatan terkunci, pop-up pola TIDAK
    // BOLEH muncul lagi (bug 2026-12-08) — cukup tutup drawer.
    // Pop-up hanya muncul bila masuk ke halaman Terkunci dari halaman lain.
    if (view === 'locked' && lockedPageUnlocked) return;
    if (!lockHash) {
      requestPattern('create', t('notes.createPattern'), { kind: 'enter-locked' });
      return;
    }
    requestPattern('verify', t('notes.unlockLocked'), { kind: 'enter-locked' });
  };

  const goToTrash = () => {
    setLockedPageUnlocked(false);
    setView('trash');
    setDrawerOpen(false);
    clearSelection();
  };

  // --- Buka catatan ---
  const openNote = (note: NoteItem) => {
    if (selectMode) {
      toggleSelect(note.id);
      return;
    }
    // Di halaman Catatan Terkunci, pola SUDAH diverifikasi saat masuk
    // halaman — ketuk kartu langsung membuka editor tanpa pola lagi.
    // (Bug check 2026-12-08: sebelumnya tiap ketukan di halaman ini
    // tetap meminta pola, padahal halaman itu sendiri hanya bisa
    // dimasuki setelah pola benar.)
    if (note.locked && !unlockedIds.has(note.id) && !(view === 'locked' && lockedPageUnlocked)) {
      requestPattern('verify', t('notes.unlockLocked'), { kind: 'open-note', note });
      return;
    }
    onOpenEditor(note);
  };

  // --- Multi-pilih ---
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const startSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const lockSelected = () => {
    if (selectedIds.size === 0) return;
    if (!lockHash) {
      requestPattern('create', t('notes.createPattern'), { kind: 'lock-selected' });
      return;
    }
    selectedIds.forEach((id) => updateNote(id, { locked: true }));
    clearSelection();
  };

  const pinSelected = () => {
    if (selectedIds.size === 0) return;
    const selected = unlockedNotes.filter((n) => selectedIds.has(n.id));
    const allPinned = selected.length > 0 && selected.every((n) => n.pinned);
    selected.forEach((n) => updateNote(n.id, { pinned: !allPinned }));
    clearSelection();
  };

  const deleteSelected = () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    Alert.alert(
      t('notes.deleteTitle'),
      count === 1
        ? t('notes.deleteSelectedMessageOne')
        : t('notes.deleteSelectedMessage', { count }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            selectedIds.forEach((id) => deleteNote(id));
            clearSelection();
          },
        },
      ],
    );
  };

  const noteCard = (n: NoteItem, inLockedPage = false) => {
    const locked = !!n.locked && !inLockedPage && !unlockedIds.has(n.id);
    const selected = selectedIds.has(n.id);
    const firstPhoto = n.photos?.[0];
    const photoCount = n.photos?.length ?? 0;
    // Kartu pastel bento (v2.1.8): nada stabil dari id catatan, teks
    // selalu `pastel.text` supaya terbaca di mode terang maupun gelap.
    const tone = toneForId(n.id);
    const pastel = theme.pastel[tone];
    return (
      <TouchableOpacity
        key={n.id}
        style={[
          styles.noteCard,
          {
            backgroundColor: pastel.bg,
            // Multi-pilih jelas: border aksen tebal saat terpilih.
            // Ketebalan tetap 2 supaya kartu tidak bergeser.
            borderColor: selected ? theme.accentSolid : 'transparent',
            shadowColor: theme.shadow,
          },
        ]}
        onPress={() => openNote(n)}
        onLongPress={() => startSelect(n.id)}
        delayLongPress={350}
        activeOpacity={0.85}>
        {selectMode ? (
          <View style={styles.checkBadge}>
            <CheckBox checked={selected} onPress={() => toggleSelect(n.id)} size={26} />
          </View>
        ) : n.pinned ? (
          // Penanda pin jelas: lencana lingkaran kartu di sudut kanan
          // atas dengan ikon pin terisi warna teks pastel.
          <View style={[styles.pinBadge, { backgroundColor: theme.card }]}>
            <Pin size={14} color={pastel.text} fill={pastel.text} />
          </View>
        ) : null}
        {locked ? (
          <>
            <IconChip icon={Lock} tone={tone} size={44} />
            <Text
              style={[styles.noteTitle, styles.noteTitleSpaced, { color: pastel.text }]}>
              {t('notes.lockedTitle')}
            </Text>
            <Text style={[styles.noteSnippet, { color: pastel.text, opacity: 0.78 }]}>
              {t('notes.lockedCardHint')}
            </Text>
            <View style={styles.noteFoot}>
              <View style={[styles.topicChip, { backgroundColor: theme.card }]}>
                <Text style={[styles.topicChipText, { color: pastel.text }]} numberOfLines={1}>
                  {topicLabel(n.topic)}
                </Text>
              </View>
              <Text style={[styles.noteMeta, { color: pastel.text, opacity: 0.78 }]}>
                {formatDateShort(n.updatedAt, language)}
              </Text>
            </View>
          </>
        ) : (
          <>
            {firstPhoto ? <NotePhotoThumb uri={firstPhoto} /> : null}
            <Text
              style={[
                styles.noteTitle,
                n.pinned || selectMode ? styles.noteTitleSpaced : undefined,
                { color: pastel.text },
              ]}
              numberOfLines={2}>
              {n.title}
            </Text>
            <Text
              style={[styles.noteSnippet, { color: pastel.text, opacity: 0.78 }]}
              numberOfLines={4}>
              {n.body || t('notes.noBody')}
            </Text>
            <View style={styles.noteFoot}>
              <View style={[styles.topicChip, { backgroundColor: theme.card }]}>
                <Text style={[styles.topicChipText, { color: pastel.text }]} numberOfLines={1}>
                  {topicLabel(n.topic)}
                </Text>
              </View>
              <View style={styles.noteFootIcons}>
                {n.locked ? <Lock size={14} color={pastel.text} /> : null}
              </View>
            </View>
            <Text style={[styles.noteMeta, { color: pastel.text, opacity: 0.78 }]}>
              {formatDateShort(n.updatedAt, language)}
              {photoCount > 1 ? ` · ${t('notes.photoCount', { count: photoCount })}` : ''}
            </Text>
          </>
        )}
      </TouchableOpacity>
    );
  };

  const viewTitle =
    view === 'locked'
      ? t('notes.lockedTitle')
      : view === 'trash'
        ? t('notes.trashTitle')
        : t('tab.notes');
  const viewSubtitle =
    view === 'locked'
      ? t('notes.subtitleLocked')
      : view === 'trash'
        ? t('notes.subtitleTrash')
        : t('notes.subtitleList');

  const drawerItem = (
    label: string,
    icon: React.ComponentProps<typeof IconChip>['icon'],
    tone: PastelTone,
    active: boolean,
    onPress: () => void,
    badge?: string,
  ) => (
    <TouchableOpacity
      style={[
        styles.drawerItem,
        { backgroundColor: active ? theme.accentSolid : theme.chipBg },
      ]}
      onPress={onPress}
      activeOpacity={0.85}>
      <IconChip icon={icon} tone={tone} size={40} />
      <Text
        style={[
          styles.drawerItemText,
          { color: active ? theme.onAccent : theme.text },
        ]}>
        {label}
      </Text>
      {badge ? (
        <View
          style={[
            styles.drawerBadge,
            { backgroundColor: active ? theme.card : theme.accentSoft },
          ]}>
          <Text
            style={[
              styles.drawerBadgeText,
              { color: theme.accent },
            ]}>
            {badge}
          </Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );

  /** Pill halaman (Semua / Terkunci / Sampah): pastel, aktif = aksen.
   *  Handler-nya persis handler drawer yang sama (termasuk pola untuk
   *  halaman terkunci) — ini hanya penyajian visual tambahan. */
  const pagePill = (
    label: string,
    tone: Exclude<PastelTone, 'accent'>,
    active: boolean,
    onPress: () => void,
  ) => (
    <TouchableOpacity
      style={[
        styles.pagePill,
        {
          backgroundColor: active ? theme.accentSolid : theme.pastel[tone].bg,
          shadowColor: theme.shadow,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}>
      <Text
        style={[
          styles.pagePillText,
          { color: active ? theme.onAccent : theme.pastel[tone].text },
        ]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}>
        <SectionTitle
          title={viewTitle}
          subtitle={
            selectMode
              ? selectedIds.size === 1
                ? t('notes.selectedCountOne')
                : t('notes.selectedCount', { count: selectedIds.size })
              : viewSubtitle
          }
          action={
            <View style={styles.headerActions}>
              {selectMode ? (
                <TouchableOpacity
                  style={[styles.iconButton, { backgroundColor: theme.card, borderColor: theme.glassBorder, shadowColor: theme.shadow }]}
                  onPress={clearSelection}
                  accessibilityLabel={t('notes.clearSelectionLabel')}>
                  <X size={18} color={theme.text} />
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={[styles.iconButton, { backgroundColor: theme.card, borderColor: theme.glassBorder, shadowColor: theme.shadow }]}
                onPress={() => setDrawerOpen(true)}
                accessibilityLabel={t('notes.openMenuLabel')}>
                <PanelLeft size={18} color={theme.text} />
              </TouchableOpacity>
            </View>
          }
        />

        {/* Pill halaman: Semua / Catatan terkunci / Sampah. */}
        <View style={styles.pagePillRow}>
          {pagePill(t('notes.all'), 'blue', view === 'list', goToList)}
          {pagePill(t('notes.lockedTitle'), 'purple', view === 'locked', goToLockedPage)}
          {pagePill(t('notes.trashPill'), 'pink', view === 'trash', goToTrash)}
        </View>

        {view === 'trash' ? (
          <>
            <Text style={[styles.trashNote, { color: theme.muted }]}>
              {t('notes.trashNote')}
            </Text>
            {trashNotes.length === 0 ? (
              <EmptyState
                icon={<Trash2 size={36} color={theme.accent} />}
                title={t('notes.trashEmptyTitle')}
                subtitle={t('notes.trashEmptySubtitle')}
              />
            ) : (
              trashNotes.map((n) => {
                const pastel = theme.pastel[toneForId(n.id)];
                const hideLockedDetails = n.locked && !lockedPageUnlocked;
                const trashTitle = hideLockedDetails ? t('notes.lockedTitle') : n.title;
                return (
                <Card key={n.id} pastel={toneForId(n.id)} style={styles.trashCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.noteTitle, { color: pastel.text }]}>{trashTitle}</Text>
                    <Text style={[styles.noteMeta, { color: pastel.text, opacity: 0.78 }]}>
                      {t('notes.deletedMeta', {
                        date: n.deletedAt ? formatDateShort(n.deletedAt, language) : '',
                        topic: hideLockedDetails ? t('notes.lockedTitle') : topicLabel(n.topic),
                      })}
                    </Text>
                  </View>
                  <View style={styles.trashActions}>
                    <TouchableOpacity
                      style={[styles.trashAction, { backgroundColor: theme.card }]}
                      onPress={() => restoreNote(n.id)}>
                      <RotateCcw size={14} color={theme.accent} />
                      <Text style={[styles.trashActionText, { color: theme.accent }]}>{t('notes.restore')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.trashAction, { backgroundColor: theme.card }]}
                      onPress={() =>
                        Alert.alert(
                          t('notes.deleteForeverTitle'),
                          t('notes.deleteForeverMessage', { title: trashTitle }),
                          [
                            { text: t('common.cancel'), style: 'cancel' },
                            {
                              text: t('common.delete'),
                              style: 'destructive',
                              onPress: () => deleteNoteForever(n.id),
                            },
                          ],
                        )
                      }>
                      <Trash2 size={14} color={theme.danger} />
                      <Text style={[styles.trashActionText, { color: theme.danger }]}>{t('common.delete')}</Text>
                    </TouchableOpacity>
                  </View>
                </Card>
                );
              })
            )}
          </>
        ) : view === 'locked' ? (
          <>
            <View style={[styles.searchBox, { backgroundColor: theme.card, borderColor: theme.glassBorder, shadowColor: theme.shadow }]}>
              <Search size={16} color={theme.muted} />
              <TextInput
                style={[styles.searchInput, { color: theme.text }]}
                placeholder={t('notes.searchLockedPlaceholder')}
                placeholderTextColor={theme.muted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>
            {!lockedPageUnlocked ? (
              <EmptyState
                icon={<Lock size={36} color={theme.accent} />}
                title={t('notes.lockedTitle')}
                subtitle={t('notes.lockedOpenHint')}
              />
            ) : lockedList.length === 0 ? (
              <EmptyState
                icon={<Lock size={36} color={theme.accent} />}
                title={t('notes.lockedEmptyTitle')}
                subtitle={t('notes.lockedEmptySubtitle')}
              />
            ) : (
              <View style={styles.grid}>{lockedList.map((n) => noteCard(n, true))}</View>
            )}
          </>
        ) : (
          <>
            {/* Pencarian (judul / isi / topik). */}
            <View style={[styles.searchBox, { backgroundColor: theme.card, borderColor: theme.glassBorder, shadowColor: theme.shadow }]}>
              <Search size={16} color={theme.muted} />
              <TextInput
                style={[styles.searchInput, { color: theme.text }]}
                placeholder={t('notes.searchPlaceholder')}
                placeholderTextColor={theme.muted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery !== '' ? (
                <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel={t('notes.clearSearchLabel')}>
                  <X size={16} color={theme.muted} />
                </TouchableOpacity>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.topicRow}>
              {topics.map((topicName) => {
                const tone = toneForId(topicName);
                const active = topicFilter === topicName;
                return (
                  <TouchableOpacity
                    key={topicName}
                    style={[
                      styles.topicButton,
                      {
                        backgroundColor: active
                          ? theme.accentSolid
                          : theme.pastel[tone].bg,
                      },
                    ]}
                    onPress={() => setTopicFilter(topicName)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}>
                    <Text
                      style={[
                        styles.topicText,
                        { color: active ? theme.onAccent : theme.pastel[tone].text },
                      ]}>
                      {topicName === 'Semua' ? t('notes.all') : topicLabel(topicName)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={{ marginTop: 12 }}>
              <PrimaryButton
                label={t('notes.newNote')}
                icon={<Plus size={18} color={theme.onAccent} />}
                onPress={() => {
                  clearSelection();
                  onOpenEditor(null);
                }}
              />
            </View>

            {notes.length === 0 ? (
              <EmptyState
                icon={<NotebookPen size={36} color={theme.accent} />}
                title={t('notes.emptyTitle')}
                subtitle={
                  searchQuery ? t('notes.emptySearchSubtitle') : t('notes.emptySubtitle')
                }
              />
            ) : (
              <View style={styles.grid}>{notes.map((n) => noteCard(n))}</View>
            )}
          </>
        )}
        {/* Jarak bawah supaya kartu paling bawah bisa di-scroll sampai
            kelihatan penuh di atas navbar yang mengambang; tambah ruang
            saat bar multi-pilih tampil. */}
        <View style={{ height: TAB_BAR_CLEARANCE + (selectMode ? 72 : 0) }} />
      </ScrollView>

      {/* Bar mengambang multi-pilih — DIKUNCI di atas navbar aplikasi
          (bawah = tinggi navbar 72 + jarak bawah navbar 10 + celah 16),
          overlay di atas daftar, bukan di dalam ScrollView. */}
      {selectMode ? (
        <View
          style={[
            styles.floatBar,
            {
              backgroundColor: theme.card,
              borderColor: theme.glassBorder,
              shadowColor: theme.shadow,
              bottom: insets.bottom + 98,
            },
          ]}>
          <TouchableOpacity
            style={styles.floatButton}
            onPress={clearSelection}
            accessibilityLabel={t('notes.clearSelectionLabel')}>
            <X size={20} color={theme.muted} />
          </TouchableOpacity>
          <Text style={[styles.floatCount, { color: theme.text }]}>
            {t('notes.selectedFloat', { count: selectedIds.size })}
          </Text>
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            style={styles.floatButton}
            onPress={lockSelected}
            accessibilityLabel={t('notes.lockSelectedLabel')}>
            <IconChip icon={Lock} tone="purple" size={44} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.floatButton}
            onPress={pinSelected}
            accessibilityLabel={t('notes.pinSelectedLabel')}>
            <IconChip icon={Pin} tone="yellow" size={44} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.floatButton}
            onPress={deleteSelected}
            accessibilityLabel={t('notes.deleteSelectedLabel')}>
            <IconChip icon={Trash2} tone="pink" size={44} />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Sidebar / drawer 3/4 layar dari kiri, dengan scrim di atas daftar. */}
      {drawerOpen ? (
        <View style={styles.drawerOverlay}>
          <TouchableOpacity
            style={styles.scrim}
            activeOpacity={1}
            onPress={() => setDrawerOpen(false)}
            accessibilityLabel={t('notes.closeMenuLabel')}
          />
          <View
            style={[
              styles.drawer,
              {
                backgroundColor: theme.card,
                paddingTop: insets.top + 16,
                shadowColor: theme.shadow,
              },
            ]}>
            <View style={styles.drawerHeader}>
              <IconChip icon={NotebookPen} tone="purple" size={44} />
              <Text style={[styles.drawerTitle, { color: theme.text }]}>{t('tab.notes')}</Text>
              <View style={{ flex: 1 }} />
              <TouchableOpacity
                style={[
                  styles.iconButton,
                  { backgroundColor: theme.chipBg, borderColor: theme.glassBorder },
                ]}
                onPress={() => setDrawerOpen(false)}
                accessibilityLabel={t('notes.closeMenuLabel')}>
                <X size={18} color={theme.text} />
              </TouchableOpacity>
            </View>
            {drawerItem(
              t('notes.allNotes'),
              LayoutList,
              'blue',
              view === 'list',
              goToList,
              unlockedNotes.length > 0 ? String(unlockedNotes.length) : undefined,
            )}
            {drawerItem(
              t('notes.lockedTitle'),
              Lock,
              'purple',
              view === 'locked',
              goToLockedPage,
              lockedNotes.length > 0 ? String(lockedNotes.length) : undefined,
            )}
            {drawerItem(
              t('notes.trashTitle'),
              Trash2,
              'pink',
              view === 'trash',
              goToTrash,
              trashNotes.length > 0 ? String(trashNotes.length) : undefined,
            )}
            <Text style={[styles.drawerHint, { color: theme.muted }]}>
              {t('notes.drawerHint')}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Pola kunci tunggal (buat / verifikasi). */}
      <CenteredModal
        visible={patternRequest !== null}
        onClose={() => {
          pendingActionRef.current = null;
          setPatternRequest(null);
        }}>
        {patternRequest ? (
          <PatternLock
            mode={patternRequest.mode}
            title={patternRequest.title}
            onComplete={onPatternComplete}
            onCancel={() => {
              pendingActionRef.current = null;
              setPatternRequest(null);
            }}
            onForgotPassword={
              patternRequest.mode === 'verify' ? onForgotPassword : undefined
            }
          />
        ) : null}
      </CenteredModal>

      {/* Halaman "Ambil kata sandi": jawab 1 pertanyaan keamanan yang
          sudah dipilih saat membuat pola. Jawaban benar → buat pola baru. */}
      <CenteredModal
        visible={securityModal?.kind === 'recover'}
        onClose={() => {
          setSecurityModal(null);
          setSecurityAnswer('');
          setSecurityError('');
        }}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>{t('notes.recoverTitle')}</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          {t('notes.recoverSubtitle')}
        </Text>
        <Text style={[styles.securityQuestion, { color: theme.text }]}>
          {(() => {
            const question = getSecurityQuestion(state.lockSecurityQuestionId);
            return question ? securityQuestionLabel(question.id, question.text) : '';
          })()}
        </Text>
        <TextInput
          style={[styles.securityInput, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
          placeholder={t('notes.answerPlaceholder')}
          placeholderTextColor={theme.muted}
          value={securityAnswer}
          onChangeText={(v) => {
            setSecurityAnswer(v);
            setSecurityError('');
          }}
          autoCapitalize="none"
        />
        {securityError ? (
          <Text style={[styles.securityError, { color: theme.danger }]}>{securityError}</Text>
        ) : null}
        <View style={styles.securityRow}>
          <TouchableOpacity
            style={[styles.securityButton, { backgroundColor: theme.chipBg }]}
            onPress={() => {
              setSecurityModal(null);
              setSecurityAnswer('');
              setSecurityError('');
            }}>
            <Text style={[styles.securityButtonText, { color: theme.text }]}>{t('common.cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.securityButton, { backgroundColor: theme.accentSolid, flex: 1 }]}
            onPress={submitRecoveryAnswer}>
            <Text style={[styles.securityButtonText, { color: theme.onAccent }]}>{t('notes.checkAnswer')}</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>

      {/* Halaman "Pilih pertanyaan keamanan": 5 pertanyaan dasar, pilih
          SATU lalu isi jawabannya, lalu Simpan. Muncul langsung setelah
          pola baru dibuat, atau saat mengatur pertanyaan untuk pertama kali. */}
      <CenteredModal visible={securityModal?.kind === 'setup'} onClose={cancelSecuritySetup}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>{t('notes.securitySetupTitle')}</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          {t('notes.securitySetupSubtitle')}
        </Text>
        {SECURITY_QUESTIONS.map((q) => {
          const selected = selectedQuestionId === q.id;
          return (
            <TouchableOpacity
              key={q.id}
              style={[
                styles.securityOption,
                {
                  backgroundColor: selected ? theme.accentSoft : theme.inputBg,
                  borderColor: selected ? theme.accentSolid : theme.border,
                },
              ]}
              onPress={() => setSelectedQuestionId(q.id)}>
              <View
                style={[
                  styles.radioDot,
                  {
                    borderColor: selected ? theme.accentSolid : theme.border,
                    backgroundColor: selected ? theme.accentSolid : 'transparent',
                  },
                ]}
              />
              <Text style={[styles.securityOptionText, { color: theme.text }]}>{securityQuestionLabel(q.id, q.text)}</Text>
            </TouchableOpacity>
          );
        })}
        <TextInput
          style={[styles.securityInput, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
          placeholder={t('notes.answerPlaceholder')}
          placeholderTextColor={theme.muted}
          value={securityAnswer}
          onChangeText={(v) => {
            setSecurityAnswer(v);
            setSecurityError('');
          }}
          autoCapitalize="none"
        />
        {securityError ? (
          <Text style={[styles.securityError, { color: theme.danger }]}>{securityError}</Text>
        ) : null}
        <View style={styles.securityRow}>
          <TouchableOpacity
            style={[styles.securityButton, { backgroundColor: theme.chipBg }]}
            onPress={cancelSecuritySetup}>
            <Text style={[styles.securityButtonText, { color: theme.text }]}>{t('common.cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.securityButton, { backgroundColor: theme.accentSolid, flex: 1 }]}
            onPress={submitSecuritySetup}>
            <Text style={[styles.securityButtonText, { color: theme.onAccent }]}>{t('common.save')}</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 2,
    height: 44,
    justifyContent: 'center',
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    width: 44,
  },
  /** Pill halaman Semua / Catatan terkunci / Sampah. */
  pagePillRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  pagePill: {
    alignItems: 'center',
    borderRadius: 999,
    elevation: 2,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 8,
    paddingVertical: 10,
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  pagePillText: { fontFamily: FONT.bold, fontSize: 12, textAlign: 'center' },
  searchBox: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    elevation: 2,
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
  },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 14, paddingVertical: 0 },
  trashNote: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, marginBottom: 4 },
  trashCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    padding: 16,
  },
  trashActions: { flexDirection: 'row', gap: 8 },
  trashAction: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  trashActionText: { fontSize: 12, fontFamily: FONT.bold },
  topicRow: { marginBottom: 4 },
  topicButton: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    marginRight: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  topicText: {
    fontFamily: FONT.bold,
    fontSize: 13,
    lineHeight: 17,
    textAlign: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  noteCard: {
    borderRadius: 26,
    borderWidth: 2,
    elevation: 2,
    gap: 8,
    minHeight: 132,
    padding: 16,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    width: '48%',
  },
  checkBadge: {
    position: 'absolute',
    right: 10,
    top: 10,
    zIndex: 1,
  },
  pinBadge: {
    alignItems: 'center',
    borderRadius: 999,
    elevation: 2,
    height: 28,
    justifyContent: 'center',
    position: 'absolute',
    right: 10,
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    top: 10,
    width: 28,
    zIndex: 1,
  },
  notePhoto: { borderRadius: 18, height: 90, width: '100%' },
  noteTitle: { fontSize: 15, fontFamily: FONT.extraBold, letterSpacing: -0.2 },
  noteTitleSpaced: { paddingRight: 32 },
  noteSnippet: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18 },
  noteFoot: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
    marginTop: 'auto',
  },
  noteFootIcons: { flexDirection: 'row', gap: 6 },
  topicChip: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  topicChipText: { fontFamily: FONT.bold, fontSize: 11, lineHeight: 14 },
  noteMeta: { fontFamily: FONT.regular, fontSize: 11, marginTop: 2 },
  /** Bar mengambang multi-pilih: 1 frame membulat, di atas navbar. */
  floatBar: {
    alignItems: 'center',
    borderRadius: 28,
    borderWidth: 1,
    elevation: 8,
    flexDirection: 'row',
    gap: 8,
    left: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    position: 'absolute',
    right: 16,
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    zIndex: 20,
  },
  floatButton: {
    alignItems: 'center',
    borderRadius: 999,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  floatCount: { fontFamily: FONT.extraBold, fontSize: 13 },
  /** Drawer 3/4 layar dari kiri + scrim semi-transparan. */
  drawerOverlay: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 30,
  },
  scrim: {
    backgroundColor: 'rgba(12,10,40,0.52)',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  drawer: {
    borderBottomRightRadius: 28,
    borderTopRightRadius: 28,
    bottom: 0,
    elevation: 12,
    left: 0,
    paddingHorizontal: 16,
    position: 'absolute',
    shadowOffset: { height: 0, width: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    top: 0,
    width: DRAWER_WIDTH,
  },
  drawerHeader: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 20 },
  drawerTitle: { fontSize: 20, fontFamily: FONT.extraBold, letterSpacing: -0.3 },
  drawerItem: {
    alignItems: 'center',
    borderRadius: 22,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  drawerItemText: { flex: 1, fontSize: 15, fontFamily: FONT.bold },
  drawerBadge: {
    borderRadius: 999,
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  drawerBadgeText: { fontSize: 12, fontFamily: FONT.extraBold, textAlign: 'center' },
  drawerHint: { fontFamily: FONT.regular, fontSize: 12, marginTop: 16 },
  /** Pop-up pemulihan pola (Ambil kata sandi / Pilih pertanyaan). */
  modalTitle: {
    fontSize: 19,
    fontFamily: FONT.extraBold,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  securityQuestion: { fontSize: 16, fontFamily: FONT.extraBold, marginBottom: 12 },
  securityOption: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  radioDot: { borderRadius: 999, borderWidth: 2, height: 18, width: 18 },
  securityOptionText: { flex: 1, fontSize: 14, fontFamily: FONT.bold },
  securityInput: {
    borderRadius: 16,
    borderWidth: 1,
    fontFamily: FONT.regular,
    fontSize: 14,
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  securityError: { fontFamily: FONT.regular, fontSize: 13, marginTop: 8, textAlign: 'center' },
  securityRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  securityButton: {
    alignItems: 'center',
    borderRadius: 16,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  securityButtonText: { fontSize: 14, fontFamily: FONT.extraBold },
});
