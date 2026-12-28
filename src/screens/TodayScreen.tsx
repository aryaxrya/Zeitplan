import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Bell, CalendarDays, ListChecks } from 'lucide-react-native';
import { FlameIcon, getStreakStage, weekProgress } from '../components/FlameIcon';
import WeatherCard from '../components/WeatherCard';
import {
  NOTIF_CENTER_OPENED_KEY,
  NOTIF_INBOX_DISMISSED_KEY,
  applyInboxDismissal,
  buildNotificationInbox,
  parseInboxDismissal,
  unreadInboxCount,
} from '../lib/notificationInbox';
import { useLanguage, useTheme, useZeitplan } from '../lib/store';
import { agendasToday } from '../lib/agenda';
import { allReminders } from '../lib/reminders';
import { addDaysKey, formatDateLong, todayKey, todayWeekday, timeToMinutes } from '../lib/dates';
import {
  FONT,
  Card,
  CategoryChip,
  CheckBox,
  EmptyState,
  IconChip,
  PriorityBadge,
  ProfilePhoto,
  SectionTitle,
  StrikeText,
  TAB_BAR_CLEARANCE,
  categoryTone,
} from '../components/ui';

/**
 * Beranda (v2.1.8, Soft Pastel Bento): header sapaan terkunci di atas
 * dengan tombol lonceng Pusat Notifikasi di kanan atas, lalu Smart
 * Weather Card, kartu streak pastel, agenda hari ini sebagai kartu
 * pastel per kategori, ringkasan bento (progres minggu + paling
 * mendesak), pengingat, dan tugas hari ini.
 */
