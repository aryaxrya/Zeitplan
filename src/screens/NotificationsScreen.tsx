import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Award,
  Baby,
  Bell,
  BookOpen,
  Briefcase,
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
  Moon,
  PartyPopper,
  Shield,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  TreePine,
  Users,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useLanguage, useTheme } from '../lib/store';
import { formatDateLong, todayKey } from '../lib/dates';
import {
  holidayText,
  holidaysOn,
  pastHolidays,
  upcomingHolidays,
} from '../lib/holidays';
import type { HolidayIconKind, HolidayOccurrence } from '../lib/holidays';
import { Card, EmptyState, FONT, SectionTitle, SubPageHeader } from '../components/ui';
import type { PastelTone } from '../components/ui';

/** Kunci timestamp terakhir Pusat Notifikasi dibuka (untuk badge). */
export const NOTIF_CENTER_OPENED_KEY = '@zeitplan/notif-center-opened-at';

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

/** Nada pastel stabil per hari penting (dari id-nya). */
function toneFor(occurrence: HolidayOccurrence): PastelTone {
  let hash = 0;
  for (const ch of occurrence.def.id) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return TONES[hash % TONES.length];
}

/**
 * Pusat Notifikasi (v2.1.8): daftar ucapan hari penting — hari ini
 * (bila ada), yang sudah lewat 30 hari terakhir, dan yang akan
 * datang berikutnya. Membuka halaman ini mengosongkan badge lonceng
 * di Beranda (timestamp terakhir dibuka disimpan lokal).
 */
export default function NotificationsScreen({ onBack }: { onBack: () => void }) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const today = todayKey();
  const todayList = holidaysOn(today);
  const pastList = pastHolidays(today, 30);
  const upcomingList = upcomingHolidays(today, 10);
  const isEmpty =
    todayList.length === 0 && pastList.length === 0 && upcomingList.length === 0;

  useEffect(() => {
    AsyncStorage.setItem(NOTIF_CENTER_OPENED_KEY, String(Date.now())).catch(
      () => undefined,
    );
  }, []);

  const renderItem = (occurrence: HolidayOccurrence) => {
    const text = holidayText(occurrence, language);
    const tone = toneFor(occurrence);
    const pastel = theme.pastel[tone as keyof typeof theme.pastel];
    const Icon = HOLIDAY_ICONS[occurrence.def.icon];
    return (
      <Card
        key={`${occurrence.def.id}-${occurrence.dateKey}`}
        pastel={tone}
        style={styles.itemCard}>
        <View style={[styles.iconWrap, { backgroundColor: theme.card }]}>
          <Icon size={22} color={pastel.text} strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.itemGreeting, { color: pastel.text }]}>
            {text.greeting}
          </Text>
          <Text style={[styles.itemMeta, { color: pastel.text }]}>
            {text.name} · {formatDateLong(occurrence.dateKey, language)}
          </Text>
          <Text style={[styles.itemMessage, { color: pastel.text }]}>
            {text.message}
          </Text>
        </View>
      </Card>
    );
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title={t('notif.title')} onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.subtitle, { color: theme.muted }]}>
          {t('notif.subtitle')}
        </Text>
        {isEmpty ? (
          <EmptyState
            icon={<Bell size={36} color={theme.accent} />}
            title={t('notif.emptyTitle')}
            subtitle={t('notif.emptySubtitle')}
          />
        ) : (
          <>
            {todayList.length > 0 ? (
              <>
                <SectionTitle title={t('notif.today')} />
                {todayList.map(renderItem)}
              </>
            ) : null}
            {upcomingList.length > 0 ? (
              <>
                <SectionTitle title={t('notif.upcoming')} />
                {upcomingList.map(renderItem)}
              </>
            ) : null}
            {pastList.length > 0 ? (
              <>
                <SectionTitle title={t('notif.past')} />
                {pastList.map(renderItem)}
              </>
            ) : null}
          </>
        )}
        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  subtitle: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  itemCard: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
    padding: 16,
  },
  iconWrap: {
    alignItems: 'center',
    borderRadius: 18,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  itemGreeting: { fontFamily: FONT.extraBold, fontSize: 15, letterSpacing: -0.2 },
  itemMeta: { fontFamily: FONT.medium, fontSize: 12, marginTop: 3, opacity: 0.85 },
  itemMessage: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, marginTop: 6 },
});
