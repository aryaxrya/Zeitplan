import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Lock } from 'lucide-react-native';
import { isValidPattern } from '../lib/pattern';
import { FONT } from '../lib/theme';
import { useLanguage, useTheme } from '../lib/store';
import { IconChip } from './ui';

/**
 * Pola kunci 3x3 (diketuk berurutan, bukan digeser).
 *
 * - mode 'create': user menggambar pola 2x (pola + konfirmasi). Minimal 4 titik.
 * - mode 'verify': user menggambar pola sekali; hasilnya dikirim ke
 *   onComplete untuk dicocokkan dengan hash yang tersimpan.
 *
 * Pola mentah tidak pernah disimpan — hanya hash-nya (lihat lib/pattern.ts).
 *
 * Tampilan (v2.1.8, Soft Pastel Bento): titik membulat besar dan ramah,
 * keadaan aktif mengikuti aksen tema, garis penghubung antar titik
 * terpilih memakai aksen tema, keadaan salah memakai warna danger.
 * Logika pola, urutan titik, callback, dan teks tidak berubah.
 */

// Geometri grid: titik 64px + gap 12px → lebar/tinggi grid 216px,
// pusat tiap titik berjarak 76px mulai dari 32px. Dipakai untuk
// menggambar garis penghubung di belakang titik-titik terpilih.
const DOT_SIZE = 64;
const DOT_STEP = 76;
const DOT_CENTER = DOT_SIZE / 2;

function dotCenter(i: number): { x: number; y: number } {
  return {
    x: DOT_CENTER + (i % 3) * DOT_STEP,
    y: DOT_CENTER + Math.floor(i / 3) * DOT_STEP,
  };
}

