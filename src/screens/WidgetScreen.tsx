import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Info, LayoutGrid } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLanguage, useTheme, useZeitplan } from '../lib/store';
import { Card, FONT, IconChip, SubPageHeader } from '../components/ui';
import { getWidgetPreview } from '../lib/widgetData';

/**
 * Pengaturan widget layar beranda Android.
 *
 * Menampilkan pratinjau widget (tampilan yang sama dengan widget asli:
 * kartu gradasi mengikuti tema aplikasi + pill tanggal + sampai 3
 * acara bertitik warna kategori) dan langkah menambahkannya.
 *
 * Data widget ditulis OTOMATIS setiap kali agenda/tugas berubah
 * (efek di Shell App.tsx, debounce 800ms) — tombol manual
 * "Perbarui data widget" dihapus atas permintaan arya (2026-12-08).
 *
 * Halaman ini belum di-wire ke Pengaturan / app.json — induk yang
 * mendaftarkan plugin dan navigasinya.
 */
export default function WidgetScreen({ onBack }: { onBack: () => void }) {
  const { state } = useZeitplan();
  const { theme, themeColor, isDark } = useTheme();
  const { t, language } = useLanguage();

  const preview = useMemo(
    () => getWidgetPreview(state, language, themeColor, isDark),
    [state, language, themeColor, isDark],
  );

  return (
    <View style={styles.root}>
      <SubPageHeader title={t('widgetScreen.title')} onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.sectionLabel, { color: theme.text }]}>{t('widgetScreen.previewTitle')}</Text>
        <Text style={[styles.sectionDesc, { color: theme.muted }]}>
          {t('widgetScreen.previewDesc')}
        </Text>

        {/* Tiruan widget gaya baru (v2.1.8): kartu gradasi aksen tema
            yang sedang aktif + pill tanggal + titik warna kategori
            per item — sama dengan widget asli, yang sejak v2.1.8
            mengikuti tema + bahasa aplikasi lewat widget.json. */}
        <LinearGradient
          colors={theme.accentGradient as [string, string, ...string[]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.widgetCard, { shadowColor: theme.shadow }]}>
          <View style={styles.widgetHead}>
            <Text style={[styles.widgetBrand, { color: theme.onAccent }]}>Zeitplan</Text>
            <View
              style={[
                styles.widgetDatePill,
                {
                  backgroundColor:
                    theme.onAccent === '#FFFFFF'
                      ? 'rgba(255,255,255,0.22)'
                      : 'rgba(0,0,0,0.10)',
                },
              ]}>
              <Text style={[styles.widgetDatePillText, { color: theme.onAccent }]}>
                {preview.dateLabel}
              </Text>
            </View>
          </View>
          <Text style={[styles.widgetDay, { color: theme.onAccent }]}>{preview.dayLabel}</Text>
          <Text style={[styles.widgetCount, { color: theme.onAccent }]}>
            {t('widgetScreen.eventsToday', { count: preview.totalCount })}
          </Text>
          {preview.items.length === 0 ? (
            <Text style={[styles.widgetEmpty, { color: theme.onAccent }]}>
              {t('widgetScreen.empty')}
            </Text>
          ) : (
            preview.items.map((item) => (
              <View
                key={`${item.title}-${item.time}`}
                style={[
                  styles.widgetRow,
                  {
                    backgroundColor:
                      theme.onAccent === '#FFFFFF'
                        ? 'rgba(255,255,255,0.16)'
                        : 'rgba(0,0,0,0.08)',
                  },
                ]}>
                <View style={[styles.widgetDot, { backgroundColor: item.color }]} />
                <View style={styles.widgetRowText}>
                  <Text
                    style={[styles.widgetTitle, { color: theme.onAccent }]}
                    numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.widgetTime, { color: theme.onAccent }]}>{item.time}</Text>
                </View>
              </View>
            ))
          )}
        </LinearGradient>

        <Card style={styles.card}>
          <View style={styles.noteRow}>
            <IconChip icon={Info} tone="blue" size={44} />
            <Text style={[styles.noteTitle, { color: theme.text }]}>
              {t('widgetScreen.autoUpdateTitle')}
            </Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            {t('widgetScreen.autoUpdateDesc')}
          </Text>
        </Card>

        <Card style={styles.card}>
          <View style={styles.noteRow}>
            <IconChip icon={LayoutGrid} tone="purple" size={44} />
            <Text style={[styles.noteTitle, { color: theme.text }]}>
              {t('widgetScreen.howToAddTitle')}
            </Text>
          </View>
          {[
            t('widgetScreen.step1'),
            t('widgetScreen.step2'),
            t('widgetScreen.step3'),
            t('widgetScreen.step4'),
            t('widgetScreen.step5'),
          ].map((step, i) => (
            <View key={step} style={styles.stepRow}>
              <View style={[styles.stepNumber, { backgroundColor: theme.accentSoft }]}>
                <Text style={[styles.stepNumberText, { color: theme.accent }]}>{i + 1}</Text>
              </View>
              <Text style={[styles.stepText, { color: theme.text }]}>{step}</Text>
            </View>
          ))}
        </Card>

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  sectionLabel: { fontSize: 17, fontFamily: FONT.extraBold, marginTop: 8 },
  sectionDesc: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 4 },
  widgetCard: {
    borderRadius: 28,
    elevation: 3,
    marginTop: 12,
    padding: 18,
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
  },
  widgetHead: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  widgetBrand: { fontFamily: FONT.extraBold, fontSize: 13, letterSpacing: 0.4 },
  widgetDatePill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  widgetDatePillText: { fontFamily: FONT.bold, fontSize: 11 },
  widgetDay: { fontFamily: FONT.extraBold, fontSize: 22, letterSpacing: -0.3, marginTop: 10 },
  widgetCount: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2, opacity: 0.85 },
  widgetRow: {
    alignItems: 'center',
    borderRadius: 16,
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  widgetDot: { borderRadius: 5, height: 10, width: 10 },
  widgetRowText: { flex: 1 },
  widgetTitle: { fontFamily: FONT.bold, fontSize: 14 },
  widgetTime: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2, opacity: 0.85 },
  widgetEmpty: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 12 },
  card: { marginTop: 14 },
  noteRow: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  noteTitle: { fontSize: 16, fontFamily: FONT.extraBold },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 8 },
  stepRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 10, marginTop: 12 },
  stepNumber: {
    alignItems: 'center',
    borderRadius: 999,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  stepNumberText: { fontFamily: FONT.extraBold, fontSize: 12 },
  stepText: { flex: 1, fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  updatedNote: { fontFamily: FONT.regular, fontSize: 12, marginTop: 8, textAlign: 'center' },
});
