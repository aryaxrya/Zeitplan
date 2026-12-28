import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Award,
  Baby,
  Bell,
  BookOpen,
  Briefcase,
  CalendarDays,
  Church,
  Cross,
  Droplets,
  Earth,
  Flag,
  Flower2,
  Gift,
  GraduationCap,
  Handshake,
  Heart,
  HeartPulse,
  Landmark,
  Leaf,
  ListChecks,
  Moon,
  PartyPopper,
  Shield,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Trash2,
  TreePine,
  Users,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useLanguage, useTheme, useZeitplan } from '../lib/store';
import { formatDateLong, pad, toKey } from '../lib/dates';
import type { HolidayIconKind } from '../lib/holidays';
import {
  NOTIF_CENTER_OPENED_KEY,
  NOTIF_INBOX_DISMISSED_KEY,
  applyInboxDismissal,
  buildNotificationInbox,
  parseInboxDismissal,
  pruneInboxDismissal,
} from '../lib/notificationInbox';
import type { InboxDismissal, InboxItem } from '../lib/notificationInbox';
import { Card, EmptyState, FONT, SubPageHeader } from '../components/ui';
import type { PastelTone } from '../components/ui';

const HOLIDAY_ICONS: Record<HolidayIconKind, LucideIcon> = {
  sparkles: Sparkles,
  flower: Flower2,
  droplets: Droplets,
  heartPulse: HeartPulse,
  book: BookOpen,
  earth: Earth,
  briefcase: Briefcase,
  graduation: GraduationCap,
  sunrise: Sunrise,
  landmark: Landmark,
  leaf: Leaf,
  baby: Baby,
  tree: TreePine,
  flag: Flag,
  shield: Shield,
  users: Users,
  award: Award,
  heart: Heart,
  gift: Gift,
  moon: Moon,
  party: PartyPopper,
  star: Star,
  cross: Cross,
  church: Church,
  sun: Sun,
  handshake: Handshake,
};

const TONES: PastelTone[] = ['purple', 'yellow', 'green', 'blue', 'pink'];

/** Nada pastel stabil per item (dari id-nya). */
function toneFor(item: InboxItem): PastelTone {
  if (item.kind === 'agenda') return 'blue';
  if (item.kind === 'task') return 'pink';
  let hash = 0;
  for (const ch of item.id) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return TONES[hash % TONES.length];
}

function iconFor(item: InboxItem): LucideIcon {
  if (item.kind === 'agenda') return CalendarDays;
  if (item.kind === 'task') return ListChecks;
  return item.holidayIcon ? HOLIDAY_ICONS[item.holidayIcon] : Bell;
}

/**
 * Satu baris kotak masuk yang bisa di-swipe kiri/kanan untuk
 * dihapus. PanResponder hanya mengklaim gestur horizontal yang
 * jelas (dx dominan), jadi scroll vertikal daftar tidak terganggu;
 * selama swipe berlangsung scroll daftar dimatikan sesaat.
 */
