/**
 * Hari penting + ucapan (v2.1.8): daftar hari penting tanggal tetap
 * (berlaku tiap tahun) dan hari besar yang tanggalnya berpindah
 * (2026–2028), beserta nama, judul ucapan, dan pesan ucapan dalam
 * Bahasa Indonesia dan English.
 *
 * Sumber verifikasi tanggal berpindah (dicek 2026-12-28):
 * - 2026: SKB 3 Menteri Nomor 1497 Tahun 2025 (Menteri Agama),
 *   Nomor 2 Tahun 2025 (Menteri Ketenagakerjaan), Nomor 5 Tahun 2025
 *   (Menteri PANRB) tentang Hari Libur Nasional dan Cuti Bersama
 *   Tahun 2026 — daftar resmi diumumkan Kanwil Kementerian Agama
 *   Provinsi Jawa Timur (jatim.kemenag.go.id).
 * - 2027: SKB 3 Menteri Nomor 1205 Tahun 2026, Nomor 3 Tahun 2026,
 *   Nomor 2 Tahun 2026 (ditetapkan 15 September 2026) — daftar resmi
 *   diterbitkan Badan Komunikasi Pemerintah RI (bakom.go.id) dan
 *   dokumen SKB di JDIH Kemnaker (jdih.kemnaker.go.id). Catatan SKB:
 *   tanggal 1 Ramadan, Idul Fitri, dan Idul Adha 1448 H ditetapkan
 *   final lewat Keputusan Menteri Agama, jadi bisa bergeser ±1 hari
 *   dari daftar ini.
 * - 2028: SKB resmi BELUM terbit saat file ini ditulis, jadi tanggal
 *   2028 adalah PERKIRAAN kalender (dihitung dari kalender Hijriah
 *   Umm al-Qura, computus Paskah, dan siklus Imlek/Nyepi/Waisak;
 *   dirujuk dari kalenderlibur.id, kalenderbali.com, dan
 *   globalholidayscalendar.com yang menandai 2028 sebagai proyeksi).
 *   Tanggal Islam 2028 bisa bergeser ±1 hari menunggu sidang isbat
 *   dan SKB 3 Menteri tahun 2027/2028. Perbarui daftar ini saat SKB
 *   2028 resmi terbit.
 *
 * Idul Fitri diucapkan pada hari pertama (1 Syawal) saja, bukan dua
 * hari berturut-turut, supaya notifikasi tidak dobel.
 *
 * Fungsi di file ini murni (tanpa AsyncStorage/jaringan) agar bisa
 * diuji dengan Node. Penjadwalan notifikasinya ada di
 * notifications.ts; tampilannya di NotificationsScreen.
 */
import type { Language } from './i18n';
import { addDaysKey, parseKey, toKey } from './dates';

/** Jenis ikon ucapan; dipetakan ke ikon Lucide di layar. */
export type HolidayIconKind =
  | 'sparkles'
  | 'flower'
  | 'droplets'
  | 'heartPulse'
  | 'book'
  | 'earth'
  | 'briefcase'
  | 'graduation'
  | 'sunrise'
  | 'landmark'
  | 'leaf'
  | 'baby'
  | 'tree'
  | 'flag'
  | 'shield'
  | 'users'
  | 'award'
  | 'heart'
  | 'gift'
  | 'moon'
  | 'party'
  | 'star'
  | 'cross'
  | 'church'
  | 'sun'
  | 'handshake';

export interface HolidayDef {
  id: string;
  nameId: string;
  nameEn: string;
  /** Judul ucapan, mis. "Selamat Hari Kemerdekaan!" */
  greetingId: string;
  greetingEn: string;
  /** Pesan ucapan hangat satu-dua kalimat. */
  messageId: string;
  messageEn: string;
  icon: HolidayIconKind;
  /** Tanggal tetap tiap tahun (bulan 1-12, tanggal 1-31). */
  fixed?: { month: number; day: number };
}

/** Satu kemunculan hari penting pada tanggal tertentu. */
export interface HolidayOccurrence {
  def: HolidayDef;
  /** "YYYY-MM-DD" */
  dateKey: string;
}

