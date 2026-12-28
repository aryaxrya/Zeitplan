/**
 * Cuaca Smart Weather Card (v2.1.8): data Open-Meteo, gratis tanpa
 * API key dan tanpa izin lokasi — pengguna memilih kota sendiri
 * (keputusan arya 2026-12-28), kota tersimpan lokal di HP.
 *
 * - Forecast: https://api.open-meteo.com/v1/forecast
 * - Pencarian kota: https://geocoding-api.open-meteo.com/v1/search
 * - Data cuaca Open-Meteo berlisensi CC BY 4.0 (atribusi dicatat di
 *   THIRD-PARTY-LICENSES.md dan layar Lisensi).
 *
 * Cache: cuaca terakhir yang berhasil dimuat disimpan beserta waktu
 * muatnya, supaya saat offline kartu tetap menampilkan data terakhir
 * dengan keterangan "Terakhir diperbarui …" (jujur, bukan data
 * palsu). Belum pernah berhasil = keadaan kosong dengan tombol coba
 * lagi di kartu.
 *
 * Fungsi parsing (`parseWeatherResponse`, `parseGeocodingResponse`,
 * `weatherCondition`) murni tanpa jaringan agar bisa diuji Node.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Language, TranslationKey } from './i18n';

export interface WeatherCity {
  name: string;
  /** Provinsi/wilayah, mis. "Sulawesi Tengah" (boleh kosong). */
  admin?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

/** Kota default sampai pengguna memilih sendiri: Palu, Sulawesi Tengah. */
export const DEFAULT_CITY: WeatherCity = {
  name: 'Palu',
  admin: 'Sulawesi Tengah',
  country: 'Indonesia',
  latitude: -0.8917,
  longitude: 119.8707,
};

export interface HourlyWeather {
  /** Label jam lokal kota, mis. "14:00". */
  timeLabel: string;
  temperature: number;
  weatherCode: number;
}

export interface WeatherData {
  city: WeatherCity;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  weatherCode: number;
  windSpeed: number;
  isDay: boolean;
  high: number;
  low: number;
  hourly: HourlyWeather[];
  /** Waktu data ini dimuat (ms epoch, jam HP pengguna). */
  fetchedAt: number;
}

const CITY_KEY = '@zeitplan/weather-city';
const CACHE_KEY = '@zeitplan/weather-cache';

function isValidCity(value: unknown): value is WeatherCity {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.name === 'string' &&
    c.name.length > 0 &&
    typeof c.latitude === 'number' &&
    Number.isFinite(c.latitude) &&
    Math.abs(c.latitude) <= 90 &&
    typeof c.longitude === 'number' &&
    Number.isFinite(c.longitude) &&
    Math.abs(c.longitude) <= 180
  );
}

/** Kota terpilih dari penyimpanan lokal; default Palu bila belum ada/rusak. */
export async function loadWeatherCity(): Promise<WeatherCity> {
  try {
    const raw = await AsyncStorage.getItem(CITY_KEY);
    if (!raw) return DEFAULT_CITY;
    const parsed: unknown = JSON.parse(raw);
    return isValidCity(parsed) ? parsed : DEFAULT_CITY;
  } catch {
    return DEFAULT_CITY;
  }
}

export async function saveWeatherCity(city: WeatherCity): Promise<void> {
  try {
    await AsyncStorage.setItem(CITY_KEY, JSON.stringify(city));
  } catch {
    // Gagal menyimpan kota tidak boleh membuat aplikasi crash.
  }
}

function sameCity(a: WeatherCity, b: WeatherCity): boolean {
  return (
    Math.abs(a.latitude - b.latitude) < 0.001 &&
    Math.abs(a.longitude - b.longitude) < 0.001
  );
}

