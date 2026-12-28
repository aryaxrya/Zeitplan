/**
 * Expo config plugin: widget layar beranda Android untuk Zeitplan.
 *
 * Dipakai saat `expo prebuild` / `eas build` (bukan di aplikasi).
 * Plugin ini menambahkan ke proyek Android:
 *  - res/xml/zeitplan_widget_info.xml   (AppWidgetProviderInfo)
 *  - res/layout/zeitplan_widget.xml     (tampilan widget / RemoteViews)
 *  - res/drawable/widget_bg_*.xml       (gradasi latar per preset tema)
 *  - res/drawable/widget_pill_*.xml     (pill tanggal terang/gelap)
 *  - res/drawable/widget_row_*.xml      (baris acara terang/gelap)
 *  - res/drawable/widget_dot_*.xml      (titik warna kategori)
 *  - res/values/keep.xml                (lindungi resource widget dari shrinking)
 *  - ZeitplanWidgetProvider.kt          (AppWidgetProvider, baca widget.json)
 *  - entri <receiver> di AndroidManifest.xml
 *
 * Revisi v2.1.8: widget MENGIKUTI TEMA + BAHASA aplikasi. widget.json
 * kini membawa themePreset (preset terdekat; warna kustom dipetakan
 * di sisi aplikasi), themeDark, dan label bahasa aktif
 * (countLabel/emptyLabel/openLabel). Provider memilih drawable
 * gradasi latar + warna teks dari data itu. Layout baru: kartu
 * membulat, pill tanggal, sampai 3 acara dengan titik warna
 * kategori (drawable per warna, dipilih dari indeks "dot" di JSON).
 *
 * CATATAN KEAMANAN REMOTEVIEWS (pelajaran v2.1.2–v2.1.4, jangan
 * diulang): RemoteViews hanya boleh memanggil method beranotasi
 * @RemotableViewMethod. setInt(..., "setBackgroundColor", ...) BUKAN
 * remotable dan gagal di proses launcher ("Tidak dapat memuat
 * widget") tanpa bisa ditangkap try/catch provider. Yang dipakai di
 * sini semuanya remotable dan umum dipakai widget:
 * setBackgroundResource, setTextColor, setTextViewText,
 * setViewVisibility, setOnClickPendingIntent, setImageViewResource.
 *
 * PELAJARAN v2.1.8 (widget "Tidak dapat memuat widget" di HP arya):
 * layout TIDAK BOLEH mengandung elemen <View> polos. android.view.View
 * tidak beranotasi @RemoteView, jadi inflater RemoteViews di proses
 * launcher melempar InflateException dan widget gagal dimuat total,
 * walau provider dan resource-nya sehat. Titik warna kategori yang
 * semula <View> kini <ImageView> dengan android:src drawable oval,
 * diganti provider lewat setImageViewResource. Bukti: layout widget
 * terkompilasi di APK v2.1.7 hanya LinearLayout+TextView (bekerja),
 * APK v2.1.8 menambah View (gagal); drawable tema/titik terbukti ada
 * di resources.arsc v2.1.8 (bukan ter-strip).
 *
 * CATATAN UNTUK PENGGUNA: widget yang sudah dipasang SEBELUM update
 * ini harus dihapus dari layar beranda lalu dipasang lagi setelah
 * menginstal APK 2.1.8, supaya layout barunya tampil.
 *
 * Cara pakai (dilakukan pemilik proyek, bukan plugin ini):
 *   tambahkan "./plugins/with-zeitplan-widget/withZeitplanWidget"
 *   ke array "plugins" di app.json, lalu jalankan `eas build`.
 *
 * CommonJS, mengikuti gaya config plugin Expo (@expo/config-plugins).
 */
const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const PROVIDER_CLASS = 'id.my.zeitplan.app.ZeitplanWidgetProvider';
const PROVIDER_SHORT_NAME = '.ZeitplanWidgetProvider';

