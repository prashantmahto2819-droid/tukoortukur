package com.tukoortukur.app

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/* ─────────────── आज: panchang, weather, rates ─────────────── */

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TodayScreen(asTab: Boolean) {
    val lang = Prefs.lang
    val scope = rememberCoroutineScope()
    var date by remember { mutableStateOf("") }
    var sections by remember { mutableStateOf<List<TodaySection>?>(null) }
    var offline by remember { mutableStateOf(false) }
    var refreshing by remember { mutableStateOf(false) }
    suspend fun load(force: Boolean) {
        val got = Repo.get("/appdata/today?lang=$lang", 600, force)
        if (got != null) {
            date = got.json.str("date")
            sections = got.json.optJSONArray("sections").list { s -> TodaySection(s.str("title"), s.str("note"), s.optJSONArray("rows").list { r -> r.str("k") to r.str("v") }) }
            offline = got.offline
        } else if (sections == null) sections = emptyList()
        refreshing = false
    }
    LaunchedEffect(lang) { load(false) }
    val cs = MaterialTheme.colorScheme
    Column(Modifier.fillMaxSize()) {
        BlueBar(title = { Text(t("🗓️ आज का दिन", "🗓️ Today"), fontWeight = FontWeight.Bold) }, back = !asTab)
        val list = sections
        PullToRefreshBox(isRefreshing = refreshing, onRefresh = { refreshing = true; scope.launch { load(true) } }, modifier = Modifier.fillMaxSize()) {
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
                if (offline) item { OfflineBar() }
                if (date.isNotBlank()) item { Text(date, fontWeight = FontWeight.SemiBold, color = cs.onSurfaceVariant, modifier = Modifier.padding(start = 16.dp, top = 14.dp)) }
                when {
                    list == null -> item { Box(Modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() } }
                    list.isEmpty() -> item { EmptyBox(t("जानकारी नहीं आ सकी। इंटरनेट जाँचिए।", "Could not load. Check your internet.")) { scope.launch { load(true) } } }
                    else -> items(list) { s ->
                        Column(Modifier.padding(horizontal = 12.dp, vertical = 8.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(cs.surface).padding(14.dp)) {
                            Text(s.title, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = cs.onSurface)
                            s.rows.forEachIndexed { i, (k, v) ->
                                if (i > 0) HorizontalDivider(color = cs.outlineVariant)
                                Row(Modifier.fillMaxWidth().padding(vertical = 9.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                    Text(k, color = cs.onSurfaceVariant, fontSize = 14.sp, modifier = Modifier.weight(0.42f))
                                    Text(v, color = cs.onSurface, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(0.58f))
                                }
                            }
                            if (s.note.isNotBlank()) Text(s.note, fontSize = 12.sp, color = cs.onSurfaceVariant, modifier = Modifier.padding(top = 6.dp))
                        }
                    }
                }
                item {
                    Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedButton(onClick = { Nav.web("$SITE${if (lang == "en") "/en" else ""}/rashifal", t("राशिफल", "Horoscope")) }) { Text(t("🔮 राशिफल", "🔮 Horoscope")) }
                        OutlinedButton(onClick = { Nav.web("$SITE${if (lang == "en") "/en" else ""}/aaj", t("आज", "Today")) }) { Text(t("पूरा पंचांग", "Full panchang")) }
                    }
                }
            }
        }
    }
}

/* ─────────────── नौकरी, रिज़ल्ट, एडमिट कार्ड ─────────────── */

private val KINDS = listOf("" to ("सभी" to "All"), "job" to ("💼 भर्ती" to "💼 Jobs"), "result" to ("📊 रिज़ल्ट" to "📊 Results"), "admit" to ("🎫 एडमिट कार्ड" to "🎫 Admit cards"), "exam" to ("🗓️ परीक्षा" to "🗓️ Exams"), "admission" to ("🎓 प्रवेश" to "🎓 Admissions"))

