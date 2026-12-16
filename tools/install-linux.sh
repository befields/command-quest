#!/usr/bin/env bash
# Copy Command Quest to ~/Games/CommandQuest and add it to the app launcher (Linux, freedesktop launchers).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
dest="$HOME/Games/CommandQuest"
apps="$HOME/.local/share/applications"
icons="$HOME/.local/share/icons/hicolor"
[ -f "$here/command-quest.html" ] || { echo "command-quest.html missing: run npm run build first" >&2; exit 1; }
mkdir -p "$dest" "$apps" "$icons/scalable/apps" "$icons/512x512/apps"
install -m 644 "$here/command-quest.html" "$dest/command-quest.html"
install -m 644 "$here/icon/command-quest.svg" "$icons/scalable/apps/command-quest.svg"
install -m 644 "$here/icon/command-quest-512.png" "$icons/512x512/apps/command-quest.png"
browser="$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)"
if [ -n "$browser" ]; then exec_line="$browser --app=file://$dest/command-quest.html --start-maximized"; else exec_line="xdg-open $dest/command-quest.html"; fi
cat > "$apps/command-quest.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Command Quest
GenericName=Command-line typing adventure
Comment=A Red Hat learning game: type real shell commands to clear Shell Street, judged by a small simulated Linux
Exec=$exec_line
Icon=command-quest
Terminal=false
Categories=Game;Education;
Keywords=game;typing;shell;bash;Linux;command line;Red Hat;
DESKTOP
command -v update-desktop-database >/dev/null && update-desktop-database "$apps" || true
command -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -f -t "$icons" 2>/dev/null || true
echo "Installed to $dest. Look for Command Quest in your app launcher."
