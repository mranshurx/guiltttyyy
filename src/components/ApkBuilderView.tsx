import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, FileCode2, Upload } from 'lucide-react';
import { generateApkProjectFiles } from '../utils/apkGenerator';
import { ParsedGloryScript } from '../utils/shPayloadParser';
import { buildZipBlob } from '../utils/zipBuilder';

interface ApkBuilderViewProps {
  parsedScript: ParsedGloryScript;
  rawScriptBytes: Uint8Array;
  onUploadBinary: (bytes: Uint8Array, fileName?: string) => void;
}

export const ApkBuilderView: React.FC<ApkBuilderViewProps> = ({
  parsedScript,
  rawScriptBytes,
  onUploadBinary,
}) => {
  const [appName, setAppName] = useState('Termux Glory');
  const [applicationId, setApplicationId] = useState('com.termux.glory');
  const [versionName, setVersionName] = useState('1.0.0');
  const [autoRunOnLaunch, setAutoRunOnLaunch] = useState(true);
  const [selectedPath, setSelectedPath] = useState(
    'app/src/main/assets/bootstrap/PC5-GLORY-BOT.sh'
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const scriptPreview = useMemo(() => {
    if (!parsedScript.hasPayloadMarker) {
      return parsedScript.headerText;
    }
    const payloadNote =
      parsedScript.payloadStatus === 'valid_gzip'
        ? `[Binary tar.gz payload intact: ${parsedScript.payloadBytes.length.toLocaleString()} bytes, ${parsedScript.tarEntries.length} archive entries]`
        : parsedScript.payloadStatus === 'corrupted_utf8'
          ? `[Embedded tar.gz payload: ${parsedScript.payloadBytes.length.toLocaleString()} bytes — text-paste U+FFFD bytes detected; upload raw binary .sh before building APK]`
          : `[Binary payload: ${parsedScript.payloadBytes.length.toLocaleString()} bytes]`;

    return `${parsedScript.headerText.trimEnd()}\n${payloadNote}\n`;
  }, [parsedScript]);

  const files = useMemo(
    () =>
      generateApkProjectFiles({
        appName: appName.trim() || 'Termux Glory',
        applicationId: applicationId.trim() || 'com.termux.glory',
        versionName: versionName.trim() || '1.0.0',
        versionCode: 1,
        autoRunOnLaunch,
        scriptPreview,
        scriptBytes: rawScriptBytes,
      }),
    [appName, applicationId, versionName, autoRunOnLaunch, scriptPreview, rawScriptBytes]
  );

  const activeFile =
    files.find((f) => f.path === selectedPath) ?? files[0];

  const handleDownloadZip = () => {
    const blob = buildZipBlob(
      files.map((f) => ({
        path: f.path,
        content: f.binaryContent ?? f.content,
      }))
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${(appName || 'termux-glory').toLowerCase().replace(/\s+/g, '-')}-apk-project.zip`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyFile = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => setCopiedPath(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    onUploadBinary(new Uint8Array(buffer), file.name);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
            Android APK Project Generator
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Exports an Android Studio & Gradle project with raw binary PC5-GLORY-BOT.sh ({rawScriptBytes.length.toLocaleString()} bytes) hardcoded inside assets/bootstrap/.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".sh,.bash"
            onChange={(e) => void handleFileUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-[#12161B] hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Replace Binary .sh</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium bg-emerald-500 text-slate-950 hover:bg-emerald-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download APK Project (.zip)</span>
          </button>
        </div>
      </div>

      {parsedScript.payloadStatus === 'corrupted_utf8' && (
        <div className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-medium text-amber-100">
              Attached PC5-GLORY-BOT.sh contains UTF-8 replacement bytes (U+FFFD) from text upload
            </div>
            <p className="text-amber-200/80 leading-relaxed">
              Pasting or uploading a binary tar.gz script as plain text replaced binary gzip bytes (starting with 0x8B) with EF BF BD. Click Replace Binary .sh above and select the original unedited PC5-GLORY-BOT.sh file from disk so tar -xz succeeds inside the APK.
            </p>
          </div>
        </div>
      )}

      {/* APK Manifest Settings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-[#12161B] border border-slate-800 rounded-xl p-4">
        <div className="space-y-1.5">
          <label
            htmlFor="apk-app-name"
            className="block text-xs font-medium text-slate-400"
          >
            App Name
          </label>
          <input
            id="apk-app-name"
            type="text"
            value={appName}
            onChange={(e) => setAppName(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#0B0E11] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500/60"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="apk-pkg-id"
            className="block text-xs font-medium text-slate-400"
          >
            Android Package ID
          </label>
          <input
            id="apk-pkg-id"
            type="text"
            value={applicationId}
            onChange={(e) => setApplicationId(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E11] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500/60"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="apk-version"
            className="block text-xs font-medium text-slate-400"
          >
            Version Name
          </label>
          <input
            id="apk-version"
            type="text"
            value={versionName}
            onChange={(e) => setVersionName(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E11] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500/60"
          />
        </div>

        <div className="flex flex-col justify-end">
          <label className="flex items-center gap-2.5 px-3 py-2 bg-[#0B0E11] border border-slate-800 rounded-lg cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoRunOnLaunch}
              onChange={(e) => setAutoRunOnLaunch(e.target.checked)}
              className="w-4 h-4 accent-emerald-500 rounded"
            />
            <span className="text-xs text-slate-200">
              Auto-run PC5-GLORY-BOT.sh on launch
            </span>
          </label>
        </div>
      </div>

      {/* GitHub Actions Build Checklist */}
      <div className="bg-[#12161B] border border-slate-800 rounded-xl p-4 space-y-2">
        <div className="text-xs font-semibold text-slate-100">
          GitHub Actions APK Build Checklist
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-400">
          <div className="bg-[#0B0E11] border border-slate-800/80 rounded-lg p-3 space-y-1">
            <div className="font-medium text-slate-200">1. Download & Extract ZIP</div>
            <p className="leading-relaxed">
              Click Download APK Project (.zip) and unzip it. Ensure the hidden <span className="font-mono text-slate-300">.github/workflows/build-apk.yml</span> folder is included.
            </p>
          </div>
          <div className="bg-[#0B0E11] border border-slate-800/80 rounded-lg p-3 space-y-1">
            <div className="font-medium text-slate-200">2. Place Script & Push</div>
            <p className="leading-relaxed">
              Put your binary script at <span className="font-mono text-slate-300">src/file/script.sh</span> and push to GitHub; the workflow embeds it as <span className="font-mono text-slate-300">PC5-GLORY-BOT.sh</span> and builds automatically.
            </p>
          </div>
          <div className="bg-[#0B0E11] border border-slate-800/80 rounded-lg p-3 space-y-1">
            <div className="font-medium text-slate-200">3. Download Compiled APK</div>
            <p className="leading-relaxed">
              Open the repository <span className="font-mono text-slate-300">Actions</span> tab, select <span className="font-mono text-slate-300">Build Android APK</span>, and download the debug APK from Artifacts.
            </p>
          </div>
        </div>
      </div>

      {/* File Tree + Source Preview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4 bg-[#12161B] border border-slate-800 rounded-xl p-3 space-y-1">
          <div className="px-2 py-1.5 text-xs font-medium text-slate-400">
            Generated APK Source Files ({files.length})
          </div>
          {files.map((file) => {
            const isSelected = file.path === activeFile.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                  isSelected
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <FileCode2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span className="font-mono text-xs truncate">{file.path}</span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 bg-[#12161B] border border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#0E1216] border-b border-slate-800">
            <div className="min-w-0">
              <div className="font-mono text-xs text-slate-100 truncate">
                {activeFile.path}
              </div>
              <div className="text-xs text-slate-400 truncate">
                {activeFile.description}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyFile}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <pre className="flex-1 p-4 bg-[#0B0E11] font-mono text-xs leading-6 text-slate-200 overflow-auto max-h-[520px] terminal-scroll">
            {activeFile.content}
          </pre>
        </div>
      </div>
    </div>
  );
};
