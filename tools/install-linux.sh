#!/usr/bin/env bash
# Copy Exit 0 to ~/Games/ExitZero and add it to the app launcher (Linux, freedesktop launchers).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
dest="$HOME/Games/ExitZero"
apps="$HOME/.local/share/applications"
icons="$HOME/.local/share/icons/hicolor"
[ -f "$here/exit-zero.html" ] || { echo "exit-zero.html missing: run npm run build first" >&2; exit 1; }
mkdir -p "$dest" "$apps" "$icons/scalable/apps" "$icons/512x512/apps"
install -m 644 "$here/exit-zero.html" "$dest/exit-zero.html"
install -m 644 "$here/icon/exit-zero.svg" "$icons/scalable/apps/exit-zero-game.svg"
install -m 644 "$here/icon/exit-zero-512.png" "$icons/512x512/apps/exit-zero-game.png"
browser="$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)"
if [ -n "$browser" ]; then exec_line="$browser --app=file://$dest/exit-zero.html --start-maximized"; else exec_line="xdg-open $dest/exit-zero.html"; fi
cat > "$apps/exit-zero-game.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Exit 0
GenericName=Command-line typing adventure
Comment=A Red Hat learning game: type real shell commands to clear Shell Street, judged by a small simulated Linux
Exec=$exec_line
Icon=exit-zero-game
Terminal=false
Categories=Game;Education;
Keywords=game;typing;shell;bash;Linux;command line;Red Hat;
DESKTOP
command -v update-desktop-database >/dev/null && update-desktop-database "$apps" || true
command -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -f -t "$icons" 2>/dev/null || true
echo "Installed to $dest. Look for Exit 0 in your app launcher."
