import React, { useEffect, useRef, useState } from 'react';
import { Plus, RotateCcw, Trash2, Play, X } from 'lucide-react';
import {
  BOOTSTRAP_COMMAND,
  DEFAULT_BOOTSTRAP_INIT,
  PREINSTALLED_PACKAGES,
} from '../data/packages';
import { ParsedGloryScript } from '../utils/shPayloadParser';
import { AnsiText } from './AnsiText';

export interface TerminalLine {
  id: string;
  text: string;
  kind?: 'output' | 'prompt' | 'error';
}

interface TermuxSession {
  id: string;
  title: string;
  cwd: string;
  lines: TerminalLine[];
  history: string[];
}

interface TermuxTerminalProps {
  parsedScript: ParsedGloryScript;
  runTrigger: number;
  verifyTrigger: number;
  onOpenEditor: () => void;
}

const INITIAL_WELCOME_LINES: TerminalLine[] = [
  { id: 'w1', text: 'Welcome to Termux!' },
  { id: 'w2', text: '' },
  { id: 'w3', text: 'Working directory: /data/data/com.termux/files/home' },
  {
    id: 'w4',
    text: '\x1b[1;32m[preboot]\x1b[0m 7 pkg binaries and 10 pip packages preinstalled in APK image.',
  },
  {
    id: 'w5',
    text: '\x1b[1;36m[embedded]\x1b[0m ~/PC5-GLORY-BOT.sh (self-extracting archive, chmod 700)',
  },
  { id: 'w6', text: '' },
  {
    id: 'w7',
    text: 'Type \x1b[1;33m./PC5-GLORY-BOT.sh\x1b[0m to execute the bundled script, or \x1b[1;33mhelp\x1b[0m for commands.',
  },
  { id: 'w8', text: '' },
];

let lineCounter = 100;
function nextLineId() {
  lineCounter += 1;
  return `line-${lineCounter}`;
}

