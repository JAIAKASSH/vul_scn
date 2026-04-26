import { useEffect, useRef, useState } from "react";
import { ScanResult, Vulnerability } from "../types";

interface Props {
  result: ScanResult;
  activeFilter: string;
  onFilterChange: (f: string) => void;
}

function ScoreRing({ score }: { score: number }) {
  const r = 28;
  const circ = 2 * Math.PI * r;
  const [dash, setDash] = useState(0);
  const color = score >= 70 ? "#00cc66" : score >= 40 ? "#ff9933" : "#ff4466";
  useEffect(() => {
    const t = setTimeout(() => setDash((score / 100) * circ), 100);
    return () => clearTimeout(t);
  }, [score, circ]);
  return (
    <svg width="72" height="72" className="rotate-[-90deg]">
      <circle cx="36" cy="36" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="5" />
      <circle cx="36" cy="36" r={r} fill="none" stroke={color} strokeWidth="5"
        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
        style={{ filter: `drop-shadow(0 0 8px ${color})`, transition: "stroke-dasharray 1.2s cubic-bezier(.4,0,.2,1)" }} />
    </svg>
  );
}

function CountUp({ target }: { target: number }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let start = 0;
    const step = Math.ceil(target / 20);
    const iv = setInterval(() => {
      start = Math.min(start + step, target);
      setVal(start);
      if (start >= target) clearInterval(iv);
    }, 40);
    return () => clearInterval(iv);
  }, [target]);
  return <>{val}</>;
}

// Mini sparkline for each card
function Sparkline({ vulns, color }: { vulns: Vulnerability[]; color: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (vulns.length === 0) return;
    const pts = vulns.map((_, i) => ({ x: (i / Math.max(vulns.length - 1, 1)) * c.width, y: c.height - 4 - Math.random() * (c.height - 8) }));
    const grad = ctx.createLinearGradient(0, 0, c.width, 0);
    grad.addColorStop(0, color + "33");
    grad.addColorStop(1, color + "cc");
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    pts.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    });
  }, [vulns, color]);
  return <canvas ref={canvasRef} width={120} height={28} className="w-full opacity-60" />;
}

