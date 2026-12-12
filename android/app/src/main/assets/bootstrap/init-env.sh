#!/data/data/com.termux.glory/files/usr/bin/bash
set -e

HOME_DIR="/data/data/com.termux.glory/files/home"
MARKER="$HOME_DIR/.pc5_bootstrap_complete"

mkdir -p "$HOME_DIR"
cp -f "$1/PC5-GLORY-BOT.sh" "$HOME_DIR/PC5-GLORY-BOT.sh"
chmod 700 "$HOME_DIR/PC5-GLORY-BOT.sh"

if [ ! -f "$MARKER" ]; then
  echo "[+] Updating Termux repositories and installing toolchain..."
  pkg update -y && pkg upgrade -y -o Dpkg::Options::="--force-confnew" && pkg install -y python tar git clang make pkg-config python-cryptography && pip install -U aiohttp colorama google-play-scraper httpx "protobuf>=5.26.0" protobuf-decoder pycryptodome requests urllib3 && pip install --no-deps blackboxprotobuf
  touch "$MARKER"
  echo "[+] Toolchain installation complete."
fi

exec bash "$HOME_DIR/PC5-GLORY-BOT.sh"