const FIXED_HOLIDAYS: HolidayDef[] = [
  {
    id: 'tahun-baru',
    nameId: 'Tahun Baru Masehi',
    nameEn: "New Year's Day",
    greetingId: 'Selamat Tahun Baru!',
    greetingEn: 'Happy New Year!',
    messageId:
      'Semoga tahun ini membawa kesehatan, rezeki, dan semua rencanamu berjalan lancar.',
    messageEn:
      'May this year bring you health, good fortune, and smooth progress on all your plans.',
    icon: 'sparkles',
    fixed: { month: 1, day: 1 },
  },
  {
    id: 'hari-perempuan',
    nameId: 'Hari Perempuan Internasional',
    nameEn: "International Women's Day",
    greetingId: 'Selamat Hari Perempuan Internasional!',
    greetingEn: "Happy International Women's Day!",
    messageId:
      'Terima kasih untuk semua perempuan hebat yang menginspirasi dengan karya dan keteguhannya.',
    messageEn:
      'Thank you to all the amazing women who inspire us with their work and strength.',
    icon: 'flower',
    fixed: { month: 3, day: 8 },
  },
  {
    id: 'hari-air',
    nameId: 'Hari Air Sedunia',
    nameEn: 'World Water Day',
    greetingId: 'Selamat Hari Air Sedunia!',
    greetingEn: 'Happy World Water Day!',
    messageId:
      'Air adalah sumber kehidupan. Yuk, hemat dan jaga kebersihan air untuk masa depan kita bersama.',
    messageEn:
      'Water is the source of life. Let us save it and keep it clean for our shared future.',
    icon: 'droplets',
    fixed: { month: 3, day: 22 },
  },
  {
    id: 'hari-kesehatan',
    nameId: 'Hari Kesehatan Sedunia',
    nameEn: 'World Health Day',
    greetingId: 'Selamat Hari Kesehatan Sedunia!',
    greetingEn: 'Happy World Health Day!',
    messageId:
      'Jaga tubuhmu baik-baik: cukup istirahat, makan bergizi, dan jangan lupa bergerak hari ini.',
    messageEn:
      'Take good care of your body: rest well, eat nourishing food, and remember to move today.',
    icon: 'heartPulse',
    fixed: { month: 4, day: 7 },
  },
  {
    id: 'hari-kartini',
    nameId: 'Hari Kartini',
    nameEn: 'Kartini Day',
    greetingId: 'Selamat Hari Kartini!',
    greetingEn: 'Happy Kartini Day!',
    messageId:
      'Habis gelap terbitlah terang. Semangat Kartini mengingatkan kita bahwa pendidikan membuka jalan bagi semua.',
    messageEn:
      'After darkness comes light. Kartini reminds us that education opens the way for everyone.',
    icon: 'book',
    fixed: { month: 4, day: 21 },
  },
  {
    id: 'hari-bumi',
    nameId: 'Hari Bumi',
    nameEn: 'Earth Day',
    greetingId: 'Selamat Hari Bumi!',
    greetingEn: 'Happy Earth Day!',
    messageId:
      'Bumi adalah rumah kita satu-satunya. Langkah kecilmu hari ini berarti besar untuk masa depannya.',
    messageEn:
      'Earth is our only home. Your small step today means a great deal for its future.',
    icon: 'earth',
    fixed: { month: 4, day: 22 },
  },
  {
    id: 'hari-buruh',
    nameId: 'Hari Buruh Internasional',
    nameEn: 'International Labour Day',
    greetingId: 'Selamat Hari Buruh!',
    greetingEn: 'Happy Labour Day!',
    messageId:
      'Terima kasih untuk setiap pekerja yang membangun negeri ini dengan keringat dan ketekunannya.',
    messageEn:
      'Thank you to every worker who builds this country with sweat and perseverance.',
    icon: 'briefcase',
    fixed: { month: 5, day: 1 },
  },
  {
    id: 'hari-pendidikan',
    nameId: 'Hari Pendidikan Nasional',
    nameEn: 'National Education Day',
    greetingId: 'Selamat Hari Pendidikan Nasional!',
    greetingEn: 'Happy National Education Day!',
    messageId:
      'Ing ngarsa sung tuladha, ing madya mangun karsa, tut wuri handayani. Terus belajar, terus bertumbuh.',
    messageEn:
      'Keep learning and keep growing — education is the light that guides every generation.',
    icon: 'graduation',
    fixed: { month: 5, day: 2 },
  },
  {
    id: 'hari-kebangkitan',
    nameId: 'Hari Kebangkitan Nasional',
    nameEn: 'National Awakening Day',
    greetingId: 'Selamat Hari Kebangkitan Nasional!',
    greetingEn: 'Happy National Awakening Day!',
    messageId:
      'Semangat Budi Utomo mengingatkan kita: bangkit bersama, maju bersama untuk Indonesia.',
    messageEn:
      'The spirit of Budi Utomo reminds us: rise together, move forward together for Indonesia.',
    icon: 'sunrise',
    fixed: { month: 5, day: 20 },
  },
  {
    id: 'hari-pancasila',
    nameId: 'Hari Lahir Pancasila',
    nameEn: 'Pancasila Day',
    greetingId: 'Selamat Hari Lahir Pancasila!',
    greetingEn: 'Happy Pancasila Day!',
    messageId:
      'Pancasila adalah jiwa bangsa. Mari amalkan nilai-nilainya dalam hidup sehari-hari.',
    messageEn:
      'Pancasila is the soul of the nation. Let us live its values in our daily lives.',
    icon: 'landmark',
    fixed: { month: 6, day: 1 },
  },
  {
    id: 'hari-lingkungan',
    nameId: 'Hari Lingkungan Hidup Sedunia',
    nameEn: 'World Environment Day',
    greetingId: 'Selamat Hari Lingkungan Hidup Sedunia!',
    greetingEn: 'Happy World Environment Day!',
    messageId:
      'Alam menjaga kita, kini giliran kita menjaga alam. Mulai dari hal kecil di sekitar kita.',
    messageEn:
      'Nature takes care of us; now it is our turn to take care of nature, starting small.',
    icon: 'leaf',
    fixed: { month: 6, day: 5 },
  },
  {
    id: 'hari-anak',
    nameId: 'Hari Anak Nasional',
    nameEn: "National Children's Day",
    greetingId: 'Selamat Hari Anak Nasional!',
    greetingEn: "Happy National Children's Day!",
    messageId:
      'Anak adalah masa depan bangsa. Semoga setiap anak Indonesia tumbuh sehat, cerdas, dan bahagia.',
    messageEn:
      'Children are the future of the nation. May every Indonesian child grow up healthy, smart, and happy.',
    icon: 'baby',
    fixed: { month: 7, day: 23 },
  },
  {
    id: 'hari-pramuka',
    nameId: 'Hari Pramuka',
    nameEn: 'Scout Day',
    greetingId: 'Selamat Hari Pramuka!',
    greetingEn: 'Happy Scout Day!',
    messageId:
      'Salam Pramuka! Semoga semangat Dasa Darma terus hidup dalam setiap langkahmu.',
    messageEn:
      'Scout salute! May the spirit of the Scout Law live on in everything you do.',
    icon: 'tree',
    fixed: { month: 8, day: 14 },
  },
  {
    id: 'hut-ri',
    nameId: 'Hari Kemerdekaan Republik Indonesia',
    nameEn: 'Independence Day of Indonesia',
    greetingId: 'Selamat Hari Kemerdekaan!',
    greetingEn: 'Happy Independence Day!',
    messageId:
      'Dirgahayu Republik Indonesia! Merdeka bukan hanya kata, tapi semangat untuk terus berkarya bagi negeri.',
    messageEn:
      'Long live the Republic of Indonesia! Independence is not just a word, but a spirit to keep creating for the nation.',
    icon: 'flag',
    fixed: { month: 8, day: 17 },
  },
  {
    id: 'hari-kesaktian-pancasila',
    nameId: 'Hari Kesaktian Pancasila',
    nameEn: 'Pancasila Sanctity Day',
    greetingId: 'Selamat Hari Kesaktian Pancasila!',
    greetingEn: 'Happy Pancasila Sanctity Day!',
    messageId:
      'Mari kenang jasa para pahlawan dan jaga Pancasila sebagai dasar negara kita.',
    messageEn:
      'Let us honor our heroes and guard Pancasila as the foundation of our nation.',
    icon: 'shield',
    fixed: { month: 10, day: 1 },
  },
  {
    id: 'hari-batik',
    nameId: 'Hari Batik Nasional',
    nameEn: 'National Batik Day',
    greetingId: 'Selamat Hari Batik Nasional!',
    greetingEn: 'Happy National Batik Day!',
    messageId:
      'Batik adalah warisan budaya kita yang diakui dunia. Bangga memakai batik hari ini!',
    messageEn:
      'Batik is our cultural heritage recognized by the world. Wear it with pride today!',
    icon: 'flower',
    fixed: { month: 10, day: 2 },
  },
  {
    id: 'hari-santri',
    nameId: 'Hari Santri Nasional',
    nameEn: 'National Santri Day',
    greetingId: 'Selamat Hari Santri Nasional!',
    greetingEn: 'Happy National Santri Day!',
    messageId:
      'Santri adalah penjaga tradisi dan pejuang ilmu. Semoga semangat Resolusi Jihad terus menyala.',
    messageEn:
      'Santri are guardians of tradition and seekers of knowledge. May their spirit keep burning bright.',
    icon: 'book',
    fixed: { month: 10, day: 22 },
  },
  {
    id: 'hari-sumpah-pemuda',
    nameId: 'Hari Sumpah Pemuda',
    nameEn: 'Youth Pledge Day',
    greetingId: 'Selamat Hari Sumpah Pemuda!',
    greetingEn: 'Happy Youth Pledge Day!',
    messageId:
      'Satu nusa, satu bangsa, satu bahasa: Indonesia. Pemuda hari ini, pemimpin masa depan.',
    messageEn:
      'One homeland, one nation, one language: Indonesia. The youth of today are the leaders of tomorrow.',
    icon: 'users',
    fixed: { month: 10, day: 28 },
  },
  {
    id: 'hari-pahlawan',
    nameId: 'Hari Pahlawan',
    nameEn: "Heroes' Day",
    greetingId: 'Selamat Hari Pahlawan!',
    greetingEn: "Happy Heroes' Day!",
    messageId:
      'Bangsa yang besar adalah bangsa yang menghargai jasa para pahlawannya. Terima kasih, para pahlawan.',
    messageEn:
      'A great nation honors its heroes. Thank you to all who sacrificed for this country.',
    icon: 'award',
    fixed: { month: 11, day: 10 },
  },
  {
    id: 'hari-guru',
    nameId: 'Hari Guru Nasional',
    nameEn: "National Teachers' Day",
    greetingId: 'Selamat Hari Guru!',
    greetingEn: "Happy Teachers' Day!",
    messageId:
      'Guru adalah pelita dalam kegelapan. Terima kasih atas ilmu dan kesabaranmu, wahai para guru.',
    messageEn:
      'Teachers are lamps in the darkness. Thank you for your knowledge and patience.',
    icon: 'book',
    fixed: { month: 11, day: 25 },
  },
  {
    id: 'hari-ibu',
    nameId: 'Hari Ibu',
    nameEn: "Mother's Day",
    greetingId: 'Selamat Hari Ibu!',
    greetingEn: "Happy Mother's Day!",
    messageId:
      'Untuk ibu, sumber kasih yang tak pernah habis. Terima kasih untuk segalanya, Bu.',
    messageEn:
      'For mothers, an endless source of love. Thank you for everything, Mom.',
    icon: 'heart',
    fixed: { month: 12, day: 22 },
  },
  {
    id: 'natal',
    nameId: 'Hari Raya Natal',
    nameEn: 'Christmas Day',
    greetingId: 'Selamat Natal!',
    greetingEn: 'Merry Christmas!',
    messageId:
      'Semoga damai dan sukacita Natal menyertai kamu dan keluarga di mana pun berada.',
    messageEn:
      'May the peace and joy of Christmas be with you and your family wherever you are.',
    icon: 'gift',
    fixed: { month: 12, day: 25 },
  },
];