/** Cache cuaca terakhir untuk kota ini; null bila tidak ada/kota beda/rusak. */
export async function loadCachedWeather(city: WeatherCity): Promise<WeatherData | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherData;
    if (!parsed || !isValidCity(parsed.city) || !sameCity(parsed.city, city)) return null;
    const numericFields = [
      parsed.temperature,
      parsed.apparentTemperature,
      parsed.humidity,
      parsed.weatherCode,
      parsed.windSpeed,
      parsed.high,
      parsed.low,
      parsed.fetchedAt,
    ];
    if (
      numericFields.some((value) => typeof value !== 'number' || !Number.isFinite(value)) ||
      typeof parsed.isDay !== 'boolean' ||
      !Array.isArray(parsed.hourly) ||
      parsed.hourly.some(
        (hour) =>
          !hour ||
          typeof hour.timeLabel !== 'string' ||
          typeof hour.temperature !== 'number' ||
          !Number.isFinite(hour.temperature) ||
          typeof hour.weatherCode !== 'number' ||
          !Number.isFinite(hour.weatherCode),
      )
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function saveCachedWeather(data: WeatherData): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Cache gagal disimpan — cuaca tetap tampil dari memori.
  }
}

/** Jenis ikon kondisi cuaca; dipetakan ke ikon Lucide di kartu. */
export type WeatherIconKind =
  | 'sun'
  | 'moon'
  | 'cloudSun'
  | 'cloudMoon'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunderstorm';

/**
 * Pemetaan kode cuaca WMO (dipakai Open-Meteo) ke kunci teks kondisi
 * + ikon. Kode: 0 cerah; 1 sebagian besar cerah; 2 berawan sebagian;
 * 3 berawan; 45/48 kabut; 51/53/55 gerimis; 56/57 gerimis membeku;
 * 61/63/65 hujan; 66/67 hujan membeku; 71/73/75 salju; 77 butiran
 * salju; 80/81/82 hujan lokal; 85/86 hujan salju lokal; 95 badai
 * petir; 96/99 badai petir + hujan es.
 */
