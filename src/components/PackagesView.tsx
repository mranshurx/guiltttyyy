import React, { useMemo, useState } from 'react';
import { Check, Copy, Search, Terminal } from 'lucide-react';
import {
  BOOTSTRAP_COMMAND,
  PREINSTALLED_PACKAGES,
} from '../data/packages';

interface PackagesViewProps {
  onVerifyInTerminal: () => void;
}

export const PackagesView: React.FC<PackagesViewProps> = ({
  onVerifyInTerminal,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'pkg' | 'pip'>('all');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PREINSTALLED_PACKAGES.filter((pkg) => {
      if (filter !== 'all' && pkg.manager !== filter) return false;
      if (!q) return true;
      return (
        pkg.name.toLowerCase().includes(q) ||
        pkg.summary.toLowerCase().includes(q) ||
        (pkg.importName && pkg.importName.toLowerCase().includes(q))
      );
    });
  }, [query, filter]);

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(BOOTSTRAP_COMMAND);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const totalSizeMb = useMemo(() => {
    const kb = PREINSTALLED_PACKAGES.reduce((acc, item) => acc + item.sizeKb, 0);
    return (kb / 1024).toFixed(1);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
            Preinstalled Toolchain & Python Packages
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            7 Termux APT binaries · 10 PyPI modules · {totalSizeMb} MB total footprint
          </p>
        </div>

        <button
          type="button"
          onClick={onVerifyInTerminal}
          className="flex items-center gap-2 px-4 py-2 text-xs font-medium bg-emerald-500 text-slate-950 hover:bg-emerald-400 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Verify Imports in Terminal</span>
        </button>
      </div>

      {/* Exact Preinstall Provisioning Command */}
      <div className="bg-[#12161B] border border-slate-800 rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-medium text-slate-300">
            Provisioning Command Hardcoded in APK Bootstrap
          </span>
          <button
            type="button"
            onClick={handleCopyCommand}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Command</span>
              </>
            )}
          </button>
        </div>
        <pre className="p-3 bg-[#0B0E11] border border-slate-800/80 rounded-lg text-xs font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all">
          {BOOTSTRAP_COMMAND}
        </pre>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#12161B] border border-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'all'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({PREINSTALLED_PACKAGES.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('pkg')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'pkg'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Termux pkg (7)
          </button>
          <button
            type="button"
            onClick={() => setFilter('pip')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'pip'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Python pip (10)
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter packages or modules..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#12161B] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
          />
        </div>
      </div>

      {/* High-Density Package Table */}
      <div className="bg-[#12161B] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0E1216] text-xs font-medium text-slate-400">
                <th className="py-3 px-4">Package</th>
                <th className="py-3 px-4">Manager</th>
                <th className="py-3 px-4">Version</th>
                <th className="py-3 px-4">Constraint / Flag</th>
                <th className="py-3 px-4">Purpose</th>
                <th className="py-3 px-4 text-right">Size</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No packages match "{query}".
                  </td>
                </tr>
              ) : (
                filtered.map((pkg) => (
                  <tr
                    key={`${pkg.manager}-${pkg.name}`}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-100 whitespace-nowrap">
                      {pkg.name}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-400 whitespace-nowrap">
                      {pkg.manager === 'pkg' ? 'Termux APT' : 'PyPI pip'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-emerald-400 tabular-nums whitespace-nowrap">
                      {pkg.version}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                      {pkg.constraint}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-400 min-w-[240px]">
                      {pkg.summary}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-400 text-right tabular-nums whitespace-nowrap">
                      {pkg.sizeKb >= 1024
                        ? `${(pkg.sizeKb / 1024).toFixed(1)} MB`
                        : `${pkg.sizeKb} KB`}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
