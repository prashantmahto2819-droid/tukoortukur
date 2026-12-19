package com.tukoortukur.app

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.launch
import org.json.JSONObject

/* ─────────────── lists of stories ─────────────── */

/** A list of stories that grows page by page. Lives as long as the app, so going back to a list is instant. */
class Feed(private val path: (page: Int) -> String, private val key: String = "items") {
    var items by mutableStateOf<List<Card>>(emptyList())
    var breaking by mutableStateOf<List<Card>>(emptyList())
    var featured by mutableStateOf<List<Card>>(emptyList())
    var loading by mutableStateOf(false)
    var loaded by mutableStateOf(false)
    var refreshing by mutableStateOf(false)
    var offline by mutableStateOf(false)
    var failed by mutableStateOf(false)
    var more by mutableStateOf(false)
    private var page = 1

    suspend fun refresh(force: Boolean) {
        if (loading) return
        loading = true
        refreshing = force
        val got = Repo.get(path(1), 90, force)
        if (got != null) {
            items = got.json.optJSONArray(key).list { it.toCard() }
            breaking = got.json.optJSONArray("breaking").list { it.toCard() }
            featured = got.json.optJSONArray("featured").list { it.toCard() }
            more = got.json.optBoolean("more")
            offline = got.offline
            failed = false
            page = 1
        } else failed = items.isEmpty()
        loaded = true
        loading = false
        refreshing = false
    }

    suspend fun next() {
        if (loading || !more) return
        loading = true
        // the home list starts with 30 stories; further pages come from the plain list, 20 a page
        val nextPage = if (key == "latest") (items.size / 20) + 1 else page + 1
        val got = Repo.get(path(nextPage), 300)
        if (got != null) {
            val have = items.map { it.id }.toHashSet()
            val add = got.json.optJSONArray("items").list { it.toCard() }.filter { it.id !in have }
            items = items + add
            more = got.json.optBoolean("more") && add.isNotEmpty()
            page = nextPage
        } else more = false
        loading = false
    }
}

object Feeds {
    private val map = HashMap<String, Feed>()
    var cats by mutableStateOf<List<Cat>>(emptyList())

    fun home(lang: String): Feed = map.getOrPut("home:$lang") {
        Feed({ p -> if (p == 1) "/appdata/home?lang=$lang" else "/appdata/list?lang=$lang&page=$p" }, "latest")
    }

    fun cat(slug: String, lang: String): Feed = map.getOrPut("cat:$slug:$lang") { Feed({ p -> "/appdata/list?cat=${Repo.enc(slug)}&lang=$lang&page=$p" }) }

    /** the category names come with the home answer (also from the copy on the phone) */
    suspend fun loadCats(lang: String) {
        val got = Repo.get("/appdata/home?lang=$lang", 3600) ?: return
        cats = got.json.optJSONArray("cats").list { Cat(it.str("slug"), it.str("name"), it.optString("color", "#0A4BA0"), it.str("icon")) }
    }
}

fun colorOf(hex: String, fallback: Color = Blue): Color = try { Color(android.graphics.Color.parseColor(hex)) } catch (e: Exception) { fallback }

@Composable
fun CatChip(cat: Cat?) {
    if (cat == null || cat.name.isBlank()) return
    Text(
        cat.name, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1,
        modifier = Modifier.clip(RoundedCornerShape(50)).background(colorOf(cat.color)).padding(horizontal = 8.dp, vertical = 2.dp),
    )
}

@Composable
fun MetaLine(a: Card, showCat: Boolean = true) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        if (a.breaking) Text(t("ब्रेकिंग", "BREAKING"), color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(4.dp)).background(Red).padding(horizontal = 6.dp, vertical = 2.dp))
        if (showCat) CatChip(a.cat)
        Text(timeAgo(a.at), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
    }
}

