import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { translate } from '../lib/i18n';
import type { Language, TranslationKey } from '../lib/i18n';

/**
 * Api streak 4 tahap (permintaan arya 2026-12-08): target 7 hari (1
 * minggu) per tahap. Api membesar dan berubah warna tiap minggu:
 *   Minggu 1 (hari 1–7)   : Kuning keemasan
 *   Minggu 2 (hari 8–14)  : Oranye menyala
 *   Minggu 3 (hari 15–21) : Merah membara
 *   Minggu 4 (hari 22–28) : Inferno ungu menyala (v2.1.9)
 * Di atas 28 hari tetap di tahap Inferno (maksimum). Streak 0 =
 * tahap 0 ("Belum menyala", api redup kebiruan).
 *
 * Bentuk api memakai path ikon Flame (Lucide, ISC) yang digambar
 * ulang dengan gradasi warna tahapnya — BUKAN lagi ikon Flame polos.
 * Animasi berkobar v2.1.8: denyut easing sinus yang halus, lidah
 * api dalam bergradasi, percikan menyusut saat naik (Animated native
 * driver). Tahap tinggi = denyut lebih cepat & lebih besar.
 */

export interface FlameStage {
  /** 0 = belum menyala, 1–4 = minggu ke-1..4 */
  stage: number;
  /** Nomor minggu (1–4; 0 bila belum menyala) */
  week: number;
  /** Nama tahap, mis. "Api Emas" */
  name: string;
  /** Penjelasan singkat tahap ini */
  desc: string;
  /** Rentang hari tahap ini, mis. "Hari 1–7" */
  dayRange: string;
  /** Gradasi api: [atas (terang), tengah, bawah (gelap)] */
  colors: [string, string, string];
  /** Warna api dalam (lidah api kecil di tengah) */
  innerColor: string;
  /** Pengali ukuran terhadap `size` yang diminta */
  sizeScale: number;
  /** Durasi satu denyut (ms) — makin kecil makin cepat berkobar */
  flickerDuration: number;
  /** Amplitudo denyut skala */
  flickerAmplitude: number;
}

export const FLAME_STAGES: FlameStage[] = [
  {
    stage: 0,
    week: 0,
    name: 'Belum menyala',
    desc: 'Selesaikan 1 tugas hari ini untuk menyalakan api.',
    dayRange: 'Hari 0',
    colors: ['#C7D6F5', '#8FB0FF', '#5F7099'],
    innerColor: '#E2E8F0',
    sizeScale: 0.9,
    flickerDuration: 1100,
    flickerAmplitude: 0.02,
  },
  {
    stage: 1,
    week: 1,
    name: 'Api Emas',
    desc: 'Kuning keemasan — api kecil yang mulai berkobar.',
    dayRange: 'Hari 1–7',
    colors: ['#FEF08A', '#FBBF24', '#D97706'],
    innerColor: '#FFFBEB',
    sizeScale: 1.0,
    flickerDuration: 900,
    flickerAmplitude: 0.03,
  },
  {
    stage: 2,
    week: 2,
    name: 'Api Oranye',
    desc: 'Oranye menyala — api bertambah besar.',
    dayRange: 'Hari 8–14',
    colors: ['#FED7AA', '#F97316', '#C2410C'],
    innerColor: '#FFEDD5',
    sizeScale: 1.15,
    flickerDuration: 700,
    flickerAmplitude: 0.05,
  },
  {
    stage: 3,
    week: 3,
    name: 'Api Merah Membara',
    desc: 'Merah membara — api makin besar dan panas.',
    dayRange: 'Hari 15–21',
    colors: ['#FECACA', '#EF4444', '#991B1B'],
    innerColor: '#FEE2E2',
    sizeScale: 1.3,
    flickerDuration: 550,
    flickerAmplitude: 0.07,
  },
  {
    stage: 4,
    week: 4,
    name: 'Api Inferno',
    desc: 'Inferno ungu menyala — tahap tertinggi.',
    dayRange: 'Hari 22–28+',
    colors: ['#F0ABFC', '#A855F7', '#6D28D9'],
    innerColor: '#FAE8FF',
    sizeScale: 1.45,
    flickerDuration: 420,
    flickerAmplitude: 0.09,
  },
];

/** Kunci kamus nama/penjelasan/rentang hari tiap tahap (0–4). */
const STAGE_LABEL_KEYS: { name: TranslationKey; desc: TranslationKey; dayRange: TranslationKey }[] = [
  { name: 'streak.stage0Name', desc: 'streak.stage0Desc', dayRange: 'streak.stage0DayRange' },
  { name: 'streak.stage1Name', desc: 'streak.stage1Desc', dayRange: 'streak.stage1DayRange' },
  { name: 'streak.stage2Name', desc: 'streak.stage2Desc', dayRange: 'streak.stage2DayRange' },
  { name: 'streak.stage3Name', desc: 'streak.stage3Desc', dayRange: 'streak.stage3DayRange' },
  { name: 'streak.stage4Name', desc: 'streak.stage4Desc', dayRange: 'streak.stage4DayRange' },
];