export default function TodayScreen({
  onOpenProfile,
  onOpenStreakStats,
  onOpenNotifications,
  onScroll,
}: {
  onOpenProfile: () => void;
  onOpenStreakStats: () => void;
  /** Buka halaman Pusat Notifikasi (ucapan hari penting). */
  onOpenNotifications: () => void;
  /** Sinyal scroll ke Shell untuk navbar interaktif (menyusut saat scroll). */
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}) {
  const { state, streak, showStreakOnHome, toggleTask, account } = useZeitplan();
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  // Badge lonceng (v2.1.9): jumlah item kotak masuk Pusat
  // Notifikasi (pengingat agenda/tugas + ucapan hari penting yang
  // sudah tiba, setelah saringan hapus) yang belum dilihat sejak
  // Pusat Notifikasi terakhir dibuka. Layar ini me-mount ulang tiap
  // tab Beranda dibuka (dan setelah kembali dari Pusat Notifikasi),
  // jadi badge selalu segar tanpa perlu sinyal tambahan.
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.multiGet([NOTIF_CENTER_OPENED_KEY, NOTIF_INBOX_DISMISSED_KEY])
      .then((entries) => {
        if (cancelled) return;
        const rawOpened = entries[0]?.[1];
        const lastOpened = rawOpened ? Number(rawOpened) : null;
        const items = applyInboxDismissal(
          buildNotificationInbox(state.agenda, state.tasks, language),
          parseInboxDismissal(entries[1]?.[1] ?? null),
        );
        setUnreadCount(
          unreadInboxCount(
            items,
            lastOpened !== null && Number.isFinite(lastOpened) ? lastOpened : null,
          ),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [language, state.agenda, state.tasks]);
  const today = todayKey();
  const weekday = todayWeekday();
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  // Agenda hari ini: bertanggal hari ini, atau berulang mingguan di
  // hari ini (pakai helper — filter `a.day === weekday` saja salah,
  // karena agenda bertanggal minggu depan yang harinya sama ikut tampil).
  const todayAgenda = agendasToday(state.agenda).sort(
    (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start),
  );

  const todayTasks = state.tasks.filter((t) => t.deadline === today);
  const doneToday = todayTasks.filter((t) => t.done).length;
  const urgent = [...state.tasks]
    .filter((t) => !t.done)
    .sort((a, b) => (a.deadline + a.time < b.deadline + b.time ? -1 : 1))[0];
  const reminders = allReminders(state.tasks, language).slice(0, 5);
  // "Progres minggu ini" — hanya tugas yang deadline-nya di minggu ini
  // (Senin–Minggu), bukan semua tugas yang pernah ada (bug 2026-12-08:
  // sebelumnya menghitung SELURUH tugas, jadi labelnya menyesatkan).
  const mondayKey = addDaysKey(today, -weekday);
  const sundayKey = addDaysKey(mondayKey, 6);
  const weekTasks = state.tasks.filter(
    (t) => t.deadline >= mondayKey && t.deadline <= sundayKey,
  );
  const weekDone = weekTasks.filter((t) => t.done).length;
  const weekTotal = weekTasks.length;
  const weekPercent = weekTotal === 0 ? 0 : Math.round((weekDone / weekTotal) * 100);

  const stage = getStreakStage(streak, language);
  const wp = weekProgress(streak);

  return (
    <View style={styles.root}>
      {/* Header DIKUNCI (di luar ScrollView): avatar + sapaan tidak
          ikut ke-scroll; avatar bisa ditekan untuk membuka Profil.
          Kanan atas: tombol lonceng Pusat Notifikasi sejajar sapaan
          "Halo", dengan badge ucapan hari penting yang belum dibuka. */}
      <View style={styles.greeting}>
        <TouchableOpacity
          onPress={onOpenProfile}
          accessibilityLabel={t('home.openProfile')}
          accessibilityRole="button">
          <ProfilePhoto photoUri={account?.photoUri} size={56} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={[styles.date, { color: theme.muted }]}>{formatDateLong(today, language)}</Text>
          <Text style={[styles.halo, { color: theme.text }]} numberOfLines={1}>
            {t('home.greeting', { name: state.userName })}
          </Text>
          <Text style={[styles.sub, { color: theme.muted }]}>
            {todayTasks.length === 0
              ? t('home.noTasksTodayHint')
              : t('home.todayProgress', { done: doneToday, total: todayTasks.length })}
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.bellButton,
            {
              backgroundColor: theme.card,
              borderColor: theme.glassBorder,
              shadowColor: theme.shadow,
            },
          ]}
          onPress={onOpenNotifications}
          accessibilityRole="button"
          accessibilityLabel={
            unreadCount > 0
              ? t('notif.badgeLabel', { count: unreadCount })
              : t('notif.openLabel')
          }>
          <Bell size={22} color={theme.text} strokeWidth={2.2} />
          {unreadCount > 0 ? (
            <View style={[styles.bellBadge, { backgroundColor: theme.danger }]}>
              <Text style={styles.bellBadgeText}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}>
        {/* Smart Weather Card — tepat di atas kartu streak. */}
        <WeatherCard />

        {/* Kartu streak pastel bisa DITEKAN → pop-up statistik streak.
            Bisa disembunyikan lewat toggle "Streak di Beranda" di pop-up itu. */}
        {showStreakOnHome ? (
          <TouchableOpacity
            onPress={onOpenStreakStats}
            activeOpacity={0.85}
            accessibilityLabel={t('home.streakStatsLabel')}
            accessibilityRole="button">
            <Card pastel="yellow" style={styles.streakCard}>
              <View style={[styles.streakFlameWrap, { backgroundColor: theme.card }]}>
                <FlameIcon streak={streak} size={40} />
              </View>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={[styles.streakNumber, { color: theme.pastel.yellow.text }]}>
                  {streak === 1 ? t('home.streakDayOne') : t('home.streakDays', { count: streak })}
                </Text>
                <Text style={[styles.streakLabel, { color: theme.pastel.yellow.text }]}>
                  {stage.stage === 0
                    ? t('home.streakStart')
                    : t('home.streakStageLine', { stage: stage.name, week: stage.week })}
                </Text>
                <View style={[styles.streakTrack, { backgroundColor: theme.card }]}>
                  <View
                    style={[
                      styles.streakFill,
                      {
                        width: `${Math.round(wp.progress * 100)}%`,
                        backgroundColor: stage.colors[1],
                      },
                    ]}
                  />
                </View>
              </View>
              <View style={[styles.streakBadge, { backgroundColor: theme.card }]}>
                <FlameIcon streak={streak} size={14} />
                <Text style={[styles.streakBadgeText, { color: theme.pastel.yellow.text }]}>
                  {streak}
                </Text>
              </View>
            </Card>
          </TouchableOpacity>
        ) : null}

        <SectionTitle title={t('home.agendaToday')} />
        {todayAgenda.length === 0 ? (
          <EmptyState
            icon={<CalendarDays size={36} color={theme.accent} />}
            title={t('home.noAgendaToday')}
            subtitle={t('home.noAgendaSubtitle')}
          />
        ) : (
          todayAgenda.map((a) => {
            const tone = categoryTone(a.category, state.customCategories);
            const pastel = theme.pastel[tone];
            const isPast = timeToMinutes(a.end) <= nowMinutes;
            const isNow =
              timeToMinutes(a.start) <= nowMinutes && timeToMinutes(a.end) > nowMinutes;
            return (
              <Card
                key={a.id}
                pastel={tone}
                style={[styles.agendaCard, isPast ? styles.agendaPast : undefined]}>
                <View style={styles.agendaRow}>
                  <View style={[styles.timeChip, { backgroundColor: theme.card }]}>
                    <Text style={[styles.timeChipText, { color: pastel.text }]}>
                      {a.start}–{a.end}
                    </Text>
                  </View>
                  {isNow ? (
                    <View style={[styles.nowBadge, { backgroundColor: theme.accentSolid }]}>
                      <Text style={[styles.nowBadgeText, { color: theme.onAccent }]}>
                        {t('home.now')}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.agendaTitle, { color: pastel.text }]}>{a.title}</Text>
                {a.location ? (
                  <Text style={[styles.agendaMeta, { color: pastel.text }]}>{a.location}</Text>
                ) : null}
                <View style={styles.agendaChipRow}>
                  <CategoryChip category={a.category} />
                </View>
              </Card>
            );
          })
        )}

        {/* Ringkasan bento: progres minggu + tugas hari ini berdampingan. */}
        <SectionTitle title={t('home.summary')} />
        <View style={styles.bentoRow}>
          <Card pastel="green" style={styles.bentoCard}>
            <Text style={[styles.bentoLabel, { color: theme.pastel.green.text }]}>
              {t('home.weekProgress')}
            </Text>
            <Text style={[styles.bentoNumber, { color: theme.pastel.green.text }]}>
              {weekPercent}%
            </Text>
            <View style={[styles.progressBar, { backgroundColor: theme.card }]}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${weekPercent}%`, backgroundColor: theme.success },
                ]}
              />
            </View>
            <Text style={[styles.bentoMeta, { color: theme.pastel.green.text }]}>
              {weekTotal === 0
                ? t('home.noTasksYet')
                : t('home.weekDone', { done: weekDone, total: weekTotal })}
            </Text>
          </Card>
          <Card pastel="blue" style={styles.bentoCard}>
            <Text style={[styles.bentoLabel, { color: theme.pastel.blue.text }]}>
              {t('home.tasksToday')}
            </Text>
            <Text style={[styles.bentoNumber, { color: theme.pastel.blue.text }]}>
              {doneToday}/{todayTasks.length}
            </Text>
            <View style={[styles.progressBar, { backgroundColor: theme.card }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${todayTasks.length === 0 ? 0 : Math.round((doneToday / todayTasks.length) * 100)}%`,
                    backgroundColor: theme.accentSolid,
                  },
                ]}
              />
            </View>
            <Text style={[styles.bentoMeta, { color: theme.pastel.blue.text }]}>
              {todayTasks.length === 0
                ? t('home.todayEmptyShort')
                : doneToday === todayTasks.length
                  ? t('home.allDone')
                  : t('home.remaining', { count: todayTasks.length - doneToday })}
            </Text>
          </Card>
        </View>

        {urgent ? (
          <>
            <SectionTitle title={t('home.mostUrgent')} />
            <Card pastel="pink">
              <View style={styles.taskRow}>
                <CheckBox checked={urgent.done} onPress={() => toggleTask(urgent.id)} />
                <View style={{ flex: 1 }}>
                  <StrikeText
                    struck={urgent.done}
                    style={[
                      styles.taskTitle,
                      { color: theme.pastel.pink.text },
                    ]}>
                    {urgent.title}
                  </StrikeText>
                  <Text style={[styles.taskMeta, { color: theme.pastel.pink.text }]}>
                    {t('home.urgentMeta', {
                      project: urgent.project,
                      date: urgent.deadline,
                      time: urgent.time,
                    })}
                  </Text>
                  <View style={styles.row}>
                    <PriorityBadge priority={urgent.priority} />
                  </View>
                </View>
              </View>
            </Card>
          </>
        ) : null}

        <SectionTitle
          title={t('home.reminders')}
          subtitle={t('home.remindersSubtitle')}
        />
        {reminders.length === 0 ? (
          <EmptyState
            icon={<Bell size={36} color={theme.accent} />}
            title={t('home.noReminders')}
            subtitle={t('home.noRemindersSubtitle')}
          />
        ) : (
          reminders.map((r) => (
            <Card key={`${r.taskId}-${r.label}`} style={styles.reminderCard}>
              <IconChip icon={Bell} tone="purple" size={42} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.reminderTitle, { color: theme.text }]} numberOfLines={1}>
                  {r.taskTitle}
                </Text>
                <Text style={[styles.reminderMeta, { color: theme.muted }]}>
                  {r.label} · {r.whenKey}
                </Text>
              </View>
            </Card>
          ))
        )}

        <SectionTitle title={t('home.tasksToday')} />
        {todayTasks.length === 0 ? (
          <EmptyState
            icon={<ListChecks size={36} color={theme.accent} />}
            title={t('home.todayEmptyTitle')}
            subtitle={t('home.todayEmptySubtitle')}
          />
        ) : (
          todayTasks.map((t) => (
            <Card key={t.id} style={styles.taskCard}>
              <View style={styles.taskRow}>
                <CheckBox checked={t.done} onPress={() => toggleTask(t.id)} />
                <View style={{ flex: 1 }}>
                  <StrikeText
                    struck={t.done}
                    style={[
                      styles.taskTitle,
                      { color: t.done ? theme.muted : theme.text },
                    ]}>
                    {t.title}
                  </StrikeText>
                  <Text style={[styles.taskMeta, { color: theme.muted }]}>
                    {t.project} · {t.time}
                  </Text>
                </View>
                <PriorityBadge priority={t.priority} />
              </View>
            </Card>
          ))
        )}
        {/* Jarak bawah supaya konten paling bawah bisa di-scroll sampai
            kelihatan penuh di atas navbar yang mengambang. */}
        <View style={{ height: TAB_BAR_CLEARANCE }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  scroll: { flex: 1 },
  greeting: { alignItems: 'center', flexDirection: 'row', marginTop: 8 },
  bellButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 2,
    height: 46,
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    width: 46,
  },
  bellBadge: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    minWidth: 20,
    paddingHorizontal: 5,
    paddingVertical: 1,
    position: 'absolute',
    right: -5,
    top: -5,
  },
  bellBadgeText: { color: '#FFFFFF', fontFamily: FONT.extraBold, fontSize: 11 },
  date: { fontFamily: FONT.medium, fontSize: 12 },
  halo: { fontSize: 24, fontFamily: FONT.extraBold, letterSpacing: -0.4 },
  sub: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  streakCard: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 16,
  },
  streakFlameWrap: {
    alignItems: 'center',
    borderRadius: 24,
    height: 68,
    justifyContent: 'center',
    width: 68,
  },
  streakNumber: { fontSize: 22, fontFamily: FONT.extraBold, letterSpacing: -0.3 },
  streakLabel: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, marginTop: 2 },
  streakTrack: {
    borderRadius: 999,
    height: 8,
    marginTop: 10,
    overflow: 'hidden',
  },
  streakFill: { borderRadius: 999, height: 8 },
  streakBadge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 4,
    marginLeft: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  streakBadgeText: { fontFamily: FONT.extraBold },
  agendaCard: { marginBottom: 10 },
  agendaPast: { opacity: 0.55 },
  agendaRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  timeChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  timeChipText: { fontFamily: FONT.bold, fontSize: 12 },
  nowBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  nowBadgeText: { fontFamily: FONT.bold, fontSize: 11 },
  agendaTitle: { fontSize: 16, fontFamily: FONT.extraBold, letterSpacing: -0.2, marginTop: 10 },
  agendaMeta: { fontFamily: FONT.regular, fontSize: 13, marginTop: 3 },
  agendaChipRow: { flexDirection: 'row', marginTop: 10 },
  bentoRow: { flexDirection: 'row', gap: 12 },
  bentoCard: { flex: 1 },
  bentoLabel: { fontFamily: FONT.bold, fontSize: 12 },
  bentoNumber: { fontFamily: FONT.extraBold, fontSize: 30, letterSpacing: -0.6, marginTop: 6 },
  bentoMeta: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, marginTop: 8 },
  progressBar: {
    borderRadius: 999,
    height: 10,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressFill: { borderRadius: 999, height: 10 },
  taskRow: { alignItems: 'center', flexDirection: 'row' },
  taskTitle: { fontSize: 15, fontFamily: FONT.bold },
  taskMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  taskCard: { marginBottom: 10, padding: 16 },
  row: { flexDirection: 'row', marginTop: 8 },
  reminderCard: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 10,
    padding: 14,
  },
  reminderTitle: { fontSize: 14, fontFamily: FONT.bold },
  reminderMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 3 },
});
