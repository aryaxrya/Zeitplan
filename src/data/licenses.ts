/**
 * Data "Lisensi sumber terbuka" untuk layar Lisensi di aplikasi.
 *
 * Hanya pustaka, font, dan ikon yang BENAR-BENAR dipakai Zeitplan yang
 * dicantumkan di sini. Pustaka Android/Kotlin dan model machine learning
 * yang ada di daftar lisensi aplikasi lain (mis. Auvalys) TIDAK dicantumkan
 * karena tidak dipakai Zeitplan.
 */

export interface LicenseItem {
  name: string;
  version?: string;
  license: string;
  source: string;
  description: string;
  licenseSummary: string;
}

export interface LicenseGroup {
  id: string;
  title: string;
  items: LicenseItem[];
}

const MIT_SUMMARY =
  'Boleh dipakai, disalin, diubah, dan dibagikan, termasuk untuk keperluan komersial, selama pemberitahuan hak cipta dan lisensi ini disertakan. Disediakan "sebagaimana adanya", tanpa jaminan apa pun.';

const APACHE_SUMMARY =
  'Boleh dipakai, diubah, dan dibagikan, termasuk untuk keperluan komersial, dengan syarat mencantumkan pemberitahuan hak cipta, lisensi, dan perubahan yang dibuat. Lisensi ini juga memberi lisensi paten dari para kontributor.';

const ISC_SUMMARY =
  'Boleh dipakai, disalin, diubah, dan dibagikan untuk tujuan apa pun, dengan atau tanpa biaya, selama pemberitahuan hak cipta dan izin ini disertakan. Disediakan "sebagaimana adanya", tanpa jaminan apa pun.';

const OFL_SUMMARY =
  'Font bebas: boleh dipakai, dipelajari, diubah, dan dibagikan. Font tidak boleh dijual sendiri; font yang diubah harus memakai nama berbeda dan tetap berlisensi OFL.';

const CC_BY_SUMMARY =
  'Boleh dipakai, disalin, diubah, dan dibagikan, termasuk untuk keperluan komersial, selama atribusi kepada pembuatnya dicantumkan dan perubahan yang dibuat ditandai.';