const MOVABLE_DEFS: HolidayDef[] = [
  {
    id: 'isra-mikraj',
    nameId: 'Isra Mikraj Nabi Muhammad SAW',
    nameEn: "Isra and Mi'raj of Prophet Muhammad",
    greetingId: 'Selamat memperingati Isra Mikraj Nabi Muhammad SAW.',
    greetingEn: "Blessed Isra and Mi'raj of Prophet Muhammad.",
    messageId:
      'Semoga perjalanan agung ini menginspirasi kita untuk semakin taat, sabar, dan bersyukur.',
    messageEn:
      'May this sacred journey inspire us to grow in devotion, patience, and gratitude.',
    icon: 'moon',
  },
  {
    id: 'imlek',
    nameId: 'Tahun Baru Imlek',
    nameEn: 'Lunar New Year (Imlek)',
    greetingId: 'Selamat Tahun Baru Imlek!',
    greetingEn: 'Happy Lunar New Year!',
    messageId:
      'Gong Xi Fa Cai! Semoga tahun ini penuh keberuntungan, kesehatan, dan kemakmuran untukmu dan keluarga.',
    messageEn:
      'Gong Xi Fa Cai! May this year bring you and your family luck, health, and prosperity.',
    icon: 'party',
  },
  {
    id: 'nyepi',
    nameId: 'Hari Suci Nyepi',
    nameEn: 'Nyepi Day',
    greetingId: 'Selamat Hari Raya Nyepi.',
    greetingEn: 'Happy Nyepi Day.',
    messageId:
      'Selamat menjalankan Catur Brata Penyepian. Semoga hening hari ini membawa kedamaian dan awal yang bersih.',
    messageEn:
      'May the silence of Nyepi bring you peace and a clean new beginning.',
    icon: 'sunrise',
  },
  {
    id: 'idul-fitri',
    nameId: 'Idul Fitri',
    nameEn: 'Eid al-Fitr',
    greetingId: 'Selamat Idul Fitri!',
    greetingEn: 'Happy Eid al-Fitr!',
    messageId:
      'Minal aidin wal faizin, mohon maaf lahir dan batin. Semoga amal ibadah kita diterima dan hati kembali suci.',
    messageEn:
      'Eid Mubarak! May your fast and prayers be accepted, and may your heart be renewed in purity.',
    icon: 'star',
  },
  {
    id: 'jumat-agung',
    nameId: 'Jumat Agung (Wafat Yesus Kristus)',
    nameEn: 'Good Friday',
    greetingId: 'Selamat memperingati Jumat Agung.',
    greetingEn: 'Blessed Good Friday.',
    messageId:
      'Semoga pengorbanan Kristus mengingatkan kita akan kasih, pengampunan, dan harapan.',
    messageEn:
      "May Christ's sacrifice remind us of love, forgiveness, and hope.",
    icon: 'cross',
  },
  {
    id: 'paskah',
    nameId: 'Paskah (Kebangkitan Yesus Kristus)',
    nameEn: 'Easter',
    greetingId: 'Selamat Paskah!',
    greetingEn: 'Happy Easter!',
    messageId:
      'Semoga kebangkitan Kristus membawa harapan dan sukacita baru dalam hidupmu.',
    messageEn:
      'May the resurrection of Christ bring new hope and joy into your life.',
    icon: 'sunrise',
  },
  {
    id: 'kenaikan',
    nameId: 'Kenaikan Yesus Kristus',
    nameEn: 'Ascension Day',
    greetingId: 'Selamat memperingati Kenaikan Yesus Kristus.',
    greetingEn: 'Blessed Ascension Day.',
    messageId:
      'Semoga berkat dan damai sejahtera menyertai langkahmu hari ini dan seterusnya.',
    messageEn:
      'May blessings and peace accompany your steps today and always.',
    icon: 'church',
  },
  {
    id: 'waisak',
    nameId: 'Hari Raya Waisak',
    nameEn: 'Vesak Day',
    greetingId: 'Selamat Hari Raya Waisak.',
    greetingEn: 'Happy Vesak Day.',
    messageId:
      'Semoga cahaya Waisak membawa kedamaian, kebijaksanaan, dan welas asih bagi semua makhluk.',
    messageEn:
      'May the light of Vesak bring peace, wisdom, and compassion to all beings.',
    icon: 'sun',
  },
  {
    id: 'idul-adha',
    nameId: 'Idul Adha',
    nameEn: 'Eid al-Adha',
    greetingId: 'Selamat Idul Adha!',
    greetingEn: 'Happy Eid al-Adha!',
    messageId:
      'Semoga semangat berkurban dan keikhlasan Nabi Ibrahim menginspirasi kita untuk berbagi dengan sesama.',
    messageEn:
      "May the spirit of sacrifice and Prophet Ibrahim's sincerity inspire us to share with others.",
    icon: 'handshake',
  },
  {
    id: 'tahun-baru-islam',
    nameId: 'Tahun Baru Islam',
    nameEn: 'Islamic New Year',
    greetingId: 'Selamat Tahun Baru Islam!',
    greetingEn: 'Happy Islamic New Year!',
    messageId:
      'Semoga tahun hijriah yang baru membawa keberkahan dan semangat hijrah menuju kebaikan.',
    messageEn:
      'May the new Hijri year bring blessings and a renewed spirit to move toward goodness.',
    icon: 'moon',
  },
  {
    id: 'maulid',
    nameId: 'Maulid Nabi Muhammad SAW',
    nameEn: 'Mawlid of Prophet Muhammad',
    greetingId: 'Selamat memperingati Maulid Nabi Muhammad SAW.',
    greetingEn: 'Blessed Mawlid of Prophet Muhammad.',
    messageId:
      'Semoga kita dapat meneladani akhlak mulia Rasulullah dalam kehidupan sehari-hari.',
    messageEn:
      "May we follow the Prophet's noble character in our daily lives.",
    icon: 'book',
  },
];

