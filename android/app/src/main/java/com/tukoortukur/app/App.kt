package com.tukoortukur.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.view.View
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import coil.ImageLoader
import coil.ImageLoaderFactory
import coil.disk.DiskCache
import org.json.JSONObject
import java.util.concurrent.TimeUnit

const val CHANNEL = "news"

class App : Application(), ImageLoaderFactory {
    override fun onCreate() {
        super.onCreate()
        Prefs.init(this)
        Repo.init(this)
        if (Build.VERSION.SDK_INT >= 26) {
            val ch = NotificationChannel(CHANNEL, "खबरें / News", NotificationManager.IMPORTANCE_DEFAULT)
            ch.description = "ब्रेकिंग और नई खबरों की सूचना"
            getSystemService(NotificationManager::class.java)?.createNotificationChannel(ch)
        }
        Sync.schedule(this)
    }

    /** Pictures are kept on the phone (up to 200 MB) and shown from there when there is no network. */
    override fun newImageLoader(): ImageLoader =
        ImageLoader.Builder(this)
            .okHttpClient(Repo.http)
            .diskCache { DiskCache.Builder().directory(cacheDir.resolve("pictures")).maxSizeBytes(200L * 1024 * 1024).build() }
            .respectCacheHeaders(false)
            .crossfade(true)
            .build()
}

/**
 * Background work, every 15 minutes while the phone has a network:
 *  1. looks for new stories and tells the reader (breaking only / all / off — the reader's choice);
 *  2. refreshes the home-screen widget;
 *  3. downloads the newest stories for reading without a network (when that is switched on).
 */
class Sync(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val c = applicationContext
        val lang = Prefs.lang
        val got = Repo.get("/appdata/fresh?lang=$lang", 0, true)
        if (got != null && !got.offline) {
            val cards = got.json.optJSONArray("items").list { it.toCard() }
            announce(c, cards)
            HeadlinesWidget.refresh(c)
        }
        if (Prefs.offline && (!Prefs.wifiOnly || unmetered(c)) && System.currentTimeMillis() - Prefs.offlineAt > 45 * 60_000L) {
            try { Repo.downloadOffline(lang) } catch (e: Exception) { }
        }
        return Result.success()
    }

    private fun announce(c: Context, cards: List<Card>) = Companion.announce(c, cards)

    companion object {
    fun announce(c: Context, cards: List<Card>, test: Boolean = false) {
        val seen = if (test) setOf("x") else Prefs.seen
        val ids = cards.map { it.id.toString() }.toSet()
        // first run: nothing is "new" yet
        val news = if (seen.isEmpty()) emptyList() else cards.filter { it.id.toString() !in seen }
        if (!test) Prefs.seen = (seen + ids).toList().takeLast(200).toSet()
        if (Prefs.notify == "off" || news.isEmpty()) return
        val pick = (if (Prefs.notify == "all" || test) news else news.filter { it.breaking }).take(if (test) 1 else 3)
        val nm = NotificationManagerCompat.from(c)
        if (!nm.areNotificationsEnabled()) return
        for (a in pick) {
            val open = Intent(Intent.ACTION_VIEW, Uri.parse(a.url), c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            val pi = PendingIntent.getActivity(c, a.id.toInt(), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val n = NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification_icon)
                .setColor(0xFF0A4BA0.toInt())
                .setContentTitle(if (a.breaking) (if (lang() == "en") "Breaking" else "ब्रेकिंग") + (a.cat?.let { " · ${it.name}" } ?: "") else a.cat?.name ?: "Tukoor Tukur")
                .setContentText(a.title)
                .setStyle(NotificationCompat.BigTextStyle().bigText(a.title))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            try { nm.notify(a.id.toInt(), n) } catch (e: SecurityException) { }
        }
    }

    private fun lang() = Prefs.lang

        fun unmetered(c: Context): Boolean {
            val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
            val caps = cm.getNetworkCapabilities(cm.activeNetwork ?: return false) ?: return false
            return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
        }

        fun online(c: Context): Boolean {
            val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return true
            val caps = cm.getNetworkCapabilities(cm.activeNetwork ?: return false) ?: return false
            return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        }

        fun schedule(c: Context) {
            val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
            val every = PeriodicWorkRequestBuilder<Sync>(15, TimeUnit.MINUTES).setConstraints(net).build()
            WorkManager.getInstance(c).enqueueUniquePeriodicWork("sync", ExistingPeriodicWorkPolicy.KEEP, every)
        }

        /** once, soon after the app opens (the first offline download does not wait 15 minutes) */
        fun now(c: Context) {
            val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
            WorkManager.getInstance(c).enqueueUniqueWork("sync-now", ExistingWorkPolicy.KEEP, OneTimeWorkRequestBuilder<Sync>().setConstraints(net).build())
        }
    }
}

/** Home-screen widget: the four newest headlines; a tap opens the story. */
class HeadlinesWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
        draw(c, m, ids)
    }

    companion object {
        private val ROWS = intArrayOf(R.id.w1, R.id.w2, R.id.w3, R.id.w4)

        fun refresh(c: Context) {
            val m = AppWidgetManager.getInstance(c) ?: return
            val ids = m.getAppWidgetIds(ComponentName(c, HeadlinesWidget::class.java))
            if (ids.isNotEmpty()) draw(c, m, ids)
        }

        private fun draw(c: Context, m: AppWidgetManager, ids: IntArray) {
            val lang = Prefs.lang
            val raw = try { Repo.db.get("/appdata/fresh?lang=$lang")?.first ?: Repo.db.get("/appdata/home?lang=$lang")?.first } catch (e: Exception) { null }
            val cards = try {
                raw?.let { JSONObject(it) }?.let { (it.optJSONArray("items") ?: it.optJSONArray("latest")).list { o -> o.toCard() } }.orEmpty()
            } catch (e: Exception) { emptyList() }
            for (id in ids) {
                val v = RemoteViews(c.packageName, R.layout.widget_headlines)
                val home = PendingIntent.getActivity(c, 0, Intent(Intent.ACTION_VIEW, Uri.parse("tukoortukur://open/home"), c, MainActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                v.setOnClickPendingIntent(R.id.wtitle, home)
                ROWS.forEachIndexed { i, row ->
                    val a = cards.getOrNull(i)
                    if (a == null) {
                        if (i == 0 && cards.isEmpty()) {
                            v.setViewVisibility(row, View.VISIBLE)
                            v.setTextViewText(row, c.getString(R.string.widgetEmpty))
                            v.setOnClickPendingIntent(row, home)
                        } else v.setViewVisibility(row, View.GONE)
                    } else {
                        v.setViewVisibility(row, View.VISIBLE)
                        v.setTextViewText(row, "• " + a.title)
                        val open = Intent(Intent.ACTION_VIEW, Uri.parse(a.url), c, MainActivity::class.java)
                        v.setOnClickPendingIntent(row, PendingIntent.getActivity(c, 100 + i, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
                    }
                }
                m.updateAppWidget(id, v)
            }
        }
    }
}
