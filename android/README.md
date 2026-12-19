# Tukoor Tukur — Android app

A native Android app (Kotlin + Jetpack Compose). Package `com.tukoortukur.app`, Android 7.0 and newer.
It reads the same published news as the website, through `https://tukoortukur.com/appdata/*`
(`src/lib/appApi.ts` in this repository), so a story published on the site is in the app within a minute.

## What is in the app

| Screen | What it does |
|---|---|
| होम | "ताज़ा" plus one tab per menu category (swipe sideways), breaking strip, pull to refresh, endless list |
| खबर | Headline, picture, key points, full text with links, photos, fact-check box, source, tags, related stories; listen (phone's voice), save, share / WhatsApp, text size |
| रील्स | One video a screen, swipe up. Uploaded videos and Cloudflare Stream play in the app's own player, YouTube Shorts in YouTube's player |
| आज | Panchang, good / bad times, festivals, weather, daily rates |
| सेव | Saved stories — kept on the phone for good, open without a network |
| और | Search, jobs / results / admit cards, settings; e-paper, photos, fact check, scores, rashifal and the info pages open inside the app as web pages |
| Offline | The newest 30 stories with text and pictures are downloaded in the background (switch + "Wi-Fi only" in settings). Every list and story once opened also stays on the phone. Without a network a yellow bar says so |
| Alerts | Every 15 minutes the app looks for new stories: breaking only / every story / off |
| Widget | "ताज़ा सुर्खियाँ" — four newest headlines on the home screen |
| Links | A `tukoortukur.com` link (WhatsApp, browser) opens the story in the app |

Hindi / English switch and light / dark mode are in the app.

Not in the app yet: adverts, comments (the button opens the site's comment box), login for staff,
instant push (needs a Firebase project — the 15-minute check needs no account).

## Files

- `app/src/main/java/com/tukoortukur/app/` — `Data.kt` (settings, storage, site), `App.kt` (background check, widget),
  `MainActivity.kt` (theme, navigation), `Home.kt`, `Article.kt`, `Reels.kt`, `Other.kt` (screens)
- `ci/emulator-test.sh` — GitHub runs the app on an emulator after every build, photographs each screen and
  repeats with the network off
- `store/` — Play Store texts and pictures

Every push that touches `android/` builds the app: **Releases → android-latest** has the APK, the AAB (when
the signing key is set) and the screenshots. The log and screenshots of every build are on the branch
`android-logs`.

## The two things only the owner can do

### 1. The signing key (once)

A Play Store app must be signed with a key that only you hold. Make it once and keep a copy somewhere safe
(without it you cannot update the app later). On any machine with Docker:

```bash
mkdir -p ~/tukoor-android-key && cd ~/tukoor-android-key
docker run --rm -it -v "$PWD:/k" eclipse-temurin:17 keytool -genkeypair -v \
  -keystore /k/tukoor-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=Tukoor Tukur, O=Tukoor Tukur, C=IN"
base64 -w0 tukoor-upload.jks > tukoor-upload.jks.b64
```

It asks for a password (type one, remember it). Then in GitHub → the repository → Settings →
Secrets and variables → Actions → New repository secret, add:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | the whole content of `tukoor-upload.jks.b64` |
| `ANDROID_KEYSTORE_PASSWORD` | the password you typed |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | the same password |

Never put the `.jks` file or the password in the repository or in a chat.
Then: Actions → "Android app" → Run workflow. The release now also has `tukoor-tukur-release.aab` (for the
Play Store), `tukoor-tukur-release.apk` and `fingerprint.txt`.

### 2. Let site links open in the app without asking

Android opens `tukoortukur.com` links straight in the app only when the website names the app's signing key.
The site serves `/.well-known/assetlinks.json` from the Cloudflare secret `ANDROID_CERT_SHA256`:

1. Cloudflare → Workers & Pages → tukoor-tukur → Settings → Variables and Secrets → Add → Secret
   `ANDROID_CERT_SHA256` = the line in `fingerprint.txt` (looks like `AB:12:…`, 32 pairs).
2. After the app is in the Play Console: Test and release → App integrity → App signing → copy the
   **SHA-256 certificate fingerprint** of the *App signing key* and add it to the same secret, separated by
   a comma: `UPLOAD_FINGERPRINT,PLAY_FINGERPRINT`. (Play re-signs the app with its own key.)
3. Check: https://tukoortukur.com/.well-known/assetlinks.json shows both fingerprints.

Without this the app works fully; only a tapped site link asks "open with…" instead of going straight to the app.

## Play Store

See `store/listing.md` for the texts, the answers to the Play Console forms, and which pictures to upload.
