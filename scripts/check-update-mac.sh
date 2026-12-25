#!/bin/bash
# Lets an old test build update itself on a Mac: it finds the new version, downloads it, checks its
# signature, takes its place and starts it. The old build and the server come from
# scripts/try-update.js. Used in CI, with the keyboard, because the app draws its own buttons.
#
#     scripts/check-update-mac.sh <old app> <folder of try-update.js> <new app.tar.gz> <version> <picture>
set -euo pipefail
app="$1" folder="$2" package="$3" version="$4" picture="$5"
log="$HOME/Library/Logs/io.github.jahidmunshi99.phreader/ph-reader.log"

wait_for() { # what, file, text
  for _ in {1..60}; do
    if grep -qF "$3" "$2" 2> /dev/null; then return; fi
    sleep 1
  done
  echo "Waited in vain for $1"
  cat "$folder/server.log"; tail -12 "$log"
  screencapture -x "$picture"
  exit 1
}
press() { osascript -e "tell application \"System Events\" to $1"; }

node scripts/try-update.js serve "$folder" "$package" > "$folder/server.log" 2>&1 & server=$!
trap 'kill "$server"; pkill -f "$app/Contents/MacOS/ph-reader" || true' EXIT
wait_for 'the server' "$folder/server.log" ready
rm -f "$log"
open "$app"
wait_for 'the old version' "$log" 'Started version 0.0.1'
sleep 10
press 'keystroke "k" using command down'
sleep 2
press 'keystroke "check for updates"'
sleep 2
press 'key code 36'
wait_for 'the question for updates' "$folder/server.log" /update.json
sleep 5
press 'key code 36' # Download and install
wait_for 'the download' "$folder/server.log" "/$(basename "$package")"
sleep 15
press 'key code 36' # Restart and install
wait_for 'the installation' "$log" 'An update was installed'
wait_for 'the new version' "$log" "Started version $version"
sleep 5
screencapture -x "$picture"
pgrep -fl "$app/Contents/MacOS/ph-reader"
codesign --verify --deep --strict --verbose=2 "$app"
test "$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")" = "$version"