export const TermuxTerminal: React.FC<TermuxTerminalProps> = ({
  parsedScript,
  runTrigger,
  verifyTrigger,
  onOpenEditor,
}) => {
  const [sessions, setSessions] = useState<TermuxSession[]>([
    {
      id: 'session-1',
      title: 'Session 1',
      cwd: '~',
      lines: INITIAL_WELCOME_LINES,
      history: ['./PC5-GLORY-BOT.sh', 'pip list', 'pkg list-installed'],
    },
  ]);
  const [activeSessionId, setActiveSessionId] = useState('session-1');
  const [inputValue, setInputValue] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [ctrlActive, setCtrlActive] = useState(false);
  const [altActive, setAltActive] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [fontSize, setFontSize] = useState<number>(13);
  const [extractedFiles, setExtractedFiles] = useState<Record<string, string>>({});
  const [customFiles, setCustomFiles] = useState<Record<string, string>>({
    '.bashrc': 'export PATH="$PREFIX/bin:$PATH"\nalias glory="./PC5-GLORY-BOT.sh"\n',
  });

  const abortRef = useRef<boolean>(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevRunTrigger = useRef(runTrigger);
  const prevVerifyTrigger = useRef(verifyTrigger);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? sessions[0];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeSession.lines, activeSessionId]);

  const appendLines = (sessionId: string, newLines: Omit<TerminalLine, 'id'>[]) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              lines: [
                ...s.lines,
                ...newLines.map((l) => ({ ...l, id: nextLineId() })),
              ],
            }
          : s
      )
    );
  };

  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, ms);
    });

  const evaluatePythonInline = (code: string): string[] => {
    const out: string[] = [];
    const importMatch = code.match(/import\s+([^;]+)/);
    const installedModules = new Set<string>([
      'sys',
      'os',
      'json',
      'time',
      'asyncio',
      'hashlib',
      'base64',
      ...PREINSTALLED_PACKAGES.map((p) => p.importName).filter(
        (m): m is string => Boolean(m)
      ),
    ]);

    if (importMatch) {
      const mods = importMatch[1]
        .split(',')
        .map((m) => m.trim().split(/\s+as\s+/)[0])
        .filter(Boolean);
      for (const mod of mods) {
        if (!installedModules.has(mod)) {
          out.push(`Traceback (most recent call last):`);
          out.push(`  File "<string>", line 1, in <module>`);
          out.push(`ModuleNotFoundError: No module named '${mod}'`);
          return out;
        }
      }
    }

    const printMatches = [...code.matchAll(/print\((['"])(.*?)\1\)/g)];
    if (printMatches.length > 0) {
      for (const m of printMatches) {
        out.push(m[2]);
      }
    } else if (!importMatch) {
      out.push(`Python 3.12.7 executed (${code.slice(0, 48)})`);
    }
    return out;
  };

  const runSelfExtractingScript = async (sessionId: string) => {
    const headerLines = parsedScript.headerText.split('\n');
    const markerIndex = headerLines.findIndex((l) => l.trim() === '__PAYLOAD_BELOW__');
    const payloadLine = markerIndex >= 0 ? markerIndex + 2 : headerLines.length + 1;

    appendLines(sessionId, [
      {
        text: `\x1b[1;36m[launcher]\x1b[0m Executing ~/PC5-GLORY-BOT.sh (${parsedScript.totalBytes.toLocaleString()} bytes)`,
      },
      {
        text: `+ TARGET_DIR="/data/data/com.termux/files/home/.pc5_glory_runtime"`,
      },
      { text: `+ mkdir -p "$TARGET_DIR"` },
      { text: `+ PAYLOAD_LINE=${payloadLine}` },
      {
        text: `+ tail -n +${payloadLine} "$0" | tar -xz -C "$TARGET_DIR"`,
      },
    ]);
    await wait(140);

    if (abortRef.current) {
      appendLines(sessionId, [{ text: '^C', kind: 'error' }]);
      return;
    }

    if (parsedScript.payloadStatus === 'valid_gzip') {
      const runtimeMap: Record<string, string> = {};
      for (const entry of parsedScript.tarEntries) {
        if (entry.type === 'file') {
          runtimeMap[entry.name] =
            entry.previewText ?? `[binary file: ${entry.size.toLocaleString()} bytes]`;
        }
      }
      setExtractedFiles(runtimeMap);

      appendLines(sessionId, [
        {
          text: `\x1b[32m[tar]\x1b[0m Extracted ${parsedScript.tarEntries.length} entries into ~/.pc5_glory_runtime`,
        },
        ...parsedScript.tarEntries
          .slice(0, 8)
          .map((e) => ({ text: `  ~/.pc5_glory_runtime/${e.name} (${e.size} B)` })),
      ]);
      await wait(120);

      const hasReq = parsedScript.tarEntries.some((e) =>
        e.name.endsWith('requirements.txt')
      );
      if (hasReq) {
        appendLines(sessionId, [
          { text: `+ pip install -q -r requirements.txt` },
          {
            text: `\x1b[32m[pip]\x1b[0m All preinstalled dependencies satisfied (aiohttp, httpx, protobuf 5.29.3, pycryptodome, blackboxprotobuf).`,
          },
        ]);
        await wait(110);
      }

      const mainEntry = parsedScript.tarEntries.find((e) =>
        e.name.endsWith('main3.py')
      );
      appendLines(sessionId, [
        { text: `+ exec python3 main3.py` },
        mainEntry
          ? {
              text: `\x1b[1;32m[python3]\x1b[0m Loaded main3.py (${mainEntry.size.toLocaleString()} bytes) under Python 3.12.7.`,
            }
          : {
              text: `python3: can't open file 'main3.py': [Errno 2] No such file or directory`,
              kind: 'error',
            },
      ]);
      return;
    }

    if (parsedScript.payloadStatus === 'corrupted_utf8') {
      appendLines(sessionId, [
        { text: 'gzip: stdin: not in gzip format', kind: 'error' },
        { text: 'tar: Child died with signal 13', kind: 'error' },
        { text: 'tar: Error is not recoverable: exiting now', kind: 'error' },
        { text: '' },
        {
          text: '\x1b[1;33m[hint]\x1b[0m The uploaded text attachment replaced binary gzip bytes (0x8B) with UTF-8 U+FFFD (EF BF BD).',
        },
        {
          text: '       Open \x1b[1;36mScript Editor\x1b[0m and click \x1b[1;32mUpload Binary .sh\x1b[0m with the original PC5-GLORY-BOT.sh file from disk.',
        },
      ]);
      return;
    }

    appendLines(sessionId, [
      { text: 'gzip: stdin: unexpected end of file', kind: 'error' },
      { text: 'tar: Error is not recoverable: exiting now', kind: 'error' },
      {
        text: '\x1b[1;33m[hint]\x1b[0m Header only — attach or upload the binary tar.gz .sh payload in Script Editor.',
      },
    ]);
  };

  const runGloryScript = async (sessionId: string) => {
    abortRef.current = false;
    setIsRunning(true);

    if (parsedScript.hasPayloadMarker) {
      await runSelfExtractingScript(sessionId);
      setIsRunning(false);
      return;
    }

    const vars: Record<string, string> = {
      HOME: '/data/data/com.termux/files/home',
      PREFIX: '/data/data/com.termux/files/usr',
      TERM: 'xterm-256color',
    };

    const rawLines = parsedScript.headerText.split('\n');
    for (const rawLine of rawLines) {
      if (abortRef.current) {
        appendLines(sessionId, [{ text: '^C', kind: 'error' }]);
        break;
      }

      const line = rawLine.trim();
      if (!line || line.startsWith('#') || line.startsWith('set ')) {
        continue;
      }

      const assignMatch = line.match(/^([A-Z_][A-Z0-9_]*)=(["'])(.*)\2$/);
      if (assignMatch) {
        vars[assignMatch[1]] = assignMatch[3];
        continue;
      }

      const expandVars = (str: string) =>
        str
          .replace(/\$\{([A-Z_][A-Z0-9_]*)\}/g, (_, k) => vars[k] ?? '')
          .replace(/\$([A-Z_][A-Z0-9_]*)/g, (_, k) => vars[k] ?? '');

      if (line.startsWith('echo ')) {
        let payload = line.slice(5).trim();
        if (payload.startsWith('-e ')) {
          payload = payload.slice(3).trim();
        }
        if (
          (payload.startsWith('"') && payload.endsWith('"')) ||
          (payload.startsWith("'") && payload.endsWith("'"))
        ) {
          payload = payload.slice(1, -1);
        }
        appendLines(sessionId, [{ text: expandVars(payload) }]);
        await wait(70);
        continue;
      }

      if (line === 'python --version' || line === 'python3 --version') {
        appendLines(sessionId, [{ text: 'Python 3.12.7' }]);
        await wait(60);
        continue;
      }

      if (line === 'git --version') {
        appendLines(sessionId, [{ text: 'git version 2.47.1' }]);
        await wait(60);
        continue;
      }

      const pyC = line.match(/^python3?\s+-c\s+(["'])(.*)\1$/);
      if (pyC) {
        const pyOut = evaluatePythonInline(pyC[2]);
        appendLines(
          sessionId,
          pyOut.map((t) => ({ text: t }))
        );
        await wait(110);
        continue;
      }

      const sleepMatch = line.match(/^sleep\s+([0-9.]+)/);
      if (sleepMatch) {
        const ms = Math.min(2000, Number.parseFloat(sleepMatch[1]) * 1000);
        await wait(ms);
        continue;
      }

      appendLines(sessionId, [{ text: expandVars(line) }]);
      await wait(60);
    }

    setIsRunning(false);
  };

  const runBootstrapReplay = async (sessionId: string) => {
    abortRef.current = false;
    setIsRunning(true);

    const steps: string[] = [
      '\x1b[1;36m[*] Running preconfigured Termux bootstrap...\x1b[0m',
      'Checking availability of current mirror: https://packages-cf.termux.dev/apt/termux-main',
      'Hit:1 https://packages-cf.termux.dev/apt/termux-main stable InRelease',
      'Reading package lists... Done',
      'Building dependency tree... Done',
      '0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.',
      'Installing APT toolchain: python tar git clang make pkg-config python-cryptography',
      '\x1b[32m[apt]\x1b[0m python (3.12.7), tar (1.35), git (2.47.1), clang (19.1.4), make (4.4.1), pkg-config (0.29.2), python-cryptography (44.0.0) — already newest version.',
      'Upgrading pip modules: aiohttp colorama google-play-scraper httpx "protobuf>=5.26.0" protobuf-decoder pycryptodome requests urllib3',
      '\x1b[32m[pip]\x1b[0m Requirement already satisfied: aiohttp==3.11.11, colorama==0.4.6, google-play-scraper==1.2.7, httpx==0.28.1',
      '\x1b[32m[pip]\x1b[0m Requirement already satisfied: protobuf==5.29.3 (>=5.26.0), protobuf-decoder==0.2.3, pycryptodome==3.21.0, requests==2.32.3, urllib3==2.3.0',
      'Running pip install --no-deps blackboxprotobuf',
      '\x1b[32m[pip]\x1b[0m Requirement already satisfied: blackboxprotobuf==1.0.1 (--no-deps)',
      '\x1b[1;32m[done]\x1b[0m Full Termux + Python environment verified.',
    ];

    for (const step of steps) {
      if (abortRef.current) {
        appendLines(sessionId, [{ text: '^C', kind: 'error' }]);
        break;
      }
      appendLines(sessionId, [{ text: step }]);
      await wait(85);
    }

    setIsRunning(false);
  };

  const runVerifyImports = async (sessionId: string) => {
    const cmd =
      'python -c "import aiohttp, colorama, google_play_scraper, httpx, google.protobuf, protobuf_decoder, Crypto, requests, urllib3, blackboxprotobuf, cryptography; print(\'OK: All 11 Python modules verified.\')"';
    appendLines(sessionId, [
      { text: `u0_a241@termux:${activeSession.cwd}$ ${cmd}`, kind: 'prompt' },
    ]);
    const out = evaluatePythonInline(
      "import aiohttp, colorama, google_play_scraper, httpx, google.protobuf, protobuf_decoder, Crypto, requests, urllib3, blackboxprotobuf, cryptography; print('OK: All 11 Python modules verified.')"
    );
    appendLines(
      sessionId,
      out.map((text) => ({ text: `\x1b[1;32m${text}\x1b[0m` }))
    );
  };

  useEffect(() => {
    if (runTrigger > prevRunTrigger.current) {
      prevRunTrigger.current = runTrigger;
      appendLines(activeSession.id, [
        {
          text: `u0_a241@termux:${activeSession.cwd}$ ./PC5-GLORY-BOT.sh`,
          kind: 'prompt',
        },
      ]);
      void runGloryScript(activeSession.id);
    }
  }, [runTrigger]);

  useEffect(() => {
    if (verifyTrigger > prevVerifyTrigger.current) {
      prevVerifyTrigger.current = verifyTrigger;
      void runVerifyImports(activeSession.id);
    }
  }, [verifyTrigger]);

  const executeCommand = async (rawCommand: string) => {
    const cmd = rawCommand.trim();
    const sessionId = activeSession.id;

    appendLines(sessionId, [
      { text: `u0_a241@termux:${activeSession.cwd}$ ${rawCommand}`, kind: 'prompt' },
    ]);

    if (!cmd) return;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              history: [cmd, ...s.history.filter((h) => h !== cmd)].slice(0, 50),
            }
          : s
      )
    );
    setHistoryIndex(-1);

    if (cmd === 'clear') {
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, lines: [] } : s))
      );
      return;
    }

    if (cmd === 'help') {
      appendLines(sessionId, [
        { text: '\x1b[1;36mAvailable Termux Shell Commands:\x1b[0m' },
        { text: '  ./PC5-GLORY-BOT.sh     Run the hardcoded self-extracting bot script' },
        { text: '  bash bootstrap-init.sh Replay full pkg + pip bootstrap check' },
        { text: '  pkg list-installed     Show all preinstalled Termux APT packages' },
        { text: '  pip list               Show all preinstalled Python PyPI packages' },
        { text: '  python --version       Display Python runtime version' },
        { text: '  python -c "..."        Verify Python module imports' },
        { text: '  ls / ls -la            List files in current directory' },
        { text: '  ls ~/.pc5_glory_runtime List extracted runtime archive files' },
        { text: '  cat <filename>         Inspect launcher header or file' },
        { text: '  nano PC5-GLORY-BOT.sh  Open the built-in Script Editor' },
        { text: '  clear                  Clear terminal scrollback' },
      ]);
      return;
    }

    if (
      cmd === './PC5-GLORY-BOT.sh' ||
      cmd === 'bash PC5-GLORY-BOT.sh' ||
      cmd === 'sh PC5-GLORY-BOT.sh' ||
      cmd === 'glory'
    ) {
      await runGloryScript(sessionId);
      return;
    }

    if (
      cmd === 'bash bootstrap-init.sh' ||
      cmd === './bootstrap-init.sh' ||
      cmd === BOOTSTRAP_COMMAND
    ) {
      await runBootstrapReplay(sessionId);
      return;
    }

    if (cmd === 'nano PC5-GLORY-BOT.sh' || cmd === 'edit PC5-GLORY-BOT.sh') {
      onOpenEditor();
      return;
    }

    if (cmd === 'pwd') {
      appendLines(sessionId, [{ text: '/data/data/com.termux/files/home' }]);
      return;
    }

    if (cmd === 'whoami') {
      appendLines(sessionId, [{ text: 'u0_a241' }]);
      return;
    }

    if (cmd === 'uname -a') {
      appendLines(sessionId, [
        {
          text: 'Linux localhost 5.15.104-android14-11-aarch64 #1 SMP PREEMPT aarch64 Android',
        },
      ]);
      return;
    }

    if (cmd === 'date') {
      appendLines(sessionId, [{ text: new Date().toUTCString() }]);
      return;
    }

    if (cmd === 'ls ~/.pc5_glory_runtime' || cmd === 'ls .pc5_glory_runtime') {
      const runtimeKeys = Object.keys(extractedFiles);
      if (runtimeKeys.length === 0) {
        appendLines(sessionId, [
          {
            text: `ls: cannot access '.pc5_glory_runtime': No such file or directory (run ./PC5-GLORY-BOT.sh first)`,
            kind: 'error',
          },
        ]);
      } else {
        appendLines(sessionId, [{ text: runtimeKeys.join('   ') }]);
      }
      return;
    }

    if (cmd === 'ls') {
      const names = [
        '\x1b[1;32mPC5-GLORY-BOT.sh\x1b[0m',
        '\x1b[1;32mbootstrap-init.sh\x1b[0m',
        ...Object.keys(customFiles).filter((f) => !f.startsWith('.')),
      ];
      appendLines(sessionId, [{ text: names.join('   ') }]);
      return;
    }

    if (cmd === 'ls -la' || cmd === 'ls -al' || cmd === 'ls -l') {
      const scriptSize = String(parsedScript.totalBytes).padStart(7, ' ');
      const rows = [
        'total 648',
        'drwx------ 3 u0_a241 u0_a241    4096 Dec 12 05:41 .',
        'drwx------ 4 u0_a241 u0_a241    4096 Dec 12 05:41 ..',
        `-rwx------ 1 u0_a241 u0_a241 ${scriptSize} Dec 12 05:41 \x1b[1;32mPC5-GLORY-BOT.sh\x1b[0m`,
        '-rwx------ 1 u0_a241 u0_a241     512 Dec 12 05:41 \x1b[1;32mbootstrap-init.sh\x1b[0m',
        ...Object.keys(customFiles).map(
          (f) => `-rw------- 1 u0_a241 u0_a241     128 Dec 12 05:41 ${f}`
        ),
      ];
      appendLines(
        sessionId,
        rows.map((text) => ({ text }))
      );
      return;
    }

    if (cmd.startsWith('wc -c ')) {
      const target = cmd.slice(6).trim().replace(/^~\//, '');
      if (target === 'PC5-GLORY-BOT.sh') {
        appendLines(sessionId, [
          { text: `${parsedScript.totalBytes} PC5-GLORY-BOT.sh` },
        ]);
        return;
      }
    }

    if (cmd.startsWith('cat ')) {
      const target = cmd.slice(4).trim().replace(/^~\//, '');
      if (target === 'PC5-GLORY-BOT.sh') {
        const headerRows = parsedScript.headerText
          .trimEnd()
          .split('\n')
          .map((text) => ({ text }));
        if (parsedScript.hasPayloadMarker) {
          headerRows.push({
            text: `\x1b[1;36m[binary tar.gz payload omitted: ${parsedScript.payloadBytes.length.toLocaleString()} bytes]\x1b[0m`,
          });
        }
        appendLines(sessionId, headerRows);
      } else if (target === 'bootstrap-init.sh') {
        appendLines(
          sessionId,
          DEFAULT_BOOTSTRAP_INIT.split('\n').map((text) => ({ text }))
        );
      } else if (target.startsWith('.pc5_glory_runtime/')) {
        const rel = target.slice('.pc5_glory_runtime/'.length);
        if (extractedFiles[rel] !== undefined) {
          appendLines(
            sessionId,
            extractedFiles[rel].split('\n').map((text) => ({ text }))
          );
        } else {
          appendLines(sessionId, [
            { text: `cat: ${target}: No such file or directory`, kind: 'error' },
          ]);
        }
      } else if (customFiles[target] !== undefined) {
        appendLines(
          sessionId,
          customFiles[target].split('\n').map((text) => ({ text }))
        );
      } else {
        appendLines(sessionId, [
          { text: `cat: ${target}: No such file or directory`, kind: 'error' },
        ]);
      }
      return;
    }

    if (cmd.startsWith('touch ')) {
      const target = cmd.slice(6).trim();
      if (target) {
        setCustomFiles((prev) => ({ ...prev, [target]: prev[target] ?? '' }));
      }
      return;
    }

    if (cmd === 'pkg list-installed') {
      const pkgItems = PREINSTALLED_PACKAGES.filter((p) => p.manager === 'pkg');
      appendLines(sessionId, [
        { text: 'Listing... Done' },
        ...pkgItems.map((p) => ({
          text: `${p.name}/stable,now ${p.version} aarch64 [installed]`,
        })),
      ]);
      return;
    }

    if (cmd === 'pip list') {
      const pipItems = PREINSTALLED_PACKAGES.filter((p) => p.manager === 'pip');
      appendLines(sessionId, [
        { text: 'Package              Version' },
        { text: '-------------------- -------' },
        ...pipItems.map((p) => ({
          text: `${p.name.padEnd(21, ' ')}${p.version}`,
        })),
        { text: 'cryptography         44.0.0' },
      ]);
      return;
    }

    if (cmd === 'python --version' || cmd === 'python3 --version') {
      appendLines(sessionId, [{ text: 'Python 3.12.7' }]);
      return;
    }

    if (cmd === 'git --version') {
      appendLines(sessionId, [{ text: 'git version 2.47.1' }]);
      return;
    }

    const pyC = cmd.match(/^python3?\s+-c\s+(["'])(.*)\1$/);
    if (pyC) {
      const out = evaluatePythonInline(pyC[2]);
      appendLines(
        sessionId,
        out.map((text) => ({ text }))
      );
      return;
    }

    if (cmd.startsWith('echo ')) {
      const text = cmd
        .slice(5)
        .trim()
        .replace(/^["']|["']$/g, '');
      appendLines(sessionId, [{ text }]);
      return;
    }

    if (cmd === 'history') {
      appendLines(
        sessionId,
        [...activeSession.history]
          .reverse()
          .map((item, idx) => ({
            text: `  ${String(idx + 1).padStart(3, ' ')}  ${item}`,
          }))
      );
      return;
    }

    appendLines(sessionId, [
      { text: `bash: ${cmd.split(' ')[0]}: command not found`, kind: 'error' },
    ]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isRunning) return;
    const cmd = inputValue;
    setInputValue('');
    void executeCommand(cmd);
  };

  const handleCtrlInterrupt = () => {
    if (isRunning) {
      abortRef.current = true;
    } else {
      appendLines(activeSession.id, [
        { text: `u0_a241@termux:${activeSession.cwd}$ ^C` },
      ]);
      setInputValue('');
    }
    setCtrlActive(false);
  };

  const handleTabComplete = () => {
    const candidates = [
      './PC5-GLORY-BOT.sh',
      'PC5-GLORY-BOT.sh',
      'bootstrap-init.sh',
      'pkg list-installed',
      'pip list',
      'python --version',
      'ls ~/.pc5_glory_runtime',
      'clear',
      'help',
    ];
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    const match = candidates.find((c) => c.startsWith(trimmed));
    if (match) setInputValue(match);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.ctrlKey || ctrlActive) && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      handleCtrlInterrupt();
      return;
    }
    if ((e.ctrlKey || ctrlActive) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSession.id ? { ...s, lines: [] } : s))
      );
      setCtrlActive(false);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      handleTabComplete();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const nextIdx = Math.min(historyIndex + 1, activeSession.history.length - 1);
      if (nextIdx >= 0 && activeSession.history[nextIdx]) {
        setHistoryIndex(nextIdx);
        setInputValue(activeSession.history[nextIdx]);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = historyIndex - 1;
      if (nextIdx < 0) {
        setHistoryIndex(-1);
        setInputValue('');
      } else {
        setHistoryIndex(nextIdx);
        setInputValue(activeSession.history[nextIdx] ?? '');
      }
    }
  };

  const handleExtraKey = (key: string) => {
    inputRef.current?.focus();
    if (key === 'CTRL') {
      setCtrlActive((v) => !v);
      return;
    }
    if (key === 'ALT') {
      setAltActive((v) => !v);
      return;
    }
    if (key === 'TAB') {
      handleTabComplete();
      return;
    }
    if (key === '↑') {
      const nextIdx = Math.min(historyIndex + 1, activeSession.history.length - 1);
      if (nextIdx >= 0 && activeSession.history[nextIdx]) {
        setHistoryIndex(nextIdx);
        setInputValue(activeSession.history[nextIdx]);
      }
      return;
    }
    if (key === '↓') {
      const nextIdx = historyIndex - 1;
      if (nextIdx < 0) {
        setHistoryIndex(-1);
        setInputValue('');
      } else {
        setHistoryIndex(nextIdx);
        setInputValue(activeSession.history[nextIdx] ?? '');
      }
      return;
    }
    if (key === 'ESC') {
      setCtrlActive(false);
      setAltActive(false);
      return;
    }
    if (key === '/' || key === '-') {
      setInputValue((v) => v + key);
      return;
    }
    if (key === 'HOME') {
      inputRef.current?.setSelectionRange(0, 0);
      return;
    }
    if (key === 'END') {
      const len = inputValue.length;
      inputRef.current?.setSelectionRange(len, len);
      return;
    }
    if (key === 'PGUP' && scrollRef.current) {
      scrollRef.current.scrollTop -= 240;
      return;
    }
    if (key === 'PGDN' && scrollRef.current) {
      scrollRef.current.scrollTop += 240;
    }
  };

  const addSession = () => {
    const num = sessions.length + 1;
    const newId = `session-${Date.now()}`;
    setSessions((prev) => [
      ...prev,
      {
        id: newId,
        title: `Session ${num}`,
        cwd: '~',
        lines: [
          {
            id: nextLineId(),
            text: `New Termux session (${num}) attached. ~/PC5-GLORY-BOT.sh is ready.`,
          },
        ],
        history: [],
      },
    ]);
    setActiveSessionId(newId);
  };

  const closeSession = (id: string) => {
    if (sessions.length <= 1) return;
    const remaining = sessions.filter((s) => s.id !== id);
    setSessions(remaining);
    if (activeSessionId === id) {
      setActiveSessionId(remaining[0].id);
    }
  };

  const extraKeyRows = [
    ['ESC', '/', '-', 'HOME', '↑', 'END', 'PGUP'],
    ['TAB', 'CTRL', 'ALT', '←', '↓', '→', 'PGDN'],
  ];

  return (
    <div className="flex flex-col h-full bg-[#12161B] border border-slate-800 rounded-xl overflow-hidden">
      {/* Session Tab Strip & Terminal Actions */}
      <div className="flex items-center justify-between gap-4 px-3 py-2 bg-[#0E1216] border-b border-slate-800 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          {sessions.map((session) => {
            const isActive = session.id === activeSession.id;
            return (
              <div
                key={session.id}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#181E25] text-slate-100 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveSessionId(session.id)}
                  className="whitespace-nowrap shrink-0"
                >
                  {session.title}
                </button>
                {sessions.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Close ${session.title}`}
                    onClick={() => closeSession(session.id)}
                    className="text-slate-500 hover:text-slate-200 p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={addSession}
            title="New Termux session"
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800/60 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.max(11, s - 1))}
            className="px-2 py-1 text-xs font-mono text-slate-400 hover:text-slate-100 rounded border border-slate-800 hover:border-slate-700 whitespace-nowrap shrink-0"
            title="Decrease font size"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.min(18, s + 1))}
            className="px-2 py-1 text-xs font-mono text-slate-400 hover:text-slate-100 rounded border border-slate-800 hover:border-slate-700 whitespace-nowrap shrink-0"
            title="Increase font size"
          >
            A+
          </button>
          <button
            type="button"
            onClick={() => void executeCommand('bash bootstrap-init.sh')}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay Bootstrap</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === activeSession.id ? { ...s, lines: [] } : s
                )
              )
            }
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 bg-slate-800/60 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Scrollable Terminal Viewport */}
      <div
        ref={scrollRef}
        onClick={() => inputRef.current?.focus()}
        style={{ fontSize: `${fontSize}px` }}
        className="flex-1 min-h-[380px] max-h-[560px] overflow-y-auto p-4 font-mono leading-relaxed text-slate-200 bg-[#0B0E11] terminal-scroll cursor-text"
      >
        {activeSession.lines.map((line) => (
          <div
            key={line.id}
            className={`whitespace-pre-wrap break-words min-h-[1.35em] ${
              line.kind === 'error'
                ? 'text-rose-400'
                : line.kind === 'prompt'
                  ? 'text-slate-100 font-medium'
                  : 'text-slate-300'
            }`}
          >
            <AnsiText text={line.text} />
          </div>
        ))}

        {/* Interactive Prompt Line */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2 mt-1">
          <span className="text-emerald-400 font-medium shrink-0 select-none">
            u0_a241@termux:{activeSession.cwd}$
          </span>
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isRunning}
            autoFocus
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            placeholder={
              isRunning
                ? 'Running script... press CTRL+C to stop'
                : 'Enter command (e.g. ./PC5-GLORY-BOT.sh)'
            }
            className="flex-1 bg-transparent text-slate-100 placeholder:text-slate-600 focus:outline-none font-mono"
          />
          {isRunning && (
            <button
              type="button"
              onClick={handleCtrlInterrupt}
              className="px-2.5 py-1 text-xs font-medium bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded hover:bg-rose-500/30 whitespace-nowrap shrink-0"
            >
              Stop (Ctrl+C)
            </button>
          )}
        </form>
      </div>

      {/* Termux Extra Keys Bar */}
      <div className="bg-[#0E1216] border-t border-slate-800 p-2 space-y-1.5">
        {extraKeyRows.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-7 gap-1.5">
            {row.map((key) => {
              const active =
                (key === 'CTRL' && ctrlActive) || (key === 'ALT' && altActive);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleExtraKey(key)}
                  className={`min-h-[40px] rounded-md font-mono text-xs font-medium transition-colors flex items-center justify-center whitespace-nowrap ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                      : 'bg-[#181E25] text-slate-300 hover:bg-slate-800 border border-slate-800'
                  }`}
                >
                  {key}
                </button>
              );
            })}
          </div>
        ))}
        <div className="flex items-center justify-between pt-1 px-1 text-xs text-slate-400">
          <span>
            {ctrlActive ? 'CTRL modifier active' : 'Tap extra keys or type directly'}
          </span>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void executeCommand('./PC5-GLORY-BOT.sh')}
            className="flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run ./PC5-GLORY-BOT.sh</span>
          </button>
        </div>
      </div>
    </div>
  );
};
