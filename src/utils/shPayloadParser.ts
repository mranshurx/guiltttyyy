export type PayloadStatus = 'text_only' | 'valid_gzip' | 'corrupted_utf8' | 'invalid_binary';

export interface TarEntryInfo {
  name: string;
  size: number;
  type: 'file' | 'dir' | 'other';
  previewText?: string;
}

export interface ParsedGloryScript {
  hasPayloadMarker: boolean;
  headerText: string;
  payloadBytes: Uint8Array;
  totalBytes: number;
  payloadStatus: PayloadStatus;
  tarEntries: TarEntryInfo[];
  errorDetail?: string;
}

export const ATTACHED_SH_ASSET_URL =
  '/assets/aistudio/Paste_December_12__2026_-_7_19PM_8fd2b903';

const IDB_NAME = 'termux_glory_studio_db';
const IDB_STORE = 'binary_assets';
const IDB_KEY = 'pc5_glory_bot_sh';

const MARKER_BYTES = new TextEncoder().encode('\n__PAYLOAD_BELOW__\n');
const MARKER_TEXT = '__PAYLOAD_BELOW__';

function findSubarray(haystack: Uint8Array, needle: Uint8Array): number {
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

function containsUtf8ReplacementSequence(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length - 2, 4096);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0xef && bytes[i + 1] === 0xbf && bytes[i + 2] === 0xbd) {
      return true;
    }
  }
  return false;
}

