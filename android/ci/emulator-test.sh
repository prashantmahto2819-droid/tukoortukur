#!/usr/bin/env bash
# Runs the freshly built app on an Android emulator (on GitHub) and photographs every screen,
# then switches the network off and checks that the news still opens. Pictures go to out/shots.
set -u
APK=out/tukoor-tukur-debug.apk
PKG=com.tukoortukur.app
S=out/shots
mkdir -p "$S"
log() { echo "== $*" | tee -a out/emulator.log; }
open() { adb shell am start -W -n $PKG/.MainActivity -a android.intent.action.VIEW -d "$1" --ez quiet true >>out/emulator.log 2>&1; }
shot() { sleep "$2"; adb exec-out screencap -p > "$S/$1.png"; log "shot $1 ($(stat -c %s "$S/$1.png") bytes) top=$(adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | tr -s ' ')"; }

adb install -r "$APK" >>out/emulator.log 2>&1 || { log "INSTALL FAILED"; exit 1; }
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb logcat -c

HOME_JSON=$(curl -s -m 30 "https://tukoortukur.com/appdata/home")
URL1=$(echo "$HOME_JSON" | jq -r '.latest[0].url // empty')
URL2=$(echo "$HOME_JSON" | jq -r '.latest[6].url // .latest[1].url // empty')
CAT=$(echo "$HOME_JSON" | jq -r '.cats[0].slug // empty')
log "site: latest=$(echo "$HOME_JSON" | jq '.latest | length') cats=$(echo "$HOME_JSON" | jq '.cats | length') url1=$URL1 url2=$URL2"

for n in "today" "jobs" "reels" "fresh" "offline?page=1" "list?q=RBI" "article?slug=$(echo "$HOME_JSON" | jq -r '.latest[0].slug' | jq -sRr @uri | sed 's/%0A$//')"; do
  log "api $n → $(curl -s -m 40 -o /tmp/api.json -w '%{http_code} %{size_download}b %{time_total}s' "https://tukoortukur.com/appdata/$n") $(head -c 260 /tmp/api.json)"
done
jq -c '{blocks: (.blocks | length), kinds: ([.blocks[].t] | unique), related: (.related | length), img: .img}' /tmp/api.json >>out/emulator.log 2>&1

adb shell am start -W -n $PKG/.MainActivity --ez quiet true >>out/emulator.log 2>&1
shot 01-home 15
adb shell input swipe 540 1500 540 600 400
shot 02-home-list 3
[ -n "$CAT" ] && { open "https://tukoortukur.com/$CAT"; shot 03-category 8; }
adb shell am start -W -n $PKG/.MainActivity --ez quiet true >>out/emulator.log 2>&1; sleep 2
adb shell input swipe 900 1200 150 1200 300; shot 03b-swipe-to-category 5
[ -n "$URL1" ] && { open "$URL1"; shot 04-story 9; adb shell input tap 753 160; sleep 1; adb shell input swipe 540 1600 540 500 400; shot 05-story-text 3; adb shell input swipe 540 1600 540 300 300; adb shell input swipe 540 1600 540 300 300; shot 06-story-end 3; }
open "tukoortukur://open/reels"; shot 07-reels 12
open "tukoortukur://open/saved"; shot 07b-saved 4
open "tukoortukur://open/aaj"; shot 08-today 7
open "tukoortukur://open/jobs"; shot 09-jobs 7
open "tukoortukur://open/more"; shot 10-more 4
open "tukoortukur://open/settings"; shot 11-settings 4
open "tukoortukur://open/search"; sleep 3; adb shell input text "RBI"; adb shell input keyevent 66; shot 12-search 7
open "https://tukoortukur.com/epaper"; shot 13-web-epaper 12

open "tukoortukur://open/test-alert"; sleep 6; adb shell cmd statusbar expand-notifications; shot 13b-alert 3; adb shell cmd statusbar collapse
adb shell cmd uimode night yes; open "tukoortukur://open/home"; shot 13c-dark-home 5
[ -n "$URL1" ] && { open "$URL1"; shot 13d-dark-story 5; }
adb shell cmd uimode night no; open "tukoortukur://open/home"; sleep 3; adb shell input tap 876 160; shot 13e-english 8

# the background download of the newest stories has had about two minutes by now
sleep 20
log "offline test: network off"
adb shell svc wifi disable; adb shell svc data disable; sleep 4
adb shell am force-stop $PKG
adb shell am start -W -n $PKG/.MainActivity --ez quiet true >>out/emulator.log 2>&1
shot 14-offline-home 9
[ -n "$URL2" ] && { open "$URL2"; shot 15-offline-story 7; adb shell input swipe 540 1600 540 500 400; shot 16-offline-story-text 3; }
open "tukoortukur://open/aaj"; shot 17-offline-today 5
adb shell svc wifi enable; adb shell svc data enable

adb logcat -d -s AndroidRuntime:E '*:F' > out/crash.txt 2>&1
adb logcat -d | grep -iE "tukoortukur|WM-Worker|ExoPlayer" | tail -150 > out/logcat.txt 2>&1
log "crash lines: $(grep -c 'FATAL EXCEPTION' out/crash.txt)"
grep -A 25 'FATAL EXCEPTION' out/crash.txt | head -80 | tee -a out/emulator.log
exit 0
