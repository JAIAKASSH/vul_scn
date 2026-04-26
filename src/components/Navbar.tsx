import { ScanResult } from "../types";
import { generatePDFReport } from "../utils/reportGenerator";

interface NavbarProps {
  status: "idle" | "scanning" | "done" | "error" | "demo";
  result?: ScanResult | null;
}

const statusConfig = {
  idle:     { label: "STANDBY",      dot: "bg-green-400",  text: "text-green-400",  border: "border-green-400/30" },
  scanning: { label: "SCANNING...",  dot: "bg-yellow-400 animate-pulse", text: "text-yellow-400", border: "border-yellow-400/30" },
  done:     { label: "REPORT READY", dot: "bg-cyan-400",   text: "text-cyan-400",   border: "border-cyan-400/30" },
  error:    { label: "ERROR",        dot: "bg-red-400",    text: "text-red-400",    border: "border-red-400/30" },
  demo:     { label: "DEMO MODE",    dot: "bg-purple-400", text: "text-purple-400", border: "border-purple-400/30" },
};

export default function Navbar({ status, result }: NavbarProps) {
  const cfg = statusConfig[status];
  return (
    <nav className="flex items-center justify-between px-6 h-[68px] bg-[#07091a]/95 border-b border-white/5 backdrop-blur-xl sticky top-0 z-50 shadow-[0_1px_30px_rgba(0,0,0,0.5)]">
      {/* Logo */}
      <div className="flex items-center gap-3">
        <img
          src="/logo.png"
          alt="Secure Scope"
          className="h-10 w-auto drop-shadow-[0_0_12px_rgba(0,212,255,0.5)]"
          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
        />
        <div className="leading-none hidden sm:block">
          <div className="font-orbitron text-[15px] font-black tracking-[3px] text-white">
            SECURE<span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-pink-500">SCOPE</span>
          </div>
          <div className="font-mono text-[9px] text-cyan-400/50 tracking-[3px] uppercase mt-0.5">
            Safe Vision
          </div>
        </div>
      </div>

      {/* Right side */}
      <div className="flex items-center gap-3">
        {/* OWASP badge */}
        <span className="hidden md:flex items-center gap-1.5 font-mono text-[9px] tracking-widest text-slate-500 border border-white/5 px-2.5 py-1 rounded-full bg-white/2">
          <span className="w-1.5 h-1.5 rounded-full bg-orange-400/70" />
          OWASP TOP 10 · 2021
        </span>

        {/* Status pill */}
        <span className={`flex items-center gap-1.5 font-mono text-[10px] border px-3 py-1 rounded-full bg-black/30 ${cfg.text} ${cfg.border}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
          {cfg.label}
        </span>

        {/* Download report button */}
        {result && (
          <button
            onClick={() => generatePDFReport(result)}
            className="flex items-center gap-2 px-4 py-1.5 rounded-full font-orbitron text-[10px] font-bold tracking-widest text-white bg-gradient-to-r from-cyan-500/20 to-pink-500/20 border border-cyan-400/30 hover:from-cyan-500/30 hover:to-pink-500/30 hover:border-cyan-400/60 hover:shadow-[0_0_20px_rgba(0,212,255,0.2)] transition-all active:scale-95"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
            </svg>
            DOWNLOAD REPORT
          </button>
        )}
      </div>
    </nav>
  );
}