/**
 * Tanggal hari besar berpindah 2026–2028 ("YYYY-MM-DD", hari pertama
 * untuk Idul Fitri). 2026 & 2027 resmi SKB 3 Menteri; 2028 perkiraan
 * kalender (lihat komentar sumber di atas file).
 */
const MOVABLE_DATES: { id: string; dateKey: string }[] = [
  // 2026 — SKB 3 Menteri 1497/2/5 Tahun 2025 (resmi)
  { id: 'isra-mikraj', dateKey: '2026-01-16' },
  { id: 'imlek', dateKey: '2026-02-17' },
  { id: 'nyepi', dateKey: '2026-03-19' },
  { id: 'idul-fitri', dateKey: '2026-03-21' },
  { id: 'jumat-agung', dateKey: '2026-04-03' },
  { id: 'paskah', dateKey: '2026-04-05' },
  { id: 'kenaikan', dateKey: '2026-05-14' },
  { id: 'idul-adha', dateKey: '2026-05-27' },
  { id: 'waisak', dateKey: '2026-05-31' },
  { id: 'tahun-baru-islam', dateKey: '2026-06-16' },
  { id: 'maulid', dateKey: '2026-08-25' },
  // 2027 — SKB 3 Menteri 1205/3/2 Tahun 2026 (resmi; tanggal Islam
  // final lewat Keputusan Menteri Agama, bisa geser ±1 hari)
  { id: 'isra-mikraj', dateKey: '2027-01-05' },
  { id: 'imlek', dateKey: '2027-02-06' },
  { id: 'nyepi', dateKey: '2027-03-08' },
  { id: 'idul-fitri', dateKey: '2027-03-10' },
  { id: 'jumat-agung', dateKey: '2027-03-26' },
  { id: 'paskah', dateKey: '2027-03-28' },
  { id: 'kenaikan', dateKey: '2027-05-06' },
  { id: 'idul-adha', dateKey: '2027-05-17' },
  { id: 'waisak', dateKey: '2027-05-20' },
  { id: 'tahun-baru-islam', dateKey: '2027-06-06' },
  { id: 'maulid', dateKey: '2027-08-15' },
  { id: 'isra-mikraj', dateKey: '2027-12-26' },
  // 2028 — PERKIRAAN kalender (SKB resmi belum terbit; tanggal Islam
  // bisa geser ±1 hari menunggu sidang isbat)
  { id: 'imlek', dateKey: '2028-01-26' },
  { id: 'idul-fitri', dateKey: '2028-02-26' },
  { id: 'nyepi', dateKey: '2028-03-26' },
  { id: 'jumat-agung', dateKey: '2028-04-14' },
  { id: 'paskah', dateKey: '2028-04-16' },
  { id: 'idul-adha', dateKey: '2028-05-05' },
  { id: 'waisak', dateKey: '2028-05-09' },
  { id: 'kenaikan', dateKey: '2028-05-25' },
  { id: 'tahun-baru-islam', dateKey: '2028-05-25' },
  { id: 'maulid', dateKey: '2028-08-03' },
  { id: 'isra-mikraj', dateKey: '2028-12-14' },
];