export default function SummaryCards({ result, activeFilter, onFilterChange }: Props) {
  const grade = result.securityScore >= 80 ? "A" : result.securityScore >= 60 ? "B" : result.securityScore >= 40 ? "C" : "F";
  const gradeColor = result.securityScore >= 80 ? "text-green-400" : result.securityScore >= 60 ? "text-yellow-400" : result.securityScore >= 40 ? "text-orange-400" : "text-red-400";
  const total = result.vulnerabilities.length || 1;

  const highVulns = result.vulnerabilities.filter(v => v.risk === "high");
  const medVulns  = result.vulnerabilities.filter(v => v.risk === "medium");
  const lowVulns  = result.vulnerabilities.filter(v => v.risk === "low" || v.risk === "info");

  const cards = [
    {
      key: "high",
      label: "CRITICAL / HIGH",
      count: result.high,
      color: "#ff4466",
      tailwind: { top: "from-red-500 to-red-700", badge: "bg-red-500/15 text-red-400 border-red-400/30", glow: "rgba(255,68,102,0.25)", ring: "border-red-400/50 shadow-[0_0_30px_rgba(255,68,102,0.2)]", icon: "🔴", bar: "from-red-500 to-red-400", bg: "bg-red-400/10" },
      vulns: highVulns,
      pct: Math.round((result.high / total) * 100),
      desc: "Immediate action required",
    },
    {
      key: "medium",
      label: "MEDIUM",
      count: result.medium,
      color: "#ff9933",
      tailwind: { top: "from-orange-500 to-orange-700", badge: "bg-orange-500/15 text-orange-400 border-orange-400/30", glow: "rgba(255,153,51,0.25)", ring: "border-orange-400/50 shadow-[0_0_30px_rgba(255,153,51,0.2)]", icon: "🟠", bar: "from-orange-500 to-orange-400", bg: "bg-orange-400/10" },
      vulns: medVulns,
      pct: Math.round((result.medium / total) * 100),
      desc: "Should be addressed soon",
    },
    {
      key: "low",
      label: "LOW / INFO",
      count: result.low,
      color: "#00cc66",
      tailwind: { top: "from-emerald-500 to-emerald-700", badge: "bg-emerald-500/15 text-emerald-400 border-emerald-400/30", glow: "rgba(0,204,102,0.25)", ring: "border-emerald-400/50 shadow-[0_0_30px_rgba(0,204,102,0.2)]", icon: "🟢", bar: "from-emerald-500 to-emerald-400", bg: "bg-emerald-400/10" },
      vulns: lowVulns,
      pct: Math.round((result.low / total) * 100),
      desc: "Monitor and review",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Score card */}
      <div
        onClick={() => onFilterChange("all")}
        className={`relative bg-gradient-to-br from-[#0d1535]/90 to-[#080f28]/90 border rounded-2xl p-5 overflow-hidden flex items-center gap-4 cursor-pointer transition-all duration-300 group
          ${activeFilter === "all" ? "border-cyan-400/50 shadow-[0_0_30px_rgba(0,212,255,0.2)] scale-[1.02]" : "border-white/8 hover:border-cyan-400/30 hover:shadow-[0_0_20px_rgba(0,212,255,0.1)] hover:-translate-y-0.5"}`}
      >
        <div className="h-[2px] absolute top-0 left-0 right-0 bg-gradient-to-r from-cyan-500 to-blue-600" />
        {activeFilter === "all" && <div className="absolute inset-0 bg-cyan-400/3 pointer-events-none" />}
        <div className="relative shrink-0">
          <ScoreRing score={result.securityScore} />
          <div className="absolute inset-0 flex flex-col items-center justify-center rotate-90">
            <span className={`font-orbitron text-lg font-black leading-none ${gradeColor}`}>{result.securityScore}</span>
            <span className="font-mono text-[7px] text-slate-600 mt-0.5">/ 100</span>
          </div>
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[9px] tracking-[2px] text-slate-500 uppercase mb-1">Security Score</p>
          <p className={`font-orbitron text-4xl font-black leading-none ${gradeColor} group-hover:scale-105 transition-transform`}>{grade}</p>
          <p className="font-mono text-[9px] text-slate-600 mt-1">
            {result.securityScore >= 80 ? "LOW RISK" : result.securityScore >= 60 ? "MODERATE RISK" : result.securityScore >= 40 ? "HIGH RISK" : "CRITICAL RISK"}
          </p>
          <p className="font-mono text-[8px] text-cyan-400/40 mt-1 tracking-widest">CLICK TO SHOW ALL</p>
        </div>
        {activeFilter === "all" && (
          <div className="absolute bottom-2 right-3 font-mono text-[8px] text-cyan-400/60 tracking-widest">ACTIVE</div>
        )}
      </div>

      {/* Risk cards */}
      {cards.map((card) => {
        const isActive = activeFilter === card.key;
        return (
          <div
            key={card.key}
            onClick={() => onFilterChange(isActive ? "all" : card.key)}
            className={`relative bg-gradient-to-br from-[#0d1535]/90 to-[#080f28]/90 border rounded-2xl p-5 overflow-hidden cursor-pointer transition-all duration-300 group
              ${isActive ? `${card.tailwind.ring} scale-[1.02]` : "border-white/8 hover:-translate-y-1 hover:border-white/15"}`}
            style={isActive ? {} : { "--hover-glow": card.tailwind.glow } as React.CSSProperties}
          >
            <div className={`h-[2px] absolute top-0 left-0 right-0 bg-gradient-to-r ${card.tailwind.top}`} />
            {isActive && <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(ellipse at top right, ${card.color}18 0%, transparent 70%)` }} />}

            {/* Animated corner pulse when active */}
            {isActive && (
              <div className="absolute top-3 right-3 w-2 h-2 rounded-full animate-ping" style={{ background: card.color, opacity: 0.6 }} />
            )}

            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="font-mono text-[9px] tracking-[2px] text-slate-500 uppercase mb-2">{card.label}</p>
                <p className="font-orbitron text-4xl font-black leading-none transition-all duration-300"
                  style={{ color: card.color, textShadow: isActive ? `0 0 20px ${card.color}` : "none" }}>
                  <CountUp target={card.count} />
                </p>
              </div>
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center text-lg transition-all duration-300 ${card.tailwind.bg} ${isActive ? "scale-110" : ""}`}
                style={{ borderColor: card.color + "33" }}>
                {card.tailwind.icon}
              </div>
            </div>

            {/* Sparkline */}
            <Sparkline vulns={card.vulns} color={card.color} />

            {/* Progress bar */}
            <div className="mt-2 h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div className={`h-full bg-gradient-to-r ${card.tailwind.bar} rounded-full transition-all duration-1000`}
                style={{ width: `${card.pct}%`, boxShadow: isActive ? `0 0 8px ${card.color}` : "none" }} />
            </div>

            <div className="flex items-center justify-between mt-2">
              <p className="font-mono text-[8px] text-slate-600">{card.desc}</p>
              <span className={`font-mono text-[8px] px-1.5 py-0.5 rounded border transition-all ${card.tailwind.badge}`}>{card.pct}%</span>
            </div>

            {isActive && (
              <div className="mt-2 font-mono text-[8px] tracking-widest" style={{ color: card.color + "99" }}>
                ▼ FILTERING LIST BELOW
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