export default function PatternLock({
  mode,
  title,
  onComplete,
  onCancel,
  onForgotPassword,
}: {
  mode: 'create' | 'verify';
  title: string;
  onComplete: (dots: number[]) => void;
  onCancel: () => void;
  /** Bila diisi (mode verify saja): tautan "Lupa sandi?" di bawah
   *  tombol, membuka halaman pemulihan via pertanyaan keamanan. */
  onForgotPassword?: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [dots, setDots] = useState<number[]>([]);
  const [first, setFirst] = useState<number[] | null>(null);
  const [error, setError] = useState('');

  const tap = (i: number) => {
    if (dots.includes(i)) return;
    setDots((d) => [...d, i]);
    setError('');
  };

  const reset = () => {
    setDots([]);
    setError('');
  };

  const submit = () => {
    if (mode === 'verify') {
      if (dots.length < 4) {
        setError(t('pattern.minDots'));
        return;
      }
      onComplete(dots);
      // Bersihkan titik supaya user bisa langsung mencoba lagi bila
      // polanya salah (sebelumnya titik tetap terpilih dan user harus
      // menekan "Ulang" dulu — bug kecil 2026-12-08).
      setDots([]);
      return;
    }
    // mode create: dua tahap
    if (!isValidPattern(dots)) {
      setError(t('pattern.minDistinctDots'));
      return;
    }
    if (!first) {
      setFirst(dots);
      setDots([]);
      return;
    }
    if (first.join(',') !== dots.join(',')) {
      setError(t('pattern.confirmMismatch'));
      setFirst(null);
      setDots([]);
      return;
    }
    onComplete(dots);
  };

  const hint =
    mode === 'verify'
      ? t('pattern.hintVerify')
      : first
        ? t('pattern.hintConfirm')
        : t('pattern.hintCreate');

  // Keadaan salah: selama pesan error tampil, titik terpilih dan garis
  // penghubungnya memakai warna danger (bukan aksen tema).
  const isError = error !== '';
  const activeColor = isError ? theme.danger : theme.accentSolid;
  const activeTextColor = isError ? theme.card : theme.onAccent;

  return (
    <View style={styles.root}>
      <IconChip icon={Lock} size={56} />
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.hint, { color: theme.muted }]}>{hint}</Text>

      <View style={styles.grid}>
        {/* Garis penghubung antar titik terpilih, di belakang titik. */}
        {dots.slice(1).map((dot, idx) => {
          const from = dotCenter(dots[idx]);
          const to = dotCenter(dot);
          const length = Math.hypot(to.x - from.x, to.y - from.y);
          const angle = Math.atan2(to.y - from.y, to.x - from.x);
          return (
            <View
              key={`line-${idx}`}
              pointerEvents="none"
              style={[
                styles.line,
                {
                  backgroundColor: activeColor,
                  left: (from.x + to.x) / 2 - length / 2,
                  top: (from.y + to.y) / 2 - 2.5,
                  width: length,
                  transform: [{ rotate: `${angle}rad` }],
                },
              ]}
            />
          );
        })}
        {Array.from({ length: 9 }, (_, i) => {
          const order = dots.indexOf(i);
          const selected = order >= 0;
          return (
            <TouchableOpacity
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: selected ? activeColor : theme.inputBg,
                  borderColor: selected ? activeColor : theme.border,
                  shadowColor: theme.shadow,
                },
                selected ? styles.dotSelected : null,
              ]}
              onPress={() => tap(i)}
              activeOpacity={0.85}
              accessibilityLabel={t('pattern.dotLabel', { number: i + 1 })}>
              {selected ? (
                <Text style={[styles.dotNumber, { color: activeTextColor }]}>{order + 1}</Text>
              ) : (
                <View style={[styles.dotInner, { backgroundColor: theme.track }]} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}

      <View style={styles.row}>
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.chipBg }]}
          onPress={onCancel}
          activeOpacity={0.85}>
          <Text style={[styles.buttonText, { color: theme.text }]}>{t('common.cancel')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.accentSolid, flex: 1 }]}
          onPress={submit}
          activeOpacity={0.85}>
          <Text style={[styles.buttonText, { color: theme.onAccent }]}>
            {mode === 'verify'
              ? t('pattern.unlock')
              : first
                ? t('pattern.save')
                : t('pattern.continue')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.chipBg }]}
          onPress={reset}
          activeOpacity={0.85}>
          <Text style={[styles.buttonText, { color: theme.text }]}>{t('pattern.reset')}</Text>
        </TouchableOpacity>
      </View>

      {mode === 'verify' && onForgotPassword ? (
        <TouchableOpacity
          style={styles.forgotButton}
          onPress={onForgotPassword}
          accessibilityLabel={t('pattern.forgotLabel')}>
          <Text style={[styles.forgotText, { color: theme.accent }]}>{t('pattern.forgot')}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', paddingVertical: 8 },
  title: { fontSize: 19, fontFamily: FONT.extraBold, letterSpacing: -0.3, marginTop: 16 },
  hint: {
    fontFamily: FONT.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
    paddingHorizontal: 16,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    height: 216,
    justifyContent: 'center',
    marginTop: 24,
    position: 'relative',
    width: 216,
  },
  line: {
    borderRadius: 999,
    height: 5,
    opacity: 0.55,
    position: 'absolute',
  },
  dot: {
    alignItems: 'center',
    borderRadius: DOT_SIZE / 2,
    borderWidth: 2,
    height: DOT_SIZE,
    justifyContent: 'center',
    width: DOT_SIZE,
  },
  dotSelected: {
    elevation: 3,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
  },
  dotInner: { borderRadius: 6, height: 12, width: 12 },
  dotNumber: { fontSize: 18, fontFamily: FONT.extraBold },
  error: { fontFamily: FONT.semiBold, fontSize: 13, marginTop: 16, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 8, marginTop: 24, width: '100%' },
  forgotButton: { alignItems: 'center', marginTop: 16, paddingVertical: 8 },
  forgotText: { fontSize: 14, fontFamily: FONT.bold },
  button: {
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  buttonText: { fontFamily: FONT.extraBold, fontSize: 15 },
});