const DEF_BY_ID = new Map<string, HolidayDef>(
  [...FIXED_HOLIDAYS, ...MOVABLE_DEFS].map((d) => [d.id, d]),
);

/**
 * Semua ucapan hari penting dalam rentang tanggal [rangeStart, rangeEnd]
 * (inklusif), terurut tanggal lalu nama. Hari tetap dihasilkan untuk
 * setiap tahun yang tersentuh rentang; hari berpindah dari daftar
 * tanggal eksplisit 2026–2028.
 */
export function holidaysInRange(rangeStart: string, rangeEnd: string): HolidayOccurrence[] {
  if (rangeStart > rangeEnd) return [];
  const result: HolidayOccurrence[] = [];
  const fromYear = parseKey(rangeStart).getFullYear();
  const toYear = parseKey(rangeEnd).getFullYear();
  for (const def of FIXED_HOLIDAYS) {
    if (!def.fixed) continue;
    for (let year = fromYear; year <= toYear; year++) {
      const dateKey = toKey(new Date(year, def.fixed.month - 1, def.fixed.day));
      if (dateKey >= rangeStart && dateKey <= rangeEnd) result.push({ def, dateKey });
    }
  }
  for (const entry of MOVABLE_DATES) {
    if (entry.dateKey < rangeStart || entry.dateKey > rangeEnd) continue;
    const def = DEF_BY_ID.get(entry.id);
    if (def) result.push({ def, dateKey: entry.dateKey });
  }
  result.sort((a, b) =>
    a.dateKey === b.dateKey
      ? a.def.nameId.localeCompare(b.def.nameId)
      : a.dateKey < b.dateKey
        ? -1
        : 1,
  );
  return result;
}

