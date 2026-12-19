package com.tukoortukur.app

import android.content.ContentValues
import android.content.Context
import android.content.SharedPreferences
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import coil.imageLoader
import coil.request.CachePolicy
import coil.request.ImageRequest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit

const val SITE = "https://tukoortukur.com"
const val UA = "TukoorTukurApp/${BuildConfig.VERSION_NAME} (Android)"

/* ─────────────── settings ─────────────── */

/** The reader's choices. Kept in SharedPreferences; the ones the screens depend on are Compose state. */
object Prefs {
    private lateinit var sp: SharedPreferences
    var lang by mutableStateOf("hi")
    var theme by mutableStateOf("system") // system | light | dark
    var fontScale by mutableFloatStateOf(1f)
    var notify by mutableStateOf("breaking") // off | breaking | all
    var offline by mutableStateOf(true)
    var wifiOnly by mutableStateOf(false)
    /** changes whenever the saved list changes, so screens showing it redraw */
    var savedTick by mutableIntStateOf(0)
    /** how many stories are on the phone for reading without a network, and when they were fetched */
    var offlineCount by mutableIntStateOf(0)
    var offlineAt by mutableStateOf(0L)

    fun init(c: Context) {
        sp = c.getSharedPreferences("tt", Context.MODE_PRIVATE)
        lang = sp.getString("lang", "hi") ?: "hi"
        theme = sp.getString("theme", "system") ?: "system"
        fontScale = sp.getFloat("font", 1f)
        notify = sp.getString("notify", "breaking") ?: "breaking"
        offline = sp.getBoolean("offline", true)
        wifiOnly = sp.getBoolean("wifi", false)
        offlineCount = sp.getInt("offCount", 0)
        offlineAt = sp.getLong("offAt", 0L)
    }

    fun lang(v: String) { lang = v; sp.edit().putString("lang", v).apply() }
    fun theme(v: String) { theme = v; sp.edit().putString("theme", v).apply() }
    fun font(v: Float) { fontScale = v.coerceIn(0.85f, 1.6f); sp.edit().putFloat("font", fontScale).apply() }
    fun notify(v: String) { notify = v; sp.edit().putString("notify", v).apply() }
    fun offline(v: Boolean) { offline = v; sp.edit().putBoolean("offline", v).apply() }
    fun wifiOnly(v: Boolean) { wifiOnly = v; sp.edit().putBoolean("wifi", v).apply() }
    fun offlineDone(n: Int) { offlineCount = n; offlineAt = System.currentTimeMillis(); sp.edit().putInt("offCount", n).putLong("offAt", offlineAt).apply() }

    /** ids of stories the background check has already seen (so each is announced once) */
    var seen: Set<String>
        get() = sp.getStringSet("seen", emptySet()) ?: emptySet()
        set(v) { sp.edit().putStringSet("seen", v).apply() }
    var askedNotify: Boolean
        get() = sp.getBoolean("askedNotify", false)
        set(v) { sp.edit().putBoolean("askedNotify", v).apply() }
}

/** Hindi or English, by the reader's choice. */
fun t(hi: String, en: String) = if (Prefs.lang == "en") en else hi

/* ─────────────── what the site sends ─────────────── */

data class Cat(val slug: String, val name: String, val color: String, val icon: String = "")

data class Card(
    val id: Long, val slug: String, val title: String, val excerpt: String, val cat: Cat?, val img: String, val thumb: String,
    val at: String, val breaking: Boolean, val video: Boolean, val loc: String, val mins: Int, val url: String,
)

data class Span(val x: String, val b: Boolean, val i: Boolean, val href: String)
data class Block(val t: String, val spans: List<Span>, val level: Int, val n: Int, val url: String, val caption: String, val yt: String, val w: Int, val h: Int)