/**
 * Preset tema widget: gradasi latar terang (pastel) + gelap (pekat)
 * dan warna teksnya. Selaras preset di src/lib/theme.ts
 * (blue/purple/pink/green/orange). Warna kustom pengguna dipetakan
 * ke preset terdekat oleh aplikasi sebelum ditulis ke widget.json.
 */
const WIDGET_THEMES = {
  blue: {
    light: ['#DCEBFF', '#BDD7FF'],
    dark: ['#123E8F', '#0B2CB1'],
    textLight: '#12275E',
    mutedLight: '#3D5A99',
    mutedDark: '#C9DCFF',
  },
  purple: {
    light: ['#E7E0FF', '#D3C6FF'],
    dark: ['#3B2A7A', '#2A1D5C'],
    textLight: '#2E1E63',
    mutedLight: '#5B4A9E',
    mutedDark: '#DCD2FF',
  },
  pink: {
    light: ['#FFE0EC', '#FFC4DA'],
    dark: ['#7A1E44', '#571233'],
    textLight: '#5E1736',
    mutedLight: '#9E3D68',
    mutedDark: '#FFD3E4',
  },
  green: {
    light: ['#D3F2EC', '#AEE6DA'],
    dark: ['#0B4F45', '#073A33'],
    textLight: '#073F37',
    mutedLight: '#2E7A6E',
    mutedDark: '#BDEBE2',
  },
  orange: {
    light: ['#FFEDCB', '#FFDFA3'],
    dark: ['#7A4A05', '#573303'],
    textLight: '#5C3A04',
    mutedLight: '#96690F',
    mutedDark: '#FFE3B3',
  },
};

/**
 * Palet titik warna kategori. URUTAN HARUS SAMA PERSIS dengan
 * WIDGET_DOT_COLORS di src/lib/widgetData.ts (aplikasi menulis
 * indeks "dot" ke widget.json; di sini dihasilkan drawable
 * widget_dot_0..widget_dot_12).
 */
const WIDGET_DOT_COLORS = [
  '#2668E8',
  '#7C3AED',
  '#059669',
  '#FFC531',
  '#EF4444',
  '#0EA5E9',
  '#EA580C',
  '#DB2777',
  '#2B6BFF',
  '#F0508C',
  '#12A594',
  '#F59E0B',
  '#64748B',
];

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="180dp"
    android:minResizeWidth="180dp"
    android:minResizeHeight="180dp"
    android:targetCellWidth="4"
    android:targetCellHeight="3"
    android:updatePeriodMillis="1800000"
    android:previewLayout="@layout/zeitplan_widget"
    android:initialLayout="@layout/zeitplan_widget"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />
`;

function gradientDrawable(top, bottom, radiusDp) {
  return `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <corners android:radius="${radiusDp}dp" />
    <gradient
        android:angle="315"
        android:startColor="${top}"
        android:endColor="${bottom}"
        android:type="linear" />
</shape>
`;
}

function solidDrawable(color, radiusDp) {
  return `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <corners android:radius="${radiusDp}dp" />
    <solid android:color="${color}" />
</shape>
`;
}

function dotDrawable(color) {
  return `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="${color}" />
