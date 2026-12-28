import React, { useRef, useState } from 'react';
import {
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, ChevronDown, ChevronUp, Monitor, Moon, Sun } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useLanguage, useTheme } from '../lib/store';
import type { TranslationKey } from '../lib/i18n';
import {
  THEME_PRESETS,
  accentHexOf,
  adjustAccentColor,
  generateTheme,
  hexToHsv,
  hsvToHex,
  normalizeHex,
  textOnColor,
} from '../lib/theme';
import type { Hsv, ThemeMode } from '../lib/theme';
import { Card, FONT, IconChip, SectionTitle, SubPageHeader } from '../components/ui';
import type { PastelTone } from '../components/ui';

const THEME_OPTIONS: {
  mode: ThemeMode;
  labelKey: TranslationKey;
  descKey: TranslationKey;
  icon: LucideIcon;
  tone: PastelTone;
}[] = [
  { mode: 'light', labelKey: 'theme.light', descKey: 'theme.lightDesc', icon: Sun, tone: 'yellow' },
  { mode: 'dark', labelKey: 'theme.dark', descKey: 'theme.darkDesc', icon: Moon, tone: 'purple' },
  { mode: 'system', labelKey: 'theme.system', descKey: 'theme.systemDesc', icon: Monitor, tone: 'blue' },
];

/**
 * Pratinjau mini tampilan mode (v2.1.8): kotak membulat menyerupai
 * layar HP dengan bilah-bilah isi. Warna aksen pratinjau mengikuti
 * warna tema terpilih; permukaan memakai palet terang/gelap tetap
 * supaya pilihan mode terbaca apa adanya. Mode Sistem = separuh
 * terang, separuh gelap.
 */
function ModePreview({ mode, accentHex }: { mode: ThemeMode; accentHex: string }) {
  const bar = (color: string, width: number, key: string) => (
    <View key={key} style={[styles.previewBar, { backgroundColor: color, width }]} />
  );
  const half = (dark: boolean) => {
    const palette = generateTheme(accentHex, dark);
    return (
      <View style={[styles.previewHalf, { backgroundColor: palette.card }]}>
        {bar(palette.text, 34, 'title')}
        {bar(palette.muted, 46, 'line1')}
        {bar(palette.muted, 28, 'line2')}
        <View style={[styles.previewPill, { backgroundColor: palette.accentSolid }]} />
      </View>
    );
  };
  return (
    <View style={styles.preview}>
      {mode === 'system' ? (
        <>
          {half(false)}
          {half(true)}
        </>
      ) : (
        half(mode === 'dark')
      )}
    </View>
  );
}

const SPECTRUM_HEIGHT = 176;
const RAINBOW = ['#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FF0000'] as const;

/**
 * Pemilih warna kustom (v2.1.8) seperti referensi arya: area spektrum
 * sentuh (hue mendatar × saturasi menurun ke putih di bawah), slider
 * kecerahan, dan input kode hex. Dibangun dengan View + PanResponder +
 * gradasi expo-linear-gradient — tanpa library color picker baru.
 * Setiap perubahan langsung diterapkan ke tema seluruh aplikasi
 * (pratinjau langsung; penulisan dibatasi ~10x/detik saat menyeret,
 * dan selalu diterapkan final saat jari dilepas).
 */
