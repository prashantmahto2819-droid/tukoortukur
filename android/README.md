# Tukoor Tukur — Android app

The app is a **Trusted Web Activity**: it opens https://tukoortukur.com full screen inside Chrome's engine.
So everything the site does works in the app the same day it goes live on the site — news, reels, e-paper,
push notifications, dark mode, saved stories — and there is no second codebase to maintain.

- Package name: `com.tukoortukur.app`
- Built by GitHub Actions (`.github/workflows/android.yml`) on every change in this folder.
  Downloads: **Releases → android-latest** on GitHub.
- Phones without Chrome fall back to an in-app web view.
- Long-press on the icon: ताज़ा खबरें, रील्स, आज, नौकरी-रिज़ल्ट.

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

### 2. Tie the app to the website (no address bar)

Android shows the site without the browser's address bar only when the website names the app's signing key.
The site serves `/.well-known/assetlinks.json` from the Cloudflare secret `ANDROID_CERT_SHA256`:

1. Cloudflare → Workers & Pages → tukoor-tukur → Settings → Variables and Secrets → Add → Secret
   `ANDROID_CERT_SHA256` = the line in `fingerprint.txt` (looks like `AB:12:…`, 32 pairs).
2. After the app is in the Play Console: Play Console → Test and release → App integrity → App signing →
   copy **SHA-256 certificate fingerprint** of the *App signing key* and add it to the same secret,
   separated by a comma: `UPLOAD_FINGERPRINT,PLAY_FINGERPRINT`. (Play re-signs the app with its own key;
   readers' phones see that one.)
3. Check: https://tukoortukur.com/.well-known/assetlinks.json shows both fingerprints.

Until this is done the app works, but with a thin address bar on top.

## Play Store

See `store/listing.md` for the texts, the answers to the Play Console forms, and which pictures to upload.
