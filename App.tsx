import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Dimensions,
  Easing,
  Linking,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  requestNotificationPermission,
  rescheduleAllNotifications,
  setupNotifications,
} from './src/lib/notifications';
import { refreshWidgetData } from './src/lib/widgetData';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { decodeSharedLink } from './src/lib/shareCodec';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ZeitplanProvider, useLanguage, useTheme, useZeitplan } from './src/lib/store';
import type { TranslationKey } from './src/lib/i18n';
import { FONT } from './src/lib/theme';
import { BLUE, AppBackground, OwlAvatar } from './src/components/ui';
import { TabIcon } from './src/components/icons';
import type { TabKey } from './src/components/icons';
import StreakStatsModal from './src/components/StreakStatsModal';
import TodayScreen from './src/screens/TodayScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import TasksScreen from './src/screens/TasksScreen';
import NotesScreen from './src/screens/NotesScreen';
import NoteEditorScreen from './src/screens/NoteEditorScreen';
import type { NoteItem } from './src/types';
import ProfileScreen from './src/screens/ProfileScreen';
import type { ProfilePage } from './src/screens/ProfileScreen';
import LicensesScreen from './src/screens/LicensesScreen';
import LoginScreen from './src/screens/LoginScreen';
import GuestNameScreen from './src/screens/GuestNameScreen';
import ThemeScreen from './src/screens/ThemeScreen';
import AccountScreen from './src/screens/AccountScreen';
import SharingScreen from './src/screens/SharingScreen';
import type { SharingEntryView } from './src/screens/SharingScreen';
import StorageScreen from './src/screens/StorageScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AboutScreen from './src/screens/AboutScreen';
import WidgetScreen from './src/screens/WidgetScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';

// Layar tab di-memo (v2.1.9): perubahan keadaan navbar (menyusut/
// memanjang) me-render ulang Shell, dan tanpa memo layar aktif ikut
// render ulang — di Jadwal itu berat (kalender 13 bulan) sehingga
// frame animasi navbar terlewat dan bar terlihat langsung memendek
// tanpa halus. Props layar tab dibuat stabil (useCallback) di Shell.
const TodayScreenMemo = memo(TodayScreen);
const ScheduleScreenMemo = memo(ScheduleScreen);
const TasksScreenMemo = memo(TasksScreen);
const NotesScreenMemo = memo(NotesScreen);
const ProfileScreenMemo = memo(ProfileScreen);

const TABS: { key: TabKey; labelKey: TranslationKey }[] = [
  { key: 'today', labelKey: 'tab.today' },
  { key: 'schedule', labelKey: 'tab.schedule' },
  { key: 'tasks', labelKey: 'tab.tasks' },
  { key: 'notes', labelKey: 'tab.notes' },
  { key: 'profile', labelKey: 'tab.profile' },
];

type SubPage = ProfilePage | 'licenses' | 'widget' | 'notifications';

const TAB_BAR_PADDING_X = 4;
const TAB_BAR_HEIGHT = 72;
/** Jarak navbar dari tepi kiri/kanan layar. */
const TAB_BAR_MARGIN = 12;
/** Ukuran lingkaran navbar saat menyusut (sama dengan tinggi bar). */
const COLLAPSED_SIZE = TAB_BAR_HEIGHT;
/**
 * Navbar interaktif (v2.1.8, Soft Pastel Bento): bar melayang
 * membulat, tiap tab berisi IKON DI ATAS dan LABEL DI BAWAH ikon.
 * Tab aktif/sedang disorot ditandai chip pastel aksen di belakang
 * IKON saja (lebar TETAP 56px × tinggi 34px), ikon + label berwarna
 * aksen. Perilaku:
 * - Scroll ke bawah di halaman tab mana pun: bar MEMENDEK halus ke
 *   kanan menjadi lingkaran berisi hanya ikon tab aktif. Scroll
 *   kembali ke atas, sampai paling atas, ganti tab, atau ketuk
 *   lingkaran: bar memanjang lagi ke posisi awal.
 * - Tekan-tahan lalu geser di bar: chip sorotan mengikuti jari antar
 *   tab; lepas untuk pindah ke tab yang disorot.
 *
 * LARANGAN KERAS (pelajaran dari crash 2026-12-07 21:39 WITA): jangan
 * pernah menganimasikan properti `width` (JS driver) bersamaan dengan
 * transform native-driver pada node yang sama — React Native melempar
 * "Attempting to run JS driven animation on animated node that has
 * been moved to native" dan aplikasi crash. Rancangan aman di sini:
 * - `width` + `opacity` bar/lingkaran dianimasikan JS driver pada
 *   node container (tanpa transform native di node itu);
 * - chip sorotan hanya `translateX` + `scale` native driver pada
 *   node-nya sendiri (lebar chip TETAP, tidak ada animasi width).
 */
const PILL_WIDTH = 56;
const PILL_HEIGHT = 34;