/** Satu tahap dengan label (nama/desc/rentang hari) dalam bahasa terpilih. */
function localizeStage(stage: FlameStage, language: Language): FlameStage {
  const keys = STAGE_LABEL_KEYS[stage.stage];
  return {
    ...stage,
    name: translate(language, keys.name),
    desc: translate(language, keys.desc),
    dayRange: translate(language, keys.dayRange),
  };
}

/** Semua tahap api (0–4) dengan label dalam bahasa terpilih. */
export function getFlameStages(language: Language = 'id'): FlameStage[] {
  return FLAME_STAGES.map((stage) => localizeStage(stage, language));
}

/** Tahap api dari jumlah hari streak (0–4), label dalam bahasa terpilih. */
export function getStreakStage(streak: number, language: Language = 'id'): FlameStage {
  if (!Number.isFinite(streak) || streak <= 0) return localizeStage(FLAME_STAGES[0], language);
  const week = Math.min(4, Math.ceil(streak / 7));
  return localizeStage(FLAME_STAGES[week], language);
}

/**
 * Progres menuju tahap berikutnya.
 * Tahap berubah di kelipatan 7+1: tahap 2 mulai hari ke-8, tahap 3
 * hari ke-15, tahap 4 hari ke-22. Jadi "hari lagi" = jarak ke hari
 * pertama tahap berikutnya (bukan sisa hari di minggu ini):
 * - streak 6  → tahap 1, hari ke-6, 2 hari lagi menuju tahap 2.
 * - streak 7  → tahap 1, hari ke-7, 1 hari lagi menuju tahap 2.
 * - streak 13 → tahap 2, hari ke-6, 2 hari lagi menuju tahap 3.
 * - streak 0  → 1 hari lagi untuk menyalakan api (tahap 1).
 * - streak >= 28: sudah di puncak (progress 1, daysLeft 0).
 */
export function weekProgress(streak: number): {
  week: number;
  dayInWeek: number;
  daysLeft: number;
  progress: number;
  atPeak: boolean;
} {
  if (streak >= 28) {
    return { week: 4, dayInWeek: 7, daysLeft: 0, progress: 1, atPeak: true };
  }
  if (streak <= 0) {
    return { week: 1, dayInWeek: 0, daysLeft: 1, progress: 0, atPeak: false };
  }
  const week = Math.ceil(streak / 7); // 1..4
  const dayInWeek = streak - (week - 1) * 7; // 1..7
  return {
    week,
    dayInWeek,
    daysLeft: 8 - dayInWeek, // 1..7 hari menuju tahap berikutnya
    progress: dayInWeek / 7,
    atPeak: false,
  };
}

/** Path api (ikon Flame Lucide, viewBox 0 0 24 24). */
const FLAME_PATH =
  'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z';

let nextGradientId = 0;

/**
 * Posisi percikan api (ember) — deterministik (bukan acak) supaya
 * susunannya stabil antar render. `left` = posisi horizontal relatif
 * terhadap lebar wadah, `drift` = geser horizontal saat naik (px).
 * Pola yang dipakai di web/GitHub untuk efek api: partikel kecil naik
 * dari pangkal api sambil memudar (opacity 0 → 1 → 0), berulang dengan
 * jeda berbeda-beda supaya tidak serempak.
 */
const EMBER_SPOTS = [
  { left: 0.22, size: 4, delay: 0, drift: -6 },
  { left: 0.38, size: 3, delay: 350, drift: 4 },
  { left: 0.55, size: 5, delay: 700, drift: -3 },
  { left: 0.68, size: 3, delay: 200, drift: 6 },
  { left: 0.3, size: 3, delay: 950, drift: -8 },
  { left: 0.48, size: 4, delay: 1200, drift: 3 },
  { left: 0.62, size: 3, delay: 1500, drift: -5 },
  { left: 0.42, size: 5, delay: 500, drift: 8 },
  { left: 0.75, size: 3, delay: 850, drift: -4 },
  { left: 0.18, size: 4, delay: 1100, drift: 5 },
];

/** Jumlah percikan per tahap (tahap 0 = api padam: tidak ada). */
const EMBERS_PER_STAGE = [0, 4, 6, 8, 10];