class Story(val json: JSONObject) {
    val card = json.toCard()
    val blocks: List<Block> = json.optJSONArray("blocks").list { o ->
        Block(
            o.optString("t"), o.optJSONArray("spans").list { s -> Span(s.optString("x"), s.optInt("b") == 1, s.optInt("i") == 1, s.optString("href")) },
            o.optInt("level", 2), o.optInt("n", 0), o.optString("url"), o.optString("caption"), o.optString("yt"), o.optInt("w"), o.optInt("h"),
        )
    }
    val highlights: List<String> = json.optJSONArray("highlights").strings()
    val gallery: List<Pair<String, String>> = json.optJSONArray("gallery").list { it.optString("url") to it.optString("caption") }
    private val hero = json.optJSONObject("hero")
    val heroCaption = hero?.optString("caption").orEmpty()
    val heroCredit = hero?.optString("credit").orEmpty()
    val heroAi = hero?.optBoolean("ai") == true
    val heroRatio: Float = hero?.let { if (it.optInt("w") > 0 && it.optInt("h") > 0) it.optInt("w").toFloat() / it.optInt("h") else 0f } ?: 0f
    val yt = json.optString("yt")
    private val author = json.optJSONObject("author")
    val authorName = author?.optString("name").orEmpty()
    val authorRole = author?.optString("role").orEmpty()
    val authorPhoto = author?.optString("photo").orEmpty()
    val tags: List<String> = json.optJSONArray("tags").strings()
    private val source = json.optJSONObject("source")
    val sourceName = source?.optString("name").orEmpty()
    val sourceUrl = source?.optString("url").orEmpty()
    private val fact = json.optJSONObject("fact")
    val factClaim = fact?.optString("claim").orEmpty()
    val factLabel = fact?.optString("label").orEmpty()
    val factIcon = fact?.optString("icon").orEmpty()
    val factKind = fact?.optString("kind").orEmpty()
    val correction = json.optString("correction")
    val ai = json.optBoolean("ai")
    val translated = json.optBoolean("translated")
    val comments = json.optBoolean("comments", true)
    val related: List<Card> = json.optJSONArray("related").list { it.toCard() }

    /** the whole story as plain text (for "listen") */
    fun plainText(): List<String> = buildList {
        add(card.title)
        if (card.excerpt.isNotBlank()) add(card.excerpt)
        highlights.forEach { add(it) }
        blocks.forEach { b -> if (b.spans.isNotEmpty()) add(b.spans.joinToString("") { it.x }) }
    }
}

data class Reel(val id: Long, val slug: String, val title: String, val caption: String, val kind: String, val src: String, val poster: String, val article: String, val url: String)
data class Notice(val id: Long, val title: String, val kind: String, val org: String, val posts: Int, val qualification: String, val last: String, val left: Int?, val link: String, val details: String, val article: String)
data class TodaySection(val title: String, val note: String, val rows: List<Pair<String, String>>)

fun <T> JSONArray?.list(f: (JSONObject) -> T): List<T> {
    if (this == null) return emptyList()
    val out = ArrayList<T>(length())
    for (i in 0 until length()) optJSONObject(i)?.let { out.add(f(it)) }
    return out
}

fun JSONArray?.strings(): List<String> {
    if (this == null) return emptyList()
    val out = ArrayList<String>(length())
    for (i in 0 until length()) optString(i).takeIf { it.isNotBlank() }?.let { out.add(it) }
    return out
}

fun JSONObject.str(k: String): String = if (isNull(k)) "" else optString(k)

fun JSONObject.toCard(): Card {
    val c = optJSONObject("cat")
    return Card(
        optLong("id"), str("slug"), str("title"), str("excerpt"),
        c?.let { Cat(it.str("slug"), it.str("name"), it.optString("color", "#0A4BA0")) },
        str("img"), str("thumb"), str("at"), optBoolean("breaking"), optBoolean("video"), str("loc"), optInt("mins"), str("url"),
    )
}

