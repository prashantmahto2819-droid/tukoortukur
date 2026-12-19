package com.tukoortukur.app

import android.annotation.SuppressLint
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import kotlinx.coroutines.launch

/** Reels: one video a screen, swipe up for the next. Only the video on screen plays. */
@Composable
fun ReelsTab(active: Boolean) {
    val lang = Prefs.lang
    val scope = rememberCoroutineScope()
    var reels by remember { mutableStateOf<List<Reel>?>(null) }
    var offline by remember { mutableStateOf(false) }
    suspend fun load(force: Boolean) {
        val got = Repo.get("/appdata/reels?lang=$lang", 120, force)
        reels = got?.json?.optJSONArray("items").list { it.toReel() }
        offline = got?.offline ?: true
    }
    LaunchedEffect(lang) { load(false) }
    val list = reels
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        when {
            list == null -> CircularProgressIndicator(Modifier.align(Alignment.Center), color = Color.White)
            list.isEmpty() -> Column(Modifier.align(Alignment.Center).padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(if (offline) t("रील्स देखने के लिए इंटरनेट चाहिए।", "Reels need internet.") else t("अभी कोई रील नहीं है।", "No reels yet."), color = Color.White)
                Text(t("फिर कोशिश करें", "Try again"), color = Yellow, fontWeight = FontWeight.Bold, modifier = Modifier.clickable { scope.launch { load(true) } }.padding(8.dp))
            }
            else -> {
                val pager = rememberPagerState { list.size }
                VerticalPager(state = pager, modifier = Modifier.fillMaxSize(), key = { list[it].id }) { page ->
                    ReelPage(list[page], playing = active && pager.settledPage == page)
                }
            }
        }
        Text(t("रील्स", "Reels"), color = Color.White, fontWeight = FontWeight.Black, fontSize = 20.sp, modifier = Modifier.statusBarsPadding().padding(start = 16.dp, top = 10.dp))
    }
}

@Composable
private fun ReelPage(r: Reel, playing: Boolean) {
    val c = LocalContext.current
    // a tap pauses / plays again
    var paused by remember { mutableStateOf(false) }
    LaunchedEffect(playing) { if (!playing) paused = false }
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        if (r.poster.isNotBlank()) AsyncImage(r.poster, null, Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
        if (playing && !paused) {
            if (r.kind == "youtube") YouTubeReel(r.src) else VideoReel(if (r.kind == "stream") "https://videodelivery.net/${r.src}/manifest/video.m3u8" else r.src)
        }
        // YouTube's own player takes the taps (its controls); for our own videos a tap is pause / play
        if (r.kind != "youtube" || !playing || paused) Box(Modifier.fillMaxSize().clickable(enabled = playing) { paused = !paused })
        if (paused || !playing) Icon(Icons.Filled.PlayArrow, null, tint = Color.White, modifier = Modifier.align(Alignment.Center).size(76.dp).clip(CircleShape).background(Color(0x88000000)).padding(12.dp))
        Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().background(Brush.verticalGradient(listOf(Color.Transparent, Color(0xCC000000)))).padding(start = 16.dp, end = 16.dp, top = 40.dp, bottom = 16.dp)) {
            Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(r.title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp, lineHeight = 22.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    if (r.caption.isNotBlank()) Text(r.caption, color = Color(0xFFDDDDDD), fontSize = 13.sp, lineHeight = 18.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    if (r.article.isNotBlank()) Text(t("पूरी खबर पढ़ें →", "Read the full story →"), color = Color.Black, fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.clip(RoundedCornerShape(50)).background(Yellow).clickable { Nav.article(r.article) }.padding(horizontal = 12.dp, vertical = 6.dp))
                }
                Icon(Icons.Filled.Share, t("शेयर", "Share"), tint = Color.White, modifier = Modifier.size(46.dp).clip(CircleShape).background(Color(0x55FFFFFF)).clickable { Nav.share(c, r.title, r.url) }.padding(11.dp))
            }
        }
    }
}

@androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
@Composable
private fun VideoReel(url: String) {
    val c = LocalContext.current
    val exo = remember(url) {
        ExoPlayer.Builder(c).build().apply {
            setMediaItem(MediaItem.fromUri(url))
            repeatMode = Player.REPEAT_MODE_ONE
            playWhenReady = true
            prepare()
        }
    }
    DisposableEffect(exo) { onDispose { exo.release() } }
    AndroidView(
        factory = { ctx ->
            PlayerView(ctx).apply {
                useController = false
                resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                player = exo
            }
        },
        modifier = Modifier.fillMaxSize(),
    )
}

/** A YouTube Short plays in YouTube's own embedded player (their rules allow no other way). */
@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun YouTubeReel(id: String) {
    val html = """<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style></head><body><iframe src="https://www.youtube-nocookie.com/embed/$id?autoplay=1&playsinline=1&loop=1&playlist=$id&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></body></html>"""
    AndroidView(
        factory = { ctx ->
            WebView(ctx).apply {
                layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                setBackgroundColor(android.graphics.Color.BLACK)
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                webViewClient = WebViewClient()
                webChromeClient = WebChromeClient()
                loadDataWithBaseURL(SITE, html, "text/html", "utf-8", null)
            }
        },
        modifier = Modifier.fillMaxSize(),
        onRelease = { it.stopLoading(); it.loadUrl("about:blank"); it.destroy() },
    )
}