function SwipeableRow({
  item,
  meta,
  deleteLabel,
  onDismiss,
  onSwipeActiveChange,
}: {
  item: InboxItem;
  meta: string;
  deleteLabel: string;
  onDismiss: (item: InboxItem) => void;
  onSwipeActiveChange: (active: boolean) => void;
}) {
  const { theme } = useTheme();
  const translateX = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(360);
  const dismissedRef = useRef(false);
  const tone = toneFor(item);
  const pastel = theme.pastel[tone as keyof typeof theme.pastel];
  const Icon = iconFor(item);

  const finishDismiss = useCallback(
    (direction: 1 | -1) => {
      if (dismissedRef.current) return;
      dismissedRef.current = true;
      Animated.timing(translateX, {
        toValue: direction * (widthRef.current + 40),
        duration: 180,
        useNativeDriver: true,
      }).start(() => onDismiss(item));
    },
    [item, onDismiss, translateX],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
        onPanResponderGrant: () => onSwipeActiveChange(true),
        onPanResponderMove: (_e, g) => translateX.setValue(g.dx),
        onPanResponderRelease: (_e, g) => {
          onSwipeActiveChange(false);
          if (Math.abs(g.dx) > 96 || Math.abs(g.vx) > 0.7) {
            finishDismiss(g.dx >= 0 ? 1 : -1);
          } else {
            Animated.spring(translateX, {
              toValue: 0,
              useNativeDriver: true,
              bounciness: 4,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          onSwipeActiveChange(false);
          Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [finishDismiss, onSwipeActiveChange, translateX],
  );

  return (
    <View
      style={styles.rowWrap}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}>
      <View
        style={[styles.deleteBackdrop, { backgroundColor: theme.danger }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Trash2 size={22} color="#FFFFFF" strokeWidth={2.2} />
        <Trash2 size={22} color="#FFFFFF" strokeWidth={2.2} />
      </View>
      <Animated.View
        style={{ transform: [{ translateX }] }}
        {...panResponder.panHandlers}>
        <Card pastel={tone} style={styles.itemCard}>
          <View style={[styles.iconWrap, { backgroundColor: theme.card }]}>
            <Icon size={22} color={pastel.text} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemTitle, { color: pastel.text }]}>{item.title}</Text>
            <Text style={[styles.itemMeta, { color: pastel.text }]}>{meta}</Text>
            <Text style={[styles.itemBody, { color: pastel.text }]}>{item.body}</Text>
          </View>
          <TouchableOpacity
            onPress={() => finishDismiss(-1)}
            accessibilityRole="button"
            accessibilityLabel={deleteLabel}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.trashButton}>
            <Trash2 size={18} color={pastel.text} strokeWidth={2.2} />
          </TouchableOpacity>
        </Card>
      </Animated.View>
    </View>
  );
}

/**
 * Pusat Notifikasi (v2.1.9): kotak masuk riwayat notifikasi yang
 * sudah terjadi — pengingat agenda, pengingat tugas, dan ucapan
 * hari penting (baru tampil pada hari H setelah pukul 07.00) —
 * 30 hari terakhir, terbaru paling atas. Item bisa dihapus
 * satu-satu dengan swipe kiri/kanan (atau tombol tong sampah) dan
 * semuanya sekaligus lewat tombol "Hapus semua"; penghapusan
 * bertahan lewat AsyncStorage. Membuka halaman ini mengosongkan
 * badge lonceng di Beranda.
 */
export default function NotificationsScreen({ onBack }: { onBack: () => void }) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { state } = useZeitplan();
  const [dismissal, setDismissal] = useState<InboxDismissal | null>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);

  useEffect(() => {
    AsyncStorage.setItem(NOTIF_CENTER_OPENED_KEY, String(Date.now())).catch(
      () => undefined,
    );
    let cancelled = false;
    AsyncStorage.getItem(NOTIF_INBOX_DISMISSED_KEY)
      .then((raw) => {
        if (cancelled) return;
        const pruned = pruneInboxDismissal(parseInboxDismissal(raw));
        setDismissal(pruned);
        AsyncStorage.setItem(
          NOTIF_INBOX_DISMISSED_KEY,
          JSON.stringify(pruned),
        ).catch(() => undefined);
      })
      .catch(() => {
        if (!cancelled) setDismissal({ dismissedIds: [], clearedBefore: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persistDismissal = useCallback((next: InboxDismissal) => {
    setDismissal(next);
    AsyncStorage.setItem(NOTIF_INBOX_DISMISSED_KEY, JSON.stringify(next)).catch(
      () => undefined,
    );
  }, []);

  const items = useMemo(() => {
    if (!dismissal) return [];
    return applyInboxDismissal(
      buildNotificationInbox(state.agenda, state.tasks, language),
      dismissal,
    );
  }, [dismissal, language, state.agenda, state.tasks]);

  const dismissItem = useCallback(
    (item: InboxItem) => {
      if (!dismissal) return;
      persistDismissal(
        pruneInboxDismissal({
          ...dismissal,
          dismissedIds: [...dismissal.dismissedIds, item.id],
        }),
      );
    },
    [dismissal, persistDismissal],
  );

  // Stabil: PanResponder baris dibuat dari callback ini; bila berubah
  // tiap render, responder dibuat ulang di tengah swipe dan dx-nya
  // reset sehingga kartu melompat kembali.
  const handleSwipeActiveChange = useCallback((active: boolean) => {
    setScrollEnabled(!active);
  }, []);

  const confirmDeleteAll = useCallback(() => {
    Alert.alert(t('notif.deleteAllTitle'), t('notif.deleteAllMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('notif.deleteAll'),
        style: 'destructive',
        onPress: () =>
          persistDismissal({ dismissedIds: [], clearedBefore: Date.now() }),
      },
    ]);
  }, [persistDismissal, t]);

  const metaFor = (item: InboxItem) => {
    const when = new Date(item.time);
    return `${formatDateLong(toKey(when), language)} · ${pad(when.getHours())}:${pad(
      when.getMinutes(),
    )}`;
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title={t('notif.title')} onBack={onBack} />
      <View style={styles.headerRow}>
        <Text style={[styles.subtitle, { color: theme.muted }]}>
          {t('notif.subtitle')}
        </Text>
        {items.length > 0 ? (
          <TouchableOpacity
            onPress={confirmDeleteAll}
            accessibilityRole="button"
            accessibilityLabel={t('notif.deleteAll')}
            style={[styles.deleteAllButton, { backgroundColor: theme.pastel.pink.bg }]}>
            <Trash2 size={16} color={theme.danger} strokeWidth={2.2} />
            <Text style={[styles.deleteAllText, { color: theme.danger }]}>
              {t('notif.deleteAll')}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        scrollEnabled={scrollEnabled}>
        {dismissal !== null && items.length === 0 ? (
          <EmptyState
            icon={<Bell size={36} color={theme.accent} />}
            title={t('notif.emptyTitle')}
            subtitle={t('notif.emptySubtitle')}
          />
        ) : (
          items.map((item) => (
            <SwipeableRow
              key={item.id}
              item={item}
              meta={metaFor(item)}
              deleteLabel={t('notif.deleteItem')}
              onDismiss={dismissItem}
              onSwipeActiveChange={handleSwipeActiveChange}
            />
          ))
        )}
        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  headerRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
  },
  subtitle: { flex: 1, fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  deleteAllButton: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  deleteAllText: { fontFamily: FONT.bold, fontSize: 13 },
  rowWrap: { marginBottom: 10 },
  deleteBackdrop: {
    alignItems: 'center',
    borderRadius: 26,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: 0,
    paddingHorizontal: 22,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  itemCard: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 0,
    padding: 16,
  },
  iconWrap: {
    alignItems: 'center',
    borderRadius: 18,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  itemTitle: { fontFamily: FONT.extraBold, fontSize: 15, letterSpacing: -0.2 },
  itemMeta: { fontFamily: FONT.medium, fontSize: 12, marginTop: 3, opacity: 0.85 },
  itemBody: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, marginTop: 6 },
  trashButton: { padding: 4 },
});
