import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Check,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  Search,
  Sun,
  Wind,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useLanguage, useTheme } from '../lib/store';
import { formatDateShort, pad, todayKey, toKey } from '../lib/dates';
import {
  fetchWeather,
  loadCachedWeather,
  loadWeatherCity,
  saveWeatherCity,
  searchCities,
  weatherCondition,
} from '../lib/weather';
import type { WeatherCity, WeatherData, WeatherIconKind } from '../lib/weather';
import { CenteredModal, FONT } from './ui';

const WEATHER_ICONS: Record<WeatherIconKind, LucideIcon> = {
  sun: Sun,
  moon: Moon,
  cloudSun: CloudSun,
  cloudMoon: CloudMoon,
  cloud: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  thunderstorm: CloudLightning,
};

/** Gradasi langit malam (tetap, bukan turunan tema). */
const NIGHT_GRADIENT = ['#24365E', '#101E3D'] as const;

/**
 * Smart Weather Card (v2.1.8) di Beranda, tepat di atas kartu streak:
 * gradasi langit mengikuti tema (siang = gradasi aksen tema, malam =
 * biru tua), nama kota, suhu besar, kondisi, tertinggi/terendah,
 * kelembapan + angin, dan strip per jam ringkas.
 *
 * Kota dipilih manual oleh pengguna (ketuk kartu → pemilih kota,
 * pencarian geocoding Open-Meteo), tersimpan lokal, default Palu.
 * Tanpa izin lokasi. Data terakhir di-cache: offline menampilkan
 * cache dengan keterangan waktu terakhir diperbarui; belum pernah
 * berhasil memuat menampilkan keadaan kosong jujur + tombol coba lagi.
 */