/** Satu percikan api yang naik lalu memudar, berulang tanpa henti. */
function Ember({
  spot,
  color,
  duration,
  rise,
  container,
}: {
  spot: (typeof EMBER_SPOTS)[number];
  color: string;
  duration: number;
  rise: number;
  container: number;
}) {
  const p = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(spot.delay),
        Animated.timing(p, {
          toValue: 1,
          duration,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        // Reset instan ke 0 supaya siklus berikutnya mulai dari bawah lagi.
        Animated.timing(p, { toValue: 0, duration: 1, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [p, duration, spot.delay]);

  const translateY = p.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] });
  const translateX = p.interpolate({ inputRange: [0, 1], outputRange: [0, spot.drift] });
  const opacity = p.interpolate({
    inputRange: [0, 0.15, 0.7, 1],
    outputRange: [0, 1, 1, 0],
  });
  // Percikan menyusut saat naik, seperti bara yang mendingin.
  const scale = p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: container * spot.left,
        bottom: container * 0.22,
        width: spot.size,
        height: spot.size,
        borderRadius: spot.size / 2,
        backgroundColor: color,
        opacity,
        transform: [{ translateX }, { translateY }, { scale }],
      }}
    />
  );
}

/**
 * Api streak bertahap dengan gradasi + animasi berkobar.
 * `size` = ukuran dasar; ukuran akhir = size × sizeScale tahap.
 *
 * Efek (revisi 2026-12-08, inspirasi pola efek api di web: radial
 * gradient glow + partikel ember naik + flicker):
 * - CAHAYA MEMBARA (glow): lingkaran radial gradient di belakang api,
 *   warnanya mengikuti tahap, berdenyut bersama api.
 * - PERCIKAN API (ember): partikel kecil naik dari pangkal api sambil
 *   memudar; makin banyak & makin cepat di tahap tinggi.
 * - BERKOBAR: api meregang ke atas (scaleY > scaleX) + bergoyang
 *   sedikit ke kiri-kanan, makin intens tiap tahap.
 * Efek penuh hanya aktif untuk api BESAR (size >= 48, mis. di pop-up
 * statistik); api kecil di kartu Beranda/Profil memakai versi
 * sederhana (gradasi + denyut saja) supaya kartu tetap ringan.
 * TIDAK ADA lagi lingkaran di belakang api — lingkaran cokelat gelap
 * #3A1F0D di pop-up sudah dihapus atas permintaan arya.
 */
