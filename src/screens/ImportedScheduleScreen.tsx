/**
 * Halaman tabel jadwal yang dibagikan (revisi v2.1.3, permintaan arya
 * item 6): tampilkan TABEL LENGKAP satu jadwal yang dibagikan orang
 * lain (hasil impor tautan), beserta tombol unduh PNG dengan ukuran
 * yang bisa diatur.
 *
 * Jujur soal batasnya: ini SALINAN saat tautan dibuat — perubahan
 * pemilik setelah tautan dibuat tidak otomatis muncul di sini.
 * Jadwal ini hanya bisa dilihat, tidak bisa diedit.
 */
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage, useTheme } from '../lib/store';
import { formatDateLong } from '../lib/dates';
import type { ImportedSchedule } from '../types';
import { Card, FONT } from '../components/ui';
import SharedScheduleTable from '../components/SharedScheduleTable';

export default function ImportedScheduleScreen({
  schedule,
}: {
  schedule: ImportedSchedule;
}) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <Card pastel="accent" style={styles.headCard}>
        <Text style={[styles.title, { color: theme.text }]}>{schedule.name}</Text>
        <Text style={[styles.meta, { color: theme.muted }]}>
          {t('imported.meta', {
            sharedBy: schedule.sharedBy,
            date: formatDateLong(schedule.importedAt, language),
          })}
        </Text>
        <Text style={[styles.note, { color: theme.muted }]}>{t('imported.note')}</Text>
      </Card>
      {/* Kartu tabel selalu putih (palet LIGHT_TABLE) supaya tabel dan
          hasil ekspor PNG tetap terbaca di kedua tema. */}
      <View
        style={[
          styles.tableCard,
          { backgroundColor: '#FFFFFF', shadowColor: theme.shadow },
        ]}>
        <SharedScheduleTable
          agenda={schedule.agenda}
          tasks={schedule.tasks}
          title={schedule.name}
          subtitle={t('imported.subtitle', {
            agenda: schedule.agenda.length,
            tasks: schedule.tasks.length,
          })}
        />
      </View>
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  headCard: { marginTop: 8 },
  title: { fontSize: 21, fontFamily: FONT.extraBold, letterSpacing: -0.3 },
  meta: { fontFamily: FONT.regular, fontSize: 13, marginTop: 4 },
  note: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 18, marginTop: 8 },
  tableCard: {
    borderRadius: 26,
    elevation: 2,
    marginTop: 14,
    padding: 16,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
  },
});