/** The big story on top of the home list. */
@Composable
fun LeadCard(a: Card, onClick: () -> Unit) {
    Box(Modifier.padding(horizontal = 12.dp, vertical = 6.dp).clip(RoundedCornerShape(16.dp)).clickable(onClick = onClick).fillMaxWidth().aspectRatio(16f / 11f).background(MaterialTheme.colorScheme.surfaceVariant)) {
        if (a.img.isNotBlank()) AsyncImage(a.img, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0.35f to Color.Transparent, 1f to Color(0xE6000000))))
        if (a.video) Icon(Icons.Filled.PlayArrow, null, tint = Color.White, modifier = Modifier.align(Alignment.Center).size(64.dp).clip(RoundedCornerShape(50)).background(Color(0x99000000)).padding(10.dp))
        Column(Modifier.align(Alignment.BottomStart).padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                if (a.breaking) Text(t("ब्रेकिंग", "BREAKING"), color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(4.dp)).background(Red).padding(horizontal = 6.dp, vertical = 2.dp))
                CatChip(a.cat)
                Text(timeAgo(a.at), color = Color(0xFFDDDDDD), fontSize = 12.sp)
            }
            Text(a.title, color = Color.White, fontSize = 20.sp, lineHeight = 27.sp, fontWeight = FontWeight.Bold, maxLines = 3, overflow = TextOverflow.Ellipsis)
        }
    }
}