@Composable
fun JobsScreen() {
    val lang = Prefs.lang
    val c = LocalContext.current
    val scope = rememberCoroutineScope()
    var all by remember { mutableStateOf<List<Notice>?>(null) }
    var offline by remember { mutableStateOf(false) }
    var kind by remember { mutableStateOf("") }
    suspend fun load(force: Boolean) {
        val got = Repo.get("/appdata/jobs?lang=$lang", 600, force)
        all = got?.json?.optJSONArray("items").list { it.toNotice() }
        offline = got?.offline ?: true
    }
    LaunchedEffect(lang) { load(false) }
    val cs = MaterialTheme.colorScheme
    Column(Modifier.fillMaxSize()) {
        BlueBar(title = { Text(t("🎓 नौकरी और रिज़ल्ट", "🎓 Jobs & results"), fontWeight = FontWeight.Bold) }, back = true, actions = { IconButton(onClick = { scope.launch { load(true) } }) { Icon(Icons.Filled.Refresh, t("ताज़ा करें", "Refresh")) } })
        if (offline && all?.isNotEmpty() == true) OfflineBar()
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            KINDS.forEach { (k, label) -> FilterChip(selected = kind == k, onClick = { kind = k }, label = { Text(t(label.first, label.second)) }) }
        }
        val list = all?.filter { kind.isEmpty() || it.kind == kind }
        when {
            list == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
            list.isEmpty() -> EmptyBox(if (offline) t("सूची नहीं आ सकी। इंटरनेट जाँचिए।", "Could not load. Check your internet.") else t("अभी इस तरह की कोई सूचना नहीं है।", "Nothing of this kind right now.")) { scope.launch { load(true) } }
            else -> LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
                items(list, key = { it.id }) { n ->
                    Column(Modifier.padding(horizontal = 12.dp, vertical = 6.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(cs.surface).padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            val label = KINDS.firstOrNull { it.first == n.kind }?.second
                            if (label != null) Text(t(label.first, label.second), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = cs.onPrimaryContainer, modifier = Modifier.clip(RoundedCornerShape(50)).background(cs.primaryContainer).padding(horizontal = 8.dp, vertical = 2.dp))
                            Text(n.org, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = cs.onSurfaceVariant)
                        }
                        Text(n.title, fontSize = 16.sp, lineHeight = 23.sp, fontWeight = FontWeight.SemiBold, color = cs.onSurface)
                        val facts = listOfNotNull(
                            if (n.posts > 0) t("${n.posts} पद", "${n.posts} posts") else null,
                            n.qualification.takeIf { it.isNotBlank() },
                            if (n.last.isNotBlank()) t("अंतिम तिथि: ", "Last date: ") + dateLong(n.last, false) else null,
                        )
                        if (facts.isNotEmpty()) Text(facts.joinToString("  ·  "), fontSize = 13.sp, color = cs.onSurfaceVariant)
                        n.left?.let { d ->
                            if (d in 0..10) Text(if (d == 0) t("⏰ आज आख़िरी दिन", "⏰ Last day today") else t("⏰ $d दिन बाक़ी", "⏰ $d days left"), color = Red, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                        if (n.details.isNotBlank()) Text(n.details, fontSize = 14.sp, lineHeight = 20.sp, color = cs.onSurface)
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            if (n.link.isNotBlank()) Button(onClick = { Nav.outside(c, n.link) }) { Text(t("आधिकारिक लिंक ↗", "Official link ↗")) }
                            if (n.article.isNotBlank()) OutlinedButton(onClick = { Nav.article(n.article) }) { Text(t("पूरी खबर", "Full story")) }
                        }
                    }
                }
            }
        }
    }
}

/* ─────────────── और ─────────────── */

