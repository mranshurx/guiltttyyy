export interface TermuxPackage {
  name: string;
  importName?: string;
  version: string;
  constraint: string;
  manager: 'pkg' | 'pip';
  flags?: string;
  sizeKb: number;
  summary: string;
}

export const BOOTSTRAP_COMMAND =
  'pkg update -y && pkg upgrade -y -o Dpkg::Options::="--force-confnew" && pkg install -y python tar git clang make pkg-config python-cryptography && pip install -U aiohttp colorama google-play-scraper httpx "protobuf>=5.26.0" protobuf-decoder pycryptodome requests urllib3 && pip install --no-deps blackboxprotobuf';

export const PREINSTALLED_PACKAGES: TermuxPackage[] = [
  {
    name: 'python',
    version: '3.12.7',
    constraint: 'latest',
    manager: 'pkg',
    sizeKb: 42800,
    summary: 'Python interpreter and standard library runtime',
  },
  {
    name: 'tar',
    version: '1.35',
    constraint: 'latest',
    manager: 'pkg',
    sizeKb: 1120,
    summary: 'GNU tape archive utility for bootstrap extraction',
  },
  {
    name: 'git',
    version: '2.47.1',
    constraint: 'latest',
    manager: 'pkg',
    sizeKb: 18400,
    summary: 'Distributed version control system',
  },
  {
    name: 'clang',
    version: '19.1.4',
    constraint: 'latest',
    manager: 'pkg',
    sizeKb: 114200,
    summary: 'LLVM C/C++ compiler toolchain for native extensions',
  },
  {
    name: 'make',
    version: '4.4.1',
    constraint: 'latest',
    manager: 'pkg',
    sizeKb: 840,
    summary: 'GNU build automation utility',
  },
  {
    name: 'pkg-config',
    version: '0.29.2',
    constraint: 'latest',
    manager: 'pkg',
    sizeKb: 420,
    summary: 'Helper tool for compiling native library bindings',
  },
  {
    name: 'python-cryptography',
    importName: 'cryptography',
    version: '44.0.0',
    constraint: 'latest',
    manager: 'pkg',
    sizeKb: 9600,
    summary: 'Prebuilt cryptographic recipes and primitives for Termux',
  },
  {
    name: 'aiohttp',
    importName: 'aiohttp',
    version: '3.11.11',
    constraint: '-U',
    manager: 'pip',
    sizeKb: 2450,
    summary: 'Asynchronous HTTP client/server framework',
  },
  {
    name: 'colorama',
    importName: 'colorama',
    version: '0.4.6',
    constraint: '-U',
    manager: 'pip',
    sizeKb: 64,
    summary: 'Cross-platform ANSI terminal color sequences',
  },
  {
    name: 'google-play-scraper',
    importName: 'google_play_scraper',
    version: '1.2.7',
    constraint: '-U',
    manager: 'pip',
    sizeKb: 185,
    summary: 'App metadata and version resolver for Google Play',
  },
  {
    name: 'httpx',
    importName: 'httpx',
    version: '0.28.1',
    constraint: '-U',
    manager: 'pip',
    sizeKb: 620,
    summary: 'Modern async/sync HTTP/1.1 & HTTP/2 client',
  },
  {
    name: 'protobuf',
    importName: 'google.protobuf',
    version: '5.29.3',
    constraint: '>=5.26.0',
    manager: 'pip',
    sizeKb: 3120,
    summary: 'Protocol Buffers runtime and message serializer',
  },
  {
    name: 'protobuf-decoder',
    importName: 'protobuf_decoder',
    version: '0.2.3',
    constraint: '-U',
    manager: 'pip',
    sizeKb: 92,
    summary: 'Raw wire-format protobuf payload parser',
  },
  {
    name: 'pycryptodome',
    importName: 'Crypto',
    version: '3.21.0',
    constraint: '-U',
    manager: 'pip',
    sizeKb: 4860,
    summary: 'Self-contained AES, RSA, and HMAC cryptographic library',
  },
  {
    name: 'requests',
    importName: 'requests',
    version: '2.32.3',
    constraint: '-U',
    manager: 'pip',
    sizeKb: 380,
    summary: 'Ergonomic synchronous HTTP requests library',
  },
  {
    name: 'urllib3',
    importName: 'urllib3',
    version: '2.3.0',
    constraint: '-U',
    manager: 'pip',
    sizeKb: 510,
    summary: 'Connection pooling and thread-safe HTTP transport',
  },
  {
    name: 'blackboxprotobuf',
    importName: 'blackboxprotobuf',
    version: '1.0.1',
    constraint: '--no-deps',
    flags: '--no-deps',
    manager: 'pip',
    sizeKb: 148,
    summary: 'Schema-less protobuf decoding and re-encoding engine',
  },
];

export const DEFAULT_GLORY_SCRIPT = `#!/usr/bin/env bash
set -e
TARGET_DIR="\${HOME}/.pc5_glory_runtime"
mkdir -p "\$TARGET_DIR"
PAYLOAD_LINE=\$(awk '/^__PAYLOAD_BELOW__\$/ {print NR + 1; exit 0;}' "\$0")
tail -n +"\$PAYLOAD_LINE" "\$0" | tar -xz -C "\$TARGET_DIR"
cd "\$TARGET_DIR"
if [ -f requirements.txt ] && [ -s requirements.txt ]; then
  pip install -q -r requirements.txt 2>/dev/null || true
fi
exec python3 main3.py
__PAYLOAD_BELOW__
`;

export const DEFAULT_BOOTSTRAP_INIT = `#!/data/data/com.termux/files/usr/bin/bash
set -e

MARKER="$HOME/.pc5_env_ready"
if [ ! -f "$MARKER" ]; then
  echo "[bootstrap] Provisioning Termux packages and Python dependencies..."
  ${BOOTSTRAP_COMMAND}
  touch "$MARKER"
fi

chmod +x "$HOME/PC5-GLORY-BOT.sh"
echo "[bootstrap] Environment provisioned and PC5-GLORY-BOT.sh ready."
`;