/** Ucapan hari penting pada tanggal tertentu (bisa lebih dari satu). */
export function holidaysOn(dateKey: string): HolidayOccurrence[] {
  return holidaysInRange(dateKey, dateKey);
}

/** Ucapan yang akan datang mulai besok, sebanyak `limit` terdekat. */
export function upcomingHolidays(todayKey: string, limit: number): HolidayOccurrence[] {
  // Rentang 400 hari cukup untuk mengambil `limit` ucapan berikutnya
  // (ada ±33 ucapan per tahun).
  return holidaysInRange(addDaysKey(todayKey, 1), addDaysKey(todayKey, 400)).slice(
    0,
    limit,
  );
}

/** Ucapan yang sudah lewat dalam `days` hari terakhir (terbaru dulu). */
export function pastHolidays(todayKey: string, days: number): HolidayOccurrence[] {
  return holidaysInRange(addDaysKey(todayKey, -days), addDaysKey(todayKey, -1)).reverse();
}

/** Nama + judul + pesan ucapan dalam bahasa terpilih. */
export function holidayText(
  occurrence: HolidayOccurrence,
  language: Language,
): { name: string; greeting: string; message: string } {
  const { def } = occurrence;
  return language === 'en'
    ? { name: def.nameEn, greeting: def.greetingEn, message: def.messageEn }
    : { name: def.nameId, greeting: def.greetingId, message: def.messageId };
}

/**
 * Jumlah ucapan "baru" untuk badge lonceng: ucapan yang harinya
 * sudah tiba (pukul 07.00 waktu setempat) setelah terakhir Pusat
 * Notifikasi dibuka, dibatasi 30 hari terakhir supaya pengguna baru
 * tidak dibanjiri badge dari ucapan lama.
 */
export function unreadGreetingCount(
  lastOpenedAt: number | null,
  now: Date = new Date(),
): number {
  const today = toKey(now);
  const since = lastOpenedAt ?? 0;
  return holidaysInRange(addDaysKey(today, -30), today).filter((occ) => {
    const d = parseKey(occ.dateKey);
    d.setHours(7, 0, 0, 0);
    return d.getTime() > since && d.getTime() <= now.getTime();
  }).length;
}