@Composable
private fun MenuRow(icon: String, label: String, sub: String = "", onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Text(icon, fontSize = 22.sp)
        Column(Modifier.weight(1f)) {
            Text(label, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
            if (sub.isNotBlank()) Text(sub, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun Group(title: String, content: @Composable () -> Unit) {
    Text(title, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(start = 16.dp, top = 18.dp, bottom = 6.dp))
    Column(Modifier.padding(horizontal = 12.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.surface)) { content() }
}

@Composable
fun MoreTab() {
    val c = LocalContext.current
    val pre = SITE + if (Prefs.lang == "en") "/en" else ""
    Column(Modifier.fillMaxSize()) {
        BlueBar(title = { Text(t("और", "More"), fontWeight = FontWeight.Bold) })
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 24.dp)) {
            Group(t("पढ़िए", "Read")) {
                MenuRow("🔍", t("खबर खोजें", "Search news")) { Nav.push(Screen.Search()) }
                MenuRow("🎓", t("नौकरी, रिज़ल्ट, एडमिट कार्ड", "Jobs, results, admit cards"), t("सरकारी साइटों के आधिकारिक लिंक के साथ", "With the official government links")) { Nav.push(Screen.Jobs()) }
                MenuRow("📰", t("ई-पेपर", "E-paper"), t("दिन की खबरें एक जगह", "The day's news in one place")) { Nav.web("$pre/epaper", t("ई-पेपर", "E-paper")) }
                MenuRow("📷", t("फ़ोटो", "Photos")) { Nav.web("$pre/photos", t("फ़ोटो", "Photos")) }
                MenuRow("✅", t("फ़ैक्ट चेक", "Fact check"), t("वायरल दावों की पड़ताल", "Viral claims, checked")) { Nav.web("$pre/fact-check", t("फ़ैक्ट चेक", "Fact check")) }
                MenuRow("🏏", t("स्कोर और चुनाव नतीजे", "Scores and election results")) { Nav.web("$pre/scores", t("स्कोर", "Scores")) }
                MenuRow("🔮", t("राशिफल", "Horoscope")) { Nav.web("$pre/rashifal", t("राशिफल", "Horoscope")) }
            }
            Group(t("आप और हम", "You and us")) {
                MenuRow("✍️", t("अपनी खबर भेजें", "Send us your news"), t("फ़ोटो-वीडियो के साथ", "With photos and video")) { Nav.outside(c, "$pre/send-news") }
                MenuRow("📩", t("न्यूज़लेटर", "Newsletter")) { Nav.web("$pre/subscribe", t("न्यूज़लेटर", "Newsletter")) }
                MenuRow("⚙️", t("सेटिंग", "Settings"), t("भाषा, सूचना, ऑफ़लाइन, अक्षर", "Language, alerts, offline, text size")) { Nav.push(Screen.Settings()) }
            }
            Group(t("जानकारी", "About")) {
                MenuRow("ℹ️", t("हमारे बारे में", "About us")) { Nav.web("$pre/about", t("हमारे बारे में", "About us")) }
                MenuRow("📜", t("संपादकीय नीति", "Editorial policy")) { Nav.web("$pre/editorial-policy", t("संपादकीय नीति", "Editorial policy")) }
                MenuRow("🔒", t("गोपनीयता नीति", "Privacy policy")) { Nav.web("$pre/privacy-policy", t("गोपनीयता नीति", "Privacy policy")) }
                MenuRow("📮", t("शिकायत / संपर्क", "Grievance / contact")) { Nav.web("$pre/grievance", t("शिकायत", "Grievance")) }
            }
            Text("Tukoor Tukur · ${BuildConfig.VERSION_NAME}", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(16.dp))
        }
    }
}

/* ─────────────── सेटिंग ─────────────── */

@Composable
private fun Choice(label: String, on: Boolean, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        RadioButton(selected = on, onClick = onClick)
        Text(label, fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface)
    }
}

@Composable
private fun Toggle(label: String, sub: String, on: Boolean, enabled: Boolean = true, set: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(label, fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface)
            if (sub.isNotBlank()) Text(sub, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = on, onCheckedChange = set, enabled = enabled)
    }
}