</shape>
`;
}

/** Semua drawable widget: nama file -> isi XML. */
function widgetDrawables() {
  const files = {};
  for (const [preset, theme] of Object.entries(WIDGET_THEMES)) {
    files[`widget_bg_${preset}_light.xml`] = gradientDrawable(
      theme.light[0],
      theme.light[1],
      28,
    );
    files[`widget_bg_${preset}_dark.xml`] = gradientDrawable(
      theme.dark[0],
      theme.dark[1],
      28,
    );
  }
  // Pill tanggal + baris acara: putih tembus pandang di atas gradasi.
  files['widget_pill_light.xml'] = solidDrawable('#99FFFFFF', 100);
  files['widget_pill_dark.xml'] = solidDrawable('#33FFFFFF', 100);
  files['widget_row_light.xml'] = solidDrawable('#8CFFFFFF', 16);
  files['widget_row_dark.xml'] = solidDrawable('#2EFFFFFF', 16);
  WIDGET_DOT_COLORS.forEach((color, i) => {
    files[`widget_dot_${i}.xml`] = dotDrawable(color);
  });
  return files;
}

/**
 * keep.xml: lindungi resource widget dari resource shrinking (R8).
 * Resource widget hanya dirujuk dari provider Kotlin + AppWidgetProviderInfo
 * XML; tanpa ini, shrinker bisa menganggapnya tidak terpakai dan membuangnya.
 */
function widgetKeepXml() {
  const refs = [
    '@layout/zeitplan_widget',
    '@xml/zeitplan_widget_info',
    ...Object.keys(widgetDrawables()).map(
      (name) => `@drawable/${name.replace(/\.xml$/, '')}`,
    ),
  ];
  return `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools"
    tools:keep="${refs.join(',')}" />
`;
}

function widgetRow(n) {
  return `
        <LinearLayout
            android:id="@+id/widget_item_${n}"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:background="@drawable/widget_row_light"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="12dp"
            android:paddingTop="8dp"
            android:paddingRight="12dp"
            android:paddingBottom="8dp">

            <ImageView
                android:id="@+id/widget_item_${n}_dot"
                android:layout_width="10dp"
                android:layout_height="10dp"
                android:scaleType="fitXY"
                android:src="@drawable/widget_dot_12" />

            <LinearLayout
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginLeft="10dp"
                android:layout_weight="1"
                android:orientation="vertical">

                <TextView
                    android:id="@+id/widget_item_${n}_title"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:ellipsize="end"
                    android:maxLines="1"
                    android:textColor="#12275E"
                    android:textSize="14sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/widget_item_${n}_time"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="2dp"
                    android:textColor="#3D5A99"
                    android:textSize="12sp" />
            </LinearLayout>
        </LinearLayout>`;
}

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- Layout widget v2.1.8 (RemoteViews): kartu membulat gradasi tema
     + pill tanggal + sampai 3 acara bertitik warna kategori.
     Warna bawaan di XML ini adalah tema biru terang; provider Kotlin
     mengganti latar/pill/baris/titik (setBackgroundResource) dan
     warna teks (setTextColor) mengikuti tema + bahasa aplikasi dari
     widget.json. JANGAN memakai setBackgroundColor dari provider:
     method itu bukan @RemotableViewMethod dan membuat widget gagal
     dimuat di launcher (pelajaran v2.1.2-v2.1.4).
     JANGAN memakai elemen View polos di layout ini: android.view.View
     BUKAN kelas RemoteView, inflater RemoteViews di launcher gagal
     dan widget tampil "Tidak dapat memuat widget" (bug v2.1.8, titik
     warna kategori). Titik warna memakai ImageView + src drawable.
     Elemen yang aman: LinearLayout, FrameLayout, TextView, ImageView. -->
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_blue_light"
    android:orientation="vertical"
    android:padding="16dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <TextView
            android:id="@+id/widget_brand"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:letterSpacing="0.03"
            android:text="Zeitplan"
            android:textColor="#12275E"
            android:textSize="13sp"
            android:textStyle="bold" />

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="1dp"
            android:layout_weight="1" />

        <LinearLayout
            android:id="@+id/widget_date_pill"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:background="@drawable/widget_pill_light"
            android:orientation="horizontal"
            android:paddingLeft="10dp"
            android:paddingTop="4dp"
            android:paddingRight="10dp"
            android:paddingBottom="4dp">

            <TextView
                android:id="@+id/widget_date"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:textColor="#12275E"
                android:textSize="11sp"
                android:textStyle="bold" />
        </LinearLayout>
    </LinearLayout>

    <TextView
        android:id="@+id/widget_day"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:textColor="#12275E"
        android:textSize="20sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/widget_count"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="2dp"
        android:textColor="#3D5A99"
        android:textSize="12sp" />
${widgetRow(1)}${widgetRow(2)}${widgetRow(3)}
    <TextView
        android:id="@+id/widget_empty"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="10dp"
        android:text="Buka Zeitplan untuk melihat jadwalmu"
        android:textColor="#3D5A99"
        android:textSize="13sp"
        android:visibility="gone" />
</LinearLayout>
`;