function Shell() {
  const [tab, setTab] = useState<TabKey>('today');
  const [page, setPage] = useState<SubPage | null>(null);
  // Halaman editor catatan (layar penuh): null = tidak dibuka,
  // { note: null } = catatan baru, { note } = ubah catatan lama.
  const [noteEditor, setNoteEditor] = useState<{ note: NoteItem | null } | null>(null);
  // Pop-up statistik streak (dibuka dari Beranda & Profil).
  const [streakStatsOpen, setStreakStatsOpen] = useState(false);
  // Permintaan filter Tugas dari luar (kartu "tugas selesai" di Profil).
  // PENTING (bug 2026-12-08): permintaan ini HARUS dikonsumsi SEKALI
  // lalu dibersihkan. Sebelumnya ia tidak pernah dibersihkan, dan karena
  // TasksScreen di-unmount tiap kali tab ditinggal lalu di-mount ulang
  // tiap kali tab dibuka, useEffect di TasksScreen menerapkan filter
  // 'selesai' yang sudah basi di SETIAP pembukaan layar Tugas — layar
  // Tugas selalu terbuka di kategori Selesai, bukan Semua.
  const [tasksFilterRequest, setTasksFilterRequest] = useState<{
    filter: 'semua' | 'belum' | 'selesai';
    nonce: number;
  } | null>(null);
  const clearTasksFilterRequest = useCallback(() => setTasksFilterRequest(null), []);
  const [licensesReturn, setLicensesReturn] = useState<SubPage | null>(null);
  const [authStep, setAuthStep] = useState<'login' | 'guest-name'>('login');
  /**
   * Navigasi masuk halaman berbagi jadwal (revisi v2.1.3): tampilan
   * awal mana yang dibuka ('menu' dari Profil, 'mine'/'imported' dari
   * pop-up "Jadwal bersama" di layar Jadwal, 'importedTable' dari deep
   * link). `nonce` dipakai sebagai key supaya SharingScreen me-mount
   * ulang dengan tampilan awal yang baru tiap kali dibuka.
   */
  const [sharingNav, setSharingNav] = useState<{
    view: SharingEntryView;
    importedId?: string;
    nonce: number;
  } | null>(null);
  const insets = useSafeAreaInsets();
  const { theme, isDark, themeColor } = useTheme();
  const { state, loaded, account, authReady, loginGuest, loginGoogle, setNotifPrompted, importSharedSchedule, language, t } = useZeitplan();
  const notifAskedRef = useRef(false);
  /** Ref ke akun terbaru (dibaca handler deep link tanpa re-subscribe). */
  const accountRef = useRef(account);
  accountRef.current = account;
  const loadedRef = useRef(loaded);
  loadedRef.current = loaded;
  const authReadyRef = useRef(authReady);
  authReadyRef.current = authReady;
  /**
   * URL deep link berbagi yang dibuka sebelum data selesai dimuat /
   * sebelum login. URL-nya diantre (belum diimpor) supaya impor tidak
   * tertimpa pemuatan awal atau pergantian akun saat login.
   */
  const pendingSharedUrlsRef = useRef<string[]>([]);
  const initialUrlHandledRef = useRef(false);

  // Tombol kembali Android (revisi v2.1.2): kembali ke lapisan
  // sebelumnya, BUKAN langsung keluar aplikasi. Urutan lapisan:
  // pop-up streak -> editor catatan -> sub-halaman -> tab lain ->
  // Hari Ini (baru di sini back berarti keluar aplikasi).
  // Pop-up CenteredModal sudah menangani back sendiri lewat
  // onRequestClose; lapis streak di sini menjaga bila modal tertinggal.
  // Alur login: dari isi-nama-tamu kembali ke layar login.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!account) {
        if (authStep === 'guest-name') {
          setAuthStep('login');
          return true;
        }
        return false;
      }
      if (streakStatsOpen) {
        setStreakStatsOpen(false);
        return true;
      }
      if (noteEditor) {
        setNoteEditor(null);
        return true;
      }
      if (page) {
        if (page === 'licenses') setPage(licensesReturn);
        else if (page === 'widget') setPage('settings');
        else setPage(null);
        return true;
      }
      if (tab !== 'today') {
        setTab('today');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [account, authStep, streakStatsOpen, noteEditor, page, licensesReturn, tab]);

  // --- Navbar interaktif (v2.1.8): chip sorotan tab aktif, bar
  // menyusut jadi lingkaran saat scroll ke bawah, dan tekan-tahan-
  // geser antar tab. Lihat catatan larangan animasi di konstanta
  // PILL_WIDTH di atas: width/opacity = JS driver di node container,
  // translateX/scale chip = native driver di node chip sendiri.
  const [barWidth, setBarWidth] = useState(
    () => Dimensions.get('window').width - TAB_BAR_MARGIN * 2,
  );
  const tabWidth = barWidth > 0 ? (barWidth - TAB_BAR_PADDING_X * 2) / TABS.length : 0;
  const activeIndex = TABS.findIndex((t) => t.key === tab);
  const pillLeft = useRef(
    new Animated.Value(
      TAB_BAR_PADDING_X +
        Math.max(
          0,
          ((Dimensions.get('window').width - TAB_BAR_MARGIN * 2 - TAB_BAR_PADDING_X * 2) /
            TABS.length -
            PILL_WIDTH) /
            2,
        ),
    ),
  ).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  // Ref untuk PanResponder & handler scroll (dibuat sekali) supaya
  // callback-nya selalu membaca nilai terbaru, bukan render pertama.
  const activeIndexRef = useRef(activeIndex);
  const tabWidthRef = useRef(0);
  const barWidthRef = useRef(0);
  activeIndexRef.current = activeIndex;

  // Keadaan menyusut: 0 = bar penuh, 1 = lingkaran ikon tab aktif.
  const collapse = useRef(new Animated.Value(0)).current;
  const [barCollapsed, setBarCollapsed] = useState(false);
  const barCollapsedRef = useRef(false);
  const setBarCollapsedBoth = useCallback(
    (collapsed: boolean) => {
      if (barCollapsedRef.current === collapsed) return;
      barCollapsedRef.current = collapsed;
      setBarCollapsed(collapsed);
      Animated.timing(collapse, {
        toValue: collapsed ? 1 : 0,
        duration: collapsed ? 300 : 340,
        easing: collapsed ? Easing.out(Easing.cubic) : Easing.out(Easing.back(0.7)),
        // JS driver: yang dianimasikan width + opacity container.
        useNativeDriver: false,
      }).start();
    },
    [collapse],
  );

  // Tab yang sedang disorot saat tekan-tahan-geser (null = tidak geser).
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const highlightIndex = dragIndex ?? activeIndex;

  /** Posisi X chip sorotan untuk slot tab tertentu (dijepit di dalam bar). */
  const pillTargetFor = useCallback((index: number) => {
    const w = tabWidthRef.current;
    const bw = barWidthRef.current;
    if (w <= 0 || bw <= 0) return TAB_BAR_PADDING_X;
    const slotLeft = TAB_BAR_PADDING_X + w * index;
    return Math.max(
      TAB_BAR_PADDING_X,
      Math.min(slotLeft + (w - PILL_WIDTH) / 2, bw - TAB_BAR_PADDING_X - PILL_WIDTH),
    );
  }, []);

  // Chip sorotan meluncur ke tab aktif (hanya translateX, native
  // driver). Saat sedang digeser jari, posisi chip dikendalikan jari.
  useEffect(() => {
    tabWidthRef.current = tabWidth;
    barWidthRef.current = barWidth;
    if (tabWidth <= 0 || dragIndexRef.current !== null) return;
    Animated.spring(pillLeft, {
      toValue: pillTargetFor(activeIndex),
      friction: 9,
      tension: 110,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, tabWidth, barWidth, pillLeft, pillTargetFor]);

  const pressPill = (to: number) => {
    Animated.sequence([
      Animated.timing(pillScale, { toValue: to, duration: 110, useNativeDriver: true }),
      Animated.spring(pillScale, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }),
    ]).start();
  };

  // Sinyal scroll dari ScrollView kelima layar tab (onScroll diteruskan
  // Shell ke tiap layar). Hysteresis: bar hanya menyusut setelah
  // scroll ke bawah >28px dari titik balik arah DAN posisi sudah
  // >90px dari atas; memanjang lagi setelah scroll ke atas >28px atau
  // sampai paling atas (<=8px). Jarak 28px mencegah kedip saat jari
  // ragu-ragu di tengah scroll.
  const lastScrollYRef = useRef(0);
  const scrollAnchorRef = useRef(0);
  const lastScrollDyRef = useRef(0);
  const handleTabScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      const dy = y - lastScrollYRef.current;
      if (dy !== 0) {
        // Arah scroll berbalik: titik ukur jarak dimulai dari sini.
        if (Math.sign(dy) !== Math.sign(lastScrollDyRef.current)) {
          scrollAnchorRef.current = lastScrollYRef.current;
        }
        lastScrollDyRef.current = dy;
      }
      lastScrollYRef.current = y;
      if (y <= 8) {
        scrollAnchorRef.current = y;
        setBarCollapsedBoth(false);
        return;
      }
      const travelled = y - scrollAnchorRef.current;
      if (!barCollapsedRef.current && y > 90 && travelled > 28) {
        scrollAnchorRef.current = y;
        setBarCollapsedBoth(true);
      } else if (barCollapsedRef.current && travelled < -28) {
        scrollAnchorRef.current = y;
        setBarCollapsedBoth(false);
      }
    },
    [setBarCollapsedBoth],
  );

  // Paksa bar memanjang SEKETIKA (v2.1.9): dipakai saat pindah tab /
  // keluar-masuk sub-halaman. Animasi memanjang yang dimulai saat
  // navbar tidak terpasang (sub-halaman tampil) bisa tertinggal di
  // tengah jalan, jadi nilai animasi di-reset langsung ke 0 — navbar
  // yang baru muncul selalu tampil memanjang menampilkan semua tab.
  const expandBarNow = useCallback(() => {
    collapse.stopAnimation();
    collapse.setValue(0);
    barCollapsedRef.current = false;
    setBarCollapsed(false);
    lastScrollYRef.current = 0;
    scrollAnchorRef.current = 0;
    lastScrollDyRef.current = 0;
  }, [collapse]);

  // Ganti tab / buka sub-halaman / editor catatan: bar selalu kembali
  // penuh dan pengukuran scroll di-reset (layar baru mulai dari atas,
  // tidak ada event scroll yang terkirim untuk posisi awalnya).
  useEffect(() => {
    expandBarNow();
  }, [tab, page, noteEditor, expandBarNow]);

  // Callback stabil untuk layar tab (pasangan memo di atas): tanpa ini
  // props berubah tiap render Shell dan memo tidak berguna.
  const openProfileTab = useCallback(() => setTab('profile'), []);
  const openStreakStats = useCallback(() => setStreakStatsOpen(true), []);
  const openNotificationsPage = useCallback(() => setPage('notifications'), []);
  const openSharingFromSchedule = useCallback((view: 'mine' | 'imported') => {
    setSharingNav({ view, nonce: Date.now() });
    setPage('sharing');
  }, []);
  const openNoteEditor = useCallback(
    (note: NoteItem | null) => setNoteEditor({ note }),
    [],
  );
  const openProfilePage = useCallback((p: ProfilePage) => {
    if (p === 'sharing') {
      setSharingNav({ view: 'menu', nonce: Date.now() });
    }
    setPage(p);
  }, []);
  const openTasksDone = useCallback(() => {
    setTasksFilterRequest({ filter: 'selesai', nonce: Date.now() });
    setTab('tasks');
  }, []);
  const openNotesTab = useCallback(() => setTab('notes'), []);

  // Tekan-tahan lalu geser di bar: sorotan mengikuti jari antar tab,
  // lepas untuk pindah ke tab yang disorot. Gerakan harus dominan
  // horizontal supaya scroll vertikal halaman tidak ikut tertangkap;
  // ketukan biasa tetap ditangani TouchableOpacity tiap tab.
  const tabPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, g) =>
        !barCollapsedRef.current &&
        Math.abs(g.dx) > 10 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_e, g) => {
        const w = tabWidthRef.current;
        if (w <= 0) return;
        const fingerX = g.moveX - TAB_BAR_MARGIN;
        const idx = Math.max(
          0,
          Math.min(TABS.length - 1, Math.floor((fingerX - TAB_BAR_PADDING_X) / w)),
        );
        dragIndexRef.current = idx;
        setDragIndex(idx);
        Animated.spring(pillScale, {
          toValue: 1.12,
          friction: 7,
          tension: 140,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderMove: (_e, g) => {
        const w = tabWidthRef.current;
        const bw = barWidthRef.current;
        if (w <= 0 || bw <= 0) return;
        const fingerX = g.moveX - TAB_BAR_MARGIN;
        const idx = Math.max(
          0,
          Math.min(TABS.length - 1, Math.floor((fingerX - TAB_BAR_PADDING_X) / w)),
        );
        if (idx !== dragIndexRef.current) {
          dragIndexRef.current = idx;
          setDragIndex(idx);
        }
        // Chip mengikuti jari persis (dijepit di dalam bar).
        pillLeft.setValue(
          Math.max(
            TAB_BAR_PADDING_X,
            Math.min(fingerX - PILL_WIDTH / 2, bw - TAB_BAR_PADDING_X - PILL_WIDTH),
          ),
        );
      },
      onPanResponderRelease: () => {
        const idx = dragIndexRef.current ?? activeIndexRef.current;
        dragIndexRef.current = null;
        setDragIndex(null);
        Animated.spring(pillScale, {
          toValue: 1,
          friction: 6,
          tension: 120,
          useNativeDriver: true,
        }).start();
        if (idx !== activeIndexRef.current) {
          // Efek chip akan meluncurkannya ke slot tab baru.
          setTab(TABS[idx].key);
        } else {
          Animated.spring(pillLeft, {
            toValue: pillTargetFor(idx),
            friction: 9,
            tension: 110,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        dragIndexRef.current = null;
        setDragIndex(null);
        Animated.spring(pillScale, {
          toValue: 1,
          friction: 6,
          tension: 120,
          useNativeDriver: true,
        }).start();
        Animated.spring(pillLeft, {
          toValue: pillTargetFor(activeIndexRef.current),
          friction: 9,
          tension: 110,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  // Minta izin notifikasi saat user pertama kali masuk beranda — dengan
  // tiga pilihan yang JUJUR (revisi 2026-12-08, permintaan arya):
  // - "Aktifkan notifikasi": minta izin, lalu tandai sudah ditanyakan.
  // - "Nanti saja": tutup prompt HANYA untuk sesi ini (tidak ada yang
  //   disimpan). `notifAskedRef` mencegah prompt muncul berulang dalam
  //   satu sesi yang sama; saat aplikasi dibuka lagi di sesi
  //   berikutnya, prompt MUNCUL LAGI karena `notifPrompted` tetap false.
  // - "Jangan tanyakan lagi": simpan `notifPrompted: true` secara
  //   permanen (perilaku lama) — prompt tidak muncul lagi. Notifikasi
  //   tetap bisa diaktifkan manual dari Pengaturan.
  // Sebelum revisi ini, "Nanti saja" memanggil setNotifPrompted(false)
  // yang tetap menyimpan notifPrompted: true, sehingga prompt tidak
  // pernah muncul lagi — labelnya menyesatkan.
  useEffect(() => {
    if (!authReady || !account || account.notifPrompted || notifAskedRef.current) return;
    notifAskedRef.current = true;
    Alert.alert(
      t('app.notifPromptTitle'),
      t('app.notifPromptBody'),
      [
        {
          text: t('app.notifPromptNever'),
          onPress: () => setNotifPrompted(false),
        },
        {
          text: t('app.notifPromptLater'),
          style: 'cancel',
          // Sengaja TIDAK menyimpan apa-apa: prompt akan muncul lagi
          // saat aplikasi dibuka di sesi berikutnya.
          onPress: () => {},
        },
        {
          text: t('app.notifPromptEnable'),
          onPress: async () => {
            try {
              const status = await requestNotificationPermission();
              setNotifPrompted(status === 'granted');
            } catch {
              setNotifPrompted(false);
            }
          },
        },
      ],
    );
  }, [authReady, account, setNotifPrompted, t]);

  // Setelah LOGIN berhasil, aplikasi HARUS mendarat di beranda (tab
  // Hari Ini), bukan di halaman yang terakhir dibuka. Penyebab bug yang
  // dilaporkan arya (2026-12-07): `page` tidak pernah di-reset saat
  // keluar/masuk akun — bila user keluar dari halaman "Akun &
  // Sinkronisasi" lalu masuk lagi dalam sesi yang sama, `page` masih
  // bernilai 'account' sehingga Shell langsung merender AccountScreen
  // alih-alih beranda. Efek ini mengunci pendaratan ke beranda setiap
  // kali akun berubah dari null menjadi terisi (login Google maupun tamu).
  const prevAccountRef = useRef(account);
  useEffect(() => {
    const prev = prevAccountRef.current;
    prevAccountRef.current = account;
    if (account && !prev) {
      setTab('today');
      setAuthStep('login');
      setPage(null);
    }
  }, [account]);

  /**
   * Deep link berbagi jadwal (revisi v2.1.3): `zeitplan://bagikan?d=...`
   * (dari tombol "Buka di aplikasi" di halaman web /bagikan) maupun
   * tautan web `https://www.zeitplan.my.id/bagikan?d=...` yang dibuka
   * aplikasi. Tautan di-decode & diimpor, lalu langsung dibuka tabelnya.
   * Tautan tidak valid -> Alert jujur, tidak ada yang diimpor.
   * Bila data belum selesai dimuat / belum login, URL diantre dan
   * baru diimpor setelah akun aktif siap — impor sebelum login bisa
   * tertimpa state akun tujuan dan hilang.
   */
  const handleSharedLink = useCallback((url: string) => {
    if (!url.includes('bagikan?d=')) return;
    const decoded = decodeSharedLink(url);
    if (!decoded) {
      Alert.alert(
        t('app.sharedLinkInvalidTitle'),
        t('app.sharedLinkInvalidBody'),
      );
      return;
    }
    if (!loadedRef.current || !authReadyRef.current || !accountRef.current) {
      pendingSharedUrlsRef.current.push(url);
      return;
    }
    const id = importSharedSchedule(decoded, url);
    setSharingNav({ view: 'importedTable', importedId: id, nonce: Date.now() });
    setPage('sharing');
  }, [importSharedSchedule, t]);

  // Proses antrean deep link begitu data + akun siap (termasuk tepat
  // setelah login). Semua tautan yang menunggu diimpor; tabel yang
  // dibuka adalah tautan terakhir.
  useEffect(() => {
    if (!loaded || !authReady || !account) return;
    if (pendingSharedUrlsRef.current.length === 0) return;
    const urls = pendingSharedUrlsRef.current;
    pendingSharedUrlsRef.current = [];
    urls.forEach((url) => handleSharedLink(url));
  }, [loaded, authReady, account, handleSharedLink]);

  useEffect(() => {
    if (!initialUrlHandledRef.current) {
      initialUrlHandledRef.current = true;
      Linking.getInitialURL()
        .then((url) => {
          if (url) handleSharedLink(url);
        })
        .catch(() => undefined);
    }
    const sub = Linking.addEventListener('url', ({ url }) => handleSharedLink(url));
    return () => sub.remove();
  }, [handleSharedLink]);

  // Data widget OTOMATIS ter-update (revisi 2026-12-08, permintaan
  // arya): setiap kali agenda/tugas berubah, tulis ulang widget.json
  // dengan debounce 800ms supaya tidak menulis berlebihan saat
  // perubahan beruntun. Tombol manual "Perbarui data widget" dihapus.
  // Sejak v2.1.8 widget mengikuti tema + bahasa, jadi perubahan
  // warna tema, mode terang/gelap efektif, dan bahasa juga memicu
  // penulisan ulang. Widget native Android sendiri tetap me-refresh
  // tampilannya paling cepat tiap 30 menit (updatePeriodMillis) —
  // itu batas sistem. Kegagalan tulis ditelan diam-diam: widget
  // hanya berfungsi di aplikasi, dan aplikasi tidak boleh crash
  // karenanya.
  useEffect(() => {
    const timer = setTimeout(() => {
      refreshWidgetData(state, language, themeColor, isDark).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [state.agenda, state.tasks, language, themeColor, isDark]);

  // Notifikasi terjadwal NYATA (revisi v2.1.2): jadwalkan ulang
  // pengingat agenda/tugas + ucapan hari penting (v2.1.8) setiap
  // kali datanya berubah (debounce 1 detik) dan saat aplikasi
  // dibuka. Bahasa ikut jadi pemicu supaya judul+isi ucapan hari
  // penting mengikuti bahasa terpilih. Bila izin belum diberikan
  // atau modul tidak ada, fungsi ini diam saja — aplikasi tetap jalan.
  useEffect(() => {
    if (!loaded || !account) return;
    setupNotifications(language);
    const timer = setTimeout(() => {
      rescheduleAllNotifications(state.agenda, state.tasks, language).catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [loaded, account, state.agenda, state.tasks, language]);

  if (!authReady) {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.loading}>
          <OwlAvatar size={72} />
          <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 24 }} />
        </View>
      </AppBackground>
    );
  }

  // Belum login / belum onboarding -> layar masuk.
  if (!account) {
    if (authStep === 'guest-name') {
      return (
        <AppBackground>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <GuestNameScreen
            onSubmit={(name) => {
              loginGuest(name);
              setAuthStep('login');
            }}
          />
        </AppBackground>
      );
    }
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LoginScreen
          onGoogleLogin={(profile) => loginGoogle(profile)}
          onGuest={() => setAuthStep('guest-name')}
        />
      </AppBackground>
    );
  }

  const openLicenses = (from: SubPage | null) => {
    setLicensesReturn(from);
    setPage('licenses');
  };

  if (page === 'licenses') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LicensesScreen onBack={() => setPage(licensesReturn)} />
      </AppBackground>
    );
  }
  if (page === 'theme') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ThemeScreen onBack={() => setPage(null)} />
      </AppBackground>
    );
  }
  if (page === 'account') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AccountScreen onBack={() => setPage(null)} />
      </AppBackground>
    );
  }
  if (page === 'sharing') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SharingScreen
          key={sharingNav?.nonce ?? 'sharing-default'}
          initialView={sharingNav?.view ?? 'menu'}
          initialImportedId={sharingNav?.importedId}
          onBack={() => setPage(null)}
        />
      </AppBackground>
    );
  }
  if (page === 'storage') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <StorageScreen onBack={() => setPage(null)} />
      </AppBackground>
    );
  }
  if (page === 'settings') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SettingsScreen
          onBack={() => setPage(null)}
          onOpenWidget={() => setPage('widget')}
        />
      </AppBackground>
    );
  }
  if (page === 'widget') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <WidgetScreen onBack={() => setPage('settings')} />
      </AppBackground>
    );
  }
  if (page === 'about') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AboutScreen onBack={() => setPage(null)} onOpenLicenses={() => openLicenses('about')} />
      </AppBackground>
    );
  }
  if (page === 'notifications') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <NotificationsScreen onBack={() => setPage(null)} />
      </AppBackground>
    );
  }

  // Halaman editor catatan (layar penuh, bukan pop-up).
  if (noteEditor) {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <NoteEditorScreen note={noteEditor.note} onBack={() => setNoteEditor(null)} />
      </AppBackground>
    );
  }

  // Beranda utama: TIDAK ADA lagi bar atas global (logo + tanggal +
  // badge versi + tombol gear) — isinya menduplikasi layar Hari Ini.
  // Jarak aman dari status bar diatur di sini (insets.top).
  return (
    <AppBackground>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.content, { paddingTop: insets.top + 10 }]}>
        {tab === 'today' ? (
          <TodayScreenMemo
            onOpenProfile={openProfileTab}
            onOpenStreakStats={openStreakStats}
            onOpenNotifications={openNotificationsPage}
            onScroll={handleTabScroll}
          />
        ) : null}
        {tab === 'schedule' ? (
          <ScheduleScreenMemo
            onScroll={handleTabScroll}
            onOpenSharing={openSharingFromSchedule}
          />
        ) : null}
        {tab === 'tasks' ? (
          <TasksScreenMemo
            onScroll={handleTabScroll}
            filterRequest={tasksFilterRequest}
            onFilterRequestConsumed={clearTasksFilterRequest}
          />
        ) : null}
        {tab === 'notes' ? (
          <NotesScreenMemo onScroll={handleTabScroll} onOpenEditor={openNoteEditor} />
        ) : null}
        {tab === 'profile' ? (
          <ProfileScreenMemo
            onScroll={handleTabScroll}
            onOpenPage={openProfilePage}
            onOpenStreakStats={openStreakStats}
            onOpenTasksDone={openTasksDone}
            onOpenNotes={openNotesTab}
          />
        ) : null}
      </View>

      {/* Pop-up statistik streak (di atas semua tab). */}
      <StreakStatsModal visible={streakStatsOpen} onClose={() => setStreakStatsOpen(false)} />

      {/* Navbar interaktif (v2.1.8): bar melayang membulat yang
          memendek ke kanan menjadi lingkaran ikon tab aktif saat
          halaman di-scroll ke bawah, dan memanjang lagi saat scroll
          ke atas / ketuk lingkaran. Width + opacity dianimasikan JS
          driver pada container ini; chip sorotan di dalamnya hanya
          transform native driver (larangan crash 2026-12-07). */}
      <View
        style={[styles.tabBarWrap, { bottom: insets.bottom + 10 }]}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) setBarWidth(w);
        }}>
        <Animated.View
          style={[
            styles.tabBar,
            {
              backgroundColor: theme.tabBar,
              borderColor: theme.glassBorder,
              shadowColor: theme.shadow,
              width: collapse.interpolate({
                inputRange: [0, 1],
                outputRange: [barWidth, COLLAPSED_SIZE],
                extrapolate: 'clamp',
              }),
            },
          ]}
          {...tabPanResponder.panHandlers}>
          {/* Baris tab: lebar TETAP selebar bar penuh dan menempel ke
              kanan, jadi saat bar menyusut tab terpotong dari kiri
              (efek memendek ke kanan) tanpa ikon/label ikut gepeng. */}
          <Animated.View
            style={[
              styles.tabRow,
              {
                width: barWidth,
                opacity: collapse.interpolate({
                  inputRange: [0, 0.55],
                  outputRange: [1, 0],
                  extrapolate: 'clamp',
                }),
              },
            ]}
            pointerEvents={barCollapsed ? 'none' : 'auto'}>
            {/* Chip pastel aksen di belakang ikon tab aktif/disorot —
                hanya translateX + scale (native driver), lebar tetap. */}
            {tabWidth > 0 ? (
              <Animated.View
                style={[
                  styles.tabPill,
                  {
                    backgroundColor: theme.accentSoft,
                    transform: [{ translateX: pillLeft }, { scale: pillScale }],
                  },
                ]}
              />
            ) : null}
            {TABS.map((tabItem, index) => {
              const highlighted = index === highlightIndex;
              const color = highlighted ? theme.accent : theme.inactive;
              return (
                <TouchableOpacity
                  key={tabItem.key}
                  style={styles.tabButton}
                  onPress={() => setTab(tabItem.key)}
                  onPressIn={() => pressPill(1.06)}
                  accessibilityLabel={t(tabItem.labelKey)}
                  accessibilityState={{ selected: tab === tabItem.key }}
                  accessibilityRole="tab">
                  {/* Ikon di atas, label di bawah ikon (layout vertikal) */}
                  <View style={styles.tabIconWrap}>
                    <TabIcon tab={tabItem.key} size={22} color={color} active={highlighted} />
                  </View>
                  <Text
                    style={[
                      styles.tabLabel,
                      { color },
                      highlighted ? styles.tabLabelActive : undefined,
                    ]}
                    numberOfLines={1}>
                    {t(tabItem.labelKey)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </Animated.View>

          {/* Lingkaran hasil menyusut: hanya ikon tab aktif di atas
              chip pastel aksen. Ketuk untuk memanjangkan lagi. */}
          <Animated.View
            style={[
              styles.collapsedCircle,
              {
                opacity: collapse.interpolate({
                  inputRange: [0.55, 1],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
              },
            ]}
            pointerEvents={barCollapsed ? 'auto' : 'none'}>
            <TouchableOpacity
              style={styles.collapsedButton}
              onPress={() => setBarCollapsedBoth(false)}
              accessibilityLabel={t('app.expandNav')}
              accessibilityRole="button">
              <View style={[styles.collapsedChip, { backgroundColor: theme.accentSoft }]}>
                <TabIcon tab={tab} size={24} color={theme.accent} active />
              </View>
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </View>
    </AppBackground>
  );
}

/**
 * ErrorBoundary menerima bahasa dari store: pembungkus ini berada DI
 * DALAM ZeitplanProvider (tempat bahasa tersimpan dibaca) tetapi DI
 * LUAR Shell, jadi error render Shell tetap tertangkap dan layar
 * pemulihannya tampil dalam bahasa terpilih.
 */
function LocalizedErrorBoundary({ children }: { children: React.ReactNode }) {
  const { language } = useLanguage();
  return <ErrorBoundary language={language}>{children}</ErrorBoundary>;
}

/**
 * Overlay splash animasi halus (v2.1.8): setelah font siap, logo
 * burung hantu muncul dengan fade + scale lembut di atas latar yang
 * sama persis dengan splash native (assets/splash.png), lalu overlay
 * memudar dan dilepas. Total tampil ±1 detik (< 3 detik), sekali per
 * peluncuran. pointerEvents="none" sepanjang animasi, jadi overlay
 * tidak pernah menghalangi sentuhan — layar di bawahnya (login /
 * beranda) sudah hidup sejak awal.
 */
function SplashOverlay({ onDone }: { onDone: () => void }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.88)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 350,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(300),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 400,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    animation.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => animation.stop();
  }, [logoOpacity, logoScale, opacity, onDone]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.splashOverlay, { opacity }]}>
      <LinearGradient
        colors={['#EAF3FE', '#D6E7FF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.splashGradient}>
        <Animated.View
          style={{
            alignItems: 'center',
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          }}>
          <OwlAvatar size={132} />
          <Text style={styles.splashWordmark}>Zeitplan</Text>
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}

export default function App() {
  // Pasang handler + channel notifikasi sekali saat startup (revisi
  // v2.1.2). Aman di lingkungan tanpa modul native: bila modul native tidak ada, setup diam saja.
  useEffect(() => {
    setupNotifications();
  }, []);

  // Muat Inter dulu; jangan render teks aplikasi sebelum
  // font siap, supaya tidak ada teks yang sempat tampil dengan font sistem.
  // Kalau pemuatan font gagal (seharusnya tidak terjadi karena font
  // terbundel lokal), lanjutkan saja agar aplikasi tidak macet di layar muat.
  const [fontsLoaded, fontError] = useFonts({
    [FONT.regular]: Inter_400Regular,
    [FONT.medium]: Inter_500Medium,
    [FONT.semiBold]: Inter_600SemiBold,
    [FONT.bold]: Inter_700Bold,
    [FONT.extraBold]: Inter_800ExtraBold,
  });

  // Overlay splash animasi sekali per peluncuran (v2.1.8); dilepas
  // dari tree setelah memudar. State di sini (bukan di Shell) supaya
  // tetap tampil mulus apa pun keadaan login/muat di bawahnya.
  const [splashVisible, setSplashVisible] = useState(true);
  const hideSplash = useCallback(() => setSplashVisible(false), []);

  if (!fontsLoaded && !fontError) {
    return (
      <SafeAreaProvider>
        <LinearGradient
          colors={['#EAF3FE', '#D6E7FF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.loading}>
          <OwlAvatar size={96} />
          <ActivityIndicator size="large" color={BLUE} style={{ marginTop: 24 }} />
        </LinearGradient>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ZeitplanProvider>
        {/* Error Boundary (revisi v2.1.6): error render di layar mana
            pun ditangkap di sini dan menampilkan layar pemulihan,
            bukan mematikan aplikasi ("Zeitplan telah berhenti"). */}
        <LocalizedErrorBoundary>
          <Shell />
        </LocalizedErrorBoundary>
      </ZeitplanProvider>
      {splashVisible ? <SplashOverlay onDone={hideSplash} /> : null}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  splashOverlay: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 50,
  },
  splashGradient: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  splashWordmark: {
    color: '#14337F',
    fontFamily: FONT.extraBold,
    fontSize: 28,
    letterSpacing: 0.4,
    marginTop: 18,
  },
  content: { flex: 1 },
  tabBarWrap: {
    // Navbar MENGAMBANG: dikunci posisinya dengan position absolute di
    // bawah layar, di ATAS konten — konten boleh di-scroll dan LEWAT
    // DI BELAKANG navbar. alignItems flex-end membuat bar menyusut
    // KE KANAN (tepi kanan tetap, tepi kiri yang bergerak).
    alignItems: 'flex-end',
    backgroundColor: 'transparent',
    bottom: 0,
    left: TAB_BAR_MARGIN,
    position: 'absolute',
    right: TAB_BAR_MARGIN,
    zIndex: 10,
  },
  tabBar: {
    borderRadius: TAB_BAR_HEIGHT / 2,
    borderWidth: 1,
    elevation: 10,
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    // Baris tab menempel ke kanan saat lebar menyusut.
    justifyContent: 'flex-end',
    overflow: 'hidden',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
  },
  tabRow: {
    alignItems: 'center',
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    paddingHorizontal: TAB_BAR_PADDING_X,
    paddingVertical: 8,
  },
  tabPill: {
    borderRadius: PILL_HEIGHT / 2,
    height: PILL_HEIGHT,
    left: 0,
    position: 'absolute',
    // Chip setinggi area ikon: top = padding vertikal baris tab.
    top: 8,
    width: PILL_WIDTH,
  },
  tabButton: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'column',
    gap: 2,
    justifyContent: 'center',
    zIndex: 1,
  },
  tabIconWrap: {
    alignItems: 'center',
    height: PILL_HEIGHT,
    justifyContent: 'center',
    width: PILL_WIDTH,
  },
  tabLabel: { fontSize: 11, fontFamily: FONT.medium, lineHeight: 14 },
  tabLabelActive: { fontFamily: FONT.extraBold },
  collapsedCircle: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    position: 'absolute',
    right: 0,
    top: 0,
    width: COLLAPSED_SIZE,
  },
  collapsedButton: {
    alignItems: 'center',
    height: COLLAPSED_SIZE,
    justifyContent: 'center',
    width: COLLAPSED_SIZE,
  },
  collapsedChip: {
    alignItems: 'center',
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
});