function CustomColorPicker({ initialHex }: { initialHex: string }) {
  const { theme, setThemeColor } = useTheme();
  const { t } = useLanguage();
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(initialHex));
  const [hexText, setHexText] = useState(initialHex);
  const [spectrumWidth, setSpectrumWidth] = useState(0);
  const [sliderWidth, setSliderWidth] = useState(0);
  const lastApplyRef = useRef(0);
  // Ref cermin state supaya handler PanResponder (dibuat sekali)
  // selalu membaca nilai terbaru.
  const hsvRef = useRef(hsv);
  hsvRef.current = hsv;
  const sizeRef = useRef({ spectrumWidth, sliderWidth });
  sizeRef.current = { spectrumWidth, sliderWidth };

  const apply = (next: Hsv, force: boolean) => {
    const hex = hsvToHex(next);
    setHsv(next);
    setHexText(hex);
    const now = Date.now();
    if (force || now - lastApplyRef.current > 90) {
      lastApplyRef.current = now;
      setThemeColor({ id: 'custom', customHex: hex });
    }
  };

  const spectrumResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Jangan serahkan gestur ke ScrollView induk di tengah seretan.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        const { spectrumWidth: w } = sizeRef.current;
        if (w <= 0) return;
        const { locationX, locationY } = e.nativeEvent;
        apply(
          {
            ...hsvRef.current,
            h: Math.min(360, Math.max(0, (locationX / w) * 360)),
            s: Math.min(100, Math.max(0, (1 - locationY / SPECTRUM_HEIGHT) * 100)),
          },
          false,
        );
      },
      onPanResponderMove: (e: GestureResponderEvent) => {
        const { spectrumWidth: w } = sizeRef.current;
        if (w <= 0) return;
        const { locationX, locationY } = e.nativeEvent;
        apply(
          {
            ...hsvRef.current,
            h: Math.min(360, Math.max(0, (locationX / w) * 360)),
            s: Math.min(100, Math.max(0, (1 - locationY / SPECTRUM_HEIGHT) * 100)),
          },
          false,
        );
      },
      onPanResponderRelease: () => apply(hsvRef.current, true),
      onPanResponderTerminate: () => apply(hsvRef.current, true),
    }),
  ).current;

  const sliderResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Jangan serahkan gestur ke ScrollView induk di tengah seretan.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        const { sliderWidth: w } = sizeRef.current;
        if (w <= 0) return;
        apply(
          { ...hsvRef.current, v: Math.min(100, Math.max(0, (e.nativeEvent.locationX / w) * 100)) },
          false,
        );
      },
      onPanResponderMove: (e: GestureResponderEvent) => {
        const { sliderWidth: w } = sizeRef.current;
        if (w <= 0) return;
        apply(
          { ...hsvRef.current, v: Math.min(100, Math.max(0, (e.nativeEvent.locationX / w) * 100)) },
          false,
        );
      },
      onPanResponderRelease: () => apply(hsvRef.current, true),
      onPanResponderTerminate: () => apply(hsvRef.current, true),
    }),
  ).current;

  const currentHex = hsvToHex(hsv);
  const adjustedHex = adjustAccentColor(currentHex);
  const thumbLeft = spectrumWidth > 0 ? (hsv.h / 360) * spectrumWidth : 0;
  const thumbTop = (1 - hsv.s / 100) * SPECTRUM_HEIGHT;
  const sliderThumbLeft = sliderWidth > 0 ? (hsv.v / 100) * sliderWidth : 0;

  const commitHexText = () => {
    const normalized = normalizeHex(hexText);
    if (normalized) {
      apply(hexToHsv(normalized), true);
    } else {
      setHexText(currentHex);
    }
  };

  return (
    <View style={styles.picker}>
      <Text style={[styles.pickerNote, { color: theme.muted }]}>{t('theme.customNote')}</Text>

      {/* Area spektrum: hue mendatar, saturasi menurun ke bawah. */}
      <View
        style={styles.spectrum}
        onLayout={(e) => setSpectrumWidth(e.nativeEvent.layout.width)}
        {...spectrumResponder.panHandlers}>
        <LinearGradient
          colors={RAINBOW}
          locations={[0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,1)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {/* Gelapkan spektrum mengikuti slider kecerahan. */}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: `rgba(0,0,0,${((100 - hsv.v) / 100) * 0.85})` },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.spectrumThumb,
            {
              backgroundColor: currentHex,
              left: thumbLeft - 16,
              top: thumbTop - 16,
            },
          ]}
        />
      </View>

      <Text style={[styles.pickerLabel, { color: theme.muted }]}>{t('theme.brightness')}</Text>
      <View
        style={styles.brightnessSlider}
        onLayout={(e) => setSliderWidth(e.nativeEvent.layout.width)}
        {...sliderResponder.panHandlers}>
        <LinearGradient
          colors={['#000000', hsvToHex({ ...hsv, v: 100 })]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          style={[
            styles.sliderThumb,
            { backgroundColor: currentHex, left: sliderThumbLeft - 15 },
          ]}
        />
      </View>

      <Text style={[styles.pickerLabel, { color: theme.muted }]}>{t('theme.hexCode')}</Text>
      <TextInput
        style={[
          styles.hexInput,
          { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text },
        ]}
        value={hexText}
        onChangeText={setHexText}
        onEndEditing={commitHexText}
        onSubmitEditing={commitHexText}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={7}
        returnKeyType="done"
      />

      {/* Pratinjau langsung: warna terpilih + hasil penyesuaian terbaca. */}
      <View style={styles.previewRow}>
        <View style={[styles.previewDot, { backgroundColor: adjustedHex }]} />
        <View style={[styles.previewButton, { backgroundColor: adjustedHex }]}>
          <Text style={[styles.previewButtonText, { color: textOnColor(adjustedHex) }]}>
            {t('theme.preview')}
          </Text>
        </View>
        <Text style={[styles.previewHex, { color: theme.muted }]}>{adjustedHex}</Text>
      </View>
    </View>
  );
}

