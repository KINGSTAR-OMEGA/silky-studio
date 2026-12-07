#!/bin/bash
# Builds "Silky Studio.app" (a Dock app for this project folder) with the tools macOS already has. Nothing is downloaded.
#   app/mac/build.sh                 into ~/Applications
#   app/mac/build.sh <folder>        somewhere else
# Run it again after moving the project folder: the app remembers where the project is.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
PILOT="$(cd "$HERE/../.." && pwd)"
DEST="${1:-$HOME/Applications}"
APP="$DEST/Silky Studio.app"
ID="local.silkystudio.app"

if [ -e "$APP" ] && ! grep -q "$ID" "$APP/Contents/Info.plist" 2>/dev/null; then
  echo "Something else is already there, not touching it: $APP"; exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/icon.iconset"
for s in 16 32 128 256 512; do
  sips -z $s $s "$HERE/icon-1024.png" --out "$TMP/icon.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z $((s * 2)) $((s * 2)) "$HERE/icon-1024.png" --out "$TMP/icon.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$TMP/icon.iconset" -o "$TMP/SilkyStudio.icns"
swiftc -O -target "$(uname -m)-apple-macos14.0" "$HERE/SilkyStudio.swift" -o "$TMP/SilkyStudio"

mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$TMP/SilkyStudio" "$APP/Contents/MacOS/SilkyStudio"
cp "$TMP/SilkyStudio.icns" "$APP/Contents/Resources/SilkyStudio.icns"
XMLPILOT="$(printf '%s' "$PILOT" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g')"
cat > "$APP/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Silky Studio</string>
  <key>CFBundleDisplayName</key><string>Silky Studio</string>
  <key>CFBundleIdentifier</key><string>$ID</string>
  <key>CFBundleExecutable</key><string>SilkyStudio</string>
  <key>CFBundleIconFile</key><string>SilkyStudio</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
  <key>SilkyProject</key><string>$XMLPILOT</string>
</dict></plist>
EOF
codesign --force --sign - "$APP" >/dev/null 2>&1
touch "$APP"
echo "Built: $APP"
