#!/bin/sh
# Install the buzz-tray host scripts and icons. Run on the host (not inside the distrobox).
set -eu
CONTAINER="${BUZZ_TRAY_CONTAINER:-buzz}"
here="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$HOME/.local/bin" "$HOME/.local/share/buzz-tray/icons"
install -m 755 "$here/host/buzz-tray" "$here/host/buzz-tray-count" "$here/host/buzz-tray-plugin" "$HOME/.local/bin/"
install -m 644 "$here"/icons/*.png "$HOME/.local/share/buzz-tray/icons/"
# Buzz's PATH inside the container lacks ~/.local/bin, so link the launcher where it can find it.
distrobox-enter -n "$CONTAINER" -- sudo ln -sf "$HOME/.local/bin/buzz-tray-plugin" /usr/local/bin/buzz-tray-plugin
echo "Installed. In Buzz: Settings -> Plugins -> Manage plugins -> Add -> Browse, and pick $here"