function readTarString(buf: Uint8Array, start: number, len: number): string {
  let end = start;
  while (end < start + len && buf[end] !== 0) {
    end += 1;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(buf.subarray(start, end));
}

function readTarOctal(buf: Uint8Array, start: number, len: number): number {
  const raw = readTarString(buf, start, len).trim();
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 8);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function isZeroBlock(buf: Uint8Array, offset: number): boolean {
  for (let i = 0; i < 512; i++) {
    if (buf[offset + i] !== 0) return false;
  }
  return true;
}

function parseTarBuffer(tarBytes: Uint8Array): TarEntryInfo[] {
  const entries: TarEntryInfo[] = [];
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let offset = 0;

  while (offset + 512 <= tarBytes.length) {
    if (isZeroBlock(tarBytes, offset)) {
      break;
    }
    const name = readTarString(tarBytes, offset, 100);
    const prefix = readTarString(tarBytes, offset + 345, 155);
    const fullName = prefix ? `${prefix}/${name}` : name;
    const size = readTarOctal(tarBytes, offset + 124, 12);
    const typeFlag = tarBytes[offset + 156];

    const dataStart = offset + 512;
    const dataEnd = Math.min(dataStart + size, tarBytes.length);

    const type: TarEntryInfo['type'] =
      typeFlag === 53 /* '5' */ || fullName.endsWith('/')
        ? 'dir'
        : typeFlag === 0 || typeFlag === 48 /* '0' */
          ? 'file'
          : 'other';

    let previewText: string | undefined;
    if (
      type === 'file' &&
      size > 0 &&
      size <= 65536 &&
      /\.(py|txt|sh|json|md|ini|cfg|ya?ml)$/i.test(fullName)
    ) {
      previewText = decoder.decode(tarBytes.subarray(dataStart, Math.min(dataEnd, dataStart + 4096)));
    }

    if (fullName) {
      entries.push({
        name: fullName,
        size,
        type,
        previewText,
      });
    }

    const paddedSize = Math.ceil(size / 512) * 512;
    offset = dataStart + paddedSize;
  }

  return entries;
}

async function gunzipBytes(gzBytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser DecompressionStream API is unavailable.');
  }
  const stream = new Blob([new Uint8Array(gzBytes)])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

export async function parseGloryScriptBytes(rawBytes: Uint8Array): Promise<ParsedGloryScript> {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const markerIdx = findSubarray(rawBytes, MARKER_BYTES);

  if (markerIdx === -1) {
    return {
      hasPayloadMarker: false,
      headerText: decoder.decode(rawBytes),
      payloadBytes: new Uint8Array(0),
      totalBytes: rawBytes.length,
      payloadStatus: 'text_only',
      tarEntries: [],
    };
  }

  const headerEnd = markerIdx + MARKER_BYTES.length;
  const headerText = decoder.decode(rawBytes.subarray(0, headerEnd));
  const payloadBytes = rawBytes.subarray(headerEnd);

  if (payloadBytes.length < 4) {
    return {
      hasPayloadMarker: true,
      headerText,
      payloadBytes,
      totalBytes: rawBytes.length,
      payloadStatus: 'invalid_binary',
      tarEntries: [],
      errorDetail: 'No gzip payload bytes found after __PAYLOAD_BELOW__.',
    };
  }

  // Detect gzip magic (1F 8B) vs UTF-8 text-paste corruption (1F EF BF BD)
  if (payloadBytes[0] === 0x1f && payloadBytes[1] === 0x8b) {
    try {
      const tarBytes = await gunzipBytes(payloadBytes);
      const tarEntries = parseTarBuffer(tarBytes);
      return {
        hasPayloadMarker: true,
        headerText,
        payloadBytes,
        totalBytes: rawBytes.length,
        payloadStatus: 'valid_gzip',
        tarEntries,
      };
    } catch (err) {
      return {
        hasPayloadMarker: true,
        headerText,
        payloadBytes,
        totalBytes: rawBytes.length,
        payloadStatus: 'invalid_binary',
        tarEntries: [],
        errorDetail:
          err instanceof Error ? err.message : 'Failed to decompress embedded tar.gz payload.',
      };
    }
  }

  if (containsUtf8ReplacementSequence(payloadBytes)) {
    return {
      hasPayloadMarker: true,
      headerText,
      payloadBytes,
      totalBytes: rawBytes.length,
      payloadStatus: 'corrupted_utf8',
      tarEntries: [],
      errorDetail:
        'Embedded gzip bytes were corrupted during text-mode paste/upload (0x8B replaced by UTF-8 U+FFFD). Upload the raw binary PC5-GLORY-BOT.sh file directly to restore the intact archive.',
    };
  }

  return {
    hasPayloadMarker: true,
    headerText,
    payloadBytes,
    totalBytes: rawBytes.length,
    payloadStatus: 'invalid_binary',
    tarEntries: [],
    errorDetail: 'Embedded payload does not start with valid gzip magic bytes (1F 8B).',
  };
}

export function rebuildScriptBytes(headerText: string, payloadBytes: Uint8Array): Uint8Array {
  const encoder = new TextEncoder();
  const normalizedHeader = headerText.replace(/\r\n/g, '\n');
  const hasMarker = normalizedHeader.includes(MARKER_TEXT);
  const finalHeader = hasMarker
    ? normalizedHeader.endsWith('\n')
      ? normalizedHeader
      : `${normalizedHeader}\n`
    : `${normalizedHeader.replace(/\n*$/, '')}\n${MARKER_TEXT}\n`;

  const headerBytes = encoder.encode(finalHeader);
  if (payloadBytes.length === 0) {
    return headerBytes;
  }
  const combined = new Uint8Array(headerBytes.length + payloadBytes.length);
  combined.set(headerBytes, 0);
  combined.set(payloadBytes, headerBytes.length);
  return combined;
}

function openAssetDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveStoredScriptBytes(bytes: Uint8Array): Promise<void> {
  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(bytes, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IndexedDB quota/private mode failures
  }
}

export async function loadStoredScriptBytes(): Promise<Uint8Array | null> {
  try {
    const db = await openAssetDb();
    const result = await new Promise<Uint8Array | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        if (req.result instanceof Uint8Array) {
          resolve(req.result);
        } else if (req.result instanceof ArrayBuffer) {
          resolve(new Uint8Array(req.result));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function clearStoredScriptBytes(): Promise<void> {
  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export const CUSTOM_SCRIPT_PATH = '/src/file/script.sh';

export async function fetchAttachedGloryScriptBytes(): Promise<Uint8Array> {
  try {
    const customRes = await fetch(CUSTOM_SCRIPT_PATH);
    if (customRes.ok) {
      const contentType = customRes.headers.get('content-type') || '';
      const ab = await customRes.arrayBuffer();
      const bytes = new Uint8Array(ab);
      if (bytes.length > 0 && !contentType.includes('text/html')) {
        const parsed = await parseGloryScriptBytes(bytes);
        if (parsed.payloadStatus === 'valid_gzip' || !parsed.hasPayloadMarker || bytes.length > 1024) {
          return bytes;
        }
      }
    }
  } catch {
    // Fall back to attached asset
  }

  const res = await fetch(ATTACHED_SH_ASSET_URL);
  if (!res.ok) {
    throw new Error(`Failed to load attached PC5-GLORY-BOT.sh (${res.status})`);
  }
  const ab = await res.arrayBuffer();
  return new Uint8Array(ab);
}