const WIDGET_PROVIDER_KT = `package id.my.zeitplan.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.File

/**
 * Widget layar beranda Zeitplan (Android AppWidget).
 *
 * Data dibaca dari file widget.json yang ditulis sisi JavaScript
 * (src/lib/widgetData.ts -> FileSystem.documentDirectory/widget.json).
 * Karena letak documentDirectory di Android bisa berada langsung di
 * filesDir atau di bawah ExperienceData/<...>, file dicari secara
 * rekursif sampai kedalaman 3 dari filesDir.
 *
 * Sejak v2.1.8 widget MENGIKUTI TEMA + BAHASA aplikasi: widget.json
 * membawa themePreset (blue/purple/pink/green/orange; warna kustom
 * sudah dipetakan ke preset terdekat oleh aplikasi), themeDark, dan
 * label bahasa aktif (countLabel/emptyLabel/openLabel). Provider
 * memilih drawable gradasi latar + warna teks dari data itu, dan
 * titik warna kategori dari indeks "dot" per acara.
 *
 * Bila file belum ada (aplikasi belum pernah menulis data widget),
 * widget menampilkan teks pembuka bawaan. Ketuk widget di mana saja
 * membuka aplikasi.
 *
 * PENTING (perbaikan v2.1.2-v2.1.4 — widget "Tidak dapat memuat
 * widget"): onUpdate TIDAK BOLEH PERNAH melempar exception — sekali
 * melempar, launcher menampilkan "Tidak dapat memuat widget" dan
 * widget mati total. Karena itu seluruh isi updateWidget dibungkus
 * try/catch Throwable dan bila terjadi apa pun, widget menampilkan
 * tampilan darurat alih-alih crash. getLaunchIntentForPackage() bisa
 * null; ada fallback intent MAIN/LAUNCHER eksplisit, dan bila itu
 * pun gagal, handler ketuk dilewati saja.
 *
 * PENTING: layout widget tidak boleh mengandung View polos (bukan
 * kelas RemoteView; bug v2.1.8) — titik warna memakai ImageView.
 *
 * PENTING: RemoteViews hanya boleh memanggil method beranotasi
 * RemotableViewMethod. Method pewarna latar langsung TIDAK punya
 * anotasi itu dan gagal di proses launcher (try/catch di sini tidak
 * bisa menangkapnya). Pewarnaan widget hanya memakai
 * setBackgroundResource + setTextColor, keduanya remotable.
 *
 * CATATAN UNTUK PENGGUNA: widget yang dipasang SEBELUM update
 * v2.1.8 harus dihapus dari layar beranda lalu dipasang lagi setelah
 * menginstal APK baru, supaya layout barunya tampil.
 */
class ZeitplanWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        for (appWidgetId in appWidgetIds) {
            try {
                updateWidget(context, appWidgetManager, appWidgetId)
            } catch (_: Throwable) {
                // Jangan pernah biarkan satu widget gagal merusak yang lain:
                // tampilkan tampilan darurat untuk widget ini.
                try {
                    applyFallback(context, appWidgetManager, appWidgetId)
                } catch (_: Throwable) {
                    // Benar-benar tidak bisa menampilkan apa pun — diam saja.
                }
            }
        }
    }

    private fun updateWidget(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
    ) {
        try {
            val views = RemoteViews(context.packageName, R.layout.zeitplan_widget)

            // Ketuk widget -> buka aplikasi. Intent peluncur bisa null
            // (mis. aktivitas utama belum terdaftar saat provider
            // dipanggil) — pakai fallback MAIN/LAUNCHER eksplisit, dan
            // bila tetap tidak ada, lewati handler ketuk (widget tetap
            // tampil, hanya tidak bisa diketuk).
            val launchIntent: Intent? =
                context.packageManager.getLaunchIntentForPackage(context.packageName)
                    ?: Intent(Intent.ACTION_MAIN).apply {
                        addCategory(Intent.CATEGORY_LAUNCHER)
                        setPackage(context.packageName)
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED
                    }.takeIf {
                        context.packageManager.resolveActivity(it, 0) != null
                    }
            if (launchIntent != null) {
                val pendingIntent = PendingIntent.getActivity(
                    context,
                    0,
                    launchIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )
                views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
            }

            val data = readWidgetData(context)
            if (data == null) {
                // Belum ada data: tema biru terang bawaan layout +
                // teks pembuka. Bahasa belum diketahui, pakai bawaan.
                views.setTextViewText(R.id.widget_date, "")
                views.setTextViewText(R.id.widget_day, "Zeitplan")
                views.setTextViewText(R.id.widget_count, "")
                views.setTextViewText(
                    R.id.widget_empty,
                    "Buka Zeitplan untuk melihat jadwalmu",
                )
                views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
                hideAllItems(views)
            } else {
                applyTheme(
                    views,
                    data.optString("themePreset", "blue"),
                    data.optBoolean("themeDark", false),
                )
                views.setTextViewText(
                    R.id.widget_date,
                    data.optString("dateLabel", ""),
                )
                views.setTextViewText(
                    R.id.widget_day,
                    data.optString("dayLabel", ""),
                )
                val total = data.optInt("totalCount", 0)
                val countLabel = data.optString("countLabel", "")
                views.setTextViewText(
                    R.id.widget_count,
                    if (countLabel.isNotEmpty()) countLabel else "$total acara hari ini",
                )

                val items = data.optJSONArray("items")
                val rowIds = intArrayOf(
                    R.id.widget_item_1,
                    R.id.widget_item_2,
                    R.id.widget_item_3,
                )
                val dotIds = intArrayOf(
                    R.id.widget_item_1_dot,
                    R.id.widget_item_2_dot,
                    R.id.widget_item_3_dot,
                )
                val titleIds = intArrayOf(
                    R.id.widget_item_1_title,
                    R.id.widget_item_2_title,
                    R.id.widget_item_3_title,
                )
                val timeIds = intArrayOf(
                    R.id.widget_item_1_time,
                    R.id.widget_item_2_time,
                    R.id.widget_item_3_time,
                )

                var shown = 0
                for (i in 0 until 3) {
                    val item = items?.optJSONObject(i)
                    if (item == null) {
                        views.setViewVisibility(rowIds[i], View.GONE)
                        continue
                    }
                    shown += 1
                    views.setViewVisibility(rowIds[i], View.VISIBLE)
                    views.setTextViewText(titleIds[i], item.optString("title", ""))
                    views.setTextViewText(timeIds[i], item.optString("time", ""))
                    views.setImageViewResource(
                        dotIds[i],
                        dotResource(item.optInt("dot", 12)),
                    )
                }

                if (shown == 0) {
                    val emptyLabel = data.optString("emptyLabel", "")
                    views.setTextViewText(
                        R.id.widget_empty,
                        if (emptyLabel.isNotEmpty()) emptyLabel
                        else "Tidak ada acara berikutnya",
                    )
                    views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
                } else {
                    views.setViewVisibility(R.id.widget_empty, View.GONE)
                }
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
        } catch (_: Throwable) {
            // Gagal total di widget ini — tampilkan tampilan darurat,
            // jangan biarkan exception naik ke onUpdate.
            applyFallback(context, appWidgetManager, appWidgetId)
        }
    }

    /**
     * Terapkan tema aplikasi ke widget: drawable gradasi latar per
     * preset + mode, pill/baris tembus pandang, dan warna teks.
     * Hanya method remotable: setBackgroundResource + setTextColor.
     */
    private fun applyTheme(views: RemoteViews, preset: String, dark: Boolean) {
        val bgRes = when (preset) {
            "purple" -> if (dark) R.drawable.widget_bg_purple_dark else R.drawable.widget_bg_purple_light
            "pink" -> if (dark) R.drawable.widget_bg_pink_dark else R.drawable.widget_bg_pink_light
            "green" -> if (dark) R.drawable.widget_bg_green_dark else R.drawable.widget_bg_green_light
            "orange" -> if (dark) R.drawable.widget_bg_orange_dark else R.drawable.widget_bg_orange_light
            else -> if (dark) R.drawable.widget_bg_blue_dark else R.drawable.widget_bg_blue_light
        }
        views.setInt(R.id.widget_root, "setBackgroundResource", bgRes)
        views.setInt(
            R.id.widget_date_pill,
            "setBackgroundResource",
            if (dark) R.drawable.widget_pill_dark else R.drawable.widget_pill_light,
        )
        val rowRes = if (dark) R.drawable.widget_row_dark else R.drawable.widget_row_light
        views.setInt(R.id.widget_item_1, "setBackgroundResource", rowRes)
        views.setInt(R.id.widget_item_2, "setBackgroundResource", rowRes)
        views.setInt(R.id.widget_item_3, "setBackgroundResource", rowRes)

        val primary = if (dark) Color.WHITE else textColorLight(preset)
        val muted = if (dark) mutedColorDark(preset) else mutedColorLight(preset)
        views.setTextColor(R.id.widget_brand, primary)
        views.setTextColor(R.id.widget_date, primary)
        views.setTextColor(R.id.widget_day, primary)
        views.setTextColor(R.id.widget_count, muted)
        views.setTextColor(R.id.widget_empty, muted)
        views.setTextColor(R.id.widget_item_1_title, primary)
        views.setTextColor(R.id.widget_item_2_title, primary)
        views.setTextColor(R.id.widget_item_3_title, primary)
        views.setTextColor(R.id.widget_item_1_time, muted)
        views.setTextColor(R.id.widget_item_2_time, muted)
        views.setTextColor(R.id.widget_item_3_time, muted)
    }

    private fun textColorLight(preset: String): Int = Color.parseColor(
        when (preset) {
            "purple" -> "#2E1E63"
            "pink" -> "#5E1736"
            "green" -> "#073F37"
            "orange" -> "#5C3A04"
            else -> "#12275E"
        },
    )

    private fun mutedColorLight(preset: String): Int = Color.parseColor(
        when (preset) {
            "purple" -> "#5B4A9E"
            "pink" -> "#9E3D68"
            "green" -> "#2E7A6E"
            "orange" -> "#96690F"
            else -> "#3D5A99"
        },
    )

    private fun mutedColorDark(preset: String): Int = Color.parseColor(
        when (preset) {
            "purple" -> "#DCD2FF"
            "pink" -> "#FFD3E4"
            "green" -> "#BDEBE2"
            "orange" -> "#FFE3B3"
            else -> "#C9DCFF"
        },
    )

    /** Drawable titik warna kategori dari indeks palet (0..12). */
    private fun dotResource(index: Int): Int = when (index) {
        0 -> R.drawable.widget_dot_0
        1 -> R.drawable.widget_dot_1
        2 -> R.drawable.widget_dot_2
        3 -> R.drawable.widget_dot_3
        4 -> R.drawable.widget_dot_4
        5 -> R.drawable.widget_dot_5
        6 -> R.drawable.widget_dot_6
        7 -> R.drawable.widget_dot_7
        8 -> R.drawable.widget_dot_8
        9 -> R.drawable.widget_dot_9
        10 -> R.drawable.widget_dot_10
        11 -> R.drawable.widget_dot_11
        else -> R.drawable.widget_dot_12
    }

    /** Tampilan darurat: hanya teks fallback, tanpa data dan tanpa klik. */
    private fun applyFallback(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
    ) {
        val views = RemoteViews(context.packageName, R.layout.zeitplan_widget)
        views.setTextViewText(R.id.widget_date, "")
        views.setTextViewText(R.id.widget_day, "Zeitplan")
        views.setTextViewText(R.id.widget_count, "")
        views.setTextViewText(
            R.id.widget_empty,
            "Buka Zeitplan untuk melihat jadwalmu",
        )
        views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
        hideAllItems(views)
        appWidgetManager.updateAppWidget(appWidgetId, views)
    }

    private fun hideAllItems(views: RemoteViews) {
        views.setViewVisibility(R.id.widget_item_1, View.GONE)
        views.setViewVisibility(R.id.widget_item_2, View.GONE)
        views.setViewVisibility(R.id.widget_item_3, View.GONE)
    }

    private fun readWidgetData(context: Context): JSONObject? {
        val file = findWidgetFile(context.filesDir) ?: return null
        return try {
            JSONObject(file.readText(Charsets.UTF_8))
        } catch (_: Exception) {
            null
        }
    }

    private fun findWidgetFile(dir: File, depth: Int = 0): File? {
        val direct = File(dir, "widget.json")
        if (direct.exists()) return direct
        if (depth >= 3) return null
        val children = dir.listFiles() ?: return null
        for (child in children) {
            if (child.isDirectory) {
                val found = findWidgetFile(child, depth + 1)
                if (found != null) return found
            }
        }
        return null
    }
}
`;

