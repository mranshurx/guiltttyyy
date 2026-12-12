import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileArchive,
  FileCode2,
  Play,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import { ParsedGloryScript } from '../utils/shPayloadParser';

interface ScriptEditorViewProps {
  parsedScript: ParsedGloryScript;
  sourceLabel: string;
  onUpdateHeader: (headerText: string) => void;
  onUploadBinary: (bytes: Uint8Array, fileName?: string) => void;
  onRestoreAttached: () => void;
  onSave: () => void;
  onSaveAndRun: () => void;
}

export const ScriptEditorView: React.FC<ScriptEditorViewProps> = ({
  parsedScript,
  sourceLabel,
  onUpdateHeader,
  onUploadBinary,
  onRestoreAttached,
  onSave,
  onSaveAndRun,
}) => {
  const [savedNotice, setSavedNotice] = useState(false);
  const [selectedEntryName, setSelectedEntryName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const lineCount = parsedScript.headerText.split('\n').length;

  const handleSaveClick = () => {
    onSave();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    onUploadBinary(new Uint8Array(buffer), file.name);
    setSelectedEntryName(null);
    e.target.value = '';
  };

  const selectedEntry =
    parsedScript.tarEntries.find((e) => e.name === selectedEntryName) ??
    parsedScript.tarEntries.find((e) => e.previewText) ??
    null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
            Hardcoded Script: PC5-GLORY-BOT.sh
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {sourceLabel} · {parsedScript.totalBytes.toLocaleString()} bytes total
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".sh,.bash,.txt"
            onChange={(e) => void handleFileUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#12161B] hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Binary .sh</span>
          </button>
          <button
            type="button"
            onClick={onRestoreAttached}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-[#12161B] hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Attached</span>
          </button>
          <button
            type="button"
            onClick={handleSaveClick}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {savedNotice ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave();
              onSaveAndRun();
            }}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-emerald-500 text-slate-950 hover:bg-emerald-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Save & Run</span>
          </button>
        </div>
      </div>

      {/* Launcher Header Editor */}
      <div className="bg-[#12161B] border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0E1216] border-b border-slate-800 text-xs text-slate-400">
          <span className="font-mono text-slate-200">
            ~/PC5-GLORY-BOT.sh {parsedScript.hasPayloadMarker ? '(Bash Launcher Header)' : ''}
          </span>
          <span className="font-mono tabular-nums">
            {lineCount} header lines · chmod 700
          </span>
        </div>

        <div className="flex bg-[#0B0E11] min-h-[260px] max-h-[380px] overflow-auto terminal-scroll">
          <div
            aria-hidden="true"
            className="py-4 px-3 text-right font-mono text-xs leading-6 text-slate-600 select-none border-r border-slate-800/70 bg-[#0D1014] tabular-nums"
          >
            {Array.from({ length: lineCount }, (_, idx) => (
              <div key={idx}>{idx + 1}</div>
            ))}
          </div>
          <textarea
            value={parsedScript.headerText}
            onChange={(e) => onUpdateHeader(e.target.value)}
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            aria-label="PC5-GLORY-BOT.sh launcher script editor"
            className="flex-1 p-4 bg-transparent text-slate-100 font-mono text-xs leading-6 resize-none focus:outline-none whitespace-pre overflow-x-auto min-w-0"
          />
        </div>
      </div>

      {/* Embedded Binary Payload Inspector */}
      {parsedScript.hasPayloadMarker && (
        <div className="bg-[#12161B] border border-slate-800 rounded-xl overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 bg-[#0E1216] border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <FileArchive className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-medium text-slate-100">
                Embedded .tar.gz Payload After __PAYLOAD_BELOW__
              </span>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-400">
              {parsedScript.payloadBytes.length.toLocaleString()} bytes ·{' '}
              {parsedScript.payloadStatus === 'valid_gzip' ? (
                <span className="text-emerald-400">Valid gzip archive</span>
              ) : parsedScript.payloadStatus === 'corrupted_utf8' ? (
                <span className="text-amber-400">Text-paste U+FFFD corruption</span>
              ) : (
                <span className="text-rose-400">No intact payload</span>
              )}
            </div>
          </div>

          {parsedScript.payloadStatus === 'corrupted_utf8' && (
            <div className="p-4 flex items-start gap-3 bg-amber-500/5 border-b border-slate-800 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="font-medium text-amber-100">
                  Embedded tar.gz binary bytes were replaced with UTF-8 U+FFFD (EF BF BD) during text paste.
                </p>
                <p className="text-amber-200/80 leading-relaxed">
                  Your 12-line bash header above is preserved intact (extracting to ~/.pc5_glory_runtime, checking requirements.txt, and running main3.py). To extract and embed the real tar.gz archive inside the terminal & APK without corruption, click Upload Binary .sh and pick the original binary PC5-GLORY-BOT.sh file directly from disk.
                </p>
              </div>
            </div>
          )}

          {parsedScript.payloadStatus === 'invalid_binary' && parsedScript.errorDetail && (
            <div className="p-4 text-xs text-slate-400">
              {parsedScript.errorDetail}
            </div>
          )}

          {parsedScript.payloadStatus === 'valid_gzip' && (
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-800 max-h-[280px] overflow-y-auto terminal-scroll divide-y divide-slate-800/60">
                {parsedScript.tarEntries.map((entry) => {
                  const active = selectedEntry?.name === entry.name;
                  return (
                    <button
                      key={entry.name}
                      type="button"
                      onClick={() => setSelectedEntryName(entry.name)}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-2 text-left text-xs transition-colors ${
                        active
                          ? 'bg-slate-800 text-slate-100'
                          : 'text-slate-300 hover:bg-slate-800/40'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 font-mono truncate">
                        <FileCode2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{entry.name}</span>
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums shrink-0">
                        {entry.type === 'dir' ? 'dir' : `${entry.size.toLocaleString()} B`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7 bg-[#0B0E11] p-4 max-h-[280px] overflow-auto terminal-scroll">
                {selectedEntry?.previewText ? (
                  <pre className="font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
                    {selectedEntry.previewText}
                  </pre>
                ) : (
                  <div className="text-xs text-slate-500 font-mono">
                    {selectedEntry
                      ? `${selectedEntry.name} (${selectedEntry.size.toLocaleString()} bytes)`
                      : 'Select an archive entry to inspect.'}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
