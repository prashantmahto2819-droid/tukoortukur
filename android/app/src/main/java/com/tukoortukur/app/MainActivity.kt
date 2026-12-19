package com.tukoortukur.app

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

val Blue = Color(0xFF0A4BA0)
val Red = Color(0xFFE11D2E)
val Yellow = Color(0xFFFFC93C)

private val Light = lightColorScheme(
    primary = Blue, onPrimary = Color.White, secondary = Red, onSecondary = Color.White, tertiary = Color(0xFF8A5A00),
    background = Color(0xFFF4F6FA), onBackground = Color(0xFF16181D), surface = Color.White, onSurface = Color(0xFF16181D),
    surfaceVariant = Color(0xFFE9EEF6), onSurfaceVariant = Color(0xFF5A6472), outline = Color(0xFFC9D1DD), outlineVariant = Color(0xFFE1E6EE),
    primaryContainer = Color(0xFFDCE8FA), onPrimaryContainer = Color(0xFF062F66), secondaryContainer = Color(0xFFDCE8FA), onSecondaryContainer = Color(0xFF062F66),
    surfaceContainer = Color.White, surfaceContainerHigh = Color(0xFFF0F3F8), surfaceContainerHighest = Color(0xFFE9EEF6), surfaceContainerLow = Color.White,
)
private val Dark = darkColorScheme(
    primary = Color(0xFF8DB8FF), onPrimary = Color(0xFF06264F), secondary = Color(0xFFFF6B77), onSecondary = Color.White, tertiary = Yellow,
    background = Color(0xFF0B1220), onBackground = Color(0xFFE7ECF3), surface = Color(0xFF121A2B), onSurface = Color(0xFFE7ECF3),
    surfaceVariant = Color(0xFF1B2538), onSurfaceVariant = Color(0xFFA7B2C3), outline = Color(0xFF39455A), outlineVariant = Color(0xFF263146),
    primaryContainer = Color(0xFF16335F), onPrimaryContainer = Color(0xFFD6E5FF), secondaryContainer = Color(0xFF16335F), onSecondaryContainer = Color(0xFFD6E5FF),
    surfaceContainer = Color(0xFF121A2B), surfaceContainerHigh = Color(0xFF18223A), surfaceContainerHighest = Color(0xFF1B2538), surfaceContainerLow = Color(0xFF121A2B),
)

@Composable
fun isDark(): Boolean = when (Prefs.theme) { "dark" -> true; "light" -> false; else -> isSystemInDarkTheme() }

/** The screens stacked above the five tabs. */
sealed class Screen {
    val key: Long = ++counter
    class Article(val slug: String, val lang: String) : Screen()
    class Category(val slug: String, val name: String) : Screen()
    class Search : Screen()
    class Jobs : Screen()
    class Today : Screen()
    class Settings : Screen()
    class Web(val url: String, val title: String) : Screen()
    companion object { private var counter = 0L }
}

/** One place that knows where the reader is. */
object Nav {
    val stack = mutableStateListOf<Screen>()
    var tab by mutableIntStateOf(0)

    fun push(s: Screen) {
        if (stack.size >= 12) stack.removeAt(0)
        stack.add(s)
    }

    fun back(): Boolean = if (stack.isNotEmpty()) { stack.removeAt(stack.lastIndex); true } else false
    fun article(slug: String, lang: String = Prefs.lang) = push(Screen.Article(slug, lang))
    fun web(url: String, title: String = "") = push(Screen.Web(url, title))

    fun go(d: Dest?) {
        when (d) {
            null -> {}
            is Dest.Article -> article(d.slug, d.lang)
            is Dest.Tab -> { stack.clear(); tab = d.index }
            is Dest.Category -> push(Screen.Category(d.slug, ""))
            Dest.Jobs -> push(Screen.Jobs())
            Dest.Today -> { stack.clear(); tab = 2 }
            Dest.Search -> push(Screen.Search())
            Dest.Settings -> push(Screen.Settings())
            Dest.TestAlert -> {}
            is Dest.Web -> web(d.url)
        }
    }

    /** A link tapped inside a story or a web page: ours → inside the app, anything else → the phone's browser. */
    fun link(c: Context, url: String) {
        val u = try { Uri.parse(url) } catch (e: Exception) { null } ?: return
        val d = route(u)
        if (d != null) go(d) else outside(c, url)
    }

    fun outside(c: Context, url: String) {
        try { c.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
    }

    fun share(c: Context, title: String, url: String) {
        val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "$title\n$url")
        try { c.startActivity(Intent.createChooser(i, t("शेयर करें", "Share")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
    }
}

class MainActivity : ComponentActivity() {
    private val askNotify = registerForActivityResult(ActivityResultContracts.RequestPermission()) { }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) Nav.go(route(intent?.data))
        testAlert(intent)
        setContent {
            MaterialTheme(colorScheme = if (isDark()) Dark else Light) {
                Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    Box(Modifier.fillMaxSize()) {
                        BackHandler(enabled = Nav.stack.isNotEmpty() || Nav.tab != 0) {
                            if (!Nav.back()) Nav.tab = 0
                        }
                        TabsScreen(covered = Nav.stack.isNotEmpty())
                        Nav.stack.forEachIndexed { i, s ->
                            key(s.key) {
                                Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                                    val top = i == Nav.stack.lastIndex
                                    Box(Modifier.fillMaxSize().navigationBarsPadding()) {
                                    when (s) {
                                        is Screen.Article -> ArticleScreen(s.slug, s.lang, top)
                                        is Screen.Category -> CategoryScreen(s.slug, s.name)
                                        is Screen.Search -> SearchScreen()
                                        is Screen.Jobs -> JobsScreen()
                                        is Screen.Today -> TodayScreen(asTab = false)
                                        is Screen.Settings -> SettingsScreen()
                                        is Screen.Web -> WebScreen(s.url, s.title)
                                    }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        Sync.now(this)
        // Android 13+: the reader is asked once whether news alerts may be shown
        if (Build.VERSION.SDK_INT >= 33 && !Prefs.askedNotify && Prefs.notify != "off" &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && intent?.getBooleanExtra("quiet", false) != true
        ) {
            Prefs.askedNotify = true
            askNotify.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        Nav.go(route(intent.data))
        testAlert(intent)
    }

    /** test builds only (the emulator check on GitHub): shows one news alert for the newest story */
    private fun testAlert(i: Intent?) {
        if (!BuildConfig.DEBUG || route(i?.data) != Dest.TestAlert) return
        lifecycleScope.launch {
            val got = Repo.get("/appdata/fresh?lang=${Prefs.lang}", 0, true) ?: return@launch
            Sync.announce(this@MainActivity, got.json.optJSONArray("items").list { it.toCard() }, test = true)
        }
    }
}
