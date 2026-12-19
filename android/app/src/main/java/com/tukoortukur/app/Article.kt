package com.tukoortukur.app

import android.content.Context
import android.speech.tts.TextToSpeech
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale

/** Reads a story aloud with the phone's own voice. */
class Reader(c: Context) {
    var speaking by mutableStateOf(false)
    var failed by mutableStateOf(false)
    private var ready = false
    private var pending: Pair<List<String>, String>? = null
    private val tts: TextToSpeech = TextToSpeech(c.applicationContext) { status ->
        ready = status == TextToSpeech.SUCCESS
        if (!ready) { failed = true; speaking = false }
        pending?.let { (parts, lang) -> pending = null; if (ready) start(parts, lang) }
    }

    fun toggle(parts: List<String>, lang: String) {
        if (speaking) { stop(); return }
        speaking = true
        failed = false
        if (ready) start(parts, lang) else pending = parts to lang
    }

    private fun start(parts: List<String>, lang: String) {
        val res = tts.setLanguage(if (lang == "en") Locale("en", "IN") else Locale("hi", "IN"))
        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) { failed = true; speaking = false; return }
        tts.setOnUtteranceProgressListener(object : android.speech.tts.UtteranceProgressListener() {
            override fun onStart(id: String?) {}
            override fun onDone(id: String?) { if (id == "last") speaking = false }
            @Deprecated("old API") override fun onError(id: String?) { speaking = false }
        })
        val chunks = parts.flatMap { it.chunked(3500) }.filter { it.isNotBlank() }
        chunks.forEachIndexed { i, text ->
            tts.speak(text, if (i == 0) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD, null, if (i == chunks.lastIndex) "last" else "p$i")
        }
        if (chunks.isEmpty()) speaking = false
    }

    fun stop() { try { tts.stop() } catch (e: Exception) { }; speaking = false }
    fun close() { try { tts.stop(); tts.shutdown() } catch (e: Exception) { } }
}

@Composable
fun richText(spans: List<Span>, linkColor: Color): AnnotatedString {
    val c = LocalContext.current
    return buildAnnotatedString {
        spans.forEach { s ->
            val style = SpanStyle(fontWeight = if (s.b) FontWeight.Bold else null, fontStyle = if (s.i) FontStyle.Italic else null)
            if (s.href.isNotBlank()) {
                val url = s.href
                withLink(LinkAnnotation.Clickable(url, TextLinkStyles(SpanStyle(color = linkColor, textDecoration = TextDecoration.Underline))) { Nav.link(c, url) }) {
                    withStyle(style) { append(s.x) }
                }
            } else withStyle(style) { append(s.x) }
        }
    }
}

@Composable
fun ArticleScreen(slug: String, lang: String, top: Boolean) {
    val c = LocalContext.current
    val scope = rememberCoroutineScope()
    var story by remember { mutableStateOf<Story?>(null) }
    var offline by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    var saved by remember { mutableStateOf(false) }
    var menu by remember { mutableStateOf(false) }
    val reader = remember { Reader(c) }
    DisposableEffect(Unit) { onDispose { reader.close() } }
    LaunchedEffect(top) { if (!top) reader.stop() }

    suspend fun load(force: Boolean) {
        failed = false
        val got = Repo.story(slug, lang, force)
        if (got == null) failed = true else { story = got.first; offline = got.second }
        saved = withContext(Dispatchers.IO) { Repo.db.isSaved(slug) }
    }
    LaunchedEffect(slug, lang) { load(false) }
    LaunchedEffect(story?.card?.id) {
        val id = story?.card?.id ?: return@LaunchedEffect
        delay(3000)
        if (!offline) Repo.countView(id)
    }

    val s = story
    Column(Modifier.fillMaxSize()) {
        BlueBar(
            back = true,
            title = { Text(s?.card?.cat?.name ?: "", fontWeight = FontWeight.Bold, maxLines = 1) },
            actions = {
                if (s != null) {
                    IconButton(onClick = { reader.toggle(s.plainText(), lang) }) {
                        Icon(painterResource(if (reader.speaking) R.drawable.ic_stop else R.drawable.ic_listen), t("सुनें", "Listen"))
                    }
                    IconButton(onClick = {
                        scope.launch {
                            withContext(Dispatchers.IO) { if (saved) Repo.db.unsave(slug) else Repo.db.save(slug, lang, s.json.toString()) }
                            saved = !saved
                            Prefs.savedTick++
                        }
                    }) { Icon(painterResource(if (saved) R.drawable.ic_bookmark else R.drawable.ic_bookmark_border), t("सेव", "Save"), tint = if (saved) Yellow else Color.White) }
                    IconButton(onClick = { Nav.share(c, s.card.title, s.card.url) }) { Icon(Icons.Filled.Share, t("शेयर", "Share")) }
                    IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, t("और", "More")) }
                    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                        DropdownMenuItem(text = { Text(t("अक्षर बड़े करें  A+", "Bigger text  A+")) }, onClick = { Prefs.font(Prefs.fontScale + 0.1f) })
                        DropdownMenuItem(text = { Text(t("अक्षर छोटे करें  A−", "Smaller text  A−")) }, onClick = { Prefs.font(Prefs.fontScale - 0.1f) })
                        DropdownMenuItem(text = { Text(t("ब्राउज़र में खोलें", "Open in browser")) }, onClick = { menu = false; Nav.outside(c, s.card.url) })
                    }
                }
            },
        )
        when {
            s == null && failed -> EmptyBox(t("यह खबर नहीं खुल सकी। इंटरनेट जाँचिए — जो खबरें फ़ोन में रखी हैं वे बिना इंटरनेट के खुलती हैं।", "This story could not be opened. Check your internet — stories kept on the phone open without it.")) { scope.launch { load(true) } }
            s == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
            else -> StoryBody(s, offline, reader)
        }
    }
}