@Composable
fun SettingsScreen() {
    val c = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize()) {
        BlueBar(title = { Text(t("सेटिंग", "Settings"), fontWeight = FontWeight.Bold) }, back = true)
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 32.dp)) {
            Group(t("भाषा", "Language")) {
                Choice("हिंदी", Prefs.lang == "hi") { Prefs.lang("hi") }
                Choice("English", Prefs.lang == "en") { Prefs.lang("en") }
            }
            Group(t("खबरों की सूचना", "News alerts")) {
                Choice(t("सिर्फ़ ब्रेकिंग खबरें", "Breaking news only"), Prefs.notify == "breaking") { Prefs.notify("breaking") }
                Choice(t("हर नई खबर", "Every new story"), Prefs.notify == "all") { Prefs.notify("all") }
                Choice(t("बंद", "Off"), Prefs.notify == "off") { Prefs.notify("off") }
                Text(t("ऐप हर 15 मिनट में नई खबरें देखता है, इसलिए सूचना कुछ मिनट बाद आ सकती है।", "The app looks for news every 15 minutes, so an alert can come a few minutes late."), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 12.dp))
            }
            Group(t("बिना इंटरनेट के पढ़ना", "Reading without internet")) {
                Toggle(t("ताज़ा खबरें फ़ोन में रखें", "Keep the latest stories on the phone"), t("सबसे नई 30 खबरें, तस्वीरों के साथ", "The newest 30 stories, with pictures"), Prefs.offline) { Prefs.offline(it) }
                Toggle(t("सिर्फ़ वाई-फ़ाई पर डाउनलोड", "Download on Wi-Fi only"), "", Prefs.wifiOnly, enabled = Prefs.offline) { Prefs.wifiOnly(it) }
                Text(
                    if (Prefs.offlineCount > 0) t("अभी ${Prefs.offlineCount} खबरें फ़ोन में हैं · ${timeAgoMs(Prefs.offlineAt)}", "${Prefs.offlineCount} stories on the phone · ${timeAgoMs(Prefs.offlineAt)}") else t("अभी कोई खबर फ़ोन में नहीं रखी गई।", "No stories on the phone yet."),
                    fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 16.dp),
                )
                if (busy) LinearProgressIndicator(Modifier.fillMaxWidth().padding(16.dp))
                Row(Modifier.padding(horizontal = 16.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(enabled = !busy, onClick = {
                        busy = true; msg = ""
                        scope.launch {
                            val n = try { Repo.downloadOffline(Prefs.lang) } catch (e: Exception) { 0 }
                            msg = if (n > 0) t("$n खबरें डाउनलोड हो गईं।", "$n stories downloaded.") else t("डाउनलोड नहीं हो सका। इंटरनेट जाँचिए।", "Download failed. Check your internet.")
                            busy = false
                        }
                    }) { Text(t("अभी डाउनलोड करें", "Download now")) }
                    OutlinedButton(enabled = !busy, onClick = {
                        scope.launch {
                            withContext(Dispatchers.IO) { Repo.db.clearCache() }
                            Prefs.offlineDone(0)
                            msg = t("फ़ोन में रखी खबरें हटा दी गईं (सेव की हुई खबरें बनी हैं)।", "Stories on the phone removed (saved stories are kept).")
                        }
                    }) { Text(t("जगह खाली करें", "Free up space")) }
                }
                if (msg.isNotBlank()) Text(msg, fontSize = 13.sp, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 12.dp))
            }
            Group(t("दिखावट", "Appearance")) {
                Choice(t("फ़ोन के हिसाब से", "Follow the phone"), Prefs.theme == "system") { Prefs.theme("system") }
                Choice(t("उजला", "Light"), Prefs.theme == "light") { Prefs.theme("light") }
                Choice(t("गहरा (डार्क)", "Dark"), Prefs.theme == "dark") { Prefs.theme("dark") }
                Text(t("खबर के अक्षर", "Story text size"), fontSize = 15.sp, modifier = Modifier.padding(start = 16.dp, top = 8.dp))
                Slider(value = Prefs.fontScale, onValueChange = { Prefs.font(it) }, valueRange = 0.85f..1.6f, modifier = Modifier.padding(horizontal = 16.dp))
                Text(t("टुकूर टुकुर — हर ख़बर पर नज़र।", "Tukoor Tukur — an eye on every story."), fontSize = (17.5f * Prefs.fontScale).sp, modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 14.dp))
            }
        }
    }
}