export function weatherCondition(
  code: number,
  isDay: boolean,
): { labelKey: TranslationKey; icon: WeatherIconKind } {
  switch (code) {
    case 0:
      return { labelKey: 'weather.cond.clear', icon: isDay ? 'sun' : 'moon' };
    case 1:
      return {
        labelKey: 'weather.cond.mainlyClear',
        icon: isDay ? 'cloudSun' : 'cloudMoon',
      };
    case 2:
      return {
        labelKey: 'weather.cond.partlyCloudy',
        icon: isDay ? 'cloudSun' : 'cloudMoon',
      };
    case 3:
      return { labelKey: 'weather.cond.cloudy', icon: 'cloud' };
    case 45:
    case 48:
      return { labelKey: 'weather.cond.fog', icon: 'fog' };
    case 51:
    case 53:
    case 55:
      return { labelKey: 'weather.cond.drizzle', icon: 'drizzle' };
    case 56:
    case 57:
      return { labelKey: 'weather.cond.freezingDrizzle', icon: 'drizzle' };
    case 61:
    case 63:
    case 65:
      return { labelKey: 'weather.cond.rain', icon: 'rain' };
    case 66:
    case 67:
      return { labelKey: 'weather.cond.freezingRain', icon: 'rain' };
    case 71:
    case 73:
    case 75:
      return { labelKey: 'weather.cond.snow', icon: 'snow' };
    case 77:
      return { labelKey: 'weather.cond.snowGrains', icon: 'snow' };
    case 80:
    case 81:
    case 82:
      return { labelKey: 'weather.cond.showers', icon: 'rain' };
    case 85:
    case 86:
      return { labelKey: 'weather.cond.snowShowers', icon: 'snow' };
    case 95:
      return { labelKey: 'weather.cond.thunderstorm', icon: 'thunderstorm' };
    case 96:
    case 99:
      return { labelKey: 'weather.cond.thunderstormHail', icon: 'thunderstorm' };
    default:
      return { labelKey: 'weather.cond.unknown', icon: 'cloud' };
  }
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Urai respons forecast Open-Meteo menjadi WeatherData.
 * Melempar Error bila struktur tidak sesuai (pemanggil menampilkan
 * keadaan gagal/cache). Strip per jam: mulai jam berjalan (waktu
 * lokal kota dari `current.time`) sebanyak 8 jam ke depan.
 */
export function parseWeatherResponse(
  json: unknown,
  city: WeatherCity,
  fetchedAt: number,
): WeatherData {
  const root = json as Record<string, unknown> | null;
  const current = root?.current as Record<string, unknown> | undefined;
  const hourly = root?.hourly as Record<string, unknown> | undefined;
  const daily = root?.daily as Record<string, unknown> | undefined;
  if (!current || !hourly || !daily) throw new Error('Respons cuaca tidak lengkap');

  const temperature = num(current.temperature_2m);
  const apparent = num(current.apparent_temperature);
  const humidity = num(current.relative_humidity_2m);
  const code = num(current.weather_code);
  const wind = num(current.wind_speed_10m);
  const isDayRaw = num(current.is_day);
  if (
    temperature === null ||
    apparent === null ||
    humidity === null ||
    code === null ||
    wind === null
  ) {
    throw new Error('Data cuaca saat ini tidak lengkap');
  }

  const dailyMax = Array.isArray(daily.temperature_2m_max)
    ? num(daily.temperature_2m_max[0])
    : null;
  const dailyMin = Array.isArray(daily.temperature_2m_min)
    ? num(daily.temperature_2m_min[0])
    : null;

  const times = Array.isArray(hourly.time) ? hourly.time : [];
  const temps = Array.isArray(hourly.temperature_2m) ? hourly.temperature_2m : [];
  const codes = Array.isArray(hourly.weather_code) ? hourly.weather_code : [];
  // Jam berjalan menurut waktu lokal kota ("2026-12-28T14:30" → "…T14:00").
  const currentTime = typeof current.time === 'string' ? current.time : '';
  const currentHourPrefix = currentTime.slice(0, 13); // "YYYY-MM-DDTHH"
  let startIndex = times.findIndex(
    (t) => typeof t === 'string' && t.slice(0, 13) >= currentHourPrefix,
  );
  if (startIndex < 0) startIndex = 0;
  const hourlyList: HourlyWeather[] = [];
  for (let i = startIndex; i < times.length && hourlyList.length < 8; i++) {
    const t = times[i];
    const temp = num(temps[i]);
    const hourCode = num(codes[i]);
    if (typeof t !== 'string' || temp === null || hourCode === null) continue;
    hourlyList.push({
      timeLabel: t.slice(11, 16),
      temperature: temp,
      weatherCode: hourCode,
    });
  }

  return {
    city,
    temperature,
    apparentTemperature: apparent,
    humidity,
    weatherCode: code,
    windSpeed: wind,
    isDay: isDayRaw === null ? true : isDayRaw === 1,
    high: dailyMax ?? temperature,
    low: dailyMin ?? temperature,
    hourly: hourlyList,
    fetchedAt,
  };
}

/** Urai respons geocoding Open-Meteo menjadi daftar kota. */
export function parseGeocodingResponse(json: unknown): WeatherCity[] {
  const root = json as Record<string, unknown> | null;
  const results = Array.isArray(root?.results) ? root.results : [];
  const cities: WeatherCity[] = [];
  for (const item of results) {
    const r = item as Record<string, unknown>;
    const candidate: WeatherCity = {
      name: typeof r.name === 'string' ? r.name : '',
      admin: typeof r.admin1 === 'string' ? r.admin1 : undefined,
      country: typeof r.country === 'string' ? r.country : undefined,
      latitude: num(r.latitude) ?? Number.NaN,
      longitude: num(r.longitude) ?? Number.NaN,
    };
    if (isValidCity(candidate)) cities.push(candidate);
  }
  return cities;
}

/** Ambil cuaca terbaru kota ini dari Open-Meteo lalu simpan ke cache. */
export async function fetchWeather(city: WeatherCity): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
    hourly: 'temperature_2m,weather_code',
    daily: 'temperature_2m_max,temperature_2m_min',
    timezone: 'auto',
    forecast_days: '2',
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);
  const json: unknown = await response.json();
  const data = parseWeatherResponse(json, city, Date.now());
  await saveCachedWeather(data);
  return data;
}

/** Cari kota berdasarkan nama lewat geocoding Open-Meteo. */
export async function searchCities(
  query: string,
  language: Language,
): Promise<WeatherCity[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const params = new URLSearchParams({
    name: trimmed,
    count: '8',
    language: language === 'en' ? 'en' : 'id',
    format: 'json',
  });
  const response = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?${params}`,
  );
  if (!response.ok) throw new Error(`Open-Meteo geocoding HTTP ${response.status}`);
  const json: unknown = await response.json();
  return parseGeocodingResponse(json);
}