@Composable
private fun StoryBody(s: Story, offline: Boolean, reader: Reader) {
    val c = LocalContext.current
    val a = s.card
    val f = Prefs.fontScale
    val cs = MaterialTheme.colorScheme
    val side = Modifier.padding(horizontal = 16.dp)
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 40.dp)) {
        if (offline) item { OfflineBar() }
        if (reader.failed) item { Text(t("इस फ़ोन में हिंदी आवाज़ नहीं मिली। फ़ोन की सेटिंग → Text-to-speech में हिंदी आवाज़ डालिए।", "No voice for this language on the phone. Add one in Settings → Text-to-speech."), color = cs.onSurfaceVariant, fontSize = 13.sp, modifier = side.padding(top = 10.dp)) }
        item {
            Column(side.padding(top = 14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (a.breaking) Text(t("ब्रेकिंग", "BREAKING"), color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(4.dp)).background(Red).padding(horizontal = 6.dp, vertical = 2.dp))
                    CatChip(a.cat)
                    if (a.loc.isNotBlank()) Text("📍 ${a.loc}", fontSize = 13.sp, color = cs.onSurfaceVariant)
                }
                Text(a.title, fontSize = (25 * f).sp, lineHeight = (34 * f).sp, fontWeight = FontWeight.Bold, color = cs.onSurface)
                if (s.factLabel.isNotBlank()) FactBox(s)
                if (a.excerpt.isNotBlank()) Text(a.excerpt, fontSize = (17 * f).sp, lineHeight = (26 * f).sp, color = cs.onSurfaceVariant)
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (s.authorPhoto.isNotBlank()) AsyncImage(s.authorPhoto, null, Modifier.size(38.dp).clip(CircleShape), contentScale = ContentScale.Crop)
                    Column {
                        Text(s.authorName.ifBlank { t("टुकूर टुकुर डेस्क", "Tukoor Tukur Desk") }, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = cs.onSurface)
                        Text(listOf(dateLong(a.at), if (a.mins > 0) t("${a.mins} मिनट में पढ़ें", "${a.mins} min read") else "").filter { it.isNotBlank() }.joinToString("  ·  "), fontSize = 12.sp, color = cs.onSurfaceVariant)
                    }
                }
            }
        }
        item {
            Column(Modifier.padding(top = 14.dp)) {
                if (s.yt.isNotBlank()) {
                    Box(Modifier.fillMaxWidth().aspectRatio(16f / 9f).background(Color.Black).clickable { Nav.outside(c, "https://www.youtube.com/watch?v=${s.yt}") }) {
                        AsyncImage("https://i.ytimg.com/vi/${s.yt}/hqdefault.jpg", null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                        Icon(Icons.Filled.PlayArrow, t("वीडियो चलाएँ", "Play video"), tint = Color.White, modifier = Modifier.align(Alignment.Center).size(72.dp).clip(CircleShape).background(Red).padding(12.dp))
                    }
                } else if (a.img.isNotBlank()) {
                    AsyncImage(a.img, s.heroCaption, Modifier.fillMaxWidth().aspectRatio(if (s.heroRatio in 0.6f..2.4f) s.heroRatio else 16f / 9f).background(cs.surfaceVariant), contentScale = ContentScale.Crop)
                    val cap = listOf(s.heroCaption, if (s.heroAi) t("AI से बनी तस्वीर", "AI-generated image") else if (s.heroCredit.isNotBlank()) t("फ़ोटो: ${s.heroCredit}", "Photo: ${s.heroCredit}") else "").filter { it.isNotBlank() }.joinToString(" — ")
                    if (cap.isNotBlank()) Text(cap, fontSize = 12.sp, color = cs.onSurfaceVariant, modifier = side.padding(top = 6.dp))
                }
            }
        }
        if (s.correction.isNotBlank()) item { Note("✏️ " + t("सुधार: ", "Correction: ") + s.correction) }
        if (s.translated) item { Note("🌐 " + t("यह खबर मशीन से अनुवादित है।", "This story is machine-translated.")) }
        if (s.highlights.isNotEmpty()) item {
            Column(side.padding(top = 16.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(cs.primaryContainer).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(t("⚡ मुख्य बातें", "⚡ Key points"), fontWeight = FontWeight.Bold, color = cs.onPrimaryContainer, fontSize = (16 * f).sp)
                s.highlights.forEach { Text("•  $it", color = cs.onPrimaryContainer, fontSize = (15 * f).sp, lineHeight = (23 * f).sp) }
            }
        }
        items(s.blocks) { b -> BlockView(b, f) }
        if (s.gallery.isNotEmpty()) {
            item { Text(t("📷 तस्वीरें", "📷 Photos"), fontWeight = FontWeight.Bold, fontSize = 18.sp, modifier = side.padding(top = 22.dp)) }
            itemsIndexed(s.gallery) { _, g ->
                Column(Modifier.padding(top = 12.dp)) {
                    AsyncImage(g.first, g.second, Modifier.fillMaxWidth().background(cs.surfaceVariant), contentScale = ContentScale.FillWidth)
                    if (g.second.isNotBlank()) Text(g.second, fontSize = 12.sp, color = cs.onSurfaceVariant, modifier = side.padding(top = 6.dp))
                }
            }
        }
        if (s.sourceName.isNotBlank() || s.sourceUrl.isNotBlank()) item {
            Text(
                t("स्रोत: ", "Source: ") + s.sourceName.ifBlank { s.sourceUrl }, fontSize = 13.sp, color = if (s.sourceUrl.isNotBlank()) cs.primary else cs.onSurfaceVariant,
                modifier = side.padding(top = 18.dp).clickable(enabled = s.sourceUrl.isNotBlank()) { Nav.outside(c, s.sourceUrl) },
            )
        }
        if (s.ai) item { Note("🤖 " + t("यह खबर AI की मदद से तैयार की गई और संपादक ने जाँची है।", "Prepared with AI assistance and checked by an editor.")) }
        if (s.tags.isNotEmpty()) item {
            Row(side.padding(top = 16.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                s.tags.forEach { Text("#$it", fontSize = 13.sp, color = cs.primary, modifier = Modifier.clip(RoundedCornerShape(50)).background(cs.surfaceVariant).padding(horizontal = 10.dp, vertical = 4.dp)) }
            }
        }
        item {
            Row(side.padding(top = 20.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(onClick = { shareWhatsApp(c, a.title, a.url) }, colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1FAF54), contentColor = Color.White)) { Text("WhatsApp") }
                OutlinedButton(onClick = { Nav.share(c, a.title, a.url) }) { Text(t("शेयर करें", "Share")) }
                if (s.comments) OutlinedButton(onClick = { Nav.web(a.url + "#comments", t("टिप्पणियाँ", "Comments")) }) { Text(t("टिप्पणी", "Comment")) }
            }
        }
        if (s.related.isNotEmpty()) {
            item {
                Column(Modifier.padding(top = 26.dp)) {
                    HorizontalDivider(thickness = 6.dp, color = cs.surfaceVariant)
                    Text(t("यह भी पढ़ें", "Also read"), fontWeight = FontWeight.Bold, fontSize = 18.sp, modifier = side.padding(top = 16.dp, bottom = 4.dp))
                }
            }
            items(s.related, key = { "r${it.id}" }) { r ->
                StoryRow(r, showCat = false) { Nav.article(r.slug) }
                HorizontalDivider(color = cs.outlineVariant, modifier = Modifier.padding(horizontal = 14.dp))
            }
        }
    }
}