fun JSONObject.toReel() = Reel(optLong("id"), str("slug"), str("title"), str("caption"), str("kind"), str("src"), str("poster"), str("article"), str("url"))
fun JSONObject.toNotice() = Notice(optLong("id"), str("title"), str("kind"), str("org"), optInt("posts"), str("qualification"), str("last"), if (isNull("left")) null else optInt("left"), str("link"), str("details"), str("article"))

/* ─────────────── dates ─────────────── */

private val isoIn = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
fun isoMs(iso: String): Long = try { if (iso.length >= 19) synchronized(isoIn) { isoIn.parse(iso.substring(0, 19))?.time ?: 0L } else 0L } catch (e: Exception) { 0L }

fun timeAgo(iso: String): String {
    val ms = isoMs(iso)
    if (ms == 0L) return ""
    val min = (System.currentTimeMillis() - ms) / 60000
    return when {
        min < 1 -> t("अभी", "just now")
        min < 60 -> t("$min मिनट पहले", "$min min ago")
        min < 24 * 60 -> t("${min / 60} घंटे पहले", "${min / 60} h ago")
        min < 7 * 24 * 60 -> t("${min / 1440} दिन पहले", "${min / 1440} d ago")
        else -> dateLong(iso, false)
    }
}

fun dateLong(iso: String, withTime: Boolean = true): String {
    val ms = isoMs(iso)
    if (ms == 0L) return ""
    val loc = if (Prefs.lang == "en") Locale("en", "IN") else Locale("hi", "IN")
    val f = SimpleDateFormat(if (withTime) "d MMM yyyy, h:mm a" else "d MMM yyyy", loc)
    f.timeZone = TimeZone.getTimeZone("Asia/Kolkata")
    return f.format(Date(ms))
}

/* ─────────────── phone storage ─────────────── */

