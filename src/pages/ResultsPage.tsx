import { useState, useEffect } from "react";
import { ScanResult, Vulnerability } from "../types";
import { AppStatus } from "../App";
import SummaryCards from "../components/SummaryCards";
import VulnerabilityList from "../components/VulnerabilityList";
import ChartsPanel from "../components/ChartsPanel";
import { generatePDFReport, generateJSONReport, generateTXTReport, generateDOCReport } from "../utils/reportGenerator";

interface Props {
  result: ScanResult;
  status: AppStatus;
  onBack: () => void;
  onOpenDetail: (vuln: Vulnerability) => void;
  onOpenFilteredDetail: (filter: string) => void;
}

const statusConfig = {
  idle:     { label: "STANDBY",      dot: "bg-green-400",              text: "text-green-400",  border: "border-green-400/30" },
  scanning: { label: "SCANNING...",  dot: "bg-yellow-400 animate-pulse", text: "text-yellow-400", border: "border-yellow-400/30" },
  done:     { label: "REPORT READY", dot: "bg-cyan-400",               text: "text-cyan-400",   border: "border-cyan-400/30" },
  error:    { label: "ERROR",        dot: "bg-red-400",                text: "text-red-400",    border: "border-red-400/30" },
  demo:     { label: "DEMO MODE",    dot: "bg-purple-400",             text: "text-purple-400", border: "border-purple-400/30" },
};

const EXPORT_FORMATS = [
  { key: "pdf",  label: "PDF Report",      icon: "📄", desc: "Styled multi-page PDF" },
  { key: "json", label: "JSON Data",       icon: "{ }", desc: "Machine-readable JSON" },
  { key: "doc",  label: "Word Document",   icon: "📝", desc: "RTF / .doc format" },
  { key: "txt",  label: "Plain Text",      icon: "📃", desc: "Simple text report" },
];