export function FlameIcon({ streak, size }: { streak: number; size: number }) {
  const stage = getStreakStage(streak);
  // ID gradasi unik per instance (bila tidak unik, beberapa api di
  // layar yang sama akan berbagi gradasi yang salah).
  const gradientIdRef = useRef<string | null>(null);
  if (gradientIdRef.current === null) {
    nextGradientId += 1;
    gradientIdRef.current = `flameGrad${nextGradientId}`;
  }
  const gradientId = gradientIdRef.current;

  // Tiga fase animasi yang TIDAK serempak (v2.1.9, menyerupai api
  // streak TikTok): denyut utama, goyangan lidah api samping, dan
  // napas inti api — durasinya berbeda-beda sehingga gerakannya
  // terasa organik, bukan kaku berdenyut satu pola. Semua hanya
  // transform/opacity native driver, berporos di pangkal api.
  const flicker = useRef(new Animated.Value(0)).current;
  const swayPhase = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = (value: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(value, {
            toValue: 1,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      );
    const anims = [
      loop(flicker, stage.flickerDuration),
      loop(swayPhase, Math.round(stage.flickerDuration * 1.7)),
      loop(breathe, Math.round(stage.flickerDuration * 2.3)),
    ];
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [flicker, swayPhase, breathe, stage.flickerDuration]);

  const amp = stage.flickerAmplitude;
  // Api utama: meregang ke atas dari pangkal + ujung menari kiri-kanan.
  const mainScaleY = flicker.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1 + amp * 1.7],
  });
  const mainScaleX = flicker.interpolate({
    inputRange: [0, 1],
    outputRange: [1 + amp * 0.5, 1 - amp * 0.3],
  });
  const mainRotate = swayPhase.interpolate({
    inputRange: [0, 1],
    outputRange: ['-2.4deg', '2.4deg'],
  });
  const mainSway = swayPhase.interpolate({ inputRange: [0, 1], outputRange: [-1.6, 1.6] });
  // Lidah api samping: fase berlawanan dengan api utama.
  const leftRotate = flicker.interpolate({
    inputRange: [0, 1],
    outputRange: ['-15deg', '-7deg'],
  });
  const rightRotate = flicker.interpolate({
    inputRange: [0, 1],
    outputRange: ['7deg', '15deg'],
  });
  const sideScaleY = breathe.interpolate({
    inputRange: [0, 1],
    outputRange: [1 + amp * 1.2, 0.94],
  });
  // Inti api: berdenyut pelan, membesar saat api utama menyusut.
  const coreScale = breathe.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1.08],
  });
  const coreOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] });
  const glowOpacity = flicker.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
  const glowScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.08] });

  const finalSize = Math.round(size * stage.sizeScale);
  const effects = size >= 48 && stage.stage > 0;
  const emberCount = Math.min(
    EMBERS_PER_STAGE[stage.stage] ?? 0,
    effects ? 10 : size >= 40 ? 4 : 0,
  );
  const emberDuration = Math.max(1200, 2400 - stage.stage * 250);
  // Wadah lebih besar dari api supaya glow + percikan punya ruang.
  const container = effects ? Math.round(finalSize * 1.35) : finalSize;
  const flameBox = {
    position: 'absolute' as const,
    width: finalSize,
    height: finalSize,
    left: (container - finalSize) / 2,
    bottom: effects ? container * 0.1 : 0,
  };

  return (
    <View
      style={{
        width: container,
        height: container,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {/* Cahaya membara di belakang api (radial gradient, berdenyut).
          Inferno ungu: glow-nya ungu menyala mengikuti warna tahap. */}
      {stage.stage > 0 ? (
        <Animated.View
          style={{
            position: 'absolute',
            width: container,
            height: container,
            opacity: glowOpacity,
            transform: [{ scale: glowScale }],
          }}>
          <Svg width={container} height={container} viewBox={`0 0 ${container} ${container}`}>
            <Defs>
              <RadialGradient id={`${gradientId}-glow`} cx="50%" cy="58%" r="55%">
                <Stop offset="0%" stopColor={stage.colors[1]} stopOpacity={effects ? 0.55 : 0.38} />
                <Stop offset="60%" stopColor={stage.colors[1]} stopOpacity={0.16} />
                <Stop offset="100%" stopColor={stage.colors[1]} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle
              cx={container / 2}
              cy={container * 0.58}
              r={container * 0.5}
              fill={`url(#${gradientId}-glow)`}
            />
          </Svg>
        </Animated.View>
      ) : null}

      {/* Lidah api samping kiri-kanan (di belakang api utama). */}
      {stage.stage > 0 ? (
        <>
          <Animated.View
            style={{
              ...flameBox,
              opacity: 0.75,
              transformOrigin: '50% 92%',
              transform: [
                { translateX: -finalSize * 0.16 },
                { rotate: leftRotate },
                { scaleY: sideScaleY },
                { scale: 0.62 },
              ],
            }}>
            <Svg width={finalSize} height={finalSize} viewBox="0 0 24 24">
              <Path d={FLAME_PATH} fill={stage.colors[1]} />
            </Svg>
          </Animated.View>
          <Animated.View
            style={{
              ...flameBox,
              opacity: 0.75,
              transformOrigin: '50% 92%',
              transform: [
                { translateX: finalSize * 0.16 },
                { rotate: rightRotate },
                { scaleY: sideScaleY },
                { scale: 0.62 },
              ],
            }}>
            <Svg width={finalSize} height={finalSize} viewBox="0 0 24 24">
              <Path d={FLAME_PATH} fill={stage.colors[1]} />
            </Svg>
          </Animated.View>
        </>
      ) : null}

      {/* Api utama bergradasi. */}
      <Animated.View
        style={{
          ...flameBox,
          transformOrigin: '50% 92%',
          transform: [
            { translateX: mainSway },
            { rotate: mainRotate },
            { scaleX: mainScaleX },
            { scaleY: mainScaleY },
          ],
        }}>
        <Svg width={finalSize} height={finalSize} viewBox="0 0 24 24">
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={stage.colors[0]} />
              <Stop offset="55%" stopColor={stage.colors[1]} />
              <Stop offset="100%" stopColor={stage.colors[2]} />
            </LinearGradient>
          </Defs>
          <Path d={FLAME_PATH} fill={`url(#${gradientId})`} />
        </Svg>
      </Animated.View>

      {/* Inti api terang di tengah, berdenyut berlawanan fase. */}
      <Animated.View
        style={{
          ...flameBox,
          opacity: coreOpacity,
          transformOrigin: '50% 92%',
          transform: [{ scale: coreScale }],
        }}>
        <Svg width={finalSize} height={finalSize} viewBox="0 0 24 24">
          <Defs>
            <LinearGradient id={`${gradientId}-inner`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={stage.innerColor} />
              <Stop offset="100%" stopColor={stage.colors[0]} />
            </LinearGradient>
          </Defs>
          <G transform="translate(4.7, 5.2) scale(0.55)">
            <Path d={FLAME_PATH} fill={`url(#${gradientId}-inner)`} opacity={0.95} />
          </G>
        </Svg>
      </Animated.View>

      {/* Pijar/ember naik dan memudar. */}
      {EMBER_SPOTS.slice(0, emberCount).map((spot, i) => (
        <Ember
          key={i}
          spot={spot}
          color={i % 2 === 0 ? stage.colors[0] : stage.colors[1]}
          duration={emberDuration}
          rise={container * 0.72}
          container={container}
        />
      ))}
    </View>
  );
}