export const LICENSE_GROUPS: LicenseGroup[] = [
  {
    id: 'libraries',
    title: 'Pustaka',
    items: [
      {
        name: 'expo',
        version: '^58.0.0',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description:
          'Kerangka kerja React Native: alat pengembangan, Metro bundler, dan layanan build.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'react',
        version: '19.3.0',
        license: 'MIT',
        source: 'https://github.com/facebook/react',
        description: 'Pustaka antarmuka pengguna untuk membangun komponen aplikasi.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'react-native',
        version: '0.88.1',
        license: 'MIT',
        source: 'https://github.com/facebook/react-native',
        description: 'Kerangka kerja aplikasi mobile native dengan JavaScript/TypeScript.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: '@react-native-async-storage/async-storage',
        version: '2.2.0',
        license: 'MIT',
        source: 'https://github.com/react-native-async-storage/async-storage',
        description:
          'Penyimpanan key-value lokal di HP untuk data jadwal, tugas, dan catatan.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'react-native-safe-area-context',
        version: '~5.11.1',
        license: 'MIT',
        source: 'https://github.com/th3rdwave/react-native-safe-area-context',
        description:
          'Menangani area aman layar (notch, status bar, Dynamic Island) supaya konten tidak tertutup.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-asset',
        version: '~58.0.21',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Memuat dan mengelola aset aplikasi (ikon, splash, gambar).',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-status-bar',
        version: '~58.0.5',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Mengatur tampilan status bar mengikuti tema terang/gelap.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-font',
        version: '~58.0.12',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Memuat font kustom (Inter) di aplikasi.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: '@expo-google-fonts/inter',
        version: '^0.4.3',
        license: 'MIT',
        source: 'https://github.com/google/fonts',
        description: 'Paket font Inter (berkas fontnya berlisensi OFL-1.1).',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'lucide-react-native',
        version: '^1.88.0',
        license: 'ISC',
        source: 'https://github.com/lucide-icons/lucide',
        description: 'Set ikon vektor (Lucide) untuk tab bar, tombol, dan layar.',
        licenseSummary: ISC_SUMMARY,
      },
      {
        name: 'react-native-svg',
        version: '^15.16.2',
        license: 'MIT',
        source: 'https://github.com/software-mansion/react-native-svg',
        description: 'Merender ikon SVG (dipakai oleh lucide-react-native).',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: '@expo/vector-icons',
        version: '^15.1.1',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Kumpulan ikon vektor, termasuk Material Icons.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'babel-preset-expo',
        version: '~58.0.0',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Preset Babel untuk mengubah kode TypeScript/JSX saat bundling.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-auth-session',
        version: '^58.0.20',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description:
          'Pustaka autentikasi dari ekosistem Expo yang tercantum sebagai dependensi proyek; login Google Zeitplan memakai SDK native.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-web-browser',
        version: '^58.1.0',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Pustaka browser sistem dari ekosistem Expo yang tercantum sebagai dependensi proyek.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-notifications',
        version: '^58.1.11',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Meminta izin notifikasi aplikasi ke sistem HP.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-image-picker',
        version: '^58.0.10',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Memilih dan memotong foto profil dari galeri HP.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: '@react-native-community/datetimepicker',
        version: '^9.3.0',
        license: 'MIT',
        source: 'https://github.com/react-native-datetimepicker/datetimepicker',
        description: 'Pemilih tanggal dan jam native (dipakai untuk deadline tugas dan jam agenda).',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-clipboard',
        version: '^58.0.4',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Menyalin data ekspor (JSON) ke clipboard.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-blur',
        version: '~58.0.6',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Pustaka efek blur dari ekosistem Expo yang tercantum sebagai dependensi proyek.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-linear-gradient',
        version: '~58.0.4',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Gradasi pastel untuk latar layar, tombol, kartu cuaca, dan tabel.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-media-library',
        version: '~58.0.14',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Menyimpan gambar QRIS Traktir admin ke galeri HP.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-sharing',
        version: '~58.0.24',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Membagikan gambar QRIS Traktir admin ke aplikasi lain.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-file-system',
        version: '~58.0.16',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Menulis data jadwal untuk widget layar beranda Android.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'react-native-view-shot',
        version: '^6.4.0',
        license: 'MIT',
        source: 'https://github.com/gre/react-native-view-shot',
        description: 'Menangkap tabel mingguan menjadi gambar PNG untuk diunduh ke galeri.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-image-manipulator',
        version: '^58.0.16',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Pustaka pengolahan gambar dari ekosistem Expo yang tercantum sebagai dependensi proyek.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: '@react-native-google-signin/google-signin',
        version: '^17.0.0',
        license: 'MIT',
        source: 'https://github.com/react-native-google-signin/google-signin',
        description: 'Login Google native di Android untuk membuktikan identitas akun.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-document-picker',
        version: '~58.0.5',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Memilih file cadangan JSON saat memulihkan data.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'xlsx (SheetJS)',
        version: '^0.18.5',
        license: 'Apache-2.0',
        source: 'https://sheetjs.com',
        description: 'Membuat file Excel (.xlsx) dari tabel jadwal bersama.',
        licenseSummary: APACHE_SUMMARY,
      },
      {
        name: 'typescript',
        version: '~5.9.2',
        license: 'Apache-2.0',
        source: 'https://github.com/microsoft/TypeScript',
        description: 'Pemeriksa tipe statis untuk kode TypeScript (waktu pengembangan).',
        licenseSummary: APACHE_SUMMARY,
      },
    ],
  },
  {
    id: 'fonts',
    title: 'Font',
    items: [
      {
        name: 'Inter',
        license: 'OFL-1.1',
        source: 'https://github.com/google/fonts',
        description:
          'Font utama aplikasi. Font antarmuka yang dirancang oleh Rasmus Andersson, dipakai untuk semua teks di Zeitplan.',
        licenseSummary: OFL_SUMMARY,
      },
    ],
  },
  {
    id: 'icons',
    title: 'Ikon',
    items: [
      {
        name: 'Material Icons (Rounded)',
        license: 'Apache-2.0',
        source: 'https://github.com/google/material-design-icons',
        description:
          'Set ikon Material Design Google, gaya Rounded, dipakai untuk tombol pengaturan dan ikon lain di aplikasi.',
        licenseSummary: APACHE_SUMMARY,
      },
      {
        name: 'Lucide icons',
        license: 'ISC (icons derived from Feather: MIT)',
        source: 'https://github.com/lucide-icons/lucide',
        description:
          'Set ikon open-source turunan Feather, dipakai untuk tab bar dan sebagian besar ikon di aplikasi.',
        licenseSummary: ISC_SUMMARY,
      },
    ],
  },
  {
    id: 'data',
    title: 'Data',
    items: [
      {
        name: 'Open-Meteo (data cuaca)',
        license: 'CC BY 4.0',
        source: 'https://open-meteo.com',
        description:
          'Data cuaca dan pencarian kota untuk Smart Weather Card di Beranda. Kota dipilih manual oleh pengguna; yang terkirim ke Open-Meteo hanya nama kota yang dicari dan koordinat kota terpilih, tanpa akun dan tanpa izin lokasi.',
        licenseSummary: CC_BY_SUMMARY,
      },
    ],
  },
];


const MIT_SUMMARY_EN =
  'May be used, copied, modified, and distributed, including commercially, provided the copyright and license notices are included. Provided "as is", without warranty.';
