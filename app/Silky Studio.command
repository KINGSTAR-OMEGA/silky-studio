#!/bin/bash
# Silky Studio launcher for the Mac (on Windows it is "Silky Studio.vbs" + launch.ps1).
# Double-click: starts the editor server and opens the editor in its own Chrome window.
# Close that window (or this Terminal window): the server stops again, if THIS launcher started it.
#   "Silky Studio.command" --test    start the server, check it answers, stop it (no window)

PORT="${SILKY_PORT:-5180}"
URL="http://127.0.0.1:$PORT"

# where this file really is (the Desktop shortcut is a link to it)
SELF="$0"
while [ -L "$SELF" ]; do
  T="$(readlink "$SELF")"
  case "$T" in /*) SELF="$T" ;; *) SELF="$(dirname "$SELF")/$T" ;; esac
done
APP="$(cd "$(dirname "$SELF")" && pwd)"
PILOT="$(dirname "$APP")"
DATA="${SILKY_APPDATA:-$HOME/Library/Application Support/SilkyStudio}"   # (SILKY_APPDATA / SILKY_LOG: test runs only)
LOG="${SILKY_LOG:-$HOME/Library/Logs/SilkyStudio/server.log}"
mkdir -p "$DATA" "$(dirname "$LOG")"

# Node 22 and FFmpeg from Homebrew (/opt/homebrew on Apple chips, /usr/local on Intel), and Silky's own Python
export PATH="/opt/homebrew/opt/node@22/bin:/usr/local/opt/node@22/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
for VENV_PY in "$PILOT/.venv/bin/python3" "$PILOT/../../silky_venv/bin/python3"; do
  if [ -x "$VENV_PY" ]; then export SILKY_PYTHON="${SILKY_PYTHON:-$VENV_PY}"; break; fi
done

SERVER=""   # only set when this launcher started the server
BROWSER=""  # only set for a window this launcher has to close again

tree() { local p; echo "$1"; for p in $(pgrep -P "$1" 2>/dev/null); do tree "$p"; done; }  # a process and everything under it, parent first
stop_tree() {  # ask politely, and force whatever is still there after 5 s (a server stopped mid-start can hang)
  [ -n "$1" ] || return 0
  local all; all="$(tree "$1" | tr '\n' ' ')"
  kill $all 2>/dev/null
  for _ in $(seq 1 10); do
    ps -o stat= -p "$(echo $all | tr ' ' ',')" 2>/dev/null | grep -qv '^Z' || return 0
    sleep 0.5
  done
  # a render that was asked to stop may have started a new browser meanwhile: look again under every process
  local p more=""; for p in $all; do more="$more $(tree "$p" | tr '\n' ' ')"; done
  kill -9 $more 2>/dev/null
  return 0
}
cleanup() {
  trap - EXIT
  trap '' HUP INT TERM
  stop_tree "$BROWSER"
  if [ -n "$SERVER" ]; then stop_tree "$SERVER"; echo "Silky Studio stopped. You can close this window."; fi
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

fail() { echo; echo "$1"; [ "$MODE" = "--test" ] || osascript -e "display alert \"Silky Studio\" message \"$1\"" >/dev/null 2>&1; exit 1; }
up() { curl -fs --max-time 2 -o /dev/null "$URL"; }
pages() { curl -fs --max-time 2 "$URL/api/pages" 2>/dev/null | sed -n 's/.*"open":\([0-9]*\).*/\1/p'; }
MODE="$1"

if up; then
  echo "Silky Studio is already running."
else
  command -v node >/dev/null || fail "Node.js was not found. See README, On a Mac."
  [ -d "$PILOT/node_modules" ] || fail "The libraries are not installed yet. In Terminal, go to the project folder and run: npm install"
  echo "Starting Silky Studio..."
  cd "$PILOT" || fail "Folder not found: $PILOT"
  npm run editor -- --port "$PORT" --strictPort >"$LOG" 2>&1 &
  SERVER=$!
  for _ in $(seq 1 225); do  # up to 90 s
    up && break
    kill -0 "$SERVER" 2>/dev/null || fail "The editor server did not start. Log: $LOG"
    sleep 0.4
  done
  up || fail "The editor server did not start. Log: $LOG"
fi
if [ "$MODE" = "--test" ]; then echo "server up (python: ${SILKY_PYTHON:-from PATH}, node $(node --version))"; exit 0; fi

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
[ -x "$CHROME" ] || CHROME="$HOME$CHROME"
if [ -x "$CHROME" ]; then
  # its own profile = its own Chrome, so closing it does not touch your normal Chrome
  "$CHROME" --app="$URL" --user-data-dir="$DATA/window-profile" --window-size=1600,940 --no-first-run --no-default-browser-check --disable-features=Translate >/dev/null 2>&1 &
  BROWSER=$!
else
  open "$URL"  # no Chrome: the normal browser
fi
if [ -z "$SERVER" ]; then BROWSER=""; exit 0; fi  # someone else's server: leave it and the window alone

echo "Close the Silky Studio window (or this Terminal window) to stop it."
# On a Mac, closing the last window does not quit Chrome, so the server is asked how many editor pages are still open.
seen=0; gone=0
while true; do
  sleep 1
  kill -0 "$SERVER" 2>/dev/null || fail "The editor server stopped. Log: $LOG"
  if [ -n "$BROWSER" ] && ! kill -0 "$BROWSER" 2>/dev/null; then
    [ "$seen" = 1 ] && break  # Chrome was quit
    BROWSER=""                # the window was handed to a Chrome that was already running
  fi
  n="$(pages)"
  [ -n "$n" ] || continue
  if [ "$n" -gt 0 ]; then seen=1; gone=0
  elif [ "$seen" = 1 ]; then gone=$((gone + 1)); [ "$gone" -ge 8 ] && break  # closed for 8 s (a reload is shorter)
  fi
done