export default function ThemeScreen({ onBack }: { onBack: () => void }) {
  const { theme, themeMode, setThemeMode, themeColor, setThemeColor } = useTheme();
  const { t } = useLanguage();
  const [pickerOpen, setPickerOpen] = useState(false);
  const accentHex = accentHexOf(themeColor);
  const customActive = themeColor.id === 'custom';
  const customHex = customActive ? accentHex : null;

  return (
    <View style={styles.root}>
      <SubPageHeader title={t('theme.appTitle')} onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.intro, { color: theme.muted }]}>{t('theme.intro')}</Text>

        <SectionTitle title={t('theme.displayMode')} />
        <View style={styles.optionRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = themeMode === opt.mode;
            return (
              <TouchableOpacity
                key={opt.mode}
                style={{ flex: 1 }}
                onPress={() => setThemeMode(opt.mode)}
                activeOpacity={0.85}
                accessibilityState={{ selected: active }}>
                <Card
                  style={[
                    styles.optionCard,
                    {
                      borderColor: active ? theme.accent : theme.glassBorder,
                      borderWidth: active ? 2 : 1,
                      backgroundColor: active ? theme.accentSoft : theme.card,
                    },
                  ]}>
                  <ModePreview mode={opt.mode} accentHex={accentHex} />
                  <IconChip icon={opt.icon} tone={opt.tone} size={38} />
                  <Text style={[styles.themeLabel, { color: theme.text }]}>{t(opt.labelKey)}</Text>
                  <Text style={[styles.themeDesc, { color: theme.muted }]}>{t(opt.descKey)}</Text>
                  {active ? (
                    <View style={[styles.checkBadge, { backgroundColor: theme.accentSolid }]}>
                      <Check size={14} color={theme.onAccent} strokeWidth={3.2} />
                    </View>
                  ) : null}
                </Card>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Pilihan warna tema (v2.1.8): titik preset pastel + kustom.
            Memilih langsung mengubah tema seluruh aplikasi. */}
        <SectionTitle title={t('theme.color')} />
        <Card style={styles.colorCard}>
          <View style={styles.presetRow}>
            {THEME_PRESETS.map((preset) => {
              const active = themeColor.id === preset.id;
              return (
                <TouchableOpacity
                  key={preset.id}
                  style={styles.presetItem}
                  onPress={() => {
                    setPickerOpen(false);
                    setThemeColor({ id: preset.id });
                  }}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={t(`theme.preset.${preset.id}` as TranslationKey)}>
                  <View
                    style={[
                      styles.presetDot,
                      {
                        backgroundColor: preset.hex,
                        borderColor: active ? theme.accent : 'transparent',
                        borderWidth: active ? 3 : 0,
                      },
                    ]}>
                    {active ? (
                      <Check size={20} color={textOnColor(preset.hex)} strokeWidth={3.2} />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.presetLabel,
                      { color: active ? theme.text : theme.muted },
                    ]}>
                    {t(`theme.preset.${preset.id}` as TranslationKey)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <TouchableOpacity
            style={styles.customRow}
            onPress={() => setPickerOpen((open) => !open)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ expanded: pickerOpen, selected: customActive }}>
            {customHex ? (
              <View
                style={[
                  styles.customDot,
                  {
                    backgroundColor: customHex,
                    borderColor: theme.accent,
                    borderWidth: 3,
                  },
                ]}>
                <Check size={18} color={textOnColor(customHex)} strokeWidth={3.2} />
              </View>
            ) : (
              <LinearGradient
                colors={RAINBOW}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.customDot}
              />
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.customLabel, { color: theme.text }]}>{t('theme.custom')}</Text>
              <Text style={[styles.customDesc, { color: theme.muted }]}>
                {t('theme.customDesc')}
              </Text>
            </View>
            {pickerOpen ? (
              <ChevronUp size={20} color={theme.muted} />
            ) : (
              <ChevronDown size={20} color={theme.muted} />
            )}
          </TouchableOpacity>

          {pickerOpen ? (
            // Tanpa key berubah: pemilih TIDAK boleh remount saat warna
            // berubah di tengah seretan. Ia unmount saat ditutup, jadi
            // tiap dibuka state awalnya selalu warna aktif saat itu.
            <CustomColorPicker initialHex={customHex ?? accentHex} />
          ) : null}
        </Card>

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  intro: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginBottom: 4 },
  optionRow: { flexDirection: 'row', gap: 10 },
  optionCard: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 14,
    position: 'relative',
  },
  preview: {
    borderRadius: 14,
    flexDirection: 'row',
    height: 76,
    marginBottom: 6,
    overflow: 'hidden',
    width: '100%',
  },
  previewHalf: { flex: 1, gap: 6, justifyContent: 'center', paddingHorizontal: 8 },
  previewBar: { borderRadius: 999, height: 6 },
  previewPill: { borderRadius: 999, height: 10, marginTop: 2, width: 30 },
  themeLabel: { fontSize: 14, fontFamily: FONT.extraBold },
  themeDesc: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 15, textAlign: 'center' },
  checkBadge: {
    alignItems: 'center',
    borderRadius: 999,
    height: 24,
    justifyContent: 'center',
    position: 'absolute',
    right: 8,
    top: 8,
    width: 24,
  },
  colorCard: { paddingHorizontal: 16, paddingVertical: 16 },
  presetRow: { flexDirection: 'row', justifyContent: 'space-between' },
  presetItem: { alignItems: 'center', flex: 1, gap: 6 },
  presetDot: {
    alignItems: 'center',
    borderRadius: 999,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  presetLabel: { fontFamily: FONT.bold, fontSize: 11, textAlign: 'center' },
  divider: { height: 1, marginVertical: 16 },
  customRow: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  customDot: {
    alignItems: 'center',
    borderRadius: 999,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  customLabel: { fontFamily: FONT.extraBold, fontSize: 15 },
  customDesc: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  picker: { marginTop: 16 },
  pickerNote: { fontFamily: FONT.regular, fontSize: 12, marginBottom: 10 },
  spectrum: {
    borderRadius: 20,
    height: SPECTRUM_HEIGHT,
    overflow: 'hidden',
    position: 'relative',
  },
  spectrumThumb: {
    borderColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 3,
    height: 32,
    position: 'absolute',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
    width: 32,
  },
  pickerLabel: { fontFamily: FONT.bold, fontSize: 13, marginBottom: 8, marginTop: 16 },
  brightnessSlider: {
    borderRadius: 999,
    height: 34,
    overflow: 'hidden',
    position: 'relative',
  },
  sliderThumb: {
    borderColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 3,
    height: 30,
    position: 'absolute',
    top: 2,
    width: 30,
  },
  hexInput: {
    borderRadius: 16,
    borderWidth: 1,
    fontFamily: FONT.semiBold,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  previewRow: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 18 },
  previewDot: { borderRadius: 999, height: 40, width: 40 },
  previewButton: {
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  previewButtonText: { fontFamily: FONT.extraBold, fontSize: 14 },
  previewHex: { fontFamily: FONT.semiBold, fontSize: 13 },
});