fun timeAgoMs(ms: Long): String {
    if (ms <= 0) return ""
    val min = (System.currentTimeMillis() - ms) / 60000
    return when {
        min < 1 -> t("अभी", "just now")
        min < 60 -> t("$min मिनट पहले", "$min min ago")
        min < 1440 -> t("${min / 60} घंटे पहले", "${min / 60} h ago")
        else -> t("${min / 1440} दिन पहले", "${min / 1440} d ago")
    }
}

/* ─────────────── साइट के बाक़ी पन्ने, ऐप के अंदर ─────────────── */

/** hides the website's own header, menu and footer: the app has its own */
private const val TIDY = "(function(){var s=document.createElement('style');s.textContent='.site-header,.ticker,.bottom-nav,.site-footer,.install-bar,.cat-nav{display:none!important}body{padding-bottom:0!important}';document.head.appendChild(s)})()"

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WebScreen(url: String, title: String) {
    val c = LocalContext.current
    var loading by remember { mutableStateOf(true) }
    var failed by remember { mutableStateOf(false) }
    var view by remember { mutableStateOf<WebView?>(null) }
    var canBack by remember { mutableStateOf(false) }
    BackHandler(enabled = canBack) { view?.goBack() }
    Column(Modifier.fillMaxSize()) {
        BlueBar(title = { Text(title.ifBlank { "Tukoor Tukur" }, fontWeight = FontWeight.Bold, maxLines = 1) }, back = true, actions = { IconButton(onClick = { failed = false; view?.reload() }) { Icon(Icons.Filled.Refresh, t("ताज़ा करें", "Refresh")) } })
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
        if (failed) EmptyBox(t("यह पन्ना नहीं खुल सका। इंटरनेट जाँचिए।", "This page could not be opened. Check your internet.")) { failed = false; view?.reload() }
        AndroidView(
            factory = { ctx ->
                WebView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.userAgentString = settings.userAgentString + " TukoorTukurApp"
                    webChromeClient = WebChromeClient()
                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                            val u = r.url
                            if (!r.isForMainFrame) return false
                            val host = u.host.orEmpty().removePrefix("www.")
                            if (host != "tukoortukur.com") { Nav.outside(c, u.toString()); return true }
                            // a story or a list has its own screen in the app
                            return when (val d = route(u)) {
                                is Dest.Article, is Dest.Category, is Dest.Tab, Dest.Jobs -> { Nav.go(d); true }
                                else -> false
                            }
                        }
                        override fun onPageStarted(v: WebView, u: String?, f: Bitmap?) { loading = true }
                        override fun onPageCommitVisible(v: WebView, u: String?) { v.evaluateJavascript(TIDY, null) }
                        override fun onPageFinished(v: WebView, u: String?) { loading = false; canBack = v.canGoBack(); v.evaluateJavascript(TIDY, null) }
                        override fun onReceivedError(v: WebView, r: WebResourceRequest, e: android.webkit.WebResourceError) { if (r.isForMainFrame) { failed = true; loading = false } }
                    }
                    loadUrl(url)
                    view = this
                }
            },
            modifier = Modifier.fillMaxSize(),
            onRelease = { it.stopLoading(); it.destroy() },
        )
    }
}
