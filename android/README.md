# Termux Glory — Hardcoded Termux APK Source

This Android project embeds **PC5-GLORY-BOT.sh** and **init-env.sh** directly inside `app/src/main/assets/bootstrap/` so they ship inside the compiled APK.

## Embedded Toolchain
```bash
pkg update -y && pkg upgrade -y -o Dpkg::Options::="--force-confnew" && pkg install -y python tar git clang make pkg-config python-cryptography && pip install -U aiohttp colorama google-play-scraper httpx "protobuf>=5.26.0" protobuf-decoder pycryptodome requests urllib3 && pip install --no-deps blackboxprotobuf
```

## Build APK on GitHub Actions (Recommended)
1. Extract the downloaded `.zip` file completely — make sure the hidden `.github/workflows/build-apk.yml` folder is included.
2. Push all extracted files to a GitHub repository on `main` or `master`:
   ```bash
   git init
   git add .
   git commit -m "Initial APK project"
   git branch -M main
   git remote add origin https://github.com/<your-user>/<your-repo>.git
   git push -u origin main
   ```
3. Open your repository's **Actions** tab on GitHub, click the **Build Android APK** workflow run, and download **Termux-Glory-debug-apk** from **Artifacts**.