export default function ResultsPage({ result, status, onBack, onOpenDetail, onOpenFilteredDetail }: Props) {
  const [activeFilter, setActiveFilter] = useState("all");
  const [showDownload, setShowDownload] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const cfg = statusConfig[status];
  const scoreColor = result.securityScore >= 70 ? "text-green-400" : result.securityScore >= 40 ? "text-orange-400" : "text-red-400";
  const scoreGlow  = result.securityScore >= 70 ? "shadow-[0_0_30px_rgba(0,204,102,0.2)]" : result.securityScore >= 40 ? "shadow-[0_0_30px_rgba(255,153,51,0.2)]" : "shadow-[0_0_30px_rgba(255,68,102,0.2)]";

  useEffect(() => { const t = setTimeout(() => setMounted(true), 50); return () => clearTimeout(t); }, []);

  const handleExport = async (fmt: string) => {
    setDownloading(fmt);
    setShowDownload(false);
    await new Promise((r) => setTimeout(r, 300));
    try {
      if (fmt === "pdf")  generatePDFReport(result);
      if (fmt === "json") generateJSONReport(result);
      if (fmt === "doc")  generateDOCReport(result);
      if (fmt === "txt")  generateTXTReport(result);
    } finally {
      setTimeout(() => setDownloading(null), 1200);
    }
  };

  return (
    <div className={`min-h-screen bg-[#07091a] text-slate-300 font-rajdhani relative overflow-x-hidden transition-all duration-700 ${mounted ? "opacity-100" : "opacity-0"}`}>
      {/* Grid overlay */}
      <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 0,
        backgroundImage: "linear-gradient(rgba(0,212,255,0.025) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,255,0.025) 1px,transparent 1px)",
        backgroundSize: "40px 40px" }} />
      <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 0,
        background: "radial-gradient(ellipse 70% 40% at 50% 0%,rgba(0,212,255,0.05) 0%,transparent 70%),radial-gradient(ellipse 50% 40% at 90% 100%,rgba(236,72,153,0.04) 0%,transparent 60%)" }} />

      {/* Navbar */}
      <nav className="relative z-20 flex items-center justify-between px-6 h-[68px] bg-[#07091a]/95 border-b border-white/5 backdrop-blur-xl sticky top-0 shadow-[0_1px_40px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-4">
          <button onClick={onBack}
            className="flex items-center gap-2 font-orbitron text-[10px] text-slate-500 hover:text-cyan-400 border border-white/8 hover:border-cyan-400/30 px-3 py-1.5 rounded-lg transition-all group">
            <svg className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            NEW SCAN
          </button>
          <div className="w-px h-6 bg-white/8" />
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Secure Scope" className="h-9 w-auto drop-shadow-[0_0_12px_rgba(0,212,255,0.5)]"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
            <div className="leading-none hidden sm:block">
              <div className="font-orbitron text-[14px] font-black tracking-[3px] text-white">
                SECURE<span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-pink-500">SCOPE</span>
              </div>
              <div className="font-mono text-[8px] text-cyan-400/40 tracking-[3px] mt-0.5">ANALYSIS REPORT</div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden md:flex items-center gap-1.5 font-mono text-[9px] text-slate-500 border border-white/5 px-2.5 py-1 rounded-full bg-white/2">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400/70" />
            OWASP TOP 10 · 2021
          </span>
          <span className={`flex items-center gap-1.5 font-mono text-[10px] border px-3 py-1 rounded-full bg-black/30 ${cfg.text} ${cfg.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
            {cfg.label}
          </span>

          {/* Download dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowDownload(!showDownload)}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-full font-orbitron text-[10px] font-bold tracking-widest text-white border transition-all active:scale-95 ${
                downloading
                  ? "bg-green-500/20 border-green-400/40 text-green-400"
                  : "bg-gradient-to-r from-cyan-500/20 to-pink-500/20 border-cyan-400/30 hover:from-cyan-500/30 hover:to-pink-500/30 hover:border-cyan-400/60 hover:shadow-[0_0_20px_rgba(0,212,255,0.2)]"
              }`}>
              {downloading ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                  </svg>
                  <span className="hidden sm:inline">EXPORTING...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                  </svg>
                  <span className="hidden sm:inline">DOWNLOAD</span>
                  <svg className={`w-3 h-3 transition-transform duration-200 ${showDownload ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </>
              )}
            </button>

            {/* Dropdown */}
            {showDownload && (
              <div className="absolute right-0 top-full mt-2 w-52 bg-[#0d1535]/98 border border-white/10 rounded-xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.8)] backdrop-blur-xl z-50">
                <div className="h-[2px] bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-500" />
                <div className="p-1.5">
                  <p className="font-mono text-[8px] text-slate-600 tracking-widest px-2 py-1.5">EXPORT FORMAT</p>
                  {EXPORT_FORMATS.map((fmt) => (
                    <button key={fmt.key} onClick={() => handleExport(fmt.key)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-all group text-left">
                      <span className="text-base w-6 text-center">{fmt.icon}</span>
                      <div>
                        <div className="font-orbitron text-[10px] text-white group-hover:text-cyan-400 transition-colors">{fmt.label}</div>
                        <div className="font-mono text-[8px] text-slate-600">{fmt.desc}</div>
                      </div>
                      <svg className="w-3 h-3 text-slate-700 group-hover:text-cyan-400 ml-auto transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Click outside to close dropdown */}
      {showDownload && <div className="fixed inset-0 z-10" onClick={() => setShowDownload(false)} />}

      <main className="relative z-10 px-4 sm:px-6 py-6 max-w-screen-2xl mx-auto space-y-5">

        {/* Scan meta banner */}
        <div className={`relative bg-gradient-to-r from-[#0d1535]/80 to-[#080f28]/80 border border-white/8 rounded-2xl overflow-hidden transition-all duration-700 delay-100 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
          <div className="h-[2px] bg-gradient-to-r from-cyan-500 via-pink-500 to-purple-500" />
          <div className="px-5 py-4 flex flex-wrap items-center gap-4 justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[9px] text-slate-600 tracking-widest">SCAN TARGET</p>
                <p className="font-mono text-[12px] text-cyan-400/80 truncate">{result.url}</p>
              </div>
            </div>
            <div className="flex items-center gap-6 flex-wrap">
              <div className="text-center">
                <p className="font-mono text-[8px] text-slate-600 tracking-widest">SCANNED</p>
                <p className="font-mono text-[11px] text-slate-400">{new Date(result.scannedAt).toLocaleString()}</p>
              </div>
              <div className="text-center">
                <p className="font-mono text-[8px] text-slate-600 tracking-widest">FINDINGS</p>
                <p className="font-orbitron text-[16px] font-black text-white">{result.vulnerabilities.length}</p>
              </div>
              <div className={`text-center px-4 py-2 rounded-xl border bg-black/30 ${scoreGlow}`}
                style={{ borderColor: result.securityScore >= 70 ? "rgba(0,204,102,0.3)" : result.securityScore >= 40 ? "rgba(255,153,51,0.3)" : "rgba(255,68,102,0.3)" }}>
                <p className="font-mono text-[8px] text-slate-600 tracking-widest">SECURITY SCORE</p>
                <p className={`font-orbitron text-[22px] font-black leading-none ${scoreColor}`}>
                  {result.securityScore}<span className="text-[10px] text-slate-600 font-normal">/100</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Summary cards */}
        <div className={`transition-all duration-700 delay-200 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
          <SummaryCards result={result} activeFilter={activeFilter} onFilterChange={setActiveFilter} />
        </div>

        {/* Hint */}
        <div className={`flex items-center gap-2 font-mono text-[9px] text-slate-700 transition-all duration-700 delay-300 ${mounted ? "opacity-100" : "opacity-0"}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400/30" />
          Click any card above to filter · Click a vulnerability row to open full details · Click chart slices to filter
        </div>

        {/* Main grid */}
        <div className={`grid grid-cols-1 xl:grid-cols-2 gap-5 transition-all duration-700 delay-300 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
          <VulnerabilityList
            vulnerabilities={result.vulnerabilities}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            onOpenDetail={onOpenDetail}
          />
          <ChartsPanel
            result={result}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            onOpenFilteredDetail={onOpenFilteredDetail}
          />
        </div>

        <div className="flex items-center justify-center gap-3 py-4 font-mono text-[9px] text-slate-700 tracking-widest">
          <span className="w-8 h-px bg-white/5" />
          OWASP TOP 10 · 2021 · SECURE SCOPE · SAFE VISION · CONFIDENTIAL
          <span className="w-8 h-px bg-white/5" />
        </div>
      </main>
    </div>
  );
}