@Composable
private fun Note(text: String) {
    Text(text, fontSize = 13.sp, lineHeight = 19.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 14.dp).fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(MaterialTheme.colorScheme.surfaceVariant).padding(10.dp))
}

@Composable
private fun FactBox(s: Story) {
    val col = when (s.factKind) { "ok" -> Color(0xFF1B8A3A); "no" -> Red; "mid" -> Color(0xFFC77700); else -> MaterialTheme.colorScheme.onSurfaceVariant }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).border(2.dp, col, RoundedCornerShape(12.dp)).padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(t("दावा", "Claim"), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(s.factClaim, fontSize = 15.sp, lineHeight = 22.sp)
        Text(t("हमारी जाँच", "Our finding"), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text("${s.factIcon} ${s.factLabel}", fontWeight = FontWeight.Bold, color = col, fontSize = 17.sp)
    }
}

@Composable
private fun BlockView(b: Block, f: Float) {
    val c = LocalContext.current
    val cs = MaterialTheme.colorScheme
    val side = Modifier.padding(horizontal = 16.dp)
    when (b.t) {
        "p" -> Text(richText(b.spans, cs.primary), fontSize = (17.5f * f).sp, lineHeight = (29 * f).sp, color = cs.onSurface, modifier = side.padding(top = 14.dp))
        "h" -> Text(richText(b.spans, cs.primary), fontSize = ((if (b.level <= 2) 21 else 19) * f).sp, lineHeight = (29 * f).sp, fontWeight = FontWeight.Bold, color = cs.onSurface, modifier = side.padding(top = 22.dp))
        "quote" -> Row(side.padding(top = 16.dp).height(androidx.compose.foundation.layout.IntrinsicSize.Min)) {
            Box(Modifier.width(4.dp).fillMaxHeight().background(cs.primary))
            Text(richText(b.spans, cs.primary), fontSize = (18 * f).sp, lineHeight = (28 * f).sp, fontStyle = FontStyle.Italic, color = cs.onSurface, modifier = Modifier.padding(start = 12.dp))
        }
        "li" -> Row(side.padding(top = 8.dp)) {
            Text(if (b.n > 0) "${b.n}." else "•", fontSize = (17.5f * f).sp, lineHeight = (28 * f).sp, color = cs.onSurfaceVariant, modifier = Modifier.width(26.dp))
            Text(richText(b.spans, cs.primary), fontSize = (17.5f * f).sp, lineHeight = (28 * f).sp, color = cs.onSurface)
        }
        "img" -> Column(Modifier.padding(top = 16.dp)) {
            val ratio = if (b.w > 0 && b.h > 0) b.w.toFloat() / b.h else 0f
            AsyncImage(b.url, b.caption, (if (ratio in 0.4f..3f) Modifier.fillMaxWidth().aspectRatio(ratio) else Modifier.fillMaxWidth()).background(cs.surfaceVariant), contentScale = ContentScale.FillWidth)
            if (b.caption.isNotBlank()) Text(b.caption, fontSize = 12.sp, color = cs.onSurfaceVariant, modifier = side.padding(top = 6.dp))
        }
        "embed" -> {
            if (b.yt.isNotBlank()) {
                Box(Modifier.padding(top = 16.dp).fillMaxWidth().aspectRatio(16f / 9f).background(Color.Black).clickable { Nav.outside(c, b.url) }) {
                    AsyncImage("https://i.ytimg.com/vi/${b.yt}/hqdefault.jpg", null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                    Icon(Icons.Filled.PlayArrow, null, tint = Color.White, modifier = Modifier.align(Alignment.Center).size(64.dp).clip(CircleShape).background(Red).padding(10.dp))
                }
            } else {
                Text("🔗 " + b.caption.ifBlank { b.url }, color = cs.primary, fontSize = 15.sp, modifier = side.padding(top = 14.dp).fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(cs.surfaceVariant).clickable { Nav.outside(c, b.url) }.padding(12.dp))
            }
        }
        "hr" -> HorizontalDivider(Modifier.padding(horizontal = 16.dp, vertical = 16.dp), color = cs.outlineVariant)
        else -> Spacer(Modifier.height(0.dp))
    }
}

fun shareWhatsApp(c: Context, title: String, url: String) {
    val i = android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").setPackage("com.whatsapp").putExtra(android.content.Intent.EXTRA_TEXT, "$title\n$url")
    try { c.startActivity(i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { Nav.share(c, title, url) }
}