const APACHE_SUMMARY_EN =
  'May be used, modified, and distributed, including commercially, provided copyright, license, and change notices are included. It also grants a patent license from contributors.';
const ISC_SUMMARY_EN =
  'May be used, copied, modified, and distributed for any purpose, with or without fee, provided the copyright and permission notices are included. Provided "as is", without warranty.';
const OFL_SUMMARY_EN =
  'Free font: may be used, studied, modified, and distributed. The font itself may not be sold; modified fonts must use a different name and remain under the OFL.';
const CC_BY_SUMMARY_EN =
  'May be used, copied, modified, and distributed, including commercially, provided attribution is given and changes are indicated.';

const DESCRIPTION_EN: Record<string, string> = {
  expo: 'React Native framework: development tools, Metro bundler, and build services.',
  react: 'User-interface library for building app components.',
  'react-native': 'Framework for native mobile apps with JavaScript/TypeScript.',
  '@react-native-async-storage/async-storage':
    'Local key-value storage on the phone for schedule, task, and note data.',
  'react-native-safe-area-context':
    'Handles screen safe areas (notch and status bar) so content is not covered.',
  'expo-asset': 'Loads and manages app assets such as icons, splash, and images.',
  'expo-status-bar': 'Controls the status bar appearance for light/dark themes.',
  'expo-font': 'Loads the custom Inter font in the app.',
  '@expo-google-fonts/inter': 'Inter font package (the font files are OFL-1.1).',
  'lucide-react-native': 'Vector icon set (Lucide) for the tab bar, buttons, and screens.',
  'react-native-svg': 'Renders SVG icons (used by lucide-react-native).',
  '@expo/vector-icons': 'Vector icon collection, including Material Icons.',
  'babel-preset-expo': 'Babel preset that transforms TypeScript/JSX code during bundling.',
  'expo-auth-session':
    'Authentication library from the Expo ecosystem listed as a project dependency; Zeitplan Google sign-in uses the native SDK.',
  'expo-web-browser':
    'System-browser library from the Expo ecosystem listed as a project dependency.',
  'expo-notifications': 'Requests notification permission and schedules system reminders.',
  'expo-image-picker': 'Picks and crops profile and note photos from the phone gallery.',
  '@react-native-community/datetimepicker':
    'Native date and time picker for task deadlines and event times.',
  'expo-clipboard': 'Copies exported JSON data to the clipboard.',
  'expo-blur': 'Blur-effect library from the Expo ecosystem listed as a project dependency.',
  'expo-linear-gradient': 'Pastel gradients for screen backgrounds, buttons, weather card, and tables.',
  'expo-media-library': 'Saves generated PNG images to the phone gallery.',
  'expo-sharing': 'Shares backup files, images, Excel files, and schedule links with other apps.',
  'expo-file-system': 'Writes backup, Excel, note-photo, and Android home-screen widget files.',
  'react-native-view-shot': 'Captures the weekly table and streak card as PNG images.',
  'expo-image-manipulator':
    'Image-processing library from the Expo ecosystem listed as a project dependency.',
  '@react-native-google-signin/google-signin':
    'Native Google sign-in on Android to verify account identity.',
  'expo-document-picker': 'Picks a JSON backup file when restoring data.',
  'xlsx (SheetJS)': 'Creates Excel (.xlsx) files from shared schedule tables.',
  typescript: 'Static type checker for TypeScript code (development time).',
  Inter: 'Main app font, designed by Rasmus Andersson and used for all Zeitplan text.',
  'Material Icons (Rounded)':
    'Google Material Design icon set, Rounded style, used for settings buttons and other app icons.',
  'Lucide icons':
    'Open-source icon set derived from Feather, used for the tab bar and most app icons.',
  'Open-Meteo (data cuaca)':
    'Weather and city-search data for the Home Smart Weather Card. The city is chosen manually; only the searched city name and selected coordinates are sent to Open-Meteo, with no account and no location permission.',
};

/** Deskripsi + ringkasan lisensi mengikuti bahasa aplikasi. */
export function localizedLicenseText(
  item: LicenseItem,
  language: 'id' | 'en',
): { description: string; licenseSummary: string } {
  if (language !== 'en') {
    return { description: item.description, licenseSummary: item.licenseSummary };
  }
  const summary =
    item.licenseSummary === MIT_SUMMARY
      ? MIT_SUMMARY_EN
      : item.licenseSummary === APACHE_SUMMARY
        ? APACHE_SUMMARY_EN
        : item.licenseSummary === ISC_SUMMARY
          ? ISC_SUMMARY_EN
          : item.licenseSummary === OFL_SUMMARY
            ? OFL_SUMMARY_EN
            : item.licenseSummary === CC_BY_SUMMARY
              ? CC_BY_SUMMARY_EN
              : item.licenseSummary;
  return {
    description: DESCRIPTION_EN[item.name] ?? item.description,
    licenseSummary: summary,
  };
}
