import { useEffect, useState } from 'react';
import {
  FileCode2,
  FolderArchive,
  Menu,
  Package,
  Play,
  Terminal as TerminalIcon,
  X,
} from 'lucide-react';
import { DEFAULT_GLORY_SCRIPT } from './data/packages';
import { TermuxTerminal } from './components/TermuxTerminal';
import { PackagesView } from './components/PackagesView';
import { ScriptEditorView } from './components/ScriptEditorView';
import { ApkBuilderView } from './components/ApkBuilderView';
import {
  clearStoredScriptBytes,
  fetchAttachedGloryScriptBytes,
  loadStoredScriptBytes,
  parseGloryScriptBytes,
  ParsedGloryScript,
  rebuildScriptBytes,
  saveStoredScriptBytes,
} from './utils/shPayloadParser';

type ActiveView = 'terminal' | 'packages' | 'editor' | 'apk';

const initialFallbackBytes = new TextEncoder().encode(DEFAULT_GLORY_SCRIPT);

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('terminal');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [scriptBytes, setScriptBytes] = useState<Uint8Array>(initialFallbackBytes);
  const [parsedScript, setParsedScript] = useState<ParsedGloryScript>({
    hasPayloadMarker: true,
    headerText: DEFAULT_GLORY_SCRIPT,
    payloadBytes: new Uint8Array(0),
    totalBytes: initialFallbackBytes.length,
    payloadStatus: 'invalid_binary',
    tarEntries: [],
  });
  const [scriptSourceLabel, setScriptSourceLabel] = useState<string>(
    'Attached PC5-GLORY-BOT.sh'
  );
  const [runTrigger, setRunTrigger] = useState(0);
  const [verifyTrigger, setVerifyTrigger] = useState(0);

  // Load persisted binary .sh from IndexedDB or default to attached workspace file
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const stored = await loadStoredScriptBytes();
      if (!cancelled && stored && stored.length > 0) {
        setScriptBytes(stored);
        setScriptSourceLabel('Saved binary PC5-GLORY-BOT.sh');
        return;
      }
      try {
        const attached = await fetchAttachedGloryScriptBytes();
        if (!cancelled && attached.length > 0) {
          setScriptBytes(attached);
          setScriptSourceLabel('Attached PC5-GLORY-BOT.sh');
        }
      } catch {
        // Keep fallback header
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // Re-parse header + tar.gz payload whenever scriptBytes changes
  useEffect(() => {
    let cancelled = false;
    void parseGloryScriptBytes(scriptBytes).then((parsed) => {
      if (!cancelled) {
        setParsedScript(parsed);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [scriptBytes]);

  const handleUpdateHeader = (newHeader: string) => {
    const nextBytes = parsedScript.hasPayloadMarker
      ? rebuildScriptBytes(newHeader, parsedScript.payloadBytes)
      : new TextEncoder().encode(newHeader);
    setScriptBytes(nextBytes);
    setScriptSourceLabel('Edited PC5-GLORY-BOT.sh');
    void saveStoredScriptBytes(nextBytes);
  };

  const handleReplaceBinaryBytes = (bytes: Uint8Array, fileName?: string) => {
    setScriptBytes(bytes);
    setScriptSourceLabel(fileName ? `Uploaded: ${fileName}` : 'Custom binary PC5-GLORY-BOT.sh');
    void saveStoredScriptBytes(bytes);
  };

  const handleRestoreAttached = async () => {
    await clearStoredScriptBytes();
    try {
      const attached = await fetchAttachedGloryScriptBytes();
      setScriptBytes(attached);
      setScriptSourceLabel('Attached PC5-GLORY-BOT.sh');
    } catch {
      const fallback = new TextEncoder().encode(DEFAULT_GLORY_SCRIPT);
      setScriptBytes(fallback);
      setScriptSourceLabel('Default launcher header');
    }
  };

  const handleSaveCurrent = () => {
    void saveStoredScriptBytes(scriptBytes);
  };

  const handleRunGloryScript = () => {
    setActiveView('terminal');
    setMobileNavOpen(false);
    setRunTrigger((c) => c + 1);
  };

  const handleVerifyInTerminal = () => {
    setActiveView('terminal');
    setMobileNavOpen(false);
    setVerifyTrigger((c) => c + 1);
  };

  const navItems: { id: ActiveView; label: string; icon: typeof TerminalIcon }[] = [
    { id: 'terminal', label: 'Terminal', icon: TerminalIcon },
    { id: 'packages', label: 'Packages', icon: Package },
    { id: 'editor', label: 'Script Editor', icon: FileCode2 },
    { id: 'apk', label: 'APK Builder', icon: FolderArchive },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0E11] text-slate-100">
      {/* Top Bar Contract: Brand wordmark — Nav links — 1 primary CTA */}
      <header className="sticky top-0 z-30 bg-[#0B0E11]/95 backdrop-blur-md border-b border-slate-800 px-4 lg:px-6 h-14 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            aria-label="Toggle workspace navigation"
            onClick={() => setMobileNavOpen((o) => !o)}
            className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-slate-100 rounded-md"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="#terminal"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('terminal');
            }}
            className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            Termux Studio
          </a>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-slate-100 underline underline-offset-8 decoration-emerald-400 decoration-2'
                    : 'hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleRunGloryScript}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium bg-emerald-500 text-slate-950 hover:bg-emerald-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run PC5-GLORY-BOT.sh</span>
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden bg-[#12161B] border-b border-slate-800 px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Workspace Layout: 260px Sidebar + Content Viewport */}
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        <aside className="hidden lg:flex w-[260px] shrink-0 flex-col justify-between border-r border-slate-800 bg-[#0D1116] p-4">
          <div className="space-y-6">
            <div>
              <div className="px-2 pb-2 text-xs font-medium text-slate-500">
                Workspace
              </div>
              <div className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveView(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#181E25] text-slate-100 border border-slate-700/80'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-5">
              <div className="px-2 pb-2 text-xs font-medium text-slate-500">
                Embedded Assets
              </div>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setActiveView('editor')}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-mono text-slate-300 hover:bg-slate-800/50 transition-colors truncate"
                >
                  ~/PC5-GLORY-BOT.sh
                </button>
                <div className="px-3 text-[11px] font-mono text-slate-500 tabular-nums">
                  {parsedScript.totalBytes.toLocaleString()} bytes
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('apk')}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-mono text-slate-400 hover:bg-slate-800/50 transition-colors truncate"
                >
                  assets/bootstrap/init-env.sh
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-800/80 pt-4 px-2 space-y-1 text-xs text-slate-500">
            <div className="text-slate-300 font-medium">Preboot Profile</div>
            <div>7 pkg binaries · 10 pip packages</div>
            <div className="font-mono text-slate-400">aarch64 · Python 3.12.7</div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 lg:p-6">
          <div className={activeView === 'terminal' ? 'block h-full' : 'hidden'}>
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-slate-100">
                  Interactive Termux Shell
                </h1>
                <p className="text-xs text-slate-400">
                  Preinstalled with python, clang, cryptography, protobuf 5.29.3, blackboxprotobuf, and ~/PC5-GLORY-BOT.sh
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('editor')}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 self-start sm:self-auto whitespace-nowrap shrink-0"
              >
                Inspect PC5-GLORY-BOT.sh →
              </button>
            </div>
            <TermuxTerminal
              parsedScript={parsedScript}
              runTrigger={runTrigger}
              verifyTrigger={verifyTrigger}
              onOpenEditor={() => setActiveView('editor')}
            />
          </div>

          {activeView === 'packages' && (
            <PackagesView onVerifyInTerminal={handleVerifyInTerminal} />
          )}

          {activeView === 'editor' && (
            <ScriptEditorView
              parsedScript={parsedScript}
              sourceLabel={scriptSourceLabel}
              onUpdateHeader={handleUpdateHeader}
              onUploadBinary={handleReplaceBinaryBytes}
              onRestoreAttached={handleRestoreAttached}
              onSave={handleSaveCurrent}
              onSaveAndRun={handleRunGloryScript}
            />
          )}

          {activeView === 'apk' && (
            <ApkBuilderView
              parsedScript={parsedScript}
              rawScriptBytes={scriptBytes}
              onUploadBinary={handleReplaceBinaryBytes}
            />
          )}
        </main>
      </div>
    </div>
  );
}
