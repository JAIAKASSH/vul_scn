interface ScannerProps {
  url: string;
  setUrl: (v: string) => void;
  urlError: string;
  scanning: boolean;
  onScan: () => void;
  onDemo: () => void;
}

const SCAN_STEPS = [
  "INITIALIZING SCAN ENGINE",
  "PROBING ATTACK SURFACE",
  "TESTING SQL INJECTIONS",
  "CHECKING SECURITY HEADERS",
  "ANALYZING AUTHENTICATION",
  "SCANNING XSS VECTORS",
  "EVALUATING CORS POLICY",
  "TESTING SSRF VECTORS",
  "CHECKING OWASP TOP 10",
  "FINALIZING REPORT",
];

import { useState, useEffect } from "react";

export default function Scanner({ url, setUrl, urlError, scanning, onScan, onDemo }: ScannerProps) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (!scanning) { setStepIdx(0); return; }
    const iv = setInterval(() => setStepIdx((i) => (i + 1) % SCAN_STEPS.length), 400);
    return () => clearInterval(iv);
  }, [scanning]);

  return (
    <div className="relative bg-gradient-to-br from-[#0d1535]/90 to-[#080f28]/90 border border-white/8 rounded-2xl overflow-hidden shadow-[0_0_60px_rgba(0,0,0,0.5)]">
      {/* Top accent */}
      <div className="h-[2px] w-full bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-500" />

      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-orbitron text-[11px] font-bold text-cyan-400 tracking-[3px] uppercase">
              ◈ Target Analysis
            </h2>
            <p className="font-mono text-[10px] text-slate-600 mt-0.5 tracking-widest">
              OWASP TOP 10 · 2021 VULNERABILITY SCANNER
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-[9px] font-mono text-slate-600">
            {["A01","A02","A03","A04","A05","A06","A07","A08","A09","A10"].map((a) => (
              <span key={a} className="px-1.5 py-0.5 rounded border border-white/5 bg-white/2 text-slate-500">{a}</span>
            ))}
          </div>
        </div>

        {/* Input row */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              </svg>
            </div>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !scanning && onScan()}
              placeholder="https://target-domain.com"
              disabled={scanning}
              className="w-full bg-black/40 border border-white/8 rounded-xl pl-11 pr-4 h-12 font-mono text-[13px] text-slate-200 placeholder-slate-700 outline-none focus:border-cyan-400/40 focus:shadow-[0_0_20px_rgba(0,212,255,0.08)] transition-all disabled:opacity-50"
            />
          </div>

          <button
            onClick={onScan}
            disabled={scanning}
            className="relative px-8 h-12 rounded-xl font-orbitron text-[11px] font-black tracking-widest text-white overflow-hidden group disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-600 transition-all group-hover:from-cyan-400 group-hover:to-blue-500" />
            <div className="absolute inset-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]" />
            <span className="relative flex items-center gap-2">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              SCAN NOW
            </span>
          </button>

          <button
            onClick={onDemo}
            disabled={scanning}
            className="px-6 h-12 rounded-xl font-orbitron text-[11px] font-bold tracking-widest text-purple-300 border border-purple-500/30 bg-purple-500/8 hover:bg-purple-500/15 hover:border-purple-400/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          >
            ◈ DEMO
          </button>
        </div>

        {urlError && (
          <div className="mt-3 flex items-center gap-2 font-mono text-[11px] text-red-400 bg-red-400/5 border border-red-400/15 rounded-lg px-3 py-2">
            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {urlError}
          </div>
        )}

        {scanning && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span className="text-cyan-400 tracking-widest animate-pulse">{SCAN_STEPS[stepIdx]}</span>
              <span className="text-slate-600">OWASP TOP 10 CHECK</span>
            </div>
            <div className="h-[3px] bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-pink-500 rounded-full animate-[scanProgress_2.5s_ease-in-out_infinite]" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