/** One small database: every answer from the site (so it can be shown again without a network) and the saved stories. */
class Db(c: Context) : SQLiteOpenHelper(c, "tt.db", null, 1) {
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, at INTEGER NOT NULL)")
        db.execSQL("CREATE TABLE saved (slug TEXT NOT NULL, lang TEXT NOT NULL, json TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (slug, lang))")
    }

    override fun onUpgrade(db: SQLiteDatabase, o: Int, n: Int) {}

    fun get(k: String): Pair<String, Long>? = readableDatabase.rawQuery("SELECT v, at FROM kv WHERE k = ?", arrayOf(k)).use { c ->
        if (c.moveToFirst()) c.getString(0) to c.getLong(1) else null
    }

    fun put(k: String, v: String) {
        writableDatabase.insertWithOnConflict("kv", null, ContentValues().apply { put("k", k); put("v", v); put("at", System.currentTimeMillis()) }, SQLiteDatabase.CONFLICT_REPLACE)
    }

    /** old copies leave the phone: story texts after 10 days, everything else after 30 */
    fun clean() {
        val now = System.currentTimeMillis()
        writableDatabase.delete("kv", "(k LIKE '/appdata/article%' AND at < ?) OR at < ?", arrayOf((now - 10 * 86400_000L).toString(), (now - 30 * 86400_000L).toString()))
    }

    fun clearCache() { writableDatabase.delete("kv", null, null) }
    fun storyCount(): Int = readableDatabase.rawQuery("SELECT COUNT(*) FROM kv WHERE k LIKE '/appdata/article%'", null).use { if (it.moveToFirst()) it.getInt(0) else 0 }

    fun save(slug: String, lang: String, json: String) {
        writableDatabase.insertWithOnConflict("saved", null, ContentValues().apply { put("slug", slug); put("lang", lang); put("json", json); put("at", System.currentTimeMillis()) }, SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun unsave(slug: String) { writableDatabase.delete("saved", "slug = ?", arrayOf(slug)) }
    fun isSaved(slug: String): Boolean = readableDatabase.rawQuery("SELECT 1 FROM saved WHERE slug = ? LIMIT 1", arrayOf(slug)).use { it.moveToFirst() }
    fun savedJson(slug: String): String? = readableDatabase.rawQuery("SELECT json FROM saved WHERE slug = ? ORDER BY at DESC LIMIT 1", arrayOf(slug)).use { if (it.moveToFirst()) it.getString(0) else null }
    fun savedAll(): List<String> = readableDatabase.rawQuery("SELECT json FROM saved ORDER BY at DESC", null).use { c ->
        val out = ArrayList<String>()
        while (c.moveToNext()) out.add(c.getString(0))
        out
    }
}

/* ─────────────── the site ─────────────── */

class Got(val json: JSONObject, val offline: Boolean, val at: Long)

object Repo {
    lateinit var db: Db
    private lateinit var app: Context
    val http: OkHttpClient = OkHttpClient.Builder().connectTimeout(12, TimeUnit.SECONDS).readTimeout(20, TimeUnit.SECONDS).callTimeout(30, TimeUnit.SECONDS).build()

    fun init(c: Context) { app = c.applicationContext; db = Db(app) }

    private fun download(path: String): String {
        val req = Request.Builder().url(SITE + path).header("User-Agent", UA).header("Accept", "application/json").build()
        http.newCall(req).execute().use { r ->
            if (!r.isSuccessful) throw IllegalStateException("HTTP ${r.code}")
            val body = r.body?.string().orEmpty()
            JSONObject(body) // not JSON → throws, and the old copy is kept
            return body
        }
    }

    /**
     * An answer from the site. A copy younger than [maxAgeSec] is used as it is; otherwise the site is asked,
     * and when the site cannot be reached the old copy is shown (marked "offline").
     */
    suspend fun get(path: String, maxAgeSec: Long, force: Boolean = false): Got? = withContext(Dispatchers.IO) {
        val row = try { db.get(path) } catch (e: Exception) { null }
        val now = System.currentTimeMillis()
        if (!force && row != null && now - row.second < maxAgeSec * 1000) return@withContext parse(row, false)
        try {
            val body = download(path)
            db.put(path, body)
            Got(JSONObject(body), false, now)
        } catch (e: Exception) {
            row?.let { parse(it, true) }
        }
    }

    private fun parse(row: Pair<String, Long>, offline: Boolean): Got? = try { Got(JSONObject(row.first), offline, row.second) } catch (e: Exception) { null }

    fun enc(s: String): String = URLEncoder.encode(s, "UTF-8")
    fun storyPath(slug: String, lang: String) = "/appdata/article?slug=${enc(slug)}&lang=$lang"

    /** A story: fresh copy, else the one on the phone (downloaded for offline, or saved by the reader — in either language). */
    suspend fun story(slug: String, lang: String, force: Boolean = false): Pair<Story, Boolean>? {
        get(storyPath(slug, lang), 300, force)?.let { return Story(it.json) to it.offline }
        return withContext(Dispatchers.IO) {
            val other = if (lang == "hi") "en" else "hi"
            val raw = db.get(storyPath(slug, other))?.first ?: db.savedJson(slug)
            raw?.let { try { Story(JSONObject(it)) to true } catch (e: Exception) { null } }
        }
    }

    /** Downloads the newest stories with their text and pictures, for reading without a network. Returns how many. */
    suspend fun downloadOffline(lang: String, pages: Int = 3): Int = withContext(Dispatchers.IO) {
        var n = 0
        for (p in 1..pages) {
            val body = try { download("/appdata/offline?lang=$lang&page=$p") } catch (e: Exception) { break }
            val o = JSONObject(body)
            val items = o.optJSONArray("items") ?: break
            for (i in 0 until items.length()) {
                val a = items.optJSONObject(i) ?: continue
                val slug = a.optString("slug")
                if (slug.isBlank()) continue
                // a copy with the "more stories" list (from an opened story) is not replaced by one without
                val had = db.get(storyPath(slug, lang))
                if (had == null || System.currentTimeMillis() - had.second > 3600_000) db.put(storyPath(slug, lang), a.toString())
                else db.put(storyPath(slug, lang), had.first)
                keepPicture(a.optString("img"))
                keepPicture(a.optString("thumb"))
                a.optJSONArray("blocks").list { b -> if (b.optString("t") == "img") keepPicture(b.optString("url")) }
                n++
            }
            if (!o.optBoolean("more")) break
        }
        if (n > 0) {
            try { get("/appdata/home?lang=$lang", 0, true) } catch (e: Exception) { }
            db.clean()
            Prefs.offlineDone(db.storyCount())
        }
        n
    }

    private fun keepPicture(url: String) {
        if (url.isBlank()) return
        app.imageLoader.enqueue(ImageRequest.Builder(app).data(url).memoryCachePolicy(CachePolicy.DISABLED).build())
    }

    /** Counts a read (feeds the site's "trending" list) — once per story per app session. */
    private val counted = HashSet<Long>()
    suspend fun countView(id: Long) = withContext(Dispatchers.IO) {
        if (id <= 0 || !counted.add(id)) return@withContext
        try {
            http.newCall(Request.Builder().url("$SITE/api/articles/$id/view").header("User-Agent", UA).post(ByteArray(0).toRequestBody(null)).build()).execute().close()
        } catch (e: Exception) { }
    }
}

/* ─────────────── addresses ─────────────── */

sealed class Dest {
    data class Article(val slug: String, val lang: String) : Dest()
    data class Tab(val index: Int) : Dest()
    data class Category(val slug: String) : Dest()
    data object Jobs : Dest()
    data object Today : Dest()
    data object Search : Dest()
    data object Settings : Dest()
    data object TestAlert : Dest()
    data class Web(val url: String) : Dest()
}

private val SECTIONS = setOf("reels", "epaper", "tag", "author", "columns", "live", "city", "web-stories", "img", "api", "admin", "sitemaps", "appdata", "preview", "search", "saved")
private val PAGES = setOf("about", "contact", "privacy-policy", "terms", "disclaimer", "editorial-policy", "grievance", "advertise", "subscribe", "unsubscribe", "team", "write-for-us", "send-news", "photos", "fact-check", "scores", "rashifal", "epaper", "live", "columns", "web-stories", "city", "search", "saved")

/** Where an address leads inside the app: a site link (from a notification, a share, another app) or one of the app's own. */
fun route(uri: Uri?): Dest? {
    if (uri == null) return null
    val seg = uri.pathSegments.orEmpty().filter { it.isNotBlank() }
    if (uri.scheme == "tukoortukur") {
        return when (seg.firstOrNull()) {
            "reels" -> Dest.Tab(1)
            "aaj" -> Dest.Tab(2)
            "saved" -> Dest.Tab(3)
            "more" -> Dest.Tab(4)
            "jobs" -> Dest.Jobs
            "search" -> Dest.Search
            "settings" -> Dest.Settings
            "test-alert" -> Dest.TestAlert
            "story" -> seg.getOrNull(1)?.let { Dest.Article(it, seg.getOrNull(2) ?: Prefs.lang) }
            else -> Dest.Tab(0)
        }
    }
    val host = uri.host.orEmpty().removePrefix("www.")
    if (host != "tukoortukur.com") return null
    val en = seg.firstOrNull() == "en"
    val s = if (en) seg.drop(1) else seg
    val lang = if (en) "en" else "hi"
    return when {
        s.isEmpty() || s[0] == "latest" -> Dest.Tab(0)
        s[0] == "reels" -> Dest.Tab(1)
        s[0] == "aaj" -> Dest.Today
        s[0] == "jobs" -> Dest.Jobs
        s.size == 2 && s[0] !in SECTIONS -> Dest.Article(s[1], lang)
        s.size == 1 && s[0] !in PAGES && s[0] !in SECTIONS -> Dest.Category(s[0])
        else -> Dest.Web(uri.toString())
    }
}