function writeFile(projectRoot, relPath, contents) {
  const fullPath = path.join(projectRoot, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, contents);
}

function withZeitplanWidget(config) {
  // 1) Daftarkan provider widget di AndroidManifest.xml.
  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    const app = manifest.application && manifest.application[0];
    if (!app) return modConfig;
    app.receiver = app.receiver || [];
    const alreadyRegistered = app.receiver.some((r) => {
      const name = r.$ && r.$['android:name'];
      return name === PROVIDER_CLASS || name === PROVIDER_SHORT_NAME;
    });
    if (!alreadyRegistered) {
      app.receiver.push({
        $: {
          'android:name': PROVIDER_CLASS,
          'android:exported': 'true',
          'android:label': 'Zeitplan',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name':
                    'android.appwidget.action.APPWIDGET_UPDATE',
                },
              },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/zeitplan_widget_info',
            },
          },
        ],
      });
    }
    return modConfig;
  });

  // 2) Tulis file-file native Android (res + provider Kotlin) saat prebuild.
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const androidRoot = path.join(projectRoot, 'android');
      const resDir = path.join('app', 'src', 'main', 'res');
      writeFile(
        androidRoot,
        path.join(resDir, 'xml', 'zeitplan_widget_info.xml'),
        WIDGET_INFO_XML,
      );
      writeFile(
        androidRoot,
        path.join(resDir, 'layout', 'zeitplan_widget.xml'),
        WIDGET_LAYOUT_XML,
      );
      for (const [name, contents] of Object.entries(widgetDrawables())) {
        writeFile(androidRoot, path.join(resDir, 'drawable', name), contents);
      }
      writeFile(
        androidRoot,
        path.join(resDir, 'values', 'keep.xml'),
        widgetKeepXml(),
      );
      writeFile(
        androidRoot,
        path.join(
          'app',
          'src',
          'main',
          'java',
          'id',
          'my',
          'zeitplan',
          'app',
          'ZeitplanWidgetProvider.kt',
        ),
        WIDGET_PROVIDER_KT,
      );
      return modConfig;
    },
  ]);

  return config;
}

module.exports = withZeitplanWidget;