export default function WeatherCard() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const [city, setCity] = useState<WeatherCity | null>(null);
  const [data, setData] = useState<WeatherData | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [pickerOpen, setPickerOpen] = useState(false);
  const mountedRef = useRef(true);
  const loadRequestRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (target: WeatherCity) => {
    const requestId = ++loadRequestRef.current;
    const isCurrent = () => mountedRef.current && loadRequestRef.current === requestId;
    const cached = await loadCachedWeather(target);
    if (!isCurrent()) return;
    if (cached) {
      setData(cached);
      setStatus('ready');
    } else {
      setData(null);
      setStatus('loading');
    }
    try {
      const fresh = await fetchWeather(target);
      if (!isCurrent()) return;
      setData(fresh);
      setStatus('ready');
    } catch {
      if (!isCurrent()) return;
      // Gagal memuat: cache (bila ada) tetap tampil dengan keterangan
      // waktu; tanpa cache tampil keadaan kosong + coba lagi.
      if (!cached) setStatus('error');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadWeatherCity().then((saved) => {
      if (cancelled) return;
      setCity(saved);
      load(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const handleSelectCity = useCallback(
    (next: WeatherCity) => {
      setPickerOpen(false);
      setCity(next);
      saveWeatherCity(next);
      load(next);
    },
    [load],
  );

  const isDay = data ? data.isDay : true;
  const gradientColors = isDay
    ? [theme.accentGradient[0], theme.accentSolid]
    : [...NIGHT_GRADIENT];
  const condition = data ? weatherCondition(data.weatherCode, data.isDay) : null;
  const ConditionIcon = condition ? WEATHER_ICONS[condition.icon] : CloudSun;

  const updatedLabel = data
    ? t('weather.updatedAt', {
        time: formatFetchedAt(data.fetchedAt, language),
      })
    : null;

  return (
    <>
      <LinearGradient
        colors={gradientColors as [string, string]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}>
          <TouchableOpacity
            style={styles.topRow}
            onPress={() => setPickerOpen(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`${t('weather.title')}${city ? ` ${city.name}` : ''}. ${t('weather.tapToChangeCity')}`}>
            <View style={styles.cityWrap}>
              <MapPin size={16} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.cityName} numberOfLines={1}>
                {city ? city.name : '…'}
                {city?.admin ? (
                  <Text style={styles.cityAdmin}>{`, ${city.admin}`}</Text>
                ) : null}
              </Text>
            </View>
            <ConditionIcon size={34} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>

          {status === 'loading' ? (
            <View style={styles.stateWrap}>
              <ActivityIndicator color="#FFFFFF" />
              <Text style={styles.stateText}>{t('weather.loading')}</Text>
            </View>
          ) : status === 'error' || !data || !condition ? (
            <View style={styles.stateWrap}>
              <Text style={styles.stateTitle}>{t('weather.loadError')}</Text>
              <Text style={styles.stateText}>{t('weather.loadErrorHint')}</Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={() => city && load(city)}
                accessibilityRole="button"
                accessibilityLabel={t('common.retry')}>
                <Text style={[styles.retryText, { color: theme.accentSolid }]}>
                  {t('common.retry')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.mainRow}>
                <Text style={styles.temperature}>{Math.round(data.temperature)}°</Text>
                <View style={styles.conditionWrap}>
                  <Text style={styles.condition}>{t(condition.labelKey)}</Text>
                  <Text style={styles.feelsLike}>
                    {t('weather.feelsLike', {
                      temp: Math.round(data.apparentTemperature),
                    })}
                  </Text>
                  <Text style={styles.highLow}>
                    {t('weather.highLow', {
                      high: Math.round(data.high),
                      low: Math.round(data.low),
                    })}
                  </Text>
                </View>
              </View>

              <View style={styles.chipRow}>
                <View style={styles.chip}>
                  <Droplets size={14} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.chipText}>
                    {t('weather.humidity', { value: Math.round(data.humidity) })}
                  </Text>
                </View>
                <View style={styles.chip}>
                  <Wind size={14} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.chipText}>
                    {t('weather.wind', { value: Math.round(data.windSpeed) })}
                  </Text>
                </View>
              </View>

              {data.hourly.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.hourlyScroll}
                  contentContainerStyle={styles.hourlyContent}>
                  {data.hourly.map((hour, index) => {
                    const hourCondition = weatherCondition(hour.weatherCode, data.isDay);
                    const HourIcon = WEATHER_ICONS[hourCondition.icon];
                    return (
                      <View key={`${hour.timeLabel}-${index}`} style={styles.hourItem}>
                        <Text style={styles.hourTime}>{hour.timeLabel}</Text>
                        <HourIcon size={20} color="#FFFFFF" strokeWidth={2.2} />
                        <Text style={styles.hourTemp}>
                          {Math.round(hour.temperature)}°
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>
              ) : null}
            </>
          )}

          <TouchableOpacity
            style={styles.footerRow}
            onPress={() => setPickerOpen(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={t('weather.tapToChangeCity')}>
            <Text style={styles.footerText}>{updatedLabel ?? t('weather.source')}</Text>
            <Text style={styles.footerText}>{t('weather.tapToChangeCity')}</Text>
          </TouchableOpacity>
      </LinearGradient>

      <CityPickerModal
        visible={pickerOpen}
        currentCity={city}
        onClose={() => setPickerOpen(false)}
        onSelect={handleSelectCity}
      />
    </>
  );
}

/** "14:05" bila hari ini, "28 Des 14:05" bila hari lain. */
function formatFetchedAt(fetchedAt: number, language: 'id' | 'en'): string {
  const d = new Date(fetchedAt);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return toKey(d) === todayKey() ? time : `${formatDateShort(toKey(d), language)} ${time}`;
}

/**
 * Pemilih kota: kolom cari (geocoding Open-Meteo), hasil pencarian,
 * ketuk untuk memilih. Kota terpilih ditandai centang.
 */
function CityPickerModal({
  visible,
  currentCity,
  onClose,
  onSelect,
}: {
  visible: boolean;
  currentCity: WeatherCity | null;
  onClose: () => void;
  onSelect: (city: WeatherCity) => void;
}) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<WeatherCity[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const requestRef = useRef(0);

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setResults([]);
      setSearched(false);
      setSearchFailed(false);
      setSearching(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearched(false);
      setSearchFailed(false);
      setSearching(false);
      return;
    }
    const requestId = ++requestRef.current;
    setSearching(true);
    const timer = setTimeout(() => {
      searchCities(trimmed, language)
        .then((cities) => {
          if (requestRef.current !== requestId) return;
          setResults(cities);
          setSearched(true);
          setSearchFailed(false);
        })
        .catch(() => {
          if (requestRef.current !== requestId) return;
          setResults([]);
          setSearched(true);
          setSearchFailed(true);
        })
        .finally(() => {
          if (requestRef.current === requestId) setSearching(false);
        });
    }, 400);
    return () => clearTimeout(timer);
  }, [query, visible, language]);

  const isCurrent = (candidate: WeatherCity) =>
    currentCity !== null &&
    Math.abs(candidate.latitude - currentCity.latitude) < 0.001 &&
    Math.abs(candidate.longitude - currentCity.longitude) < 0.001;

  return (
    <CenteredModal visible={visible} onClose={onClose}>
      <Text style={[styles.pickerTitle, { color: theme.text }]}>
        {t('weather.changeCity')}
      </Text>
      <Text style={[styles.pickerHint, { color: theme.muted }]}>
        {t('weather.cityPickerHint')}
      </Text>

      {currentCity ? (
        <View style={[styles.currentCity, { backgroundColor: theme.accentSoft }]}>
          <MapPin size={18} color={theme.accent} strokeWidth={2.4} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.currentCityLabel, { color: theme.muted }]}>
              {t('weather.selectedCity')}
            </Text>
            <Text style={[styles.currentCityName, { color: theme.text }]}>
              {currentCity.name}
              {currentCity.admin ? `, ${currentCity.admin}` : ''}
              {currentCity.country ? ` · ${currentCity.country}` : ''}
            </Text>
          </View>
        </View>
      ) : null}

      <View
        style={[
          styles.searchBox,
          { backgroundColor: theme.inputBg, borderColor: theme.border },
        ]}>
        <Search size={18} color={theme.muted} strokeWidth={2.4} />
        <TextInput
          style={[styles.searchInput, { color: theme.text }]}
          value={query}
          onChangeText={setQuery}
          placeholder={t('weather.searchPlaceholder')}
          placeholderTextColor={theme.muted}
          accessibilityLabel={t('weather.searchCity')}
          autoCorrect={false}
          returnKeyType="search"
        />
        {searching ? <ActivityIndicator size="small" color={theme.accent} /> : null}
      </View>

      {searching ? (
        <Text style={[styles.pickerStatus, { color: theme.muted }]}>
          {t('weather.searching')}
        </Text>
      ) : searchFailed ? (
        <Text style={[styles.pickerStatus, { color: theme.muted }]}>
          {t('weather.searchError')}
        </Text>
      ) : searched && results.length === 0 ? (
        <Text style={[styles.pickerStatus, { color: theme.muted }]}>
          {t('weather.noResults')}
        </Text>
      ) : null}

      {results.map((candidate, index) => (
        <TouchableOpacity
          key={`${candidate.latitude}-${candidate.longitude}-${index}`}
          style={[styles.resultRow, { borderColor: theme.border }]}
          onPress={() => onSelect(candidate)}
          accessibilityRole="button"
          accessibilityLabel={`${candidate.name}${candidate.admin ? `, ${candidate.admin}` : ''}`}>
          <MapPin size={18} color={theme.accent} strokeWidth={2.4} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.resultName, { color: theme.text }]}>
              {candidate.name}
            </Text>
            <Text style={[styles.resultMeta, { color: theme.muted }]}>
              {[candidate.admin, candidate.country].filter(Boolean).join(' · ')}
            </Text>
          </View>
          {isCurrent(candidate) ? (
            <Check size={20} color={theme.accent} strokeWidth={2.6} />
          ) : null}
        </TouchableOpacity>
      ))}

      <Text style={[styles.pickerSource, { color: theme.muted }]}>
        {t('weather.source')}
      </Text>
    </CenteredModal>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 26,
    marginTop: 16,
    padding: 18,
  },
  topRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cityWrap: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 6 },
  cityName: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 16 },
  cityAdmin: { color: 'rgba(255,255,255,0.85)', fontFamily: FONT.medium, fontSize: 13 },
  mainRow: { alignItems: 'center', flexDirection: 'row', marginTop: 6 },
  temperature: {
    color: '#FFFFFF',
    fontFamily: FONT.extraBold,
    fontSize: 52,
    letterSpacing: -1,
  },
  conditionWrap: { flex: 1, marginLeft: 16 },
  condition: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 16 },
  feelsLike: {
    color: 'rgba(255,255,255,0.9)',
    fontFamily: FONT.regular,
    fontSize: 13,
    marginTop: 2,
  },
  highLow: {
    color: 'rgba(255,255,255,0.9)',
    fontFamily: FONT.regular,
    fontSize: 13,
    marginTop: 2,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: { color: '#FFFFFF', fontFamily: FONT.semiBold, fontSize: 12 },
  hourlyScroll: { marginTop: 14 },
  hourlyContent: { gap: 8, paddingRight: 4 },
  hourItem: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 16,
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  hourTime: { color: 'rgba(255,255,255,0.9)', fontFamily: FONT.medium, fontSize: 11 },
  hourTemp: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 13 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  footerText: { color: 'rgba(255,255,255,0.85)', fontFamily: FONT.regular, fontSize: 11 },
  stateWrap: { alignItems: 'flex-start', gap: 8, marginTop: 14 },
  stateTitle: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 16 },
  stateText: { color: 'rgba(255,255,255,0.9)', fontFamily: FONT.regular, fontSize: 13 },
  retryButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    marginTop: 4,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  retryText: { fontFamily: FONT.bold, fontSize: 13 },
  pickerTitle: { fontFamily: FONT.extraBold, fontSize: 20, letterSpacing: -0.3 },
  pickerHint: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, marginTop: 6 },
  currentCity: {
    alignItems: 'center',
    borderRadius: 18,
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    padding: 14,
  },
  currentCityLabel: { fontFamily: FONT.medium, fontSize: 11 },
  currentCityName: { fontFamily: FONT.bold, fontSize: 15, marginTop: 1 },
  searchBox: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, paddingVertical: 12 },
  pickerStatus: { fontFamily: FONT.regular, fontSize: 13, marginTop: 14 },
  resultRow: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 12,
  },
  resultName: { fontFamily: FONT.bold, fontSize: 15 },
  resultMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 1 },
  pickerSource: { fontFamily: FONT.regular, fontSize: 11, marginTop: 16 },
});