/** A story in a list: headline left, picture right. */
@Composable
fun StoryRow(a: Card, showCat: Boolean = true, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 12.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(a.title, fontSize = 16.sp, lineHeight = 23.sp, fontWeight = FontWeight.SemiBold, maxLines = 3, overflow = TextOverflow.Ellipsis, color = MaterialTheme.colorScheme.onSurface)
            MetaLine(a, showCat)
        }
        if (a.thumb.isNotBlank()) {
            Box(Modifier.width(112.dp).aspectRatio(4f / 3f).clip(RoundedCornerShape(10.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
                AsyncImage(a.thumb, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                if (a.video) Icon(Icons.Filled.PlayArrow, null, tint = Color.White, modifier = Modifier.align(Alignment.Center).size(32.dp).clip(RoundedCornerShape(50)).background(Color(0x99000000)).padding(4.dp))
            }
        }
    }
}

@Composable
fun OfflineBar() {
    Text(
        t("📴 इंटरनेट नहीं है — फ़ोन में रखी खबरें दिख रही हैं", "📴 No internet — showing stories kept on the phone"),
        modifier = Modifier.fillMaxWidth().background(Color(0xFF4A3B00)).padding(horizontal = 14.dp, vertical = 8.dp), color = Color(0xFFFFE08A), fontSize = 13.sp,
    )
}

@Composable
fun EmptyBox(text: String, onRetry: (() -> Unit)? = null) {
    Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(text, textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (onRetry != null) Button(onClick = onRetry) { Text(t("फिर कोशिश करें", "Try again")) }
    }
}

/** A list with pull-to-refresh and endless scrolling. [head] draws what stands above the stories. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedList(feed: Feed, lead: Boolean, showCat: Boolean, head: LazyListScope.() -> Unit = {}) {
    val scope = rememberCoroutineScope()
    val state = rememberLazyListState()
    LaunchedEffect(feed) { feed.refresh(false) }
    LaunchedEffect(feed, state) {
        snapshotFlow { (state.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0) >= state.layoutInfo.totalItemsCount - 4 }.collect { if (it && feed.loaded) feed.next() }
    }
    PullToRefreshBox(isRefreshing = feed.refreshing, onRefresh = { scope.launch { feed.refresh(true) } }, modifier = Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), state = state, contentPadding = PaddingValues(bottom = 24.dp)) {
            if (feed.offline) item(key = "offline") { OfflineBar() }
            head()
            if (!feed.loaded) item(key = "wait") { Box(Modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() } }
            else if (feed.items.isEmpty()) item(key = "empty") {
                EmptyBox(if (feed.failed) t("खबरें नहीं आ सकीं। इंटरनेट जाँचिए।", "Could not load the news. Check your internet.") else t("अभी यहाँ कोई खबर नहीं है।", "No stories here yet.")) { scope.launch { feed.refresh(true) } }
            }
            val list = feed.items
            if (lead && list.isNotEmpty()) item(key = "lead-${list[0].id}") { LeadCard(list[0]) { Nav.article(list[0].slug) } }
            items(if (lead) list.drop(1) else list, key = { it.id }) { a ->
                StoryRow(a, showCat) { Nav.article(a.slug) }
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, modifier = Modifier.padding(horizontal = 14.dp))
            }
            if (feed.more && feed.items.isNotEmpty()) item(key = "more") { Box(Modifier.fillMaxWidth().padding(20.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(Modifier.size(28.dp), strokeWidth = 3.dp) } }
        }
    }
}

/* ─────────────── the five tabs ─────────────── */

@Composable
fun TabsScreen(covered: Boolean) {
    val items = listOf(
        t("होम", "Home") to 0, t("रील्स", "Reels") to 1, t("आज", "Today") to 2, t("सेव", "Saved") to 3, t("और", "More") to 4,
    )
    Scaffold(
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface, tonalElevation = 0.dp) {
                items.forEach { (label, i) ->
                    NavigationBarItem(
                        selected = Nav.tab == i, onClick = { Nav.tab = i },
                        icon = {
                            when (i) {
                                0 -> Icon(Icons.Filled.Home, null)
                                1 -> Icon(painterResource(R.drawable.ic_reels), null)
                                2 -> Icon(painterResource(R.drawable.ic_today), null)
                                3 -> Icon(painterResource(R.drawable.ic_bookmark_border), null)
                                else -> Icon(Icons.Filled.Menu, null)
                            }
                        },
                        label = { Text(label, fontSize = 12.sp) },
                    )
                }
            }
        },
    ) { pad ->
        Box(Modifier.fillMaxSize().padding(bottom = pad.calculateBottomPadding())) {
            when (Nav.tab) {
                0 -> HomeTab()
                1 -> ReelsTab(active = !covered)
                2 -> TodayScreen(asTab = true)
                3 -> SavedTab()
                else -> MoreTab()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BlueBar(title: @Composable () -> Unit, back: Boolean = false, actions: @Composable () -> Unit = {}) {
    val dark = isDark()
    TopAppBar(
        title = title,
        navigationIcon = { if (back) IconButton(onClick = { Nav.back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, t("वापस", "Back")) } },
        actions = { actions() },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = if (dark) MaterialTheme.colorScheme.surface else Blue, titleContentColor = Color.White,
            navigationIconContentColor = Color.White, actionIconContentColor = Color.White,
        ),
    )
}

@Composable
fun LangSwitch() {
    Row(Modifier.padding(end = 4.dp).clip(RoundedCornerShape(50)).background(Color(0x33FFFFFF)).padding(2.dp)) {
        listOf("hi" to "हिंदी", "en" to "EN").forEach { (code, label) ->
            val on = Prefs.lang == code
            Text(
                label, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = if (on) Blue else Color.White,
                modifier = Modifier.clip(RoundedCornerShape(50)).background(if (on) Color.White else Color.Transparent).clickable { Prefs.lang(code) }.padding(horizontal = 10.dp, vertical = 4.dp),
            )
        }
    }
}

@Composable
fun HomeTab() {
    val lang = Prefs.lang
    val scope = rememberCoroutineScope()
    LaunchedEffect(lang) { Feeds.loadCats(lang) }
    val cats = Feeds.cats
    val pager = rememberPagerState { cats.size + 1 }
    Column(Modifier.fillMaxSize()) {
        BlueBar(
            title = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("TUKOOR ", fontWeight = FontWeight.Black, fontSize = 20.sp, color = Color.White)
                    Text("TUKUR", fontWeight = FontWeight.Black, fontSize = 20.sp, color = Yellow)
                }
            },
            actions = {
                LangSwitch()
                IconButton(onClick = { Nav.push(Screen.Search()) }) { Icon(Icons.Filled.Search, t("खोजें", "Search")) }
            },
        )
        ScrollableTabRow(selectedTabIndex = pager.currentPage.coerceAtMost(cats.size), edgePadding = 8.dp, containerColor = MaterialTheme.colorScheme.surface, contentColor = MaterialTheme.colorScheme.primary) {
            Tab(selected = pager.currentPage == 0, onClick = { scope.launch { pager.animateScrollToPage(0) } }, text = { Text(t("⚡ ताज़ा", "⚡ Latest"), fontWeight = FontWeight.Bold) }, unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant)
            cats.forEachIndexed { i, c ->
                Tab(selected = pager.currentPage == i + 1, onClick = { scope.launch { pager.animateScrollToPage(i + 1) } }, text = { Text(c.name, fontWeight = FontWeight.Bold) }, unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        HorizontalPager(state = pager, modifier = Modifier.fillMaxSize(), key = { if (it == 0) "home" else cats.getOrNull(it - 1)?.slug ?: "p$it" }) { page ->
            if (page == 0) {
                val feed = Feeds.home(lang)
                FeedList(feed, lead = true, showCat = true) {
                    if (feed.breaking.isNotEmpty()) item(key = "breaking") { BreakingStrip(feed.breaking) }
                }
            } else {
                val c = cats.getOrNull(page - 1)
                if (c != null) FeedList(Feeds.cat(c.slug, lang), lead = true, showCat = false)
            }
        }
    }
}

@Composable
fun BreakingStrip(list: List<Card>) {
    Row(Modifier.fillMaxWidth().background(Red).horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(18.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(t("ब्रेकिंग", "BREAKING"), color = Red, fontWeight = FontWeight.Black, fontSize = 11.sp, modifier = Modifier.clip(RoundedCornerShape(4.dp)).background(Color.White).padding(horizontal = 6.dp, vertical = 2.dp))
        list.forEach { a -> Text(a.title, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, modifier = Modifier.clickable { Nav.article(a.slug) }) }
    }
}

@Composable
fun CategoryScreen(slug: String, name: String) {
    val lang = Prefs.lang
    LaunchedEffect(lang) { if (Feeds.cats.isEmpty()) Feeds.loadCats(lang) }
    val title = name.ifBlank { Feeds.cats.firstOrNull { it.slug == slug }?.name ?: slug }
    Column(Modifier.fillMaxSize()) {
        BlueBar(title = { Text(title, fontWeight = FontWeight.Bold) }, back = true)
        FeedList(Feeds.cat(slug, lang), lead = true, showCat = false)
    }
}

@Composable
fun SearchScreen() {
    val lang = Prefs.lang
    var q by remember { mutableStateOf("") }
    var feed by remember { mutableStateOf<Feed?>(null) }
    val focus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    val run = {
        val text = q.trim()
        if (text.length >= 2) {
            feed = Feed({ p -> "/appdata/list?q=${Repo.enc(text)}&lang=$lang&page=$p" })
            keyboard?.hide()
        }
    }
    LaunchedEffect(Unit) { try { focus.requestFocus() } catch (e: Exception) { } }
    Column(Modifier.fillMaxSize()) {
        BlueBar(
            back = true,
            title = {
                TextField(
                    value = q, onValueChange = { q = it }, singleLine = true, modifier = Modifier.fillMaxWidth().focusRequester(focus),
                    placeholder = { Text(t("खबर खोजें…", "Search news…"), color = Color(0xCCFFFFFF)) },
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { run() }),
                    colors = TextFieldDefaults.colors(
                        focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent, focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                        cursorColor = Color.White, focusedIndicatorColor = Color.White, unfocusedIndicatorColor = Color(0x66FFFFFF),
                    ),
                )
            },
            actions = {
                if (q.isNotEmpty()) IconButton(onClick = { q = ""; feed = null }) { Icon(Icons.Filled.Close, t("मिटाएँ", "Clear")) }
                IconButton(onClick = run) { Icon(Icons.Filled.Search, t("खोजें", "Search")) }
            },
        )
        val f = feed
        if (f == null) EmptyBox(t("कोई शब्द लिखिए — जैसे शहर, नेता या विषय का नाम।", "Type a word — a city, a name or a topic."))
        else FeedList(f, lead = false, showCat = true)
    }
}

@Composable
fun SavedTab() {
    val tick = Prefs.savedTick
    var list by remember { mutableStateOf<List<Card>>(emptyList()) }
    LaunchedEffect(tick) {
        list = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            Repo.db.savedAll().mapNotNull { try { JSONObject(it).toCard() } catch (e: Exception) { null } }
        }
    }
    Column(Modifier.fillMaxSize()) {
        BlueBar(title = { Text(t("सेव की हुई खबरें", "Saved stories"), fontWeight = FontWeight.Bold) })
        if (list.isEmpty()) {
            EmptyBox(t("किसी खबर में ऊपर 🔖 दबाइए — वह यहाँ आ जाएगी और बिना इंटरनेट के भी पढ़ी जा सकेगी।", "Tap 🔖 on a story — it comes here and can be read without internet."))
        } else {
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
                item { Text(t("ये खबरें फ़ोन में रखी हैं — बिना इंटरनेट के भी खुलेंगी।", "These stories are kept on the phone — they open without internet."), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(14.dp)) }
                items(list, key = { it.slug }) { a ->
                    StoryRow(a) { Nav.article(a.slug) }
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, modifier = Modifier.padding(horizontal = 14.dp))
                }
            }
        }
    }
}

@Composable
fun Spacer8() = Spacer(Modifier.height(8.dp))
